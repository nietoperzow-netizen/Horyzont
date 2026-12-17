'use client';

import { useEffect } from 'react';
import type * as maplibregl from 'maplibre-gl';
import { useI18n } from '@/lib/i18n';
import type { MapContextMenuSection } from '@/lib/map/contextMenuTypes';
import { useAppStore } from '@/lib/store/appStore';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { useLosStore } from './useLosStore';

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

const SOURCE_IDS = ['los-line', 'target-point'] as const;
const LAYER_IDS = ['los-line-layer', 'target-ring'] as const;

interface LosMapLayerProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
}

export interface CheckLosEventDetail {
  toLat: number;
  toLon: number;
  openTray?: boolean;
}

export function LosMapLayer({ map, mapLoaded, basemapMode }: LosMapLayerProps) {
  const { t } = useI18n();
  const losProfile = useLosStore((s) => s.losProfile);

  // Own MapLibre sources & layers and tear them down cleanly when plugin unmounts
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const isDark = basemapMode === 'dark';
    try {
      for (const sourceId of SOURCE_IDS) {
        if (!map.getSource(sourceId)) {
          map.addSource(sourceId, { type: 'geojson', data: EMPTY_FC });
        }
      }

      if (!map.getLayer('los-line-layer')) {
        map.addLayer({
          id: 'los-line-layer',
          type: 'line',
          source: 'los-line',
          paint: {
            'line-color': ['get', 'color'],
            'line-width': 2.5,
          },
        });
      }

      if (!map.getLayer('target-ring')) {
        map.addLayer({
          id: 'target-ring',
          type: 'circle',
          source: 'target-point',
          paint: {
            'circle-radius': 7,
            'circle-color': isDark
              ? 'rgba(103, 184, 204, 0.2)'
              : 'rgba(14, 116, 144, 0.18)',
            'circle-stroke-color': isDark ? '#67b8cc' : '#0e7490',
            'circle-stroke-width': 2,
          },
        });
      }
    } catch {
      // Ignore transient style teardown errors
    }

    return () => {
      useLosStore.getState().clearLos();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('horizon:request-pick-mode', {
            detail: { mode: 'idle', onlyIfMode: 'pick_target' },
          })
        );
        window.dispatchEvent(
          new CustomEvent('horizon:request-pick-mode', {
            detail: { mode: 'idle', onlyIfMode: 'pick_virtual_observer' },
          })
        );
      }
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
        // Map instance may already be disposed on unmount
      }
    };
    // basemapMode paint updates are handled in dedicated effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, mapLoaded]);

  // Update target ring paint colors when basemap theme changes
  useEffect(() => {
    if (!map || !mapLoaded) return;
    const isDark = basemapMode === 'dark';
    try {
      if (map.getLayer('target-ring')) {
        map.setPaintProperty(
          'target-ring',
          'circle-color',
          isDark ? 'rgba(103, 184, 204, 0.2)' : 'rgba(14, 116, 144, 0.18)'
        );
        map.setPaintProperty(
          'target-ring',
          'circle-stroke-color',
          isDark ? '#67b8cc' : '#0e7490'
        );
      }
    } catch {
      // Ignore if layer is not mounted yet
    }
  }, [map, mapLoaded, basemapMode]);

  // Sync MapLibre GeoJSON sources for LoS ray and target marker
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const clearColor = basemapMode === 'dark' ? '#3fb950' : '#297a3a';
    const blockedColor = basemapMode === 'dark' ? '#f87171' : '#dc2626';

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
  }, [map, mapLoaded, basemapMode, losProfile]);

  // Listen to decoupled LoS CustomEvents
  useEffect(() => {
    const handleCheckLos = (ev: Event) => {
      const detail = (ev as CustomEvent<CheckLosEventDetail>).detail;
      if (!detail) return;
      void useLosStore
        .getState()
        .checkLosTo(detail.toLat, detail.toLon, detail.openTray ?? true);
    };

    const handleSetVirtualObserver = (ev: Event) => {
      const appState = useAppStore.getState();
      if (!appState.disabledModules.includes('visibility')) return;
      const detail = (
        ev as CustomEvent<{ lat: number; lon: number; elevM?: number }>
      ).detail;
      if (!detail) return;
      appState.setMapContext({
        analysisOriginMode: 'virtual',
        virtualObserver: {
          ...appState.mapContext.virtualObserver,
          observerObjectId: null,
          lat: detail.lat,
          lon: detail.lon,
          groundElevationM:
            detail.elevM ?? appState.mapContext.virtualObserver.groundElevationM,
        },
      });
    };

    const handleClear = () => {
      useLosStore.getState().clearLos();
    };

    window.addEventListener('horizon:check-los', handleCheckLos);
    window.addEventListener('horizon:set-virtual-observer', handleSetVirtualObserver);
    window.addEventListener('horizon:clear-analysis', handleClear);
    window.addEventListener('horizon:reset-ephemeral', handleClear);

    return () => {
      window.removeEventListener('horizon:check-los', handleCheckLos);
      window.removeEventListener(
        'horizon:set-virtual-observer',
        handleSetVirtualObserver
      );
      window.removeEventListener('horizon:clear-analysis', handleClear);
      window.removeEventListener('horizon:reset-ephemeral', handleClear);
    };
  }, []);

  // Register context menu actions independently
  useEffect(() => {
    const unregister = contextMenuRegistry.register(
      'los',
      (target): MapContextMenuSection[] => {
        const sections: MapContextMenuSection[] = [];
        if (target.hitObject) {
          const obj = target.hitObject;
          const isDrawingEl =
            Boolean(obj.horizonFeatureType) && obj.horizonFeatureType !== 'map_object';
          if (!isDrawingEl || obj.horizonFeatureType === 'point_symbol') {
            sections.push({
              id: `los-obj-${obj.id}`,
              title: t('los.sectionTitle'),
              actions: [
                {
                  id: 'los-check-to-object',
                  label: t('contextMenu.checkLosToObject'),
                  icon: 'los',
                  onSelect: () => {
                    void useLosStore.getState().checkLosTo(obj.lat, obj.lon, true);
                  },
                },
              ],
            });
          }
        }
        sections.push({
          id: 'los-map-point',
          title: t('los.sectionTitle'),
          actions: [
            {
              id: 'los-check-here',
              label: t('contextMenu.checkLosHere'),
              icon: 'los',
              onSelect: () => {
                void useLosStore.getState().checkLosTo(target.lat, target.lon, true);
              },
            },
          ],
        });
        return sections;
      },
      { scope: 'overlay', order: 42 }
    );
    return unregister;
  }, [t]);

  return null;
}
