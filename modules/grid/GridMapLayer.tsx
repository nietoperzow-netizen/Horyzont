'use client';

import React, { useEffect, useRef, useState } from 'react';
import type * as maplibregl from 'maplibre-gl';
import { Check } from 'lucide-react';
import { GRID_HIGHLIGHT_PALETTE } from '@/lib/grid/gridColors';
import { getCoordinateGridProvider } from '@/lib/grid/gridProviders';
import { formatMgrs, formatUtm, formatWgs84 } from '@/lib/grid/mgrs';
import type {
  GridBrightnessLevel,
  GridEdgeTick,
  GridHighlightColorId,
  GridSquareLabel,
} from '@/lib/grid/types';
import { useI18n } from '@/lib/i18n';
import type { MapContextMenuSection } from '@/lib/map/contextMenuTypes';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { useGridStore } from './gridStore';

const GRID_SOURCE_ID = 'horizon-grid-src';
const GRID_LAYER_IDS = [
  'horizon-grid-minor',
  'horizon-grid-major',
  'horizon-grid-gzd',
] as const;

const EMPTY_FC: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
  type: 'FeatureCollection',
  features: [],
};

function resolveGridStrokeColor(
  colorId: GridHighlightColorId,
  basemapMode: 'osm' | 'dark'
): string {
  const entry = GRID_HIGHLIGHT_PALETTE[colorId] ?? GRID_HIGHLIGHT_PALETTE.neutral;
  return basemapMode === 'dark' ? entry.swatchDark : entry.swatchLight;
}

function resolveLineOpacity(
  kind: 'minor' | 'major' | 'gzd',
  brightness: GridBrightnessLevel
): number {
  const factor = brightness / 100;
  switch (kind) {
    case 'minor':
      return Number((0.46 * factor).toFixed(3));
    case 'major':
      return Number((0.82 * factor).toFixed(3));
    case 'gzd':
      return Number((0.92 * factor).toFixed(3));
  }
}

function resolveOverlayBeforeLayer(map: maplibregl.Map): string | undefined {
  const candidates = [
    'viewshed-visible-fill',
    'viewshed-outline-line',
    'los-line-layer',
    'observer-ring',
  ];
  for (const id of candidates) {
    if (map.getLayer(id)) return id;
  }
  return undefined;
}

interface GridMapLayerProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
}

