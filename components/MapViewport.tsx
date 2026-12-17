'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  LocateFixed,
  Map as MapIcon,
  Minus,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import { formatMgrs, formatUtm } from '@/lib/grid/mgrs';
import { formatWgs84Dms } from '@/lib/grid/wgs84';
import {
  getUiLayoutServerSnapshot,
  getUiLayoutSnapshot,
  subscribeUiLayout,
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
import { MapContextMenu } from './map/MapContextMenu';
import type { MapObject } from '@/lib/types/domain';

export type MapPickMode =
  | 'idle'
  | 'pick_observer'
  | 'pick_virtual_observer'
  | 'pick_target'
  | 'move_object'
  | 'pick_poi'
  | 'pick_plugin_coords';

export interface MapViewportOverlayContext {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
  suppressInteractions: boolean;
  topRightControlHost: HTMLElement | null;
  bottomLeftControlHost: HTMLElement | null;
}

interface MapViewportProps {
  objects: MapObject[];
  editingLayerId: string | null;
  movingObjectId: string | null;
  pickMode: MapPickMode;
  onChangePickMode: (mode: MapPickMode) => void;
  pluginPickHint?: string | null;
  onPickedPluginCoords?: (lat: number, lon: number, elevM: number) => void;
  basemapMode: 'osm' | 'dark';
  onChangeBasemapMode: (mode: 'osm' | 'dark') => void;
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
  flyToTarget: { lat: number; lon: number; zoom?: number; ts: number } | null;
  drawingActive?: boolean;
  mobileMode?: boolean;
  renderOverlaySlot?: (ctx: MapViewportOverlayContext) => React.ReactNode;
  contextMenuSlot?: React.ReactNode;
}

const DEFAULT_MAP_VIEW = {
  lat: 49.4235,
  lon: 20.9035,
  elevM: 850,
  zoom: 12.2,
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
  }
}

