import { create } from 'zustand';
import { nextGpsTrackerSelection } from '@/lib/map/mapInteractions';
import type { GpsDevicePosition } from '@/lib/types/domain';

export const DEV_MOCK_GPS_ID = 'dev_mock_gps_tracker_1';
export const MAX_MOCK_GPS_TRACKERS = 4;

export type RadialNodeShape = 'circle' | 'hexagon' | 'sector';

interface MockGpsPreset {
  slotIndex: number;
  name: string;
  lat: number;
  lon: number;
  speedKmh: number;
  bearing: number;
  altitudeM: number;
  batteryPct: number;
}

const MOCK_GPS_PRESETS: MockGpsPreset[] = [
  {
    slotIndex: 1,
    name: 'GPS MOCKUP 1',
    lat: 49.2476,
    lon: 19.9922,
    speedKmh: 18.4,
    bearing: 45,
    altitudeM: 1120,
    batteryPct: 84,
  },
  {
    slotIndex: 2,
    name: 'GPS MOCKUP 2',
    lat: 49.254,
    lon: 20.004,
    speedKmh: 12.0,
    bearing: 135,
    altitudeM: 1065,
    batteryPct: 67,
  },
  {
    slotIndex: 3,
    name: 'GPS MOCKUP 3',
    lat: 49.241,
    lon: 19.981,
    speedKmh: 6.5,
    bearing: 225,
    altitudeM: 1190,
    batteryPct: 42,
  },
  {
    slotIndex: 4,
    name: 'GPS MOCKUP 4',
    lat: 49.2515,
    lon: 19.9755,
    speedKmh: 24.2,
    bearing: 315,
    altitudeM: 980,
    batteryPct: 16,
  },
];

function createMockDeviceFromPreset(
  preset: MockGpsPreset,
  overrideCenter?: { lat: number; lon: number }
): GpsDevicePosition {
  const now = new Date().toISOString();
  const lat = overrideCenter
    ? Number((overrideCenter.lat + (preset.slotIndex - 1) * 0.003).toFixed(6))
    : preset.lat;
  const lon = overrideCenter
    ? Number((overrideCenter.lon + (preset.slotIndex - 1) * 0.004).toFixed(6))
    : preset.lon;
  return {
    id: `dev_mock_gps_tracker_${preset.slotIndex}`,
    name: preset.name,
    lat,
    lon,
    speedKmh: preset.speedKmh,
    bearing: preset.bearing,
    altitudeM: preset.altitudeM,
    accuracyM: 4,
    batteryPct: preset.batteryPct,
    protocol: 'dev-mock',
    valid: true,
    updatedAt: now,
    receivedAt: now,
  };
}

export interface DevToolsFocusRequest {
  id: string;
  lat: number;
  lon: number;
  ts: number;
}

export interface DevToolsState {
  panelOpen: boolean;
  setPanelOpen: (open: boolean) => void;
  togglePanelOpen: () => void;
  mockGpsEnabled: boolean;
  setMockGpsEnabled: (enabled: boolean) => void;
  mockGpsDevices: GpsDevicePosition[];
  activeMockId: string;
  setActiveMockId: (id: string) => void;
  selectedMockIds: string[];
  selectMockDevice: (id: string, multi?: boolean) => void;
  dismissMockDevice: (id: string) => void;
  clearSelectedMockDevices: () => void;
  focusRequest: DevToolsFocusRequest | null;
  focusMockDevice: (device: GpsDevicePosition) => void;
  addMockGpsTracker: (center?: { lat: number; lon: number }) => GpsDevicePosition | null;
  removeMockGpsTracker: (id: string) => void;
  setMockGpsCoords: (
    lat: number,
    lon: number,
    altitudeM?: number | null,
    targetId?: string
  ) => void;
  stepMockGpsHeading: (targetId?: string) => void;
  showMobileSlotIndices: boolean;
  setShowMobileSlotIndices: (show: boolean) => void;
  radialMenuShape: RadialNodeShape;
  setRadialMenuShape: (shape: RadialNodeShape) => void;
  resetEphemeral: () => void;
}

const initialMock = createMockDeviceFromPreset(MOCK_GPS_PRESETS[0]);

