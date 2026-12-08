import { APP_VERSION } from '@/lib/version';
import { computeLayerContentHash } from '@/lib/formats/geojsonLayer';
import { createDefaultOperatorIdentity } from '@/lib/identity/operatorIdentity';
import {
  createDefaultOperationManifest,
  HQ_DEFAULT_OP_TEAM_ID,
} from '@/lib/operation/operationManifest';
import { createEmptyPoiCatalogs } from '@/lib/poi/poiCatalog';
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
    authorName: 'OP-01 · Koordynator Hub',
    status: 'active',
    horizonFeatureType: 'point_symbol',
    horizonStyle: {
      symbolId: 'base.observation_post',
      color: '#171717',
      scaleMode: 'fixed_screen',
      textContent: 'PO-1 Grzbiet Zachodni',
    },
    createdAt: '2026-11-30T15:10:00.000Z',
    updatedAt: '2026-11-30T15:10:00.000Z',
    movedAt: [],
    deactivatedAt: [],
    lifecycleLog: [
      {
        action: 'created',
        at: '2026-11-30T15:10:00.000Z',
        byUid: 'usr-op01-local',
        byName: 'OP-01 · Koordynator Hub',
      },
    ],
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
    authorName: 'OP-04 · Łączność LoRa',
    status: 'active',
    horizonFeatureType: 'point_symbol',
    horizonStyle: {
      symbolId: 'base.relay_mast',
      color: '#0e7490',
      scaleMode: 'fixed_screen',
      textContent: 'Węzeł Hub / Maszt VHF',
    },
    createdAt: '2026-11-30T15:15:00.000Z',
    updatedAt: '2026-11-30T15:15:00.000Z',
    movedAt: [],
    deactivatedAt: [],
    lifecycleLog: [
      {
        action: 'created',
        at: '2026-11-30T15:15:00.000Z',
        byUid: 'usr-op04-local',
        byName: 'OP-04 · Łączność LoRa',
      },
    ],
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
    authorName: 'OP-02 · Obserwator Alfa',
    status: 'active',
    horizonFeatureType: 'point_symbol',
    horizonStyle: {
      symbolId: 'base.peak_landmark',
      color: '#4d4d4d',
      scaleMode: 'fixed_screen',
      textContent: 'Przełęcz Północna',
    },
    createdAt: '2026-11-30T15:20:00.000Z',
    updatedAt: '2026-11-30T15:20:00.000Z',
    movedAt: [],
    deactivatedAt: [],
    lifecycleLog: [
      {
        action: 'created',
        at: '2026-11-30T15:20:00.000Z',
        byUid: 'usr-op02-local',
        byName: 'OP-02 · Obserwator Alfa',
      },
    ],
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
    authorName: 'OP-03 · Obserwator Bravo',
    status: 'active',
    horizonFeatureType: 'point_symbol',
    horizonStyle: {
      symbolId: 'base.hazard',
      color: '#dc2626',
      scaleMode: 'fixed_screen',
      textContent: 'Stromy Jar / Martwa Strefa',
    },
    createdAt: '2026-11-30T15:24:00.000Z',
    updatedAt: '2026-11-30T15:24:00.000Z',
    movedAt: [],
    deactivatedAt: [],
    lifecycleLog: [
      {
        action: 'created',
        at: '2026-11-30T15:24:00.000Z',
        byUid: 'usr-op03-local',
        byName: 'OP-03 · Obserwator Bravo',
      },
    ],
    syncStatus: 'synced_hub',
  },
];

const SEED_LAYER_OBSERVATION_META = {
  id: 'layer-observation',
  name: 'Założenia HQ · Obserwacja i łączność',
  fileName: '01-obserwacja.geojson',
  relativePath: 'layers/_hq/01-obserwacja.geojson',
  opTeamId: HQ_DEFAULT_OP_TEAM_ID,
  layerCat: 'obserwacja',
  immutable: true,
  author: {
    uid: 'hq-staff',
    displayName: 'Sztab (HQ)',
    identityMode: 'local_self_asserted' as const,
    publicKeyFingerprint: null,
    signature: null,
  },
};

