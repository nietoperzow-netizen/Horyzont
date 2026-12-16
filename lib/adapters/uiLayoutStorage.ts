import { APP_BRAND } from '@/lib/config/appBrand';
import type { SidebarPanelId } from '@/components/panels/panelRegistry';
import type { ThemeMode } from '@/lib/theme';

export interface SavedMapCamera {
  lat: number;
  lon: number;
  zoom: number;
}

export interface BasemapOverrideState {
  forTheme: ThemeMode;
  mode: 'osm' | 'dark';
}

export type ShellModePreference = 'auto' | 'desktop' | 'mobile';

export interface UiLayoutPreferences {
  activeTab: SidebarPanelId;
  drawerOpen: boolean;
  losTrayOpen: boolean;
  layerManagerOpen: boolean;
  poiPanelOpen: boolean;
  gridPanelOpen: boolean;
  showMapCoordsBar: boolean;
  showSecondaryWgs84: boolean;
  showMapAttribution: boolean;
  shellMode: ShellModePreference;
  basemapOverride: BasemapOverrideState | null;
  mapCamera: SavedMapCamera | null;
}

export const UI_LAYOUT_STORAGE_KEY = `${APP_BRAND.technicalId}_ui_layout_v1`;

export const DEFAULT_UI_LAYOUT: UiLayoutPreferences = {
  activeTab: 'visibility',
  drawerOpen: false,
  losTrayOpen: false,
  layerManagerOpen: false,
  poiPanelOpen: false,
  gridPanelOpen: false,
  showMapCoordsBar: true,
  showSecondaryWgs84: true,
  showMapAttribution: true,
  shellMode: 'auto',
  basemapOverride: null,
  mapCamera: null,
};

const VALID_TABS = new Set<SidebarPanelId>([
  'visibility',
  'symbols',
  'workspace',
  'chat',
  'gpsServer',
]);

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined = undefined;
let cachedSnapshot: UiLayoutPreferences = DEFAULT_UI_LAYOUT;

function isValidThemeMode(val: unknown): val is ThemeMode {
  return val === 'light' || val === 'dark';
}

function isValidBasemapMode(val: unknown): val is 'osm' | 'dark' {
  return val === 'osm' || val === 'dark';
}

function isValidShellMode(val: unknown): val is ShellModePreference {
  return val === 'auto' || val === 'desktop' || val === 'mobile';
}

