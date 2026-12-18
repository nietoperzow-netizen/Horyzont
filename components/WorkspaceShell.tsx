'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import dynamic from 'next/dynamic';
import { X } from 'lucide-react';
import { motion } from 'motion/react';
import { APP_BRAND } from '@/lib/config/appBrand';
import { useI18n } from '@/lib/i18n';
import { useTheme } from '@/lib/theme';
import {
  getUiLayoutServerSnapshot,
  getUiLayoutSnapshot,
  subscribeUiLayout,
  updateUiLayoutPreferences,
  type SavedMapCamera,
} from '@/lib/adapters/uiLayoutStorage';
import {
  loadDisabledModules,
  subscribeDisabledModulesStorage,
} from '@/lib/adapters/disabledModulesStorage';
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
import {
  canEditPoiScope,
  createEmptyPoiCatalogs,
  sanitizeTeamId,
} from '@/lib/poi/poiCatalog';
import { clearAllPersonalFavorites } from '@/lib/poi/personalFavoritesStorage';
import { syncService, useBrowserOnline, type PulledOperationPayload } from '@/lib/sync';
import {
  createCleanHqOperationBundle,
  createDefaultStateBundle,
} from '@/lib/seed/defaultScenario';
import { buildVirtualWorkspaceTree } from '@/lib/workspace/virtualWorkspace';
import type {
  AppStateBundle,
  MapObject,
  ObjectLifecycleEvent,
  OperationManifest,
  OperationRosterDocument,
  PoiItem,
  PoiScope,
  SyncConfigState,
  VectorLayer,
  HorizonObjectGroup,
  HorizonStyleMetadata,
} from '@/lib/types/domain';
import { TopHeader } from './TopHeader';
import { ActivityRail } from './ActivityRail';
import { MapViewport, type MapPickMode } from './MapViewport';
import '@/modules/weather';
import '@/modules/visibility';
import '@/modules/los';
import { MapDrawingModule, useDrawingStore } from '@/modules/drawing';
import '@/modules/chat';
import '@/modules/gpsServer';
import '@/modules/poi';
import { usePoiStore } from '@/modules/poi';
import { GridModule } from '@/modules/grid';
import '@/modules/devTools';
import { PmtilesFloatingPanel } from '@/modules/pmtiles';
import '@/modules/deviceLocation';

const ObservationToolsPanel = dynamic(
  () =>
    import('./panels/ObservationToolsPanel').then(
      (m) => m.ObservationToolsPanel
    ),
  { ssr: false }
);
const WorkspaceTreePanel = dynamic(
  () => import('./WorkspaceTreePanel').then((m) => m.WorkspaceTreePanel),
  { ssr: false }
);
const SymbolLibraryPanel = dynamic(
  () =>
    import('@/modules/drawing/SymbolLibraryPanel').then(
      (m) => m.SymbolLibraryPanel
    ),
  { ssr: false }
);
const LayerManagerModule = dynamic(
  () =>
    import('@/modules/layers/LayerManagerModule').then(
      (m) => m.LayerManagerModule
    ),
  { ssr: false }
);
const TargetLayerPickerModal = dynamic(
  () =>
    import('@/modules/layers/TargetLayerPickerModal').then(
      (m) => m.TargetLayerPickerModal
    ),
  { ssr: false }
);
const PoiFloatingPanel = dynamic(
  () =>
    import('@/modules/poi/PoiFloatingPanel').then((m) => m.PoiFloatingPanel),
  { ssr: false }
);
const OperationManifestModal = dynamic(
  () =>
    import('./OperationManifestModal').then((m) => m.OperationManifestModal),
  { ssr: false }
);
const OperationModeModal = dynamic(
  () => import('./OperationModeModal').then((m) => m.OperationModeModal),
  { ssr: false }
);
const OperatorIdentityModal = dynamic(
  () =>
    import('./OperatorIdentityModal').then((m) => m.OperatorIdentityModal),
  { ssr: false }
);
const ChangelogModal = dynamic(
  () => import('./ChangelogModal').then((m) => m.ChangelogModal),
  { ssr: false }
);
const SyncConfigModal = dynamic(
  () => import('./SyncConfigModal').then((m) => m.SyncConfigModal),
  { ssr: false }
);
const OptionsModal = dynamic(
  () => import('./OptionsModal').then((m) => m.OptionsModal),
  { ssr: false }
);
import {
  pluginRegistry,
  resolvePluginTitle,
  useRegisteredPlugins,
  type HorizonPlugin,
} from '@/lib/plugins/pluginRegistry';
import {
  initHoryzontSdkBridge,
  SDK_FLY_TO_EVENT,
  SDK_NOTIFY_EVENT,
  SDK_OPEN_PLUGIN_PANEL_EVENT,
  setHoryzontEmbeddedPanelState,
  updateHoryzontSdkEnvironment,
  type SdkFlyToEventDetail,
  type SdkNotifyEventDetail,
} from '@/lib/plugins/horyzontSdkBridge';
import { loadExternalRuntimePlugins } from '@/lib/plugins/runtimePluginLoader';
import {
  isExternalPluginId,
  useAppStore,
  type AppModuleId,
  type ExternalPluginId,
  type WorkspaceCommandHandlers,
} from '@/lib/store/appStore';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import {
  translateObjectCoordinates,
  type NewDrawingFeaturePayload,
} from '@/lib/drawing/drawingTypes';
import type {
  MapContextMenuSection,
  MapContextMenuTarget,
} from '@/lib/map/contextMenuTypes';
import {
  canEditOrDragMapObject,
  MAP_INTERACTION_RULES,
  shouldKeepSelectionOnEmptyMapClick,
  useEscapeAction,
} from '@/lib/map/mapInteractions';
import {
  getPanelsForSlot,
  type SidebarPanelId,
} from './panels/panelRegistry';
import { useShellMode } from '@/hooks/use-mobile';
import { useDevToolsStore } from '@/modules/devTools/devToolsStore';
import {
  MOBILE_RIGHT_DRAWER_DEFAULT_PANEL,
  MobileLeftRail,
  MobileRightEdgeTrigger,
  MobileSideDrawerHost,
  type MobileDrawerPanelId,
  type MobileDrawerSide,
  type MobileRailSlotDefinition,
} from './mobile';

const MobileRadialContextMenu = dynamic(
  () =>
    import('./mobile/MobileRadialContextMenu').then(
      (m) => m.MobileRadialContextMenu
    ),
  { ssr: false }
);
const MobileSystemActionsPanel = dynamic(
  () =>
    import('./mobile/MobileSystemActionsPanel').then(
      (m) => m.MobileSystemActionsPanel
    ),
  { ssr: false }
);
const MobileOptionsDrawer = dynamic(
  () =>
    import('./mobile/MobileOptionsDrawer').then((m) => m.MobileOptionsDrawer),
  { ssr: false }
);
const MobileMapMenuDrawer = dynamic(
  () =>
    import('./mobile/MobileMapMenuDrawer').then(
      (m) => m.MobileMapMenuDrawer
    ),
  { ssr: false }
);

const LEFT_RAIL_PANELS = getPanelsForSlot('left_rail');

