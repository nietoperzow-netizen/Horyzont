import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { APP_BRAND } from '@/lib/config/appBrand';

export const GPS_GOOD_ACCURACY_M = 35;
export const GPS_STALE_THRESHOLD_MS = 15000;
export const DEVICE_LOCATION_STORAGE_KEY = `${APP_BRAND.technicalId}_device_location_enabled_v1`;

export type DeviceGpsStatus = 'off' | 'connecting' | 'good' | 'weak' | 'error';

export type DeviceGpsErrorReason =
  | 'unsupported'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | null;

export interface DeviceGpsFix {
  lat: number;
  lon: number;
  accuracyM: number;
  altitudeM: number | null;
  headingDeg: number | null;
  speedMps: number | null;
  updatedAt: number;
}

function readStoredEnabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DEVICE_LOCATION_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

const prefListeners = new Set<() => void>();
let storageBound = false;

function ensureStorageSyncBound() {
  if (storageBound || typeof window === 'undefined') return;
  storageBound = true;
  window.addEventListener('storage', (ev) => {
    if (ev.key === DEVICE_LOCATION_STORAGE_KEY) {
      prefListeners.forEach((cb) => cb());
    }
  });
}

export function subscribeDeviceLocationEnabled(cb: () => void): () => void {
  ensureStorageSyncBound();
  prefListeners.add(cb);
  return () => {
    prefListeners.delete(cb);
  };
}

export function getDeviceLocationEnabledSnapshot(): boolean {
  return readStoredEnabled();
}

export function getDeviceLocationEnabledServerSnapshot(): boolean {
  return false;
}

export function setDeviceLocationEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(DEVICE_LOCATION_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(DEVICE_LOCATION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage failures in restricted browser modes
  }
  prefListeners.forEach((cb) => cb());
}

export function toggleDeviceLocationEnabled(): boolean {
  const next = !readStoredEnabled();
  setDeviceLocationEnabled(next);
  return next;
}

export function useDeviceLocationEnabled(): boolean {
  return useSyncExternalStore(
    subscribeDeviceLocationEnabled,
    getDeviceLocationEnabledSnapshot,
    getDeviceLocationEnabledServerSnapshot
  );
}

export function evaluateDeviceGpsStatus(
  enabled: boolean,
  position: DeviceGpsFix | null,
  errorReason: DeviceGpsErrorReason,
  now = Date.now()
): DeviceGpsStatus {
  if (!enabled) return 'off';
  if (errorReason) return 'error';
  if (!position) return 'connecting';
  const ageMs = now - position.updatedAt;
  if (position.accuracyM > GPS_GOOD_ACCURACY_M || ageMs > GPS_STALE_THRESHOLD_MS) {
    return 'weak';
  }
  return 'good';
}

export interface DeviceLocationStoreState {
  status: DeviceGpsStatus;
  errorReason: DeviceGpsErrorReason;
  position: DeviceGpsFix | null;
  setConnecting: () => void;
  setFix: (fix: DeviceGpsFix) => void;
  setError: (reason: Exclude<DeviceGpsErrorReason, null>) => void;
  markOff: () => void;
  refreshFreshness: (enabled: boolean) => void;
}

export const useDeviceLocationStore = create<DeviceLocationStoreState>((set, get) => ({
  status: 'off',
  errorReason: null,
  position: null,

  setConnecting: () =>
    set({
      status: 'connecting',
      errorReason: null,
    }),

  setFix: (fix) =>
    set({
      position: fix,
      errorReason: null,
      status: evaluateDeviceGpsStatus(true, fix, null, fix.updatedAt),
    }),

  setError: (reason) =>
    set({
      errorReason: reason,
      status: 'error',
    }),

  markOff: () =>
    set({
      status: 'off',
      errorReason: null,
      position: null,
    }),

  refreshFreshness: (enabled) => {
    const { position, errorReason, status } = get();
    const nextStatus = evaluateDeviceGpsStatus(enabled, position, errorReason);
    if (nextStatus !== status) {
      set({ status: nextStatus });
    }
  },
}));
