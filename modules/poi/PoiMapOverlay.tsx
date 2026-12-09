'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  AlertTriangle,
  Link2,
  LocateFixed,
  MapPin,
  Pencil,
  Star,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { MapContextMenuSection } from '@/lib/map/contextMenuTypes';
import {
  canEditPoiScope,
  resolvePoiState,
  sanitizeTeamId,
  type ResolvedPoiState,
} from '@/lib/poi/poiCatalog';
import { useAppStore } from '@/lib/store/appStore';
import type { MapObject, PoiItem, VectorLayer } from '@/lib/types/domain';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { usePoiStore } from './usePoiStore';

interface PoiMapOverlayProps {
  map: MapLibreMap | null;
  mapLoaded: boolean;
  basemapMode?: 'osm' | 'dark';
}

interface ManagedStandaloneMarker {
  marker: maplibregl.Marker;
  rootEl: HTMLButtonElement;
  pinEl: HTMLSpanElement;
  scopeBadgeEl: HTMLSpanElement;
  labelEl: HTMLSpanElement;
}

interface ManagedHighlightMarker {
  marker: maplibregl.Marker;
  ringEl: HTMLSpanElement;
  badgeEl: HTMLSpanElement;
}

function createStandalonePoiMarker(
  resolved: ResolvedPoiState,
  isSelected: boolean,
  onSelect: (poiId: string) => void
): ManagedStandaloneMarker {
  const rootEl = document.createElement('button');
  rootEl.type = 'button';
  rootEl.className =
    'group relative flex flex-col items-center justify-center min-w-[44px] min-h-[44px] bg-transparent border-0 p-0 cursor-pointer focus:outline-none select-none';
  rootEl.setAttribute('aria-label', resolved.displayTitle);

  const pinWrap = document.createElement('span');
  pinWrap.className = 'relative flex items-center justify-center pointer-events-none';

  const pinEl = document.createElement('span');
  const scopeBadgeEl = document.createElement('span');
  pinWrap.appendChild(pinEl);
  pinWrap.appendChild(scopeBadgeEl);

  const labelEl = document.createElement('span');
  rootEl.appendChild(pinWrap);
  rootEl.appendChild(labelEl);

  rootEl.addEventListener('click', (ev) => {
    ev.stopPropagation();
    onSelect(resolved.item.id);
  });

  const marker = new maplibregl.Marker({
    element: rootEl,
    anchor: 'center',
  }).setLngLat([resolved.lon, resolved.lat]);

  const managed = { marker, rootEl, pinEl, scopeBadgeEl, labelEl };
  updateStandaloneMarkerVisuals(managed, resolved, isSelected);
  return managed;
}

function updateStandaloneMarkerVisuals(
  managed: ManagedStandaloneMarker,
  resolved: ResolvedPoiState,
  isSelected: boolean
): void {
  const { item } = resolved;
  managed.marker.setLngLat([resolved.lon, resolved.lat]);
  managed.rootEl.setAttribute('aria-label', resolved.displayTitle);

  const priorityBorder =
    item.priority === 'high'
      ? 'border-[var(--status-blocked)]'
      : item.priority === 'low'
        ? 'border-[var(--border-subtle)]'
        : 'border-[var(--accent-primary)]';

  managed.pinEl.className = `flex items-center justify-center w-6 h-6 rounded-[6px] border-2 shadow-[var(--ring-card)] transition-transform ${
    isSelected
      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border-[var(--accent-primary)] scale-110'
      : `bg-[var(--surface-elevated)] text-[var(--text-primary)] ${priorityBorder}`
  }`;
  managed.pinEl.textContent = item.priority === 'high' ? '!' : '◆';
  managed.pinEl.style.fontSize = '11px';
  managed.pinEl.style.fontWeight = '700';

  managed.scopeBadgeEl.className =
    'ml-1 px-1 py-0.5 rounded-[4px] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[9px] font-mono font-medium uppercase text-[var(--text-secondary)] shadow-sm';
  managed.scopeBadgeEl.textContent = item.scope === 'hq' ? 'HQ' : item.opTeamId.slice(0, 5);

  managed.labelEl.className = `mt-0.5 px-1.5 py-0.5 rounded-[6px] font-mono text-[10px] leading-tight font-medium whitespace-nowrap shadow-[var(--ring-card)] pointer-events-none ${
    isSelected
      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border border-[var(--accent-primary)]'
      : 'bg-[var(--surface-elevated)]/95 text-[var(--text-primary)] border border-[var(--border-subtle)]'
  }`;
  managed.labelEl.textContent = resolved.displayTitle;
}