export function MapViewport({
  objects,
  editingLayerId: _editingLayerId,
  movingObjectId,
  pickMode,
  onChangePickMode,
  pluginPickHint = null,
  onPickedPluginCoords,
  basemapMode,
  onChangeBasemapMode,
  onMoveObjectCoords,
  onSelectObject,
  onEmptyMapClick,
  onChangeMapCamera,
  onOpenContextMenu,
  flyToTarget,
  drawingActive = false,
  mobileMode = false,
  renderOverlaySlot,
  contextMenuSlot,
}: MapViewportProps) {
  void _editingLayerId;
  const { t } = useI18n();
  const activeGridSystem = useAppStore((s) => s.activeGridSystem);
  const uiLayout = useSyncExternalStore(
    subscribeUiLayout,
    getUiLayoutSnapshot,
    getUiLayoutServerSnapshot
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const attributionControlRef = useRef<maplibregl.AttributionControl | null>(null);
  const mapLoadedRef = useRef(false);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [mapLoadedState, setMapLoadedState] = useState(false);
  const [topRightControlHost, setTopRightControlHost] = useState<HTMLDivElement | null>(
    null
  );
  const [bottomLeftControlHost, setBottomLeftControlHost] =
    useState<HTMLDivElement | null>(null);
  const [registryContextMenu, setRegistryContextMenu] = useState<{
    target: MapContextMenuTarget;
    sections: MapContextMenuSection[];
  } | null>(null);

  const [cursorReadout, setCursorReadout] = useState<{
    lat: number;
    lon: number;
    elevM: number;
  }>({
    lat: DEFAULT_MAP_VIEW.lat,
    lon: DEFAULT_MAP_VIEW.lon,
    elevM: DEFAULT_MAP_VIEW.elevM,
  });

  // Keep latest callbacks/state accessible to MapLibre event listeners without recreating map
  const pickModeRef = useRef<MapPickMode>(pickMode);
  const objectsRef = useRef<MapObject[]>(objects);
  const movingObjectIdRef = useRef<string | null>(movingObjectId);
  const basemapModeRef = useRef<'osm' | 'dark'>(basemapMode);
  const suppressClickUntilRef = useRef(0);

  const callbacksRef = useRef({
    onChangePickMode,
    onPickedPluginCoords,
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
      onPickedPluginCoords,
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
    onPickedPluginCoords,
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
    const initCenter: [number, number] = savedCamera
      ? [savedCamera.lon, savedCamera.lat]
      : [DEFAULT_MAP_VIEW.lon, DEFAULT_MAP_VIEW.lat];
    const initZoom = savedCamera ? savedCamera.zoom : DEFAULT_MAP_VIEW.zoom;
    const isDarkInit = basemapModeRef.current === 'dark';

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: initCenter,
      zoom: initZoom,
      pitch: 0,
      bearing: 0,
      dragRotate: false,
      pitchWithRotate: false,
      attributionControl: false,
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

      // Ensure latest persisted basemap mode is applied once all base layers exist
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
      const mgrsStr = formatMgrs(e.lngLat.lat, e.lngLat.lng, 1);
      useAppStore.getState().setCursorMgrs(mgrsStr);
      setCursorReadout({
        lat: e.lngLat.lat,
        lon: e.lngLat.lng,
        elevM: sample.elevationM,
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
      useAppStore.getState().setCursorMgrs(formatMgrs(lat, lng, 1));
      setCursorReadout({
        lat,
        lon: lng,
        elevM: sample.elevationM,
      });

      if (mode === 'pick_observer') {
        window.dispatchEvent(
          new CustomEvent('horizon:set-observer', {
            detail: { lat, lon: lng, elevM: sample.elevationM, openPanel: true },
          })
        );
        callbacksRef.current.onChangePickMode('idle');
      } else if (mode === 'pick_virtual_observer') {
        window.dispatchEvent(
          new CustomEvent('horizon:set-virtual-observer', {
            detail: { lat, lon: lng, elevM: sample.elevationM, openPanel: true },
          })
        );
        callbacksRef.current.onChangePickMode('idle');
      } else if (mode === 'pick_target') {
        window.dispatchEvent(
          new CustomEvent('horizon:check-los', {
            detail: { toLat: lat, toLon: lng, openTray: true },
          })
        );
        callbacksRef.current.onChangePickMode('idle');
      } else if (mode === 'pick_poi') {
        window.dispatchEvent(
          new CustomEvent('horizon:pick-poi-coords', {
            detail: { lat, lon: lng, elevM: sample.elevationM },
          })
        );
        callbacksRef.current.onChangePickMode('idle');
      } else if (mode === 'pick_plugin_coords') {
        callbacksRef.current.onPickedPluginCoords?.(lat, lng, sample.elevationM);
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

  // Toggle MapLibre bottom-right attribution badge dynamically from Options -> Map
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedState) return;
    const existing = attributionControlRef.current;

    if (uiLayout.showMapAttribution) {
      if (!existing) {
        const ctrl = new maplibregl.AttributionControl({ compact: true });
        attributionControlRef.current = ctrl;
        map.addControl(ctrl, 'bottom-right');
      }
    } else if (existing) {
      try {
        map.removeControl(existing);
      } catch {
        // Ignore if already removed
      }
      attributionControlRef.current = null;
    }
  }, [mapLoadedState, uiLayout.showMapAttribution]);

  // Fly to requested coordinates
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyToTarget) return;
    map.flyTo({
      center: [flyToTarget.lon, flyToTarget.lat],
      zoom:
        typeof flyToTarget.zoom === 'number'
          ? flyToTarget.zoom
          : Math.max(map.getZoom(), 13),
      duration: 550,
    });
  }, [flyToTarget]);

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

      {/* Top-Left Picking Hint Stack */}
      <div className="absolute top-3 left-3 z-20 flex flex-col items-start gap-1.5 max-w-[calc(100%-13.5rem)] pointer-events-none">
        {/* Picking Instruction Prompt */}
        {pickMode !== 'idle' && (
          <div className="pointer-events-auto flex items-center gap-2 bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] rounded-[6px] px-3 py-1.5 text-xs font-mono shadow-[var(--ring-card)] max-w-full">
            <span className="truncate">
              {pickMode === 'pick_observer'
                ? t('map.pickingObserverHint')
                : pickMode === 'pick_virtual_observer'
                  ? t('map.pickingVirtualObserverHint')
                  : pickMode === 'pick_target'
                    ? t('map.pickingTargetHint')
                    : pickMode === 'pick_poi'
                      ? t('map.pickingPoiHint')
                      : pickMode === 'pick_plugin_coords'
                        ? pluginPickHint || t('map.pickingPoiHint')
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
        bottomLeftControlHost,
      })}

      {/* Shared Bottom-Left Telemetry Stack Portal Host */}
      <div
        ref={setBottomLeftControlHost}
        className="absolute bottom-14 left-3 z-20 w-[min(320px,calc(100%-24px))] max-h-[calc(100%-130px)] overflow-y-auto flex flex-col gap-2 pointer-events-none"
      />

      {/* Global Application Map Context Menu */}
      {contextMenuSlot ?? (
        <MapContextMenu
          target={registryContextMenu?.target ?? null}
          sections={registryContextMenu?.sections ?? []}
          onClose={() => setRegistryContextMenu(null)}
        />
      )}

      {/* Top-Right Basemap Switcher, Zoom & Center Controls */}
      {mobileMode ? (
        <div className="absolute top-2.5 right-2.5 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] z-[28] flex flex-col items-end gap-1.5 pointer-events-none">
          {/* Priority Glove-Friendly Center + Zoom Cluster */}
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                mapRef.current?.flyTo({
                  center: [DEFAULT_MAP_VIEW.lon, DEFAULT_MAP_VIEW.lat],
                  zoom: DEFAULT_MAP_VIEW.zoom,
                  duration: 500,
                });
              }}
              title={t('map.centerOnDefault')}
              aria-label={t('map.centerOnDefault')}
              className="min-w-[48px] min-h-[48px] w-12 h-12 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border border-[var(--border-strong)] hover:opacity-90 active:scale-95 flex items-center justify-center cursor-pointer transition-all shadow-[var(--shadow-popover)] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
            >
              <LocateFixed className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              title={t('map.zoomIn')}
              aria-label={t('map.zoomIn')}
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] active:scale-95 flex items-center justify-center cursor-pointer transition-all shadow-[var(--ring-card)] shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() =>
                onChangeBasemapMode(basemapMode === 'dark' ? 'osm' : 'dark')
              }
              aria-pressed={basemapMode === 'dark'}
              title={
                basemapMode === 'dark'
                  ? t('map.basemapSwitchToLight')
                  : t('map.basemapSwitchToDark')
              }
              aria-label={
                basemapMode === 'dark'
                  ? t('map.basemapSwitchToLight')
                  : t('map.basemapSwitchToDark')
              }
              className={`relative min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
                basemapMode === 'dark'
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:opacity-90'
                  : 'bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
              }`}
            >
              <MapIcon className="w-4 h-4 shrink-0" />
              <span
                aria-hidden="true"
                className={`absolute bottom-1 right-1 w-3 h-3 rounded-full flex items-center justify-center ${
                  basemapMode === 'dark'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                }`}
              >
                {basemapMode === 'dark' ? (
                  <Moon className="w-2.5 h-2.5" />
                ) : (
                  <Sun className="w-2.5 h-2.5" />
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomOut()}
              title={t('map.zoomOut')}
              aria-label={t('map.zoomOut')}
              className="min-w-[44px] min-h-[44px] w-11 h-11 rounded-[6px] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] active:scale-95 flex items-center justify-center cursor-pointer transition-all shadow-[var(--ring-card)] shrink-0"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>
          <div
            ref={setTopRightControlHost}
            className="pointer-events-auto flex flex-col items-end gap-1"
          />
        </div>
      ) : (
        <div className="absolute top-3 right-3 z-[28] flex flex-col items-end gap-1 pointer-events-none">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() =>
                onChangeBasemapMode(basemapMode === 'dark' ? 'osm' : 'dark')
              }
              aria-pressed={basemapMode === 'dark'}
              title={
                basemapMode === 'dark'
                  ? t('map.basemapSwitchToLight')
                  : t('map.basemapSwitchToDark')
              }
              aria-label={
                basemapMode === 'dark'
                  ? t('map.basemapSwitchToLight')
                  : t('map.basemapSwitchToDark')
              }
              className={`relative min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] backdrop-blur-md border flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)] shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
                basemapMode === 'dark'
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] hover:opacity-90'
                  : 'bg-[var(--surface-elevated)]/95 border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
              }`}
            >
              <MapIcon className="w-4 h-4 shrink-0" />
              <span
                aria-hidden="true"
                className={`absolute bottom-1 right-1 w-3 h-3 rounded-full flex items-center justify-center ${
                  basemapMode === 'dark'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-[var(--surface-elevated)] text-[var(--text-primary)]'
                }`}
              >
                {basemapMode === 'dark' ? (
                  <Moon className="w-2.5 h-2.5" />
                ) : (
                  <Sun className="w-2.5 h-2.5" />
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={() => mapRef.current?.zoomIn()}
              title={t('map.zoomIn')}
              aria-label={t('map.zoomIn')}
              className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)] shrink-0"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            title={t('map.zoomOut')}
            aria-label={t('map.zoomOut')}
            className="pointer-events-auto min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)]"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              mapRef.current?.flyTo({
                center: [DEFAULT_MAP_VIEW.lon, DEFAULT_MAP_VIEW.lat],
                zoom: DEFAULT_MAP_VIEW.zoom,
                duration: 500,
              });
            }}
            title={t('map.centerOnDefault')}
            aria-label={t('map.centerOnDefault')}
            className="pointer-events-auto min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)]"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
          <div
            ref={setTopRightControlHost}
            className="pointer-events-auto flex flex-col items-end gap-1"
          />
        </div>
      )}

      {/* Bottom-Left Coordinate & Elevation Readout */}
      {uiLayout.showMapCoordsBar && (
        <div
          className={`absolute z-20 border border-[var(--border-subtle)] rounded-[6px] px-3 py-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] max-w-[calc(100%-24px)] shadow-[var(--ring-card)] ${
            mobileMode
              ? 'bottom-2.5 left-2.5 bg-[var(--surface-elevated)] pb-[calc(0.375rem+env(safe-area-inset-bottom))]'
              : 'bottom-3 left-3 bg-[var(--surface-elevated)]/95 backdrop-blur-md'
          }`}
        >
          {uiLayout.showSecondaryWgs84 && (
            <>
              <span className="font-mono tabular-nums text-[var(--text-primary)]">
                {cursorReadout.lat.toFixed(5)}, {cursorReadout.lon.toFixed(5)}
              </span>
              <span className="text-[var(--border-subtle)]" aria-hidden="true">
                ·
              </span>
            </>
          )}
          <span className="font-mono tabular-nums text-[var(--text-primary)] font-medium">
            {activeGridSystem === 'utm'
              ? `UTM ${formatUtm(cursorReadout.lat, cursorReadout.lon)}`
              : activeGridSystem === 'wgs84'
                ? formatWgs84Dms(cursorReadout.lat, cursorReadout.lon)
                : `MGRS ${formatMgrs(cursorReadout.lat, cursorReadout.lon, 1)}`}
          </span>
          <span className="text-[var(--border-subtle)]" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-[var(--status-clear)] font-medium">
            {cursorReadout.elevM.toFixed(1)} {t('map.elevationUnit')}
          </span>
        </div>
      )}
    </div>
  );
}
