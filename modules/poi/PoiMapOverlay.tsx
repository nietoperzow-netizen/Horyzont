'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  AlertTriangle,
  Link2,
  LocateFixed,
  MapPin,
  Pencil,
  Star,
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
import { useDrawingStore } from '@/modules/drawing/useDrawingStore';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { MapInspectorCard } from '@/ui/MapInspectorCard';
import { StatusNotice } from '@/ui/StatusNotice';
import { usePoiStore } from './usePoiStore';

interface PoiMapOverlayProps {
  map: MapLibreMap | null;
  mapLoaded: boolean;
  basemapMode?: 'osm' | 'dark';
  suppressInteractions?: boolean;
}

const DRAFT_TEMP_POI_ID = '__draft_poi__';

interface ManagedStandaloneMarker {
  marker: maplibregl.Marker;
  rootEl: HTMLButtonElement;
  pinEl: HTMLSpanElement;
  pinRoot: Root;
  scopeBadgeEl: HTMLSpanElement;
  labelEl: HTMLSpanElement;
  poiId: string;
  isDraft: boolean;
  isDragging: boolean;
  suppressNextClick: boolean;
}

interface ManagedHighlightMarker {
  marker: maplibregl.Marker;
  ringEl: HTMLSpanElement;
  badgeEl: HTMLSpanElement;
}

function createStandalonePoiMarker(
  resolved: ResolvedPoiState,
  isSelected: boolean,
  isDraft: boolean,
  suppressInteractions: boolean,
  shouldSuppressClick: () => boolean,
  onSelect: (poiId: string) => void,
  onDragCoords: (lat: number, lon: number) => void
): ManagedStandaloneMarker {
  const rootEl = document.createElement('button');
  rootEl.type = 'button';
  rootEl.className =
    'group flex items-end justify-center w-11 h-11 bg-transparent border-0 p-0 focus:outline-none select-none';
  rootEl.setAttribute('aria-label', resolved.displayTitle);

  const pinWrap = document.createElement('span');
  pinWrap.className =
    'relative flex items-end justify-center w-8 h-8 pointer-events-none';

  const pinEl = document.createElement('span');
  pinEl.className = 'flex items-center justify-center';
  const pinRoot = createRoot(pinEl);
  const scopeBadgeEl = document.createElement('span');
  pinWrap.appendChild(pinEl);
  pinWrap.appendChild(scopeBadgeEl);

  const labelEl = document.createElement('span');
  rootEl.appendChild(pinWrap);
  rootEl.appendChild(labelEl);

  const marker = new maplibregl.Marker({
    element: rootEl,
    anchor: 'bottom',
    offset: [0, 2],
    draggable: isDraft && !suppressInteractions,
  }).setLngLat([resolved.lon, resolved.lat]);

  const managed: ManagedStandaloneMarker = {
    marker,
    rootEl,
    pinEl,
    pinRoot,
    scopeBadgeEl,
    labelEl,
    poiId: resolved.item.id,
    isDraft,
    isDragging: false,
    suppressNextClick: false,
  };

  rootEl.addEventListener('click', (ev) => {
    if (shouldSuppressClick() || managed.suppressNextClick) {
      return;
    }
    ev.stopPropagation();
    onSelect(managed.poiId);
  });

  marker.on('dragstart', () => {
    managed.isDragging = true;
    managed.suppressNextClick = true;
  });

  marker.on('drag', () => {
    if (!managed.isDraft) return;
    const ll = marker.getLngLat();
    onDragCoords(
      Number(ll.lat.toFixed(6)),
      Number(ll.lng.toFixed(6))
    );
  });

  marker.on('dragend', () => {
    managed.isDragging = false;
    if (managed.isDraft) {
      const ll = marker.getLngLat();
      onDragCoords(
        Number(ll.lat.toFixed(6)),
        Number(ll.lng.toFixed(6))
      );
    }
    window.setTimeout(() => {
      managed.suppressNextClick = false;
    }, 150);
  });

  updateStandaloneMarkerVisuals(
    managed,
    resolved,
    isSelected,
    isDraft,
    suppressInteractions
  );
  return managed;
}