function createLinkedHighlightMarker(
  lat: number,
  lon: number,
  hasPoi: boolean,
  hasFav: boolean,
  isHighPriority: boolean
): ManagedHighlightMarker {
  const wrap = document.createElement('div');
  wrap.className =
    'relative w-9 h-9 flex items-center justify-center pointer-events-none select-none';

  const ringEl = document.createElement('span');
  const badgeEl = document.createElement('span');
  wrap.appendChild(ringEl);
  wrap.appendChild(badgeEl);

  const marker = new maplibregl.Marker({
    element: wrap,
    anchor: 'center',
  }).setLngLat([lon, lat]);

  const managed = { marker, ringEl, badgeEl };
  updateHighlightMarkerVisuals(managed, lat, lon, hasPoi, hasFav, isHighPriority);
  return managed;
}

function updateHighlightMarkerVisuals(
  managed: ManagedHighlightMarker,
  lat: number,
  lon: number,
  hasPoi: boolean,
  hasFav: boolean,
  isHighPriority: boolean
): void {
  managed.marker.setLngLat([lon, lat]);

  const ringColor = isHighPriority
    ? 'border-[var(--status-blocked)]'
    : hasPoi
      ? 'border-[var(--accent-cyan)]'
      : 'border-[var(--status-warning)]';

  managed.ringEl.className = `w-8 h-8 rounded-full border-2 border-dashed ${ringColor} opacity-90`;

  managed.badgeEl.className =
    'absolute -top-1 -right-1 px-1 rounded-[4px] bg-[var(--surface-elevated)] border border-[var(--border-strong)] font-mono text-[8px] font-semibold leading-tight text-[var(--text-primary)] shadow-sm';
  managed.badgeEl.textContent = hasPoi && hasFav ? 'POI★' : hasPoi ? 'POI' : '★';
}

