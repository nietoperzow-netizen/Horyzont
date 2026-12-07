'use client';

import React, { useEffect } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useGpsServerStore } from './gpsServerStore';

interface GpsServerMapLayerProps {
  map: MapLibreMap | null;
  mapLoaded: boolean;
  basemapMode?: 'osm' | 'dark';
}

const SOURCE_ID = 'gps-server-positions';
const LAYER_PULSE_ID = 'gps-server-pulse';
const LAYER_CIRCLE_ID = 'gps-server-circle';
const LAYER_TEXT_ID = 'gps-server-label';

export function GpsServerMapLayer({ map, mapLoaded, basemapMode }: GpsServerMapLayerProps) {
  const enabled = useGpsServerStore((s) => s.enabled);
  const devices = useGpsServerStore((s) => s.devices);
  const isDark = basemapMode === 'dark';

  useEffect(() => {
    if (!map || !mapLoaded) return;

    const geojson: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: enabled
        ? devices.map((d) => ({
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: [d.lon, d.lat],
            },
            properties: {
              id: d.id,
              name: d.name,
              speed: `${d.speedKmh} km/h`,
              batt: `${d.batteryPct}%`,
            },
          }))
        : [],
    };

    const existingSource = map.getSource(SOURCE_ID);

    if (existingSource) {
      (existingSource as any).setData(geojson);
    } else {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: geojson,
      });

      // Outer radar pulse
      map.addLayer({
        id: LAYER_PULSE_ID,
        type: 'circle',
        source: SOURCE_ID,
        paint: {
          'circle-radius': 13,
          'circle-color': '#297A3A',
          'circle-opacity': 0.22,
        },
      });

      // Inner dot
      map.addLayer({
        id: LAYER_CIRCLE_ID,
        type: 'circle',
        source: SOURCE_ID,
        paint: {
          'circle-radius': 6,
          'circle-color': '#297A3A',
          'circle-stroke-width': 2,
          'circle-stroke-color': isDark ? '#0A0A0A' : '#FFFFFF',
        },
      });

      // Text label
      map.addLayer({
        id: LAYER_TEXT_ID,
        type: 'symbol',
        source: SOURCE_ID,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 11,
          'text-offset': [0, 1.2],
          'text-anchor': 'top',
          'text-font': ['Open Sans Semibold'],
        },
        paint: {
          'text-color': isDark ? '#F2F2F2' : '#171717',
          'text-halo-color': isDark ? '#0A0A0A' : '#FFFFFF',
          'text-halo-width': 1.5,
        },
      });
    }

    return () => {
      try {
        if (map && map.getStyle()) {
          if (map.getLayer(LAYER_TEXT_ID)) map.removeLayer(LAYER_TEXT_ID);
          if (map.getLayer(LAYER_CIRCLE_ID)) map.removeLayer(LAYER_CIRCLE_ID);
          if (map.getLayer(LAYER_PULSE_ID)) map.removeLayer(LAYER_PULSE_ID);
          if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
        }
      } catch {
        // Safe unmount
      }
    };
  }, [map, mapLoaded, enabled, devices, isDark]);

  return null;
}
