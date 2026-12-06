'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Crosshair,
  Eye,
  LocateFixed,
  MapPinPlus,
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
import type { MapContextMenuTarget } from '@/lib/map/contextMenuTypes';
import type {
  ElevationSourceMode,
  LosProfileResult,
  MapObject,
  ViewshedResult,
  VisibilityConfig,
} from '@/lib/types/domain';

export type MapPickMode =
  | 'idle'
  | 'pick_observer'
  | 'pick_target'
  | 'pick_object'
  | 'move_object';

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
  visibilityConfig: VisibilityConfig;
  viewshedResult: ViewshedResult | null;
  losProfile: LosProfileResult | null;
  pickMode: MapPickMode;
  onChangePickMode: (mode: MapPickMode) => void;
  basemapMode: 'osm' | 'dark';
  onChangeBasemapMode: (mode: 'osm' | 'dark') => void;
  onPickObserver: (lat: number, lon: number, elevM: number) => void;
  onPickTarget: (lat: number, lon: number) => void;
  onPickNewObjectCoords: (lat: number, lon: number, elevM: number) => void;
  onMoveObjectCoords: (
    objectId: string,
    lat: number,
    lon: number,
    elevM: number
  ) => void;
  onSelectObject: (obj: MapObject) => void;
  onChangeMapCamera?: (camera: SavedMapCamera) => void;
  onOpenContextMenu?: (target: MapContextMenuTarget) => void;
  flyToTarget: { lat: number; lon: number; ts: number } | null;
  drawingActive?: boolean;
  renderOverlaySlot?: (ctx: MapViewportOverlayContext) => React.ReactNode;
  contextMenuSlot?: React.ReactNode;
}

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

const KIND_COLOR_LIGHT: Record<MapObject['kind'], string> = {
  observation_post: '#171717',
  relay: '#0e7490',
  landmark: '#666666',
  hazard: '#dc2626',
};

const KIND_COLOR_DARK: Record<MapObject['kind'], string> = {
  observation_post: '#ededed',
  relay: '#67b8cc',
  landmark: '#8a8a8a',
  hazard: '#f87171',
};

function buildObjectsFeatureCollection(
  objects: MapObject[],
  kindColors: Record<MapObject['kind'], string>,
  editingLayerId: string | null,
  movingObjectId: string | null,
  overrideCoords?: { id: string; lat: number; lon: number }
): GeoJSON.FeatureCollection {
  const standardObjects = objects.filter(
    (obj) => !obj.horizonFeatureType || obj.horizonFeatureType === 'map_object'
  );
  return {
    type: 'FeatureCollection',
    features: standardObjects.map((obj) => {
      const isOverride = overrideCoords && overrideCoords.id === obj.id;
      return {
        type: 'Feature',
        properties: {
          id: obj.id,
          layerId: obj.layerId,
          name: obj.name,
          kind: obj.kind,
          status: obj.status,
          isEditingLayer: obj.layerId === editingLayerId,
          isMoving: obj.id === movingObjectId,
          locked: Boolean(obj.locked),
          color: kindColors[obj.kind],
        },
        geometry: {
          type: 'Point',
          coordinates: [
            isOverride ? overrideCoords.lon : obj.lon,
            isOverride ? overrideCoords.lat : obj.lat,
          ],
        },
      };
    }),
  };
}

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
    map.setPaintProperty('objects-circles', 'circle-stroke-color', '#121212');
    map.setPaintProperty('objects-labels', 'text-color', '#f2f2f2');
    map.setPaintProperty('objects-labels', 'text-halo-color', '#0a0a0a');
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
    map.setPaintProperty('objects-circles', 'circle-stroke-color', '#ffffff');
    map.setPaintProperty('objects-labels', 'text-color', '#171717');
    map.setPaintProperty('objects-labels', 'text-halo-color', '#fafafa');
    map.setPaintProperty('observer-ring', 'circle-color', 'rgba(23, 23, 23, 0.14)');
    map.setPaintProperty('observer-ring', 'circle-stroke-color', '#171717');
    map.setPaintProperty('target-ring', 'circle-color', 'rgba(14, 116, 144, 0.18)');
    map.setPaintProperty('target-ring', 'circle-stroke-color', '#0e7490');
  }
}

