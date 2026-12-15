import { create } from 'zustand';
import { APP_BRAND } from '@/lib/config/appBrand';
import { browserPmtilesStorage } from '@/lib/pmtiles/browserStorageAdapter';
import type {
  PmtilesBounds,
  PmtilesDownloadProgress,
  PmtilesPackManifest,
  PmtilesSourceMode,
} from '@/lib/pmtiles/types';

const PMTILES_MODE_KEY = `${APP_BRAND.technicalId}_pmtiles_mode_v1`;

function loadPersistedMode(): PmtilesSourceMode {
  if (typeof window === 'undefined') return 'online';
  try {
    const raw = window.localStorage.getItem(PMTILES_MODE_KEY);
    if (raw === 'online' || raw === 'hybrid' || raw === 'offline') {
      return raw;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'online';
}

function savePersistedMode(mode: PmtilesSourceMode): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PMTILES_MODE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
}

interface PmtilesStoreState {
  hydrated: boolean;
  mode: PmtilesSourceMode;
  packs: PmtilesPackManifest[];
  packVersion: number;
  panelOpen: boolean;
  roiDrawActive: boolean;
  selectedBounds: PmtilesBounds | null;
  downloadProgress: PmtilesDownloadProgress | null;
  errorMsg: string | null;

  hydrate: () => Promise<void>;
  setMode: (mode: PmtilesSourceMode) => void;
  setPanelOpen: (open: boolean) => void;
  togglePanel: () => void;
  setRoiDrawActive: (active: boolean) => void;
  setSelectedBounds: (bounds: PmtilesBounds | null) => void;
  setDownloadProgress: (progress: PmtilesDownloadProgress | null) => void;
  setErrorMsg: (msg: string | null) => void;
  refreshPacks: () => Promise<void>;
  togglePackEnabled: (id: string) => Promise<void>;
  deletePack: (id: string) => Promise<void>;
  bumpPackVersion: () => void;
}

export const usePmtilesStore = create<PmtilesStoreState>((set, get) => ({
  hydrated: false,
  mode: 'online',
  packs: [],
  packVersion: 0,
  panelOpen: false,
  roiDrawActive: false,
  selectedBounds: null,
  downloadProgress: null,
  errorMsg: null,

  hydrate: async () => {
    const persistedMode = loadPersistedMode();
    const packs = await browserPmtilesStorage.listPacks();
    set((s) => ({
      hydrated: true,
      mode: persistedMode,
      packs,
      packVersion: s.packVersion + 1,
    }));
  },

  setMode: (mode) => {
    savePersistedMode(mode);
    set({ mode });
  },

  setPanelOpen: (open) =>
    set((s) => ({
      panelOpen: open,
      roiDrawActive: open ? s.roiDrawActive : false,
    })),

  togglePanel: () =>
    set((s) => {
      const next = !s.panelOpen;
      return {
        panelOpen: next,
        roiDrawActive: next ? s.roiDrawActive : false,
      };
    }),

  setRoiDrawActive: (active) => set({ roiDrawActive: active }),
  setSelectedBounds: (bounds) => set({ selectedBounds: bounds }),
  setDownloadProgress: (progress) => set({ downloadProgress: progress }),
  setErrorMsg: (msg) => set({ errorMsg: msg }),

  refreshPacks: async () => {
    const packs = await browserPmtilesStorage.listPacks();
    set((s) => ({
      packs,
      packVersion: s.packVersion + 1,
    }));
  },

  togglePackEnabled: async (id) => {
    const current = get().packs.find((p) => p.id === id);
    if (!current) return;
    const updated: PmtilesPackManifest = { ...current, enabled: !current.enabled };
    await browserPmtilesStorage.updatePack(updated);
    set((s) => ({
      packs: s.packs.map((p) => (p.id === id ? updated : p)),
      packVersion: s.packVersion + 1,
    }));
  },

  deletePack: async (id) => {
    await browserPmtilesStorage.deletePack(id);
    set((s) => ({
      packs: s.packs.filter((p) => p.id !== id),
      packVersion: s.packVersion + 1,
    }));
  },

  bumpPackVersion: () =>
    set((s) => ({ packVersion: s.packVersion + 1 })),
}));
