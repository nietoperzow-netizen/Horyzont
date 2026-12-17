import type * as React from 'react';

export type HoryzontLocale = 'pl' | 'en';
export type HoryzontThemeMode = 'light' | 'dark';
export type HoryzontShellMode = 'desktop' | 'mobile';
export type HoryzontNotifyLevel = 'info' | 'success' | 'warning' | 'error';

export type HoryzontDesktopPlacement = 'left_drawer' | 'floating' | 'bottom_tray';
export type HoryzontMobilePlacement = 'left_drawer' | 'right_drawer';

export type HoryzontPluginIconName =
  | 'activity'
  | 'anchor'
  | 'bell'
  | 'compass'
  | 'crosshair'
  | 'database'
  | 'eye'
  | 'file-text'
  | 'flag'
  | 'folder'
  | 'gauge'
  | 'globe'
  | 'layers'
  | 'map-pin'
  | 'navigation'
  | 'puzzle'
  | 'radar'
  | 'radio'
  | 'route'
  | 'satellite'
  | 'shield'
  | 'sliders'
  | 'terminal'
  | 'wrench';

export interface HoryzontPluginPlacement {
  desktop?: HoryzontDesktopPlacement;
  mobile?: HoryzontMobilePlacement;
}

export type HoryzontLocalizedTitle = string | { pl: string; en: string };

export interface HoryzontObserverSnapshot {
  observerObjectId: string | null;
  lat: number;
  lon: number;
  groundElevationM: number;
  humanHeightM: number;
  postureOffsetM: number;
  targetHeightM: number;
  earthCurvature: boolean;
}

export interface HoryzontMapContextSnapshot {
  lat: number;
  lon: number;
  elevM: number;
  zoom: number;
  basemapMode: 'osm' | 'dark';
  observer: HoryzontObserverSnapshot;
  analysisOriginMode: 'observer' | 'virtual';
  virtualObserver: HoryzontObserverSnapshot;
  viewshedActive: boolean;
  losStatus: 'clear' | 'blocked' | null;
  updatedAt: number;
}

export type HoryzontMapContextPatch = Partial<
  Pick<
    HoryzontMapContextSnapshot,
    | 'observer'
    | 'virtualObserver'
    | 'analysisOriginMode'
    | 'viewshedActive'
    | 'losStatus'
  >
>;

export type HoryzontElevationSourceMode =
  | 'terrarium_live'
  | 'terrarium_cache'
  | 'synthetic_fallback';

export interface HoryzontElevationSample {
  elevationM: number;
  source: HoryzontElevationSourceMode;
}

