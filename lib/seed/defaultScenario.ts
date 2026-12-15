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
} from '@/lib/types/domain';

export function buildDefaultOperators(): OperatorProfile[] {
  return [];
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

export const DEFAULT_OPERATION_ID = 'nowa-operacja';
export const DEFAULT_OPERATION_NAME = 'Nowa operacja';

export const DEFAULT_OBJECTS: MapObject[] = [];

export const DEFAULT_LAYERS: VectorLayer[] = [];

export const DEFAULT_REPORTS: FieldReport[] = [];

export function createDefaultStateBundle(): AppStateBundle {
  return {
    schemaVersion: '1.0',
    appVersion: APP_VERSION,
    exportedAt: '2026-01-01T00:00:00.000Z',
    workspaceMode: 'hq_create',
    modeSelected: false,
    identityLocked: false,
    operationId: DEFAULT_OPERATION_ID,
    operationName: DEFAULT_OPERATION_NAME,
    operationManifest: createDefaultOperationManifest(
      DEFAULT_OPERATION_ID,
      DEFAULT_OPERATION_NAME
    ),
    activeLayerId: '',
    layers: [],
    activeOperatorId: '',
    operatorIdentity: createDefaultOperatorIdentity(),
    networkMode: 'online_hub',
    activeChannel: 'hub_custom',
    channelConfigs: DEFAULT_CHANNEL_CONFIGS,
    operators: [],
    objects: [],
    reports: [],
    outbox: [],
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
