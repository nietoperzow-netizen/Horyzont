import { create } from 'zustand';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import { useAppStore } from '@/lib/store/appStore';
import type { ViewshedResult, VisibilityConfig } from '@/lib/types/domain';
import { computeViewshed } from '@/lib/visibility/visibilityEngine';

export const DEFAULT_VISIBILITY_CONFIG: VisibilityConfig = {
  observerObjectId: null,
  observerLat: 49.4235,
  observerLon: 20.9035,
  observerHumanHeightM: 1.75,
  postureOffsetM: 0,
  targetHeightM: 2.0,
  radiusM: 4500,
  azimuthDeg: 35,
  sectorAngleDeg: 360,
  rayCount: 96,
  samplesPerRay: 52,
  earthCurvature: true,
};

let activeAbortController: AbortController | null = null;

function pushObserverToAppStore(
  config: VisibilityConfig,
  groundElevationM: number,
  viewshedActive?: boolean
) {
  const prev = useAppStore.getState().mapContext;
  useAppStore.getState().setMapContext({
    observer: {
      observerObjectId: config.observerObjectId,
      lat: config.observerLat,
      lon: config.observerLon,
      groundElevationM,
      humanHeightM: config.observerHumanHeightM,
      postureOffsetM: config.postureOffsetM,
      targetHeightM: config.targetHeightM,
      earthCurvature: config.earthCurvature,
    },
    ...(viewshedActive !== undefined
      ? { viewshedActive }
      : { viewshedActive: prev.viewshedActive }),
  });
}

export interface VisibilityStoreState {
  config: VisibilityConfig;
  observerGroundElevationM: number;
  viewshedResult: ViewshedResult | null;
  isComputing: boolean;
  progressPercent: number;
  updateConfig: (patch: Partial<VisibilityConfig>) => void;
  setObserverPoint: (
    lat: number,
    lon: number,
    elevM?: number,
    objectId?: string | null,
    postureOffsetM?: number
  ) => void;
  refreshObserverElevation: (lat: number, lon: number) => void;
  computeViewshed: () => Promise<void>;
  clearViewshed: () => void;
  resetEphemeral: () => void;
}

export const useVisibilityStore = create<VisibilityStoreState>((set, get) => ({
  config: { ...DEFAULT_VISIBILITY_CONFIG },
  observerGroundElevationM: 850,
  viewshedResult: null,
  isComputing: false,
  progressPercent: 0,

  updateConfig: (patch) => {
    const nextConfig: VisibilityConfig = { ...get().config, ...patch };
    const prevLat = get().config.observerLat;
    const prevLon = get().config.observerLon;
    set({ config: nextConfig });
    pushObserverToAppStore(nextConfig, get().observerGroundElevationM);
    if (
      patch.observerLat !== undefined ||
      patch.observerLon !== undefined
    ) {
      if (nextConfig.observerLat !== prevLat || nextConfig.observerLon !== prevLon) {
        get().refreshObserverElevation(nextConfig.observerLat, nextConfig.observerLon);
      }
    }
  },

  setObserverPoint: (lat, lon, elevM, objectId = null, postureOffsetM) => {
    const cur = get().config;
    const nextConfig: VisibilityConfig = {
      ...cur,
      observerObjectId: objectId ?? null,
      observerLat: lat,
      observerLon: lon,
      ...(postureOffsetM !== undefined ? { postureOffsetM } : {}),
    };
    const nextElev = elevM ?? get().observerGroundElevationM;
    set({ config: nextConfig, observerGroundElevationM: nextElev });
    pushObserverToAppStore(nextConfig, nextElev);
    if (elevM === undefined) {
      get().refreshObserverElevation(lat, lon);
    }
  },

  refreshObserverElevation: (lat, lon) => {
    sharedElevationProvider.getElevation(lat, lon).then((sample) => {
      const current = get().config;
      if (
        Math.abs(current.observerLat - lat) < 1e-6 &&
        Math.abs(current.observerLon - lon) < 1e-6
      ) {
        set({ observerGroundElevationM: sample.elevationM });
        pushObserverToAppStore(current, sample.elevationM);
      }
    });
  },

  computeViewshed: async () => {
    activeAbortController?.abort();
    const controller = new AbortController();
    activeAbortController = controller;

    set({ isComputing: true, progressPercent: 0 });
    try {
      const result = await computeViewshed(
        sharedElevationProvider,
        get().config,
        (pct) => set({ progressPercent: pct }),
        controller.signal
      );
      set({ viewshedResult: result });
      pushObserverToAppStore(get().config, get().observerGroundElevationM, true);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        console.error('Viewshed calculation failed', err);
      }
    } finally {
      set({ isComputing: false });
    }
  },

  clearViewshed: () => {
    activeAbortController?.abort();
    activeAbortController = null;
    set({ viewshedResult: null, isComputing: false, progressPercent: 0 });
    pushObserverToAppStore(get().config, get().observerGroundElevationM, false);
  },

  resetEphemeral: () => {
    activeAbortController?.abort();
    activeAbortController = null;
    const nextConfig = { ...DEFAULT_VISIBILITY_CONFIG };
    set({
      config: nextConfig,
      observerGroundElevationM: 850,
      viewshedResult: null,
      isComputing: false,
      progressPercent: 0,
    });
    pushObserverToAppStore(nextConfig, 850, false);
    get().refreshObserverElevation(nextConfig.observerLat, nextConfig.observerLon);
  },
}));
