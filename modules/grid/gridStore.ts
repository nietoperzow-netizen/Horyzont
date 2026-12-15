'use client';

import { create } from 'zustand';
import { APP_BRAND } from '@/lib/config/appBrand';
import { GRID_TOOLTIPS_DEFAULT_ENABLED } from '@/lib/grid/tooltipPolicy';
import type {
  CoordinateGridSystemId,
  GridBrightnessLevel,
  GridHighlightColorId,
  GridInstrumentSlotId,
  MgrsPrecisionMeters,
} from '@/lib/grid/types';

export const GRID_PREFS_STORAGE_KEY = `${APP_BRAND.technicalId}_grid_prefs_v1`;

interface PersistedGridPrefs {
  enabled: boolean;
  system: CoordinateGridSystemId;
  highlightColor: GridHighlightColorId;
  brightness: GridBrightnessLevel;
  tooltipsEnabled: boolean;
}

const DEFAULT_PERSISTED_PREFS: PersistedGridPrefs = {
  enabled: false,
  system: 'mgrs',
  highlightColor: 'teal',
  brightness: 75,
  tooltipsEnabled: GRID_TOOLTIPS_DEFAULT_ENABLED,
};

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
    // Phase 1 ships full MGRS; Stage 2 will enable UTM / WGS84 selection
    system: 'mgrs',
    highlightColor: isValidHighlightColor(obj.highlightColor)
      ? obj.highlightColor
      : DEFAULT_PERSISTED_PREFS.highlightColor,
    brightness: isValidBrightness(obj.brightness)
      ? obj.brightness
      : DEFAULT_PERSISTED_PREFS.brightness,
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
  system: CoordinateGridSystemId;
  highlightColor: GridHighlightColorId;
  brightness: GridBrightnessLevel;
  currentAutoStepM: MgrsPrecisionMeters;
  activeGzdLabel: string | null;
  instrumentSlots: Record<GridInstrumentSlotId, boolean>;
  tooltipsEnabled: boolean;
  hydrated: boolean;
  hydrateFromStorage: () => void;
  setEnabled: (enabled: boolean) => void;
  toggleEnabled: () => void;
  setSystem: (system: CoordinateGridSystemId) => void;
  setHighlightColor: (color: GridHighlightColorId) => void;
  setBrightness: (brightness: GridBrightnessLevel) => void;
  setViewportTelemetry: (stepM: MgrsPrecisionMeters, activeGzdLabel: string | null) => void;
  toggleInstrumentSlot: (slot: GridInstrumentSlotId) => void;
  setTooltipsEnabled: (enabled: boolean) => void;
}

function persistFromState(state: GridStoreState): void {
  saveGridPrefs({
    enabled: state.enabled,
    system: state.system,
    highlightColor: state.highlightColor,
    brightness: state.brightness,
    tooltipsEnabled: state.tooltipsEnabled,
  });
}

export const useGridStore = create<GridStoreState>((set, get) => ({
  enabled: DEFAULT_PERSISTED_PREFS.enabled,
  system: DEFAULT_PERSISTED_PREFS.system,
  highlightColor: DEFAULT_PERSISTED_PREFS.highlightColor,
  brightness: DEFAULT_PERSISTED_PREFS.brightness,
  currentAutoStepM: 10000,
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
  },

  setEnabled: (enabled) => {
    set({ enabled });
    persistFromState(get());
  },

  toggleEnabled: () => {
    set((s) => ({ enabled: !s.enabled }));
    persistFromState(get());
  },

  setSystem: (system) => {
    // Only MGRS is active in Phase 1; UTM/WGS84 slots are Stage 2
    if (system !== 'mgrs') return;
    set({ system });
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

  setViewportTelemetry: (currentAutoStepM, activeGzdLabel) =>
    set((s) =>
      s.currentAutoStepM === currentAutoStepM && s.activeGzdLabel === activeGzdLabel
        ? s
        : { currentAutoStepM, activeGzdLabel }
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
