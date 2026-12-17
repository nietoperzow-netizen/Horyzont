import { APP_BRAND } from '@/lib/config/appBrand';
import {
  isExternalPluginId,
  type AppModuleId,
} from '@/lib/store/appStore';

export const DISABLED_MODULES_STORAGE_KEY = `${APP_BRAND.technicalId}_disabled_modules_v1`;

const VALID_TOGGLEABLE_PLUGIN_IDS = new Set<AppModuleId>([
  'weather',
  'poi',
  'visibility',
  'los',
  'chat',
  'gpsServer',
  'devTools',
  'pmtiles',
  'deviceLocation',
]);

export function sanitizeDisabledModules(raw: unknown): AppModuleId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<AppModuleId>();
  for (const item of raw) {
    if (
      typeof item === 'string' &&
      (VALID_TOGGLEABLE_PLUGIN_IDS.has(item as AppModuleId) ||
        isExternalPluginId(item))
    ) {
      seen.add(item as AppModuleId);
    }
  }
  return Array.from(seen);
}

export function loadDisabledModules(): AppModuleId[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DISABLED_MODULES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeDisabledModules(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveDisabledModules(modules: AppModuleId[]): void {
  if (typeof window === 'undefined') return;
  try {
    const sanitized = sanitizeDisabledModules(modules);
    if (sanitized.length === 0) {
      window.localStorage.removeItem(DISABLED_MODULES_STORAGE_KEY);
    } else {
      window.localStorage.setItem(
        DISABLED_MODULES_STORAGE_KEY,
        JSON.stringify(sanitized)
      );
    }
  } catch {
    // Ignore storage write errors in restricted browser contexts
  }
}

export function subscribeDisabledModulesStorage(
  callback: (modules: AppModuleId[]) => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (ev: StorageEvent) => {
    if (ev.key === DISABLED_MODULES_STORAGE_KEY) {
      callback(loadDisabledModules());
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => window.removeEventListener('storage', handleStorage);
}
