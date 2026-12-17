'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import {
  isExternalPluginId,
  useAppStore,
  type ExternalPluginId,
  type MapContextSnapshot,
} from '@/lib/store/appStore';
import type { DevicePositionSnapshot } from '@/lib/grid/types';
import {
  pluginRegistry,
  type HorizonPlugin,
  type LocalizedPluginTitle,
  type PluginDesktopPlacement,
  type PluginMobilePlacement,
  type PluginPlacement,
} from '@/lib/plugins/pluginRegistry';
import {
  registerContextMenuActions,
  unregisterContextMenuActions,
  type ContextMenuActionsFactory,
} from '@/ui/contextMenuRegistry';
import type { Locale, MapObject, OperatorIdentity } from '@/lib/types/domain';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import { APP_VERSION } from '@/lib/version';

export const HORYZONT_SDK_VERSION = '1.0.0';
export const SDK_FLY_TO_EVENT = 'horizon:sdk-fly-to';
export const SDK_NOTIFY_EVENT = 'horizon:sdk-notify';
export const SDK_OPEN_PLUGIN_PANEL_EVENT = 'horizon:sdk-open-plugin-panel';

function toMapObjectSnapshot(obj: MapObject): HoryzontMapObjectSnapshot {
  return {
    id: obj.id,
    layerId: obj.layerId,
    kind: obj.kind,
    name: obj.name,
    lat: obj.lat,
    lon: obj.lon,
    groundElevationM: obj.groundElevationM,
    heightOffsetM: obj.heightOffsetM,
    status: obj.status,
    horizonFeatureType: obj.horizonFeatureType,
  };
}

export type SdkThemeMode = 'light' | 'dark';
export type SdkShellMode = 'desktop' | 'mobile';
export type SdkNotifyLevel = 'info' | 'success' | 'warning' | 'error';

export interface HoryzontSdkEnvironment {
  locale: Locale;
  theme: SdkThemeMode;
  shellMode: SdkShellMode;
  appVersion: string;
}

export interface HoryzontPluginStorage {
  get: <T = unknown>(key: string, fallback: T) => T;
  set: <T = unknown>(key: string, value: T) => boolean;
  remove: (key: string) => void;
  keys: () => string[];
  clear: () => void;
}

export interface ExternalRuntimePluginDefinition {
  id: string;
  name: string;
  version: string;
  title?: LocalizedPluginTitle;
  iconName?: string;
  order?: number;
  placement?: PluginPlacement;
  PanelComponent?: React.ComponentType<{ sdk: HoryzontHostSdk }>;
  MapOverlayComponent?: React.ComponentType<{
    sdk: HoryzontHostSdk;
    map: any;
    mapLoaded: boolean;
    basemapMode: 'osm' | 'dark';
    suppressInteractions?: boolean;
    isOffgrid?: boolean;
  }>;
  HeaderControlComponent?: React.ComponentType<{
    sdk: HoryzontHostSdk;
    variant: 'header' | 'mobileMenu';
    onAction?: () => void;
  }>;
  init?: (sdk: HoryzontHostSdk) => void;
  destroy?: () => void;
}

export interface HoryzontMapObjectSnapshot {
  id: string;
  layerId: string;
  kind: string;
  name: string;
  lat: number;
  lon: number;
  groundElevationM: number;
  heightOffsetM: number;
  status: string;
  horizonFeatureType?: string;
}

export interface HoryzontOperatorIdentitySnapshot {
  uid: string;
  displayName: string;
}

export interface HoryzontEmbeddedPanelState {
  host: HTMLElement | null;
  activePluginId: string | null;
}

let embeddedPanelState: HoryzontEmbeddedPanelState = {
  host: null,
  activePluginId: null,
};
const embeddedPanelStateListeners = new Set<
  (state: HoryzontEmbeddedPanelState) => void
>();

export function setHoryzontEmbeddedPanelState(
  host: HTMLElement | null,
  activePluginId: string | null
): void {
  if (
    embeddedPanelState.host === host &&
    embeddedPanelState.activePluginId === activePluginId
  ) {
    return;
  }
  embeddedPanelState = { host, activePluginId };
  for (const listener of embeddedPanelStateListeners) {
    try {
      listener(embeddedPanelState);
    } catch {
      // Isolate callback errors
    }
  }
}

