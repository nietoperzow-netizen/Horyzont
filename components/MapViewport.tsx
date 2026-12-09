'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Crosshair,
  Eye,
  LocateFixed,
  Minus,
  Plus,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import {
  getUiLayoutSnapshot,
  type SavedMapCamera,
} from '@/lib/adapters/uiLayoutStorage';
import { hitTestDrawingObject } from '@/lib/drawing/hitTestDrawing';
import type {
  MapContextMenuSection,
  MapContextMenuTarget,
} from '@/lib/map/contextMenuTypes';
import { canInspectMapObject } from '@/lib/map/mapInteractions';
import { useAppStore } from '@/lib/store/appStore';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { MapContextMenu } from './map/MapContextMenu';
import type {
  ElevationSourceMode,
  MapObject,
} from '@/lib/types/domain';

export type MapPickMode =
  | 'idle'
  | 'pick_observer'
  | 'pick_target'
  | 'move_object'
  | 'pick_poi'
  | 'pick_dev_mock_gps';

export interface MapViewportOverlayContext {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
  suppressInteractions: boolean;
  topRightControlHost: HTMLElement | null;
}

interface MapViewportProps {
  objects: MapObject[];
  editingLayerId: string | null;
  movingObjectId: string | null;
  pickMode: MapPickMode;
  onChangePickMode: (mode: MapPickMode) => void;
  basemapMode: 'osm' | 'dark';
  onChangeBasemapMode: (mode: 'osm' | 'dark') => void;
  onPickObserver: (lat: number, lon: number, elevM: number) => void;
  onPickTarget: (lat: number, lon: number) => void;
  onMoveObjectCoords: (
    objectId: string,
    lat: number,
    lon: number,
    elevM: number
  ) => void;
  onSelectObject: (obj: MapObject) => void;
  onEmptyMapClick?: () => void;
  onChangeMapCamera?: (camera: SavedMapCamera) => void;
  onOpenContextMenu?: (target: MapContextMenuTarget) => void;
  flyToTarget: { lat: number; lon: number; ts: number } | null;
  drawingActive?: boolean;
  topLeftSlot?: React.ReactNode;
  renderOverlaySlot?: (ctx: MapViewportOverlayContext) => React.ReactNode;
  contextMenuSlot?: React.ReactNode;
}

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

function applyBasemapPaint(map: maplibregl.Map, basemapMode: 'osm' | 'dark'): void {
  if (basemapMode === 'dark') {
    map.setPaintProperty('background-fallback', 'background-color', '#0a0a0a');
    map.setPaintProperty('osm-tiles', 'raster-opacity', 0.85);
    map.setPaintProperty('osm-tiles', 'raster-saturation', -0.9);
    map.setPaintProperty('osm-tiles', 'raster-brightness-min', 0.04);
    map.setPaintProperty('osm-tiles', 'raster-brightness-max', 0.34);
    map.setPaintProperty('osm-tiles', 'raster-contrast', 0.3);
    map.setPaintProperty('terrain-hillshade', 'hillshade-exaggeration', 0.48);
    map.setPaintProperty('terrain-hillshade', 'hillshade-shadow-color', '#050505');
    map.setPaintProperty('terrain-hillshade', 'hillshade-highlight-color', '#404040');
    map.setPaintProperty('terrain-hillshade', 'hillshade-accent-color', '#171717');
    map.setPaintProperty('viewshed-visible-fill', 'fill-color', '#3fb950');
    map.setPaintProperty('viewshed-outline-line', 'line-color', '#ededed');
    map.setPaintProperty('observer-ring', 'circle-color', 'rgba(237, 237, 237, 0.16)');
    map.setPaintProperty('observer-ring', 'circle-stroke-color', '#ededed');
    map.setPaintProperty('target-ring', 'circle-color', 'rgba(103, 184, 204, 0.2)');
    map.setPaintProperty('target-ring', 'circle-stroke-color', '#67b8cc');
  } else {
    map.setPaintProperty('background-fallback', 'background-color', '#fafafa');
    map.setPaintProperty('osm-tiles', 'raster-opacity', 0.92);
    map.setPaintProperty('osm-tiles', 'raster-saturation', -0.35);
    map.setPaintProperty('osm-tiles', 'raster-brightness-min', 0.04);
    map.setPaintProperty('osm-tiles', 'raster-brightness-max', 1);
    map.setPaintProperty('osm-tiles', 'raster-contrast', 0.05);
    map.setPaintProperty('terrain-hillshade', 'hillshade-exaggeration', 0.24);
    map.setPaintProperty('terrain-hillshade', 'hillshade-shadow-color', '#525252');
    map.setPaintProperty('terrain-hillshade', 'hillshade-highlight-color', '#ffffff');
    map.setPaintProperty('terrain-hillshade', 'hillshade-accent-color', '#737373');
    map.setPaintProperty('viewshed-visible-fill', 'fill-color', '#297a3a');
    map.setPaintProperty('viewshed-outline-line', 'line-color', '#171717');
    map.setPaintProperty('observer-ring', 'circle-color', 'rgba(23, 23, 23, 0.14)');
    map.setPaintProperty('observer-ring', 'circle-stroke-color', '#171717');
    map.setPaintProperty('target-ring', 'circle-color', 'rgba(14, 116, 144, 0.18)');
    map.setPaintProperty('target-ring', 'circle-stroke-color', '#0e7490');
  }
}

