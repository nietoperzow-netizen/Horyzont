'use client';

import { useEffect } from 'react';
import type * as maplibregl from 'maplibre-gl';
import { updateUiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { useI18n } from '@/lib/i18n';
import type { MapContextMenuSection } from '@/lib/map/contextMenuTypes';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { useVisibilityStore } from './useVisibilityStore';

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

const SOURCE_IDS = ['viewshed-visible', 'viewshed-outline', 'observer-point'] as const;
const LAYER_IDS = ['viewshed-visible-fill', 'viewshed-outline-line', 'observer-ring'] as const;

interface VisibilityMapLayerProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode?: 'osm' | 'dark';
}

export interface SetObserverEventDetail {
  lat: number;
  lon: number;
  elevM?: number;
  objectId?: string | null;
  postureOffsetM?: number;
  openPanel?: boolean;
}

export function VisibilityMapLayer({
  map,
  mapLoaded,
  basemapMode = 'osm',
}: VisibilityMapLayerProps) {
  const { t } = useI18n();
  const observerLat = useVisibilityStore((s) => s.config.observerLat);
  const observerLon = useVisibilityStore((s) => s.config.observerLon);
  const viewshedResult = useVisibilityStore((s) => s.viewshedResult);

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

      const beforeLos = map.getLayer('los-line-layer') ? 'los-line-layer' : undefined;

      if (!map.getLayer('viewshed-visible-fill')) {
        map.addLayer(
          {
            id: 'viewshed-visible-fill',
            type: 'fill',
            source: 'viewshed-visible',
            paint: {
              'fill-color': isDark ? '#3fb950' : '#297a3a',
              'fill-opacity': 0.26,
            },
          },
          beforeLos
        );
      }

      if (!map.getLayer('viewshed-outline-line')) {
        map.addLayer(
          {
            id: 'viewshed-outline-line',
            type: 'line',
            source: 'viewshed-outline',
            paint: {
              'line-color': isDark ? '#ededed' : '#171717',
              'line-width': 1.25,
              'line-dasharray': [3, 2],
              'line-opacity': 0.7,
            },
          },
          beforeLos
        );
      }

      if (!map.getLayer('observer-ring')) {
        map.addLayer({
          id: 'observer-ring',
          type: 'circle',
          source: 'observer-point',
          paint: {
            'circle-radius': 10,
            'circle-color': isDark
              ? 'rgba(237, 237, 237, 0.16)'
              : 'rgba(23, 23, 23, 0.14)',
            'circle-stroke-color': isDark ? '#ededed' : '#171717',
            'circle-stroke-width': 2,
          },
        });
      }
    } catch {
      // Ignore transient style teardown errors
    }

    return () => {
      useVisibilityStore.getState().clearViewshed();
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('horizon:request-pick-mode', {
            detail: { mode: 'idle', onlyIfMode: 'pick_observer' },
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

  // Update layer paint properties when basemap theme changes
  useEffect(() => {
    if (!map || !mapLoaded) return;
    const isDark = basemapMode === 'dark';
    try {
      if (map.getLayer('viewshed-visible-fill')) {
        map.setPaintProperty(
          'viewshed-visible-fill',
          'fill-color',
          isDark ? '#3fb950' : '#297a3a'
        );
      }
      if (map.getLayer('viewshed-outline-line')) {
        map.setPaintProperty(
          'viewshed-outline-line',
          'line-color',
          isDark ? '#ededed' : '#171717'
        );
      }
      if (map.getLayer('observer-ring')) {
        map.setPaintProperty(
          'observer-ring',
          'circle-color',
          isDark ? 'rgba(237, 237, 237, 0.16)' : 'rgba(23, 23, 23, 0.14)'
        );
        map.setPaintProperty(
          'observer-ring',
          'circle-stroke-color',
          isDark ? '#ededed' : '#171717'
        );
      }
    } catch {
      // Ignore if layers are not mounted yet
    }
  }, [map, mapLoaded, basemapMode]);

  // Sync MapLibre GeoJSON sources for viewshed & observer ring
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const visSrc = map.getSource('viewshed-visible') as
      | maplibregl.GeoJSONSource
      | undefined;
    visSrc?.setData(viewshedResult ? viewshedResult.visiblePolygonGeoJson : EMPTY_FC);

    const outSrc = map.getSource('viewshed-outline') as
      | maplibregl.GeoJSONSource
      | undefined;
    outSrc?.setData(viewshedResult ? viewshedResult.sectorOutlineGeoJson : EMPTY_FC);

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
            coordinates: [observerLon, observerLat],
          },
        },
      ],
    });
  }, [map, mapLoaded, observerLat, observerLon, viewshedResult]);

  // Listen to decoupled workspace/map CustomEvents
  useEffect(() => {
    const handleSetObserver = (ev: Event) => {
      const detail = (ev as CustomEvent<SetObserverEventDetail>).detail;
      if (!detail) return;
      useVisibilityStore
        .getState()
        .setObserverPoint(
          detail.lat,
          detail.lon,
          detail.elevM,
          detail.objectId ?? null,
          detail.postureOffsetM
        );
      if (detail.openPanel) {
        updateUiLayoutPreferences({ activeTab: 'visibility', drawerOpen: true });
      }
    };

    const handleClearAnalysis = () => {
      useVisibilityStore.getState().clearViewshed();
    };

    const handleResetEphemeral = () => {
      useVisibilityStore.getState().resetEphemeral();
    };

    window.addEventListener('horizon:set-observer', handleSetObserver);
    window.addEventListener('horizon:clear-analysis', handleClearAnalysis);
    window.addEventListener('horizon:reset-ephemeral', handleResetEphemeral);

    return () => {
      window.removeEventListener('horizon:set-observer', handleSetObserver);
      window.removeEventListener('horizon:clear-analysis', handleClearAnalysis);
      window.removeEventListener('horizon:reset-ephemeral', handleResetEphemeral);
    };
  }, []);

  // Register context menu actions independently
  useEffect(() => {
    const unregister = contextMenuRegistry.register(
      'visibility',
      (target): MapContextMenuSection[] => {
        const sections: MapContextMenuSection[] = [];
        if (target.hitObject) {
          const obj = target.hitObject;
          const isDrawingEl =
            Boolean(obj.horizonFeatureType) && obj.horizonFeatureType !== 'map_object';
          if (!isDrawingEl || obj.horizonFeatureType === 'point_symbol') {
            sections.push({
              id: `visibility-obj-${obj.id}`,
              title: t('visibility.sectionTitle'),
              actions: [
                {
                  id: 'vis-use-object-observer',
                  label: t('contextMenu.useObjectAsObserver'),
                  icon: 'observer',
                  tone: 'accent',
                  onSelect: () => {
                    useVisibilityStore
                      .getState()
                      .setObserverPoint(
                        obj.lat,
                        obj.lon,
                        obj.groundElevationM,
                        obj.id,
                        obj.heightOffsetM
                      );
                    updateUiLayoutPreferences({
                      activeTab: 'visibility',
                      drawerOpen: true,
                    });
                  },
                },
              ],
            });
          }
        }
        sections.push({
          id: 'visibility-map-point',
          title: t('visibility.sectionTitle'),
          actions: [
            {
              id: 'vis-set-observer-here',
              label: t('contextMenu.setObserverHere'),
              icon: 'observer',
              onSelect: () => {
                useVisibilityStore
                  .getState()
                  .setObserverPoint(target.lat, target.lon, target.elevM, null);
                updateUiLayoutPreferences({
                  activeTab: 'visibility',
                  drawerOpen: true,
                });
              },
            },
          ],
        });
        return sections;
      },
      { scope: 'overlay', order: 40 }
    );
    return unregister;
  }, [t]);

  return null;
}
