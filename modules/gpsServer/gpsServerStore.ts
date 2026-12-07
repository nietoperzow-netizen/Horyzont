import { create } from 'zustand';

export interface GpsDevicePosition {
  id: string;
  name: string;
  lat: number;
  lon: number;
  speedKmh: number;
  bearing?: number | null;
  altitudeM?: number | null;
  accuracyM?: number | null;
  batteryPct?: number | null;
  protocol?: string | null;
  valid?: boolean | null;
  updatedAt: string;
  receivedAt?: string;
}

export type GpsStorageBackend = 'upstash-redis' | 'memory' | 'unknown';

export interface GpsFocusRequest {
  id: string;
  lat: number;
  lon: number;
  ts: number;
}

export interface GpsServerPluginState {
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
  serverUrl: string;
  setServerUrl: (url: string) => void;
  apiToken: string;
  setApiToken: (token: string) => void;
  pollingIntervalSec: number;
  setPollingIntervalSec: (sec: number) => void;
  connectionStatus: 'disconnected' | 'connecting' | 'connected' | 'error';
  setConnectionStatus: (
    status: 'disconnected' | 'connecting' | 'connected' | 'error'
  ) => void;
  storageBackend: GpsStorageBackend;
  keyPrefix: string | null;
  lastSyncAt: string | null;
  devices: GpsDevicePosition[];
  selectedDeviceId: string | null;
  setSelectedDeviceId: (id: string | null) => void;
  focusRequest: GpsFocusRequest | null;
  focusDevice: (device: GpsDevicePosition) => void;
  updateDevice: (device: GpsDevicePosition) => void;
  removeDevice: (id: string) => Promise<void>;
  fetchTelemetry: () => Promise<void>;
}

export const useGpsServerStore = create<GpsServerPluginState>((set, get) => ({
  enabled: true,
  setEnabled: (enabled) =>
    set({
      enabled,
      connectionStatus: enabled ? 'connecting' : 'disconnected',
      selectedDeviceId: enabled ? get().selectedDeviceId : null,
    }),
  serverUrl: '/api/traccar-webhook/{uniqueId}',
  setServerUrl: (serverUrl) => set({ serverUrl }),
  apiToken: '',
  setApiToken: (apiToken) => set({ apiToken }),
  pollingIntervalSec: 10,
  setPollingIntervalSec: (pollingIntervalSec) =>
    set({ pollingIntervalSec: Math.max(5, Math.min(60, pollingIntervalSec)) }),
  connectionStatus: 'connecting',
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  storageBackend: 'unknown',
  keyPrefix: null,
  lastSyncAt: null,
  devices: [],
  selectedDeviceId: null,
  setSelectedDeviceId: (selectedDeviceId) => set({ selectedDeviceId }),
  focusRequest: null,
  focusDevice: (device) =>
    set({
      selectedDeviceId: device.id,
      focusRequest: {
        id: device.id,
        lat: device.lat,
        lon: device.lon,
        ts: Date.now(),
      },
    }),
  updateDevice: (device) =>
    set((state) => ({
      devices: state.devices.some((d) => d.id === device.id)
        ? state.devices.map((d) => (d.id === device.id ? device : d))
        : [...state.devices, device],
    })),
  removeDevice: async (id) => {
    set((state) => ({
      devices: state.devices.filter((d) => d.id !== id),
      selectedDeviceId:
        state.selectedDeviceId === id ? null : state.selectedDeviceId,
    }));

    try {
      const res = await fetch(
        `/api/traccar-webhook?id=${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          cache: 'no-store',
        }
      );
      if (res.ok) {
        await get().fetchTelemetry();
      }
    } catch {
      // Ignore transient network errors in offgrid mode
    }
  },
  fetchTelemetry: async () => {
    if (!get().enabled) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      set({ connectionStatus: 'disconnected' });
      return;
    }

    try {
      const res = await fetch('/api/traccar-webhook', {
        cache: 'no-store',
      });
      if (!res.ok) {
        set({ connectionStatus: 'error' });
        return;
      }

      const data = (await res.json()) as {
        ok?: boolean;
        devices?: GpsDevicePosition[];
        storageBackend?: GpsStorageBackend;
        keyPrefix?: string;
        timestamp?: string;
      };

      const nextDevices = Array.isArray(data.devices) ? data.devices : [];
      const currentSelected = get().selectedDeviceId;
      const stillExists =
        currentSelected !== null &&
        nextDevices.some((d) => d.id === currentSelected);

      set({
        devices: nextDevices,
        selectedDeviceId: stillExists ? currentSelected : null,
        connectionStatus: 'connected',
        storageBackend:
          data.storageBackend === 'upstash-redis' ||
          data.storageBackend === 'memory'
            ? data.storageBackend
            : 'unknown',
        keyPrefix: typeof data.keyPrefix === 'string' ? data.keyPrefix : null,
        lastSyncAt:
          typeof data.timestamp === 'string'
            ? data.timestamp
            : new Date().toISOString(),
      });
    } catch {
      // Fail silently in offline / offgrid environments without disrupting the map
      set({ connectionStatus: 'disconnected' });
    }
  },
}));
