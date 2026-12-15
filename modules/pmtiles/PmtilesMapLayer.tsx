'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import { useI18n } from '@/lib/i18n';
import { browserPmtilesStorage } from '@/lib/pmtiles/browserStorageAdapter';
import {
  decompressBytes,
  PmtilesArchiveReader,
} from '@/lib/pmtiles/pmtilesCodec';
import { normalizeBounds } from '@/lib/pmtiles/tileFragmentDownloader';
import type { PmtilesBounds } from '@/lib/pmtiles/types';
import { usePmtilesStore } from './pmtilesStore';

const PMTILES_PROTOCOL = 'horizon-pmtiles';
const PMTILES_RASTER_SRC = 'horizon-pmtiles-raster-src';
const PMTILES_RASTER_LAYER = 'horizon-pmtiles-raster-layer';
const PMTILES_VECTOR_SRC = 'horizon-pmtiles-vector-src';
const PMTILES_VECTOR_LAYER_IDS = [
  'horizon-pmtiles-vec-landuse',
  'horizon-pmtiles-vec-water',
  'horizon-pmtiles-vec-roads',
  'horizon-pmtiles-vec-buildings',
  'horizon-pmtiles-vec-boundaries',
];

// 1x1 transparent PNG returned for uncovered tiles in hybrid/offline modes
const TRANSPARENT_1X1_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
  0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
  0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

function transparentPngBuffer(): ArrayBuffer {
  const copy = new Uint8Array(TRANSPARENT_1X1_PNG.byteLength);
  copy.set(TRANSPARENT_1X1_PNG);
  return copy.buffer;
}

function toExactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function resolveOverlayBeforeLayer(map: maplibregl.Map): string | undefined {
  const candidates = [
    'terrain-hillshade',
    'viewshed-visible-fill',
    'los-line-layer',
    'horizon-grid-minor',
  ];
  for (const id of candidates) {
    if (map.getLayer(id)) return id;
  }
  return undefined;
}

function removeVectorLayers(map: maplibregl.Map): void {
  for (const id of PMTILES_VECTOR_LAYER_IDS) {
    if (map.getLayer(id)) {
      map.removeLayer(id);
    }
  }
  if (map.getSource(PMTILES_VECTOR_SRC)) {
    map.removeSource(PMTILES_VECTOR_SRC);
  }
}

function removeRasterLayers(map: maplibregl.Map): void {
  if (map.getLayer(PMTILES_RASTER_LAYER)) {
    map.removeLayer(PMTILES_RASTER_LAYER);
  }
  if (map.getSource(PMTILES_RASTER_SRC)) {
    map.removeSource(PMTILES_RASTER_SRC);
  }
}

interface PmtilesMapLayerProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
}