export function getHoryzontEmbeddedPanelState(): HoryzontEmbeddedPanelState {
  return embeddedPanelState;
}

export function subscribeHoryzontEmbeddedPanelState(
  listener: (state: HoryzontEmbeddedPanelState) => void
): () => void {
  embeddedPanelStateListeners.add(listener);
  return () => {
    embeddedPanelStateListeners.delete(listener);
  };
}

function toOperatorIdentitySnapshot(
  identity: OperatorIdentity
): HoryzontOperatorIdentitySnapshot {
  return { uid: identity.uid, displayName: identity.displayName };
}

export type HoryzontMapContextPatch = Partial<
  Pick<
    MapContextSnapshot,
    | 'observer'
    | 'virtualObserver'
    | 'analysisOriginMode'
    | 'viewshedActive'
    | 'losStatus'
  >
>;

export type HoryzontMapPickMode =
  | 'idle'
  | 'pick_observer'
  | 'pick_virtual_observer'
  | 'pick_target';

export interface HoryzontHostSdk {
  readonly sdkVersion: string;
  readonly React: typeof React;
  readonly createElement: typeof React.createElement;
  registerPlugin: (definition: ExternalRuntimePluginDefinition) => boolean;
  unregisterPlugin: (pluginId: string) => void;
  getMapContext: () => MapContextSnapshot;
  subscribeMapContext: (cb: (ctx: MapContextSnapshot) => void) => () => void;
  updateMapContext: (patch: HoryzontMapContextPatch) => void;
  getObjects: () => HoryzontMapObjectSnapshot[];
  subscribeObjects: (
    cb: (objects: HoryzontMapObjectSnapshot[]) => void
  ) => () => void;
  readonly elevation: {
    readonly id: string;
    prefetchArea: (
      lat: number,
      lon: number,
      radiusM: number
    ) => Promise<'terrarium_live' | 'terrarium_cache' | 'synthetic_fallback'>;
    getElevationSync: (
      lat: number,
      lon: number
    ) => { elevationM: number; source: 'terrarium_live' | 'terrarium_cache' | 'synthetic_fallback' };
    getElevation: (
      lat: number,
      lon: number
    ) => Promise<{ elevationM: number; source: 'terrarium_live' | 'terrarium_cache' | 'synthetic_fallback' }>;
  };
  getOperatorIdentity: () => HoryzontOperatorIdentitySnapshot;
  subscribeOperatorIdentity: (
    cb: (identity: HoryzontOperatorIdentitySnapshot) => void
  ) => () => void;
  getDevicePosition: () => DevicePositionSnapshot | null;
  subscribeDevicePosition: (
    cb: (pos: DevicePositionSnapshot | null) => void
  ) => () => void;
  flyTo: (lat: number, lon: number, zoom?: number) => void;
  requestMapPick: (
    mode: HoryzontMapPickMode,
    options?: { onlyIfMode?: HoryzontMapPickMode }
  ) => void;
  openPluginPanel: (pluginId: string) => void;
  subscribePanelOpenRequest: (
    pluginId: string,
    handler: () => void
  ) => () => void;
  getEmbeddedPanelState: () => HoryzontEmbeddedPanelState;
  subscribeEmbeddedPanelState: (
    cb: (state: HoryzontEmbeddedPanelState) => void
  ) => () => void;
  createPortal: typeof createPortal;
  getEnvironment: () => HoryzontSdkEnvironment;
  subscribeEnvironment: (cb: (env: HoryzontSdkEnvironment) => void) => () => void;
  registerContextMenuAction: (
    pluginId: string,
    actions: ContextMenuActionsFactory,
    options?: { scope?: 'module' | 'overlay'; order?: number }
  ) => () => void;
  createStorage: (pluginId: string) => HoryzontPluginStorage;
  notify: (message: string, level?: SdkNotifyLevel) => void;
}

export interface SdkFlyToEventDetail {
  lat: number;
  lon: number;
  zoom?: number;
}

export interface SdkNotifyEventDetail {
  id: string;
  message: string;
  level: SdkNotifyLevel;
  timestamp: number;
}

