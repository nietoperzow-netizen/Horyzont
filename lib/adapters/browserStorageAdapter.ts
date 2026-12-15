import { APP_BRAND } from '@/lib/config/appBrand';
import { normalizeAppStateBundle } from '@/lib/formats/jsonBundle';
import type { StateStorePort } from '@/lib/ports';
import type { AppStateBundle } from '@/lib/types/domain';

const DB_NAME = `${APP_BRAND.technicalId}_db`;
const DB_VERSION = 1;
const STORE_NAME = 'state_snapshots';
const STATE_KEY = 'active_bundle_v2';
const LS_FALLBACK_KEY = `${APP_BRAND.technicalId}_state_fallback_v2`;
const LEGACY_STATE_KEY = 'active_bundle_v1';
const LEGACY_LS_FALLBACK_KEY = `${APP_BRAND.technicalId}_state_fallback_v1`;

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export class BrowserStorageAdapter implements StateStorePort {
  readonly kind = 'browser_local' as const;

  async loadState(): Promise<AppStateBundle | null> {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(LEGACY_LS_FALLBACK_KEY);
      } catch {
        // Ignore storage errors
      }
    }

    const db = await openDatabase();
    if (db) {
      try {
        const result = await new Promise<AppStateBundle | null>((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.delete(LEGACY_STATE_KEY);
          const req = store.get(STATE_KEY);
          req.onsuccess = () => resolve((req.result as AppStateBundle) ?? null);
          req.onerror = () => resolve(null);
        });
        db.close();
        if (result) return normalizeAppStateBundle(result);
      } catch {
        db.close();
      }
    }

    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
        if (raw) {
          return normalizeAppStateBundle(JSON.parse(raw) as AppStateBundle);
        }
      } catch {
        return null;
      }
    }
    return null;
  }

  async saveState(bundle: AppStateBundle): Promise<void> {
    const db = await openDatabase();
    if (db) {
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          const req = store.put(bundle, STATE_KEY);
          req.onsuccess = () => resolve();
          req.onerror = () => reject(req.error);
        });
        db.close();
      } catch {
        db.close();
      }
    }

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(bundle));
      } catch {
        // Ignore quota exceeded on secondary fallback
      }
    }
  }

  async clearState(): Promise<void> {
    const db = await openDatabase();
    if (db) {
      try {
        await new Promise<void>((resolve) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.delete(LEGACY_STATE_KEY);
          const req = store.delete(STATE_KEY);
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
        });
        db.close();
      } catch {
        db.close();
      }
    }
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(LS_FALLBACK_KEY);
      window.localStorage.removeItem(LEGACY_LS_FALLBACK_KEY);
    }
  }
}

export const browserStorageAdapter = new BrowserStorageAdapter();