export interface HoryzontElevationApi {
  readonly id: string;
  prefetchArea: (
    lat: number,
    lon: number,
    radiusM: number
  ) => Promise<HoryzontElevationSourceMode>;
  getElevationSync: (lat: number, lon: number) => HoryzontElevationSample;
  getElevation: (lat: number, lon: number) => Promise<HoryzontElevationSample>;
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

export type HoryzontMapPickMode =
  | 'idle'
  | 'pick_observer'
  | 'pick_virtual_observer'
  | 'pick_target';

export interface HoryzontEmbeddedPanelState {
  /** DOM container rendered in the mobile Map menu second column, if open. */
  host: HTMLElement | null;
  /** Plugin id whose panel should be embedded into `host`. */
  activePluginId: string | null;
}

export interface HoryzontDevicePositionSnapshot {
  lat: number;
  lon: number;
  accuracyM: number;
  altitudeM?: number | null;
  elevM?: number | null;
  headingDeg: number | null;
  speedMps: number | null;
  /** Fixed at runtime by the host; 'device_gps' locks the observer to live GPS. */
  source?: 'device_gps' | 'manual' | 'sim';
  timestamp?: number;
  updatedAt?: number;
  mgrs?: string;
  utm?: string;
  wgs84?: string;
}

export interface HoryzontSdkEnvironment {
  locale: HoryzontLocale;
  theme: HoryzontThemeMode;
  shellMode: HoryzontShellMode;
  appVersion: string;
}

export interface HoryzontPluginStorage {
  get: <T = unknown>(key: string, fallback: T) => T;
  set: <T = unknown>(key: string, value: T) => boolean;
  remove: (key: string) => void;
  keys: () => string[];
  clear: () => void;
}

export interface HoryzontContextMenuAction {
  id: string;
  label: string;
  disabled?: boolean;
  danger?: boolean;
  tone?: 'default' | 'accent' | 'danger';
  icon?: string;
  onSelect: () => void;
}

export interface HoryzontContextMenuSection {
  id: string;
  title?: string;
  actions: HoryzontContextMenuAction[];
}

export interface HoryzontContextMenuTarget {
  lat: number;
  lon: number;
  elevM: number;
  screenX: number;
  screenY: number;
  /** Map object under the cursor, when the host hit-tested one. */
  hitObject?: HoryzontMapObjectSnapshot | null;
}

export interface HoryzontExternalPluginDefinition {
  /** Must start with "ext-" (e.g. "ext-weather-alert") */
  id: `ext-${string}`;
  name: string;
  version: string;
  title?: HoryzontLocalizedTitle;
  iconName?: HoryzontPluginIconName;
  order?: number;
  placement?: HoryzontPluginPlacement;
  PanelComponent?: React.ComponentType<{ sdk: HoryzontHostSdk }>;
  MapOverlayComponent?: React.ComponentType<{
    sdk: HoryzontHostSdk;
    map: unknown;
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

export interface HoryzontHostSdk {
  readonly sdkVersion: string;
  readonly React: typeof React;
  readonly createElement: typeof React.createElement;
  registerPlugin: (definition: HoryzontExternalPluginDefinition) => boolean;
  unregisterPlugin: (pluginId: `ext-${string}`) => void;
  getMapContext: () => HoryzontMapContextSnapshot;
  subscribeMapContext: (cb: (ctx: HoryzontMapContextSnapshot) => void) => () => void;
  updateMapContext: (patch: HoryzontMapContextPatch) => void;
  getObjects: () => HoryzontMapObjectSnapshot[];
  subscribeObjects: (
    cb: (objects: HoryzontMapObjectSnapshot[]) => void
  ) => () => void;
  readonly elevation: HoryzontElevationApi;
  getOperatorIdentity: () => HoryzontOperatorIdentitySnapshot;
  subscribeOperatorIdentity: (
    cb: (identity: HoryzontOperatorIdentitySnapshot) => void
  ) => () => void;
  getDevicePosition: () => HoryzontDevicePositionSnapshot | null;
  subscribeDevicePosition: (
    cb: (pos: HoryzontDevicePositionSnapshot | null) => void
  ) => () => void;
  flyTo: (lat: number, lon: number, zoom?: number) => void;
  requestMapPick: (
    mode: HoryzontMapPickMode,
    options?: { onlyIfMode?: HoryzontMapPickMode }
  ) => void;
  openPluginPanel: (pluginId: `ext-${string}`) => void;
  subscribePanelOpenRequest: (
    pluginId: `ext-${string}`,
    handler: () => void
  ) => () => void;
  getEmbeddedPanelState: () => HoryzontEmbeddedPanelState;
  subscribeEmbeddedPanelState: (
    cb: (state: HoryzontEmbeddedPanelState) => void
  ) => () => void;
  createPortal: (
    children: React.ReactNode,
    container: Element | DocumentFragment,
    key?: string | null
  ) => React.ReactPortal;
  getEnvironment: () => HoryzontSdkEnvironment;
  subscribeEnvironment: (cb: (env: HoryzontSdkEnvironment) => void) => () => void;
  registerContextMenuAction: (
    pluginId: `ext-${string}`,
    actions:
      | HoryzontContextMenuSection[]
      | ((target: HoryzontContextMenuTarget) => HoryzontContextMenuSection[]),
    options?: { scope?: 'module' | 'overlay'; order?: number }
  ) => () => void;
  createStorage: (pluginId: `ext-${string}`) => HoryzontPluginStorage;
  notify: (message: string, level?: HoryzontNotifyLevel) => void;
}

export interface HoryzontWindowGlobal extends Window {
  __HORYZONT_SDK__?: HoryzontHostSdk;
}