function updateStandaloneMarkerVisuals(
  managed: ManagedStandaloneMarker,
  resolved: ResolvedPoiState,
  isSelected: boolean,
  isDraft: boolean,
  suppressInteractions: boolean
): void {
  const { item } = resolved;
  managed.poiId = item.id;
  managed.isDraft = isDraft;

  if (!managed.isDragging) {
    managed.marker.setLngLat([resolved.lon, resolved.lat]);
  }

  const canDrag = isDraft && !suppressInteractions;
  managed.marker.setDraggable(canDrag);

  managed.rootEl.setAttribute('aria-label', resolved.displayTitle);
  managed.rootEl.classList.toggle('pointer-events-none', suppressInteractions);
  managed.rootEl.classList.toggle('pointer-events-auto', !suppressInteractions);
  managed.rootEl.classList.toggle('cursor-crosshair', suppressInteractions);
  managed.rootEl.classList.toggle('cursor-grab', !suppressInteractions && canDrag);
  managed.rootEl.classList.toggle('active:cursor-grabbing', !suppressInteractions && canDrag);
  managed.rootEl.classList.toggle('cursor-pointer', !suppressInteractions && !canDrag);

  managed.pinEl.className = isDraft
    ? 'flex items-center justify-center rounded-full ring-2 ring-[var(--accent-cyan)] bg-[var(--surface-elevated)]/85'
    : 'flex items-center justify-center';

  const pinColorClass = isSelected
    ? 'text-[var(--accent-primary-fg)] fill-[var(--accent-primary)] scale-110'
    : item.priority === 'high'
      ? 'text-[var(--status-blocked)] fill-[var(--surface-elevated)]'
      : 'text-[var(--text-primary)] fill-[var(--surface-elevated)]';

  managed.pinRoot.render(
    <MapPin
      className={`w-7 h-7 ${pinColorClass} shrink-0 drop-shadow-sm transition-transform`}
      strokeWidth={2}
    />
  );

  managed.scopeBadgeEl.className =
    'absolute -top-0.5 left-full ml-1 px-1 py-0.5 rounded-[4px] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[9px] font-mono font-medium uppercase text-[var(--text-secondary)] shadow-sm pointer-events-none whitespace-nowrap';
  managed.scopeBadgeEl.textContent =
    item.scope === 'hq' ? 'HQ' : item.opTeamId.slice(0, 5);

  managed.labelEl.className = `absolute top-full left-1/2 -translate-x-1/2 mt-1 px-1.5 py-0.5 rounded-[6px] font-mono text-[10px] leading-tight font-medium whitespace-nowrap shadow-[var(--ring-card)] pointer-events-none ${
    isSelected
      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border border-[var(--accent-primary)]'
      : isDraft
        ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--accent-cyan)]'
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

export function PoiMapOverlay({
  map,
  mapLoaded,
  suppressInteractions = false,
}: PoiMapOverlayProps) {
  const { t } = useI18n();
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);
  const suppressInteractionsRef = useRef(suppressInteractions);
  useEffect(() => {
    suppressInteractionsRef.current = suppressInteractions;
  }, [suppressInteractions]);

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
  const editorDraft = usePoiStore((s) => s.editorDraft);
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
    if (activeInspectorOwner !== 'poi' && selectedPoiKey !== null) {
      usePoiStore.getState().setSelectedPoiKey(null);
    }
  }, [activeInspectorOwner, selectedPoiKey]);

  const drawingDockVisible = useDrawingStore(
    (s) => s.drawingBarOpen || s.activeTool !== 'select'
  );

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

  const activeDraftPoiId = useMemo(() => {
    if (
      !editorDraft ||
      editorDraft.linkMode !== 'coordinates' ||
      !Number.isFinite(editorDraft.lat) ||
      !Number.isFinite(editorDraft.lon)
    ) {
      return null;
    }
    return editorDraft.id ?? DRAFT_TEMP_POI_ID;
  }, [editorDraft]);

  const renderedStandalonePois = useMemo(() => {
    if (
      !editorDraft ||
      editorDraft.linkMode !== 'coordinates' ||
      !Number.isFinite(editorDraft.lat) ||
      !Number.isFinite(editorDraft.lon)
    ) {
      return standalonePois;
    }

    const draftId = editorDraft.id ?? DRAFT_TEMP_POI_ID;
    const draftTitle =
      editorDraft.title.trim() || t('poi.draftMarkerFallback');
    const existingIdx = standalonePois.findIndex((r) => r.item.id === draftId);

    const draftResolved: ResolvedPoiState =
      existingIdx >= 0
        ? {
            ...standalonePois[existingIdx],
            item: {
              ...standalonePois[existingIdx].item,
              scope: editorDraft.scope,
              opTeamId: editorDraft.opTeamId,
              title: draftTitle,
              role: editorDraft.role,
              priority: editorDraft.priority,
              notesMd: editorDraft.notesMd,
              linkMode: 'coordinates',
              lat: editorDraft.lat,
              lon: editorDraft.lon,
            },
            lat: editorDraft.lat,
            lon: editorDraft.lon,
            displayTitle: draftTitle,
          }
        : {
            item: {
              id: draftId,
              scope: editorDraft.scope,
              opTeamId: editorDraft.opTeamId,
              title: draftTitle,
              role: editorDraft.role,
              priority: editorDraft.priority,
              notesMd: editorDraft.notesMd,
              linkMode: 'coordinates',
              lat: editorDraft.lat,
              lon: editorDraft.lon,
              createdAt: '',
              updatedAt: '',
              authorUid: operatorIdentity.uid,
              authorName: operatorIdentity.displayName || operatorIdentity.uid,
            },
            lat: editorDraft.lat,
            lon: editorDraft.lon,
            displayTitle: draftTitle,
            linkedObject: null,
            linkedLayer: null,
            sourceStatus: 'standalone',
          };

    if (existingIdx >= 0) {
      const next = [...standalonePois];
      next[existingIdx] = draftResolved;
      return next;
    }
    return [...standalonePois, draftResolved];
  }, [
    editorDraft,
    operatorIdentity.displayName,
    operatorIdentity.uid,
    standalonePois,
    t,
  ]);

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

  // Sync standalone POI pin markers (including live editable/draggable drafts)
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const current = standaloneMarkersRef.current;
    const nextIds = new Set(renderedStandalonePois.map((r) => r.item.id));

    for (const [id, managed] of current.entries()) {
      if (!nextIds.has(id)) {
        managed.marker.remove();
        queueMicrotask(() => managed.pinRoot.unmount());
        current.delete(id);
      }
    }

    for (const resolved of renderedStandalonePois) {
      const isDraft = activeDraftPoiId === resolved.item.id;
      const isSelected =
        selectedPoiKey === `poi:${resolved.item.id}` || isDraft;
      const existing = current.get(resolved.item.id);
      if (existing) {
        updateStandaloneMarkerVisuals(
          existing,
          resolved,
          isSelected,
          isDraft,
          suppressInteractions
        );
      } else {
        const created = createStandalonePoiMarker(
          resolved,
          isSelected,
          isDraft,
          suppressInteractions,
          () => suppressInteractionsRef.current,
          (poiId) => {
            if (poiId === DRAFT_TEMP_POI_ID) return;
            usePoiStore.getState().setSelectedPoiKey(`poi:${poiId}`);
          },
          (lat, lon) => {
            usePoiStore.getState().updateEditorDraft({ lat, lon });
          }
        );
        created.marker.addTo(map);
        current.set(resolved.item.id, created);
      }
    }
  }, [
    activeDraftPoiId,
    map,
    mapLoaded,
    renderedStandalonePois,
    selectedPoiKey,
    suppressInteractions,
  ]);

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
        queueMicrotask(() => managed.pinRoot.unmount());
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
    return (
      renderedStandalonePois.find((r) => r.item.id === id) ??
      resolvedScopedPois.find((r) => r.item.id === id) ??
      null
    );
  }, [renderedStandalonePois, resolvedScopedPois, selectedPoiKey]);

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

  const bottomOffsetClass = drawingDockVisible
    ? 'bottom-[106px] md:bottom-[62px]'
    : 'bottom-14 md:bottom-3';

  return (
    <div
      role="dialog"
      aria-label={selectedPoiResolved.displayTitle}
      className={`absolute ${bottomOffsetClass} left-1/2 -translate-x-1/2 z-30 w-[340px] max-w-[calc(100%-24px)] pointer-events-auto`}
    >
      <MapInspectorCard
        className="border-[var(--border-strong)]"
        badge={
          item.linkMode === 'object' ? (
            <Link2 className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
          ) : (
            <MapPin className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
          )
        }
        title={
          <span className="font-[family-name:var(--font-display)] font-medium">
            {selectedPoiResolved.displayTitle}
          </span>
        }
        subtitle={
          <span className="inline-flex flex-wrap items-center gap-1">
            <span>
              {item.scope === 'hq' ? t('poi.tabHq') : `${t('poi.tabTeam')} / ${item.opTeamId}`}
            </span>
            {item.role && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.role}</span>
              </>
            )}
            {item.priority === 'high' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-0.5 text-[var(--status-blocked)] font-medium">
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>{t('poi.priorityHigh')}</span>
                </span>
              </>
            )}
          </span>
        }
        onClose={() => setSelectedPoiKey(null)}
        closeLabel={t('app.closeLabel')}
        footer={
          <div className="flex flex-wrap items-center justify-end gap-1.5">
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
        }
      >
        <div className="text-[11px] font-mono tabular-nums text-[var(--text-secondary)]">
          {selectedPoiResolved.lat.toFixed(5)}, {selectedPoiResolved.lon.toFixed(5)}
        </div>

        {selectedPoiResolved.sourceStatus === 'object_missing' && (
          <StatusNotice
            tone="danger"
            icon={<AlertTriangle className="w-3.5 h-3.5" />}
          >
            {t('poi.statusSourceMissing')}
          </StatusNotice>
        )}

        {item.notesMd && (
          <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">
            {item.notesMd}
          </p>
        )}
      </MapInspectorCard>
    </div>
  );
}
