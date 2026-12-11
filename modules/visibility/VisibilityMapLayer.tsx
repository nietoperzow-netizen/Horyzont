'use client';

import { useEffect } from 'react';
import type * as maplibregl from 'maplibre-gl';
import { updateUiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { useI18n } from '@/lib/i18n';
import type { MapContextMenuSection } from '@/lib/map/contextMenuTypes';
import type { VisibilityConfig } from '@/lib/types/domain';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { useVisibilityStore } from './useVisibilityStore';

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

interface VisibilityMapLayerProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
}

export interface SetObserverEventDetail {
  lat: number;
  lon: number;
  elevM?: number;
  objectId?: string | null;
  postureOffsetM?: number;
  openPanel?: boolean;
}

export function VisibilityMapLayer({ map, mapLoaded }: VisibilityMapLayerProps) {
  const { t } = useI18n();
  const observerLat = useVisibilityStore((s) => s.config.observerLat);
  const observerLon = useVisibilityStore((s) => s.config.observerLon);
  const viewshedResult = useVisibilityStore((s) => s.viewshedResult);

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

    const handleSyncSeed = (ev: Event) => {
      const detail = (ev as CustomEvent<VisibilityConfig>).detail;
      if (!detail) return;
      useVisibilityStore.getState().seedConfig(detail);
    };

    const handleClear = () => {
      useVisibilityStore.getState().clearViewshed();
    };

    window.addEventListener('horizon:set-observer', handleSetObserver);
    window.addEventListener('horizon:sync-observer-seed', handleSyncSeed);
    window.addEventListener('horizon:clear-analysis', handleClear);
    window.addEventListener('horizon:reset-ephemeral', handleClear);

    return () => {
      window.removeEventListener('horizon:set-observer', handleSetObserver);
      window.removeEventListener('horizon:sync-observer-seed', handleSyncSeed);
      window.removeEventListener('horizon:clear-analysis', handleClear);
      window.removeEventListener('horizon:reset-ephemeral', handleClear);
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
