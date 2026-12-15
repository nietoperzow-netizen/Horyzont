'use client';

import { create } from 'zustand';
import { APP_BRAND } from '@/lib/config/appBrand';
import { GRID_AUTO_CONTRAST_DEFAULT } from '@/lib/grid/gridColors';
import { GRID_TOOLTIPS_DEFAULT_ENABLED } from '@/lib/grid/tooltipPolicy';
import type {
  CoordinateGridSystemId,
  GridBrightnessLevel,
  GridHighlightColorId,
  GridInstrumentSlotId,
} from '@/lib/grid/types';
import { useAppStore } from '@/lib/store/appStore';

export const GRID_PREFS_STORAGE_KEY = `${APP_BRAND.technicalId}_grid_prefs_v1`;

interface PersistedGridPrefs {
  enabled: boolean;
  showObserverPosition: boolean;
  system: CoordinateGridSystemId;
  highlightColor: GridHighlightColorId;
  brightness: GridBrightnessLevel;
  autoContrast: boolean;
  tooltipsEnabled: boolean;
}

const DEFAULT_PERSISTED_PREFS: PersistedGridPrefs = {
  enabled: false,
  showObserverPosition: false,
  system: 'mgrs',
  highlightColor: 'teal',
  brightness: 75,
  autoContrast: GRID_AUTO_CONTRAST_DEFAULT,
  tooltipsEnabled: GRID_TOOLTIPS_DEFAULT_ENABLED,
};

function isValidGridSystem(val: unknown): val is CoordinateGridSystemId {
  return val === 'mgrs' || val === 'utm' || val === 'wgs84';
}

function isValidHighlightColor(val: unknown): val is GridHighlightColorId {
  return (
    val === 'neutral' ||
    val === 'teal' ||
    val === 'green' ||
    val === 'orange'
  );
}

function isValidBrightness(val: unknown): val is GridBrightnessLevel {
  return val === 25 || val === 50 || val === 75 || val === 100;
}

function sanitizePersistedPrefs(raw: unknown): PersistedGridPrefs {
  if (!raw || typeof raw !== 'object') return DEFAULT_PERSISTED_PREFS;
  const obj = raw as Record<string, unknown>;
  return {
    enabled:
      typeof obj.enabled === 'boolean'
        ? obj.enabled
        : DEFAULT_PERSISTED_PREFS.enabled,
    showObserverPosition:
      typeof obj.showObserverPosition === 'boolean'
        ? obj.showObserverPosition
        : DEFAULT_PERSISTED_PREFS.showObserverPosition,
    system: isValidGridSystem(obj.system)
      ? obj.system
      : DEFAULT_PERSISTED_PREFS.system,
    highlightColor: isValidHighlightColor(obj.highlightColor)
      ? obj.highlightColor
      : DEFAULT_PERSISTED_PREFS.highlightColor,
    brightness: isValidBrightness(obj.brightness)
      ? obj.brightness
      : DEFAULT_PERSISTED_PREFS.brightness,
    autoContrast:
      typeof obj.autoContrast === 'boolean'
        ? obj.autoContrast
        : DEFAULT_PERSISTED_PREFS.autoContrast,
    tooltipsEnabled:
      typeof obj.tooltipsEnabled === 'boolean'
        ? obj.tooltipsEnabled
        : DEFAULT_PERSISTED_PREFS.tooltipsEnabled,
  };
}

function saveGridPrefs(prefs: PersistedGridPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GRID_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore restricted storage errors
  }
}