function sanitizePreferences(raw: unknown): UiLayoutPreferences {
  if (!raw || typeof raw !== 'object') {
    return DEFAULT_UI_LAYOUT;
  }
  const obj = raw as Record<string, unknown>;

  const activeTab: SidebarPanelId =
    typeof obj.activeTab === 'string' && VALID_TABS.has(obj.activeTab as SidebarPanelId)
      ? (obj.activeTab as SidebarPanelId)
      : DEFAULT_UI_LAYOUT.activeTab;

  const drawerOpen =
    typeof obj.drawerOpen === 'boolean'
      ? obj.drawerOpen
      : DEFAULT_UI_LAYOUT.drawerOpen;

  const losTrayOpen =
    typeof obj.losTrayOpen === 'boolean'
      ? obj.losTrayOpen
      : DEFAULT_UI_LAYOUT.losTrayOpen;

  const layerManagerOpen =
    typeof obj.layerManagerOpen === 'boolean'
      ? obj.layerManagerOpen
      : DEFAULT_UI_LAYOUT.layerManagerOpen;

  const poiPanelOpen =
    typeof obj.poiPanelOpen === 'boolean'
      ? obj.poiPanelOpen
      : DEFAULT_UI_LAYOUT.poiPanelOpen;

  const gridPanelOpen =
    typeof obj.gridPanelOpen === 'boolean'
      ? obj.gridPanelOpen
      : DEFAULT_UI_LAYOUT.gridPanelOpen;

  const showMapCoordsBar =
    typeof obj.showMapCoordsBar === 'boolean'
      ? obj.showMapCoordsBar
      : DEFAULT_UI_LAYOUT.showMapCoordsBar;

  const showSecondaryWgs84 =
    typeof obj.showSecondaryWgs84 === 'boolean'
      ? obj.showSecondaryWgs84
      : DEFAULT_UI_LAYOUT.showSecondaryWgs84;

  const showMapAttribution =
    typeof obj.showMapAttribution === 'boolean'
      ? obj.showMapAttribution
      : DEFAULT_UI_LAYOUT.showMapAttribution;

  const shellMode: ShellModePreference = isValidShellMode(obj.shellMode)
    ? obj.shellMode
    : DEFAULT_UI_LAYOUT.shellMode;

  let basemapOverride: BasemapOverrideState | null = null;
  if (obj.basemapOverride && typeof obj.basemapOverride === 'object') {
    const bo = obj.basemapOverride as Record<string, unknown>;
    if (isValidThemeMode(bo.forTheme) && isValidBasemapMode(bo.mode)) {
      basemapOverride = { forTheme: bo.forTheme, mode: bo.mode };
    }
  }

  let mapCamera: SavedMapCamera | null = null;
  if (obj.mapCamera && typeof obj.mapCamera === 'object') {
    const mc = obj.mapCamera as Record<string, unknown>;
    if (
      typeof mc.lat === 'number' &&
      Number.isFinite(mc.lat) &&
      mc.lat >= -90 &&
      mc.lat <= 90 &&
      typeof mc.lon === 'number' &&
      Number.isFinite(mc.lon) &&
      mc.lon >= -180 &&
      mc.lon <= 180 &&
      typeof mc.zoom === 'number' &&
      Number.isFinite(mc.zoom) &&
      mc.zoom >= 1 &&
      mc.zoom <= 22
    ) {
      mapCamera = {
        lat: Math.round(mc.lat * 1000000) / 1000000,
        lon: Math.round(mc.lon * 1000000) / 1000000,
        zoom: Math.round(mc.zoom * 100) / 100,
      };
    }
  }

  return {
    activeTab,
    drawerOpen,
    losTrayOpen,
    layerManagerOpen,
    poiPanelOpen,
    gridPanelOpen,
    showMapCoordsBar,
    showSecondaryWgs84,
    showMapAttribution,
    shellMode,
    basemapOverride,
    mapCamera,
  };
}

export function subscribeUiLayout(callback: () => void): () => void {
  listeners.add(callback);
  const handleStorage = (e: StorageEvent) => {
    if (e.key === UI_LAYOUT_STORAGE_KEY) {
      cachedRaw = undefined;
      callback();
    }
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }
  return () => {
    listeners.delete(callback);
    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', handleStorage);
    }
  };
}

export function getUiLayoutSnapshot(): UiLayoutPreferences {
  if (typeof window === 'undefined') {
    return DEFAULT_UI_LAYOUT;
  }
  try {
    const raw = window.localStorage.getItem(UI_LAYOUT_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedSnapshot = DEFAULT_UI_LAYOUT;
      return cachedSnapshot;
    }
    cachedSnapshot = sanitizePreferences(JSON.parse(raw));
    return cachedSnapshot;
  } catch {
    cachedSnapshot = DEFAULT_UI_LAYOUT;
    return cachedSnapshot;
  }
}

export function getUiLayoutServerSnapshot(): UiLayoutPreferences {
  return DEFAULT_UI_LAYOUT;
}

export function updateUiLayoutPreferences(
  updater:
    | Partial<UiLayoutPreferences>
    | ((prev: UiLayoutPreferences) => UiLayoutPreferences)
): void {
  if (typeof window === 'undefined') return;
  const current = getUiLayoutSnapshot();
  const next =
    typeof updater === 'function' ? updater(current) : { ...current, ...updater };
  const sanitized = sanitizePreferences(next);
  const serialized = JSON.stringify(sanitized);

  cachedRaw = serialized;
  cachedSnapshot = sanitized;

  try {
    window.localStorage.setItem(UI_LAYOUT_STORAGE_KEY, serialized);
  } catch {
    // Ignore storage write errors in restricted contexts
  }

  listeners.forEach((cb) => cb());
}