export function MapViewport({
  objects,
  editingLayerId,
  movingObjectId,
  visibilityConfig,
  viewshedResult,
  losProfile,
  pickMode,
  onChangePickMode,
  basemapMode,
  onChangeBasemapMode,
  onPickObserver,
  onPickTarget,
  onPickNewObjectCoords,
  onMoveObjectCoords,
  onSelectObject,
  onChangeMapCamera,
  onOpenContextMenu,
  flyToTarget,
  drawingActive = false,
  renderOverlaySlot,
  contextMenuSlot,
}: MapViewportProps) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const mapLoadedRef = useRef(false);
  const [mapInstance, setMapInstance] = useState<maplibregl.Map | null>(null);
  const [mapLoadedState, setMapLoadedState] = useState(false);
  const [topRightControlHost, setTopRightControlHost] = useState<HTMLDivElement | null>(
    null
  );

  const [cursorReadout, setCursorReadout] = useState<{
    lat: number;
    lon: number;
    elevM: number;
    source: ElevationSourceMode;
  }>({
    lat: visibilityConfig.observerLat,
    lon: visibilityConfig.observerLon,
    elevM: 1094,
    source: 'terrarium_live',
  });

  // Keep latest callbacks/state accessible to MapLibre event listeners without recreating map
  const pickModeRef = useRef<MapPickMode>(pickMode);
  const objectsRef = useRef<MapObject[]>(objects);
  const editingLayerIdRef = useRef<string | null>(editingLayerId);
  const movingObjectIdRef = useRef<string | null>(movingObjectId);
  const basemapModeRef = useRef<'osm' | 'dark'>(basemapMode);
  const draggingObjectIdRef = useRef<string | null>(null);
  const didDragMoveRef = useRef(false);
  const suppressClickUntilRef = useRef(0);

  const callbacksRef = useRef({
    onPickObserver,
    onPickTarget,
    onPickNewObjectCoords,
    onMoveObjectCoords,
    onSelectObject,
    onChangeMapCamera,
    onOpenContextMenu,
  });

  useEffect(() => {
    pickModeRef.current = pickMode;
    objectsRef.current = objects;
    editingLayerIdRef.current = editingLayerId;
    movingObjectIdRef.current = movingObjectId;
    basemapModeRef.current = basemapMode;
    callbacksRef.current = {
      onPickObserver,
      onPickTarget,
      onPickNewObjectCoords,
      onMoveObjectCoords,
      onSelectObject,
      onChangeMapCamera,
      onOpenContextMenu,
    };
  }, [
    pickMode,
    objects,
    editingLayerId,
    movingObjectId,
    basemapMode,
    onPickObserver,
    onPickTarget,
    onPickNewObjectCoords,
    onMoveObjectCoords,
    onSelectObject,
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
      : [visibilityConfig.observerLon, visibilityConfig.observerLat];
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
      map.addSource('objects-points', { type: 'geojson', data: EMPTY_FC });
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
        id: 'objects-circles',
        type: 'circle',
        source: 'objects-points',
        paint: {
          'circle-radius': [
            'case',
            ['==', ['get', 'isMoving'], true],
            9,
            ['==', ['get', 'isEditingLayer'], true],
            8,
            6.5,
          ],
          'circle-color': ['get', 'color'],
          'circle-opacity': [
            'case',
            ['==', ['get', 'status'], 'inactive'],
            0.35,
            1,
          ],
          'circle-stroke-color': isDarkInit ? '#121212' : '#ffffff',
          'circle-stroke-width': [
            'case',
            ['==', ['get', 'isEditingLayer'], true],
            2.5,
            2,
          ],
          'circle-stroke-opacity': [
            'case',
            ['==', ['get', 'status'], 'inactive'],
            0.4,
            1,
          ],
        },
      });

      map.addLayer({
        id: 'objects-labels',
        type: 'symbol',
        source: 'objects-points',
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 11,
          'text-offset': [0, 1.35],
          'text-anchor': 'top',
        },
        paint: {
          'text-color': isDarkInit ? '#f2f2f2' : '#171717',
          'text-halo-color': isDarkInit ? '#0a0a0a' : '#fafafa',
          'text-halo-width': 1.8,
          'text-opacity': [
            'case',
            ['==', ['get', 'status'], 'inactive'],
            0.45,
            1,
          ],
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

    // Drag & Drop support ONLY for objects on the actively edited layer
    const finishObjectDrag = async (
      endEvent: maplibregl.MapMouseEvent | maplibregl.MapTouchEvent
    ) => {
      const dragId = draggingObjectIdRef.current;
      draggingObjectIdRef.current = null;
      map.dragPan.enable();
      map.getCanvas().style.cursor = '';

      if (!dragId || !didDragMoveRef.current) {
        didDragMoveRef.current = false;
        return;
      }
      didDragMoveRef.current = false;
      suppressClickUntilRef.current = performance.now() + 80;

      const { lat, lng } = endEvent.lngLat;
      const sample = await sharedElevationProvider.getElevation(lat, lng);
      callbacksRef.current.onMoveObjectCoords(dragId, lat, lng, sample.elevationM);
    };

    const startObjectDrag = (
      e: (maplibregl.MapMouseEvent | maplibregl.MapTouchEvent) & {
        features?: maplibregl.MapGeoJSONFeature[];
      }
    ) => {
      if (pickModeRef.current !== 'idle') return;
      const feat = e.features?.[0];
      const layerId = feat?.properties?.layerId;
      const objId = feat?.properties?.id;
      const isLocked = Boolean(feat?.properties?.locked);
      if (
        !objId ||
        isLocked ||
        !editingLayerIdRef.current ||
        layerId !== editingLayerIdRef.current
      ) {
        return;
      }
      e.preventDefault();
      draggingObjectIdRef.current = String(objId);
      didDragMoveRef.current = false;
      map.dragPan.disable();
      map.getCanvas().style.cursor = 'grabbing';
      map.once('mouseup', finishObjectDrag);
      map.once('touchend', finishObjectDrag);
    };

    map.on('mouseenter', 'objects-circles', (e) => {
      const feat = e.features?.[0];
      if (feat?.properties?.locked) {
        map.getCanvas().style.cursor = '';
        return;
      }
      if (
        pickModeRef.current === 'idle' &&
        editingLayerIdRef.current &&
        feat?.properties?.layerId === editingLayerIdRef.current
      ) {
        map.getCanvas().style.cursor = 'grab';
      } else if (pickModeRef.current === 'idle') {
        map.getCanvas().style.cursor = 'pointer';
      }
    });

    map.on('mouseleave', 'objects-circles', () => {
      if (!draggingObjectIdRef.current && pickModeRef.current === 'idle') {
        map.getCanvas().style.cursor = '';
      }
    });

    map.on('mousedown', 'objects-circles', startObjectDrag);
    map.on('touchstart', 'objects-circles', startObjectDrag);

    const updateDraggedObjectPreview = (lngLat: maplibregl.LngLat) => {
      const dragId = draggingObjectIdRef.current;
      if (!dragId) return;
      didDragMoveRef.current = true;
      const objSrc = map.getSource('objects-points') as
        | maplibregl.GeoJSONSource
        | undefined;
      if (!objSrc) return;
      const kindColors =
        basemapModeRef.current === 'dark' ? KIND_COLOR_DARK : KIND_COLOR_LIGHT;
      objSrc.setData(
        buildObjectsFeatureCollection(
          objectsRef.current,
          kindColors,
          editingLayerIdRef.current,
          movingObjectIdRef.current,
          { id: dragId, lat: lngLat.lat, lon: lngLat.lng }
        )
      );
    };

    let lastMoveCheck = 0;
    map.on('mousemove', (e) => {
      if (draggingObjectIdRef.current) {
        updateDraggedObjectPreview(e.lngLat);
      }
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
      const hitFeatures = map.queryRenderedFeatures(point, {
        layers: ['objects-circles'],
      });
      let hitObject: MapObject | null = null;
      if (hitFeatures.length > 0) {
        const objId = hitFeatures[0].properties?.id;
        const found = objectsRef.current.find((o) => o.id === objId) ?? null;
        hitObject = found && !found.locked ? found : null;
      } else {
        hitObject = hitTestDrawingObject(
          map,
          objectsRef.current,
          point.x,
          point.y
        );
      }
      const elevSample = sharedElevationProvider.getElevationSync(lngLat.lat, lngLat.lng);
      const containerRect = containerRef.current?.getBoundingClientRect();
      callbacksRef.current.onOpenContextMenu?.({
        lat: lngLat.lat,
        lon: lngLat.lng,
        elevM: elevSample.elevationM,
        screenX: point.x,
        screenY: point.y,
        containerWidth: containerRect?.width ?? 800,
        containerHeight: containerRect?.height ?? 600,
        hitObject,
      });
    };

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
      if (e.points.length !== 1 || pickModeRef.current !== 'idle' || draggingObjectIdRef.current) {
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
      if (draggingObjectIdRef.current) {
        updateDraggedObjectPreview(e.lngLat);
      }
    });

    map.on('touchend', cancelLongPress);
    map.on('touchcancel', cancelLongPress);

    map.on('moveend', () => {
      const center = map.getCenter();
      callbacksRef.current.onChangeMapCamera?.({
        lat: center.lat,
        lon: center.lng,
        zoom: map.getZoom(),
      });
    });

    map.on('click', async (e) => {
      if (performance.now() < suppressClickUntilRef.current) return;
      const mode = pickModeRef.current;

      if (mode === 'idle') {
        const hit = map.queryRenderedFeatures(e.point, {
          layers: ['objects-circles'],
        });
        if (hit.length > 0) {
          const objId = hit[0].properties?.id;
          const found = objectsRef.current.find((o) => o.id === objId);
          if (
            found &&
            !found.locked &&
            found.layerId === editingLayerIdRef.current
          ) {
            callbacksRef.current.onSelectObject(found);
            return;
          }
        }
        const drawnHit = hitTestDrawingObject(
          map,
          objectsRef.current,
          e.point.x,
          e.point.y
        );
        if (
          drawnHit &&
          !drawnHit.locked &&
          drawnHit.layerId === editingLayerIdRef.current
        ) {
          callbacksRef.current.onSelectObject(drawnHit);
          return;
        }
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
      } else if (mode === 'pick_object') {
        callbacksRef.current.onPickNewObjectCoords(lat, lng, sample.elevationM);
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
      mapLoadedRef.current = false;
      setMapLoadedState(false);
      setMapInstance(null);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update basemap paint mode (Light OSM vs Monochromatic Dark)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current) return;
    applyBasemapPaint(map, basemapMode);
  }, [basemapMode]);

  // Sync GeoJSON sources whenever state updates
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const kindColors = basemapMode === 'dark' ? KIND_COLOR_DARK : KIND_COLOR_LIGHT;
    const clearColor = basemapMode === 'dark' ? '#3fb950' : '#297a3a';
    const blockedColor = basemapMode === 'dark' ? '#f87171' : '#dc2626';

    const applySources = () => {
      if (!mapLoadedRef.current) return;

      const visSrc = map.getSource('viewshed-visible') as
        | maplibregl.GeoJSONSource
        | undefined;
      visSrc?.setData(viewshedResult ? viewshedResult.visiblePolygonGeoJson : EMPTY_FC);

      const outSrc = map.getSource('viewshed-outline') as
        | maplibregl.GeoJSONSource
        | undefined;
      outSrc?.setData(viewshedResult ? viewshedResult.sectorOutlineGeoJson : EMPTY_FC);

      const losSrc = map.getSource('los-line') as maplibregl.GeoJSONSource | undefined;
      if (losSrc) {
        if (losProfile) {
          losSrc.setData({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: {
                  color: losProfile.isClear ? clearColor : blockedColor,
                },
                geometry: {
                  type: 'LineString',
                  coordinates: [
                    [losProfile.fromLon, losProfile.fromLat],
                    [losProfile.toLon, losProfile.toLat],
                  ],
                },
              },
            ],
          });
        } else {
          losSrc.setData(EMPTY_FC);
        }
      }

      const objSrc = map.getSource('objects-points') as
        | maplibregl.GeoJSONSource
        | undefined;
      objSrc?.setData(
        buildObjectsFeatureCollection(
          objects,
          kindColors,
          editingLayerId,
          movingObjectId
        )
      );

      const obsSrc = map.getSource('observer-point') as
        | maplibregl.GeoJSONSource
        | undefined;
      obsSrc?.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {},
            geometry: {
              type: 'Point',
              coordinates: [visibilityConfig.observerLon, visibilityConfig.observerLat],
            },
          },
        ],
      });

      const tgtSrc = map.getSource('target-point') as
        | maplibregl.GeoJSONSource
        | undefined;
      tgtSrc?.setData(
        losProfile
          ? {
              type: 'FeatureCollection',
              features: [
                {
                  type: 'Feature',
                  properties: {},
                  geometry: {
                    type: 'Point',
                    coordinates: [losProfile.toLon, losProfile.toLat],
                  },
                },
              ],
            }
          : EMPTY_FC
      );
    };

    if (mapLoadedRef.current) {
      applySources();
    } else {
      map.once('load', applySources);
    }
  }, [
    objects,
    editingLayerId,
    movingObjectId,
    visibilityConfig,
    viewshedResult,
    losProfile,
    basemapMode,
  ]);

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
      className="relative w-full h-full min-h-0 bg-[var(--canvas-bg)]"
    >
      <div
        ref={containerRef}
        className={`w-full h-full ${
          pickMode !== 'idle' || drawingActive ? 'cursor-crosshair' : ''
        }`}
      />

      {/* Top-Left Map Action Toolbar */}
      <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-1.5 max-w-[calc(100%-5rem)]">
        <button
          type="button"
          onClick={() =>
            onChangePickMode(pickMode === 'pick_observer' ? 'idle' : 'pick_observer')
          }
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[var(--ring-card)] ${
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
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[var(--ring-card)] ${
            pickMode === 'pick_target'
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-elevated)]/95 backdrop-blur-md border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5 shrink-0" />
          <span>{t('map.pickTargetBtn')}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onChangePickMode(pickMode === 'pick_object' ? 'idle' : 'pick_object')
          }
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-[var(--ring-card)] ${
            pickMode === 'pick_object'
              ? 'bg-[var(--status-clear)] border-[var(--status-clear)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-elevated)]/95 backdrop-blur-md border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
          }`}
        >
          <MapPinPlus className="w-3.5 h-3.5 shrink-0" />
          <span>{t('map.addObjectOnMapBtn')}</span>
        </button>

        <div className="flex items-center bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] rounded-[6px] p-0.5 shadow-[var(--ring-card)]">
          <button
            type="button"
            onClick={() => onChangeBasemapMode('osm')}
            className={`px-2 py-1 text-[11px] font-mono rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
              basemapMode === 'osm'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t('map.mapStyleOsm')}
          </button>
          <button
            type="button"
            onClick={() => onChangeBasemapMode('dark')}
            className={`px-2 py-1 text-[11px] font-mono rounded-[4px] transition-colors whitespace-nowrap cursor-pointer ${
              basemapMode === 'dark'
                ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {t('map.mapStyleDark')}
          </button>
        </div>
      </div>

      {/* Picking Instruction Prompt */}
      {pickMode !== 'idle' && (
        <div className="absolute top-14 left-3 z-10 flex items-center gap-2 bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] rounded-[6px] px-3 py-1.5 text-xs font-mono shadow-[var(--ring-card)] max-w-[calc(100%-24px)]">
          <span className="truncate">
            {pickMode === 'pick_observer'
              ? t('map.pickingObserverHint')
              : pickMode === 'pick_target'
                ? t('map.pickingTargetHint')
                : pickMode === 'move_object'
                  ? t('map.pickingMoveObjectHint')
                  : t('map.pickingObjectHint')}
          </span>
          <button
            type="button"
            onClick={() => onChangePickMode('idle')}
            className="opacity-75 hover:opacity-100 cursor-pointer shrink-0"
            title={t('map.cancelPickBtn')}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Optional Pluggable Map Data Overlays Slot */}
      {renderOverlaySlot?.({
        map: mapInstance,
        mapLoaded: mapLoadedState,
        basemapMode,
        suppressInteractions: pickMode !== 'idle',
        topRightControlHost,
      })}

      {/* Global Application Map Context Menu */}
      {contextMenuSlot}

      {/* Top-Right Zoom & Center Controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          title={t('map.zoomIn')}
          className="w-8 h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)]"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          title={t('map.zoomOut')}
          className="w-8 h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)]"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() =>
            mapRef.current?.flyTo({
              center: [visibilityConfig.observerLon, visibilityConfig.observerLat],
              zoom: 12.2,
              duration: 500,
            })
          }
          title={t('map.centerOnDefault')}
          className="w-8 h-8 rounded-[6px] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)]"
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
          {cursorReadout.elevM.toFixed(1)} m n.p.m.
        </span>
        <span className="text-[var(--border-subtle)]" aria-hidden="true">
          ·
        </span>
        <span className="font-mono text-[var(--text-muted)]">{demSourceText}</span>
        {(viewshedResult || losProfile) && (
          <>
            <span className="text-[var(--border-subtle)]" aria-hidden="true">
              ·
            </span>
            <span className="flex items-center gap-2 font-mono text-[var(--text-muted)]">
              {viewshedResult && (
                <span className="flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--status-clear)]/30 border border-[var(--status-clear)]" />
                  <span>{t('map.legendVisible')}</span>
                </span>
              )}
              {losProfile && (
                <span className="flex items-center gap-1">
                  <span
                    className={`w-3 h-0.5 ${
                      losProfile.isClear
                        ? 'bg-[var(--status-clear)]'
                        : 'bg-[var(--status-blocked)]'
                    }`}
                  />
                  <span>
                    {losProfile.isClear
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
