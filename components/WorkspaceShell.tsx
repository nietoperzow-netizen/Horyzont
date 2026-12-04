'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { motion } from 'motion/react';
import { APP_BRAND } from '@/lib/config/appBrand';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import { browserStorageAdapter } from '@/lib/adapters/browserStorageAdapter';
import {
  isDirectoryPickerSupported,
  pickWorkspaceDirectory,
  readWorkspaceFromDirectory,
  writeWorkspaceFilesToDirectory,
} from '@/lib/adapters/diskFolderSyncAdapter';
import {
  getUiLayoutServerSnapshot,
  getUiLayoutSnapshot,
  subscribeUiLayout,
  updateUiLayoutPreferences,
  type SavedMapCamera,
} from '@/lib/adapters/uiLayoutStorage';
import { simulatedHubAdapter } from '@/lib/adapters/simulatedHubAdapter';
import { messageTransportRegistry } from '@/lib/adapters/messageTransportAdapters';
import { compactRadioAdapter } from '@/lib/adapters/compactRadioAdapter';
import {
  pullOperationFromGoogleDrive,
  pushSingleLayerToGoogleDrive,
  syncWorkspaceToGoogleDrive,
} from '@/lib/adapters/googleDriveSyncAdapter';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import {
  computeLineOfSightProfile,
  computeViewshed,
} from '@/lib/visibility/visibilityEngine';
import {
  computeLayerContentHash,
  parseGeoJsonToLayerImport,
  serializeLayerGeoJson,
} from '@/lib/formats/geojsonLayer';
import {
  parseStateBundle,
  serializeStateBundle,
  triggerTextDownload,
} from '@/lib/formats/jsonBundle';
import { generateOperationalMarkdown } from '@/lib/formats/markdownGenerator';
import {
  normalizeUserId,
  resolveOperatorDisplayName,
  toLayerAuthorSignature,
} from '@/lib/identity/operatorIdentity';
import {
  buildDynamicLayerLocation,
  getLayerEditPermission,
  HQ_DEFAULT_OP_TEAM_ID,
  normalizeManifestFolderPath,
  resolveLayerRelativePath,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import { mergePulledOperationIntoBundle, type PulledOperationPayload } from '@/lib/operation/syncMerge';
import {
  createCleanHqOperationBundle,
  createDefaultStateBundle,
} from '@/lib/seed/defaultScenario';
import {
  buildVirtualWorkspaceTree,
  collectWorkspaceDirectoryPaths,
  flattenWorkspaceFiles,
} from '@/lib/workspace/virtualWorkspace';
import type {
  AppStateBundle,
  DeliveryChannel,
  FieldReport,
  LosProfileResult,
  MapObject,
  ObjectLifecycleEvent,
  OperationManifest,
  OperationRosterDocument,
  ReportPriority,
  SyncConfigState,
  SyncQueueItem,
  VectorLayer,
  ViewshedResult,
  VisibilityConfig,
  HorizonStyleMetadata,
} from '@/lib/types/domain';
import { TopHeader } from './TopHeader';
import { ActivityRail } from './ActivityRail';
import { FloatingLayerManager } from './FloatingLayerManager';
import { MapViewport, type MapPickMode } from './MapViewport';
import { LosProfilePanel } from './LosProfilePanel';
import { VisibilityPanel } from './VisibilityPanel';
import { ObjectsPanel } from './ObjectsPanel';
import { ReportsPanel } from './ReportsPanel';
import { SyncDataPanel } from './SyncDataPanel';
import { WorkspaceTreePanel } from './WorkspaceTreePanel';
import { OperationManifestModal } from './OperationManifestModal';
import { OperationModeModal } from './OperationModeModal';
import { ChangelogModal } from './ChangelogModal';
import { SyncConfigModal } from './SyncConfigModal';
import { SyncStatusBadge } from './SyncStatusBadge';
import { MapContextMenu } from './map/MapContextMenu';
import { MapDataOverlayModule } from './overlays/MapDataOverlayModule';
import { DrawingPanel } from './drawing/DrawingPanel';
import {
  MapDrawingModule,
  type NewDrawingFeaturePayload,
} from './drawing/MapDrawingModule';
import {
  FloatingTextToolbar,
  type TextAnchorTarget,
  type TextAnnotationPayload,
} from './drawing/FloatingTextToolbar';
import {
  SymbolPickerPopover,
  type SymbolPickerTarget,
  type SymbolPlacementPayload,
} from './drawing/SymbolPickerPopover';
import {
  DEFAULT_DRAWING_STYLE,
  translateObjectCoordinates,
  type DrawingDraftStyle,
  type DrawingToolId,
} from '@/lib/drawing/drawingTypes';
import {
  findSymbolById,
  loadCustomSymbolPacks,
  saveCustomSymbolPacks,
  type SymbolPack,
} from '@/lib/symbols/symbolRegistry';
import type {
  MapContextMenuSection,
  MapContextMenuTarget,
  MapContextOverlayProvider,
} from '@/lib/map/contextMenuTypes';
import {
  getPanelsForSlot,
  type SidebarPanelId,
} from './panels/panelRegistry';

const LEFT_RAIL_PANELS = getPanelsForSlot('left_rail');

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

function utf8Bytes(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length;
}

export function WorkspaceShell() {
  const { locale, t } = useI18n();
  const { theme, fontPreset } = useTheme();

  const [bundle, setBundle] = useState<AppStateBundle>(() =>
    createDefaultStateBundle()
  );
  const [hydrated, setHydrated] = useState(false);

  // Isolated draft edit session for a single layer (RAM only until Commit Edit)
  const [editingLayerId, setEditingLayerId] = useState<string | null>(null);
  const [draftLayerObjects, setDraftLayerObjects] = useState<MapObject[] | null>(
    null
  );
  const [draftHistoryPast, setDraftHistoryPast] = useState<MapObject[][]>([]);
  const [draftHistoryFuture, setDraftHistoryFuture] = useState<MapObject[][]>([]);
  const [movingObjectId, setMovingObjectId] = useState<string | null>(null);
  const [showInactiveObjects, setShowInactiveObjects] = useState(false);

  // Modular Map Drawing & Symbol Library State
  const [activeDrawingTool, setActiveDrawingTool] = useState<DrawingToolId>('select');
  const [drawingBarOpen, setDrawingBarOpen] = useState(false);
  const [draftDrawingStyle, setDraftDrawingStyle] =
    useState<DrawingDraftStyle>(DEFAULT_DRAWING_STYLE);
  const [customSymbolPacks, setCustomSymbolPacks] = useState<SymbolPack[]>(() =>
    loadCustomSymbolPacks()
  );
  const [hiddenFeatureIds, setHiddenFeatureIds] = useState<Set<string>>(
    () => new Set()
  );
  const [textAnchorTarget, setTextAnchorTarget] = useState<TextAnchorTarget | null>(
    null
  );
  const [symbolPickerTarget, setSymbolPickerTarget] =
    useState<SymbolPickerTarget | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [syncConfig, setSyncConfig] = useState<SyncConfigState>({
    backend: 'google_drive',
    googleDriveConnected: false,
    autoSyncOnCommit: false,
    periodicSyncIntervalMin: 0,
    nasEndpoint: '',
    status: 'synced',
    lastSyncedAt: new Date().toISOString(),
  });

  const uiLayout = useSyncExternalStore(
    subscribeUiLayout,
    getUiLayoutSnapshot,
    getUiLayoutServerSnapshot
  );
  const {
    activeTab,
    drawerOpen,
    losTrayOpen,
    layerManagerOpen,
    basemapOverride,
  } = uiLayout;
  const [pickMode, setPickMode] = useState<MapPickMode>('idle');

  const basemapMode: 'osm' | 'dark' =
    basemapOverride && basemapOverride.forTheme === theme
      ? basemapOverride.mode
      : theme === 'dark'
        ? 'dark'
        : 'osm';

  const setBasemapMode = useCallback(
    (mode: 'osm' | 'dark') => {
      updateUiLayoutPreferences({
        basemapOverride: { forTheme: theme, mode },
      });
    },
    [theme]
  );

  const handleChangeMapCamera = useCallback((camera: SavedMapCamera) => {
    updateUiLayoutPreferences({ mapCamera: camera });
  }, []);

  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(
    'obj-po-jaworzyna'
  );
  const [draftObjectCoords, setDraftObjectCoords] = useState<{
    lat: number;
    lon: number;
    groundElevationM: number;
  } | null>(null);
  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lon: number;
    ts: number;
  } | null>(null);

  const [observerGroundM, setObserverGroundM] = useState<number>(1094);
  const [viewshedResult, setViewshedResult] = useState<ViewshedResult | null>(null);
  const [losProfile, setLosProfile] = useState<LosProfileResult | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [computeProgress, setComputeProgress] = useState(0);
  const [changelogOpen, setChangelogOpen] = useState(false);
  const [hqModalOpen, setHqModalOpen] = useState(false);
  const [connectedFolderName, setConnectedFolderName] = useState<string | null>(null);
  const [lastDiskSyncAt, setLastDiskSyncAt] = useState<string | null>(null);
  const [contextMenuState, setContextMenuState] = useState<{
    target: MapContextMenuTarget;
    sections: MapContextMenuSection[];
  } | null>(null);

  const viewshedAbortRef = useRef<AbortController | null>(null);
  const diskHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const syncInFlightRef = useRef(false);
  const overlayContextProviderRef = useRef<MapContextOverlayProvider | null>(null);

  const handleRegisterOverlayContextProvider = useCallback(
    (provider: MapContextOverlayProvider | null) => {
      overlayContextProviderRef.current = provider;
    },
    []
  );

  // Load persisted state from browser IndexedDB / localStorage on mount
  useEffect(() => {
    let active = true;
    browserStorageAdapter.loadState().then((saved) => {
      if (!active) return;
      if (saved) {
        setBundle(saved);
        if (saved.syncConfig) {
          setSyncConfig(saved.syncConfig);
        }
        simulatedHubAdapter.setOnlineMode(saved.networkMode === 'online_hub');
        if (saved.modeSelected === false) {
          setModeModalOpen(true);
        }
      } else {
        setModeModalOpen(true);
      }
      setHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Persist committed state changes after hydration
  useEffect(() => {
    if (!hydrated) return;
    browserStorageAdapter.saveState(bundle);
  }, [bundle, hydrated]);

  const { observerLat, observerLon } = bundle.visibilityConfig;

  // Refresh observer ground elevation whenever observer coordinates change
  useEffect(() => {
    let active = true;
    sharedElevationProvider.getElevation(observerLat, observerLon).then((sample) => {
      if (active) {
        setObserverGroundM(sample.elevationM);
      }
    });
    return () => {
      active = false;
    };
  }, [observerLat, observerLon]);

  const pendingQueueCount = bundle.outbox.filter(
    (q) => q.status === 'pending'
  ).length;

  // Merge committed objects with active draft layer objects for live map & lists
  const effectiveObjects = useMemo(() => {
    if (!editingLayerId || !draftLayerObjects) return bundle.objects;
    const otherObjects = bundle.objects.filter((o) => o.layerId !== editingLayerId);
    return [...draftLayerObjects, ...otherObjects];
  }, [bundle.objects, editingLayerId, draftLayerObjects]);

  const visibleLayerIds = useMemo(
    () => new Set(bundle.layers.filter((l) => l.visible).map((l) => l.id)),
    [bundle.layers]
  );

  const visibleObjects = useMemo(
    () =>
      effectiveObjects.filter(
        (o) =>
          visibleLayerIds.has(o.layerId) &&
          !hiddenFeatureIds.has(o.id) &&
          (showInactiveObjects ? true : o.status !== 'inactive')
      ),
    [effectiveObjects, hiddenFeatureIds, showInactiveObjects, visibleLayerIds]
  );

  // Workspace tree ALWAYS reflects committed bundle state (never un-committed drafts)
  const virtualWorkspaceRoot = useMemo(
    () =>
      buildVirtualWorkspaceTree({
        bundle,
        uiLayout,
        theme,
        fontPreset,
        locale,
        viewshedResult,
        connectedFolderName,
        lastDiskSyncAt,
        editingLayerId,
      }),
    [
      bundle,
      uiLayout,
      theme,
      fontPreset,
      locale,
      viewshedResult,
      connectedFolderName,
      lastDiskSyncAt,
      editingLayerId,
    ]
  );

  const enqueueOrSync = useCallback(
    (
      entityType: SyncQueueItem['entityType'],
      entityId: string,
      channel: DeliveryChannel,
      summary: string,
      payloadJson: string,
      createdAtOverride?: string
    ): { queueItem: SyncQueueItem; syncStatus: MapObject['syncStatus'] } => {
      const isOnline = simulatedHubAdapter.isOnline();
      const status: SyncQueueItem['status'] = isOnline ? 'delivered' : 'pending';
      const syncStatus: MapObject['syncStatus'] = isOnline
        ? 'synced_hub'
        : channel === 'radio_lora_vhf'
          ? 'queued_radio'
          : 'queued_offgrid';

      const queueItem: SyncQueueItem = {
        id: makeId('q'),
        entityType,
        entityId,
        channel,
        summary,
        payloadJson,
        byteSize: utf8Bytes(payloadJson),
        createdAt: createdAtOverride ?? new Date().toISOString(),
        attempts: isOnline ? 1 : 0,
        status,
      };
      return { queueItem, syncStatus };
    },
    []
  );

  const handleToggleNetworkMode = useCallback(() => {
    setBundle((prev) => {
      const nextMode = prev.networkMode === 'online_hub' ? 'offgrid' : 'online_hub';
      simulatedHubAdapter.setOnlineMode(nextMode === 'online_hub');
      return {
        ...prev,
        networkMode: nextMode,
      };
    });
  }, []);

  const handleUpdateOperatorIdentity = useCallback(
    (patch: { uid: string; displayName: string; opTeamId: string }) => {
      const currentMode = bundle.workspaceMode ?? 'hq_create';
      const targetOpTeam = resolveOperatorOpTeam(
        bundle.operationManifest,
        patch.opTeamId,
        currentMode
      );

      // Single-use identity lock: after creating or editing a layer, uid and displayName cannot change
      const cleanUid = bundle.identityLocked
        ? bundle.operatorIdentity.uid
        : normalizeUserId(patch.uid, bundle.operatorIdentity.uid);
      const cleanName = bundle.identityLocked
        ? bundle.operatorIdentity.displayName
        : patch.displayName.trim();

      if (editingLayerId) {
        const editingLayer = bundle.layers.find((l) => l.id === editingLayerId);
        if (
          !editingLayer ||
          !getLayerEditPermission(editingLayer, cleanUid, currentMode).editable
        ) {
          setEditingLayerId(null);
          setDraftLayerObjects(null);
          setDraftHistoryPast([]);
          setDraftHistoryFuture([]);
          setMovingObjectId(null);
          setDraftObjectCoords(null);
          setPickMode('idle');
          setActiveDrawingTool('select');
        }
      }

      setBundle((prev) => ({
        ...prev,
        operatorIdentity: {
          ...prev.operatorIdentity,
          uid: cleanUid,
          displayName: cleanName,
          opTeamId: targetOpTeam.id,
        },
      }));
    },
    [
      bundle.identityLocked,
      bundle.layers,
      bundle.operationManifest,
      bundle.operatorIdentity.displayName,
      bundle.operatorIdentity.uid,
      bundle.workspaceMode,
      editingLayerId,
    ]
  );

  const handleUpdateOperationManifest = useCallback(
    (nextManifest: OperationManifest, nextRoster?: OperationRosterDocument) => {
      setBundle((prev) => {
        const currentMode = prev.workspaceMode ?? 'hq_create';
        const resolvedOpTeam = resolveOperatorOpTeam(
          nextManifest,
          prev.operatorIdentity.opTeamId,
          currentMode
        );
        const opTeamMap = new Map(nextManifest.opTeams.map((t) => [t.id, t]));
        const updatedLayers = prev.layers.map((layer) => {
          if (!layer.opTeamId) return layer;
          const opTeam = opTeamMap.get(layer.opTeamId);
          if (!opTeam) return layer;
          const folder = normalizeManifestFolderPath(
            opTeam.folder,
            'layers',
            opTeam.id
          );
          const nextImmutable = opTeam.uploadPolicy === 'immutable';
          return {
            ...layer,
            immutable: nextImmutable,
            locked:
              currentMode === 'field_join' && nextImmutable ? true : layer.locked,
            relativePath: `${folder}/${layer.fileName}`,
          };
        });
        return {
          ...prev,
          operationId: nextManifest.operationId,
          operationName: nextManifest.name,
          operationManifest: nextManifest,
          ...(nextRoster !== undefined ? { operationRoster: nextRoster } : {}),
          operatorIdentity: {
            ...prev.operatorIdentity,
            opTeamId: resolvedOpTeam.id,
          },
          layers: updatedLayers,
        };
      });
    },
    []
  );

  const handleFlushQueue = useCallback(async () => {
    if (!simulatedHubAdapter.isOnline()) return;
    const result = await simulatedHubAdapter.flushQueue(bundle.outbox);
    if (result.acceptedCount === 0) return;

    const syncedSet = new Set(result.syncedItemIds);
    setBundle((prev) => ({
      ...prev,
      outbox: prev.outbox.map((item) =>
        syncedSet.has(item.id)
          ? { ...item, status: 'delivered', attempts: item.attempts + 1 }
          : item
      ),
      objects: prev.objects.map((obj) =>
        obj.syncStatus !== 'synced_hub' ? { ...obj, syncStatus: 'synced_hub' } : obj
      ),
      reports: prev.reports.map((rep) =>
        rep.syncStatus !== 'synced_hub' ? { ...rep, syncStatus: 'synced_hub' } : rep
      ),
    }));
  }, [bundle.outbox]);

  const handleClearDelivered = useCallback(() => {
    setBundle((prev) => ({
      ...prev,
      outbox: prev.outbox.filter((item) => item.status === 'pending'),
    }));
  }, []);

  const handleChangeVisibilityConfig = useCallback(
    (patch: Partial<VisibilityConfig>) => {
      setBundle((prev) => ({
        ...prev,
        visibilityConfig: { ...prev.visibilityConfig, ...patch },
      }));
    },
    []
  );

  const handleComputeViewshed = useCallback(async () => {
    viewshedAbortRef.current?.abort();
    const controller = new AbortController();
    viewshedAbortRef.current = controller;

    setIsComputing(true);
    setComputeProgress(0);
    try {
      const result = await computeViewshed(
        sharedElevationProvider,
        bundle.visibilityConfig,
        (pct) => setComputeProgress(pct),
        controller.signal
      );
      setViewshedResult(result);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Viewshed calculation failed', err);
      }
    } finally {
      setIsComputing(false);
    }
  }, [bundle.visibilityConfig]);

  const handleClearAnalysis = useCallback(() => {
    viewshedAbortRef.current?.abort();
    setViewshedResult(null);
    setLosProfile(null);
  }, []);

  const runLosCheck = useCallback(
    async (toLat: number, toLon: number) => {
      const vc = bundle.visibilityConfig;
      const profile = await computeLineOfSightProfile(sharedElevationProvider, {
        fromLat: vc.observerLat,
        fromLon: vc.observerLon,
        toLat,
        toLon,
        humanHeightM: vc.observerHumanHeightM,
        postureOffsetM: vc.postureOffsetM,
        targetHeightM: vc.targetHeightM,
        earthCurvature: vc.earthCurvature,
      });
      setLosProfile(profile);
      updateUiLayoutPreferences({ losTrayOpen: true });
    },
    [bundle.visibilityConfig]
  );

  const handlePickObserver = useCallback(
    (lat: number, lon: number, elevM: number) => {
      setObserverGroundM(elevM);
      setBundle((prev) => ({
        ...prev,
        visibilityConfig: {
          ...prev.visibilityConfig,
          observerObjectId: null,
          observerLat: lat,
          observerLon: lon,
        },
      }));
      setPickMode('idle');
      updateUiLayoutPreferences({ activeTab: 'visibility', drawerOpen: true });
    },
    []
  );

  const handlePickTarget = useCallback(
    async (lat: number, lon: number) => {
      await runLosCheck(lat, lon);
      setPickMode('idle');
    },
    [runLosCheck]
  );

  const handleChangePickMode = useCallback((nextMode: MapPickMode) => {
    if (nextMode !== 'move_object') {
      setMovingObjectId(null);
    }
    setPickMode(nextMode);
  }, []);

  const handlePickNewObjectCoords = useCallback(
    (lat: number, lon: number, elevM: number) => {
      if (editingLayerId !== bundle.activeLayerId) {
        setPickMode('idle');
        updateUiLayoutPreferences({ activeTab: 'objects', drawerOpen: true });
        return;
      }
      setDraftObjectCoords({ lat, lon, groundElevationM: elevM });
      setPickMode('idle');
      updateUiLayoutPreferences({ activeTab: 'objects', drawerOpen: true });
    },
    [bundle.activeLayerId, editingLayerId]
  );

  const ensureEditableDraftLayer = useCallback((): {
    layerId: string;
    seedObjects: MapObject[];
  } | null => {
    const currentMode = bundle.workspaceMode ?? 'hq_create';
    if (editingLayerId) {
      const activeEditLayer = bundle.layers.find((l) => l.id === editingLayerId);
      if (
        activeEditLayer &&
        getLayerEditPermission(activeEditLayer, bundle.operatorIdentity.uid, currentMode)
          .editable
      ) {
        return {
          layerId: editingLayerId,
          seedObjects:
            draftLayerObjects ??
            bundle.objects.filter((o) => o.layerId === editingLayerId),
        };
      }
    }

    const activeLayer = bundle.layers.find((l) => l.id === bundle.activeLayerId);
    if (
      !activeLayer ||
      !getLayerEditPermission(activeLayer, bundle.operatorIdentity.uid, currentMode)
        .editable
    ) {
      updateUiLayoutPreferences({ layerManagerOpen: true });
      return null;
    }

    const seedObjects = bundle.objects
      .filter((o) => o.layerId === activeLayer.id)
      .map((o) => ({ ...o }));
    setEditingLayerId(activeLayer.id);
    setDraftLayerObjects(seedObjects);
    setDraftHistoryPast([]);
    setDraftHistoryFuture([]);
    return { layerId: activeLayer.id, seedObjects };
  }, [
    bundle.activeLayerId,
    bundle.layers,
    bundle.objects,
    bundle.operatorIdentity.uid,
    bundle.workspaceMode,
    draftLayerObjects,
    editingLayerId,
  ]);

  const applyDraftObjectsUpdate = useCallback(
    (
      seedObjects: MapObject[],
      updater: (current: MapObject[]) => MapObject[]
    ) => {
      setDraftLayerObjects((prev) => {
        const base = prev ?? seedObjects;
        const next = updater(base);
        if (next !== base) {
          setDraftHistoryPast((past) => [...past.slice(-29), base]);
          setDraftHistoryFuture([]);
        }
        return next;
      });
    },
    []
  );

  const handleUndoDraft = useCallback(() => {
    if (!editingLayerId || draftHistoryPast.length === 0) return;
    const previous = draftHistoryPast[draftHistoryPast.length - 1];
    setDraftHistoryPast((past) => past.slice(0, -1));
    setDraftHistoryFuture((future) => [draftLayerObjects ?? [], ...future.slice(0, 29)]);
    setDraftLayerObjects(previous);
  }, [draftHistoryPast, draftLayerObjects, editingLayerId]);

  const handleRedoDraft = useCallback(() => {
    if (!editingLayerId || draftHistoryFuture.length === 0) return;
    const [next, ...rest] = draftHistoryFuture;
    setDraftHistoryFuture(rest);
    setDraftHistoryPast((past) => [...past.slice(-29), draftLayerObjects ?? []]);
    setDraftLayerObjects(next);
  }, [draftHistoryFuture, draftLayerObjects, editingLayerId]);

  const handleCreateDrawingFeature = useCallback(
    (payload: NewDrawingFeaturePayload) => {
      const ctx = ensureEditableDraftLayer();
      if (!ctx) return;

      const id = makeId('obj');
      const now = new Date().toISOString();
      const resolvedName = resolveOperatorDisplayName(bundle.operatorIdentity);
      const newObj: MapObject = {
        id,
        layerId: ctx.layerId,
        name: payload.name,
        kind: payload.kind,
        lat: Number(payload.lat.toFixed(6)),
        lon: Number(payload.lon.toFixed(6)),
        groundElevationM: payload.groundElevationM,
        heightOffsetM: 0,
        notesMd: '',
        authorId: bundle.operatorIdentity.uid,
        authorName: resolvedName,
        status: 'active',
        createdAt: now,
        updatedAt: now,
        movedAt: [],
        deactivatedAt: [],
        lifecycleLog: [
          {
            action: 'created',
            at: now,
            byUid: bundle.operatorIdentity.uid,
            byName: resolvedName,
            coordinates: [Number(payload.lon.toFixed(6)), Number(payload.lat.toFixed(6))],
          },
        ],
        syncStatus: 'local_only',
        horizonFeatureType: payload.horizonFeatureType,
        geometryType: payload.geometryType,
        ...(payload.coordinates ? { coordinates: payload.coordinates } : {}),
        horizonStyle: payload.horizonStyle,
      };

      applyDraftObjectsUpdate(ctx.seedObjects, (curr) => [newObj, ...curr]);
      setSelectedObjectId(id);
    },
    [applyDraftObjectsUpdate, bundle.operatorIdentity, ensureEditableDraftLayer]
  );

  const handleDeleteFeature = useCallback(
    (objectId: string) => {
      const currentMode = bundle.workspaceMode ?? 'hq_create';
      if (editingLayerId && draftLayerObjects) {
        const activeLayer = bundle.layers.find((l) => l.id === editingLayerId);
        if (
          !activeLayer ||
          !getLayerEditPermission(activeLayer, bundle.operatorIdentity.uid, currentMode)
            .editable
        ) {
          return;
        }
        const targetObj = draftLayerObjects.find((o) => o.id === objectId);
        if (targetObj && targetObj.layerId === editingLayerId) {
          applyDraftObjectsUpdate(draftLayerObjects, (current) =>
            current.filter((o) => o.id !== objectId)
          );
          if (selectedObjectId === objectId) {
            setSelectedObjectId(null);
          }
          if (movingObjectId === objectId) {
            setMovingObjectId(null);
            setPickMode('idle');
          }
        }
        return;
      }

      if (editingLayerId) return;

      const targetObj = bundle.objects.find((o) => o.id === objectId);
      if (!targetObj) return;
      const targetLayer = bundle.layers.find((l) => l.id === targetObj.layerId);
      if (
        !targetLayer ||
        !getLayerEditPermission(targetLayer, bundle.operatorIdentity.uid, currentMode)
          .editable
      ) {
        return;
      }

      const seedObjects = bundle.objects
        .filter((o) => o.layerId === targetLayer.id)
        .map((o) => ({ ...o }));
      const nextObjects = seedObjects.filter((o) => o.id !== objectId);
      setEditingLayerId(targetLayer.id);
      setDraftLayerObjects(nextObjects);
      setDraftHistoryPast([seedObjects]);
      setDraftHistoryFuture([]);
      if (selectedObjectId === objectId) {
        setSelectedObjectId(null);
      }
      if (movingObjectId === objectId) {
        setMovingObjectId(null);
        setPickMode('idle');
      }
    },
    [
      editingLayerId,
      draftLayerObjects,
      bundle.layers,
      bundle.objects,
      bundle.operatorIdentity.uid,
      bundle.workspaceMode,
      applyDraftObjectsUpdate,
      selectedObjectId,
      movingObjectId,
    ]
  );

  const handleUpdateFeatureGeometry = useCallback(
    (
      objectId: string,
      nextCoords: number[][] | number[][][],
      nextStyle?: HorizonStyleMetadata
    ) => {
      const ctx = ensureEditableDraftLayer();
      if (!ctx) return;
      applyDraftObjectsUpdate(ctx.seedObjects, (current) =>
        current.map((obj) => {
          if (obj.id !== objectId) return obj;
          const updatedStyle = nextStyle
            ? { ...obj.horizonStyle, ...nextStyle }
            : obj.horizonStyle;
          let lat = obj.lat;
          let lon = obj.lon;
          if (
            obj.geometryType === 'Polygon' &&
            Array.isArray(nextCoords) &&
            nextCoords.length > 0
          ) {
            const ring = (nextCoords as number[][][])[0];
            if (ring && ring.length > 0) {
              let sumLon = 0,
                sumLat = 0;
              for (const pt of ring) {
                sumLon += pt[0];
                sumLat += pt[1];
              }
              lon = Number((sumLon / ring.length).toFixed(6));
              lat = Number((sumLat / ring.length).toFixed(6));
            }
          } else if (
            obj.geometryType === 'LineString' &&
            Array.isArray(nextCoords) &&
            nextCoords.length > 0
          ) {
            const pts = nextCoords as number[][];
            let sumLon = 0,
              sumLat = 0;
            for (const pt of pts) {
              sumLon += pt[0];
              sumLat += pt[1];
            }
            lon = Number((sumLon / pts.length).toFixed(6));
            lat = Number((sumLat / pts.length).toFixed(6));
          }
          return {
            ...obj,
            lat,
            lon,
            coordinates: nextCoords,
            horizonStyle: updatedStyle,
          };
        })
      );
    },
    [ensureEditableDraftLayer, applyDraftObjectsUpdate]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const activeEl = document.activeElement;
        const tagName = activeEl?.tagName?.toLowerCase();
        if (
          tagName === 'input' ||
          tagName === 'textarea' ||
          tagName === 'select' ||
          activeEl?.hasAttribute('contenteditable')
        ) {
          return;
        }
        if (selectedObjectId) {
          e.preventDefault();
          handleDeleteFeature(selectedObjectId);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedObjectId, handleDeleteFeature]);

  const handleConfirmTextAnnotation = useCallback(
    (anchor: TextAnchorTarget, payload: TextAnnotationPayload) => {
      handleCreateDrawingFeature({
        name: payload.text,
        kind: 'landmark',
        lat: anchor.lat,
        lon: anchor.lon,
        groundElevationM: anchor.elevM,
        horizonFeatureType: 'text_annotation',
        geometryType: 'Point',
        horizonStyle: {
          textContent: payload.text,
          textSize: payload.textSize,
          textHalo: payload.textHalo,
          color: payload.color,
          scaleMode: payload.scaleMode,
        },
      });
      setTextAnchorTarget(null);
      setActiveDrawingTool('select');
    },
    [handleCreateDrawingFeature]
  );

  const handlePlaceSymbolFromPicker = useCallback(
    (target: SymbolPickerTarget, payload: SymbolPlacementPayload) => {
      const ctx = ensureEditableDraftLayer();
      if (!ctx) {
        setSymbolPickerTarget(null);
        return;
      }
      const sym = findSymbolById(payload.symbolId, customSymbolPacks);
      const id = makeId('obj');
      const now = new Date().toISOString();
      const resolvedName = resolveOperatorDisplayName(bundle.operatorIdentity);
      const displayName =
        payload.label || (locale === 'en' ? sym.labelEn : sym.labelPl);

      const newObj: MapObject = {
        id,
        layerId: ctx.layerId,
        name: displayName,
        kind: sym.defaultMapKind,
        lat: Number(target.lat.toFixed(6)),
        lon: Number(target.lon.toFixed(6)),
        groundElevationM: target.elevM,
        heightOffsetM: 0,
        notesMd: payload.notesMd ?? '',
        authorId: bundle.operatorIdentity.uid,
        authorName: resolvedName,
        status: 'active',
        createdAt: now,
        updatedAt: now,
        movedAt: [],
        deactivatedAt: [],
        lifecycleLog: [
          {
            action: 'created',
            at: now,
            byUid: bundle.operatorIdentity.uid,
            byName: resolvedName,
            coordinates: [Number(target.lon.toFixed(6)), Number(target.lat.toFixed(6))],
          },
        ],
        syncStatus: 'local_only',
        horizonFeatureType: 'point_symbol',
        geometryType: 'Point',
        horizonStyle: {
          symbolId: payload.symbolId,
          packId: payload.packId,
          color: payload.color,
          scaleMode: payload.scaleMode,
          sizePx: 28,
        },
      };

      applyDraftObjectsUpdate(ctx.seedObjects, (curr) => [newObj, ...curr]);
      setDraftDrawingStyle((prev) => ({
        ...prev,
        activeSymbolId: payload.symbolId,
        color: payload.color,
        symbolScaleMode: payload.scaleMode,
      }));
      setSelectedObjectId(id);
      setSymbolPickerTarget(null);
    },
    [
      applyDraftObjectsUpdate,
      bundle.operatorIdentity,
      customSymbolPacks,
      ensureEditableDraftLayer,
      locale,
    ]
  );

  const handleTranslateDrawingObject = useCallback(
    (objectId: string, dLat: number, dLon: number) => {
      if (!editingLayerId || !draftLayerObjects) return;
      applyDraftObjectsUpdate(draftLayerObjects, (curr) =>
        curr.map((o) =>
          o.id === objectId && o.layerId === editingLayerId
            ? { ...o, ...translateObjectCoordinates(o, dLat, dLon) }
            : o
        )
      );
    },
    [applyDraftObjectsUpdate, draftLayerObjects, editingLayerId]
  );

  const handleUpdateDrawingFeature = useCallback(
    (
      objectId: string,
      patch: Partial<Pick<MapObject, 'name' | 'notesMd' | 'kind' | 'horizonStyle' | 'attachments'>>
    ) => {
      if (!editingLayerId || !draftLayerObjects) return;
      applyDraftObjectsUpdate(draftLayerObjects, (curr) =>
        curr.map((o) =>
          o.id === objectId && o.layerId === editingLayerId
            ? {
                ...o,
                ...patch,
                ...(patch.name !== undefined &&
                o.horizonFeatureType === 'text_annotation'
                  ? {
                      horizonStyle: {
                        ...(patch.horizonStyle ?? o.horizonStyle),
                        textContent: patch.name,
                      },
                    }
                  : {}),
              }
            : o
        )
      );
    },
    [applyDraftObjectsUpdate, draftLayerObjects, editingLayerId]
  );

  const handleImportSymbolPack = useCallback((pack: SymbolPack) => {
    setCustomSymbolPacks((prev) => {
      const next = [...prev.filter((p) => p.id !== pack.id), pack];
      saveCustomSymbolPacks(next);
      return next;
    });
    if (pack.symbols[0]) {
      setDraftDrawingStyle((prev) => ({ ...prev, activeSymbolId: pack.symbols[0].id }));
    }
  }, []);

  const handleRemoveSymbolPack = useCallback((packId: string) => {
    setCustomSymbolPacks((prev) => {
      const next = prev.filter((p) => p.id !== packId);
      saveCustomSymbolPacks(next);
      return next;
    });
  }, []);

  const handleToggleFeatureVisibility = useCallback((objectId: string) => {
    setHiddenFeatureIds((prev) => {
      const next = new Set(prev);
      if (next.has(objectId)) {
        next.delete(objectId);
      } else {
        next.add(objectId);
      }
      return next;
    });
  }, []);

  const handleOpenContextMenu = useCallback(
    (target: MapContextMenuTarget) => {
      const sections: MapContextMenuSection[] = [];

      // Category 1 (Always at top): Drawing, Symbols & Annotations
      sections.push({
        id: 'drawing-actions',
        title: t('contextMenu.drawingSectionTitle'),
        actions: [
          {
            id: 'ctx-add-symbol',
            label: t('contextMenu.addSymbolHere'),
            icon: 'symbol',
            tone: 'accent',
            onSelect: () => {
              if (!ensureEditableDraftLayer()) return;
              setSymbolPickerTarget({
                lat: target.lat,
                lon: target.lon,
                elevM: target.elevM,
                screenX: target.screenX,
                screenY: target.screenY,
                containerWidth: target.containerWidth,
                containerHeight: target.containerHeight,
              });
            },
          },
          {
            id: 'ctx-add-text',
            label: t('contextMenu.addTextHere'),
            icon: 'text',
            onSelect: () => {
              if (!ensureEditableDraftLayer()) return;
              setDrawingBarOpen(true);
              setActiveDrawingTool('text');
            },
          },
          {
            id: 'ctx-draw-sketch',
            label: t('contextMenu.drawSketchHere'),
            icon: 'draw_sketch',
            onSelect: () => {
              if (!ensureEditableDraftLayer()) return;
              setDrawingBarOpen(true);
              setActiveDrawingTool('freehand');
            },
          },
          {
            id: 'ctx-draw-media-frame',
            label: t('contextMenu.drawMediaFrameHere'),
            icon: 'draw_frame',
            onSelect: () => {
              if (!ensureEditableDraftLayer()) return;
              setDrawingBarOpen(true);
              setActiveDrawingTool('media_frame');
            },
          },
        ],
      });

      // Category 2: Hit Element / Object Actions
      if (target.hitObject) {
        const obj = target.hitObject;
        const isDrawingEl =
          Boolean(obj.horizonFeatureType) && obj.horizonFeatureType !== 'map_object';
        const objectActions: MapContextMenuSection['actions'] = [];

        if (!isDrawingEl || obj.horizonFeatureType === 'point_symbol') {
          objectActions.push(
            {
              id: 'obj-observer',
              label: t('contextMenu.useObjectAsObserver'),
              icon: 'observer',
              tone: 'accent',
              onSelect: () => {
                setBundle((prev) => ({
                  ...prev,
                  visibilityConfig: {
                    ...prev.visibilityConfig,
                    observerObjectId: obj.id,
                    observerLat: obj.lat,
                    observerLon: obj.lon,
                    postureOffsetM: obj.heightOffsetM,
                  },
                }));
                setSelectedObjectId(obj.id);
                updateUiLayoutPreferences({ activeTab: 'visibility', drawerOpen: true });
              },
            },
            {
              id: 'obj-los',
              label: t('contextMenu.checkLosToObject'),
              icon: 'los',
              onSelect: () => {
                void runLosCheck(obj.lat, obj.lon);
              },
            }
          );
        }

        objectActions.push({
          id: 'obj-edit',
          label: isDrawingEl
            ? t('contextMenu.editDrawingInPanel')
            : t('contextMenu.editObjectInPanel'),
          icon: 'edit',
          onSelect: () => {
            setSelectedObjectId(obj.id);
            updateUiLayoutPreferences({
              activeTab: isDrawingEl ? 'drawing' : 'objects',
              drawerOpen: true,
            });
          },
        });

        if (editingLayerId === obj.layerId) {
          if (!isDrawingEl || obj.geometryType === 'Point') {
            objectActions.push({
              id: 'obj-move',
              label: t('contextMenu.moveObjectOnMap'),
              icon: 'move',
              onSelect: () => {
                setMovingObjectId(obj.id);
                setPickMode('move_object');
              },
            });
          }
          objectActions.push({
            id: 'obj-delete',
            label: t('contextMenu.deleteFeature'),
            icon: 'delete',
            tone: 'danger',
            onSelect: () => {
              if (!draftLayerObjects) return;
              applyDraftObjectsUpdate(draftLayerObjects, (curr) =>
                curr.filter((o) => o.id !== obj.id)
              );
              if (selectedObjectId === obj.id) {
                setSelectedObjectId(null);
              }
            },
          });
        }

        sections.push({
          id: `object-${obj.id}`,
          title: t('contextMenu.objectSectionTitle').replace('{name}', obj.name),
          actions: objectActions,
        });
      }

      // Category 3: Pluggable Overlay Context Actions (e.g., Weather Area)
      if (overlayContextProviderRef.current) {
        sections.push(...overlayContextProviderRef.current(target));
      }

      // Category 4: General Map Point Actions
      sections.push({
        id: 'map-point-actions',
        title: t('contextMenu.mapSectionTitle'),
        actions: [
          {
            id: 'map-add-object',
            label: t('contextMenu.addObjectHere'),
            icon: 'add_object',
            onSelect: () => {
              ensureEditableDraftLayer();
              setDraftObjectCoords({
                lat: target.lat,
                lon: target.lon,
                groundElevationM: target.elevM,
              });
              updateUiLayoutPreferences({ activeTab: 'objects', drawerOpen: true });
            },
          },
          {
            id: 'map-set-observer',
            label: t('contextMenu.setObserverHere'),
            icon: 'observer',
            onSelect: () => {
              handlePickObserver(target.lat, target.lon, target.elevM);
            },
          },
          {
            id: 'map-check-los',
            label: t('contextMenu.checkLosHere'),
            icon: 'los',
            onSelect: () => {
              void runLosCheck(target.lat, target.lon);
            },
          },
          {
            id: 'map-copy-coords',
            label: t('contextMenu.copyCoords'),
            icon: 'copy',
            onSelect: () => {
              if (typeof navigator !== 'undefined' && navigator.clipboard) {
                void navigator.clipboard.writeText(
                  `${target.lat.toFixed(6)}, ${target.lon.toFixed(6)}`
                );
              }
            },
          },
        ],
      });

      setContextMenuState({ target, sections });
    },
    [
      applyDraftObjectsUpdate,
      draftLayerObjects,
      editingLayerId,
      ensureEditableDraftLayer,
      handlePickObserver,
      runLosCheck,
      selectedObjectId,
      t,
    ]
  );

  // Layer Edit Session Lifecycle (Start Edit -> Draft RAM -> Commit / Discard)
  const handleStartEditLayer = useCallback(
    (layerId: string) => {
      if (editingLayerId !== null && editingLayerId !== layerId) return;
      const targetLayer = bundle.layers.find((l) => l.id === layerId);
      const currentMode = bundle.workspaceMode ?? 'hq_create';
      if (
        !targetLayer ||
        !getLayerEditPermission(targetLayer, bundle.operatorIdentity.uid, currentMode)
          .editable
      ) {
        return;
      }
      const layerObjs = bundle.objects.filter((o) => o.layerId === layerId);
      setEditingLayerId(layerId);
      setDraftLayerObjects(layerObjs.map((o) => ({ ...o })));
      setDraftHistoryPast([]);
      setDraftHistoryFuture([]);
      setMovingObjectId(null);
      setDraftObjectCoords(null);
      setBundle((prev) => ({ ...prev, activeLayerId: layerId }));
    },
    [
      bundle.layers,
      bundle.objects,
      bundle.operatorIdentity.uid,
      bundle.workspaceMode,
      editingLayerId,
    ]
  );

  const handleDiscardEditLayer = useCallback(() => {
    setEditingLayerId(null);
    setDraftLayerObjects(null);
    setDraftHistoryPast([]);
    setDraftHistoryFuture([]);
    setMovingObjectId(null);
    setDraftObjectCoords(null);
    setActiveDrawingTool('select');
    setTextAnchorTarget(null);
    setSymbolPickerTarget(null);
    setPickMode((prev) =>
      prev === 'pick_object' || prev === 'move_object' ? 'idle' : prev
    );
  }, []);

  const handleCommitEditLayer = useCallback(() => {
    if (!editingLayerId || !draftLayerObjects) return;
    const targetLayerId = editingLayerId;
    const draftSnapshot = draftLayerObjects;
    const commitAt = new Date().toISOString();

      let autoPushJob: {
        operationId: string;
        layerId: string;
        layerRelativePath: string;
        content: string;
        contentHash: string;
      } | null = null;

      setBundle((prev) => {
        const targetLayer = prev.layers.find((l) => l.id === targetLayerId);
        if (!targetLayer) return prev;

        const identity = prev.operatorIdentity;
        const authorDisplayName = resolveOperatorDisplayName(identity);
        const committedLayerObjs = prev.objects.filter(
          (o) => o.layerId === targetLayerId
        );
        const committedMap = new Map(committedLayerObjs.map((o) => [o.id, o]));
        const draftIds = new Set(draftSnapshot.map((o) => o.id));

        let anyChanges = false;
        const newQueueItems: SyncQueueItem[] = [];

        const committedResultLayerObjs: MapObject[] = draftSnapshot.map((draftObj) => {
          const prevObj = committedMap.get(draftObj.id);
          if (!prevObj) {
            anyChanges = true;
            const createdEvent: ObjectLifecycleEvent = {
              action: 'created',
              at: commitAt,
              byUid: identity.uid,
              byName: authorDisplayName,
              coordinates: [draftObj.lon, draftObj.lat],
            };
            const compact = compactRadioAdapter.encodeObject({
              ...draftObj,
              createdAt: commitAt,
              updatedAt: commitAt,
            });
            const { queueItem, syncStatus } = enqueueOrSync(
              'object_upsert',
              draftObj.id,
              prev.activeChannel,
              `${draftObj.name} (${draftObj.lat.toFixed(4)}, ${draftObj.lon.toFixed(4)})`,
              compact.json,
              commitAt
            );
            newQueueItems.push(queueItem);
            return {
              ...draftObj,
              authorId: identity.uid,
              authorName: authorDisplayName,
              createdAt: commitAt,
              updatedAt: commitAt,
              movedAt: [],
              deactivatedAt: draftObj.status === 'inactive' ? [commitAt] : [],
              lifecycleLog: [createdEvent],
              syncStatus,
            };
          }

          const coordsChanged =
            Math.abs(prevObj.lat - draftObj.lat) > 1e-6 ||
            Math.abs(prevObj.lon - draftObj.lon) > 1e-6 ||
            JSON.stringify(prevObj.coordinates ?? null) !==
              JSON.stringify(draftObj.coordinates ?? null);
          const statusChanged = prevObj.status !== draftObj.status;
          const metaChanged =
            prevObj.name !== draftObj.name ||
            prevObj.kind !== draftObj.kind ||
            prevObj.heightOffsetM !== draftObj.heightOffsetM ||
            prevObj.notesMd !== draftObj.notesMd ||
            prevObj.horizonFeatureType !== draftObj.horizonFeatureType ||
            JSON.stringify(prevObj.horizonStyle ?? null) !==
              JSON.stringify(draftObj.horizonStyle ?? null) ||
            JSON.stringify(prevObj.attachments ?? []) !==
              JSON.stringify(draftObj.attachments ?? []);

          if (!coordsChanged && !statusChanged && !metaChanged) {
            return prevObj;
          }

          anyChanges = true;
          const appendedEvents: ObjectLifecycleEvent[] = [];
          if (coordsChanged) {
            appendedEvents.push({
              action: 'moved',
              at: commitAt,
              byUid: identity.uid,
              byName: authorDisplayName,
              coordinates: [draftObj.lon, draftObj.lat],
            });
          }
          if (statusChanged) {
            appendedEvents.push({
              action: draftObj.status === 'inactive' ? 'deactivated' : 'reactivated',
              at: commitAt,
              byUid: identity.uid,
              byName: authorDisplayName,
            });
          }
          if (metaChanged && !coordsChanged && !statusChanged) {
            appendedEvents.push({
              action: 'edited',
              at: commitAt,
              byUid: identity.uid,
              byName: authorDisplayName,
            });
          }

          const nextMovedAt = coordsChanged
            ? [...prevObj.movedAt, commitAt]
            : prevObj.movedAt;
          const nextDeactivatedAt =
            statusChanged && draftObj.status === 'inactive'
              ? [...prevObj.deactivatedAt, commitAt]
              : prevObj.deactivatedAt;

          const nextObjBase: MapObject = {
            ...draftObj,
            updatedAt: commitAt,
            movedAt: nextMovedAt,
            deactivatedAt: nextDeactivatedAt,
            lifecycleLog: [...prevObj.lifecycleLog, ...appendedEvents],
          };

          const compact = compactRadioAdapter.encodeObject(nextObjBase);
          const { queueItem, syncStatus } = enqueueOrSync(
            'object_upsert',
            nextObjBase.id,
            prev.activeChannel,
            `${nextObjBase.name} (${nextObjBase.lat.toFixed(4)}, ${nextObjBase.lon.toFixed(4)})`,
            compact.json,
            commitAt
          );
          newQueueItems.push(queueItem);

          return {
            ...nextObjBase,
            syncStatus,
          };
        });

        // Handle permanently deleted objects from draft
        for (const oldObj of committedLayerObjs) {
          if (!draftIds.has(oldObj.id)) {
            anyChanges = true;
            const { queueItem } = enqueueOrSync(
              'object_delete',
              oldObj.id,
              prev.activeChannel,
              oldObj.name,
              JSON.stringify({ t: 'del', id: oldObj.id }),
              commitAt
            );
            newQueueItems.push(queueItem);
          }
        }

        const otherObjects = prev.objects.filter((o) => o.layerId !== targetLayerId);
        const nextObjects = [...committedResultLayerObjs, ...otherObjects];

        const nextAuthor =
          targetLayer.author.uid === identity.uid
            ? toLayerAuthorSignature(identity)
            : targetLayer.author;

        let committedUpdatedLayer: VectorLayer | null = null;
        const updatedLayers = prev.layers.map((layer) => {
          if (layer.id !== targetLayerId) return layer;
          const nextLayerMeta = {
            ...layer,
            author: nextAuthor,
          };
          const nextHash = computeLayerContentHash(nextLayerMeta, nextObjects);
          committedUpdatedLayer = {
            ...nextLayerMeta,
            locked: true,
            revision: anyChanges ? layer.revision + 1 : layer.revision,
            contentHash: nextHash,
            updatedAt: anyChanges ? commitAt : layer.updatedAt,
          };
          return committedUpdatedLayer;
        });

        const activeCfg = prev.syncConfig ?? syncConfig;
        if (
          anyChanges &&
          committedUpdatedLayer &&
          activeCfg.autoSyncOnCommit &&
          prev.networkMode === 'online_hub' &&
          activeCfg.backend === 'google_drive' &&
          activeCfg.googleDriveConnected
        ) {
          const relPath = resolveLayerRelativePath(
            committedUpdatedLayer,
            prev.operationManifest
          );
          autoPushJob = {
            operationId: prev.operationId,
            layerId: targetLayerId,
            layerRelativePath: relPath,
            content: serializeLayerGeoJson(committedUpdatedLayer, nextObjects),
            contentHash: (committedUpdatedLayer as VectorLayer).contentHash,
          };
        }

        return {
          ...prev,
          identityLocked: true,
          layers: updatedLayers,
          objects: nextObjects,
          outbox:
            newQueueItems.length > 0
              ? [...newQueueItems, ...prev.outbox]
              : prev.outbox,
        };
      });

      setEditingLayerId(null);
      setDraftLayerObjects(null);
      setDraftHistoryPast([]);
      setDraftHistoryFuture([]);
      setMovingObjectId(null);
      setDraftObjectCoords(null);
      setActiveDrawingTool('select');
      setTextAnchorTarget(null);
      setSymbolPickerTarget(null);
      setPickMode((prev) =>
        prev === 'pick_object' || prev === 'move_object' ? 'idle' : prev
      );

      // Immediate single-layer auto-sync if enabled
      if (autoPushJob) {
        const job = autoPushJob as {
          operationId: string;
          layerId: string;
          layerRelativePath: string;
          content: string;
          contentHash: string;
        };
        const activeCfg = bundle.syncConfig ?? syncConfig;
        pushSingleLayerToGoogleDrive({
          operationId: job.operationId,
          layerRelativePath: job.layerRelativePath,
          content: job.content,
          targetFolderId: activeCfg.googleDriveFolderId,
          operationFolderId: activeCfg.googleDriveOperationFolderId,
        }).then((res) => {
          if (res.ok) {
            setBundle((prev) => ({
              ...prev,
              layers: prev.layers.map((l) =>
                l.id === job.layerId ? { ...l, lastSyncedHash: job.contentHash } : l
              ),
              syncConfig: {
                ...(prev.syncConfig ?? syncConfig),
                status: 'synced',
                lastSyncedAt: new Date().toISOString(),
              },
            }));
          }
        });
      }
    }, [bundle.syncConfig, draftLayerObjects, editingLayerId, enqueueOrSync, syncConfig]);

  const handleSaveObject = useCallback(
    (
      data: Pick<
        MapObject,
        'name' | 'kind' | 'lat' | 'lon' | 'groundElevationM' | 'heightOffsetM' | 'notesMd'
      >,
      existingId?: string
    ) => {
      if (!editingLayerId || !draftLayerObjects) return;
      const id = existingId ?? makeId('obj');
      const now = new Date().toISOString();

      applyDraftObjectsUpdate(draftLayerObjects, (list) => {
        const existing = existingId ? list.find((o) => o.id === existingId) : undefined;
        if (existing) {
          return list.map((o) =>
            o.id === existingId
              ? {
                  ...o,
                  ...data,
                  updatedAt: now,
                }
              : o
          );
        }

        const resolvedName = resolveOperatorDisplayName(bundle.operatorIdentity);
        const newDraftObj: MapObject = {
          ...data,
          id,
          layerId: editingLayerId,
          authorId: bundle.operatorIdentity.uid,
          authorName: resolvedName,
          status: 'active',
          createdAt: now,
          updatedAt: now,
          movedAt: [],
          deactivatedAt: [],
          lifecycleLog: [
            {
              action: 'created',
              at: now,
              byUid: bundle.operatorIdentity.uid,
              byName: resolvedName,
              coordinates: [data.lon, data.lat],
            },
          ],
          syncStatus: 'local_only',
        };
        return [newDraftObj, ...list];
      });

      setSelectedObjectId(id);
    },
    [applyDraftObjectsUpdate, bundle.operatorIdentity, draftLayerObjects, editingLayerId]
  );

  const handleMoveObjectCoords = useCallback(
    (objectId: string, lat: number, lon: number, elevM: number) => {
      if (!editingLayerId || !draftLayerObjects) return;
      applyDraftObjectsUpdate(draftLayerObjects, (prev) =>
        prev.map((o) =>
          o.id === objectId && o.layerId === editingLayerId
            ? {
                ...o,
                lat: Number(lat.toFixed(6)),
                lon: Number(lon.toFixed(6)),
                groundElevationM: elevM,
              }
            : o
        )
      );
      setSelectedObjectId(objectId);
      setMovingObjectId(null);
      setPickMode((prev) => (prev === 'move_object' ? 'idle' : prev));
    },
    [applyDraftObjectsUpdate, draftLayerObjects, editingLayerId]
  );

  const handleStartMoveObjectOnMap = useCallback(
    (obj: MapObject) => {
      if (obj.layerId !== editingLayerId) return;
      if (movingObjectId === obj.id && pickMode === 'move_object') {
        setMovingObjectId(null);
        setPickMode('idle');
      } else {
        setSelectedObjectId(obj.id);
        setMovingObjectId(obj.id);
        setPickMode('move_object');
      }
    },
    [editingLayerId, movingObjectId, pickMode]
  );

  const handleToggleObjectStatus = useCallback(
    (id: string) => {
      if (!editingLayerId || !draftLayerObjects) return;
      applyDraftObjectsUpdate(draftLayerObjects, (prev) =>
        prev.map((o) =>
          o.id === id && o.layerId === editingLayerId
            ? {
                ...o,
                status: o.status === 'active' ? 'inactive' : 'active',
              }
            : o
        )
      );
    },
    [applyDraftObjectsUpdate, draftLayerObjects, editingLayerId]
  );

  const handleDeleteObject = useCallback(
    (id: string) => {
      if (!editingLayerId || !draftLayerObjects) return;
      applyDraftObjectsUpdate(draftLayerObjects, (prev) =>
        prev.filter((o) => o.id !== id)
      );
      if (selectedObjectId === id) {
        setSelectedObjectId(null);
      }
      if (movingObjectId === id) {
        setMovingObjectId(null);
        setPickMode('idle');
      }
    },
    [applyDraftObjectsUpdate, draftLayerObjects, editingLayerId, movingObjectId, selectedObjectId]
  );

  const handleSelectActiveLayer = useCallback((layerId: string) => {
    setBundle((prev) => {
      if (!prev.layers.some((l) => l.id === layerId)) return prev;
      return { ...prev, activeLayerId: layerId };
    });
  }, []);

  const handleToggleLayerVisibility = useCallback((layerId: string) => {
    setBundle((prev) => ({
      ...prev,
      layers: prev.layers.map((l) =>
        l.id === layerId ? { ...l, visible: !l.visible } : l
      ),
    }));
  }, []);

  const handleCreateLayer = useCallback(
    (name: string, layerCat?: string) => {
      const trimmed = name.trim();
      const layerCatSource = (layerCat ?? trimmed).trim();
      if (!trimmed && !layerCatSource) return;
      const now = new Date().toISOString();
      const id = makeId('layer');

      setBundle((prev) => {
        const currentMode = prev.workspaceMode ?? 'hq_create';
        const existingPaths = new Set(
          prev.layers.map((l) =>
            resolveLayerRelativePath(l, prev.operationManifest)
          )
        );
        const location = buildDynamicLayerLocation({
          manifest: prev.operationManifest,
          identity: prev.operatorIdentity,
          layerCatInput: layerCatSource || trimmed,
          existingRelativePaths: existingPaths,
          workspaceMode: currentMode,
        });
        const isHqTeamLayer =
          location.opTeam.uploadPolicy === 'immutable' ||
          location.opTeam.id === HQ_DEFAULT_OP_TEAM_ID;
        const author = toLayerAuthorSignature(prev.operatorIdentity);
        const layerMeta = {
          id,
          name: trimmed || `${location.opTeam.name} · ${location.layerCat}`,
          fileName: location.fileName,
          relativePath: location.relativePath,
          opTeamId: location.opTeam.id,
          layerCat: location.layerCat,
          immutable: isHqTeamLayer,
          author,
        };
        const nextLayer: VectorLayer = {
          ...layerMeta,
          visible: true,
          locked: editingLayerId !== null,
          revision: 1,
          contentHash: computeLayerContentHash(layerMeta, []),
          lastSyncedHash: null,
          updatedAt: now,
        };
        return {
          ...prev,
          identityLocked: true,
          activeLayerId: id,
          layers: [...prev.layers, nextLayer],
        };
      });

      if (editingLayerId === null) {
        setEditingLayerId(id);
        setDraftLayerObjects([]);
        setDraftHistoryPast([]);
        setDraftHistoryFuture([]);
      }
    },
    [editingLayerId]
  );

  const handleQuickCreateOwnLayer = useCallback(() => {
    const opTeam = resolveOperatorOpTeam(
      bundle.operationManifest,
      bundle.operatorIdentity.opTeamId,
      bundle.workspaceMode ?? 'hq_create'
    );
    const defaultLayerCat =
      opTeam.allowedLayerCats[0] ??
      bundle.operationManifest.layerCats[0] ??
      'obserwacja';
    handleCreateLayer(`${opTeam.name} · ${defaultLayerCat}`, defaultLayerCat);
  }, [
    bundle.operationManifest,
    bundle.operatorIdentity.opTeamId,
    bundle.workspaceMode,
    handleCreateLayer,
  ]);

  const handleImportLayerGeoJson = useCallback(
    (raw: string, fileName: string): { ok: boolean } => {
      try {
        const parsed = parseGeoJsonToLayerImport(
          raw,
          fileName,
          bundle.operatorIdentity
        );
        const now = new Date().toISOString();
        const newLayerId = makeId('layer');

        setBundle((prev) => {
          const existingIds = new Set(prev.objects.map((o) => o.id));
          const existingPaths = new Set(
            prev.layers.map((l) =>
              resolveLayerRelativePath(l, prev.operationManifest)
            )
          );

          let resolvedFileName = parsed.fileName;
          let resolvedRelPath =
            parsed.relativePath ??
            resolveLayerRelativePath(
              {
                fileName: resolvedFileName,
                opTeamId: parsed.opTeamId,
                immutable: parsed.immutable,
              },
              prev.operationManifest
            );

          if (existingPaths.has(resolvedRelPath)) {
            const slashIdx = resolvedRelPath.lastIndexOf('/');
            const folder = slashIdx > 0 ? resolvedRelPath.slice(0, slashIdx) : 'layers';
            const base = resolvedFileName.replace(/\.geojson$/i, '');
            resolvedFileName = `${base}-${prev.layers.length + 1}.geojson`;
            resolvedRelPath = `${folder}/${resolvedFileName}`;
          }

          const importedObjects: MapObject[] = parsed.objects.map((o) => {
            const uniqueId = existingIds.has(o.id) ? makeId('obj') : o.id;
            existingIds.add(uniqueId);
            return {
              ...o,
              id: uniqueId,
              layerId: newLayerId,
              syncStatus: 'local_only',
            };
          });

          const layerMeta = {
            id: newLayerId,
            name: parsed.layerName,
            fileName: resolvedFileName,
            relativePath: resolvedRelPath,
            ...(parsed.opTeamId ? { opTeamId: parsed.opTeamId } : {}),
            ...(parsed.layerCat ? { layerCat: parsed.layerCat } : {}),
            immutable: parsed.immutable,
            author: parsed.author,
          };

          const newLayer: VectorLayer = {
            ...layerMeta,
            visible: true,
            locked: true,
            revision: parsed.revision,
            contentHash:
              parsed.contentHash ??
              computeLayerContentHash(layerMeta, importedObjects),
            lastSyncedHash: null,
            updatedAt: now,
          };

          return {
            ...prev,
            activeLayerId: newLayerId,
            layers: [...prev.layers, newLayer],
            objects: [...importedObjects, ...prev.objects],
          };
        });

        return { ok: true };
      } catch {
        return { ok: false };
      }
    },
    [bundle.operatorIdentity]
  );

  const handleExportLayerGeoJson = useCallback(
    (layerId: string) => {
      const layer = bundle.layers.find((l) => l.id === layerId);
      if (!layer) return;
      const geojsonText = serializeLayerGeoJson(layer, bundle.objects);
      triggerTextDownload(layer.fileName, geojsonText, 'application/geo+json');
    },
    [bundle.layers, bundle.objects]
  );

  const handleDeleteLayer = useCallback(
    (layerId: string): { ok: boolean } => {
      const targetLayer = bundle.layers.find((l) => l.id === layerId);
      const currentMode = bundle.workspaceMode ?? 'hq_create';
      if (
        !targetLayer ||
        !getLayerEditPermission(targetLayer, bundle.operatorIdentity.uid, currentMode)
          .editable
      ) {
        return { ok: false };
      }
      if (bundle.layers.length <= 1) {
        return { ok: false };
      }
      if (editingLayerId === layerId) {
        setEditingLayerId(null);
        setDraftLayerObjects(null);
        setDraftHistoryPast([]);
        setDraftHistoryFuture([]);
        setMovingObjectId(null);
      }
      setBundle((prev) => {
        if (prev.layers.length <= 1) return prev;
        const remainingLayers = prev.layers.filter((l) => l.id !== layerId);
        const nextActiveId =
          prev.activeLayerId === layerId
            ? remainingLayers[0].id
            : prev.activeLayerId;
        return {
          ...prev,
          activeLayerId: nextActiveId,
          layers: remainingLayers,
          objects: prev.objects.filter((o) => o.layerId !== layerId),
        };
      });
      return { ok: true };
    },
    [
      bundle.layers,
      bundle.operatorIdentity.uid,
      bundle.workspaceMode,
      editingLayerId,
    ]
  );

  const handleConnectDiskFolder = useCallback(async () => {
    const res = await pickWorkspaceDirectory();
    if (!res.supported || res.cancelled || !res.handle) return;
    diskHandleRef.current = res.handle;
    setConnectedFolderName(res.directoryName);
    setLastDiskSyncAt(null);
  }, []);

  const handleSaveWorkspaceToDisk = useCallback(async (): Promise<{
    ok: boolean;
    count?: number;
  }> => {
    const handle = diskHandleRef.current;
    if (!handle) return { ok: false };
    try {
      const entries = flattenWorkspaceFiles(virtualWorkspaceRoot).map(
        ({ relativePath, content }) => ({ relativePath, content })
      );
      const emptyDirs = collectWorkspaceDirectoryPaths(virtualWorkspaceRoot);
      const result = await writeWorkspaceFilesToDirectory(handle, entries, emptyDirs);
      setLastDiskSyncAt(result.syncedAt);
      setBundle((prev) => ({
        ...prev,
        layers: prev.layers.map((layer) => ({
          ...layer,
          lastSyncedHash: layer.contentHash,
        })),
      }));
      return { ok: true, count: result.writtenCount };
    } catch {
      return { ok: false };
    }
  }, [virtualWorkspaceRoot]);

  const handleSyncWorkspaceToBackend = useCallback(async (): Promise<{
    ok: boolean;
    count: number;
    pulledCount?: number;
    error?: string;
  }> => {
    if (syncInFlightRef.current) {
      return { ok: true, count: 0 };
    }
    syncInFlightRef.current = true;
    try {
      const activeSyncConfig = bundle.syncConfig ?? syncConfig;
      const workspaceMode = bundle.workspaceMode ?? 'hq_create';
      let pulledCount = 0;
      let latestBundle = bundle;

      // 1. Bidirectional Pull step: fetch updates from Google Drive operation folder safely
      if (activeSyncConfig.googleDriveConnected) {
        const pullRes = await pullOperationFromGoogleDrive({
          operationId: bundle.operationId,
          targetFolderId: activeSyncConfig.googleDriveFolderId,
          operationFolderId: activeSyncConfig.googleDriveOperationFolderId,
        });
        if (
          pullRes.ok &&
          (pullRes.layerFiles.length > 0 || pullRes.manifest || pullRes.roster)
        ) {
          const merged = mergePulledOperationIntoBundle({
            prev: bundle,
            pulled: {
              operationId: pullRes.operationId,
              manifest: pullRes.manifest,
              roster: pullRes.roster,
              layerFiles: pullRes.layerFiles,
            },
            editingLayerId,
            replaceOperation: false,
          });
          pulledCount = merged.updatedCount;
          latestBundle = merged.nextBundle;
        }
      }

      // 2. Build files from latest merged state
      const latestTree = buildVirtualWorkspaceTree({
        bundle: latestBundle,
        uiLayout,
        theme,
        fontPreset,
        locale,
        viewshedResult,
        connectedFolderName,
        lastDiskSyncAt,
        editingLayerId,
      });
      const files = flattenWorkspaceFiles(latestTree).map(
        ({ relativePath, content }) => ({ relativePath, content })
      );

      // In field_join mode, restrict Push strictly to operator's own editable layers
      const allowedRelativePaths =
        workspaceMode === 'field_join'
          ? latestBundle.layers
              .filter(
                (layer) =>
                  getLayerEditPermission(
                    layer,
                    latestBundle.operatorIdentity.uid,
                    'field_join'
                  ).editable
              )
              .map(
                (layer) =>
                  `operations/${latestBundle.operationId}/${resolveLayerRelativePath(
                    layer,
                    latestBundle.operationManifest
                  )}`
              )
          : undefined;

      const res = await syncWorkspaceToGoogleDrive({
        operationId: latestBundle.operationId,
        files,
        targetFolderId: activeSyncConfig.googleDriveFolderId,
        operationFolderId: activeSyncConfig.googleDriveOperationFolderId,
        workspaceMode,
        allowedRelativePaths,
      });

      if (res.ok) {
        const syncedSet = allowedRelativePaths ? new Set(allowedRelativePaths) : null;
        setBundle({
          ...latestBundle,
          syncConfig: {
            ...activeSyncConfig,
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
          },
          layers: latestBundle.layers.map((layer) => {
            const fullRel = `operations/${latestBundle.operationId}/${resolveLayerRelativePath(
              layer,
              latestBundle.operationManifest
            )}`;
            if (!syncedSet || syncedSet.has(fullRel)) {
              return { ...layer, lastSyncedHash: layer.contentHash };
            }
            return layer;
          }),
        });
      } else if (pulledCount > 0) {
        setBundle(latestBundle);
      }

      return { ...res, pulledCount };
    } catch (err) {
      return {
        ok: false,
        count: 0,
        error: err instanceof Error ? err.message : 'Błąd synchronizacji',
      };
    } finally {
      syncInFlightRef.current = false;
    }
  }, [
    bundle,
    connectedFolderName,
    editingLayerId,
    fontPreset,
    lastDiskSyncAt,
    locale,
    syncConfig,
    theme,
    uiLayout,
    viewshedResult,
  ]);

  // Periodic background synchronization timer (1 min / 5 min / 10 min)
  const periodicMinutes = (bundle.syncConfig ?? syncConfig).periodicSyncIntervalMin ?? 0;
  const activeBackend = (bundle.syncConfig ?? syncConfig).backend;
  const isGoogleConnected = (bundle.syncConfig ?? syncConfig).googleDriveConnected;
  useEffect(() => {
    if (
      !hydrated ||
      periodicMinutes === 0 ||
      bundle.networkMode !== 'online_hub' ||
      activeBackend !== 'google_drive' ||
      !isGoogleConnected
    ) {
      return;
    }
    const intervalMs = periodicMinutes * 60_000;
    const timer = window.setInterval(() => {
      handleSyncWorkspaceToBackend();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [
    activeBackend,
    bundle.networkMode,
    handleSyncWorkspaceToBackend,
    hydrated,
    isGoogleConnected,
    periodicMinutes,
  ]);

  const handleCreateHqOperation = useCallback(
    (params: { operationId: string; operationName: string; cleanStart: boolean }) => {
      setMovingObjectId(null);
      setDraftObjectCoords(null);
      setPickMode('idle');
      setActiveDrawingTool('select');
      setDraftHistoryPast([]);
      setDraftHistoryFuture([]);

      if (params.cleanStart) {
        const nextCleanBundle = createCleanHqOperationBundle({
          operationId: params.operationId,
          operationName: params.operationName,
          prevBundle: bundle,
        });
        setBundle(nextCleanBundle);
        setEditingLayerId(nextCleanBundle.activeLayerId);
        setDraftLayerObjects([]);
        setSelectedObjectId(null);
        setHqModalOpen(true);
        return;
      }

      const existingHqLayer =
        bundle.layers.find(
          (l) =>
            l.immutable ||
            l.opTeamId === HQ_DEFAULT_OP_TEAM_ID ||
            l.relativePath?.startsWith('layers/_hq/')
        ) ?? bundle.layers[0];
      const targetLayerId = existingHqLayer?.id ?? bundle.activeLayerId;
      const targetObjs = targetLayerId
        ? bundle.objects
            .filter((o) => o.layerId === targetLayerId)
            .map((o) => ({ ...o }))
        : [];

      setBundle((prev) => ({
        ...prev,
        workspaceMode: 'hq_create',
        modeSelected: true,
        identityLocked: false,
        operationId: params.operationId,
        operationName: params.operationName,
        operationManifest: {
          ...prev.operationManifest,
          operationId: params.operationId,
          name: params.operationName,
        },
        operatorIdentity: {
          ...prev.operatorIdentity,
          opTeamId: HQ_DEFAULT_OP_TEAM_ID,
        },
        ...(targetLayerId ? { activeLayerId: targetLayerId } : {}),
        layers: prev.layers.map((l) =>
          l.id === targetLayerId ? { ...l, locked: false } : l
        ),
      }));

      setEditingLayerId(targetLayerId || null);
      setDraftLayerObjects(targetLayerId ? targetObjs : null);
      setHqModalOpen(true);
    },
    [bundle]
  );

  const handleJoinFieldOperation = useCallback(
    (params: {
      pulled: PulledOperationPayload;
      operationFolderId?: string;
      targetFolderId?: string;
      targetFolderName?: string;
      googleUserEmail?: string;
      userId: string;
      callsign: string;
      opTeamId: string;
    }) => {
      setEditingLayerId(null);
      setDraftLayerObjects(null);
      setMovingObjectId(null);
      setDraftObjectCoords(null);
      setPickMode('idle');
      setViewshedResult(null);
      setLosProfile(null);

      const nowSynced = new Date().toISOString();
      const nextCfg: SyncConfigState = {
        ...(bundle.syncConfig ?? syncConfig),
        backend: 'google_drive',
        googleDriveConnected: true,
        googleDriveUserEmail:
          params.googleUserEmail ?? (bundle.syncConfig ?? syncConfig).googleDriveUserEmail,
        googleDriveFolderId: params.targetFolderId,
        googleDriveFolderName: params.targetFolderName,
        googleDriveOperationFolderId: params.operationFolderId,
        status: 'synced',
        lastSyncedAt: nowSynced,
      };
      setSyncConfig(nextCfg);

      setBundle((prev) => {
        const merged = mergePulledOperationIntoBundle({
          prev,
          pulled: params.pulled,
          editingLayerId: null,
          replaceOperation: true,
        });
        const safeFieldTeam = resolveOperatorOpTeam(
          merged.nextBundle.operationManifest,
          params.opTeamId,
          'field_join'
        );

        return {
          ...merged.nextBundle,
          workspaceMode: 'field_join',
          modeSelected: true,
          identityLocked: false,
          operatorIdentity: {
            ...prev.operatorIdentity,
            uid: params.userId,
            displayName: params.callsign,
            opTeamId: safeFieldTeam.id,
            identityMode: params.pulled.roster
              ? 'drive_directory_matched'
              : prev.operatorIdentity.identityMode,
          },
          syncConfig: nextCfg,
        };
      });
    },
    [bundle.syncConfig, syncConfig]
  );

  const handleLoadLayersFromDisk = useCallback(async (): Promise<{
    ok: boolean;
    count: number;
  }> => {
    const handle = diskHandleRef.current;
    if (!handle) return { ok: false, count: 0 };
    try {
      const scanned = await readWorkspaceFromDirectory(
        handle,
        bundle.operationId,
        bundle.operationName
      );
      if (scanned.layers.length === 0 && !scanned.manifest) {
        return { ok: true, count: 0 };
      }

      let importedCount = 0;
      const now = new Date().toISOString();

      setBundle((prev) => {
        const nextManifest = scanned.manifest ?? prev.operationManifest;
        let nextLayers = [...prev.layers];
        let nextObjects = [...prev.objects];
        let nextActiveLayerId = prev.activeLayerId;

        for (const file of scanned.layers) {
          try {
            const parsed = parseGeoJsonToLayerImport(
              file.raw,
              file.fileName,
              prev.operatorIdentity,
              file.relativePath
            );
            const targetRelPath =
              parsed.relativePath ?? file.relativePath;

            const existingLayer = nextLayers.find(
              (l) =>
                resolveLayerRelativePath(l, nextManifest) === targetRelPath ||
                l.fileName === parsed.fileName
            );
            const targetLayerId = existingLayer
              ? existingLayer.id
              : makeId('layer');

            const existingIds = new Set(
              nextObjects
                .filter((o) => o.layerId !== targetLayerId)
                .map((o) => o.id)
            );
            const loadedObjs: MapObject[] = parsed.objects.map((o) => {
              const uniqueId = existingIds.has(o.id) ? makeId('obj') : o.id;
              existingIds.add(uniqueId);
              return {
                ...o,
                id: uniqueId,
                layerId: targetLayerId,
                syncStatus: 'local_only',
              };
            });

            const layerMeta = {
              id: targetLayerId,
              name: parsed.layerName,
              fileName: parsed.fileName,
              relativePath: targetRelPath,
              ...(parsed.opTeamId ? { opTeamId: parsed.opTeamId } : {}),
              ...(parsed.layerCat ? { layerCat: parsed.layerCat } : {}),
              immutable: parsed.immutable,
              author: parsed.author,
            };
            const computedHash =
              parsed.contentHash ?? computeLayerContentHash(layerMeta, loadedObjs);

            if (existingLayer) {
              nextLayers = nextLayers.map((l) =>
                l.id === targetLayerId
                  ? {
                      ...l,
                      ...layerMeta,
                      locked: true,
                      revision: parsed.revision,
                      contentHash: computedHash,
                      lastSyncedHash: computedHash,
                      updatedAt: now,
                    }
                  : l
              );
              nextObjects = nextObjects.filter((o) => o.layerId !== targetLayerId);
            } else {
              nextLayers.push({
                ...layerMeta,
                visible: true,
                locked: true,
                revision: parsed.revision,
                contentHash: computedHash,
                lastSyncedHash: computedHash,
                updatedAt: now,
              });
            }

            nextObjects = [...loadedObjs, ...nextObjects];
            nextActiveLayerId = targetLayerId;
            importedCount++;
          } catch {
            // Skip invalid geojson files cleanly
          }
        }

        const resolvedOpTeam = resolveOperatorOpTeam(
          nextManifest,
          prev.operatorIdentity.opTeamId,
          prev.workspaceMode ?? 'hq_create'
        );

        return {
          ...prev,
          operationId: nextManifest.operationId,
          operationName: nextManifest.name,
          operationManifest: nextManifest,
          operatorIdentity: {
            ...prev.operatorIdentity,
            opTeamId: resolvedOpTeam.id,
          },
          activeLayerId: nextActiveLayerId,
          layers: nextLayers,
          objects: nextObjects,
        };
      });

      return { ok: true, count: importedCount };
    } catch {
      return { ok: false, count: 0 };
    }
  }, [bundle.operationId, bundle.operationName]);

  const handleSendReport = useCallback(
    async (input: {
      priority: ReportPriority;
      text: string;
      linkedObjectId: string | null;
      attachObserverCoords: boolean;
      channel: DeliveryChannel;
    }) => {
      const id = makeId('rep');
      const linkedObj = input.linkedObjectId
        ? effectiveObjects.find((o) => o.id === input.linkedObjectId)
        : null;

      const lat = linkedObj
        ? linkedObj.lat
        : input.attachObserverCoords
          ? bundle.visibilityConfig.observerLat
          : null;
      const lon = linkedObj
        ? linkedObj.lon
        : input.attachObserverCoords
          ? bundle.visibilityConfig.observerLon
          : null;

      const draftReport: FieldReport = {
        id,
        authorId: resolveOperatorDisplayName(bundle.operatorIdentity),
        priority: input.priority,
        text: input.text,
        linkedObjectId: input.linkedObjectId,
        lat,
        lon,
        targetChannel: input.channel,
        createdAt: new Date().toISOString(),
        syncStatus: 'local_only',
      };

      const channelConfig =
        bundle.channelConfigs.find((c) => c.channel === input.channel) ??
        bundle.channelConfigs[0];

      const adapter = messageTransportRegistry[input.channel];
      const envelope = adapter.prepareEnvelope(draftReport, channelConfig);
      await adapter.dispatch(envelope, simulatedHubAdapter.isOnline());

      const { queueItem, syncStatus } = enqueueOrSync(
        'report_create',
        id,
        input.channel,
        `${draftReport.authorId}: ${draftReport.text.slice(0, 48)}`,
        envelope.hubPayloadJson
      );

      const finalReport: FieldReport = { ...draftReport, syncStatus };

      setBundle((prev) => ({
        ...prev,
        activeChannel: input.channel,
        reports: [finalReport, ...prev.reports],
        outbox: [queueItem, ...prev.outbox],
      }));
    },
    [
      bundle.channelConfigs,
      bundle.operatorIdentity,
      bundle.visibilityConfig.observerLat,
      bundle.visibilityConfig.observerLon,
      effectiveObjects,
      enqueueOrSync,
    ]
  );

  const handleExportJson = useCallback(() => {
    const content = serializeStateBundle(bundle);
    triggerTextDownload(
      `${APP_BRAND.technicalId}-v${bundle.appVersion}-${new Date().toISOString().slice(0, 10)}.json`,
      content,
      'application/json'
    );
  }, [bundle]);

  const handleImportJson = useCallback((raw: string): { ok: boolean } => {
    try {
      const parsed = parseStateBundle(raw);
      setEditingLayerId(null);
      setDraftLayerObjects(null);
      setMovingObjectId(null);
      setBundle(parsed);
      simulatedHubAdapter.setOnlineMode(parsed.networkMode === 'online_hub');
      setViewshedResult(null);
      setLosProfile(null);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }, []);

  const handleDownloadMarkdown = useCallback(() => {
    const md = generateOperationalMarkdown(
      bundle,
      viewshedResult,
      locale,
      new Date().toISOString()
    );
    triggerTextDownload(
      `${APP_BRAND.technicalId}-report-${new Date().toISOString().slice(0, 10)}.md`,
      md,
      'text/markdown'
    );
  }, [bundle, viewshedResult, locale]);

  const handleResetDemo = useCallback(async () => {
    await browserStorageAdapter.clearState();
    const fresh = createDefaultStateBundle();
    simulatedHubAdapter.setOnlineMode(true);
    setEditingLayerId(null);
    setDraftLayerObjects(null);
    setMovingObjectId(null);
    setDraftObjectCoords(null);
    setPickMode('idle');
    setBundle(fresh);
    setViewshedResult(null);
    setLosProfile(null);
    setSelectedObjectId('obj-po-jaworzyna');
    setFlyToTarget({
      lat: fresh.visibilityConfig.observerLat,
      lon: fresh.visibilityConfig.observerLon,
      ts: Date.now(),
    });
    setModeModalOpen(true);
  }, []);

  const handleSelectPanelFromRail = useCallback((panelId: SidebarPanelId) => {
    updateUiLayoutPreferences((prev) => {
      if (prev.drawerOpen && prev.activeTab === panelId) {
        return { ...prev, drawerOpen: false };
      }
      return { ...prev, activeTab: panelId, drawerOpen: true };
    });
  }, []);

  const selectedObject = useMemo(
    () => effectiveObjects.find((o) => o.id === selectedObjectId) ?? null,
    [effectiveObjects, selectedObjectId]
  );

  const renderSidebarPanel = (panelId: SidebarPanelId) => {
    switch (panelId) {
      case 'visibility':
        return (
          <VisibilityPanel
            config={bundle.visibilityConfig}
            objects={effectiveObjects.filter((o) => o.status !== 'inactive')}
            observerGroundElevationM={observerGroundM}
            viewshedResult={viewshedResult}
            isComputing={isComputing}
            progressPercent={computeProgress}
            onChangeConfig={handleChangeVisibilityConfig}
            onComputeViewshed={handleComputeViewshed}
            onClearAnalysis={handleClearAnalysis}
            onStartPickObserver={() => handleChangePickMode('pick_observer')}
          />
        );
      case 'drawing':
        return (
          <DrawingPanel
            layers={bundle.layers}
            activeLayerId={bundle.activeLayerId}
            editingLayerId={editingLayerId}
            workspaceMode={bundle.workspaceMode ?? 'hq_create'}
            operatorIdentity={bundle.operatorIdentity}
            operationManifest={bundle.operationManifest}
            activeTool={activeDrawingTool}
            draftStyle={draftDrawingStyle}
            customSymbolPacks={customSymbolPacks}
            selectedObject={selectedObject}
            canUndo={draftHistoryPast.length > 0}
            canRedo={draftHistoryFuture.length > 0}
            onChangeTool={(nextTool) => {
              if (nextTool !== 'select') {
                if (!ensureEditableDraftLayer()) return;
                setDrawingBarOpen(true);
              }
              setActiveDrawingTool(nextTool);
            }}
            onChangeDraftStyle={(patch) =>
              setDraftDrawingStyle((prev) => ({ ...prev, ...patch }))
            }
            onImportSymbolPack={handleImportSymbolPack}
            onRemoveSymbolPack={handleRemoveSymbolPack}
            onStartEditLayer={handleStartEditLayer}
            onCommitEditLayer={handleCommitEditLayer}
            onDiscardEditLayer={handleDiscardEditLayer}
            onQuickCreateOwnLayer={handleQuickCreateOwnLayer}
            onUndo={handleUndoDraft}
            onRedo={handleRedoDraft}
            onUpdateFeature={handleUpdateDrawingFeature}
            onDeleteFeature={handleDeleteObject}
          />
        );
      case 'objects':
        return (
          <ObjectsPanel
            objects={effectiveObjects}
            layers={bundle.layers}
            activeLayerId={bundle.activeLayerId}
            editingLayerId={editingLayerId}
            movingObjectId={movingObjectId}
            selectedObjectId={selectedObjectId}
            showInactive={showInactiveObjects}
            workspaceMode={bundle.workspaceMode ?? 'hq_create'}
            operatorIdentity={bundle.operatorIdentity}
            draftCoords={draftObjectCoords}
            onToggleShowInactive={() => setShowInactiveObjects((prev) => !prev)}
            onClearDraftCoords={() => setDraftObjectCoords(null)}
            onStartPickObjectOnMap={() => handleChangePickMode('pick_object')}
            onQuickCreateOwnLayer={handleQuickCreateOwnLayer}
            onStartEditLayer={handleStartEditLayer}
            onCommitEditLayer={handleCommitEditLayer}
            onDiscardEditLayer={handleDiscardEditLayer}
            onStartMoveObjectOnMap={handleStartMoveObjectOnMap}
            onSaveObject={handleSaveObject}
            onToggleObjectStatus={handleToggleObjectStatus}
            onDeleteObject={handleDeleteObject}
            onUseAsObserver={(obj) => {
              handleChangeVisibilityConfig({
                observerObjectId: obj.id,
                observerLat: obj.lat,
                observerLon: obj.lon,
                postureOffsetM: obj.heightOffsetM,
              });
              setSelectedObjectId(obj.id);
              updateUiLayoutPreferences({ activeTab: 'visibility', drawerOpen: true });
            }}
            onCheckLosToObject={(obj) => {
              setSelectedObjectId(obj.id);
              runLosCheck(obj.lat, obj.lon);
            }}
            onCenterOnObject={(obj) => {
              setSelectedObjectId(obj.id);
              setFlyToTarget({ lat: obj.lat, lon: obj.lon, ts: Date.now() });
            }}
          />
        );
      case 'reports':
        return (
          <ReportsPanel
            reports={bundle.reports}
            objects={effectiveObjects.filter((o) => o.status !== 'inactive')}
            operators={bundle.operators}
            activeChannel={bundle.activeChannel}
            observerLat={bundle.visibilityConfig.observerLat}
            observerLon={bundle.visibilityConfig.observerLon}
            onSendReport={handleSendReport}
            onCenterOnCoords={(lat, lon) =>
              setFlyToTarget({ lat, lon, ts: Date.now() })
            }
          />
        );
      case 'sync':
        return (
          <SyncDataPanel
            bundle={bundle}
            viewshedResult={viewshedResult}
            networkMode={bundle.networkMode}
            onFlushQueue={handleFlushQueue}
            onClearDelivered={handleClearDelivered}
            onUpdateChannelConfig={(channel, endpointHint) =>
              setBundle((prev) => ({
                ...prev,
                channelConfigs: prev.channelConfigs.map((c) =>
                  c.channel === channel ? { ...c, endpointHint } : c
                ),
              }))
            }
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onDownloadMarkdown={handleDownloadMarkdown}
            onResetDemo={handleResetDemo}
          />
        );
      case 'workspace':
        return (
          <WorkspaceTreePanel
            rootNode={virtualWorkspaceRoot}
            operationId={bundle.operationId}
            workspaceMode={bundle.workspaceMode ?? 'hq_create'}
            diskPickerSupported={hydrated && isDirectoryPickerSupported()}
            connectedFolderName={connectedFolderName}
            lastDiskSyncAt={lastDiskSyncAt}
            onConnectFolder={handleConnectDiskFolder}
            onSaveToDisk={handleSaveWorkspaceToDisk}
            onLoadLayersFromDisk={handleLoadLayersFromDisk}
            onOpenHqConfig={() => setHqModalOpen(true)}
            onClosePanel={() => updateUiLayoutPreferences({ drawerOpen: false })}
          />
        );
    }
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-[var(--canvas-bg)] text-[var(--text-primary)] flex flex-col">
      <TopHeader
        networkMode={bundle.networkMode}
        onToggleNetworkMode={handleToggleNetworkMode}
        pendingQueueCount={pendingQueueCount}
        workspaceMode={bundle.workspaceMode ?? 'hq_create'}
        operationName={bundle.operationName}
        identityLocked={Boolean(bundle.identityLocked)}
        operatorIdentity={bundle.operatorIdentity}
        operationManifest={bundle.operationManifest}
        onUpdateOperatorIdentity={handleUpdateOperatorIdentity}
        onExportJson={handleExportJson}
        onOpenChangelog={() => setChangelogOpen(true)}
        onOpenSyncModal={() => setSyncModalOpen(true)}
        onOpenModeModal={() => setModeModalOpen(true)}
      />

      <main className="flex-1 min-h-0 flex flex-row">
        {/* Leftmost Narrow Vertical Activity Icon Rail */}
        <ActivityRail
          panels={LEFT_RAIL_PANELS}
          activePanel={activeTab}
          drawerOpen={drawerOpen}
          layerManagerOpen={layerManagerOpen}
          onToggleLayerManager={() =>
            updateUiLayoutPreferences((prev) => ({
              ...prev,
              layerManagerOpen: !prev.layerManagerOpen,
            }))
          }
          onSelectPanel={handleSelectPanelFromRail}
          onToggleDrawer={() =>
            updateUiLayoutPreferences((prev) => ({
              ...prev,
              drawerOpen: !prev.drawerOpen,
            }))
          }
          pickMode={pickMode}
          onChangePickMode={handleChangePickMode}
          basemapMode={basemapMode}
          onToggleBasemap={() =>
            setBasemapMode(basemapMode === 'osm' ? 'dark' : 'osm')
          }
          onCenterArea={() =>
            setFlyToTarget({
              lat: bundle.visibilityConfig.observerLat,
              lon: bundle.visibilityConfig.observerLon,
              ts: Date.now(),
            })
          }
          losTrayOpen={losTrayOpen}
          onToggleLosTray={() =>
            updateUiLayoutPreferences((prev) => ({
              ...prev,
              losTrayOpen: !prev.losTrayOpen,
            }))
          }
        />

        {/* Workspace Content Area: Optional Side Panel Drawer + Map Stage */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col lg:flex-row">
          {drawerOpen && (
            <aside
              data-slot-id="left_rail"
              className={`w-full ${
                activeTab === 'workspace'
                  ? 'lg:w-[460px] xl:w-[500px]'
                  : 'lg:w-[390px] xl:w-[410px]'
              } relative z-20 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--surface-primary)] flex flex-col min-h-0 max-h-[55vh] lg:max-h-none`}
            >
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                className="flex-1 min-h-0 flex flex-col"
              >
                {renderSidebarPanel(activeTab)}
              </motion.div>
            </aside>
          )}

          {/* Right Workspace Column: main_stage + bottom_tray */}
          <section className="flex-1 min-w-0 min-h-0 flex flex-col">
            <div
              data-slot-id="main_stage"
              className="relative flex-1 min-h-0 flex flex-col"
            >
              <SyncStatusBadge
                syncConfig={bundle.syncConfig ?? syncConfig}
                networkMode={bundle.networkMode}
                workspaceMode={bundle.workspaceMode ?? 'hq_create'}
                onOpenSyncModal={() => setSyncModalOpen(true)}
              />
              <MapViewport
                objects={visibleObjects}
                editingLayerId={editingLayerId}
                movingObjectId={movingObjectId}
                visibilityConfig={bundle.visibilityConfig}
                viewshedResult={viewshedResult}
                losProfile={losProfile}
                pickMode={pickMode}
                onChangePickMode={handleChangePickMode}
                basemapMode={basemapMode}
                onChangeBasemapMode={setBasemapMode}
                onPickObserver={handlePickObserver}
                onPickTarget={handlePickTarget}
                onPickNewObjectCoords={handlePickNewObjectCoords}
                onMoveObjectCoords={handleMoveObjectCoords}
                onSelectObject={(obj) => {
                  setSelectedObjectId(obj.id);
                  const isDrawingEl =
                    Boolean(obj.horizonFeatureType) &&
                    obj.horizonFeatureType !== 'map_object';
                  updateUiLayoutPreferences({
                    activeTab: isDrawingEl ? 'drawing' : 'objects',
                    drawerOpen: true,
                  });
                }}
                onChangeMapCamera={handleChangeMapCamera}
                onOpenContextMenu={handleOpenContextMenu}
                flyToTarget={flyToTarget}
                drawingActive={activeDrawingTool !== 'select'}
                renderOverlaySlot={(slotCtx) => (
                  <>
                    <MapDataOverlayModule
                      {...slotCtx}
                      suppressInteractions={
                        slotCtx.suppressInteractions || activeDrawingTool !== 'select'
                      }
                      isOffgrid={bundle.networkMode === 'offgrid'}
                      onRegisterContextProvider={handleRegisterOverlayContextProvider}
                    />
                    <MapDrawingModule
                      map={slotCtx.map}
                      mapLoaded={slotCtx.mapLoaded}
                      basemapMode={slotCtx.basemapMode}
                      suppressInteractions={slotCtx.suppressInteractions}
                      objects={visibleObjects}
                      editingLayerId={editingLayerId}
                      selectedObjectId={selectedObjectId}
                      activeTool={activeDrawingTool}
                      draftStyle={draftDrawingStyle}
                      customSymbolPacks={customSymbolPacks}
                      drawingBarOpen={drawingBarOpen}
                      canUndo={draftHistoryPast.length > 0}
                      canRedo={draftHistoryFuture.length > 0}
                      onChangeTool={(nextTool) => {
                        if (nextTool !== 'select') {
                          if (!ensureEditableDraftLayer()) return;
                        }
                        setActiveDrawingTool(nextTool);
                      }}
                      onCloseDrawingBar={() => setDrawingBarOpen(false)}
                      onUndo={handleUndoDraft}
                      onRedo={handleRedoDraft}
                      onSelectObject={(obj) => {
                        setSelectedObjectId(obj.id);
                        const isDrawingEl =
                          Boolean(obj.horizonFeatureType) &&
                          obj.horizonFeatureType !== 'map_object';
                        updateUiLayoutPreferences({
                          activeTab: isDrawingEl ? 'drawing' : 'objects',
                          drawerOpen: true,
                        });
                      }}
                      onCreateFeature={handleCreateDrawingFeature}
                      onTranslateObject={handleTranslateDrawingObject}
                      onUpdateFeatureGeometry={handleUpdateFeatureGeometry}
                      onDeleteFeature={handleDeleteFeature}
                      onRequestTextAnchor={(anchor) => setTextAnchorTarget(anchor)}
                      onRequestSymbolPicker={(pickerTarget) =>
                        setSymbolPickerTarget(pickerTarget)
                      }
                      onRequestContextMenu={(pt) =>
                        handleOpenContextMenu({
                          lat: pt.lat,
                          lon: pt.lon,
                          elevM: pt.elevM,
                          screenX: pt.screenX,
                          screenY: pt.screenY,
                          containerWidth: pt.containerWidth,
                          containerHeight: pt.containerHeight,
                          hitObject: null,
                        })
                      }
                    />
                    <FloatingTextToolbar
                      anchor={textAnchorTarget}
                      initialColor={draftDrawingStyle.color}
                      initialSize={draftDrawingStyle.textSize}
                      initialHalo={draftDrawingStyle.textHalo}
                      initialScaleMode={draftDrawingStyle.textScaleMode}
                      onConfirm={handleConfirmTextAnnotation}
                      onCancel={() => {
                        setTextAnchorTarget(null);
                        setActiveDrawingTool('select');
                      }}
                    />
                    <SymbolPickerPopover
                      target={symbolPickerTarget}
                      customPacks={customSymbolPacks}
                      initialSymbolId={draftDrawingStyle.activeSymbolId}
                      initialColor={draftDrawingStyle.color}
                      initialScaleMode={draftDrawingStyle.symbolScaleMode}
                      onPlace={handlePlaceSymbolFromPicker}
                      onClose={() => setSymbolPickerTarget(null)}
                    />
                  </>
                )}
                contextMenuSlot={
                  <MapContextMenu
                    target={contextMenuState?.target ?? null}
                    sections={contextMenuState?.sections ?? []}
                    onClose={() => setContextMenuState(null)}
                  />
                }
              />

              {layerManagerOpen && (
                <FloatingLayerManager
                  layers={bundle.layers}
                  activeLayerId={bundle.activeLayerId}
                  editingLayerId={editingLayerId}
                  objects={effectiveObjects}
                  selectedObjectId={selectedObjectId}
                  hiddenFeatureIds={hiddenFeatureIds}
                  customSymbolPacks={customSymbolPacks}
                  canUndo={draftHistoryPast.length > 0}
                  canRedo={draftHistoryFuture.length > 0}
                  workspaceMode={bundle.workspaceMode ?? 'hq_create'}
                  operatorIdentity={bundle.operatorIdentity}
                  operationManifest={bundle.operationManifest}
                  onClose={() =>
                    updateUiLayoutPreferences({ layerManagerOpen: false })
                  }
                  onSelectActiveLayer={handleSelectActiveLayer}
                  onToggleVisibility={handleToggleLayerVisibility}
                  onToggleFeatureVisibility={handleToggleFeatureVisibility}
                  onSelectAndFocusFeature={(obj) => {
                    setSelectedObjectId(obj.id);
                    setFlyToTarget({ lat: obj.lat, lon: obj.lon, ts: Date.now() });
                    const isDrawingEl =
                      Boolean(obj.horizonFeatureType) &&
                      obj.horizonFeatureType !== 'map_object';
                    updateUiLayoutPreferences({
                      activeTab: isDrawingEl ? 'drawing' : 'objects',
                      drawerOpen: true,
                    });
                  }}
                  onStartEditLayer={handleStartEditLayer}
                  onCommitEditLayer={handleCommitEditLayer}
                  onDiscardEditLayer={handleDiscardEditLayer}
                  onUndo={handleUndoDraft}
                  onRedo={handleRedoDraft}
                  onCreateLayer={handleCreateLayer}
                  onImportGeoJson={handleImportLayerGeoJson}
                  onExportLayer={handleExportLayerGeoJson}
                  onDeleteLayer={handleDeleteLayer}
                  onDeleteFeature={handleDeleteFeature}
                />
              )}
            </div>

            {losTrayOpen && (
              <div
                data-slot-id="bottom_tray"
                className="h-[188px] shrink-0 border-t border-[var(--border-subtle)]"
              >
                <LosProfilePanel profile={losProfile} />
              </div>
            )}
          </section>
        </div>
      </main>

      <OperationManifestModal
        open={hqModalOpen}
        manifest={bundle.operationManifest}
        roster={bundle.operationRoster}
        onClose={() => setHqModalOpen(false)}
        onSaveManifest={handleUpdateOperationManifest}
      />
      <OperationModeModal
        open={modeModalOpen}
        currentMode={bundle.workspaceMode ?? 'hq_create'}
        currentOperationName={bundle.operationName}
        currentUserId={bundle.operatorIdentity.uid}
        currentCallsign={bundle.operatorIdentity.displayName}
        syncConfig={bundle.syncConfig ?? syncConfig}
        onClose={() => {
          setModeModalOpen(false);
          if (!bundle.modeSelected) {
            setBundle((prev) => ({ ...prev, modeSelected: true }));
          }
        }}
        onCreateHqOperation={handleCreateHqOperation}
        onJoinFieldOperation={handleJoinFieldOperation}
      />
      <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
      <SyncConfigModal
        open={syncModalOpen}
        syncConfig={bundle.syncConfig ?? syncConfig}
        workspaceMode={bundle.workspaceMode ?? 'hq_create'}
        onClose={() => setSyncModalOpen(false)}
        onSaveSyncConfig={(nextConfig) => {
          setSyncConfig(nextConfig);
          setBundle((prev) => ({ ...prev, syncConfig: nextConfig }));
        }}
        onSyncWorkspace={handleSyncWorkspaceToBackend}
      />
    </div>
  );
}
