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
  rawParams?: Record<string, string>;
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
  setConnectionStatus: (status: 'disconnected' | 'connecting' | 'connected' | 'error') => void;
  devices: GpsDevicePosition[];
  updateDevice: (device: GpsDevicePosition) => void;
  fetchTelemetry: () => Promise<void>;
}

export const useGpsServerStore = create<GpsServerPluginState>((set, get) => ({
  enabled: true,
  setEnabled: (enabled) => set({ enabled }),
  serverUrl: '/api/traccar-webhook/{uniqueId}',
  setServerUrl: (serverUrl) => set({ serverUrl }),
  apiToken: '',
  setApiToken: (apiToken) => set({ apiToken }),
  pollingIntervalSec: 10,
  setPollingIntervalSec: (pollingIntervalSec) => set({ pollingIntervalSec }),
  connectionStatus: 'connected',
  setConnectionStatus: (connectionStatus) => set({ connectionStatus }),
  devices: [
    {
      id: 'patrol1_Horyzont_Track',
      name: 'patrol1',
      lat: 49.4242,
      lon: 20.9105,
      speedKmh: 4.2,
      batteryPct: 88,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'pojazd2_Horyzont_Track',
      name: 'pojazd2',
      lat: 49.4185,
      lon: 20.8950,
      speedKmh: 28.5,
      batteryPct: 94,
      updatedAt: new Date().toISOString(),
    },
  ],
  updateDevice: (device) =>
    set((state) => ({
      devices: state.devices.some((d) => d.id === device.id)
        ? state.devices.map((d) => (d.id === device.id ? device : d))
        : [...state.devices, device],
    })),
  fetchTelemetry: async () => {
    try {
      const res = await fetch('/api/traccar-webhook');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.devices) && data.devices.length > 0) {
        set({
          devices: data.devices,
          connectionStatus: 'connected',
        });
      }
    } catch {
      // Ignore network errors in offgrid mode
    }
  },
}));