declare global {
  interface Window {
    __HORYZONT_SDK__?: HoryzontHostSdk;
  }
}

const VALID_DESKTOP_PLACEMENTS = new Set<PluginDesktopPlacement>([
  'left_drawer',
  'floating',
  'bottom_tray',
]);
const VALID_MOBILE_PLACEMENTS = new Set<PluginMobilePlacement>([
  'left_drawer',
  'right_drawer',
]);

let currentEnvironment: HoryzontSdkEnvironment = {
  locale: 'pl',
  theme: 'light',
  shellMode: 'desktop',
  appVersion: APP_VERSION,
};

const envListeners = new Set<(env: HoryzontSdkEnvironment) => void>();
const pluginContextMenuKeys = new Map<string, Set<string>>();

function notifyEnvListeners(): void {
  const snapshot: HoryzontSdkEnvironment = { ...currentEnvironment };
  for (const listener of envListeners) {
    try {
      listener(snapshot);
    } catch {
      // Keep host isolated from external subscriber errors
    }
  }
}

export function updateHoryzontSdkEnvironment(
  patch: Partial<Pick<HoryzontSdkEnvironment, 'locale' | 'theme' | 'shellMode'>>
): void {
  let changed = false;
  if (patch.locale && patch.locale !== currentEnvironment.locale) {
    currentEnvironment = { ...currentEnvironment, locale: patch.locale };
    changed = true;
  }
  if (patch.theme && patch.theme !== currentEnvironment.theme) {
    currentEnvironment = { ...currentEnvironment, theme: patch.theme };
    changed = true;
  }
  if (patch.shellMode && patch.shellMode !== currentEnvironment.shellMode) {
    currentEnvironment = { ...currentEnvironment, shellMode: patch.shellMode };
    changed = true;
  }
  if (changed) {
    notifyEnvListeners();
  }
}

function sanitizePlacement(placement?: PluginPlacement): Required<PluginPlacement> {
  const desktop: PluginDesktopPlacement =
    placement?.desktop && VALID_DESKTOP_PLACEMENTS.has(placement.desktop)
      ? placement.desktop
      : 'left_drawer';
  const mobile: PluginMobilePlacement =
    placement?.mobile && VALID_MOBILE_PLACEMENTS.has(placement.mobile)
      ? placement.mobile
      : 'right_drawer';
  return { desktop, mobile };
}