export function GridMapLayer({
  map,
  mapLoaded,
  basemapMode,
}: GridMapLayerProps) {
  const { t } = useI18n();
  const enabled = useGridStore((s) => s.enabled);
  const system = useGridStore((s) => s.system);
  const highlightColor = useGridStore((s) => s.highlightColor);
  const brightness = useGridStore((s) => s.brightness);
  const setViewportTelemetry = useGridStore((s) => s.setViewportTelemetry);

  const [edgeTicks, setEdgeTicks] = useState<GridEdgeTick[]>([]);
  const [squareLabels, setSquareLabels] = useState<GridSquareLabel[]>([]);
  const [copiedNotice, setCopiedNotice] = useState<string | null>(null);
  const copiedTimerRef = useRef<number | null>(null);

  const strokeColor = resolveGridStrokeColor(highlightColor, basemapMode);

  // Register MapLibre vector source & hierarchical line layers cleanly
  useEffect(() => {
    if (!map || !mapLoaded) return;

    try {
      if (!map.getSource(GRID_SOURCE_ID)) {
        map.addSource(GRID_SOURCE_ID, {
          type: 'geojson',
          data: EMPTY_FC,
        });
      }

      const beforeLayerId = resolveOverlayBeforeLayer(map);

      if (!map.getLayer('horizon-grid-minor')) {
        map.addLayer(
          {
            id: 'horizon-grid-minor',
            type: 'line',
            source: GRID_SOURCE_ID,
            filter: ['==', ['get', 'kind'], 'minor'],
            paint: {
              'line-color': strokeColor,
              'line-width': 1,
              'line-opacity': resolveLineOpacity('minor', brightness),
            },
          },
          beforeLayerId
        );
      }

      if (!map.getLayer('horizon-grid-major')) {
        map.addLayer(
          {
            id: 'horizon-grid-major',
            type: 'line',
            source: GRID_SOURCE_ID,
            filter: ['==', ['get', 'kind'], 'major'],
            paint: {
              'line-color': strokeColor,
              'line-width': 1.65,
              'line-opacity': resolveLineOpacity('major', brightness),
            },
          },
          beforeLayerId
        );
      }

      if (!map.getLayer('horizon-grid-gzd')) {
        map.addLayer(
          {
            id: 'horizon-grid-gzd',
            type: 'line',
            source: GRID_SOURCE_ID,
            filter: ['==', ['get', 'kind'], 'gzd'],
            paint: {
              'line-color': strokeColor,
              'line-width': 2.1,
              'line-dasharray': [5, 3],
              'line-opacity': resolveLineOpacity('gzd', brightness),
            },
          },
          beforeLayerId
        );
      }
    } catch {
      // Ignore transient style teardown errors
    }

    return () => {
      try {
        if (map.getStyle()) {
          for (const layerId of [...GRID_LAYER_IDS].reverse()) {
            if (map.getLayer(layerId)) {
              map.removeLayer(layerId);
            }
          }
          if (map.getSource(GRID_SOURCE_ID)) {
            map.removeSource(GRID_SOURCE_ID);
          }
        }
      } catch {
        // Map instance may already be disposed on unmount
      }
    };
    // Paint properties update in the dedicated effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, mapLoaded]);

  // Sync line paint properties when color, brightness, or basemap changes
  useEffect(() => {
    if (!map || !mapLoaded) return;
    try {
      if (map.getLayer('horizon-grid-minor')) {
        map.setPaintProperty('horizon-grid-minor', 'line-color', strokeColor);
        map.setPaintProperty(
          'horizon-grid-minor',
          'line-opacity',
          enabled ? resolveLineOpacity('minor', brightness) : 0
        );
      }
      if (map.getLayer('horizon-grid-major')) {
        map.setPaintProperty('horizon-grid-major', 'line-color', strokeColor);
        map.setPaintProperty(
          'horizon-grid-major',
          'line-opacity',
          enabled ? resolveLineOpacity('major', brightness) : 0
        );
      }
      if (map.getLayer('horizon-grid-gzd')) {
        map.setPaintProperty('horizon-grid-gzd', 'line-color', strokeColor);
        map.setPaintProperty(
          'horizon-grid-gzd',
          'line-opacity',
          enabled ? resolveLineOpacity('gzd', brightness) : 0
        );
      }
    } catch {
      // Ignore if layers are not ready
    }
  }, [map, mapLoaded, strokeColor, brightness, enabled]);

  // Recompute viewport-clipped MGRS lines & 4-edge marginalia labels at 60fps on move/zoom
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const src = map.getSource(GRID_SOURCE_ID) as
      | maplibregl.GeoJSONSource
      | undefined;

    if (!enabled) {
      src?.setData(EMPTY_FC);
      return;
    }

    const provider = getCoordinateGridProvider(system);
    let rafId: number | null = null;

    const recompute = () => {
      rafId = null;
      const buildFn = provider.buildViewportGrid;
      if (!buildFn) return;

      const rawBounds = map.getBounds();
      const center = map.getCenter();
      const zoom = map.getZoom();
      const canvas = map.getCanvas();
      const widthPx = canvas.clientWidth || 800;
      const heightPx = canvas.clientHeight || 600;

      const result = buildFn({
        bounds: {
          west: rawBounds.getWest(),
          south: rawBounds.getSouth(),
          east: rawBounds.getEast(),
          north: rawBounds.getNorth(),
        },
        zoom,
        centerLat: center.lat,
        widthPx,
        heightPx,
        project: (lon, lat) => {
          const p = map.project([lon, lat]);
          return { x: p.x, y: p.y };
        },
      });

      const activeSource = map.getSource(GRID_SOURCE_ID) as
        | maplibregl.GeoJSONSource
        | undefined;
      activeSource?.setData(result.geoJson);

      setViewportTelemetry(
        result.stepM,
        result.stepLabel,
        result.primaryZoneLabel
      );

      setEdgeTicks(result.edgeTicks);
      setSquareLabels(result.squareLabels);
    };

    const scheduleRecompute = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(recompute);
    };

    scheduleRecompute();
    map.on('move', scheduleRecompute);
    map.on('zoom', scheduleRecompute);
    map.on('resize', scheduleRecompute);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      map.off('move', scheduleRecompute);
      map.off('zoom', scheduleRecompute);
      map.off('resize', scheduleRecompute);
    };
  }, [map, mapLoaded, enabled, system, setViewportTelemetry]);

  // Register ONLY coordinate-copy actions in the shared map context menu
  useEffect(() => {
    const showCopiedToast = (text: string) => {
      setCopiedNotice(text);
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
      copiedTimerRef.current = window.setTimeout(() => {
        setCopiedNotice(null);
      }, 2200);
    };

    const unregister = contextMenuRegistry.register(
      'grid-coords',
      (target): MapContextMenuSection[] => {
        const mgrsValue = formatMgrs(target.lat, target.lon, 1);
        const utmValue = formatUtm(target.lat, target.lon);
        const wgsValue = formatWgs84(target.lat, target.lon, 6);

        return [
          {
            id: 'grid-copy-coords-section',
            title: t('grid.contextMenuSectionTitle'),
            actions: [
              {
                id: 'grid-copy-mgrs',
                label: `${t('grid.copyMgrs')} (${mgrsValue})`,
                icon: 'copy',
                tone: 'accent',
                onSelect: () => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(mgrsValue);
                  }
                  showCopiedToast(`${t('contextMenu.coordsCopied')}: ${mgrsValue}`);
                },
              },
              {
                id: 'grid-copy-utm',
                label: `${t('grid.copyUtm')} (${utmValue})`,
                icon: 'copy',
                onSelect: () => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(utmValue);
                  }
                  showCopiedToast(`${t('contextMenu.coordsCopied')}: ${utmValue}`);
                },
              },
              {
                id: 'grid-copy-wgs84',
                label: `${t('grid.copyWgs84')} (${wgsValue})`,
                icon: 'copy',
                onSelect: () => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(wgsValue);
                  }
                  showCopiedToast(`${t('contextMenu.coordsCopied')}: ${wgsValue}`);
                },
              },
            ],
          },
        ];
      },
      { scope: 'overlay', order: 40 }
    );

    return () => {
      unregister();
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, [t]);

  const badgeTextStyle =
    highlightColor === 'neutral'
      ? undefined
      : { color: strokeColor };

  return (
    <>
      {enabled && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[15] overflow-hidden select-none"
        >
          {/* 100km square & GZD area designators */}
          {squareLabels.map((sq) => (
            <div
              key={sq.id}
              style={{
                left: `${Math.round(sq.xPx)}px`,
                top: `${Math.round(sq.yPx)}px`,
                transform: 'translate(-50%, -50%)',
                opacity: Math.max(0.35, brightness / 100),
                ...badgeTextStyle,
              }}
              className={`absolute rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/80 px-1.5 py-0.5 font-mono tabular-nums tracking-wider ${
                sq.kind === 'gzd'
                  ? 'text-[11px] font-semibold'
                  : 'text-[10px] font-medium'
              } ${highlightColor === 'neutral' ? 'text-[var(--text-primary)]' : ''}`}
            >
              {sq.label}
            </div>
          ))}

          {/* 4-Edge Marginalia Coordinate Ticks for navigation & aiming */}
          {edgeTicks.map((tick) => {
            const isTop = tick.side === 'top';
            const isBottom = tick.side === 'bottom';
            const isLeft = tick.side === 'left';
            const posStyle: React.CSSProperties = isTop
              ? {
                  left: `${Math.round(tick.posPx)}px`,
                  top: '4px',
                  transform: 'translateX(-50%)',
                }
              : isBottom
                ? {
                    left: `${Math.round(tick.posPx)}px`,
                    bottom: '4px',
                    transform: 'translateX(-50%)',
                  }
                : isLeft
                  ? {
                      left: '4px',
                      top: `${Math.round(tick.posPx)}px`,
                      transform: 'translateY(-50%)',
                    }
                  : {
                      right: '4px',
                      top: `${Math.round(tick.posPx)}px`,
                      transform: 'translateY(-50%)',
                    };

            return (
              <div
                key={tick.id}
                style={{
                  ...posStyle,
                  opacity: Math.max(0.45, brightness / 100),
                  ...badgeTextStyle,
                }}
                className={`absolute rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/90 px-1 py-0.5 font-mono tabular-nums text-[10px] leading-none shadow-xs ${
                  tick.kind === 'major' ? 'font-semibold' : 'font-normal'
                } ${highlightColor === 'neutral' ? 'text-[var(--text-primary)]' : ''}`}
              >
                {tick.label}
              </div>
            );
          })}
        </div>
      )}

      {/* Brief non-blocking copy confirmation toast */}
      {copiedNotice && (
        <div
          role="status"
          className="pointer-events-none absolute bottom-12 right-3 z-[25] flex items-center gap-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)]/95 backdrop-blur-md px-2.5 py-1.5 text-[11px] font-mono text-[var(--text-primary)] shadow-[var(--shadow-popover)]"
        >
          <Check className="w-3.5 h-3.5 text-[var(--status-clear)] shrink-0" />
          <span>{copiedNotice}</span>
        </div>
      )}
    </>
  );
}