export const useDevToolsStore = create<DevToolsState>((set, get) => ({
  panelOpen: false,
  setPanelOpen: (panelOpen) => set({ panelOpen }),
  togglePanelOpen: () => set((state) => ({ panelOpen: !state.panelOpen })),
  mockGpsEnabled: false,
  setMockGpsEnabled: (mockGpsEnabled) =>
    set((state) => {
      const now = new Date().toISOString();
      return {
        mockGpsEnabled,
        selectedMockIds: mockGpsEnabled ? state.selectedMockIds : [],
        mockGpsDevices: mockGpsEnabled
          ? state.mockGpsDevices.map((d) => ({
              ...d,
              updatedAt: now,
              receivedAt: now,
            }))
          : state.mockGpsDevices,
      };
    }),
  mockGpsDevices: [initialMock],
  activeMockId: initialMock.id,
  setActiveMockId: (activeMockId) => set({ activeMockId }),
  selectedMockIds: [],
  selectMockDevice: (id, multi = false) =>
    set((state) => ({
      selectedMockIds: nextGpsTrackerSelection(state.selectedMockIds, id, multi),
    })),
  dismissMockDevice: (id) =>
    set((state) => ({
      selectedMockIds: state.selectedMockIds.filter((item) => item !== id),
    })),
  clearSelectedMockDevices: () => set({ selectedMockIds: [] }),
  focusRequest: null,
  focusMockDevice: (device) =>
    set((state) => {
      const alreadySelected = state.selectedMockIds.includes(device.id);
      return {
        mockGpsEnabled: true,
        selectedMockIds: alreadySelected ? state.selectedMockIds : [device.id],
        focusRequest: {
          id: device.id,
          lat: device.lat,
          lon: device.lon,
          ts: Date.now(),
        },
      };
    }),

  addMockGpsTracker: (center) => {
    const state = get();
    if (state.mockGpsDevices.length >= MAX_MOCK_GPS_TRACKERS) {
      return null;
    }
    const usedIds = new Set(state.mockGpsDevices.map((d) => d.id));
    const nextPreset =
      MOCK_GPS_PRESETS.find(
        (p) => !usedIds.has(`dev_mock_gps_tracker_${p.slotIndex}`)
      ) ?? null;
    if (!nextPreset) return null;

    const created = createMockDeviceFromPreset(nextPreset, center);
    set({
      mockGpsEnabled: true,
      mockGpsDevices: [...state.mockGpsDevices, created],
      activeMockId: created.id,
    });
    return created;
  },

  removeMockGpsTracker: (id) =>
    set((state) => {
      if (state.mockGpsDevices.length <= 1) return state;
      const next = state.mockGpsDevices.filter((d) => d.id !== id);
      const nextActive =
        state.activeMockId === id
          ? next[next.length - 1]?.id ?? state.activeMockId
          : state.activeMockId;
      return {
        mockGpsDevices: next,
        activeMockId: nextActive,
        selectedMockIds: state.selectedMockIds.filter((item) => item !== id),
      };
    }),

  setMockGpsCoords: (lat, lon, altitudeM, targetId) =>
    set((state) => {
      const now = new Date().toISOString();
      const resolvedTargetId = targetId ?? state.activeMockId;
      return {
        mockGpsEnabled: true,
        mockGpsDevices: state.mockGpsDevices.map((d) =>
          d.id === resolvedTargetId
            ? {
                ...d,
                lat: Number(lat.toFixed(6)),
                lon: Number(lon.toFixed(6)),
                altitudeM:
                  typeof altitudeM === 'number' && Number.isFinite(altitudeM)
                    ? Math.round(altitudeM)
                    : d.altitudeM,
                updatedAt: now,
                receivedAt: now,
              }
            : d
        ),
      };
    }),

  stepMockGpsHeading: (targetId) =>
    set((state) => {
      const now = new Date().toISOString();
      const resolvedTargetId = targetId ?? state.activeMockId;
      return {
        mockGpsDevices: state.mockGpsDevices.map((d) => {
          if (d.id !== resolvedTargetId) return d;
          const prevBearing = typeof d.bearing === 'number' ? d.bearing : 0;
          return {
            ...d,
            bearing: (prevBearing + 45) % 360,
            updatedAt: now,
            receivedAt: now,
          };
        }),
      };
    }),

  showMobileSlotIndices: false,
  setShowMobileSlotIndices: (showMobileSlotIndices) => set({ showMobileSlotIndices }),
  radialMenuShape: 'circle',
  setRadialMenuShape: (radialMenuShape) => set({ radialMenuShape }),

  resetEphemeral: () =>
    set({
      panelOpen: false,
      mockGpsEnabled: false,
      selectedMockIds: [],
      focusRequest: null,
    }),
}));