export function PoiMapOverlay({ map, mapLoaded }: PoiMapOverlayProps) {
  const { t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const operationId = useAppStore((s) => s.operationId);
  const workspaceMode = useAppStore((s) => s.workspaceMode);
  const operatorIdentity = useAppStore((s) => s.operatorIdentity);
  const poiCatalogs = useAppStore((s) => s.poiCatalogs);
  const objects = useAppStore((s) => s.objects);
  const layers = useAppStore((s) => s.layers);
  const hiddenFeatureIdsArr = useAppStore((s) => s.hiddenFeatureIds);
  const workspaceCommands = useAppStore((s) => s.workspaceCommands);
  const activeInspectorOwner = useAppStore((s) => s.activeInspectorOwner);

  const favorites = usePoiStore((s) => s.favorites);
  const loadedOperationId = usePoiStore((s) => s.loadedOperationId);
  const syncOperationFavorites = usePoiStore((s) => s.syncOperationFavorites);
  const selectedPoiKey = usePoiStore((s) => s.selectedPoiKey);
  const setSelectedPoiKey = usePoiStore((s) => s.setSelectedPoiKey);
  const toggleFavoritePoi = usePoiStore((s) => s.toggleFavoritePoi);
  const openEditPoiDraft = usePoiStore((s) => s.openEditPoiDraft);

  const standaloneMarkersRef = useRef<Map<string, ManagedStandaloneMarker>>(
    new Map()
  );
  const highlightMarkersRef = useRef<Map<string, ManagedHighlightMarker>>(
    new Map()
  );

  // Keep per-operation favorites synced & reset ephemeral UI on operation change / demo reset
  useEffect(() => {
    if (operationId && loadedOperationId !== operationId) {
      syncOperationFavorites(operationId);
    }
  }, [loadedOperationId, operationId, syncOperationFavorites]);

  // Dismiss POI detail selection whenever another bottom-center inspector (layer object / drawing tool) takes ownership
  useEffect(() => {
    if (activeInspectorOwner !== 'poi' && selectedPoiKey?.startsWith('poi:')) {
      usePoiStore.getState().setSelectedPoiKey(null);
    }
  }, [activeInspectorOwner, selectedPoiKey]);

  useEffect(() => {
    const handleReset = () => {
      const opId = useAppStore.getState().operationId;
      usePoiStore.getState().setSelectedPoiKey(null);
      usePoiStore.getState().setEditorDraft(null);
      if (opId) {
        usePoiStore.getState().syncOperationFavorites(opId);
      }
    };
    window.addEventListener('horizon:reset-ephemeral', handleReset);
    return () =>
      window.removeEventListener('horizon:reset-ephemeral', handleReset);
  }, []);

  // Listen for decoupled Outliner requests (zero tight coupling from LayerManagerModule)
  useEffect(() => {
    const handlePromoteFromOutliner = (ev: Event) => {
      const detail = (ev as CustomEvent<{ obj?: MapObject }>).detail;
      if (detail?.obj) {
        usePoiStore.getState().openPromoteObjectDraft(detail.obj);
      }
    };
    const handleToggleFavFromOutliner = (ev: Event) => {
      const detail = (ev as CustomEvent<{ obj?: MapObject }>).detail;
      if (detail?.obj) {
        const opId = useAppStore.getState().operationId;
        usePoiStore.getState().toggleFavoriteObject(detail.obj, opId);
      }
    };
    window.addEventListener('horizon:poi-promote-object', handlePromoteFromOutliner);
    window.addEventListener(
      'horizon:poi-toggle-favorite-object',
      handleToggleFavFromOutliner
    );
    return () => {
      window.removeEventListener(
        'horizon:poi-promote-object',
        handlePromoteFromOutliner
      );
      window.removeEventListener(
        'horizon:poi-toggle-favorite-object',
        handleToggleFavFromOutliner
      );
    };
  }, []);

  // Self-register POI actions into global MapContextMenu
  useEffect(() => {
    const unregister = contextMenuRegistry.register(
      'poi-overlay',
      (target): MapContextMenuSection[] => {
        const tr = tRef.current;
        const appState = useAppStore.getState();
        const poiStore = usePoiStore.getState();
        const candidateObj = target.hitObject ?? target.inspectObject ?? null;
        const opId = appState.operationId;
        const currentFavs =
          poiStore.loadedOperationId === opId ? poiStore.favorites : [];

        const actions: MapContextMenuSection['actions'] = [];

        if (candidateObj) {
          actions.push({
            id: 'poi-promote-object',
            label: tr('contextMenu.poiAddObject'),
            icon: 'poi_add',
            tone: 'accent',
            onSelect: () => {
              usePoiStore.getState().openPromoteObjectDraft(candidateObj);
            },
          });

          const isFav = currentFavs.some(
            (f) => f.targetType === 'object' && f.targetId === candidateObj.id
          );
          actions.push({
            id: 'poi-toggle-fav-object',
            label: isFav
              ? tr('contextMenu.poiRemoveFavorite')
              : tr('contextMenu.poiAddFavorite'),
            icon: 'poi_star',
            onSelect: () => {
              usePoiStore.getState().toggleFavoriteObject(candidateObj, opId);
            },
          });
        } else {
          actions.push({
            id: 'poi-create-coords',
            label: tr('contextMenu.poiCreateHere'),
            icon: 'poi_add',
            tone: 'accent',
            onSelect: () => {
              usePoiStore.getState().openNewCoordinateDraft({
                lat: target.lat,
                lon: target.lon,
              });
            },
          });
        }

        return [
          {
            id: 'poi-context-section',
            title: tr('contextMenu.poiSectionTitle'),
            actions,
          },
        ];
      },
      { scope: 'overlay', order: 35 }
    );

    return () => unregister();
  }, []);

  const objectsById = useMemo(() => {
    const mapById = new Map<string, MapObject>();
    for (const o of objects) {
      mapById.set(o.id, o);
    }
    return mapById;
  }, [objects]);

  const layersById = useMemo(() => {
    const mapById = new Map<string, VectorLayer>();
    for (const l of layers) {
      mapById.set(l.id, l);
    }
    return mapById;
  }, [layers]);

  const visibleLayerIds = useMemo(
    () => new Set(layers.filter((l) => l.visible).map((l) => l.id)),
    [layers]
  );

  const hiddenFeatureIds = useMemo(
    () => new Set(hiddenFeatureIdsArr),
    [hiddenFeatureIdsArr]
  );

  const visibleTeamPois = useMemo(() => {
    if (workspaceMode === 'hq_create') {
      const list: PoiItem[] = [];
      for (const arr of Object.values(poiCatalogs.teams)) {
        list.push(...arr);
      }
      return list;
    }
    const myTeam = sanitizeTeamId(operatorIdentity.opTeamId);
    return poiCatalogs.teams[myTeam] ?? [];
  }, [operatorIdentity.opTeamId, poiCatalogs.teams, workspaceMode]);

  const allScopedPois = useMemo(
    () => [...poiCatalogs.hq, ...visibleTeamPois],
    [poiCatalogs.hq, visibleTeamPois]
  );

  const resolvedScopedPois = useMemo(
    () =>
      allScopedPois.map((item) =>
        resolvePoiState(item, objectsById, layersById)
      ),
    [allScopedPois, layersById, objectsById]
  );

  const standalonePois = useMemo(
    () =>
      resolvedScopedPois.filter((r) => r.item.linkMode === 'coordinates'),
    [resolvedScopedPois]
  );

  // Objects that should show a non-blocking POI / Favorite visual highlight ring
  const highlightedObjects = useMemo(() => {
    const agg = new Map<
      string,
      {
        obj: MapObject;
        hasPoi: boolean;
        hasFav: boolean;
        isHighPriority: boolean;
      }
    >();

    const isObjVisibleOnMap = (obj: MapObject | null): obj is MapObject =>
      Boolean(
        obj &&
          obj.status !== 'inactive' &&
          visibleLayerIds.has(obj.layerId) &&
          !hiddenFeatureIds.has(obj.id)
      );

    for (const r of resolvedScopedPois) {
      if (r.item.linkMode === 'object' && isObjVisibleOnMap(r.linkedObject)) {
        const prev = agg.get(r.linkedObject.id);
        agg.set(r.linkedObject.id, {
          obj: r.linkedObject,
          hasPoi: true,
          hasFav: prev?.hasFav ?? false,
          isHighPriority:
            (prev?.isHighPriority ?? false) || r.item.priority === 'high',
        });
      }
    }

    for (const fav of favorites) {
      if (fav.targetType === 'object') {
        const obj = objectsById.get(fav.targetId) ?? null;
        if (isObjVisibleOnMap(obj)) {
          const prev = agg.get(obj.id);
          agg.set(obj.id, {
            obj,
            hasPoi: prev?.hasPoi ?? false,
            hasFav: true,
            isHighPriority: prev?.isHighPriority ?? false,
          });
        }
      }
    }

    return agg;
  }, [favorites, hiddenFeatureIds, objectsById, resolvedScopedPois, visibleLayerIds]);

  // Sync standalone POI pin markers
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const current = standaloneMarkersRef.current;
    const nextIds = new Set(standalonePois.map((r) => r.item.id));

    for (const [id, managed] of current.entries()) {
      if (!nextIds.has(id)) {
        managed.marker.remove();
        current.delete(id);
      }
    }

    for (const resolved of standalonePois) {
      const isSelected = selectedPoiKey === `poi:${resolved.item.id}`;
      const existing = current.get(resolved.item.id);
      if (existing) {
        updateStandaloneMarkerVisuals(existing, resolved, isSelected);
      } else {
        const created = createStandalonePoiMarker(
          resolved,
          isSelected,
          (poiId) => {
            usePoiStore.getState().setSelectedPoiKey(`poi:${poiId}`);
          }
        );
        created.marker.addTo(map);
        current.set(resolved.item.id, created);
      }
    }
  }, [map, mapLoaded, selectedPoiKey, standalonePois]);

  // Sync linked-object highlight ring markers
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const current = highlightMarkersRef.current;
    for (const [objId, managed] of current.entries()) {
      if (!highlightedObjects.has(objId)) {
        managed.marker.remove();
        current.delete(objId);
      }
    }

    for (const [objId, info] of highlightedObjects.entries()) {
      const existing = current.get(objId);
      if (existing) {
        updateHighlightMarkerVisuals(
          existing,
          info.obj.lat,
          info.obj.lon,
          info.hasPoi,
          info.hasFav,
          info.isHighPriority
        );
      } else {
        const created = createLinkedHighlightMarker(
          info.obj.lat,
          info.obj.lon,
          info.hasPoi,
          info.hasFav,
          info.isHighPriority
        );
        created.marker.addTo(map);
        current.set(objId, created);
      }
    }
  }, [highlightedObjects, map, mapLoaded]);

  // Cleanup all markers on unmount
  useEffect(() => {
    const standaloneMap = standaloneMarkersRef.current;
    const highlightMap = highlightMarkersRef.current;
    return () => {
      for (const managed of standaloneMap.values()) {
        managed.marker.remove();
      }
      standaloneMap.clear();
      for (const managed of highlightMap.values()) {
        managed.marker.remove();
      }
      highlightMap.clear();
    };
  }, []);

  // Resolve selected standalone/linked POI for quick inspector card
  const selectedPoiResolved = useMemo(() => {
    if (!selectedPoiKey || !selectedPoiKey.startsWith('poi:')) return null;
    const id = selectedPoiKey.slice(4);
    return resolvedScopedPois.find((r) => r.item.id === id) ?? null;
  }, [resolvedScopedPois, selectedPoiKey]);

  if (!selectedPoiResolved || activeInspectorOwner !== 'poi') return null;

  const { item } = selectedPoiResolved;
  const isFav = favorites.some(
    (f) => f.targetType === 'poi' && f.targetId === item.id
  );
  const editable = canEditPoiScope({
    scope: item.scope,
    targetOpTeamId: item.opTeamId,
    operatorOpTeamId: operatorIdentity.opTeamId,
    workspaceMode,
  });

  return (
    <div
      role="dialog"
      aria-label={selectedPoiResolved.displayTitle}
      className="absolute bottom-[106px] md:bottom-[62px] left-1/2 -translate-x-1/2 z-30 w-[340px] max-w-[calc(100%-24px)] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] p-3 space-y-2 pointer-events-auto"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {item.linkMode === 'object' ? (
              <Link2 className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
            ) : (
              <MapPin className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
            )}
            <span className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
              {selectedPoiResolved.displayTitle}
            </span>
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] flex flex-wrap items-center gap-1 mt-0.5">
            <span>
              {item.scope === 'hq' ? t('poi.tabHq') : `${t('poi.tabTeam')} / ${item.opTeamId}`}
            </span>
            {item.role && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.role}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span
              className={
                item.priority === 'high' ? 'text-[var(--status-blocked)] font-medium' : ''
              }
            >
              {item.priority === 'high'
                ? t('poi.priorityHigh')
                : item.priority === 'low'
                  ? t('poi.priorityLow')
                  : t('poi.priorityNormal')}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSelectedPoiKey(null)}
          aria-label={t('app.closeLabel')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
        {selectedPoiResolved.lat.toFixed(5)}, {selectedPoiResolved.lon.toFixed(5)}
      </div>

      {selectedPoiResolved.sourceStatus === 'object_missing' && (
        <div className="text-[10px] font-mono text-[var(--status-blocked)] flex items-center gap-1">
          <AlertTriangle className="w-3 h-3 shrink-0" />
          <span>{t('poi.statusSourceMissing')}</span>
        </div>
      )}

      {item.notesMd && (
        <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
          {item.notesMd}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() =>
            toggleFavoritePoi(
              item,
              selectedPoiResolved.lat,
              selectedPoiResolved.lon,
              operationId
            )
          }
          className={`min-h-[44px] md:min-h-[28px] px-2.5 py-1 rounded-[6px] border text-[11px] font-mono flex items-center gap-1 cursor-pointer ${
            isFav
              ? 'border-[var(--status-warning)] text-[var(--status-warning)] bg-[var(--surface-primary)]'
              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--surface-primary)]'
          }`}
        >
          <Star className={`w-3 h-3 ${isFav ? 'fill-current' : ''}`} />
          <span>{isFav ? t('poi.favoritedShort') : t('poi.addFavoriteBtn')}</span>
        </button>

        <button
          type="button"
          onClick={() =>
            workspaceCommands.flyToCoords(
              selectedPoiResolved.lat,
              selectedPoiResolved.lon
            )
          }
          className="min-h-[44px] md:min-h-[28px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[11px] font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1 cursor-pointer"
        >
          <LocateFixed className="w-3 h-3" />
          <span>{t('poi.centerBtn')}</span>
        </button>

        {editable && (
          <button
            type="button"
            onClick={() => openEditPoiDraft(item)}
            className="min-h-[44px] md:min-h-[28px] px-2.5 py-1 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-[11px] font-mono flex items-center gap-1 cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            <span>{t('poi.editBtn')}</span>
          </button>
        )}
      </div>
    </div>
  );
}