export function PmtilesMapLayer({
  map,
  mapLoaded,
  basemapMode,
}: PmtilesMapLayerProps) {
  const { t } = useI18n();
  const mode = usePmtilesStore((s) => s.mode);
  const packs = usePmtilesStore((s) => s.packs);
  const packVersion = usePmtilesStore((s) => s.packVersion);
  const panelOpen = usePmtilesStore((s) => s.panelOpen);
  const roiDrawActive = usePmtilesStore((s) => s.roiDrawActive);
  const selectedBounds = usePmtilesStore((s) => s.selectedBounds);
  const setRoiDrawActive = usePmtilesStore((s) => s.setRoiDrawActive);
  const setSelectedBounds = usePmtilesStore((s) => s.setSelectedBounds);

  const readersRef = useRef<Map<string, PmtilesArchiveReader>>(new Map());
  const modeRef = useRef(mode);
  const packsRef = useRef(packs);

  const [dragBox, setDragBox] = useState<{
    startX: number;
    startY: number;
    curX: number;
    curY: number;
  } | null>(null);
  const [tapCorner, setTapCorner] = useState<{ lon: number; lat: number } | null>(
    null
  );
  const [boundsScreenRect, setBoundsScreenRect] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
  } | null>(null);

  useEffect(() => {
    modeRef.current = mode;
    packsRef.current = packs;
  }, [mode, packs]);

  // Keep opened PMTilesArchiveReader instances synced with enabled packs
  useEffect(() => {
    let cancelled = false;
    const enabledIds = new Set(packs.filter((p) => p.enabled).map((p) => p.id));

    for (const existingId of Array.from(readersRef.current.keys())) {
      if (!enabledIds.has(existingId)) {
        readersRef.current.delete(existingId);
      }
    }

    (async () => {
      for (const pack of packs) {
        if (!pack.enabled || readersRef.current.has(pack.id)) continue;
        const rangeReader = await browserPmtilesStorage.openReader(pack.id);
        if (cancelled) return;
        if (rangeReader) {
          readersRef.current.set(pack.id, new PmtilesArchiveReader(rangeReader));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [packs]);

  // Register custom MapLibre protocol for PMTiles tile serving
  useEffect(() => {
    maplibregl.addProtocol(PMTILES_PROTOCOL, async (params) => {
      const stripped = params.url.replace(`${PMTILES_PROTOCOL}://`, '');
      const pathPart = stripped.split('?')[0];
      const segments = pathPart.split('/');
      const kind = segments[0]; // 'raster' | 'vector'
      const z = Number(segments[1]);
      const x = Number(segments[2]);
      const y = Number(segments[3]);

      if (!Number.isFinite(z) || !Number.isFinite(x) || !Number.isFinite(y)) {
        return {
          data: kind === 'vector' ? new ArrayBuffer(0) : transparentPngBuffer(),
        };
      }

      const activeMode = modeRef.current;
      if (activeMode === 'online') {
        return {
          data: kind === 'vector' ? new ArrayBuffer(0) : transparentPngBuffer(),
        };
      }

      const enabledBasemaps = packsRef.current.filter(
        (p) =>
          p.enabled &&
          p.kind === 'basemap' &&
          (kind === 'vector' ? p.tileFormat === 'mvt' : p.tileFormat !== 'mvt')
      );

      for (const pack of enabledBasemaps) {
        if (z < pack.minZoom || z > pack.maxZoom) continue;
        let reader = readersRef.current.get(pack.id);
        if (!reader) {
          const rr = await browserPmtilesStorage.openReader(pack.id);
          if (rr) {
            reader = new PmtilesArchiveReader(rr);
            readersRef.current.set(pack.id, reader);
          }
        }
        if (!reader) continue;

        try {
          const tile = await reader.getTile(z, x, y);
          if (tile && tile.data.byteLength > 0) {
            const payload =
              kind === 'vector'
                ? await decompressBytes(tile.data, tile.tileCompression)
                : tile.data;
            return { data: toExactArrayBuffer(payload) };
          }
        } catch {
          // Skip faulty pack and try next
        }
      }

      return {
        data: kind === 'vector' ? new ArrayBuffer(0) : transparentPngBuffer(),
      };
    });

    return () => {
      try {
        maplibregl.removeProtocol(PMTILES_PROTOCOL);
      } catch {
        // Ignore if already unregistered
      }
    };
  }, []);

  // Wire pluggable local DEM provider into sharedElevationProvider
  useEffect(() => {
    sharedElevationProvider.registerLocalTileSource({
      id: 'pmtiles-local-dem',
      isNetworkFallbackAllowed: () => modeRef.current !== 'offline',
      getTileBlob: async (z, x, y) => {
        if (modeRef.current === 'online') return null;
        const demPacks = packsRef.current.filter(
          (p) => p.enabled && p.kind === 'dem' && z >= p.minZoom && z <= p.maxZoom
        );
        for (const pack of demPacks) {
          let reader = readersRef.current.get(pack.id);
          if (!reader) {
            const rr = await browserPmtilesStorage.openReader(pack.id);
            if (rr) {
              reader = new PmtilesArchiveReader(rr);
              readersRef.current.set(pack.id, reader);
            }
          }
          if (!reader) continue;
          try {
            const tile = await reader.getTile(z, x, y);
            if (tile && tile.data.byteLength > 0) {
              const copy = new Uint8Array(tile.data.byteLength);
              copy.set(tile.data);
              return new Blob([copy], { type: 'image/png' });
            }
          } catch {
            // Try next DEM pack
          }
        }
        return null;
      },
    });
    sharedElevationProvider.clearRuntimeTileCache();

    return () => {
      sharedElevationProvider.registerLocalTileSource(null);
    };
  }, [mode, packVersion]);

  // Synchronize MapLibre layers & OSM visibility with active mode and enabled packs
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const enabledRaster = packs.filter(
      (p) => p.enabled && p.kind === 'basemap' && p.tileFormat !== 'mvt'
    );
    const enabledVector = packs.filter(
      (p) => p.enabled && p.kind === 'basemap' && p.tileFormat === 'mvt'
    );

    const shouldUseLocal = mode !== 'online';
    const hasRaster = shouldUseLocal && enabledRaster.length > 0;
    const hasVector = shouldUseLocal && enabledVector.length > 0;

    // Gate OSM base tiles in offline mode so zero network requests are sent
    if (map.getLayer('osm-tiles')) {
      map.setLayoutProperty(
        'osm-tiles',
        'visibility',
        mode === 'offline' ? 'none' : 'visible'
      );
    }

    const beforeLayer = resolveOverlayBeforeLayer(map);
    const isDark = basemapMode === 'dark';

    // 1. Raster PMTiles layer
    removeRasterLayers(map);
    if (hasRaster) {
      const minZ = Math.min(...enabledRaster.map((p) => p.minZoom));
      const maxZ = Math.max(...enabledRaster.map((p) => p.maxZoom));
      map.addSource(PMTILES_RASTER_SRC, {
        type: 'raster',
        tiles: [`${PMTILES_PROTOCOL}://raster/{z}/{x}/{y}?v=${packVersion}`],
        tileSize: 256,
        minzoom: minZ,
        maxzoom: maxZ,
      });
      map.addLayer(
        {
          id: PMTILES_RASTER_LAYER,
          type: 'raster',
          source: PMTILES_RASTER_SRC,
          paint: isDark
            ? {
                'raster-opacity': 0.9,
                'raster-saturation': -0.85,
                'raster-brightness-min': 0.04,
                'raster-brightness-max': 0.36,
                'raster-contrast': 0.28,
              }
            : {
                'raster-opacity': 0.96,
                'raster-saturation': -0.3,
                'raster-brightness-min': 0.04,
                'raster-brightness-max': 1,
                'raster-contrast': 0.05,
              },
        },
        beforeLayer
      );
    }

    // 2. Vector (MVT) PMTiles layers styled for Light / Dark monochrome theme
    removeVectorLayers(map);
    if (hasVector) {
      const minZ = Math.min(...enabledVector.map((p) => p.minZoom));
      const maxZ = Math.max(...enabledVector.map((p) => p.maxZoom));
      map.addSource(PMTILES_VECTOR_SRC, {
        type: 'vector',
        tiles: [`${PMTILES_PROTOCOL}://vector/{z}/{x}/{y}?v=${packVersion}`],
        minzoom: minZ,
        maxzoom: maxZ,
      });

      const addVecLayer = (spec: maplibregl.LayerSpecification) => {
        try {
          map.addLayer(spec, beforeLayer);
        } catch {
          // Ignore missing optional source-layer gracefully
        }
      };

      addVecLayer({
        id: 'horizon-pmtiles-vec-landuse',
        type: 'fill',
        source: PMTILES_VECTOR_SRC,
        'source-layer': 'landuse',
        paint: {
          'fill-color': isDark ? '#141414' : '#f1f1f1',
          'fill-opacity': 0.65,
        },
      });
      addVecLayer({
        id: 'horizon-pmtiles-vec-water',
        type: 'fill',
        source: PMTILES_VECTOR_SRC,
        'source-layer': 'water',
        paint: {
          'fill-color': isDark ? '#1c242b' : '#dce6ee',
          'fill-opacity': 0.85,
        },
      });
      addVecLayer({
        id: 'horizon-pmtiles-vec-buildings',
        type: 'fill',
        source: PMTILES_VECTOR_SRC,
        'source-layer': 'building',
        paint: {
          'fill-color': isDark ? '#1f1f1f' : '#e2e2e2',
          'fill-outline-color': isDark ? '#2c2c2c' : '#cccccc',
        },
      });
      addVecLayer({
        id: 'horizon-pmtiles-vec-roads',
        type: 'line',
        source: PMTILES_VECTOR_SRC,
        'source-layer': 'transportation',
        paint: {
          'line-color': isDark ? '#525252' : '#949494',
          'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 15, 2.2],
        },
      });
      addVecLayer({
        id: 'horizon-pmtiles-vec-boundaries',
        type: 'line',
        source: PMTILES_VECTOR_SRC,
        'source-layer': 'boundary',
        paint: {
          'line-color': isDark ? '#737373' : '#525252',
          'line-width': 1,
          'line-dasharray': [3, 2],
        },
      });
    }
  }, [map, mapLoaded, basemapMode, mode, packs, packVersion]);

  // Cleanup all PMTiles map artifacts cleanly on plugin unmount
  useEffect(() => {
    return () => {
      if (!map) return;
      try {
        removeRasterLayers(map);
        removeVectorLayers(map);
        if (map.getLayer('osm-tiles')) {
          map.setLayoutProperty('osm-tiles', 'visibility', 'visible');
        }
      } catch {
        // Map may already be destroyed during page teardown
      }
    };
  }, [map]);

  // Project selectedBounds onto screen while panel is open
  useEffect(() => {
    if (!map || !mapLoaded || !panelOpen || !selectedBounds) {
      return;
    }

    const updateRect = () => {
      const nw = map.project([selectedBounds.minLon, selectedBounds.maxLat]);
      const se = map.project([selectedBounds.maxLon, selectedBounds.minLat]);
      const left = Math.min(nw.x, se.x);
      const top = Math.min(nw.y, se.y);
      const width = Math.abs(se.x - nw.x);
      const height = Math.abs(se.y - nw.y);
      setBoundsScreenRect({ left, top, width, height });
    };

    const raf = requestAnimationFrame(updateRect);
    map.on('move', updateRect);
    map.on('zoom', updateRect);
    map.on('resize', updateRect);

    return () => {
      cancelAnimationFrame(raf);
      map.off('move', updateRect);
      map.off('zoom', updateRect);
      map.off('resize', updateRect);
    };
  }, [map, mapLoaded, panelOpen, selectedBounds]);

  const showSelectionRect =
    panelOpen && selectedBounds !== null && boundsScreenRect !== null;

  const commitBoundsFromPoints = (
    p1: { lon: number; lat: number },
    p2: { lon: number; lat: number }
  ) => {
    const next: PmtilesBounds = normalizeBounds({
      minLon: Math.min(p1.lon, p2.lon),
      minLat: Math.min(p1.lat, p2.lat),
      maxLon: Math.max(p1.lon, p2.lon),
      maxLat: Math.max(p1.lat, p2.lat),
    });
    if (
      Math.abs(next.maxLon - next.minLon) < 0.001 &&
      Math.abs(next.maxLat - next.minLat) < 0.001
    ) {
      return;
    }
    setSelectedBounds(next);
    setRoiDrawActive(false);
    setTapCorner(null);
  };

  return (
    <>
      {showSelectionRect && boundsScreenRect && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[15] overflow-hidden"
        >
          <div
            className="absolute border-2 border-dashed border-[var(--accent-primary)] bg-[var(--accent-primary)]/10 rounded-[2px]"
            style={{
              left: boundsScreenRect.left,
              top: boundsScreenRect.top,
              width: Math.max(2, boundsScreenRect.width),
              height: Math.max(2, boundsScreenRect.height),
            }}
          />
        </div>
      )}

      {roiDrawActive && map && (
        <div
          className="absolute inset-0 z-[23] cursor-crosshair touch-none select-none"
          onPointerDown={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragBox({ startX: x, startY: y, curX: x, curY: y });
          }}
          onPointerMove={(e) => {
            if (!dragBox) return;
            const rect = e.currentTarget.getBoundingClientRect();
            setDragBox({
              ...dragBox,
              curX: e.clientX - rect.left,
              curY: e.clientY - rect.top,
            });
          }}
          onPointerUp={(e) => {
            if (!dragBox) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const endX = e.clientX - rect.left;
            const endY = e.clientY - rect.top;
            const dx = Math.abs(endX - dragBox.startX);
            const dy = Math.abs(endY - dragBox.startY);
            setDragBox(null);

            if (dx > 14 && dy > 14) {
              const ll1 = map.unproject([dragBox.startX, dragBox.startY]);
              const ll2 = map.unproject([endX, endY]);
              commitBoundsFromPoints(
                { lon: ll1.lng, lat: ll1.lat },
                { lon: ll2.lng, lat: ll2.lat }
              );
              return;
            }

            // Two-tap mobile touch fallback
            const tapped = map.unproject([endX, endY]);
            if (!tapCorner) {
              setTapCorner({ lon: tapped.lng, lat: tapped.lat });
            } else {
              commitBoundsFromPoints(tapCorner, {
                lon: tapped.lng,
                lat: tapped.lat,
              });
            }
          }}
          onPointerCancel={() => {
            setDragBox(null);
            setTapCorner(null);
          }}
        >
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)]/95 text-[11px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-popover)] whitespace-nowrap">
            {tapCorner ? t('pmtiles.roiTapSecondCorner') : t('pmtiles.roiDrawHint')}
          </div>

          {dragBox && (
            <div
              className="pointer-events-none absolute border-2 border-[var(--accent-primary)] bg-[var(--accent-primary)]/15"
              style={{
                left: Math.min(dragBox.startX, dragBox.curX),
                top: Math.min(dragBox.startY, dragBox.curY),
                width: Math.abs(dragBox.curX - dragBox.startX),
                height: Math.abs(dragBox.curY - dragBox.startY),
              }}
            />
          )}
        </div>
      )}
    </>
  );
}
