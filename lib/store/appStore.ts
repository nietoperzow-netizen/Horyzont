import { create } from 'zustand';
import type { NewDrawingFeaturePayload } from '@/lib/drawing/drawingTypes';
import { formatMgrs, formatUtm, formatWgs84 } from '@/lib/grid/mgrs';
import type {
  CoordinateGridSystemId,
  DevicePositionSnapshot,
} from '@/lib/grid/types';
import { createDefaultOperatorIdentity } from '@/lib/identity/operatorIdentity';
import type { MapContextMenuTarget } from '@/lib/map/contextMenuTypes';
import { createDefaultOperationManifest } from '@/lib/operation/operationManifest';
import { createEmptyPoiCatalogs } from '@/lib/poi/poiCatalog';
import { DEFAULT_OPERATION_ID } from '@/lib/seed/defaultScenario';
import type { SymbolPack } from '@/lib/symbols/symbolRegistry';
import type {
  HorizonObjectGroup,
  HorizonStyleMetadata,
  MapObject,
  OperationManifest,
  OperatorIdentity,
  PoiCatalogsState,
  PoiItem,
  PoiScope,
  VectorLayer,
  WorkspaceMode,
} from '@/lib/types/domain';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import {
  sanitizeDisabledModules,
  saveDisabledModules,
} from '@/lib/adapters/disabledModulesStorage';

export type BuiltInAppModuleId =
  | 'core'
  | 'layers'
  | 'drawing'
  | 'symbols'
  | 'visibility'
  | 'los'
  | 'weather'
  | 'workspace'
  | 'chat'
  | 'gpsServer'
  | 'poi'
  | 'devTools'
  | 'grid'
  | 'pmtiles'
  | 'deviceLocation';

export type ExternalPluginId = `ext-${string}`;

export type AppModuleId = BuiltInAppModuleId | ExternalPluginId;

const EXTERNAL_PLUGIN_ID_RE = /^ext-[a-z0-9][a-z0-9-_]{1,62}$/i;

export function isExternalPluginId(id: string): id is ExternalPluginId {
  return EXTERNAL_PLUGIN_ID_RE.test(id);
}

export interface ObserverContextSnapshot {
  observerObjectId: string | null;
  lat: number;
  lon: number;
  groundElevationM: number;
  humanHeightM: number;
  postureOffsetM: number;
  targetHeightM: number;
  earthCurvature: boolean;
}

export interface MapContextSnapshot {
  lat: number;
  lon: number;
  elevM: number;
  zoom: number;
  basemapMode: 'osm' | 'dark';
  lastPointerTarget: MapContextMenuTarget | null;
  observer: ObserverContextSnapshot;
  analysisOriginMode: 'observer' | 'virtual';
  virtualObserver: ObserverContextSnapshot;
  viewshedActive: boolean;
  losStatus: 'clear' | 'blocked' | null;
  updatedAt: number;
}

export function getActiveAnalysisObserver(
  mapContext: MapContextSnapshot
): ObserverContextSnapshot {
  return mapContext.analysisOriginMode === 'virtual'
    ? mapContext.virtualObserver
    : mapContext.observer;
}

export interface EditableDraftLayerContext {
  layerId: string;
  seedObjects: MapObject[];
  seedGroups: HorizonObjectGroup[];
}

