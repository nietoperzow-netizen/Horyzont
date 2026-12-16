import { create } from 'zustand';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import {
  getActiveAnalysisObserver,
  useAppStore,
} from '@/lib/store/appStore';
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
    virtualObserver: {
      ...prev.virtualObserver,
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
  hasCustomVirtualPoint: boolean;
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
  setAnalysisOriginMode: (mode: 'observer' | 'virtual') => void;
  setVirtualObserverPoint: (
    lat: number,
    lon: number,
    elevM?: number,
    objectId?: string | null,
    postureOffsetM?: number
  ) => void;
  refreshObserverElevation: (lat: number, lon: number) => void;
  refreshVirtualObserverElevation: (lat: number, lon: number) => void;
  computeViewshed: () => Promise<void>;
  clearViewshed: () => void;
  resetEphemeral: () => void;
}

export const useVisibilityStore = create<VisibilityStoreState>((set, get) => ({
  config: { ...DEFAULT_VISIBILITY_CONFIG },
  observerGroundElevationM: 850,
  hasCustomVirtualPoint: false,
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

  setAnalysisOriginMode: (mode) => {
    const prev = useAppStore.getState().mapContext;
    if (mode === 'virtual' && !get().hasCustomVirtualPoint) {
      useAppStore.getState().setMapContext({
        analysisOriginMode: 'virtual',
        virtualObserver: { ...prev.observer },
      });
      return;
    }
    useAppStore.getState().setMapContext({ analysisOriginMode: mode });
  },

  setVirtualObserverPoint: (lat, lon, elevM, objectId = null, postureOffsetM) => {
    const cur = get().config;
    const prevCtx = useAppStore.getState().mapContext;
    const nextPosture = postureOffsetM ?? cur.postureOffsetM;
    if (postureOffsetM !== undefined) {
      set({
        config: { ...cur, postureOffsetM: nextPosture },
        hasCustomVirtualPoint: true,
      });
    } else {
      set({ hasCustomVirtualPoint: true });
    }
    const nextElev = elevM ?? prevCtx.virtualObserver.groundElevationM;
    useAppStore.getState().setMapContext({
      analysisOriginMode: 'virtual',
      virtualObserver: {
        observerObjectId: objectId ?? null,
        lat,
        lon,
        groundElevationM: nextElev,
        humanHeightM: cur.observerHumanHeightM,
        postureOffsetM: nextPosture,
        targetHeightM: cur.targetHeightM,
        earthCurvature: cur.earthCurvature,
      },
    });
    if (elevM === undefined) {
      get().refreshVirtualObserverElevation(lat, lon);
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

  refreshVirtualObserverElevation: (lat, lon) => {
    sharedElevationProvider.getElevation(lat, lon).then((sample) => {
      const currentCtx = useAppStore.getState().mapContext;
      const vObs = currentCtx.virtualObserver;
      if (Math.abs(vObs.lat - lat) < 1e-6 && Math.abs(vObs.lon - lon) < 1e-6) {
        useAppStore.getState().setMapContext({
          virtualObserver: {
            ...vObs,
            groundElevationM: sample.elevationM,
          },
        });
      }
    });
  },

  computeViewshed: async () => {
    activeAbortController?.abort();
    const controller = new AbortController();
    activeAbortController = controller;

    const baseConfig = get().config;
    const activeOrigin = getActiveAnalysisObserver(
      useAppStore.getState().mapContext
    );
    const effectiveConfig: VisibilityConfig = {
      ...baseConfig,
      observerObjectId: activeOrigin.observerObjectId,
      observerLat: activeOrigin.lat,
      observerLon: activeOrigin.lon,
      observerHumanHeightM: activeOrigin.humanHeightM,
      postureOffsetM: activeOrigin.postureOffsetM,
      targetHeightM: activeOrigin.targetHeightM,
      earthCurvature: activeOrigin.earthCurvature,
    };

    set({ isComputing: true, progressPercent: 0 });
    try {
      const result = await computeViewshed(
        sharedElevationProvider,
        effectiveConfig,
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
      hasCustomVirtualPoint: false,
      viewshedResult: null,
      isComputing: false,
      progressPercent: 0,
    });
    useAppStore.getState().setMapContext({
      analysisOriginMode: 'observer',
      virtualObserver: {
        observerObjectId: null,
        lat: DEFAULT_VISIBILITY_CONFIG.observerLat,
        lon: DEFAULT_VISIBILITY_CONFIG.observerLon,
        groundElevationM: 850,
        humanHeightM: DEFAULT_VISIBILITY_CONFIG.observerHumanHeightM,
        postureOffsetM: DEFAULT_VISIBILITY_CONFIG.postureOffsetM,
        targetHeightM: DEFAULT_VISIBILITY_CONFIG.targetHeightM,
        earthCurvature: DEFAULT_VISIBILITY_CONFIG.earthCurvature,
      },
    });
    pushObserverToAppStore(nextConfig, 850, false);
    get().refreshObserverElevation(nextConfig.observerLat, nextConfig.observerLon);
  },
}));
