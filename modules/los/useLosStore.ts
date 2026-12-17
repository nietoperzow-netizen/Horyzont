import { create } from 'zustand';
import { updateUiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import {
  getActiveAnalysisObserver,
  useAppStore,
} from '@/lib/store/appStore';
import type { LosProfileResult } from '@/lib/types/domain';
import { computeLineOfSightProfile } from '@/lib/visibility/visibilityEngine';

export interface LosStoreState {
  losProfile: LosProfileResult | null;
  isComputing: boolean;
  checkLosTo: (toLat: number, toLon: number, openTray?: boolean) => Promise<void>;
  clearLos: () => void;
}

export const useLosStore = create<LosStoreState>((set) => ({
  losProfile: null,
  isComputing: false,

  checkLosTo: async (toLat, toLon, openTray = true) => {
    const obs = getActiveAnalysisObserver(useAppStore.getState().mapContext);
    set({ isComputing: true });
    try {
      const profile = await computeLineOfSightProfile(sharedElevationProvider, {
        fromLat: obs.lat,
        fromLon: obs.lon,
        toLat,
        toLon,
        humanHeightM: obs.humanHeightM,
        postureOffsetM: obs.postureOffsetM,
        targetHeightM: obs.targetHeightM,
        earthCurvature: obs.earthCurvature,
      });
      set({ losProfile: profile, isComputing: false });
      useAppStore.getState().setMapContext({
        losStatus: profile.isClear ? 'clear' : 'blocked',
      });
      if (openTray) {
        updateUiLayoutPreferences({ losTrayOpen: true });
      }
    } catch (err) {
      console.error('Line-of-sight calculation failed', err);
      set({ isComputing: false });
    }
  },

  clearLos: () => {
    set({ losProfile: null, isComputing: false });
    useAppStore.getState().setMapContext({ losStatus: null });
  },
}));