const SEED_LAYER_TERRAIN_META = {
  id: 'layer-terrain-marks',
  name: 'Założenia HQ · Orientacja i zagrożenia',
  fileName: '02-orientacja.geojson',
  relativePath: 'layers/_hq/02-orientacja.geojson',
  opTeamId: HQ_DEFAULT_OP_TEAM_ID,
  layerCat: 'orientacja',
  immutable: true,
  author: {
    uid: 'hq-staff',
    displayName: 'Sztab (HQ)',
    identityMode: 'local_self_asserted' as const,
    publicKeyFingerprint: null,
    signature: null,
  },
};

export const DEFAULT_LAYERS: VectorLayer[] = [
  {
    ...SEED_LAYER_OBSERVATION_META,
    visible: true,
    locked: true,
    revision: 1,
    contentHash: computeLayerContentHash(SEED_LAYER_OBSERVATION_META, DEFAULT_OBJECTS),
    lastSyncedHash: null,
    updatedAt: '2026-11-30T15:50:00.000Z',
  },
  {
    ...SEED_LAYER_TERRAIN_META,
    visible: true,
    locked: true,
    revision: 1,
    contentHash: computeLayerContentHash(SEED_LAYER_TERRAIN_META, DEFAULT_OBJECTS),
    lastSyncedHash: null,
    updatedAt: '2026-11-30T15:50:00.000Z',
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
    workspaceMode: 'hq_create',
    modeSelected: false,
    identityLocked: false,
    operationId: DEFAULT_OPERATION_ID,
    operationName: DEFAULT_OPERATION_NAME,
    operationManifest: createDefaultOperationManifest(
      DEFAULT_OPERATION_ID,
      DEFAULT_OPERATION_NAME
    ),
    activeLayerId: DEFAULT_LAYERS[0].id,
    layers: DEFAULT_LAYERS,
    activeOperatorId: 'OP-01',
    operatorIdentity: createDefaultOperatorIdentity(),
    networkMode: 'online_hub',
    activeChannel: 'hub_custom',
    channelConfigs: DEFAULT_CHANNEL_CONFIGS,
    operators: buildDefaultOperators(),
    objects: DEFAULT_OBJECTS,
    reports: DEFAULT_REPORTS,
    outbox: [],
    visibilityConfig: DEFAULT_VISIBILITY_CONFIG,
    poiCatalogs: createEmptyPoiCatalogs(),
  };
}

export function createCleanHqOperationBundle(params: {
  operationId: string;
  operationName: string;
  prevBundle: AppStateBundle;
}): AppStateBundle {
  const { operationId, operationName, prevBundle } = params;
  const manifest = createDefaultOperationManifest(operationId, operationName);
  const now = new Date().toISOString();
  const hqAuthorName = prevBundle.operatorIdentity.displayName.trim() || 'Sztab (HQ)';
  const hqBaselineMeta = {
    id: `layer-hq-${manifest.operationId}`,
    name: `${manifest.name} · HQ`,
    fileName: '01-zalozenia-hq.geojson',
    relativePath: 'layers/_hq/01-zalozenia-hq.geojson',
    opTeamId: HQ_DEFAULT_OP_TEAM_ID,
    layerCat: 'zalozenia',
    immutable: true,
    author: {
      uid: prevBundle.operatorIdentity.uid,
      displayName: hqAuthorName,
      identityMode: prevBundle.operatorIdentity.identityMode,
      publicKeyFingerprint: prevBundle.operatorIdentity.publicKeyFingerprint,
      signature: null,
    },
  };
  const hqLayer: VectorLayer = {
    ...hqBaselineMeta,
    visible: true,
    locked: false,
    revision: 1,
    contentHash: computeLayerContentHash(hqBaselineMeta, []),
    lastSyncedHash: null,
    updatedAt: now,
  };

  return {
    ...prevBundle,
    exportedAt: now,
    workspaceMode: 'hq_create',
    modeSelected: true,
    identityLocked: false,
    operationId: manifest.operationId,
    operationName: manifest.name,
    operationManifest: manifest,
    operationRoster: {
      version: '1.0.0',
      hashAlgorithm: 'sha256',
      operationId: manifest.operationId,
      entries: [],
    },
    operatorIdentity: {
      ...prevBundle.operatorIdentity,
      opTeamId: HQ_DEFAULT_OP_TEAM_ID,
    },
    activeLayerId: hqLayer.id,
    layers: [hqLayer],
    objects: [],
    reports: [],
    outbox: [],
    poiCatalogs: createEmptyPoiCatalogs(),
  };
}