export interface WorkspaceCommandHandlers {
  selectActiveLayer: (layerId: string) => void;
  toggleLayerVisibility: (layerId: string) => void;
  startEditLayer: (layerId: string) => boolean;
  commitEditLayer: () => void;
  discardEditLayer: () => void;
  undoDraft: () => void;
  redoDraft: () => void;
  createLayer: (name: string, layerCat?: string) => string | null;
  quickCreateOwnLayer: () => string | null;
  importLayerGeoJson: (raw: string, fileName: string) => { ok: boolean };
  exportLayerGeoJson: (layerId: string) => void;
  deleteLayer: (layerId: string) => { ok: boolean };
  ensureEditableDraftLayer: () => EditableDraftLayerContext | null;
  createDrawingFeature: (
    payload: NewDrawingFeaturePayload,
    options?: {
      targetLayerId?: string;
      seedObjects?: MapObject[];
      seedGroups?: HorizonObjectGroup[];
    }
  ) => string | null;
  updateDrawingFeature: (
    objectId: string,
    patch: Partial<
      Pick<MapObject, 'name' | 'notesMd' | 'kind' | 'horizonStyle' | 'attachments'>
    >
  ) => void;
  translateDrawingObject: (objectId: string, dLat: number, dLon: number) => void;
  updateFeatureGeometry: (
    objectId: string,
    nextCoords: number[][] | number[][][],
    nextStyle?: HorizonStyleMetadata
  ) => void;
  deleteFeature: (objectId: string) => void;
  toggleObjectLock: (objectId: string) => void;
  reorderLayerObjects: (
    layerId: string,
    orderedObjectIds: string[],
    groupAssignments?: Record<string, string | undefined>
  ) => void;
  createObjectGroup: (layerId: string, name: string, objectIds: string[]) => void;
  updateObjectGroup: (
    layerId: string,
    groupId: string,
    patch: Partial<HorizonObjectGroup>
  ) => void;
  ungroupObjects: (layerId: string, groupId: string) => void;
  focusObject: (obj: MapObject, opts?: { flyTo?: boolean }) => void;
  startMoveObject: (objectId: string) => void;
  flyToCoords: (lat: number, lon: number) => void;
  upsertPoiItem: (item: PoiItem) => void;
  deletePoiItem: (scope: PoiScope, opTeamId: string, poiId: string) => void;
}

const NOOP_WORKSPACE_COMMANDS: WorkspaceCommandHandlers = {
  selectActiveLayer: () => {},
  toggleLayerVisibility: () => {},
  startEditLayer: () => false,
  commitEditLayer: () => {},
  discardEditLayer: () => {},
  undoDraft: () => {},
  redoDraft: () => {},
  createLayer: () => null,
  quickCreateOwnLayer: () => null,
  importLayerGeoJson: () => ({ ok: false }),
  exportLayerGeoJson: () => {},
  deleteLayer: () => ({ ok: false }),
  ensureEditableDraftLayer: () => null,
  createDrawingFeature: () => null,
  updateDrawingFeature: () => {},
  translateDrawingObject: () => {},
  updateFeatureGeometry: () => {},
  deleteFeature: () => {},
  toggleObjectLock: () => {},
  reorderLayerObjects: () => {},
  createObjectGroup: () => {},
  updateObjectGroup: () => {},
  ungroupObjects: () => {},
  focusObject: () => {},
  startMoveObject: () => {},
  flyToCoords: () => {},
  upsertPoiItem: () => {},
  deletePoiItem: () => {},
};

