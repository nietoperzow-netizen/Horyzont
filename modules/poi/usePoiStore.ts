import { create } from 'zustand';
import { updateUiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { HQ_DEFAULT_OP_TEAM_ID } from '@/lib/operation/operationManifest';
import {
  loadPersonalFavorites,
  savePersonalFavorites,
} from '@/lib/poi/personalFavoritesStorage';
import { canEditPoiScope, sanitizeTeamId } from '@/lib/poi/poiCatalog';
import { useAppStore } from '@/lib/store/appStore';
import type {
  MapObject,
  PersonalPoiFavorite,
  PoiItem,
  PoiPriority,
  PoiScope,
} from '@/lib/types/domain';

export type PoiPanelTab = 'hq' | 'team' | 'favorites';

export interface PoiEditorDraft {
  id?: string;
  scope: PoiScope;
  opTeamId: string;
  linkMode: 'object' | 'coordinates';
  linkedObjectId?: string;
  linkedLayerId?: string;
  fallbackName?: string;
  title: string;
  role: string;
  priority: PoiPriority;
  notesMd: string;
  lat: number;
  lon: number;
}

function makePoiId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface PoiStoreState {
  activeTab: PoiPanelTab;
  setActiveTab: (tab: PoiPanelTab) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  priorityFilter: 'all' | PoiPriority;
  setPriorityFilter: (filter: 'all' | PoiPriority) => void;
  selectedPoiKey: string | null;
  setSelectedPoiKey: (key: string | null) => void;
  editorDraft: PoiEditorDraft | null;
  setEditorDraft: (draft: PoiEditorDraft | null) => void;
  updateEditorDraft: (patch: Partial<PoiEditorDraft>) => void;
  favorites: PersonalPoiFavorite[];
  loadedOperationId: string | null;
  syncOperationFavorites: (operationId: string) => void;
  toggleFavoriteObject: (obj: MapObject, operationId?: string) => void;
  toggleFavoritePoi: (
    item: PoiItem,
    lat: number,
    lon: number,
    operationId?: string
  ) => void;
  removeFavorite: (favId: string, operationId?: string) => void;
  openPromoteObjectDraft: (obj: MapObject) => void;
  openNewCoordinateDraft: (
    coords?: { lat: number; lon: number },
    preferredScope?: PoiScope
  ) => void;
  openEditPoiDraft: (item: PoiItem) => void;
}

export const usePoiStore = create<PoiStoreState>((set, get) => ({
  activeTab: 'hq',
  setActiveTab: (activeTab) => set({ activeTab }),
  searchQuery: '',
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  priorityFilter: 'all',
  setPriorityFilter: (priorityFilter) => set({ priorityFilter }),
  selectedPoiKey: null,
  setSelectedPoiKey: (selectedPoiKey) => {
    set({ selectedPoiKey });
    if (selectedPoiKey && selectedPoiKey.startsWith('poi:')) {
      useAppStore.getState().claimInspector('poi');
    } else {
      useAppStore.getState().releaseInspector('poi');
    }
  },
  editorDraft: null,
  setEditorDraft: (editorDraft) => set({ editorDraft }),
  updateEditorDraft: (patch) =>
    set((state) =>
      state.editorDraft
        ? { editorDraft: { ...state.editorDraft, ...patch } }
        : state
    ),
  favorites: [],
  loadedOperationId: null,

  syncOperationFavorites: (operationId) => {
    if (!operationId) return;
    const loaded = loadPersonalFavorites(operationId);
    set({ favorites: loaded, loadedOperationId: operationId });
  },

  toggleFavoriteObject: (obj, explicitOpId) => {
    const appState = useAppStore.getState();
    const operationId = explicitOpId || appState.operationId;
    if (!operationId) return;

    const current =
      get().loadedOperationId === operationId
        ? get().favorites
        : loadPersonalFavorites(operationId);

    const existing = current.find(
      (f) => f.targetType === 'object' && f.targetId === obj.id
    );
    const next = existing
      ? current.filter((f) => f.id !== existing.id)
      : [
          {
            id: makePoiId('fav'),
            operationId,
            targetType: 'object' as const,
            targetId: obj.id,
            linkedLayerId: obj.layerId,
            cachedTitle: obj.horizonStyle?.textContent ?? obj.name,
            cachedLat: obj.lat,
            cachedLon: obj.lon,
            createdAt: new Date().toISOString(),
          },
          ...current,
        ];

    savePersonalFavorites(operationId, next);
    set({ favorites: next, loadedOperationId: operationId });
  },

  toggleFavoritePoi: (item, lat, lon, explicitOpId) => {
    const appState = useAppStore.getState();
    const operationId = explicitOpId || appState.operationId;
    if (!operationId) return;

    const current =
      get().loadedOperationId === operationId
        ? get().favorites
        : loadPersonalFavorites(operationId);

    const existing = current.find(
      (f) => f.targetType === 'poi' && f.targetId === item.id
    );
    const next = existing
      ? current.filter((f) => f.id !== existing.id)
      : [
          {
            id: makePoiId('fav'),
            operationId,
            targetType: 'poi' as const,
            targetId: item.id,
            poiScope: item.scope,
            poiTeamId: item.opTeamId,
            cachedTitle: item.title,
            cachedLat: lat,
            cachedLon: lon,
            createdAt: new Date().toISOString(),
          },
          ...current,
        ];

    savePersonalFavorites(operationId, next);
    set({ favorites: next, loadedOperationId: operationId });
  },

  removeFavorite: (favId, explicitOpId) => {
    const appState = useAppStore.getState();
    const operationId = explicitOpId || appState.operationId;
    if (!operationId) return;

    const current =
      get().loadedOperationId === operationId
        ? get().favorites
        : loadPersonalFavorites(operationId);
    const next = current.filter((f) => f.id !== favId);
    savePersonalFavorites(operationId, next);
    set({
      favorites: next,
      loadedOperationId: operationId,
      selectedPoiKey:
        get().selectedPoiKey === `fav:${favId}` ? null : get().selectedPoiKey,
    });
  },

  openPromoteObjectDraft: (obj) => {
    const appState = useAppStore.getState();
    const isHq = appState.workspaceMode === 'hq_create';
    const nonHqTeam =
      appState.operationManifest.opTeams.find(
        (t) => t.id !== HQ_DEFAULT_OP_TEAM_ID && t.uploadPolicy !== 'immutable'
      )?.id ?? 'zwiad';
    const userTeam =
      appState.operatorIdentity.opTeamId &&
      appState.operatorIdentity.opTeamId !== HQ_DEFAULT_OP_TEAM_ID
        ? sanitizeTeamId(appState.operatorIdentity.opTeamId)
        : sanitizeTeamId(nonHqTeam);

    const scope: PoiScope = isHq ? 'hq' : 'team';
    const title = (obj.horizonStyle?.textContent ?? obj.name).trim() || obj.id;

    set({
      activeTab: scope,
      editorDraft: {
        scope,
        opTeamId: scope === 'hq' ? HQ_DEFAULT_OP_TEAM_ID : userTeam,
        linkMode: 'object',
        linkedObjectId: obj.id,
        linkedLayerId: obj.layerId,
        fallbackName: title,
        title,
        role: '',
        priority: 'normal',
        notesMd: '',
        lat: obj.lat,
        lon: obj.lon,
      },
    });
    updateUiLayoutPreferences({ poiPanelOpen: true });
  },

  openNewCoordinateDraft: (coords, preferredScope) => {
    const appState = useAppStore.getState();
    const isHq = appState.workspaceMode === 'hq_create';
    const canHq = canEditPoiScope({
      scope: 'hq',
      operatorOpTeamId: appState.operatorIdentity.opTeamId,
      workspaceMode: appState.workspaceMode,
    });
    const scope: PoiScope =
      preferredScope === 'hq' && canHq
        ? 'hq'
        : preferredScope === 'team'
          ? 'team'
          : isHq
            ? 'hq'
            : 'team';

    const nonHqTeam =
      appState.operationManifest.opTeams.find(
        (t) => t.id !== HQ_DEFAULT_OP_TEAM_ID && t.uploadPolicy !== 'immutable'
      )?.id ?? 'zwiad';
    const userTeam =
      appState.operatorIdentity.opTeamId &&
      appState.operatorIdentity.opTeamId !== HQ_DEFAULT_OP_TEAM_ID
        ? sanitizeTeamId(appState.operatorIdentity.opTeamId)
        : sanitizeTeamId(nonHqTeam);

    const lat = coords?.lat ?? appState.mapContext.lat;
    const lon = coords?.lon ?? appState.mapContext.lon;

    set({
      activeTab: scope,
      editorDraft: {
        scope,
        opTeamId: scope === 'hq' ? HQ_DEFAULT_OP_TEAM_ID : userTeam,
        linkMode: 'coordinates',
        title: '',
        role: '',
        priority: 'normal',
        notesMd: '',
        lat,
        lon,
      },
    });
    updateUiLayoutPreferences({ poiPanelOpen: true });
  },

  openEditPoiDraft: (item) => {
    set({
      activeTab: item.scope,
      editorDraft: {
        id: item.id,
        scope: item.scope,
        opTeamId: item.opTeamId,
        linkMode: item.linkMode,
        linkedObjectId: item.linkedObjectId,
        linkedLayerId: item.linkedLayerId,
        fallbackName: item.fallbackName,
        title: item.title,
        role: item.role,
        priority: item.priority,
        notesMd: item.notesMd ?? '',
        lat: item.lat,
        lon: item.lon,
      },
    });
    updateUiLayoutPreferences({ poiPanelOpen: true });
  },
}));
