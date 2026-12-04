import { APP_BRAND } from '@/lib/config/appBrand';
import type { OverlayCacheState, WindRenderOptions } from './types';
import {
  DEFAULT_WEATHER_LAYERS,
  DEFAULT_WIND_RENDER_OPTIONS,
} from './overlayRegistry';

const OVERLAY_CACHE_KEY = `${APP_BRAND.technicalId}.meteo-overlay-cache.v2`;

export function normalizeWindOptions(
  raw?: Partial<WindRenderOptions> | null
): WindRenderOptions {
  return {
    densityMode: raw?.densityMode === 'fixed' ? 'fixed' : 'screen_auto',
    particlesPer100PxSq:
      typeof raw?.particlesPer100PxSq === 'number' && Number.isFinite(raw.particlesPer100PxSq)
        ? Math.max(4, Math.min(60, raw.particlesPer100PxSq))
        : DEFAULT_WIND_RENDER_OPTIONS.particlesPer100PxSq,
    minParticles:
      typeof raw?.minParticles === 'number' && Number.isFinite(raw.minParticles)
        ? Math.max(10, Math.min(300, Math.round(raw.minParticles)))
        : DEFAULT_WIND_RENDER_OPTIONS.minParticles,
    maxParticles:
      typeof raw?.maxParticles === 'number' && Number.isFinite(raw.maxParticles)
        ? Math.max(50, Math.min(1000, Math.round(raw.maxParticles)))
        : DEFAULT_WIND_RENDER_OPTIONS.maxParticles,
    fixedParticleCount:
      typeof raw?.fixedParticleCount === 'number' && Number.isFinite(raw.fixedParticleCount)
        ? Math.max(20, Math.min(800, Math.round(raw.fixedParticleCount)))
        : DEFAULT_WIND_RENDER_OPTIONS.fixedParticleCount,
    speedMultiplier:
      typeof raw?.speedMultiplier === 'number' && Number.isFinite(raw.speedMultiplier)
        ? Math.max(0.3, Math.min(3.0, raw.speedMultiplier))
        : DEFAULT_WIND_RENDER_OPTIONS.speedMultiplier,
    trailLength:
      typeof raw?.trailLength === 'number' && Number.isFinite(raw.trailLength)
        ? Math.max(3, Math.min(32, Math.round(raw.trailLength)))
        : DEFAULT_WIND_RENDER_OPTIONS.trailLength,
    lineWidthPx:
      typeof raw?.lineWidthPx === 'number' && Number.isFinite(raw.lineWidthPx)
        ? Math.max(0.8, Math.min(4.0, raw.lineWidthPx))
        : DEFAULT_WIND_RENDER_OPTIONS.lineWidthPx,
    minAlpha:
      typeof raw?.minAlpha === 'number' && Number.isFinite(raw.minAlpha)
        ? Math.max(0.05, Math.min(0.8, raw.minAlpha))
        : DEFAULT_WIND_RENDER_OPTIONS.minAlpha,
  };
}

export function createEmptyOverlayCache(): OverlayCacheState {
  return {
    version: 2,
    areas: [],
    activeAreaId: null,
    globalWeatherActive: true,
    hourIndex: 0,
    activeLayers: [...DEFAULT_WEATHER_LAYERS],
    windOptions: { ...DEFAULT_WIND_RENDER_OPTIONS },
    regionalBufferKm: 80,
    clipToRoi: true,
  };
}

export function loadOverlayCache(): OverlayCacheState {
  if (typeof window === 'undefined') return createEmptyOverlayCache();
  try {
    const raw = window.localStorage.getItem(OVERLAY_CACHE_KEY);
    if (!raw) {
      // Fallback: try v1 migration
      const v1Raw = window.localStorage.getItem(`${APP_BRAND.technicalId}.meteo-overlay-cache.v1`);
      if (v1Raw) {
        const v1Parsed = JSON.parse(v1Raw);
        if (v1Parsed.bounds && v1Parsed.snapshot) {
          const areaId = `area-${Date.now()}`;
          return {
            version: 2,
            areas: [
              {
                id: areaId,
                name: 'Główny obszar',
                bounds: v1Parsed.bounds,
                snapshot: { ...v1Parsed.snapshot, fromCache: true },
                activeLayers: v1Parsed.activeLayers ?? [...DEFAULT_WEATHER_LAYERS],
                hourIndex: v1Parsed.hourIndex ?? 0,
              },
            ],
            activeAreaId: areaId,
            globalWeatherActive: true,
            hourIndex: v1Parsed.hourIndex ?? 0,
            activeLayers: v1Parsed.activeLayers ?? [...DEFAULT_WEATHER_LAYERS],
            windOptions: { ...DEFAULT_WIND_RENDER_OPTIONS },
            regionalBufferKm: 80,
            clipToRoi: true,
          };
        }
      }
      return createEmptyOverlayCache();
    }

    const parsed = JSON.parse(raw) as Partial<OverlayCacheState>;
    if (parsed.version !== 2) return createEmptyOverlayCache();

    return {
      version: 2,
      areas: Array.isArray(parsed.areas) ? parsed.areas : [],
      activeAreaId: parsed.activeAreaId ?? null,
      globalWeatherActive: parsed.globalWeatherActive ?? true,
      hourIndex: typeof parsed.hourIndex === 'number' ? parsed.hourIndex : 0,
      activeLayers:
        Array.isArray(parsed.activeLayers) && parsed.activeLayers.length > 0
          ? parsed.activeLayers
          : [...DEFAULT_WEATHER_LAYERS],
      windOptions: normalizeWindOptions(parsed.windOptions),
      regionalBufferKm:
        typeof parsed.regionalBufferKm === 'number' && parsed.regionalBufferKm > 0
          ? parsed.regionalBufferKm
          : 80,
      clipToRoi: parsed.clipToRoi !== false,
    };
  } catch {
    return createEmptyOverlayCache();
  }
}

export function saveOverlayCache(state: OverlayCacheState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(OVERLAY_CACHE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearOverlayCacheSnapshot(): OverlayCacheState {
  const existing = loadOverlayCache();
  const next: OverlayCacheState = {
    version: 2,
    areas: [],
    activeAreaId: null,
    globalWeatherActive: true,
    hourIndex: 0,
    activeLayers: [...DEFAULT_WEATHER_LAYERS],
    windOptions: existing.windOptions ?? { ...DEFAULT_WIND_RENDER_OPTIONS },
    regionalBufferKm: existing.regionalBufferKm ?? 80,
    clipToRoi: existing.clipToRoi !== false,
  };
  saveOverlayCache(next);
  return next;
}