export function MapViewport({
  objects,
  editingLayerId: _editingLayerId,
  movingObjectId,
  pickMode,
  onChangePickMode,
  basemapMode,
  onChangeBasemapMode,
  onPickObserver,
  onPickTarget,
  onMoveObjectCoords,
  onSelectObject,
  onEmptyMapClick,
  onChangeMapCamera,
  onOpenContextMenu,
  flyToTarget,
  drawingActive = false,
  topLeftSlot,
  renderOverlaySlot,
  contextMenuSlot,
}: MapViewportProps) {
  void _editingLayerId;
  const { t } = useI18n();
  const mapContext = useAppStore((s) => s.mapContext);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapLoadedRef = useRef(false);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [mapLoadedState, setMapLoadedState] = useState(false);
  const [topRightControlHost, setTopRightControlHost] = useState<HTMLDivElement | null>(
    null
  );
  const [registryContextMenu, setRegistryContextMenu] = useState<{
    target: MapContextMenuTarget;
    sections: MapContextMenuSection[];
  } | null>(null);

  const initialObserver = useAppStore.getState().mapContext.observer;
  const [cursorReadout, setCursorReadout] = useState<{
    lat: number;
    lon: number;
    elevM: number;
    source: ElevationSourceMode;
  }>({
    lat: initialObserver.lat,
    lon: initialObserver.lon,
    elevM: initialObserver.groundElevationM,
    source: 'terrarium_live',
  });

  // Keep latest callbacks/state accessible to MapLibre event listeners without recreating map
  const pickModeRef = useRef<MapPickMode>(pickMode);
  const objectsRef = useRef<MapObject[]>(objects);
  const movingObjectIdRef = useRef<string | null>(movingObjectId);
  const basemapModeRef = useRef<'osm' | 'dark'>(basemapMode);
  const suppressClickUntilRef = useRef(0);

  const callbacksRef = useRef({
    onChangePickMode,
    onPickObserver,
    onPickTarget,
    onMoveObjectCoords,
    onSelectObject,
    onEmptyMapClick,
    onChangeMapCamera,
    onOpenContextMenu,
  });

  useEffect(() => {
    pickModeRef.current = pickMode;
    objectsRef.current = objects;
    movingObjectIdRef.current = movingObjectId;
    basemapModeRef.current = basemapMode;
    callbacksRef.current = {
      onChangePickMode,
      onPickObserver,
      onPickTarget,
      onMoveObjectCoords,
      onSelectObject,
      onEmptyMapClick,
      onChangeMapCamera,
      onOpenContextMenu,
    };
  }, [
    pickMode,
    objects,
    movingObjectId,
    basemapMode,
    onChangePickMode,
    onPickObserver,
    onPickTarget,
    onMoveObjectCoords,
    onSelectObject,
    onEmptyMapClick,
    onChangeMapCamera,
    onOpenContextMenu,
  ]);

  // Initialize MapLibre GL JS once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    maplibregl.setWorkerUrl(`${window.location.origin}/maplibre-gl-worker.mjs`);

    const savedCamera = getUiLayoutSnapshot().mapCamera;
    const initObserver = useAppStore.getState().mapContext.observer;
    const initCenter: [number, number] = savedCamera
      ? [savedCamera.lon, savedCamera.lat]
      : [initObserver.lon, initObserver.lat];
    const initZoom = savedCamera ? savedCamera.zoom : 12.2;
    const isDarkInit = basemapModeRef.current === 'dark';

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: initCenter,
      zoom: initZoom,
      pitch: 0,
      bearing: 0,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: { compact: true },
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '© OpenStreetMap · AWS Terrarium DEM',
            maxzoom: 19,
          },
          terrarium: {
            type: 'raster-dem',
            tiles: [
              'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',
            ],
            tileSize: 256,
            encoding: 'terrarium',
            maxzoom: 14,
          },
        },
        layers: [
          {
            id: 'background-fallback',
            type: 'background',
            paint: { 'background-color': isDarkInit ? '#0a0a0a' : '#fafafa' },
          },
          {
            id: 'osm-tiles',
            type: 'raster',
            source: 'osm',
            paint: isDarkInit
              ? {
                  'raster-opacity': 0.85,
                  'raster-saturation': -0.9,
                  'raster-brightness-min': 0.04,
                  'raster-brightness-max': 0.34,
                  'raster-contrast': 0.3,
                }
              : {
                  'raster-opacity': 0.92,
                  'raster-saturation': -0.35,
                  'raster-brightness-min': 0.04,
                  'raster-brightness-max': 1,
                  'raster-contrast': 0.05,
                },
          },
          {
            id: 'terrain-hillshade',
            type: 'hillshade',
            source: 'terrarium',
            paint: isDarkInit
              ? {
                  'hillshade-exaggeration': 0.48,
                  'hillshade-shadow-color': '#050505',
                  'hillshade-highlight-color': '#404040',
                  'hillshade-accent-color': '#171717',
                }
              : {
                  'hillshade-exaggeration': 0.24,
                  'hillshade-shadow-color': '#525252',
                  'hillshade-highlight-color': '#ffffff',
                  'hillshade-accent-color': '#737373',
                },
          },
        ],
      },
    });

    map.on('error', () => {
      // Suppress transient tile errors offline; map keeps rendering GeoJSON overlays
    });

    map.on('load', () => {
      mapLoadedRef.current = true;
      setMapInstance(map);
      setMapLoadedState(true);

      map.addSource('viewshed-visible', { type: 'geojson', data: EMPTY_FC });
      map.addSource('viewshed-outline', { type: 'geojson', data: EMPTY_FC });
      map.addSource('los-line', { type: 'geojson', data: EMPTY_FC });
      map.addSource('observer-point', { type: 'geojson', data: EMPTY_FC });
      map.addSource('target-point', { type: 'geojson', data: EMPTY_FC });

      map.addLayer({
        id: 'viewshed-visible-fill',
        type: 'fill',
        source: 'viewshed-visible',
        paint: {
          'fill-color': isDarkInit ? '#3fb950' : '#297a3a',
          'fill-opacity': 0.26,
        },
      });

      map.addLayer({
        id: 'viewshed-outline-line',
        type: 'line',
        source: 'viewshed-outline',
        paint: {
          'line-color': isDarkInit ? '#ededed' : '#171717',
          'line-width': 1.25,
          'line-dasharray': [3, 2],
          'line-opacity': 0.7,
        },
      });

      map.addLayer({
        id: 'los-line-layer',
        type: 'line',
        source: 'los-line',
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 2.5,
        },
      });

      map.addLayer({
        id: 'observer-ring',
        type: 'circle',
        source: 'observer-point',
        paint: {
          'circle-radius': 10,
          'circle-color': isDarkInit
            ? 'rgba(237, 237, 237, 0.16)'
            : 'rgba(23, 23, 23, 0.14)',
          'circle-stroke-color': isDarkInit ? '#ededed' : '#171717',
          'circle-stroke-width': 2,
        },
      });

      map.addLayer({
        id: 'target-ring',
        type: 'circle',
        source: 'target-point',
        paint: {
          'circle-radius': 7,
          'circle-color': isDarkInit
            ? 'rgba(103, 184, 204, 0.2)'
            : 'rgba(14, 116, 144, 0.18)',
          'circle-stroke-color': isDarkInit ? '#67b8cc' : '#0e7490',
          'circle-stroke-width': 2,
        },
      });

      // Ensure latest persisted basemap mode is applied once all layers exist
      applyBasemapPaint(map, basemapModeRef.current);
    });

    let lastMoveCheck = 0;
    map.on('mousemove', (e) => {
      const now = performance.now();
      if (now - lastMoveCheck < 75) return;
      lastMoveCheck = now;
      const sample = sharedElevationProvider.getElevationSync(
        e.lngLat.lat,
        e.lngLat.lng
      );
      setCursorReadout({
        lat: e.lngLat.lat,
        lon: e.lngLat.lng,
        elevM: sample.elevationM,
        source: sample.source,
      });
    });

    const emitContextMenu = (point: maplibregl.Point, lngLat: maplibregl.LngLat) => {
      if (pickModeRef.current !== 'idle') return;
      const inspectObject = hitTestDrawingObject(
        map,
        objectsRef.current,
        point.x,
        point.y,
        { includeLocked: true }
      );
      const hitObject =
        inspectObject && !inspectObject.locked ? inspectObject : null;
      const elevSample = sharedElevationProvider.getElevationSync(lngLat.lat, lngLat.lng);
      const containerRect = containerRef.current?.getBoundingClientRect();
      const target: MapContextMenuTarget = {
        lat: lngLat.lat,
        lon: lngLat.lng,
        elevM: elevSample.elevationM,
        screenX: point.x,
        screenY: point.y,
        containerWidth: containerRect?.width ?? 800,
        containerHeight: containerRect?.height ?? 600,
        hitObject,
        inspectObject,
      };
      useAppStore.getState().setMapContext({
        lat: target.lat,
        lon: target.lon,
        elevM: target.elevM,
        lastPointerTarget: target,
      });

      if (callbacksRef.current.onOpenContextMenu) {
        callbacksRef.current.onOpenContextMenu(target);
      } else {
        setRegistryContextMenu({
          target,
          sections: contextMenuRegistry.getActiveActions(target),
        });
      }
    };

    const handleExternalContextMenu = (ev: Event) => {
      const customEv = ev as CustomEvent<MapContextMenuTarget>;
      if (!customEv.detail) return;
      const target = customEv.detail;
      useAppStore.getState().setMapContext({
        lat: target.lat,
        lon: target.lon,
        elevM: target.elevM,
        lastPointerTarget: target,
      });
      if (callbacksRef.current.onOpenContextMenu) {
        callbacksRef.current.onOpenContextMenu(target);
      } else {
        setRegistryContextMenu({
          target,
          sections: contextMenuRegistry.getActiveActions(target),
        });
      }
    };
    window.addEventListener('horizon:open-context-menu', handleExternalContextMenu);

    map.on('contextmenu', (e) => {
      e.originalEvent.preventDefault();
      emitContextMenu(e.point, e.lngLat);
    });

    let longPressTimer: number | null = null;
    let longPressStartPt: { x: number; y: number } | null = null;
    const cancelLongPress = () => {
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
      longPressStartPt = null;
    };

    map.on('touchstart', (e) => {
      if (e.points.length !== 1 || pickModeRef.current !== 'idle') {
        cancelLongPress();
        return;
      }
      const pt = e.point;
      const ll = e.lngLat;
      longPressStartPt = { x: pt.x, y: pt.y };
      longPressTimer = window.setTimeout(() => {
        suppressClickUntilRef.current = performance.now() + 250;
        emitContextMenu(pt, ll);
        cancelLongPress();
      }, 520);
    });

    map.on('touchmove', (e) => {
      if (longPressStartPt && e.point) {
        const dist = Math.hypot(e.point.x - longPressStartPt.x, e.point.y - longPressStartPt.y);
        if (dist > 10) cancelLongPress();
      }
    });

    map.on('touchend', cancelLongPress);
    map.on('touchcancel', cancelLongPress);

    map.on('moveend', () => {
      const center = map.getCenter();
      const zoom = map.getZoom();
      useAppStore.getState().setMapContext({
        lat: center.lat,
        lon: center.lng,
        zoom,
      });
      callbacksRef.current.onChangeMapCamera?.({
        lat: center.lat,
        lon: center.lng,
        zoom,
      });
    });

    map.on('click', async (e) => {
      if (performance.now() < suppressClickUntilRef.current) return;
      const mode = pickModeRef.current;

      if (mode === 'idle') {
        const drawnHit = hitTestDrawingObject(
          map,
          objectsRef.current,
          e.point.x,
          e.point.y,
          { includeLocked: true }
        );
        if (drawnHit && canInspectMapObject(drawnHit)) {
          callbacksRef.current.onSelectObject(drawnHit);
          return;
        }
        callbacksRef.current.onEmptyMapClick?.();
        return;
      }

      const { lat, lng } = e.lngLat;
      const sample = await sharedElevationProvider.getElevation(lat, lng);
      setCursorReadout({
        lat,
        lon: lng,
        elevM: sample.elevationM,
        source: sample.source,
      });

      if (mode === 'pick_observer') {
        callbacksRef.current.onPickObserver(lat, lng, sample.elevationM);
      } else if (mode === 'pick_target') {
        callbacksRef.current.onPickTarget(lat, lng);
      } else if (mode === 'pick_poi') {
        window.dispatchEvent(
          new CustomEvent('horizon:pick-poi-coords', {
            detail: { lat, lon: lng, elevM: sample.elevationM },
          })
        );
        callbacksRef.current.onChangePickMode('idle');
      } else if (mode === 'pick_dev_mock_gps') {
        window.dispatchEvent(
          new CustomEvent('horizon:pick-dev-mock-gps', {
            detail: { lat, lon: lng, elevM: sample.elevationM },
          })
        );
        callbacksRef.current.onChangePickMode('idle');
      } else if (mode === 'move_object' && movingObjectIdRef.current) {
        callbacksRef.current.onMoveObjectCoords(
          movingObjectIdRef.current,
          lat,
          lng,
          sample.elevationM
        );
      }
    });

    mapRef.current = map;

    return () => {
      window.removeEventListener('horizon:open-context-menu', handleExternalContextMenu);
      mapLoadedRef.current = false;
      setMapLoadedState(false);
      setMapInstance(null);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update basemap paint mode (Light OSM vs Monochromatic Dark)
  useEffect(() => {
    useAppStore.getState().setMapContext({ basemapMode });
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    applyBasemapPaint(map, basemapMode);
  }, [basemapMode]);

  // Fly to requested coordinates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo({
      center: [flyToTarget.lon, flyToTarget.lat],
      zoom: Math.max(map.getZoom(), 13),
      duration: 550,
    });
  }, [flyToTarget]);

  const demSourceText =
    cursorReadout.source === 'terrarium_live'
      ? t('map.demSourceLive')
      : cursorReadout.source === 'terrarium_cache'
        ? t('map.demSourceCache')
        : t('map.demSourceFallback');

  return (
    <div
      data-panel-id="map_stage"
      className="relative w-full h-full min-h-0 overflow-hidden isolate bg-[var(--canvas-bg)]"
    >
      <div
        ref={containerRef}
        className={`w-full h-full overflow-hidden ${
          pickMode !== 'idle' || drawingActive ? 'cursor-crosshair' : ''
        }`}
      />

      {/* Top-Left Sync Badge, Map Action Toolbar & Picking Hint Stack */}
      <div className="absolute top-3 left-3 z-10 flex flex-col items-start gap-1.5 max-w-[calc(100%-5rem)] pointer-events-none">
        {topLeftSlot}
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() =>
              onChangePickMode(pickMode === 'pick_observer' ? 'idle' : 'pick_observer')
            }
            className={`min-h-[44px] md:min-h-[32px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[var(--ring-card)] ${
              pickMode === 'pick_observer'
                ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                : 'bg-[var(--surface-elevated)]/95 backdrop-blur-md border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
            }`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span>{t('map.pickObserverBtn')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onChangePickMode(pickMode === 'pick_target' ? 'idle' : 'pick_target')
            }
            className={`min-h-[44px] md:min-h-[32px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[var(--ring-card)] ${
              pickMode === 'pick_target'
                ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                : 'bg-[var(--surface-elevated)]/95 backdrop-blur-md border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span>{t('map.pickTargetBtn')}</span>
          </button>

          <SegmentedControl<'osm' | 'dark'>
            value={basemapMode}
            onChange={onChangeBasemapMode}
            size="md"
            className="bg-[var(--surface-elevated)]/95 backdrop-blur-md shadow-[var(--ring-card)] font-mono"
            options={[
              { value: 'osm', label: t('map.mapStyleOsm') },
              { value: 'dark', label: t('map.mapStyleDark') },
            ]}
          />
        </div>

        {/* Picking Instruction Prompt */}
        {pickMode !== 'idle' && (
          <div className="pointer-events-auto flex items-center gap-2 bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] rounded-[6px] px-3 py-1.5 text-xs font-mono shadow-[var(--ring-card)] max-w-full">
            <span className="truncate">
              {pickMode === 'pick_observer'
                ? t('map.pickingObserverHint')
                : pickMode === 'pick_target'
                  ? t('map.pickingTargetHint')
                  : pickMode === 'pick_poi'
                    ? t('map.pickingPoiHint')
                    : pickMode === 'pick_dev_mock_gps'
                      ? t('map.pickingDevMockGpsHint')
                      : t('map.pickingMoveObjectHint')}
            </span>
            <button
              type="button"
              onClick={() => onChangePickMode('idle')}
              className="min-w-[32px] min-h-[32px] md:min-w-0 md:min-h-0 flex items-center justify-center opacity-75 hover:opacity-100 cursor-pointer shrink-0"
              title={t('map.cancelPickBtn')}
              aria-label={t('map.cancelPickBtn')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Optional Pluggable Map Data Overlays Slot */}
      {renderOverlaySlot?.({
        map: mapInstance,
        mapLoaded: mapLoadedState,
        basemapMode,
        suppressInteractions: pickMode !== 'idle',
        topRightControlHost,
      })}

      {/* Global Application Map Context Menu */}
      {contextMenuSlot ?? (
        <MapContextMenu
          target={registryContextMenu?.target ?? null}
          sections={registryContextMenu?.sections ?? []}
          onClose={() => setRegistryContextMenu(null)}
        />
      )}

      {/* Top-Right Zoom & Center Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          title={t('map.zoomIn')}
          aria-label={t('map.zoomIn')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)]"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          title={t('map.zoomOut')}
          aria-label={t('map.zoomOut')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)]"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            const obs = useAppStore.getState().mapContext.observer;
            mapRef.current?.flyTo({
              center: [obs.lon, obs.lat],
              zoom: 12.2,
              duration: 500,
            });
          }}
          title={t('map.centerOnDefault')}
          aria-label={t('map.centerOnDefault')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)]"
        >
          <LocateFixed className="w-4 h-4" />
        </button>
        <div ref={setTopRightControlHost} className="contents" />
      </div>

      {/* Bottom-Left Coordinate & Elevation Readout + Legend */}
      <div className="absolute bottom-3 left-3 z-10 bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] rounded-[6px] px-3 py-1.5 flex flex-wrap items-center gap-3 text-[11px] shadow-[var(--ring-card)]">
        <span className="font-mono tabular-nums text-[var(--text-primary)]">
          {cursorReadout.lat.toFixed(5)}, {cursorReadout.lon.toFixed(5)}
        </span>
        <span className="text-[var(--border-subtle)]" aria-hidden="true">
          ·
        </span>
        <span className="font-mono tabular-nums text-[var(--status-clear)] font-medium">
          {cursorReadout.elevM.toFixed(1)} {t('map.elevationUnit')}
        </span>
        <span className="text-[var(--border-subtle)]" aria-hidden="true">
          ·
        </span>
        <span className="font-mono text-[var(--text-muted)]">{demSourceText}</span>
        {(mapContext.viewshedActive || mapContext.losStatus) && (
          <>
            <span className="text-[var(--border-subtle)]" aria-hidden="true">
              ·
            </span>
            <span className="flex items-center gap-2 font-mono text-[var(--text-muted)]">
              {mapContext.viewshedActive && (
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--status-clear)]/30 border border-[var(--status-clear)]" />
                  <span>{t('map.legendVisible')}</span>
                </span>
              )}
              {mapContext.losStatus && (
                <span className="flex items-center gap-1">
                  <span
                    className={`w-3 h-0.5 ${
                      mapContext.losStatus === 'clear'
                        ? 'bg-[var(--status-clear)]'
                        : 'bg-[var(--status-blocked)]'
                    }`}
                  />
                  <span>
                    {mapContext.losStatus === 'clear'
                      ? t('map.legendLosClear')
                      : t('map.legendLosBlocked')}
                  </span>
                </span>
              )}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