export interface AppStoreState {
  activeModule: AppModuleId;
  setActiveModule: (moduleId: AppModuleId) => void;
  disabledModules: AppModuleId[];
  hydrateDisabledModules: (modules: AppModuleId[]) => void;
  setModuleEnabled: (moduleId: AppModuleId, enabled: boolean) => void;
  operationId: string;
  objects: MapObject[];
  setObjects: (objects: MapObject[]) => void;
  layers: VectorLayer[];
  setLayers: (layers: VectorLayer[]) => void;
  activeLayerId: string;
  editingLayerId: string | null;
  setEditingLayerId: (layerId: string | null) => void;
  selectedObjectId: string | null;
  setSelectedObjectId: (objectId: string | null) => void;
  /**
   * Coordinates mutually exclusive bottom-center map detail/inspector cards
   * (e.g. 'layer_object', 'poi', 'drawing_tool') without coupling plugins.
   */
  activeInspectorOwner: string | null;
  claimInspector: (owner: string) => void;
  releaseInspector: (owner: string) => void;
  hiddenFeatureIds: string[];
  toggleFeatureVisibility: (objectId: string) => void;
  setMultipleFeaturesVisibility: (objectIds: string[], visible: boolean) => void;
  canUndo: boolean;
  canRedo: boolean;
  workspaceMode: WorkspaceMode;
  identityLocked: boolean;
  operatorIdentity: OperatorIdentity;
  operationManifest: OperationManifest;
  poiCatalogs: PoiCatalogsState;
  customSymbolPacks: SymbolPack[];
  setCustomSymbolPacks: (packs: SymbolPack[]) => void;
  workspaceCommands: WorkspaceCommandHandlers;
  setWorkspaceCommands: (commands: WorkspaceCommandHandlers) => void;
  mapContext: MapContextSnapshot;
  setMapContext: (patch: Partial<MapContextSnapshot>) => void;
  activeGridSystem: CoordinateGridSystemId;
  setActiveGridSystem: (system: CoordinateGridSystemId) => void;
  cursorMgrs: string | null;
  setCursorMgrs: (mgrs: string | null) => void;
  devicePosition: DevicePositionSnapshot | null;
  setDevicePosition: (
    pos: {
      lat: number;
      lon: number;
      elevM?: number | null;
      accuracyM?: number | null;
      headingDeg?: number | null;
      speedMps?: number | null;
      source?: 'device_gps' | 'manual' | 'sim';
    } | null
  ) => void;
  syncWorkspaceState: (
    patch: Partial<
      Pick<
        AppStoreState,
        | 'activeModule'
        | 'operationId'
        | 'objects'
        | 'layers'
        | 'activeLayerId'
        | 'editingLayerId'
        | 'selectedObjectId'
        | 'canUndo'
        | 'canRedo'
        | 'workspaceMode'
        | 'identityLocked'
        | 'operatorIdentity'
        | 'operationManifest'
        | 'poiCatalogs'
        | 'customSymbolPacks'
      >
    >
  ) => void;
}

const DEFAULT_MAP_CONTEXT: MapContextSnapshot = {
  lat: 49.4235,
  lon: 20.9035,
  elevM: 850,
  zoom: 12.2,
  basemapMode: 'osm',
  lastPointerTarget: null,
  observer: {
    observerObjectId: null,
    lat: 49.4235,
    lon: 20.9035,
    groundElevationM: 850,
    humanHeightM: 1.75,
    postureOffsetM: 0,
    targetHeightM: 2.0,
    earthCurvature: true,
  },
  analysisOriginMode: 'observer',
  virtualObserver: {
    observerObjectId: null,
    lat: 49.4235,
    lon: 20.9035,
    groundElevationM: 850,
    humanHeightM: 1.75,
    postureOffsetM: 0,
    targetHeightM: 2.0,
    earthCurvature: true,
  },
  viewshedActive: false,
  losStatus: null,
  updatedAt: 0,
};

