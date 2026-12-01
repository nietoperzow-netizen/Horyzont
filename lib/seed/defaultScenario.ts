import { APP_VERSION } from '@/lib/version';
import type {
  AppStateBundle,
  ChannelConfig,
  FieldReport,
  MapObject,
  OperatorProfile,
  VectorLayer,
  VisibilityConfig,
} from '@/lib/types/domain';

export function buildDefaultOperators(): OperatorProfile[] {
  const roles = [
    'Koordynator Hub',
    'Obserwator Alfa',
    'Obserwator Bravo',
    'Łączność LoRa',
    'Zespół Terenowy',
  ];
  return Array.from({ length: 30 }, (_, idx) => {
    const num = String(idx + 1).padStart(2, '0');
    return {
      id: `OP-${num}`,
      callsign: `OP-${num}`,
      role: roles[idx % roles.length],
      online: idx < 18,
    };
  });
}

export const DEFAULT_CHANNEL_CONFIGS: ChannelConfig[] = [
  {
    channel: 'hub_custom',
    enabled: true,
    endpointHint: 'ws://hub-pi.local:8080/ws/exchange',
  },
  {
    channel: 'signal_bridge',
    enabled: true,
    endpointHint: 'http://hub-pi.local:8085/v2/send (signal-cli)',
  },
  {
    channel: 'self_hosted',
    enabled: true,
    endpointHint: 'http://hub-pi.local:6167/_matrix/client (Conduit / MQTT)',
  },
  {
    channel: 'radio_lora_vhf',
    enabled: true,
    endpointHint: 'serial:///dev/ttyUSB0 @ 9600bps (LoRa/VHF Bridge)',
  },
];

export const DEFAULT_OPERATION_ID = 'beskid-sadecki';
export const DEFAULT_OPERATION_NAME = 'Beskid Sądecki';

export const DEFAULT_LAYERS: VectorLayer[] = [
  {
    id: 'layer-observation',
    name: 'Obserwacja i łączność',
    fileName: '01-obserwacja.geojson',
    visible: true,
    locked: false,
    updatedAt: '2026-11-30T15:50:00.000Z',
  },
  {
    id: 'layer-terrain-marks',
    name: 'Orientacja i zagrożenia',
    fileName: '02-orientacja.geojson',
    visible: true,
    locked: false,
    updatedAt: '2026-11-30T15:50:00.000Z',
  },
];

// Jaworzyna Krynicka / Beskid Sądecki ridge & valley terrain (49.4235 N, 20.9035 E)
export const DEFAULT_OBJECTS: MapObject[] = [
  {
    id: 'obj-po-jaworzyna',
    layerId: 'layer-observation',
    kind: 'observation_post',
    name: 'PO-1 Grzbiet Zachodni',
    lat: 49.4218,
    lon: 20.9012,
    groundElevationM: 1094,
    heightOffsetM: 0,
    notesMd:
      'Główny punkt obserwacyjny na grzbiecie. Dobra widoczność na dolinę północną i przełęcz.',
    authorId: 'OP-01',
    updatedAt: '2026-11-30T15:10:00.000Z',
    syncStatus: 'synced_hub',
  },
  {
    id: 'obj-rl-maszt',
    layerId: 'layer-observation',
    kind: 'relay',
    name: 'Węzeł Hub / Maszt VHF',
    lat: 49.4295,
    lon: 20.9225,
    groundElevationM: 942,
    heightOffsetM: 6,
    notesMd:
      'Maszt przekaźnikowy z lokalnym Raspberry Pi i bramką pakietową LoRa/VHF.',
    authorId: 'OP-04',
    updatedAt: '2026-11-30T15:15:00.000Z',
    syncStatus: 'synced_hub',
  },
  {
    id: 'obj-lm-dolina',
    layerId: 'layer-terrain-marks',
    kind: 'landmark',
    name: 'Przełęcz Północna',
    lat: 49.4382,
    lon: 20.9095,
    groundElevationM: 765,
    heightOffsetM: 0,
    notesMd: 'Punkt orientacyjny na skrzyżowaniu dróg leśnych w dolinie.',
    authorId: 'OP-02',
    updatedAt: '2026-11-30T15:20:00.000Z',
    syncStatus: 'synced_hub',
  },
  {
    id: 'obj-hz-jar',
    layerId: 'layer-terrain-marks',
    kind: 'hazard',
    name: 'Stromy Jar / Martwa Strefa',
    lat: 49.4134,
    lon: 20.8842,
    groundElevationM: 712,
    heightOffsetM: 0,
    notesMd: 'Głębokie obniżenie terenu bez bezpośredniej widoczności z PO-1.',
    authorId: 'OP-03',
    updatedAt: '2026-11-30T15:24:00.000Z',
    syncStatus: 'synced_hub',
  },
];

export const DEFAULT_REPORTS: FieldReport[] = [
  {
    id: 'rep-001',
    authorId: 'OP-01',
    priority: 'routine',
    text: 'Stanowisko PO-1 rozstawione. Odczyt terenu i kanał huba stabilne.',
    linkedObjectId: 'obj-po-jaworzyna',
    lat: 49.4218,
    lon: 20.9012,
    targetChannel: 'hub_custom',
    createdAt: '2026-11-30T15:30:00.000Z',
    syncStatus: 'synced_hub',
  },
  {
    id: 'rep-002',
    authorId: 'OP-02',
    priority: 'priority',
    text: 'Przejazd na Przełęcz Północną otwarty, w dolinie słabszy zasięg VHF — zalecany przekaźnik.',
    linkedObjectId: 'obj-lm-dolina',
    lat: 49.4382,
    lon: 20.9095,
    targetChannel: 'signal_bridge',
    createdAt: '2026-11-30T15:42:00.000Z',
    syncStatus: 'synced_hub',
  },
  {
    id: 'rep-003',
    authorId: 'OP-04',
    priority: 'routine',
    text: 'Bramka pakietowa LoRa na Węźle gotowa na ramki poniżej 200 B.',
    linkedObjectId: 'obj-rl-maszt',
    lat: 49.4295,
    lon: 20.9225,
    targetChannel: 'radio_lora_vhf',
    createdAt: '2026-11-30T15:50:00.000Z',
    syncStatus: 'synced_hub',
  },
];

export const DEFAULT_VISIBILITY_CONFIG: VisibilityConfig = {
  observerObjectId: 'obj-po-jaworzyna',
  observerLat: 49.4218,
  observerLon: 20.9012,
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

export function createDefaultStateBundle(): AppStateBundle {
  return {
    schemaVersion: '1.0',
    appVersion: APP_VERSION,
    exportedAt: '2026-11-30T15:50:00.000Z',
    operationId: DEFAULT_OPERATION_ID,
    operationName: DEFAULT_OPERATION_NAME,
    activeLayerId: DEFAULT_LAYERS[0].id,
    layers: DEFAULT_LAYERS,
    activeOperatorId: 'OP-01',
    networkMode: 'online_hub',
    activeChannel: 'hub_custom',
    channelConfigs: DEFAULT_CHANNEL_CONFIGS,
    operators: buildDefaultOperators(),
    objects: DEFAULT_OBJECTS,
    reports: DEFAULT_REPORTS,
    outbox: [],
    visibilityConfig: DEFAULT_VISIBILITY_CONFIG,
  };
}
