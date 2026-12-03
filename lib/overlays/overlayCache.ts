import { APP_BRAND } from '@/lib/config/appBrand';
import type { OverlayCacheState } from './types';
import { DEFAULT_WEATHER_LAYERS } from './overlayRegistry';

const OVERLAY_CACHE_KEY = `${APP_BRAND.technicalId}.meteo-overlay-cache.v2`;

export function createEmptyOverlayCache(): OverlayCacheState {
  return {
    version: 2,
    areas: [],
    activeAreaId: null,
    globalWeatherActive: true,
    hourIndex: 0,
    activeLayers: [...DEFAULT_WEATHER_LAYERS],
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
  const next: OverlayCacheState = {
    version: 2,
    areas: [],
    activeAreaId: null,
    globalWeatherActive: true,
    hourIndex: 0,
    activeLayers: [...DEFAULT_WEATHER_LAYERS],
  };
  saveOverlayCache(next);
  return next;
}
