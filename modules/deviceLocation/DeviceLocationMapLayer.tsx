'use client';

import { useEffect, useRef } from 'react';
import type * as maplibregl from 'maplibre-gl';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import { useI18n } from '@/lib/i18n';
import type { MapContextMenuSection } from '@/lib/map/contextMenuTypes';
import { useAppStore } from '@/lib/store/appStore';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import {
  useDeviceLocationEnabled,
  useDeviceLocationStore,
  type DeviceGpsErrorReason,
  type DeviceGpsStatus,
} from './deviceLocationStore';

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

const SOURCE_IDS = ['device-location-accuracy', 'device-location-point'] as const;
const LAYER_IDS = [
  'device-location-accuracy-fill',
  'device-location-accuracy-line',
  'device-location-dot-ring',
  'device-location-dot-core',
] as const;

const EARTH_RADIUS_M = 6378137;
const MIN_DEM_REFRESH_MOVE_M = 3;

function haversineMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildAccuracyPolygon(
  lat: number,
  lon: number,
  radiusMeters: number,
  steps = 48
): GeoJSON.FeatureCollection {
  const clampedR = Math.min(Math.max(radiusMeters, 4), 5000);
  const latRad = (lat * Math.PI) / 180;
  const lonRad = (lon * Math.PI) / 180;
  const angularDist = clampedR / EARTH_RADIUS_M;
  const ring: number[][] = [];

  for (let i = 0; i <= steps; i++) {
    const bearing = (i / steps) * 2 * Math.PI;
    const destLat = Math.asin(
      Math.sin(latRad) * Math.cos(angularDist) +
        Math.cos(latRad) * Math.sin(angularDist) * Math.cos(bearing)
    );
    const destLon =
      lonRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angularDist) * Math.cos(latRad),
        Math.cos(angularDist) - Math.sin(latRad) * Math.sin(destLat)
      );
    ring.push([(destLon * 180) / Math.PI, (destLat * 180) / Math.PI]);
  }

  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {},
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
}

function getSemanticColor(status: DeviceGpsStatus, isDark: boolean): string {
  if (status === 'good') return isDark ? '#3fb950' : '#297a3a';
  if (status === 'error') return isDark ? '#f87171' : '#dc2626';
  return isDark ? '#fbbf24' : '#b45309';
}

function mapGeolocationError(err: GeolocationPositionError): Exclude<DeviceGpsErrorReason, null> {
  if (err.code === err.PERMISSION_DENIED) return 'permission_denied';
  if (err.code === err.TIMEOUT) return 'timeout';
  return 'position_unavailable';
}

interface DeviceLocationMapLayerProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
}

