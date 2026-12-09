import { create } from 'zustand';
import type { GpsDevicePosition } from '@/modules/gpsServer/gpsServerStore';

export const DEV_MOCK_GPS_ID = 'dev_mock_gps_tracker';

export interface DevToolsState {
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  togglePanelOpen: () => void;
  mockGpsEnabled: boolean;
  setMockGpsEnabled: (enabled: boolean) => void;
  mockGpsDevice: GpsDevicePosition;
  setMockGpsCoords: (lat: number, lon: number, altitudeM?: number | null) => void;
  stepMockGpsHeading: () => void;
}

function createInitialMockDevice(): GpsDevicePosition {
  const now = new Date().toISOString();
  return {
    id: DEV_MOCK_GPS_ID,
    name: 'GPS MOCKUP TRACKER',
    lat: 49.2476,
    lon: 19.9922,
    speedKmh: 18.4,
    bearing: 45,
    altitudeM: 1120,
    accuracyM: 4,
    batteryPct: 84,
    protocol: 'dev-mock',
    valid: true,
    updatedAt: now,
    receivedAt: now,
  };
}

export const useDevToolsStore = create<DevToolsState>((set) => ({
  panelOpen: false,
  setPanelOpen: (panelOpen) => set({ panelOpen }),
  togglePanelOpen: () => set((state) => ({ panelOpen: !state.panelOpen })),
  mockGpsEnabled: false,
  setMockGpsEnabled: (mockGpsEnabled) =>
    set((state) => ({
      mockGpsEnabled,
      mockGpsDevice: mockGpsEnabled
        ? {
            ...state.mockGpsDevice,
            updatedAt: new Date().toISOString(),
            receivedAt: new Date().toISOString(),
          }
        : state.mockGpsDevice,
    })),
  mockGpsDevice: createInitialMockDevice(),
  setMockGpsCoords: (lat, lon, altitudeM) =>
    set((state) => {
      const now = new Date().toISOString();
      return {
        mockGpsEnabled: true,
        mockGpsDevice: {
          ...state.mockGpsDevice,
          lat: Number(lat.toFixed(6)),
          lon: Number(lon.toFixed(6)),
          altitudeM:
            typeof altitudeM === 'number' && Number.isFinite(altitudeM)
              ? Math.round(altitudeM)
              : state.mockGpsDevice.altitudeM,
          updatedAt: now,
          receivedAt: now,
        },
      };
    }),
  stepMockGpsHeading: () =>
    set((state) => {
      const now = new Date().toISOString();
      const prevBearing =
        typeof state.mockGpsDevice.bearing === 'number'
          ? state.mockGpsDevice.bearing
          : 0;
      return {
        mockGpsDevice: {
          ...state.mockGpsDevice,
          bearing: (prevBearing + 45) % 360,
          updatedAt: now,
          receivedAt: now,
        },
      };
    }),
}));