function createNamespacedStorage(pluginId: string): HoryzontPluginStorage {
  const safeId = pluginId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const prefix = `horyzont_ext_${safeId}_v1:`;

  return {
    get<T = unknown>(key: string, fallback: T): T {
      if (typeof window === 'undefined' || !key) return fallback;
      try {
        const raw = window.localStorage.getItem(`${prefix}${key}`);
        if (raw === null) return fallback;
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    set<T = unknown>(key: string, value: T): boolean {
      if (typeof window === 'undefined' || !key) return false;
      try {
        window.localStorage.setItem(`${prefix}${key}`, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    },
    remove(key: string): void {
      if (typeof window === 'undefined' || !key) return;
      try {
        window.localStorage.removeItem(`${prefix}${key}`);
      } catch {
        // Ignore storage restrictions
      }
    },
    keys(): string[] {
      if (typeof window === 'undefined') return [];
      try {
        const result: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const fullKey = window.localStorage.key(i);
          if (fullKey && fullKey.startsWith(prefix)) {
            result.push(fullKey.slice(prefix.length));
          }
        }
        return result;
      } catch {
        return [];
      }
    },
    clear(): void {
      if (typeof window === 'undefined') return;
      try {
        const toRemove: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const fullKey = window.localStorage.key(i);
          if (fullKey && fullKey.startsWith(prefix)) {
            toRemove.push(fullKey);
          }
        }
        for (const k of toRemove) {
          window.localStorage.removeItem(k);
        }
      } catch {
        // Ignore storage restrictions
      }
    },
  };
}

let hostSdkSingleton: HoryzontHostSdk | null = null;

function createHostSdk(): HoryzontHostSdk {
  const sdk: HoryzontHostSdk = {
    sdkVersion: HORYZONT_SDK_VERSION,
    React,
    createElement: React.createElement,

    registerPlugin(definition: ExternalRuntimePluginDefinition): boolean {
      if (!definition || typeof definition !== 'object') {
        console.warn('[Horyzont SDK] Ignored invalid plugin definition.');
        return false;
      }
      if (typeof definition.id !== 'string' || !isExternalPluginId(definition.id)) {
        console.warn(
          `[Horyzont SDK] External plugin id "${String(definition.id)}" must start with "ext-" (alphanumeric/dash/underscore).`
        );
        return false;
      }
      if (typeof definition.name !== 'string' || !definition.name.trim()) {
        console.warn(`[Horyzont SDK] External plugin "${definition.id}" is missing a valid name.`);
        return false;
      }
      if (typeof definition.version !== 'string' || !definition.version.trim()) {
        console.warn(`[Horyzont SDK] External plugin "${definition.id}" is missing a valid version.`);
        return false;
      }

      const externalId: ExternalPluginId = definition.id;
      const placement = sanitizePlacement(definition.placement);

      // Re-register cleanly if hot-reloaded in dev
      if (pluginRegistry.get(externalId)) {
        sdk.unregisterPlugin(externalId);
      }

      const RawPanel = definition.PanelComponent;
      const WrappedPanel: HorizonPlugin['PanelComponent'] = RawPanel
        ? function ExternalPluginPanelWrapper() {
            return React.createElement(RawPanel, { sdk });
          }
        : undefined;

      const RawOverlay = definition.MapOverlayComponent;
      const WrappedOverlay: HorizonPlugin['MapOverlayComponent'] = RawOverlay
        ? function ExternalPluginOverlayWrapper(props) {
            return React.createElement(RawOverlay, {
              sdk,
              map: props.map,
              mapLoaded: props.mapLoaded,
              basemapMode: props.basemapMode,
              suppressInteractions: props.suppressInteractions,
              isOffgrid: props.isOffgrid,
            });
          }
        : undefined;

      const RawHeaderControl = definition.HeaderControlComponent;
      const WrappedHeaderControl: HorizonPlugin['HeaderControlComponent'] = RawHeaderControl
        ? function ExternalPluginHeaderControlWrapper(props) {
            return React.createElement(RawHeaderControl, {
              sdk,
              variant: props.variant,
              onAction: props.onAction,
            });
          }
        : undefined;

      const hostPlugin: HorizonPlugin = {
        id: externalId,
        name: definition.name.trim(),
        version: definition.version.trim(),
        isExternal: true,
        title: definition.title ?? definition.name.trim(),
        placement,
        panelId: WrappedPanel ? externalId : undefined,
        order: typeof definition.order === 'number' ? definition.order : 100,
        iconName: definition.iconName ?? 'puzzle',
        PanelComponent: WrappedPanel,
        MapOverlayComponent: WrappedOverlay,
        HeaderControlComponent: WrappedHeaderControl,
        init: definition.init ? () => definition.init?.(sdk) : undefined,
        destroy: definition.destroy,
      };

      pluginRegistry.register(hostPlugin);
      return true;
    },

    unregisterPlugin(pluginId: string): void {
      if (!isExternalPluginId(pluginId)) return;
      const menuKeys = pluginContextMenuKeys.get(pluginId);
      if (menuKeys) {
        for (const key of menuKeys) {
          unregisterContextMenuActions(key);
        }
        pluginContextMenuKeys.delete(pluginId);
      }
      pluginRegistry.unregister(pluginId);
    },

    getMapContext(): MapContextSnapshot {
      return useAppStore.getState().mapContext;
    },

    subscribeMapContext(cb: (ctx: MapContextSnapshot) => void): () => void {
      let last = useAppStore.getState().mapContext;
      return useAppStore.subscribe((state) => {
        if (state.mapContext !== last) {
          last = state.mapContext;
          try {
            cb(last);
          } catch {
            // Isolate callback errors
          }
        }
      });
    },

    updateMapContext(patch: HoryzontMapContextPatch): void {
      if (!patch || typeof patch !== 'object') return;
      const safe: Partial<MapContextSnapshot> = {};
      if (patch.observer) {
        safe.observer = {
          observerObjectId: patch.observer.observerObjectId ?? null,
          lat: patch.observer.lat,
          lon: patch.observer.lon,
          groundElevationM: patch.observer.groundElevationM,
          humanHeightM: patch.observer.humanHeightM,
          postureOffsetM: patch.observer.postureOffsetM,
          targetHeightM: patch.observer.targetHeightM,
          earthCurvature: patch.observer.earthCurvature,
        };
      }
      if (patch.virtualObserver) {
        safe.virtualObserver = {
          observerObjectId: patch.virtualObserver.observerObjectId ?? null,
          lat: patch.virtualObserver.lat,
          lon: patch.virtualObserver.lon,
          groundElevationM: patch.virtualObserver.groundElevationM,
          humanHeightM: patch.virtualObserver.humanHeightM,
          postureOffsetM: patch.virtualObserver.postureOffsetM,
          targetHeightM: patch.virtualObserver.targetHeightM,
          earthCurvature: patch.virtualObserver.earthCurvature,
        };
      }
      if (
        patch.analysisOriginMode === 'observer' ||
        patch.analysisOriginMode === 'virtual'
      ) {
        safe.analysisOriginMode = patch.analysisOriginMode;
      }
      if (typeof patch.viewshedActive === 'boolean') {
        safe.viewshedActive = patch.viewshedActive;
      }
      if (
        patch.losStatus === 'clear' ||
        patch.losStatus === 'blocked' ||
        patch.losStatus === null
      ) {
        safe.losStatus = patch.losStatus;
      }
      if (Object.keys(safe).length > 0) {
        useAppStore.getState().setMapContext(safe);
      }
    },

    getObjects(): HoryzontMapObjectSnapshot[] {
      return useAppStore.getState().objects.map(toMapObjectSnapshot);
    },

    subscribeObjects(
      cb: (objects: HoryzontMapObjectSnapshot[]) => void
    ): () => void {
      let last = useAppStore.getState().objects;
      return useAppStore.subscribe((state) => {
        if (state.objects !== last) {
          last = state.objects;
          try {
            cb(last.map(toMapObjectSnapshot));
          } catch {
            // Isolate callback errors
          }
        }
      });
    },

    elevation: {
      id: sharedElevationProvider.id,
      prefetchArea: (lat, lon, radiusM) =>
        sharedElevationProvider.prefetchArea(lat, lon, radiusM),
      getElevationSync: (lat, lon) =>
        sharedElevationProvider.getElevationSync(lat, lon),
      getElevation: (lat, lon) => sharedElevationProvider.getElevation(lat, lon),
    },

    getOperatorIdentity(): HoryzontOperatorIdentitySnapshot {
      return toOperatorIdentitySnapshot(useAppStore.getState().operatorIdentity);
    },

    subscribeOperatorIdentity(
      cb: (identity: HoryzontOperatorIdentitySnapshot) => void
    ): () => void {
      let last = useAppStore.getState().operatorIdentity;
      return useAppStore.subscribe((state) => {
        if (state.operatorIdentity !== last) {
          last = state.operatorIdentity;
          try {
            cb(toOperatorIdentitySnapshot(last));
          } catch {
            // Isolate callback errors
          }
        }
      });
    },

    getDevicePosition(): DevicePositionSnapshot | null {
      return useAppStore.getState().devicePosition;
    },

    subscribeDevicePosition(
      cb: (pos: DevicePositionSnapshot | null) => void
    ): () => void {
      let last = useAppStore.getState().devicePosition;
      return useAppStore.subscribe((state) => {
        if (state.devicePosition !== last) {
          last = state.devicePosition;
          try {
            cb(last);
          } catch {
            // Isolate callback errors
          }
        }
      });
    },

    flyTo(lat: number, lon: number, zoom?: number): void {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
      if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return;
      const safeZoom =
        typeof zoom === 'number' && Number.isFinite(zoom)
          ? Math.min(20, Math.max(2, zoom))
          : undefined;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent<SdkFlyToEventDetail>(SDK_FLY_TO_EVENT, {
            detail: { lat, lon, zoom: safeZoom },
          })
        );
      } else {
        useAppStore.getState().workspaceCommands.flyToCoords(lat, lon);
      }
    },

    requestMapPick(
      mode: HoryzontMapPickMode,
      options?: { onlyIfMode?: HoryzontMapPickMode }
    ): void {
      if (typeof window === 'undefined') return;
      const validModes: HoryzontMapPickMode[] = [
        'idle',
        'pick_observer',
        'pick_virtual_observer',
        'pick_target',
      ];
      if (!validModes.includes(mode)) return;
      const detail: Record<string, unknown> = { mode };
      if (options?.onlyIfMode && validModes.includes(options.onlyIfMode)) {
        detail.onlyIfMode = options.onlyIfMode;
      }
      window.dispatchEvent(
        new CustomEvent('horizon:request-pick-mode', { detail })
      );
    },

    openPluginPanel(pluginId: string): void {
      if (!isExternalPluginId(pluginId)) return;
      if (typeof window === 'undefined') return;
      window.dispatchEvent(
        new CustomEvent(SDK_OPEN_PLUGIN_PANEL_EVENT, {
          detail: { pluginId },
        })
      );
    },

    subscribePanelOpenRequest(
      pluginId: string,
      handler: () => void
    ): () => void {
      if (!isExternalPluginId(pluginId) || typeof handler !== 'function') {
        return () => {};
      }
      if (typeof window === 'undefined') return () => {};
      const listener = (ev: Event) => {
        const detail = (ev as CustomEvent<{ pluginId?: string }>).detail;
        if (detail?.pluginId !== pluginId) return;
        try {
          handler();
        } catch {
          // Isolate callback errors
        }
      };
      window.addEventListener(SDK_OPEN_PLUGIN_PANEL_EVENT, listener);
      return () =>
        window.removeEventListener(SDK_OPEN_PLUGIN_PANEL_EVENT, listener);
    },

    getEmbeddedPanelState(): HoryzontEmbeddedPanelState {
      return { ...embeddedPanelState };
    },

    subscribeEmbeddedPanelState(
      cb: (state: HoryzontEmbeddedPanelState) => void
    ): () => void {
      embeddedPanelStateListeners.add(cb);
      return () => {
        embeddedPanelStateListeners.delete(cb);
      };
    },

    createPortal,

    getEnvironment(): HoryzontSdkEnvironment {
      return { ...currentEnvironment };
    },

    subscribeEnvironment(cb: (env: HoryzontSdkEnvironment) => void): () => void {
      envListeners.add(cb);
      return () => {
        envListeners.delete(cb);
      };
    },

    registerContextMenuAction(
      pluginId: string,
      actions: ContextMenuActionsFactory,
      options?: { scope?: 'module' | 'overlay'; order?: number }
    ): () => void {
      if (!isExternalPluginId(pluginId)) return () => {};
      const key = `${pluginId}:menu:${options?.scope ?? 'overlay'}`;
      let set = pluginContextMenuKeys.get(pluginId);
      if (!set) {
        set = new Set<string>();
        pluginContextMenuKeys.set(pluginId, set);
      }
      set.add(key);

      const dispose = registerContextMenuActions(key, actions, {
        scope: options?.scope ?? 'overlay',
        order: options?.order ?? 60,
      });
      return () => {
        dispose();
        pluginContextMenuKeys.get(pluginId)?.delete(key);
      };
    },

    createStorage(pluginId: string): HoryzontPluginStorage {
      return createNamespacedStorage(pluginId);
    },

    notify(message: string, level: SdkNotifyLevel = 'info'): void {
      if (typeof window === 'undefined') return;
      const trimmed = String(message ?? '').trim();
      if (!trimmed) return;
      const safeLevel: SdkNotifyLevel =
        level === 'success' || level === 'warning' || level === 'error'
          ? level
          : 'info';
      window.dispatchEvent(
        new CustomEvent<SdkNotifyEventDetail>(SDK_NOTIFY_EVENT, {
          detail: {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            message: trimmed.slice(0, 240),
            level: safeLevel,
            timestamp: Date.now(),
          },
        })
      );
    },
  };

  return sdk;
}

export function initHoryzontSdkBridge(): HoryzontHostSdk | null {
  if (typeof window === 'undefined') return null;
  if (!hostSdkSingleton) {
    hostSdkSingleton = createHostSdk();
  }
  window.__HORYZONT_SDK__ = hostSdkSingleton;
  return hostSdkSingleton;
}