export function loadGridPrefs(): PersistedGridPrefs {
  if (typeof window === 'undefined') return DEFAULT_PERSISTED_PREFS;
  try {
    const raw = window.localStorage.getItem(GRID_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PERSISTED_PREFS;
    return sanitizePersistedPrefs(JSON.parse(raw));
  } catch {
    return DEFAULT_PERSISTED_PREFS;
  }
}

export interface GridStoreState {
  enabled: boolean;
  showObserverPosition: boolean;
  system: CoordinateGridSystemId;
  highlightColor: GridHighlightColorId;
  brightness: GridBrightnessLevel;
  autoContrast: boolean;
  currentAutoStepM: number;
  currentAutoStepLabel: string;
  activeGzdLabel: string | null;
  instrumentSlots: Record<GridInstrumentSlotId, boolean>;
  tooltipsEnabled: boolean;
  hydrated: boolean;
  hydrateFromStorage: () => void;
  setEnabled: (enabled: boolean) => void;
  toggleEnabled: () => void;
  setShowObserverPosition: (visible: boolean) => void;
  toggleShowObserverPosition: () => void;
  setSystem: (system: CoordinateGridSystemId) => void;
  setHighlightColor: (color: GridHighlightColorId) => void;
  setBrightness: (brightness: GridBrightnessLevel) => void;
  setAutoContrast: (autoContrast: boolean) => void;
  toggleAutoContrast: () => void;
  setViewportTelemetry: (
    stepM: number,
    stepLabel: string,
    activeGzdLabel: string | null
  ) => void;
  toggleInstrumentSlot: (slot: GridInstrumentSlotId) => void;
  setTooltipsEnabled: (enabled: boolean) => void;
}

function persistFromState(state: GridStoreState): void {
  saveGridPrefs({
    enabled: state.enabled,
    showObserverPosition: state.showObserverPosition,
    system: state.system,
    highlightColor: state.highlightColor,
    brightness: state.brightness,
    autoContrast: state.autoContrast,
    tooltipsEnabled: state.tooltipsEnabled,
  });
}

export const useGridStore = create<GridStoreState>((set, get) => ({
  enabled: DEFAULT_PERSISTED_PREFS.enabled,
  showObserverPosition: DEFAULT_PERSISTED_PREFS.showObserverPosition,
  system: DEFAULT_PERSISTED_PREFS.system,
  highlightColor: DEFAULT_PERSISTED_PREFS.highlightColor,
  brightness: DEFAULT_PERSISTED_PREFS.brightness,
  autoContrast: DEFAULT_PERSISTED_PREFS.autoContrast,
  currentAutoStepM: 10000,
  currentAutoStepLabel: '10 km',
  activeGzdLabel: null,
  instrumentSlots: {
    compass: false,
    protractor: false,
  },
  tooltipsEnabled: DEFAULT_PERSISTED_PREFS.tooltipsEnabled,
  hydrated: false,

  hydrateFromStorage: () => {
    const prefs = loadGridPrefs();
    set({
      ...prefs,
      hydrated: true,
    });
    useAppStore.getState().setActiveGridSystem(prefs.system);
  },

  setEnabled: (enabled) => {
    set({ enabled });
    persistFromState(get());
  },

  toggleEnabled: () => {
    set((s) => ({ enabled: !s.enabled }));
    persistFromState(get());
  },

  setShowObserverPosition: (showObserverPosition) => {
    set({ showObserverPosition });
    persistFromState(get());
  },

  toggleShowObserverPosition: () => {
    set((s) => ({ showObserverPosition: !s.showObserverPosition }));
    persistFromState(get());
  },

  setSystem: (system) => {
    if (!isValidGridSystem(system)) return;
    set({ system });
    useAppStore.getState().setActiveGridSystem(system);
    persistFromState(get());
  },

  setHighlightColor: (highlightColor) => {
    set({ highlightColor });
    persistFromState(get());
  },

  setBrightness: (brightness) => {
    set({ brightness });
    persistFromState(get());
  },

  setAutoContrast: (autoContrast) => {
    set({ autoContrast });
    persistFromState(get());
  },

  toggleAutoContrast: () => {
    set((s) => ({ autoContrast: !s.autoContrast }));
    persistFromState(get());
  },

  setViewportTelemetry: (currentAutoStepM, currentAutoStepLabel, activeGzdLabel) =>
    set((s) =>
      s.currentAutoStepM === currentAutoStepM &&
      s.currentAutoStepLabel === currentAutoStepLabel &&
      s.activeGzdLabel === activeGzdLabel
        ? s
        : { currentAutoStepM, currentAutoStepLabel, activeGzdLabel }
    ),

  toggleInstrumentSlot: (slot) =>
    set((s) => ({
      instrumentSlots: {
        ...s.instrumentSlots,
        [slot]: !s.instrumentSlots[slot],
      },
    })),

  setTooltipsEnabled: (tooltipsEnabled) => {
    set({ tooltipsEnabled });
    persistFromState(get());
  },
}));