interface MobileMapMenuRecord {
  id: string;
  title: string;
  iconName?: string;
  badge?: string;
  panelKind: 'direct' | 'portal';
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}`;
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
  const [draftLayerGroups, setDraftLayerGroups] = useState<
    HorizonObjectGroup[] | null
  >(null);
  const [draftHistoryPast, setDraftHistoryPast] = useState<
    Array<{ objects: MapObject[]; groups: HorizonObjectGroup[] }>
  >([]);
  const [draftHistoryFuture, setDraftHistoryFuture] = useState<
    Array<{ objects: MapObject[]; groups: HorizonObjectGroup[] }>
  >([]);
  const [movingObjectId, setMovingObjectId] = useState<string | null>(null);

  // Synchronous mirrors for transactional draft edits across store/CustomEvent callbacks
  const bundleRef = useRef(bundle);
  const editingLayerIdRef = useRef(editingLayerId);
  const draftLayerObjectsRef = useRef(draftLayerObjects);
  const draftLayerGroupsRef = useRef(draftLayerGroups);
  const draftHistoryPastRef = useRef(draftHistoryPast);
  const draftHistoryFutureRef = useRef(draftHistoryFuture);

  useEffect(() => {
    bundleRef.current = bundle;
    editingLayerIdRef.current = editingLayerId;
    draftLayerObjectsRef.current = draftLayerObjects;
    draftLayerGroupsRef.current = draftLayerGroups;
    draftHistoryPastRef.current = draftHistoryPast;
    draftHistoryFutureRef.current = draftHistoryFuture;
  }, [
    bundle,
    editingLayerId,
    draftLayerObjects,
    draftLayerGroups,
    draftHistoryPast,
    draftHistoryFuture,
  ]);

  const browserOnline = useBrowserOnline();
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [modeModalOpen, setModeModalOpen] = useState(false);
  const [identityModalOpen, setIdentityModalOpen] = useState(false);
  const [syncConfig, setSyncConfig] = useState<SyncConfigState>({
    backend: 'google_drive',
    googleDriveConnected: false,
    autoSyncOnCommit: false,
    periodicSyncIntervalMin: 0,
    nasEndpoint: '',
    status: 'synced',
    lastSyncedAt: new Date().toISOString(),
  });

  const selectedObjectId = useAppStore((s) => s.selectedObjectId);
  const selectedPoiKey = usePoiStore((s) => s.selectedPoiKey);
  const disabledModules = useAppStore((s) => s.disabledModules);
  const hiddenFeatureIdsArr = useAppStore((s) => s.hiddenFeatureIds);
  const hiddenFeatureIds = useMemo(
    () => new Set(hiddenFeatureIdsArr),
    [hiddenFeatureIdsArr]
  );

  const activeDrawingTool = useDrawingStore((s) => s.activeTool);
  const drawingBarOpen = useDrawingStore((s) => s.drawingBarOpen);
  const toggleDrawingBar = useDrawingStore((s) => s.toggleDrawingBar);
  const [devToolsOpen, setDevToolsOpen] = useState(false);
  const pendingDevToolsOpenRef = useRef(false);

  useEffect(() => {
    const handlePanelState = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      setDevToolsOpen(Boolean(detail?.open));
    };
    const handleReady = () => {
      if (pendingDevToolsOpenRef.current) {
        pendingDevToolsOpenRef.current = false;
        window.dispatchEvent(new CustomEvent('horizon:devtools-open'));
      }
    };
    window.addEventListener('horizon:devtools-panel-state', handlePanelState);
    window.addEventListener('horizon:devtools-ready', handleReady);
    return () => {
      window.removeEventListener('horizon:devtools-panel-state', handlePanelState);
      window.removeEventListener('horizon:devtools-ready', handleReady);
    };
  }, []);

  const handleToggleDevTools = useCallback(() => {
    window.dispatchEvent(new CustomEvent('horizon:devtools-toggle'));
  }, []);

  // Temporary Ctrl+Shift+D shortcut to toggle or re-enable Developer Options
  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ev.key.toLowerCase() === 'd') {
        ev.preventDefault();
        const store = useAppStore.getState();
        if (store.disabledModules.includes('devTools')) {
          pendingDevToolsOpenRef.current = true;
          store.setModuleEnabled('devTools', true);
        } else {
          window.dispatchEvent(new CustomEvent('horizon:devtools-toggle'));
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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
    poiPanelOpen,
    gridPanelOpen,
    shellMode,
    basemapOverride,
  } = uiLayout;
  const activeShellMode = useShellMode(shellMode);
  const isMobileShell = activeShellMode === 'mobile';
  const showMobileSlotIndices = useDevToolsStore(
    (s) => s.showMobileSlotIndices
  );
  const radialMenuShape = useDevToolsStore((s) => s.radialMenuShape);
  const setRadialMenuShape = useDevToolsStore((s) => s.setRadialMenuShape);
  const showMobileDevIndices =
    !disabledModules.includes('devTools') &&
    (devToolsOpen || showMobileSlotIndices);

  const [mobileDrawer, setMobileDrawer] = useState<{
    side: MobileDrawerSide;
    panelId: MobileDrawerPanelId;
  } | null>(null);
  const [mobileMapMenuOpen, setMobileMapMenuOpen] = useState(false);
  const [mobileMapActiveId, setMobileMapActiveId] = useState<string | null>(null);
  const [mobileMapPanelHost, setMobileMapPanelHost] =
    useState<HTMLDivElement | null>(null);
  const [mobileRadialTarget, setMobileRadialTarget] =
    useState<MapContextMenuTarget | null>(null);
  const [mobileRadialToast, setMobileRadialToast] = useState<string | null>(
    null
  );
  const effectiveMobileRadialTarget = isMobileShell
    ? mobileRadialTarget
    : null;

  useEffect(() => {
    if (!mobileRadialToast) return;
    const timer = window.setTimeout(() => {
      setMobileRadialToast(null);
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [mobileRadialToast]);
  const [pickMode, setPickMode] = useState<MapPickMode>('idle');
  const pickModeRef = useRef<MapPickMode>('idle');
  const [pluginPickMeta, setPluginPickMeta] = useState<{
    ownerId: string;
    hint: string;
    eventName: string;
  } | null>(null);
  const pluginPickMetaRef = useRef<{
    ownerId: string;
    hint: string;
    eventName: string;
  } | null>(null);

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

  const [flyToTarget, setFlyToTarget] = useState<{
    lat: number;
    lon: number;
    zoom?: number;
    ts: number;
  } | null>(null);

  const registeredPlugins = useRegisteredPlugins();
  const [activeExternalLeftId, setActiveExternalLeftId] =
    useState<ExternalPluginId | null>(null);
  const [openExternalFloatingIds, setOpenExternalFloatingIds] = useState<
    ExternalPluginId[]
  >([]);
  const [activeExternalBottomId, setActiveExternalBottomId] =
    useState<ExternalPluginId | null>(null);
  const [sdkToast, setSdkToast] = useState<SdkNotifyEventDetail | null>(null);
  const sdkToastTimerRef = useRef<number | null>(null);

  const [changelogOpen, setChangelogOpen] = useState(false);
  const [optionsModalOpen, setOptionsModalOpen] = useState(false);
  const [hqModalOpen, setHqModalOpen] = useState(false);
  const [mainStageOverlayHost, setMainStageOverlayHost] = useState<HTMLElement | null>(null);
  const [connectedFolderName, setConnectedFolderName] = useState<string | null>(null);
  const [lastDiskSyncAt, setLastDiskSyncAt] = useState<string | null>(null);

  const diskHandleRef = useRef<FileSystemDirectoryHandle | null>(null);
  const syncInFlightRef = useRef(false);

  // Hydrate persisted disabled plugin toggles on client mount and keep tabs synced
  useEffect(() => {
    useAppStore.getState().hydrateDisabledModules(loadDisabledModules());
    return subscribeDisabledModulesStorage((modules) => {
      useAppStore.getState().hydrateDisabledModules(modules);
    });
  }, []);

  // Initialize Host SDK bridge (window.__HORYZONT_SDK__) and load runtime external plugins
  useEffect(() => {
    initHoryzontSdkBridge();
    void loadExternalRuntimePlugins();
  }, []);

  // Keep external plugins synced with active locale, theme, and shell mode
  useEffect(() => {
    updateHoryzontSdkEnvironment({
      locale,
      theme,
      shellMode: activeShellMode,
    });
  }, [locale, theme, activeShellMode]);

  // Listen to flyTo and notify commands emitted by external runtime plugins
  useEffect(() => {
    const handleSdkFlyTo = (ev: Event) => {
      const detail = (ev as CustomEvent<SdkFlyToEventDetail>).detail;
      if (!detail || !Number.isFinite(detail.lat) || !Number.isFinite(detail.lon)) {
        return;
      }
      setFlyToTarget({
        lat: detail.lat,
        lon: detail.lon,
        zoom: detail.zoom,
        ts: Date.now(),
      });
    };
    const handleSdkNotify = (ev: Event) => {
      const detail = (ev as CustomEvent<SdkNotifyEventDetail>).detail;
      if (!detail?.message) return;
      setSdkToast(detail);
      if (sdkToastTimerRef.current) {
        window.clearTimeout(sdkToastTimerRef.current);
      }
      sdkToastTimerRef.current = window.setTimeout(() => {
        setSdkToast(null);
        sdkToastTimerRef.current = null;
      }, 4200);
    };
    window.addEventListener(SDK_FLY_TO_EVENT, handleSdkFlyTo);
    window.addEventListener(SDK_NOTIFY_EVENT, handleSdkNotify);
    return () => {
      window.removeEventListener(SDK_FLY_TO_EVENT, handleSdkFlyTo);
      window.removeEventListener(SDK_NOTIFY_EVENT, handleSdkNotify);
      if (sdkToastTimerRef.current) {
        window.clearTimeout(sdkToastTimerRef.current);
      }
    };
  }, []);

  const enabledExternalPanelPlugins = useMemo(
    () =>
      registeredPlugins
        .filter(
          (p) =>
            p.isExternal &&
            Boolean(p.PanelComponent) &&
            !disabledModules.includes(p.id)
        )
        .sort((a, b) => (a.order ?? 100) - (b.order ?? 100)),
    [registeredPlugins, disabledModules]
  );

  useEffect(() => {
    const handleSdkOpenPluginPanel = (ev: Event) => {
      const pluginId = (ev as CustomEvent<{ pluginId?: string }>).detail?.pluginId;
      if (!pluginId) return;
      const plugin = enabledExternalPanelPlugins.find((p) => p.id === pluginId);
      if (!plugin || !plugin.PanelComponent) return;
      const extId = plugin.id as ExternalPluginId;
      if (isMobileShell) {
        const side = plugin.placement?.mobile === 'left_drawer' ? 'left' : 'right';
        setMobileMapMenuOpen(false);
        setMobileDrawer({ side, panelId: extId });
        return;
      }
      const placement = plugin.placement?.desktop ?? 'left_drawer';
      if (placement === 'floating') {
        setOpenExternalFloatingIds((prev) =>
          prev.includes(extId) ? prev : [...prev, extId]
        );
        return;
      }
      if (placement === 'bottom_tray') {
        setActiveExternalBottomId(extId);
        return;
      }
      setActiveExternalLeftId(extId);
    };
    window.addEventListener(SDK_OPEN_PLUGIN_PANEL_EVENT, handleSdkOpenPluginPanel);
    return () =>
      window.removeEventListener(
        SDK_OPEN_PLUGIN_PANEL_EVENT,
        handleSdkOpenPluginPanel
      );
  }, [enabledExternalPanelPlugins, isMobileShell]);

  const effectiveExternalLeftPlugin = useMemo(() => {
    if (!activeExternalLeftId) return null;
    return (
      enabledExternalPanelPlugins.find((p) => p.id === activeExternalLeftId) ??
      null
    );
  }, [activeExternalLeftId, enabledExternalPanelPlugins]);

  const effectiveExternalFloatingPlugins = useMemo(() => {
    if (openExternalFloatingIds.length === 0) return [];
    const byId = new Map(enabledExternalPanelPlugins.map((p) => [p.id, p]));
    return openExternalFloatingIds
      .map((id) => byId.get(id))
      .filter((p): p is HorizonPlugin => Boolean(p));
  }, [openExternalFloatingIds, enabledExternalPanelPlugins]);

  const effectiveExternalBottomPlugin = useMemo(() => {
    if (!activeExternalBottomId || isMobileShell) return null;
    return (
      enabledExternalPanelPlugins.find((p) => p.id === activeExternalBottomId) ??
      null
    );
  }, [activeExternalBottomId, enabledExternalPanelPlugins, isMobileShell]);

  // Automatically close open drawers, trays, or floating panels when their plugin is disabled
  useEffect(() => {
    const closePoi = poiPanelOpen && disabledModules.includes('poi');
    const closeLosTray = losTrayOpen && disabledModules.includes('los');
    const closeDrawer =
      drawerOpen &&
      ((activeTab === 'chat' && disabledModules.includes('chat')) ||
        (activeTab === 'gpsServer' && disabledModules.includes('gpsServer')) ||
        (activeTab === 'visibility' &&
          disabledModules.includes('visibility') &&
          disabledModules.includes('los')));

    if (!closePoi && !closeLosTray && !closeDrawer) return;

    updateUiLayoutPreferences((prev) => ({
      ...prev,
      ...(closePoi ? { poiPanelOpen: false } : {}),
      ...(closeLosTray ? { losTrayOpen: false } : {}),
      ...(closeDrawer ? { drawerOpen: false } : {}),
    }));
  }, [disabledModules, drawerOpen, activeTab, poiPanelOpen, losTrayOpen]);

  const effectiveMobileDrawer = useMemo(() => {
    if (!mobileDrawer) return null;
    const pid = mobileDrawer.panelId;
    if (isExternalPluginId(pid)) {
      const available = enabledExternalPanelPlugins.some((p) => p.id === pid);
      return available ? mobileDrawer : null;
    }
    const isDisabled =
      (pid === 'chat' && disabledModules.includes('chat')) ||
      (pid === 'gpsServer' && disabledModules.includes('gpsServer')) ||
      (pid === 'visibility' &&
        disabledModules.includes('visibility') &&
        disabledModules.includes('los'));
    return isDisabled ? null : mobileDrawer;
  }, [disabledModules, mobileDrawer, enabledExternalPanelPlugins]);

  const mobileRailExternalPlugins = useMemo(
    () => enabledExternalPanelPlugins.filter((p) => !p.MapOverlayComponent),
    [enabledExternalPanelPlugins]
  );

  const mobileMapMenuItems = useMemo<MobileMapMenuRecord[]>(() => {
    const items: MobileMapMenuRecord[] = [];

    const weatherPlugin = !disabledModules.includes('weather')
      ? registeredPlugins.find((p) => p.id === 'weather')
      : undefined;
    if (weatherPlugin) {
      items.push({
        id: 'weather',
        title: resolvePluginTitle(weatherPlugin, locale, t),
        iconName: weatherPlugin.iconName ?? 'globe',
        panelKind: 'portal',
      });
    }

    const pmtilesPlugin = !disabledModules.includes('pmtiles')
      ? registeredPlugins.find((p) => p.id === 'pmtiles')
      : undefined;
    if (pmtilesPlugin) {
      items.push({
        id: 'pmtiles',
        title: resolvePluginTitle(pmtilesPlugin, locale, t),
        iconName: pmtilesPlugin.iconName ?? 'database',
        panelKind: 'direct',
      });
    }

    const externalMapPlugins = registeredPlugins
      .filter(
        (p) =>
          p.isExternal &&
          Boolean(p.MapOverlayComponent) &&
          !disabledModules.includes(p.id)
      )
      .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
    for (const plugin of externalMapPlugins) {
      items.push({
        id: plugin.id,
        title: resolvePluginTitle(plugin, locale, t),
        iconName: plugin.iconName,
        panelKind: plugin.PanelComponent ? 'direct' : 'portal',
      });
    }

    return items;
  }, [registeredPlugins, disabledModules, locale, t]);

  const mobileMapActiveItem = useMemo(
    () =>
      mobileMapMenuItems.find((item) => item.id === mobileMapActiveId) ??
      mobileMapMenuItems[0] ??
      null,
    [mobileMapMenuItems, mobileMapActiveId]
  );

  useEffect(() => {
    if (
      mobileMapMenuOpen &&
      mobileMapActiveItem?.panelKind === 'portal' &&
      mobileMapPanelHost
    ) {
      setHoryzontEmbeddedPanelState(
        mobileMapPanelHost,
        mobileMapActiveItem.id
      );
    } else {
      setHoryzontEmbeddedPanelState(null, null);
    }
    return () => setHoryzontEmbeddedPanelState(null, null);
  }, [
    mobileMapMenuOpen,
    mobileMapActiveItem?.id,
    mobileMapActiveItem?.panelKind,
    mobileMapPanelHost,
  ]);

  // Load persisted state from browser IndexedDB / localStorage on mount
  useEffect(() => {
    let active = true;
    syncService.browserState.load().then((saved) => {
      if (!active) return;
      if (saved) {
        setBundle(saved);
        if (saved.syncConfig) {
          setSyncConfig(saved.syncConfig);
        }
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
    syncService.browserState.save(bundle);
  }, [bundle, hydrated]);

  // Merge committed objects & groups with active draft layer state for live map & outliner
  const effectiveObjects = useMemo(() => {
    if (!editingLayerId || !draftLayerObjects) return bundle.objects;
    const otherObjects = bundle.objects.filter((o) => o.layerId !== editingLayerId);
    return [...draftLayerObjects, ...otherObjects];
  }, [bundle.objects, editingLayerId, draftLayerObjects]);

  const effectiveObjectsRef = useRef<MapObject[]>(effectiveObjects);
  useEffect(() => {
    effectiveObjectsRef.current = effectiveObjects;
  }, [effectiveObjects]);

  const effectiveLayers = useMemo(() => {
    if (!editingLayerId || !draftLayerGroups) return bundle.layers;
    return bundle.layers.map((l) =>
      l.id === editingLayerId ? { ...l, groups: draftLayerGroups } : l
    );
  }, [bundle.layers, draftLayerGroups, editingLayerId]);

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
          o.status !== 'inactive'
      ),
    [effectiveObjects, hiddenFeatureIds, visibleLayerIds]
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
      connectedFolderName,
      lastDiskSyncAt,
      editingLayerId,
    ]
  );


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

      if (editingLayerIdRef.current) {
        const editingLayer = bundle.layers.find(
          (l) => l.id === editingLayerIdRef.current
        );
        if (
          !editingLayer ||
          !getLayerEditPermission(editingLayer, cleanUid, currentMode).editable
        ) {
          editingLayerIdRef.current = null;
          draftLayerObjectsRef.current = null;
          draftLayerGroupsRef.current = null;
          draftHistoryPastRef.current = [];
          draftHistoryFutureRef.current = [];
          setEditingLayerId(null);
          setDraftLayerObjects(null);
          setDraftLayerGroups(null);
          setDraftHistoryPast([]);
          setDraftHistoryFuture([]);
          setMovingObjectId(null);
          setPickMode('idle');
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('horizon:drawing-reset-session'));
          }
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

  const handleChangePickMode = useCallback((nextMode: MapPickMode) => {
    if (nextMode !== 'move_object') {
      setMovingObjectId(null);
    }
    if (nextMode !== 'pick_plugin_coords') {
      pluginPickMetaRef.current = null;
      setPluginPickMeta(null);
    }
    pickModeRef.current = nextMode;
    setPickMode(nextMode);
  }, []);

  useEscapeAction(
    'workspace-pick-mode',
    pickMode !== 'idle',
    MAP_INTERACTION_RULES.escapePriority.transientMapMode,
    () => handleChangePickMode('idle')
  );

  useEscapeAction(
    'workspace-map-selection',
    selectedObjectId !== null || selectedPoiKey !== null,
    MAP_INTERACTION_RULES.escapePriority.mapSelection,
    () => {
      useAppStore.getState().setSelectedObjectId(null);
      usePoiStore.getState().setSelectedPoiKey(null);
      setMovingObjectId(null);
    }
  );

  const handleEmptyMapClick = useCallback(() => {
    const curSelectedId = useAppStore.getState().selectedObjectId;
    const curSelectedObj = curSelectedId
      ? effectiveObjectsRef.current.find((o) => o.id === curSelectedId)
      : null;
    if (
      shouldKeepSelectionOnEmptyMapClick({
        editingLayerId: editingLayerIdRef.current,
        selectedObject: curSelectedObj,
      })
    ) {
      return;
    }
    useAppStore.getState().setSelectedObjectId(null);
    usePoiStore.getState().setSelectedPoiKey(null);
  }, []);

  useEffect(() => {
    const handleRequestPickMode = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          mode?: MapPickMode;
          onlyIfMode?: MapPickMode;
          onlyIfOwner?: string;
          ownerId?: string;
          hint?: string;
          eventName?: string;
        }>
      ).detail;
      if (!detail?.mode) return;
      if (detail.onlyIfOwner) {
        if (
          pickModeRef.current === 'pick_plugin_coords' &&
          pluginPickMetaRef.current?.ownerId === detail.onlyIfOwner
        ) {
          handleChangePickMode(detail.mode);
        }
        return;
      }
      if (detail.onlyIfMode) {
        if (pickModeRef.current === detail.onlyIfMode) {
          handleChangePickMode(detail.mode);
        }
        return;
      }
      if (detail.mode === 'pick_plugin_coords') {
        const nextMeta =
          detail.ownerId && detail.eventName
            ? {
                ownerId: detail.ownerId,
                hint: detail.hint ?? '',
                eventName: detail.eventName,
              }
            : null;
        pluginPickMetaRef.current = nextMeta;
        setPluginPickMeta(nextMeta);
      } else {
        pluginPickMetaRef.current = null;
        setPluginPickMeta(null);
      }
      if (detail.mode !== 'move_object') {
        setMovingObjectId(null);
      }
      pickModeRef.current = detail.mode;
      setPickMode(detail.mode);
    };
    window.addEventListener('horizon:request-pick-mode', handleRequestPickMode);
    return () =>
      window.removeEventListener('horizon:request-pick-mode', handleRequestPickMode);
  }, [handleChangePickMode]);

  const ensureEditableDraftLayer = useCallback((): {
    layerId: string;
    seedObjects: MapObject[];
    seedGroups: HorizonObjectGroup[];
  } | null => {
    const curBundle = bundleRef.current;
    const curEditId = editingLayerIdRef.current;
    const currentMode = curBundle.workspaceMode ?? 'hq_create';

    if (curEditId) {
      const activeEditLayer = curBundle.layers.find((l) => l.id === curEditId);
      if (
        activeEditLayer &&
        getLayerEditPermission(
          activeEditLayer,
          curBundle.operatorIdentity.uid,
          currentMode
        ).editable
      ) {
        return {
          layerId: curEditId,
          seedObjects:
            draftLayerObjectsRef.current ??
            curBundle.objects.filter((o) => o.layerId === curEditId),
          seedGroups:
            draftLayerGroupsRef.current ??
            (activeEditLayer.groups ?? []).map((g) => ({ ...g })),
        };
      }
    }

    const activeLayer = curBundle.layers.find(
      (l) => l.id === curBundle.activeLayerId
    );
    if (
      !activeLayer ||
      !getLayerEditPermission(
        activeLayer,
        curBundle.operatorIdentity.uid,
        currentMode
      ).editable
    ) {
      updateUiLayoutPreferences({ layerManagerOpen: true });
      return null;
    }

    const seedObjects = curBundle.objects
      .filter((o) => o.layerId === activeLayer.id)
      .map((o) => ({ ...o }));
    const seedGroups = (activeLayer.groups ?? []).map((g) => ({ ...g }));
    editingLayerIdRef.current = activeLayer.id;
    draftLayerObjectsRef.current = seedObjects;
    draftLayerGroupsRef.current = seedGroups;
    draftHistoryPastRef.current = [];
    draftHistoryFutureRef.current = [];
    setEditingLayerId(activeLayer.id);
    setDraftLayerObjects(seedObjects);
    setDraftLayerGroups(seedGroups);
    setDraftHistoryPast([]);
    setDraftHistoryFuture([]);
    return { layerId: activeLayer.id, seedObjects, seedGroups };
  }, []);

  const applyDraftSessionUpdate = useCallback(
    (
      seed: { objects: MapObject[]; groups: HorizonObjectGroup[] },
      updater: (curr: {
        objects: MapObject[];
        groups: HorizonObjectGroup[];
      }) => { objects: MapObject[]; groups: HorizonObjectGroup[] }
    ) => {
      const curEditId = editingLayerIdRef.current;
      const activeEditLayer = curEditId
        ? bundleRef.current.layers.find((l) => l.id === curEditId)
        : undefined;
      const base = {
        objects: draftLayerObjectsRef.current ?? seed.objects,
        groups:
          draftLayerGroupsRef.current ??
          seed.groups ??
          (activeEditLayer?.groups ?? []).map((g) => ({ ...g })),
      };
      const next = updater(base);
      if (next.objects !== base.objects || next.groups !== base.groups) {
        const nextPast = [...draftHistoryPastRef.current.slice(-29), base];
        draftHistoryPastRef.current = nextPast;
        draftHistoryFutureRef.current = [];
        draftLayerObjectsRef.current = next.objects;
        draftLayerGroupsRef.current = next.groups;
        setDraftHistoryPast(nextPast);
        setDraftHistoryFuture([]);
        setDraftLayerObjects(next.objects);
        setDraftLayerGroups(next.groups);
      }
    },
    []
  );

  const applyDraftObjectsUpdate = useCallback(
    (
      seedObjects: MapObject[],
      updater: (current: MapObject[]) => MapObject[],
      seedGroups?: HorizonObjectGroup[]
    ) => {
      const curEditId = editingLayerIdRef.current;
      const activeEditLayer = curEditId
        ? bundleRef.current.layers.find((l) => l.id === curEditId)
        : undefined;
      const baseGroups =
        draftLayerGroupsRef.current ??
        seedGroups ??
        (activeEditLayer?.groups ?? []).map((g) => ({ ...g }));
      const baseObjects = draftLayerObjectsRef.current ?? seedObjects;
      const nextObjects = updater(baseObjects);
      if (nextObjects !== baseObjects) {
        const nextPast = [
          ...draftHistoryPastRef.current.slice(-29),
          { objects: baseObjects, groups: baseGroups },
        ];
        draftHistoryPastRef.current = nextPast;
        draftHistoryFutureRef.current = [];
        draftLayerObjectsRef.current = nextObjects;
        setDraftHistoryPast(nextPast);
        setDraftHistoryFuture([]);
        setDraftLayerObjects(nextObjects);
        if (draftLayerGroupsRef.current === null) {
          draftLayerGroupsRef.current = baseGroups;
          setDraftLayerGroups(baseGroups);
        }
      }
    },
    []
  );

  const handleUndoDraft = useCallback(() => {
    const curEditId = editingLayerIdRef.current;
    const past = draftHistoryPastRef.current;
    if (!curEditId || past.length === 0) return;
    const previous = past[past.length - 1];
    const currentSnapshot = {
      objects: draftLayerObjectsRef.current ?? [],
      groups: draftLayerGroupsRef.current ?? [],
    };
    const nextPast = past.slice(0, -1);
    const nextFuture = [
      currentSnapshot,
      ...draftHistoryFutureRef.current.slice(0, 29),
    ];
    draftHistoryPastRef.current = nextPast;
    draftHistoryFutureRef.current = nextFuture;
    draftLayerObjectsRef.current = previous.objects;
    draftLayerGroupsRef.current = previous.groups;
    setDraftHistoryPast(nextPast);
    setDraftHistoryFuture(nextFuture);
    setDraftLayerObjects(previous.objects);
    setDraftLayerGroups(previous.groups);
  }, []);

  const handleRedoDraft = useCallback(() => {
    const curEditId = editingLayerIdRef.current;
    const future = draftHistoryFutureRef.current;
    if (!curEditId || future.length === 0) return;
    const [next, ...rest] = future;
    const currentSnapshot = {
      objects: draftLayerObjectsRef.current ?? [],
      groups: draftLayerGroupsRef.current ?? [],
    };
    const nextPast = [...draftHistoryPastRef.current.slice(-29), currentSnapshot];
    draftHistoryFutureRef.current = rest;
    draftHistoryPastRef.current = nextPast;
    draftLayerObjectsRef.current = next.objects;
    draftLayerGroupsRef.current = next.groups;
    setDraftHistoryFuture(rest);
    setDraftHistoryPast(nextPast);
    setDraftLayerObjects(next.objects);
    setDraftLayerGroups(next.groups);
  }, []);

  const handleCreateDrawingFeature = useCallback(
    (
      payload: NewDrawingFeaturePayload,
      options?: {
        targetLayerId?: string;
        seedObjects?: MapObject[];
        seedGroups?: HorizonObjectGroup[];
      }
    ): string | null => {
      let ctx: {
        layerId: string;
        seedObjects: MapObject[];
        seedGroups: HorizonObjectGroup[];
      } | null = null;

      if (
        options?.targetLayerId &&
        editingLayerIdRef.current === options.targetLayerId
      ) {
        ctx = {
          layerId: options.targetLayerId,
          seedObjects:
            options.seedObjects ?? draftLayerObjectsRef.current ?? [],
          seedGroups: options.seedGroups ?? draftLayerGroupsRef.current ?? [],
        };
      } else {
        ctx = ensureEditableDraftLayer();
      }
      if (!ctx) return null;

      const curBundle = bundleRef.current;
      const id = makeId('obj');
      const now = new Date().toISOString();
      const resolvedName = resolveOperatorDisplayName(curBundle.operatorIdentity);
      const newObj: MapObject = {
        id,
        layerId: ctx.layerId,
        name: payload.name,
        kind: payload.kind,
        lat: Number(payload.lat.toFixed(6)),
        lon: Number(payload.lon.toFixed(6)),
        groundElevationM: payload.groundElevationM,
        heightOffsetM: 0,
        notesMd: payload.notesMd ?? '',
        authorId: curBundle.operatorIdentity.uid,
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
            byUid: curBundle.operatorIdentity.uid,
            byName: resolvedName,
            coordinates: [
              Number(payload.lon.toFixed(6)),
              Number(payload.lat.toFixed(6)),
            ],
          },
        ],
        syncStatus: 'local_only',
        horizonFeatureType: payload.horizonFeatureType,
        geometryType: payload.geometryType,
        ...(payload.coordinates ? { coordinates: payload.coordinates } : {}),
        horizonStyle: payload.horizonStyle,
      };

      applyDraftObjectsUpdate(
        ctx.seedObjects,
        (curr) => [newObj, ...curr],
        ctx.seedGroups
      );
      useAppStore.getState().setSelectedObjectId(id);
      return id;
    },
    [applyDraftObjectsUpdate, ensureEditableDraftLayer]
  );

  const handleDeleteFeature = useCallback(
    (objectId: string) => {
      const curBundle = bundleRef.current;
      const curEditId = editingLayerIdRef.current;
      const curDraftObjs = draftLayerObjectsRef.current;
      const currentMode = curBundle.workspaceMode ?? 'hq_create';
      const curSelectedId = useAppStore.getState().selectedObjectId;

      if (curEditId && curDraftObjs) {
        const activeLayer = curBundle.layers.find((l) => l.id === curEditId);
        if (
          !activeLayer ||
          !getLayerEditPermission(
            activeLayer,
            curBundle.operatorIdentity.uid,
            currentMode
          ).editable
        ) {
          return;
        }
        const targetObj = curDraftObjs.find((o) => o.id === objectId);
        if (targetObj && targetObj.layerId === curEditId && !targetObj.locked) {
          applyDraftObjectsUpdate(curDraftObjs, (current) =>
            current.filter((o) => o.id !== objectId)
          );
          if (curSelectedId === objectId) {
            useAppStore.getState().setSelectedObjectId(null);
          }
          if (movingObjectId === objectId) {
            setMovingObjectId(null);
            setPickMode('idle');
          }
        }
        return;
      }

      if (curEditId) return;

      const targetObj = curBundle.objects.find((o) => o.id === objectId);
      if (!targetObj || targetObj.locked) return;
      const targetLayer = curBundle.layers.find(
        (l) => l.id === targetObj.layerId
      );
      if (
        !targetLayer ||
        !getLayerEditPermission(
          targetLayer,
          curBundle.operatorIdentity.uid,
          currentMode
        ).editable
      ) {
        return;
      }

      const seedObjects = curBundle.objects
        .filter((o) => o.layerId === targetLayer.id)
        .map((o) => ({ ...o }));
      const seedGroups = (targetLayer.groups ?? []).map((g) => ({ ...g }));
      const nextObjects = seedObjects.filter((o) => o.id !== objectId);
      const nextPast = [{ objects: seedObjects, groups: seedGroups }];
      editingLayerIdRef.current = targetLayer.id;
      draftLayerObjectsRef.current = nextObjects;
      draftLayerGroupsRef.current = seedGroups;
      draftHistoryPastRef.current = nextPast;
      draftHistoryFutureRef.current = [];
      setEditingLayerId(targetLayer.id);
      setDraftLayerObjects(nextObjects);
      setDraftLayerGroups(seedGroups);
      setDraftHistoryPast(nextPast);
      setDraftHistoryFuture([]);
      if (curSelectedId === objectId) {
        useAppStore.getState().setSelectedObjectId(null);
      }
      if (movingObjectId === objectId) {
        setMovingObjectId(null);
        setPickMode('idle');
      }
    },
    [applyDraftObjectsUpdate, movingObjectId]
  );

  const handleUpdateFeatureGeometry = useCallback(
    (
      objectId: string,
      nextCoords: number[][] | number[][][],
      nextStyle?: HorizonStyleMetadata
    ) => {
      const ctx = ensureEditableDraftLayer();
      if (!ctx) return;
      applyDraftObjectsUpdate(
        ctx.seedObjects,
        (current) =>
          current.map((obj) => {
            if (obj.id !== objectId || obj.locked) return obj;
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
          }),
        ctx.seedGroups
      );
    },
    [ensureEditableDraftLayer, applyDraftObjectsUpdate]
  );

  const handleTranslateDrawingObject = useCallback(
    (objectId: string, dLat: number, dLon: number) => {
      const curEditId = editingLayerIdRef.current;
      const curDraftObjs = draftLayerObjectsRef.current;
      if (!curEditId || !curDraftObjs) return;
      applyDraftObjectsUpdate(curDraftObjs, (curr) =>
        curr.map((o) =>
          o.id === objectId && o.layerId === curEditId && !o.locked
            ? { ...o, ...translateObjectCoordinates(o, dLat, dLon) }
            : o
        )
      );
    },
    [applyDraftObjectsUpdate]
  );

  const handleUpdateDrawingFeature = useCallback(
    (
      objectId: string,
      patch: Partial<
        Pick<
          MapObject,
          'name' | 'notesMd' | 'kind' | 'horizonStyle' | 'attachments'
        >
      >
    ) => {
      const curEditId = editingLayerIdRef.current;
      const curDraftObjs = draftLayerObjectsRef.current;
      if (!curEditId || !curDraftObjs) return;
      applyDraftObjectsUpdate(curDraftObjs, (curr) =>
        curr.map((o) =>
          o.id === objectId && o.layerId === curEditId && !o.locked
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
    [applyDraftObjectsUpdate]
  );

  const handleToggleObjectLock = useCallback(
    (objectId: string) => {
      const curEditId = editingLayerIdRef.current;
      const curDraftObjs = draftLayerObjectsRef.current;
      if (!curEditId || !curDraftObjs) return;
      applyDraftObjectsUpdate(curDraftObjs, (curr) =>
        curr.map((o) =>
          o.id === objectId && o.layerId === curEditId
            ? { ...o, locked: !o.locked }
            : o
        )
      );
    },
    [applyDraftObjectsUpdate]
  );

  const handleReorderLayerObjects = useCallback(
    (
      layerId: string,
      orderedObjectIds: string[],
      groupAssignments?: Record<string, string | undefined>
    ) => {
      const curDraftObjs = draftLayerObjectsRef.current;
      if (editingLayerIdRef.current !== layerId || !curDraftObjs) return;
      const orderIndex = new Map(orderedObjectIds.map((id, idx) => [id, idx]));
      applyDraftObjectsUpdate(curDraftObjs, (curr) => {
        const updated = curr.map((obj) => {
          if (
            groupAssignments &&
            Object.prototype.hasOwnProperty.call(groupAssignments, obj.id)
          ) {
            const nextGid = groupAssignments[obj.id];
            if (nextGid) {
              return { ...obj, horizonGroupId: nextGid };
            }
            const copy = { ...obj };
            delete copy.horizonGroupId;
            return copy;
          }
          return obj;
        });
        return [...updated].sort((a, b) => {
          const ia = orderIndex.get(a.id) ?? Number.MAX_SAFE_INTEGER;
          const ib = orderIndex.get(b.id) ?? Number.MAX_SAFE_INTEGER;
          return ia - ib;
        });
      });
    },
    [applyDraftObjectsUpdate]
  );

  const handleCreateObjectGroup = useCallback(
    (layerId: string, name: string, objectIds: string[]) => {
      const curDraftObjs = draftLayerObjectsRef.current;
      if (editingLayerIdRef.current !== layerId || !curDraftObjs) return;
      const groupId = makeId('grp');
      const idSet = new Set(objectIds);
      const targetLayer = bundleRef.current.layers.find((l) => l.id === layerId);
      const currentGroups =
        draftLayerGroupsRef.current ??
        (targetLayer?.groups ? targetLayer.groups.map((g) => ({ ...g })) : []);
      const newGroup: HorizonObjectGroup = {
        id: groupId,
        name: name.trim() || 'Group',
        collapsed: false,
        locked: false,
        visible: true,
      };
      applyDraftSessionUpdate(
        { objects: curDraftObjs, groups: currentGroups },
        (curr) => ({
          objects: curr.objects.map((o) =>
            idSet.has(o.id) ? { ...o, horizonGroupId: groupId } : o
          ),
          groups: [newGroup, ...curr.groups],
        })
      );
    },
    [applyDraftSessionUpdate]
  );

  const handleUpdateObjectGroup = useCallback(
    (layerId: string, groupId: string, patch: Partial<HorizonObjectGroup>) => {
      const curDraftObjs = draftLayerObjectsRef.current;
      if (editingLayerIdRef.current !== layerId || !curDraftObjs) return;
      const targetLayer = bundleRef.current.layers.find((l) => l.id === layerId);
      const currentGroups =
        draftLayerGroupsRef.current ??
        (targetLayer?.groups ? targetLayer.groups.map((g) => ({ ...g })) : []);
      applyDraftSessionUpdate(
        { objects: curDraftObjs, groups: currentGroups },
        (curr) => ({
          groups: curr.groups.map((g) =>
            g.id === groupId ? { ...g, ...patch } : g
          ),
          objects:
            patch.locked !== undefined
              ? curr.objects.map((o) =>
                  o.horizonGroupId === groupId ? { ...o, locked: patch.locked } : o
                )
              : curr.objects,
        })
      );
    },
    [applyDraftSessionUpdate]
  );

  const handleUngroupObjects = useCallback(
    (layerId: string, groupId: string) => {
      const curDraftObjs = draftLayerObjectsRef.current;
      if (editingLayerIdRef.current !== layerId || !curDraftObjs) return;
      const targetLayer = bundleRef.current.layers.find((l) => l.id === layerId);
      const currentGroups =
        draftLayerGroupsRef.current ??
        (targetLayer?.groups ? targetLayer.groups.map((g) => ({ ...g })) : []);
      applyDraftSessionUpdate(
        { objects: curDraftObjs, groups: currentGroups },
        (curr) => ({
          groups: curr.groups.filter((g) => g.id !== groupId),
          objects: curr.objects.map((o) => {
            if (o.horizonGroupId !== groupId) return o;
            const copy = { ...o };
            delete copy.horizonGroupId;
            return copy;
          }),
        })
      );
    },
    [applyDraftSessionUpdate]
  );

  const handleFocusObject = useCallback(
    (obj: MapObject, opts?: { flyTo?: boolean }) => {
      usePoiStore.getState().setSelectedPoiKey(null);
      useDrawingStore.getState().setActiveTool('select');
      useAppStore.getState().setSelectedObjectId(obj.id);
      if (opts?.flyTo) {
        setFlyToTarget({ lat: obj.lat, lon: obj.lon, ts: Date.now() });
      }
      if (
        canEditOrDragMapObject({
          obj,
          editingLayerId: editingLayerIdRef.current,
        })
      ) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('horizon:drawing-open-inspector'));
        }
      }
    },
    []
  );

  const handleStartMoveObject = useCallback((objectId: string) => {
    setMovingObjectId(objectId);
    setPickMode('move_object');
  }, []);

  const handleFlyToCoords = useCallback((lat: number, lon: number) => {
    setFlyToTarget({ lat, lon, ts: Date.now() });
  }, []);

  const handleUpsertPoiItem = useCallback((item: PoiItem) => {
    setBundle((prev) => {
      const mode = prev.workspaceMode ?? 'hq_create';
      const canWrite = canEditPoiScope({
        scope: item.scope,
        targetOpTeamId: item.opTeamId,
        operatorOpTeamId: prev.operatorIdentity.opTeamId,
        workspaceMode: mode,
      });
      if (!canWrite) return prev;

      const prevCatalogs = prev.poiCatalogs ?? createEmptyPoiCatalogs();
      if (item.scope === 'hq') {
        const exists = prevCatalogs.hq.some((p) => p.id === item.id);
        const nextHq = exists
          ? prevCatalogs.hq.map((p) => (p.id === item.id ? item : p))
          : [item, ...prevCatalogs.hq];
        const nextBundle: AppStateBundle = {
          ...prev,
          poiCatalogs: { ...prevCatalogs, hq: nextHq },
        };
        bundleRef.current = nextBundle;
        return nextBundle;
      }

      const teamKey = sanitizeTeamId(item.opTeamId);
      const prevTeamList = prevCatalogs.teams[teamKey] ?? [];
      const exists = prevTeamList.some((p) => p.id === item.id);
      const nextTeamList = exists
        ? prevTeamList.map((p) => (p.id === item.id ? item : p))
        : [item, ...prevTeamList];
      const nextBundle: AppStateBundle = {
        ...prev,
        poiCatalogs: {
          ...prevCatalogs,
          teams: {
            ...prevCatalogs.teams,
            [teamKey]: nextTeamList,
          },
        },
      };
      bundleRef.current = nextBundle;
      return nextBundle;
    });
  }, []);

  const handleDeletePoiItem = useCallback(
    (scope: PoiScope, opTeamId: string, poiId: string) => {
      setBundle((prev) => {
        const mode = prev.workspaceMode ?? 'hq_create';
        const canWrite = canEditPoiScope({
          scope,
          targetOpTeamId: opTeamId,
          operatorOpTeamId: prev.operatorIdentity.opTeamId,
          workspaceMode: mode,
        });
        if (!canWrite) return prev;

        const prevCatalogs = prev.poiCatalogs ?? createEmptyPoiCatalogs();
        if (scope === 'hq') {
          const nextHq = prevCatalogs.hq.filter((p) => p.id !== poiId);
          const nextBundle: AppStateBundle = {
            ...prev,
            poiCatalogs: { ...prevCatalogs, hq: nextHq },
          };
          bundleRef.current = nextBundle;
          return nextBundle;
        }

        const teamKey = sanitizeTeamId(opTeamId);
        const prevTeamList = prevCatalogs.teams[teamKey] ?? [];
        const nextTeamList = prevTeamList.filter((p) => p.id !== poiId);
        const nextTeams = { ...prevCatalogs.teams };
        if (nextTeamList.length > 0) {
          nextTeams[teamKey] = nextTeamList;
        } else {
          delete nextTeams[teamKey];
        }
        const nextBundle: AppStateBundle = {
          ...prev,
          poiCatalogs: {
            ...prevCatalogs,
            teams: nextTeams,
          },
        };
        bundleRef.current = nextBundle;
        return nextBundle;
      });
    },
    []
  );

  // Register baseline core actions via contextMenuRegistry
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    const unregisterCore = contextMenuRegistry.register(
      'core',
      (target: MapContextMenuTarget): MapContextMenuSection[] => {
        const tr = tRef.current;
        return [
          {
            id: 'map-point-actions',
            title: tr('contextMenu.mapSectionTitle'),
            actions: [
              {
                id: 'map-copy-coords',
                label: tr('contextMenu.copyCoords'),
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
          },
        ];
      },
      { scope: 'core', order: 100 }
    );
    return () => {
      unregisterCore();
    };
  }, []);

  // Mirror shared workspace state & active module into Zustand appStore
  const derivedActiveModule: AppModuleId = drawingBarOpen
    ? 'drawing'
    : drawerOpen && activeTab === 'symbols'
      ? 'symbols'
      : drawerOpen && activeTab === 'visibility'
        ? 'visibility'
        : drawerOpen && activeTab === 'workspace'
          ? 'workspace'
          : layerManagerOpen
            ? 'layers'
            : 'core';

  useEffect(() => {
    useAppStore.getState().syncWorkspaceState({
      activeModule: derivedActiveModule,
      operationId: bundle.operationId,
      objects: effectiveObjects,
      layers: effectiveLayers,
      activeLayerId: bundle.activeLayerId,
      editingLayerId,
      selectedObjectId,
      canUndo: draftHistoryPast.length > 0,
      canRedo: draftHistoryFuture.length > 0,
      workspaceMode: bundle.workspaceMode ?? 'hq_create',
      identityLocked: Boolean(bundle.identityLocked),
      operatorIdentity: bundle.operatorIdentity,
      operationManifest: bundle.operationManifest,
      poiCatalogs: bundle.poiCatalogs ?? createEmptyPoiCatalogs(),
    });
  }, [
    bundle.activeLayerId,
    bundle.identityLocked,
    bundle.operationId,
    bundle.operationManifest,
    bundle.operatorIdentity,
    bundle.poiCatalogs,
    bundle.workspaceMode,
    derivedActiveModule,
    draftHistoryFuture.length,
    draftHistoryPast.length,
    editingLayerId,
    effectiveLayers,
    effectiveObjects,
    selectedObjectId,
  ]);

  // Layer Edit Session Lifecycle (Start Edit -> Draft RAM -> Commit / Discard)
  const handleStartEditLayer = useCallback((layerId: string): boolean => {
    const curEditId = editingLayerIdRef.current;
    if (curEditId !== null && curEditId !== layerId) return false;
    const curBundle = bundleRef.current;
    const targetLayer = curBundle.layers.find((l) => l.id === layerId);
    const currentMode = curBundle.workspaceMode ?? 'hq_create';
    if (
      !targetLayer ||
      !getLayerEditPermission(
        targetLayer,
        curBundle.operatorIdentity.uid,
        currentMode
      ).editable
    ) {
      return false;
    }
    const seedObjects = curBundle.objects
      .filter((o) => o.layerId === layerId)
      .map((o) => ({ ...o }));
    const seedGroups = (targetLayer.groups ?? []).map((g) => ({ ...g }));

    editingLayerIdRef.current = layerId;
    draftLayerObjectsRef.current = seedObjects;
    draftLayerGroupsRef.current = seedGroups;
    draftHistoryPastRef.current = [];
    draftHistoryFutureRef.current = [];

    setEditingLayerId(layerId);
    setDraftLayerObjects(seedObjects);
    setDraftLayerGroups(seedGroups);
    setDraftHistoryPast([]);
    setDraftHistoryFuture([]);
    setMovingObjectId(null);

    const nextBundle = { ...curBundle, activeLayerId: layerId };
    bundleRef.current = nextBundle;
    setBundle(nextBundle);
    return true;
  }, []);

  const handleDiscardEditLayer = useCallback(() => {
    editingLayerIdRef.current = null;
    draftLayerObjectsRef.current = null;
    draftLayerGroupsRef.current = null;
    draftHistoryPastRef.current = [];
    draftHistoryFutureRef.current = [];
    setEditingLayerId(null);
    setDraftLayerObjects(null);
    setDraftLayerGroups(null);
    setDraftHistoryPast([]);
    setDraftHistoryFuture([]);
    setMovingObjectId(null);
    setPickMode((prev) => (prev === 'move_object' ? 'idle' : prev));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('horizon:drawing-reset-session'));
    }
  }, []);

  const handleCommitEditLayer = useCallback(() => {
    const targetLayerId = editingLayerIdRef.current;
    const draftSnapshot = draftLayerObjectsRef.current;
    const draftGroupsSnapshot = draftLayerGroupsRef.current;
    if (!targetLayerId || !draftSnapshot) return;

    const prev = bundleRef.current;
    const targetLayer = prev.layers.find((l) => l.id === targetLayerId);
    if (!targetLayer) return;

    const commitAt = new Date().toISOString();
    const identity = prev.operatorIdentity;
    const authorDisplayName = resolveOperatorDisplayName(identity);
    const committedLayerObjs = prev.objects.filter(
      (o) => o.layerId === targetLayerId
    );
    const committedMap = new Map(committedLayerObjs.map((o) => [o.id, o]));
    const draftIds = new Set(draftSnapshot.map((o) => o.id));

    let anyChanges = false;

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
        return {
          ...draftObj,
          authorId: identity.uid,
          authorName: authorDisplayName,
          createdAt: commitAt,
          updatedAt: commitAt,
          movedAt: [],
          deactivatedAt: draftObj.status === 'inactive' ? [commitAt] : [],
          lifecycleLog: [createdEvent],
          syncStatus: 'local_only',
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
        Boolean(prevObj.locked) !== Boolean(draftObj.locked) ||
        (prevObj.horizonGroupId ?? null) !== (draftObj.horizonGroupId ?? null) ||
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

      return {
        ...draftObj,
        updatedAt: commitAt,
        movedAt: nextMovedAt,
        deactivatedAt: nextDeactivatedAt,
        lifecycleLog: [...prevObj.lifecycleLog, ...appendedEvents],
        syncStatus: 'local_only',
      };
    });

    for (const oldObj of committedLayerObjs) {
      if (!draftIds.has(oldObj.id)) {
        anyChanges = true;
      }
    }

    const prevOrder = committedLayerObjs.map((o) => o.id);
    const nextOrder = draftSnapshot.map((o) => o.id);
    if (
      prevOrder.length !== nextOrder.length ||
      prevOrder.some((id, idx) => nextOrder[idx] !== id)
    ) {
      anyChanges = true;
    }

    const prevGroups = targetLayer.groups ?? [];
    const resolvedGroups = draftGroupsSnapshot ?? prevGroups;
    if (JSON.stringify(prevGroups) !== JSON.stringify(resolvedGroups)) {
      anyChanges = true;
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
      const nextLayerMeta: VectorLayer = {
        ...layer,
        author: nextAuthor,
      };
      if (resolvedGroups.length > 0) {
        nextLayerMeta.groups = resolvedGroups;
      } else {
        delete nextLayerMeta.groups;
      }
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

    let autoPushJob: {
      operationId: string;
      layerId: string;
      layerRelativePath: string;
      content: string;
      contentHash: string;
    } | null = null;

    const activeCfg = prev.syncConfig ?? syncConfig;
    if (
      anyChanges &&
      committedUpdatedLayer &&
      activeCfg.autoSyncOnCommit &&
      browserOnline &&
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

    const nextBundle: AppStateBundle = {
      ...prev,
      identityLocked: true,
      layers: updatedLayers,
      objects: nextObjects,
    };
    bundleRef.current = nextBundle;
    setBundle(nextBundle);

    editingLayerIdRef.current = null;
    draftLayerObjectsRef.current = null;
    draftLayerGroupsRef.current = null;
    draftHistoryPastRef.current = [];
    draftHistoryFutureRef.current = [];
    setEditingLayerId(null);
    setDraftLayerObjects(null);
    setDraftLayerGroups(null);
    setDraftHistoryPast([]);
    setDraftHistoryFuture([]);
    setMovingObjectId(null);
    setPickMode((prevMode) => (prevMode === 'move_object' ? 'idle' : prevMode));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('horizon:drawing-reset-session'));
    }

    // Immediate single-layer auto-sync if enabled
    if (autoPushJob) {
      const job = autoPushJob;
      syncService.googleDrive
        .pushSingleLayer({
          operationId: job.operationId,
          layerRelativePath: job.layerRelativePath,
          content: job.content,
          targetFolderId: activeCfg.googleDriveFolderId,
          operationFolderId: activeCfg.googleDriveOperationFolderId,
          networkMode: browserOnline ? 'online_hub' : 'offgrid',
        })
        .then((res) => {
          if (res.ok) {
            setBundle((prevState) => ({
              ...prevState,
              layers: prevState.layers.map((l) =>
                l.id === job.layerId ? { ...l, lastSyncedHash: job.contentHash } : l
              ),
              syncConfig: {
                ...(prevState.syncConfig ?? syncConfig),
                status: 'synced',
                lastSyncedAt: new Date().toISOString(),
              },
            }));
          }
        });
    }
  }, [browserOnline, syncConfig]);

  const handleMoveObjectCoords = useCallback(
    (objectId: string, lat: number, lon: number, elevM: number) => {
      const curEditId = editingLayerIdRef.current;
      const curDraftObjs = draftLayerObjectsRef.current;
      if (!curEditId || !curDraftObjs) return;
      applyDraftObjectsUpdate(curDraftObjs, (prev) =>
        prev.map((o) =>
          o.id === objectId && o.layerId === curEditId && !o.locked
            ? {
                ...o,
                lat: Number(lat.toFixed(6)),
                lon: Number(lon.toFixed(6)),
                groundElevationM: elevM,
              }
            : o
        )
      );
      useAppStore.getState().setSelectedObjectId(objectId);
      setMovingObjectId(null);
      setPickMode((prev) => (prev === 'move_object' ? 'idle' : prev));
    },
    [applyDraftObjectsUpdate]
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
    (name: string, layerCat?: string): string | null => {
      const trimmed = name.trim();
      const layerCatSource = (layerCat ?? trimmed).trim();
      if (!trimmed && !layerCatSource) return null;
      const now = new Date().toISOString();
      const id = makeId('layer');
      const prev = bundleRef.current;
      const curEditId = editingLayerIdRef.current;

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
        locked: curEditId !== null,
        revision: 1,
        contentHash: computeLayerContentHash(layerMeta, []),
        lastSyncedHash: null,
        updatedAt: now,
      };
      const nextBundle: AppStateBundle = {
        ...prev,
        identityLocked: true,
        activeLayerId: id,
        layers: [...prev.layers, nextLayer],
      };
      bundleRef.current = nextBundle;
      setBundle(nextBundle);

      if (curEditId === null) {
        editingLayerIdRef.current = id;
        draftLayerObjectsRef.current = [];
        draftLayerGroupsRef.current = [];
        draftHistoryPastRef.current = [];
        draftHistoryFutureRef.current = [];
        setEditingLayerId(id);
        setDraftLayerObjects([]);
        setDraftLayerGroups([]);
        setDraftHistoryPast([]);
        setDraftHistoryFuture([]);
      }
      return id;
    },
    []
  );

  const handleQuickCreateOwnLayer = useCallback((): string | null => {
    const cur = bundleRef.current;
    const opTeam = resolveOperatorOpTeam(
      cur.operationManifest,
      cur.operatorIdentity.opTeamId,
      cur.workspaceMode ?? 'hq_create'
    );
    const defaultLayerCat =
      opTeam.allowedLayerCats[0] ??
      cur.operationManifest.layerCats[0] ??
      'obserwacja';
    return handleCreateLayer(`${opTeam.name} · ${defaultLayerCat}`, defaultLayerCat);
  }, [handleCreateLayer]);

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
            ...(parsed.groups && parsed.groups.length > 0
              ? { groups: parsed.groups }
              : {}),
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

  const handleDeleteLayer = useCallback((layerId: string): { ok: boolean } => {
    const curBundle = bundleRef.current;
    const targetLayer = curBundle.layers.find((l) => l.id === layerId);
    const currentMode = curBundle.workspaceMode ?? 'hq_create';
    if (
      !targetLayer ||
      !getLayerEditPermission(
        targetLayer,
        curBundle.operatorIdentity.uid,
        currentMode
      ).editable
    ) {
      return { ok: false };
    }
    if (curBundle.layers.length === 0) {
      return { ok: false };
    }
    if (editingLayerIdRef.current === layerId) {
      editingLayerIdRef.current = null;
      draftLayerObjectsRef.current = null;
      draftLayerGroupsRef.current = null;
      draftHistoryPastRef.current = [];
      draftHistoryFutureRef.current = [];
      setEditingLayerId(null);
      setDraftLayerObjects(null);
      setDraftLayerGroups(null);
      setDraftHistoryPast([]);
      setDraftHistoryFuture([]);
      setMovingObjectId(null);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('horizon:drawing-reset-session'));
      }
    }
    setBundle((prev) => {
      if (prev.layers.length === 0) return prev;
      const remainingLayers = prev.layers.filter((l) => l.id !== layerId);
      const nextActiveId =
        prev.activeLayerId === layerId
          ? remainingLayers[0]?.id ?? ''
          : prev.activeLayerId;
      const nextBundle = {
        ...prev,
        activeLayerId: nextActiveId,
        layers: remainingLayers,
        objects: prev.objects.filter((o) => o.layerId !== layerId),
      };
      bundleRef.current = nextBundle;
      return nextBundle;
    });
    return { ok: true };
  }, []);

  // Bridge workspace mutation commands to Zustand appStore for modules/layers & modules/drawing
  const commandsImplRef = useRef<WorkspaceCommandHandlers | null>(null);
  useEffect(() => {
    commandsImplRef.current = {
      selectActiveLayer: handleSelectActiveLayer,
      toggleLayerVisibility: handleToggleLayerVisibility,
      startEditLayer: handleStartEditLayer,
      commitEditLayer: handleCommitEditLayer,
      discardEditLayer: handleDiscardEditLayer,
      undoDraft: handleUndoDraft,
      redoDraft: handleRedoDraft,
      createLayer: handleCreateLayer,
      quickCreateOwnLayer: handleQuickCreateOwnLayer,
      importLayerGeoJson: handleImportLayerGeoJson,
      exportLayerGeoJson: handleExportLayerGeoJson,
      deleteLayer: handleDeleteLayer,
      ensureEditableDraftLayer,
      createDrawingFeature: handleCreateDrawingFeature,
      updateDrawingFeature: handleUpdateDrawingFeature,
      translateDrawingObject: handleTranslateDrawingObject,
      updateFeatureGeometry: handleUpdateFeatureGeometry,
      deleteFeature: handleDeleteFeature,
      toggleObjectLock: handleToggleObjectLock,
      reorderLayerObjects: handleReorderLayerObjects,
      createObjectGroup: handleCreateObjectGroup,
      updateObjectGroup: handleUpdateObjectGroup,
      ungroupObjects: handleUngroupObjects,
      focusObject: handleFocusObject,
      startMoveObject: handleStartMoveObject,
      flyToCoords: handleFlyToCoords,
      upsertPoiItem: handleUpsertPoiItem,
      deletePoiItem: handleDeletePoiItem,
    };
  }, [
    handleSelectActiveLayer,
    handleToggleLayerVisibility,
    handleStartEditLayer,
    handleCommitEditLayer,
    handleDiscardEditLayer,
    handleUndoDraft,
    handleRedoDraft,
    handleCreateLayer,
    handleQuickCreateOwnLayer,
    handleImportLayerGeoJson,
    handleExportLayerGeoJson,
    handleDeleteLayer,
    ensureEditableDraftLayer,
    handleCreateDrawingFeature,
    handleUpdateDrawingFeature,
    handleTranslateDrawingObject,
    handleUpdateFeatureGeometry,
    handleDeleteFeature,
    handleToggleObjectLock,
    handleReorderLayerObjects,
    handleCreateObjectGroup,
    handleUpdateObjectGroup,
    handleUngroupObjects,
    handleFocusObject,
    handleStartMoveObject,
    handleFlyToCoords,
    handleUpsertPoiItem,
    handleDeletePoiItem,
  ]);

  const stableWorkspaceCommands = useMemo<WorkspaceCommandHandlers>(
    () => ({
      selectActiveLayer: (...args) =>
        commandsImplRef.current?.selectActiveLayer(...args),
      toggleLayerVisibility: (...args) =>
        commandsImplRef.current?.toggleLayerVisibility(...args),
      startEditLayer: (...args) =>
        commandsImplRef.current?.startEditLayer(...args) ?? false,
      commitEditLayer: () => commandsImplRef.current?.commitEditLayer(),
      discardEditLayer: () => commandsImplRef.current?.discardEditLayer(),
      undoDraft: () => commandsImplRef.current?.undoDraft(),
      redoDraft: () => commandsImplRef.current?.redoDraft(),
      createLayer: (...args) =>
        commandsImplRef.current?.createLayer(...args) ?? null,
      quickCreateOwnLayer: () =>
        commandsImplRef.current?.quickCreateOwnLayer() ?? null,
      importLayerGeoJson: (...args) =>
        commandsImplRef.current?.importLayerGeoJson(...args) ?? { ok: false },
      exportLayerGeoJson: (...args) =>
        commandsImplRef.current?.exportLayerGeoJson(...args),
      deleteLayer: (...args) =>
        commandsImplRef.current?.deleteLayer(...args) ?? { ok: false },
      ensureEditableDraftLayer: () =>
        commandsImplRef.current?.ensureEditableDraftLayer() ?? null,
      createDrawingFeature: (...args) =>
        commandsImplRef.current?.createDrawingFeature(...args) ?? null,
      updateDrawingFeature: (...args) =>
        commandsImplRef.current?.updateDrawingFeature(...args),
      translateDrawingObject: (...args) =>
        commandsImplRef.current?.translateDrawingObject(...args),
      updateFeatureGeometry: (...args) =>
        commandsImplRef.current?.updateFeatureGeometry(...args),
      deleteFeature: (...args) =>
        commandsImplRef.current?.deleteFeature(...args),
      toggleObjectLock: (...args) =>
        commandsImplRef.current?.toggleObjectLock(...args),
      reorderLayerObjects: (...args) =>
        commandsImplRef.current?.reorderLayerObjects(...args),
      createObjectGroup: (...args) =>
        commandsImplRef.current?.createObjectGroup(...args),
      updateObjectGroup: (...args) =>
        commandsImplRef.current?.updateObjectGroup(...args),
      ungroupObjects: (...args) =>
        commandsImplRef.current?.ungroupObjects(...args),
      focusObject: (...args) => commandsImplRef.current?.focusObject(...args),
      startMoveObject: (...args) =>
        commandsImplRef.current?.startMoveObject(...args),
      flyToCoords: (...args) =>
        commandsImplRef.current?.flyToCoords(...args),
      upsertPoiItem: (...args) =>
        commandsImplRef.current?.upsertPoiItem(...args),
      deletePoiItem: (...args) =>
        commandsImplRef.current?.deletePoiItem(...args),
    }),
    []
  );

  useEffect(() => {
    useAppStore.getState().setWorkspaceCommands(stableWorkspaceCommands);
  }, [stableWorkspaceCommands]);

  const handleConnectDiskFolder = useCallback(async () => {
    const res = await syncService.diskFolder.pickDirectory();
    if (!res.supported || res.cancelled || !res.handle) return;
    diskHandleRef.current = res.handle;
    setConnectedFolderName(res.directoryName);
    setLastDiskSyncAt(null);
  }, []);

  const handleSaveWorkspaceToDisk = useCallback(async (): Promise<{
    ok: boolean;
    count?: number;
  }> => {
    const result = await syncService.diskFolder.saveWorkspace({
      handle: diskHandleRef.current,
      virtualWorkspaceRoot,
    });
    if (!result.ok) return { ok: false };
    if (result.syncedAt) {
      setLastDiskSyncAt(result.syncedAt);
    }
    setBundle((prev) => ({
      ...prev,
      layers: prev.layers.map((layer) => ({
        ...layer,
        lastSyncedHash: layer.contentHash,
      })),
    }));
    return { ok: true, count: result.count };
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
      const res = await syncService.googleDrive.syncWorkspace({
        bundle,
        syncConfig,
        uiLayout,
        theme,
        fontPreset,
        locale,
        connectedFolderName,
        lastDiskSyncAt,
        editingLayerId,
      });

      if (res.offline) {
        return {
          ok: false,
          count: 0,
          pulledCount: 0,
          error: t('sync.offlineError'),
        };
      }

      if (res.nextSyncConfig) {
        setSyncConfig(res.nextSyncConfig);
      }
      if (res.nextBundle) {
        setBundle(res.nextBundle);
      }

      return {
        ok: res.ok,
        count: res.count,
        pulledCount: res.pulledCount,
        error: res.error,
      };
    } catch (err) {
      return {
        ok: false,
        count: 0,
        error: err instanceof Error ? err.message : t('sync.statusError'),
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
    t,
    theme,
    uiLayout,
  ]);

  // Periodic background synchronization timer (1 min / 5 min / 10 min)
  const periodicMinutes = (bundle.syncConfig ?? syncConfig).periodicSyncIntervalMin ?? 0;
  const activeBackend = (bundle.syncConfig ?? syncConfig).backend;
  const isGoogleConnected = (bundle.syncConfig ?? syncConfig).googleDriveConnected;
  useEffect(() => {
    if (
      !hydrated ||
      periodicMinutes === 0 ||
      !browserOnline ||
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
    browserOnline,
    handleSyncWorkspaceToBackend,
    hydrated,
    isGoogleConnected,
    periodicMinutes,
  ]);

  const handleCreateHqOperation = useCallback(
    (params: { operationId: string; operationName: string; cleanStart: boolean }) => {
      setMovingObjectId(null);
      setPickMode('idle');
      draftHistoryPastRef.current = [];
      draftHistoryFutureRef.current = [];
      setDraftHistoryPast([]);
      setDraftHistoryFuture([]);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('horizon:drawing-reset-session'));
      }

      if (params.cleanStart) {
        const nextCleanBundle = createCleanHqOperationBundle({
          operationId: params.operationId,
          operationName: params.operationName,
          prevBundle: bundle,
        });
        bundleRef.current = nextCleanBundle;
        setBundle(nextCleanBundle);
        window.dispatchEvent(new CustomEvent('horizon:reset-ephemeral'));
        editingLayerIdRef.current = nextCleanBundle.activeLayerId;
        draftLayerObjectsRef.current = [];
        draftLayerGroupsRef.current = [];
        setEditingLayerId(nextCleanBundle.activeLayerId);
        setDraftLayerObjects([]);
        setDraftLayerGroups([]);
        useAppStore.getState().setSelectedObjectId(null);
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
      const targetGroups =
        targetLayerId && existingHqLayer?.groups
          ? existingHqLayer.groups.map((g) => ({ ...g }))
          : targetLayerId
            ? []
            : null;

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

      editingLayerIdRef.current = targetLayerId || null;
      draftLayerObjectsRef.current = targetLayerId ? targetObjs : null;
      draftLayerGroupsRef.current = targetGroups;
      setEditingLayerId(targetLayerId || null);
      setDraftLayerObjects(targetLayerId ? targetObjs : null);
      setDraftLayerGroups(targetGroups);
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
      editingLayerIdRef.current = null;
      draftLayerObjectsRef.current = null;
      draftLayerGroupsRef.current = null;
      draftHistoryPastRef.current = [];
      draftHistoryFutureRef.current = [];
      setEditingLayerId(null);
      setDraftLayerObjects(null);
      setDraftLayerGroups(null);
      setDraftHistoryPast([]);
      setDraftHistoryFuture([]);
      setMovingObjectId(null);
      setPickMode('idle');
      window.dispatchEvent(new CustomEvent('horizon:reset-ephemeral'));
      window.dispatchEvent(new CustomEvent('horizon:drawing-reset-session'));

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
        const merged = syncService.operation.mergePulled({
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
    const res = await syncService.diskFolder.loadLayersFromDirectory({
      handle: diskHandleRef.current,
      prevBundle: bundleRef.current,
    });
    if (!res.ok) return { ok: false, count: 0 };
    if (res.nextBundle) {
      bundleRef.current = res.nextBundle;
      setBundle(res.nextBundle);
    }
    return { ok: true, count: res.count };
  }, []);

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
      editingLayerIdRef.current = null;
      draftLayerObjectsRef.current = null;
      draftLayerGroupsRef.current = null;
      draftHistoryPastRef.current = [];
      draftHistoryFutureRef.current = [];
      setEditingLayerId(null);
      setDraftLayerObjects(null);
      setDraftLayerGroups(null);
      setDraftHistoryPast([]);
      setDraftHistoryFuture([]);
      setMovingObjectId(null);
      bundleRef.current = parsed;
      setBundle(parsed);
      window.dispatchEvent(new CustomEvent('horizon:reset-ephemeral'));
      window.dispatchEvent(new CustomEvent('horizon:drawing-reset-session'));
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }, []);

  const handleResetDemo = useCallback(async () => {
    await syncService.browserState.clear();
    clearAllPersonalFavorites();
    const fresh = createDefaultStateBundle();
    editingLayerIdRef.current = null;
    draftLayerObjectsRef.current = null;
    draftLayerGroupsRef.current = null;
    draftHistoryPastRef.current = [];
    draftHistoryFutureRef.current = [];
    setEditingLayerId(null);
    setDraftLayerObjects(null);
    setDraftLayerGroups(null);
    setDraftHistoryPast([]);
    setDraftHistoryFuture([]);
    setMovingObjectId(null);
    setPickMode('idle');
    bundleRef.current = fresh;
    setBundle(fresh);
    window.dispatchEvent(new CustomEvent('horizon:reset-ephemeral'));
    window.dispatchEvent(new CustomEvent('horizon:drawing-reset-session'));
    useAppStore.getState().setSelectedObjectId(null);
    setFlyToTarget({
      lat: 49.4235,
      lon: 20.9035,
      ts: Date.now(),
    });
    setModeModalOpen(true);
  }, []);

  const handleSelectPanelFromRail = useCallback((panelId: SidebarPanelId) => {
    setActiveExternalLeftId(null);
    updateUiLayoutPreferences((prev) => {
      if (prev.drawerOpen && prev.activeTab === panelId) {
        return { ...prev, drawerOpen: false };
      }
      return { ...prev, activeTab: panelId, drawerOpen: true };
    });
  }, []);

  const handleToggleDesktopExternalPlugin = useCallback((plugin: HorizonPlugin) => {
    if (!isExternalPluginId(plugin.id)) return;
    const extId = plugin.id;
    const placement = plugin.placement?.desktop ?? 'left_drawer';

    if (placement === 'floating') {
      setOpenExternalFloatingIds((prev) =>
        prev.includes(extId) ? prev.filter((id) => id !== extId) : [...prev, extId]
      );
      return;
    }

    if (placement === 'bottom_tray') {
      setActiveExternalBottomId((prev) => {
        const next = prev === extId ? null : extId;
        if (next) {
          updateUiLayoutPreferences((layout) =>
            layout.losTrayOpen ? { ...layout, losTrayOpen: false } : layout
          );
        }
        return next;
      });
      return;
    }

    // Default desktop placement: left_drawer
    setActiveExternalLeftId((prev) => {
      const next = prev === extId ? null : extId;
      if (next) {
        updateUiLayoutPreferences((layout) =>
          layout.drawerOpen ? { ...layout, drawerOpen: false } : layout
        );
      }
      return next;
    });
  }, []);

  const handleToggleMobileExternalPlugin = useCallback((plugin: HorizonPlugin) => {
    if (!isExternalPluginId(plugin.id)) return;
    const extId: ExternalPluginId = plugin.id;
    const side: MobileDrawerSide =
      plugin.placement?.mobile === 'left_drawer' ? 'left' : 'right';
    setOptionsModalOpen(false);
    setMobileMapMenuOpen(false);
    setMobileDrawer((prev) =>
      prev && prev.side === side && prev.panelId === extId
        ? null
        : { side, panelId: extId }
    );
  }, []);

  const renderSidebarPanel = (panelId: SidebarPanelId | ExternalPluginId) => {
    switch (panelId) {
      case 'visibility':
        if (
          disabledModules.includes('visibility') &&
          disabledModules.includes('los')
        ) {
          return null;
        }
        return <ObservationToolsPanel />;
      case 'symbols':
        return <SymbolLibraryPanel />;
      case 'workspace':
        return (
          <WorkspaceTreePanel
            rootNode={virtualWorkspaceRoot}
            operationId={bundle.operationId}
            workspaceMode={bundle.workspaceMode ?? 'hq_create'}
            diskPickerSupported={hydrated && syncService.diskFolder.isPickerSupported()}
            connectedFolderName={connectedFolderName}
            lastDiskSyncAt={lastDiskSyncAt}
            onConnectFolder={handleConnectDiskFolder}
            onSaveToDisk={handleSaveWorkspaceToDisk}
            onLoadLayersFromDisk={handleLoadLayersFromDisk}
            onOpenHqConfig={() => setHqModalOpen(true)}
            onImportJson={handleImportJson}
            onResetDemo={handleResetDemo}
          />
        );
      default: {
        if (disabledModules.includes(panelId as AppModuleId)) return null;
        const plugin = pluginRegistry.get(panelId as AppModuleId);
        const PanelComp = plugin?.PanelComponent;
        return PanelComp ? <PanelComp /> : null;
      }
    }
  };

  const activeSidebarPanel = drawerOpen ? renderSidebarPanel(activeTab) : null;
  const losTrayPlugin = !disabledModules.includes('los')
    ? pluginRegistry.get('los')
    : undefined;
  const LosTrayComp = losTrayPlugin?.BottomTrayComponent;

  const resolvedOpTeamId = resolveOperatorOpTeam(
    bundle.operationManifest,
    bundle.operatorIdentity.opTeamId,
    bundle.workspaceMode ?? 'hq_create'
  ).id;

  const isDriveConnectedNotice =
    browserOnline &&
    (bundle.syncConfig ?? syncConfig).backend === 'google_drive' &&
    (bundle.syncConfig ?? syncConfig).googleDriveConnected;

  const handleTriggerMobileSlot = useCallback(
    (slot: MobileRailSlotDefinition) => {
      setMobileMapMenuOpen(false);
      switch (slot.action.type) {
        case 'drawer': {
          const { side, panelId } = slot.action;
          setOptionsModalOpen(false);
          setMobileDrawer((prev) =>
            prev && prev.side === side && prev.panelId === panelId
              ? null
              : { side, panelId }
          );
          break;
        }
        case 'toggle_layers':
          updateUiLayoutPreferences((prev) => ({
            ...prev,
            layerManagerOpen: !prev.layerManagerOpen,
          }));
          break;
        case 'toggle_poi':
          updateUiLayoutPreferences((prev) => ({
            ...prev,
            poiPanelOpen: !prev.poiPanelOpen,
          }));
          break;
        case 'toggle_drawing':
          toggleDrawingBar();
          break;
        case 'toggle_grid':
          updateUiLayoutPreferences((prev) => ({
            ...prev,
            gridPanelOpen: !prev.gridPanelOpen,
          }));
          break;
        case 'toggle_los':
          updateUiLayoutPreferences((prev) => ({
            ...prev,
            losTrayOpen: !prev.losTrayOpen,
          }));
          break;
        case 'center_map':
          setFlyToTarget({
            lat: 49.4235,
            lon: 20.9035,
            ts: Date.now(),
          });
          break;
      }
    },
    [toggleDrawingBar]
  );

  const renderMobileDrawerBody = () => {
    if (!effectiveMobileDrawer) return null;
    if (effectiveMobileDrawer.panelId === 'systemActions') {
      return (
        <MobileSystemActionsPanel
          workspaceMode={bundle.workspaceMode ?? 'hq_create'}
          operationName={bundle.operationName}
          operatorDisplayName={bundle.operatorIdentity.displayName}
          opTeamId={resolvedOpTeamId}
          syncConfig={bundle.syncConfig ?? syncConfig}
          isOffline={!browserOnline}
          devToolsOpen={devToolsOpen}
          onExportJson={handleExportJson}
          onOpenChangelog={() => setChangelogOpen(true)}
          onOpenModeModal={() => setModeModalOpen(true)}
          onOpenSyncModal={() => setSyncModalOpen(true)}
          onOpenIdentityModal={() => setIdentityModalOpen((prev) => !prev)}
          onToggleDevTools={
            disabledModules.includes('devTools')
              ? undefined
              : handleToggleDevTools
          }
          onCloseDrawer={() => setMobileDrawer(null)}
        />
      );
    }
    return renderSidebarPanel(effectiveMobileDrawer.panelId);
  };

  const renderMobileMapPanel = () => {
    const active = mobileMapActiveItem;
    if (!active || active.panelKind !== 'direct') return null;
    if (active.id === 'pmtiles') {
      return (
        <PmtilesFloatingPanel
          open
          embedded
          onClose={() => setMobileMapMenuOpen(false)}
          map={null}
          portalHost={null}
        />
      );
    }
    const plugin = registeredPlugins.find((p) => p.id === active.id);
    const PanelComp = plugin?.PanelComponent;
    if (!PanelComp) return null;
    return (
      <div className="flex-1 min-h-0 overflow-y-auto">
        <PanelComp />
      </div>
    );
  };

  return (
    <div className="h-[100dvh] w-screen overflow-hidden bg-[var(--canvas-bg)] text-[var(--text-primary)] flex flex-col">
      {!isMobileShell && (
        <TopHeader
          workspaceMode={bundle.workspaceMode ?? 'hq_create'}
          operationName={bundle.operationName}
          operatorDisplayName={bundle.operatorIdentity.displayName}
          opTeamId={resolvedOpTeamId}
          syncConfig={bundle.syncConfig ?? syncConfig}
          isOffline={!browserOnline}
          modeModalOpen={modeModalOpen}
          syncModalOpen={syncModalOpen}
          identityModalOpen={identityModalOpen}
          devToolsOpen={devToolsOpen}
          onExportJson={handleExportJson}
          onOpenChangelog={() => setChangelogOpen(true)}
          onOpenModeModal={() => setModeModalOpen(true)}
          onOpenSyncModal={() => setSyncModalOpen(true)}
          onOpenIdentityModal={() => setIdentityModalOpen((prev) => !prev)}
          onToggleDevTools={
            disabledModules.includes('devTools')
              ? undefined
              : handleToggleDevTools
          }
        />
      )}

      <main className="flex-1 min-h-0 flex flex-row">
        {/* Leftmost Vertical Navigation Rail (Desktop vs Mobile) */}
        {isMobileShell ? (
          <MobileLeftRail
            activeDrawerSide={effectiveMobileDrawer?.side ?? null}
            activeDrawerPanel={effectiveMobileDrawer?.panelId ?? null}
            layerManagerOpen={layerManagerOpen}
            poiPanelOpen={poiPanelOpen}
            drawingBarOpen={drawingBarOpen}
            gridPanelOpen={gridPanelOpen}
            losTrayOpen={losTrayOpen}
            optionsOpen={optionsModalOpen}
            mapMenuOpen={mobileMapMenuOpen}
            showSlotIndices={showMobileDevIndices}
            hasSyncNotice={isDriveConnectedNotice}
            onTriggerBrand={() => {
              setOptionsModalOpen(false);
              setMobileMapMenuOpen(false);
              setMobileDrawer((prev) =>
                prev ? null : { side: 'left', panelId: 'systemActions' }
              );
            }}
            onTriggerSlot={handleTriggerMobileSlot}
            onToggleSystemMenu={() => {
              setOptionsModalOpen(false);
              setMobileMapMenuOpen(false);
              setMobileDrawer((prev) =>
                prev?.side === 'left' && prev.panelId === 'systemActions'
                  ? null
                  : { side: 'left', panelId: 'systemActions' }
              );
            }}
            onOpenOptions={() =>
              setOptionsModalOpen((prev) => {
                const next = !prev;
                if (next) {
                  setMobileDrawer(null);
                  setMobileMapMenuOpen(false);
                }
                return next;
              })
            }
            onToggleMapMenu={() => {
              const nextOpen = !mobileMapMenuOpen;
              setOptionsModalOpen(false);
              setMobileDrawer(null);
              if (
                nextOpen &&
                (!mobileMapActiveId ||
                  !mobileMapMenuItems.some((item) => item.id === mobileMapActiveId))
              ) {
                setMobileMapActiveId(mobileMapMenuItems[0]?.id ?? null);
              }
              setMobileMapMenuOpen(nextOpen);
            }}
            externalPlugins={mobileRailExternalPlugins}
            onToggleExternalPlugin={handleToggleMobileExternalPlugin}
          />
        ) : (
          <ActivityRail
            panels={LEFT_RAIL_PANELS}
            activePanel={activeTab}
            drawerOpen={drawerOpen && !effectiveExternalLeftPlugin}
            layerManagerOpen={layerManagerOpen}
            onToggleLayerManager={() =>
              updateUiLayoutPreferences((prev) => ({
                ...prev,
                layerManagerOpen: !prev.layerManagerOpen,
              }))
            }
            poiPanelOpen={poiPanelOpen}
            onTogglePoiPanel={() =>
              updateUiLayoutPreferences((prev) => ({
                ...prev,
                poiPanelOpen: !prev.poiPanelOpen,
              }))
            }
            drawingBarOpen={drawingBarOpen}
            onToggleDrawingBar={toggleDrawingBar}
            onSelectPanel={handleSelectPanelFromRail}
            onCenterArea={() => {
              setFlyToTarget({
                lat: 49.4235,
                lon: 20.9035,
                ts: Date.now(),
              });
            }}
            losTrayOpen={losTrayOpen}
            onToggleLosTray={() => {
              setActiveExternalBottomId(null);
              updateUiLayoutPreferences((prev) => ({
                ...prev,
                losTrayOpen: !prev.losTrayOpen,
              }));
            }}
            gridPanelOpen={gridPanelOpen}
            onToggleGridPanel={() =>
              updateUiLayoutPreferences((prev) => ({
                ...prev,
                gridPanelOpen: !prev.gridPanelOpen,
              }))
            }
            optionsOpen={optionsModalOpen}
            onOpenOptions={() => setOptionsModalOpen((prev) => !prev)}
            externalPlugins={enabledExternalPanelPlugins}
            activeExternalLeftId={effectiveExternalLeftPlugin?.id ?? null}
            openExternalFloatingIds={effectiveExternalFloatingPlugins.map((p) => p.id)}
            activeExternalBottomId={effectiveExternalBottomPlugin?.id ?? null}
            onToggleExternalPlugin={handleToggleDesktopExternalPlugin}
          />
        )}

        {/* Workspace Content Area: Optional Desktop Side Drawer + Shared Map Stage */}
        <div className="flex-1 min-w-0 min-h-0 flex flex-col lg:flex-row">
          {!isMobileShell &&
            ((drawerOpen && activeSidebarPanel) || effectiveExternalLeftPlugin) && (
              <aside
                data-slot-id="left_rail"
                className={`w-full ${
                  !effectiveExternalLeftPlugin && activeTab === 'workspace'
                    ? 'lg:w-[460px] xl:w-[500px]'
                    : 'lg:w-[390px] xl:w-[410px]'
                } relative z-20 shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)] bg-[var(--surface-primary)] flex flex-col min-h-0 max-h-[55vh] lg:max-h-none`}
              >
                {effectiveExternalLeftPlugin ? (
                  <motion.div
                    key={effectiveExternalLeftPlugin.id}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                    className="flex-1 min-h-0 flex flex-col"
                  >
                    <div className="h-10 shrink-0 px-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
                      <div className="min-w-0 flex items-baseline gap-1.5">
                        <span className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
                          {resolvePluginTitle(effectiveExternalLeftPlugin, locale, t)}
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)] shrink-0">
                          · {t('options.plugins.externalTag')}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveExternalLeftId(null)}
                        aria-label={t('app.closeLabel')}
                        className="w-8 h-8 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex-1 min-h-0 overflow-y-auto">
                      <ErrorBoundary
                        key={effectiveExternalLeftPlugin.id}
                        moduleId={effectiveExternalLeftPlugin.id}
                      >
                        {effectiveExternalLeftPlugin.PanelComponent && (
                          <effectiveExternalLeftPlugin.PanelComponent />
                        )}
                      </ErrorBoundary>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key={activeTab}
                    initial={{ opacity: 0, y: 3 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
                    className="flex-1 min-h-0 flex flex-col"
                  >
                    <ErrorBoundary key={activeTab} moduleId={activeTab}>
                      {activeSidebarPanel}
                    </ErrorBoundary>
                  </motion.div>
                )}
              </aside>
            )}

          {/* Right Workspace Column: main_stage + bottom_tray */}
          <section className="flex-1 min-w-0 min-h-0 flex flex-col">
            <div
              data-slot-id="main_stage"
              className="relative flex-1 min-h-0 flex flex-col overflow-hidden isolate z-0"
            >
              <MapViewport
                objects={visibleObjects}
                editingLayerId={editingLayerId}
                movingObjectId={movingObjectId}
                pickMode={pickMode}
                onChangePickMode={handleChangePickMode}
                pluginPickHint={pluginPickMeta?.hint ?? null}
                onPickedPluginCoords={(lat, lon, elevM) => {
                  const meta = pluginPickMetaRef.current;
                  if (meta?.eventName) {
                    window.dispatchEvent(
                      new CustomEvent(meta.eventName, {
                        detail: { lat, lon, elevM },
                      })
                    );
                  }
                }}
                basemapMode={basemapMode}
                onChangeBasemapMode={setBasemapMode}
                onMoveObjectCoords={handleMoveObjectCoords}
                onSelectObject={(obj) => handleFocusObject(obj)}
                onEmptyMapClick={handleEmptyMapClick}
                onChangeMapCamera={handleChangeMapCamera}
                onOpenContextMenu={
                  isMobileShell
                    ? (target) => setMobileRadialTarget(target)
                    : undefined
                }
                flyToTarget={flyToTarget}
                drawingActive={activeDrawingTool !== 'select'}
                mobileMode={isMobileShell}
                contextMenuSlot={
                  isMobileShell ? (
                    <MobileRadialContextMenu
                      target={effectiveMobileRadialTarget}
                      shape={radialMenuShape}
                      showDevIndices={showMobileDevIndices}
                      onSelectShape={setRadialMenuShape}
                      onSelectMockOption={({ option }) => {
                        setMobileRadialToast(
                          t('mobileShell.radialMockupTriggered')
                            .replace('{code}', option.code)
                            .replace('{label}', t(option.labelKey))
                        );
                      }}
                      onClose={() => setMobileRadialTarget(null)}
                    />
                  ) : undefined
                }
                renderOverlaySlot={(slotCtx) => (
                  <>
                    <ErrorBoundary moduleId="grid" compact>
                      <GridModule
                        map={slotCtx.map}
                        mapLoaded={slotCtx.mapLoaded}
                        basemapMode={slotCtx.basemapMode}
                        panelOpen={gridPanelOpen}
                        onClosePanel={() =>
                          updateUiLayoutPreferences({ gridPanelOpen: false })
                        }
                        floatingPanelHost={mainStageOverlayHost}
                      />
                    </ErrorBoundary>
                    <ErrorBoundary moduleId="drawing" compact>
                      <MapDrawingModule
                        map={slotCtx.map}
                        mapLoaded={slotCtx.mapLoaded}
                        basemapMode={slotCtx.basemapMode}
                        suppressInteractions={slotCtx.suppressInteractions}
                      />
                    </ErrorBoundary>
                    {registeredPlugins.map((p) => {
                      if (disabledModules.includes(p.id)) return null;
                      const OverlayComp = p.MapOverlayComponent;
                      if (!OverlayComp) return null;
                      return (
                        <ErrorBoundary key={p.id} moduleId={p.id} compact>
                          <OverlayComp
                            map={slotCtx.map}
                            mapLoaded={slotCtx.mapLoaded}
                            basemapMode={slotCtx.basemapMode}
                            suppressInteractions={
                              slotCtx.suppressInteractions ||
                              (p.id === 'weather' && activeDrawingTool !== 'select')
                            }
                            isOffgrid={!browserOnline}
                            topRightControlHost={slotCtx.topRightControlHost}
                            bottomLeftControlHost={slotCtx.bottomLeftControlHost}
                            floatingPanelHost={mainStageOverlayHost}
                          />
                        </ErrorBoundary>
                      );
                    })}
                  </>
                )}
              />

              {layerManagerOpen && (
                <ErrorBoundary moduleId="layers">
                  <LayerManagerModule />
                </ErrorBoundary>
              )}

              {poiPanelOpen && !disabledModules.includes('poi') && (
                <ErrorBoundary moduleId="poi">
                  <PoiFloatingPanel
                    drawerOpen={
                      isMobileShell
                        ? effectiveMobileDrawer?.side === 'left'
                        : drawerOpen
                    }
                    layerManagerOpen={layerManagerOpen}
                  />
                </ErrorBoundary>
              )}

              {/* Mobile Shell Overlay Drawers, Right Edge Trigger & Mockup Feedback */}
              {isMobileShell && (
                <>
                  <MobileRightEdgeTrigger
                    visible={!effectiveMobileDrawer}
                    onOpenRightDrawer={() => {
                      setMobileMapMenuOpen(false);
                      setMobileDrawer({
                        side: 'right',
                        panelId: MOBILE_RIGHT_DRAWER_DEFAULT_PANEL,
                      });
                    }}
                  />
                  <MobileSideDrawerHost
                    side={effectiveMobileDrawer?.side ?? null}
                    panelId={effectiveMobileDrawer?.panelId ?? null}
                    onClose={() => setMobileDrawer(null)}
                  >
                    <ErrorBoundary
                      key={effectiveMobileDrawer?.panelId ?? 'mobile-drawer'}
                      moduleId={effectiveMobileDrawer?.panelId ?? 'workspace'}
                    >
                      {renderMobileDrawerBody()}
                    </ErrorBoundary>
                  </MobileSideDrawerHost>
                  {optionsModalOpen && (
                    <MobileOptionsDrawer
                      open={optionsModalOpen}
                      onClose={() => setOptionsModalOpen(false)}
                    />
                  )}
                  {mobileMapMenuOpen && (
                    <MobileMapMenuDrawer
                      open={mobileMapMenuOpen}
                      entries={mobileMapMenuItems}
                      activeId={mobileMapActiveItem?.id ?? null}
                      onSelect={setMobileMapActiveId}
                      portalMode={mobileMapActiveItem?.panelKind === 'portal'}
                      panelHostRef={setMobileMapPanelHost}
                      onClose={() => setMobileMapMenuOpen(false)}
                    >
                      {renderMobileMapPanel()}
                    </MobileMapMenuDrawer>
                  )}

                  {mobileRadialToast && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 z-[48] px-3 py-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-mono text-xs shadow-[var(--shadow-popover)] whitespace-nowrap"
                    >
                      {mobileRadialToast}
                    </div>
                  )}
                </>
              )}

              {/* Desktop Floating Windows for External Runtime Plugins */}
              {!isMobileShell && effectiveExternalFloatingPlugins.length > 0 && (
                <div className="pointer-events-none absolute top-3 right-3 bottom-3 z-[26] flex flex-col items-end gap-2.5 max-w-[calc(100%-24px)] overflow-y-auto">
                  {effectiveExternalFloatingPlugins.map((plugin) => {
                    const PanelComp = plugin.PanelComponent;
                    if (!PanelComp) return null;
                    return (
                      <section
                        key={plugin.id}
                        data-slot-id="external_floating_panel"
                        data-external-plugin-id={plugin.id}
                        aria-label={resolvePluginTitle(plugin, locale, t)}
                        className="pointer-events-auto w-[330px] max-w-full max-h-[calc(100%-12px)] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden shrink-0"
                      >
                        <div className="h-9 shrink-0 px-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
                          <div className="min-w-0 flex items-baseline gap-1.5">
                            <span className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
                              {resolvePluginTitle(plugin, locale, t)}
                            </span>
                            <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)] shrink-0">
                              · {t('options.plugins.externalTag')}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setOpenExternalFloatingIds((prev) =>
                                prev.filter((id) => id !== plugin.id)
                              )
                            }
                            aria-label={t('app.closeLabel')}
                            className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex-1 min-h-0 overflow-y-auto">
                          <ErrorBoundary moduleId={plugin.id} compact>
                            <PanelComp />
                          </ErrorBoundary>
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}

              {/* SDK Notification Toast */}
              {sdkToast && (
                <div
                  role="status"
                  aria-live="polite"
                  className={`pointer-events-auto absolute bottom-3 left-1/2 -translate-x-1/2 z-[49] max-w-[min(420px,calc(100%-24px))] px-3 py-2 rounded-[6px] border bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-popover)] flex items-center gap-2.5 text-xs ${
                    sdkToast.level === 'success'
                      ? 'border-[var(--status-clear)]'
                      : sdkToast.level === 'error'
                        ? 'border-[var(--status-blocked)]'
                        : sdkToast.level === 'warning'
                          ? 'border-[var(--status-warning)]'
                          : 'border-[var(--border-strong)]'
                  }`}
                >
                  <span className="font-mono text-xs leading-snug break-words">
                    {sdkToast.message}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSdkToast(null)}
                    aria-label={t('app.closeLabel')}
                    className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div
                ref={setMainStageOverlayHost}
                className="pointer-events-none absolute inset-0 z-[24]"
              />
            </div>

            {losTrayOpen && LosTrayComp && (
              <div
                data-slot-id="bottom_tray"
                className="h-[188px] shrink-0 border-t border-[var(--border-subtle)]"
              >
                <ErrorBoundary moduleId="los" compact>
                  <LosTrayComp />
                </ErrorBoundary>
              </div>
            )}

            {!isMobileShell &&
              !losTrayOpen &&
              effectiveExternalBottomPlugin &&
              effectiveExternalBottomPlugin.PanelComponent && (
                <div
                  data-slot-id="bottom_tray"
                  data-external-plugin-id={effectiveExternalBottomPlugin.id}
                  className="h-[210px] shrink-0 border-t border-[var(--border-subtle)] bg-[var(--surface-primary)] flex flex-col"
                >
                  <div className="h-8 shrink-0 px-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-baseline gap-1.5">
                      <span className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
                        {resolvePluginTitle(effectiveExternalBottomPlugin, locale, t)}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)] shrink-0">
                        · {t('options.plugins.externalTag')}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveExternalBottomId(null)}
                      aria-label={t('app.closeLabel')}
                      className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex-1 min-h-0 overflow-y-auto">
                    <ErrorBoundary
                      moduleId={effectiveExternalBottomPlugin.id}
                      compact
                    >
                      <effectiveExternalBottomPlugin.PanelComponent />
                    </ErrorBoundary>
                  </div>
                </div>
              )}
          </section>
        </div>
      </main>

      {hqModalOpen && (
        <OperationManifestModal
          open={hqModalOpen}
          manifest={bundle.operationManifest}
          roster={bundle.operationRoster}
          onClose={() => setHqModalOpen(false)}
          onSaveManifest={handleUpdateOperationManifest}
        />
      )}
      {modeModalOpen && (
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
      )}
      {identityModalOpen && (
        <OperatorIdentityModal
          open={identityModalOpen}
          onClose={() => setIdentityModalOpen(false)}
          workspaceMode={bundle.workspaceMode ?? 'hq_create'}
          identityLocked={Boolean(bundle.identityLocked)}
          operatorIdentity={bundle.operatorIdentity}
          operationManifest={bundle.operationManifest}
          onUpdateOperatorIdentity={handleUpdateOperatorIdentity}
        />
      )}
      {changelogOpen && (
        <ChangelogModal open={changelogOpen} onClose={() => setChangelogOpen(false)} />
      )}
      {!isMobileShell && optionsModalOpen && (
        <OptionsModal
          open={optionsModalOpen}
          onClose={() => setOptionsModalOpen(false)}
        />
      )}
      {syncModalOpen && (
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
      )}
      <ErrorBoundary moduleId="layers" compact>
        <TargetLayerPickerModal />
      </ErrorBoundary>
    </div>
  );
}