export function DeviceLocationMapLayer({
  map,
  mapLoaded,
  basemapMode,
}: DeviceLocationMapLayerProps) {
  const { t } = useI18n();
  const enabled = useDeviceLocationEnabled();
  const status = useDeviceLocationStore((s) => s.status);
  const position = useDeviceLocationStore((s) => s.position);

  const mapRef = useRef<maplibregl.Map | null>(map);
  const hasCenteredSessionRef = useRef(false);
  const lastDemPosRef = useRef<{ lat: number; lon: number; elevM: number } | null>(null);

  useEffect(() => {
    mapRef.current = map;
  }, [map]);

  // Manage navigator.geolocation watchPosition lifecycle strictly inside plugin
  useEffect(() => {
    const store = useDeviceLocationStore.getState();

    if (!enabled) {
      hasCenteredSessionRef.current = false;
      lastDemPosRef.current = null;
      store.markOff();
      useAppStore.getState().setDevicePosition(null);
      return;
    }

    if (
      typeof window === 'undefined' ||
      typeof navigator === 'undefined' ||
      !('geolocation' in navigator)
    ) {
      store.setError('unsupported');
      return;
    }

    let active = true;
    store.setConnecting();

    const pushObserverFromGps = async (
      lat: number,
      lon: number,
      altitudeM: number | null,
      accuracyM: number,
      headingDeg: number | null,
      speedMps: number | null
    ) => {
      if (!active) return;

      const lastDem = lastDemPosRef.current;
      const movedEnough =
        !lastDem ||
        haversineMeters(lastDem.lat, lastDem.lon, lat, lon) >= MIN_DEM_REFRESH_MOVE_M;

      let resolvedElevM =
        lastDem?.elevM ?? useAppStore.getState().mapContext.observer.groundElevationM;

      if (movedEnough) {
        try {
          const sample = await sharedElevationProvider.getElevation(lat, lon);
          if (!active) return;
          resolvedElevM = sample.elevationM;
          lastDemPosRef.current = { lat, lon, elevM: resolvedElevM };
        } catch {
          if (typeof altitudeM === 'number' && Number.isFinite(altitudeM)) {
            resolvedElevM = Math.round(altitudeM * 10) / 10;
          }
        }
      }

      if (!active) return;

      useAppStore.getState().setDevicePosition({
        lat,
        lon,
        elevM: resolvedElevM,
        accuracyM,
        headingDeg,
        speedMps,
        source: 'device_gps',
      });

      const prevContext = useAppStore.getState().mapContext;
      useAppStore.getState().setMapContext({
        observer: {
          ...prevContext.observer,
          observerObjectId: null,
          lat,
          lon,
          groundElevationM: resolvedElevM,
        },
      });

      window.dispatchEvent(
        new CustomEvent('horizon:set-observer', {
          detail: {
            lat,
            lon,
            elevM: resolvedElevM,
            objectId: null,
            openPanel: false,
            source: 'device_gps',
          },
        })
      );
    };

    const watchId = navigator.geolocation.watchPosition(
      (geoPos) => {
        if (!active) return;
        const { latitude, longitude, accuracy, altitude, heading, speed } =
          geoPos.coords;
        const accuracyM = Math.max(1, Math.round(accuracy || 0));
        const altitudeM =
          typeof altitude === 'number' && Number.isFinite(altitude) ? altitude : null;
        const headingDeg =
          typeof heading === 'number' && Number.isFinite(heading) ? heading : null;
        const speedMps =
          typeof speed === 'number' && Number.isFinite(speed) ? speed : null;

        useDeviceLocationStore.getState().setFix({
          lat: latitude,
          lon: longitude,
          accuracyM,
          altitudeM,
          headingDeg,
          speedMps,
          updatedAt: Date.now(),
        });

        if (!hasCenteredSessionRef.current && mapRef.current) {
          hasCenteredSessionRef.current = true;
          mapRef.current.flyTo({
            center: [longitude, latitude],
            zoom: Math.max(mapRef.current.getZoom(), 14.5),
            duration: 600,
          });
        }

        void pushObserverFromGps(
          latitude,
          longitude,
          altitudeM,
          accuracyM,
          headingDeg,
          speedMps
        );
      },
      (geoErr) => {
        if (!active) return;
        useDeviceLocationStore.getState().setError(mapGeolocationError(geoErr));
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000,
      }
    );

    const freshnessTimer = window.setInterval(() => {
      if (active) {
        useDeviceLocationStore.getState().refreshFreshness(true);
      }
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(freshnessTimer);
      navigator.geolocation.clearWatch(watchId);
      useDeviceLocationStore.getState().markOff();
      useAppStore.getState().setDevicePosition(null);
    };
  }, [enabled]);

  // Own MapLibre sources & layers for device accuracy ring and position marker
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const isDark = basemapMode === 'dark';
    const semanticColor = getSemanticColor(status, isDark);

    try {
      for (const sourceId of SOURCE_IDS) {
        if (!map.getSource(sourceId)) {
          map.addSource(sourceId, { type: 'geojson', data: EMPTY_FC });
        }
      }

      if (!map.getLayer('device-location-accuracy-fill')) {
        map.addLayer({
          id: 'device-location-accuracy-fill',
          type: 'fill',
          source: 'device-location-accuracy',
          paint: {
            'fill-color': semanticColor,
            'fill-opacity': 0.1,
          },
        });
      }

      if (!map.getLayer('device-location-accuracy-line')) {
        map.addLayer({
          id: 'device-location-accuracy-line',
          type: 'line',
          source: 'device-location-accuracy',
          paint: {
            'line-color': semanticColor,
            'line-width': 1.25,
            'line-dasharray': [2, 2],
            'line-opacity': 0.65,
          },
        });
      }

      if (!map.getLayer('device-location-dot-ring')) {
        map.addLayer({
          id: 'device-location-dot-ring',
          type: 'circle',
          source: 'device-location-point',
          paint: {
            'circle-radius': 8,
            'circle-color': isDark ? '#121212' : '#ffffff',
            'circle-opacity': 0.9,
            'circle-stroke-color': semanticColor,
            'circle-stroke-width': 2.5,
          },
        });
      }

      if (!map.getLayer('device-location-dot-core')) {
        map.addLayer({
          id: 'device-location-dot-core',
          type: 'circle',
          source: 'device-location-point',
          paint: {
            'circle-radius': 3.5,
            'circle-color': semanticColor,
          },
        });
      }
    } catch {
      // Ignore transient style teardown errors
    }

    return () => {
      try {
        if (map.getStyle()) {
          for (const layerId of [...LAYER_IDS].reverse()) {
            if (map.getLayer(layerId)) {
              map.removeLayer(layerId);
            }
          }
          for (const sourceId of SOURCE_IDS) {
            if (map.getSource(sourceId)) {
              map.removeSource(sourceId);
            }
          }
        }
      } catch {
        // Map may already be disposed
      }
    };
    // Paint updates handled in dedicated effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, mapLoaded]);

  // Update layer colors when basemap or GPS status changes
  useEffect(() => {
    if (!map || !mapLoaded) return;
    const isDark = basemapMode === 'dark';
    const semanticColor = getSemanticColor(status, isDark);

    try {
      if (map.getLayer('device-location-accuracy-fill')) {
        map.setPaintProperty('device-location-accuracy-fill', 'fill-color', semanticColor);
      }
      if (map.getLayer('device-location-accuracy-line')) {
        map.setPaintProperty('device-location-accuracy-line', 'line-color', semanticColor);
      }
      if (map.getLayer('device-location-dot-ring')) {
        map.setPaintProperty(
          'device-location-dot-ring',
          'circle-color',
          isDark ? '#121212' : '#ffffff'
        );
        map.setPaintProperty(
          'device-location-dot-ring',
          'circle-stroke-color',
          semanticColor
        );
      }
      if (map.getLayer('device-location-dot-core')) {
        map.setPaintProperty('device-location-dot-core', 'circle-color', semanticColor);
      }
    } catch {
      // Ignore if layers are unmounted
    }
  }, [map, mapLoaded, basemapMode, status]);

  // Sync GeoJSON data for accuracy circle and position dot
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const accSrc = map.getSource('device-location-accuracy') as
      | maplibregl.GeoJSONSource
      | undefined;
    const ptSrc = map.getSource('device-location-point') as
      | maplibregl.GeoJSONSource
      | undefined;

    if (!enabled || !position) {
      accSrc?.setData(EMPTY_FC);
      ptSrc?.setData(EMPTY_FC);
      return;
    }

    accSrc?.setData(buildAccuracyPolygon(position.lat, position.lon, position.accuracyM));
    ptSrc?.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: {
            type: 'Point',
            coordinates: [position.lon, position.lat],
          },
        },
      ],
    });
  }, [map, mapLoaded, enabled, position]);

  // Register context menu quick-center action when GPS fix is available
  useEffect(() => {
    const unregister = contextMenuRegistry.register(
      'deviceLocation',
      (): MapContextMenuSection[] => {
        const currentPos = useDeviceLocationStore.getState().position;
        if (!enabled || !currentPos) return [];
        return [
          {
            id: 'device-location-center',
            title: t('deviceLocation.pluginTitle'),
            actions: [
              {
                id: 'device-location-focus',
                label: t('deviceLocation.centerOnDeviceAction'),
                icon: 'observer',
                tone: 'accent',
                onSelect: () => {
                  mapRef.current?.flyTo({
                    center: [currentPos.lon, currentPos.lat],
                    zoom: Math.max(mapRef.current.getZoom(), 14.5),
                    duration: 500,
                  });
                },
              },
            ],
          },
        ];
      },
      { scope: 'overlay', order: 35 }
    );
    return unregister;
  }, [enabled, t]);

  return null;
}