export const useAppStore = create<AppStoreState>((set) => ({
  activeModule: 'core',
  setActiveModule: (moduleId) => {
    contextMenuRegistry.setActive(moduleId);
    set({ activeModule: moduleId });
  },
  disabledModules: [],
  hydrateDisabledModules: (modules) =>
    set({ disabledModules: sanitizeDisabledModules(modules) }),
  setModuleEnabled: (moduleId, enabled) =>
    set((state) => {
      const nextDisabledModules = enabled
        ? state.disabledModules.filter((id) => id !== moduleId)
        : state.disabledModules.includes(moduleId)
          ? state.disabledModules
          : [...state.disabledModules, moduleId];
      saveDisabledModules(nextDisabledModules);
      return { disabledModules: nextDisabledModules };
    }),
  operationId: DEFAULT_OPERATION_ID,
  objects: [],
  setObjects: (objects) => set({ objects }),
  layers: [],
  setLayers: (layers) => set({ layers }),
  activeLayerId: '',
  editingLayerId: null,
  setEditingLayerId: (editingLayerId) => set({ editingLayerId }),
  selectedObjectId: null,
  setSelectedObjectId: (selectedObjectId) =>
    set((state) => ({
      selectedObjectId,
      activeInspectorOwner: selectedObjectId
        ? 'layer_object'
        : state.activeInspectorOwner === 'layer_object'
          ? null
          : state.activeInspectorOwner,
    })),
  activeInspectorOwner: null,
  claimInspector: (owner) =>
    set((state) => ({
      activeInspectorOwner: owner,
      selectedObjectId: owner === 'layer_object' ? state.selectedObjectId : null,
    })),
  releaseInspector: (owner) =>
    set((state) =>
      state.activeInspectorOwner === owner
        ? { activeInspectorOwner: null }
        : state
    ),
  hiddenFeatureIds: [],
  toggleFeatureVisibility: (objectId) =>
    set((state) => ({
      hiddenFeatureIds: state.hiddenFeatureIds.includes(objectId)
        ? state.hiddenFeatureIds.filter((id) => id !== objectId)
        : [...state.hiddenFeatureIds, objectId],
    })),
  setMultipleFeaturesVisibility: (objectIds, visible) =>
    set((state) => {
      const nextSet = new Set(state.hiddenFeatureIds);
      for (const id of objectIds) {
        if (visible) {
          nextSet.delete(id);
        } else {
          nextSet.add(id);
        }
      }
      return { hiddenFeatureIds: Array.from(nextSet) };
    }),
  canUndo: false,
  canRedo: false,
  workspaceMode: 'hq_create',
  identityLocked: false,
  operatorIdentity: createDefaultOperatorIdentity(),
  operationManifest: createDefaultOperationManifest(),
  poiCatalogs: createEmptyPoiCatalogs(),
  customSymbolPacks: [],
  setCustomSymbolPacks: (customSymbolPacks) => set({ customSymbolPacks }),
  workspaceCommands: NOOP_WORKSPACE_COMMANDS,
  setWorkspaceCommands: (workspaceCommands) => set({ workspaceCommands }),
  mapContext: DEFAULT_MAP_CONTEXT,
  setMapContext: (patch) =>
    set((state) => ({
      mapContext: {
        ...state.mapContext,
        ...patch,
        updatedAt: Date.now(),
      },
    })),
  activeGridSystem: 'mgrs',
  setActiveGridSystem: (activeGridSystem) => set({ activeGridSystem }),
  cursorMgrs: null,
  setCursorMgrs: (cursorMgrs) => set({ cursorMgrs }),
  devicePosition: null,
  setDevicePosition: (pos) =>
    set({
      devicePosition: pos
        ? {
            lat: pos.lat,
            lon: pos.lon,
            elevM: pos.elevM ?? null,
            accuracyM: pos.accuracyM ?? null,
            headingDeg: pos.headingDeg ?? null,
            speedMps: pos.speedMps ?? null,
            mgrs: formatMgrs(pos.lat, pos.lon, 1),
            utm: formatUtm(pos.lat, pos.lon),
            wgs84: formatWgs84(pos.lat, pos.lon, 5),
            source: pos.source ?? 'device_gps',
            updatedAt: Date.now(),
          }
        : null,
    }),
  syncWorkspaceState: (patch) => {
    if (patch.activeModule) {
      contextMenuRegistry.setActive(patch.activeModule);
    }
    set((state) => {
      const nextInspectorOwner =
        patch.selectedObjectId !== undefined
          ? patch.selectedObjectId
            ? 'layer_object'
            : state.activeInspectorOwner === 'layer_object'
              ? null
              : state.activeInspectorOwner
          : state.activeInspectorOwner;
      return {
        ...state,
        ...patch,
        activeInspectorOwner: nextInspectorOwner,
      };
    });
  },
}));
