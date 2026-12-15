import { APP_VERSION } from '@/lib/version';
import { computeLayerContentHash } from '@/lib/formats/geojsonLayer';
import {
  createDefaultOperatorIdentity,
  toLayerAuthorSignature,
} from '@/lib/identity/operatorIdentity';
import {
  HQ_DEFAULT_OP_TEAM_ID,
  normalizeOperationManifest,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import { normalizeOperationRoster } from '@/lib/operation/roster';
import { normalizePoiCatalogs } from '@/lib/poi/poiCatalog';
import {
  DEFAULT_OPERATION_ID,
  DEFAULT_OPERATION_NAME,
} from '@/lib/seed/defaultScenario';
import { mapObjectKindToDefaultSymbolId } from '@/lib/symbols/symbolRegistry';
import type {
  AppStateBundle,
  MapObject,
  OperatorIdentity,
  VectorLayer,
  WorkspaceMode,
} from '@/lib/types/domain';

export function normalizeAppStateBundle(bundle: AppStateBundle): AppStateBundle {
  const operationId = bundle.operationId || DEFAULT_OPERATION_ID;
  const operationName = bundle.operationName || DEFAULT_OPERATION_NAME;
  const operationManifest = normalizeOperationManifest(
    (bundle as Partial<AppStateBundle>).operationManifest,
    operationId,
    operationName
  );

  const workspaceMode: WorkspaceMode =
    bundle.workspaceMode === 'field_join' ? 'field_join' : 'hq_create';

  const defaultIdentity = createDefaultOperatorIdentity();
  const rawIdentity = (bundle as Partial<AppStateBundle>).operatorIdentity;
  const isLegacyDefault =
    rawIdentity &&
    rawIdentity.uid === 'usr-op01-local' &&
    rawIdentity.displayName === 'OP-01';

  const resolvedDefaultOpTeam = resolveOperatorOpTeam(
    operationManifest,
    defaultIdentity.opTeamId,
    workspaceMode
  );

  const rawLegacyOpTeamId = (() => {
    if (!rawIdentity || typeof rawIdentity !== 'object') return null;
    const rec = rawIdentity as unknown as { opTeamId?: unknown; teamId?: unknown };
    if (typeof rec.opTeamId === 'string' && rec.opTeamId.trim()) {
      return rec.opTeamId.trim();
    }
    if (typeof rec.teamId === 'string' && rec.teamId.trim()) {
      return rec.teamId.trim();
    }
    return null;
  })();

  const operatorIdentity: OperatorIdentity =
    rawIdentity &&
    typeof rawIdentity === 'object' &&
    typeof rawIdentity.uid === 'string' &&
    typeof rawIdentity.displayName === 'string' &&
    !isLegacyDefault
      ? {
          uid: rawIdentity.uid.trim() || defaultIdentity.uid,
          displayName: rawIdentity.displayName.trim(),
          opTeamId: rawLegacyOpTeamId
            ? resolveOperatorOpTeam(operationManifest, rawLegacyOpTeamId, workspaceMode).id
            : resolvedDefaultOpTeam.id,
          identityMode: rawIdentity.identityMode ?? 'local_self_asserted',
          publicKeyFingerprint: rawIdentity.publicKeyFingerprint ?? null,
          centralIssuerUrl: rawIdentity.centralIssuerUrl ?? null,
        }
      : {
          ...defaultIdentity,
          opTeamId: resolvedDefaultOpTeam.id,
        };

  const rawLayers = Array.isArray(bundle.layers) ? bundle.layers : [];

  const validLayerIds = new Set(rawLayers.map((l) => l.id));
  const fallbackLayerId = rawLayers[0]?.id ?? '';
  const activeLayerId =
    typeof bundle.activeLayerId === 'string' && validLayerIds.has(bundle.activeLayerId)
      ? bundle.activeLayerId
      : fallbackLayerId;

  const objects: MapObject[] = (Array.isArray(bundle.objects) ? bundle.objects : [])
    .filter((rawObj) => {
      const objLayerId =
        rawObj && typeof rawObj.layerId === 'string' ? rawObj.layerId : '';
      return validLayerIds.has(objLayerId) || Boolean(fallbackLayerId);
    })
    .map((rawObj) => {
    const obj = rawObj as Partial<MapObject> &
      Pick<
        MapObject,
        | 'id'
        | 'kind'
        | 'name'
        | 'lat'
        | 'lon'
        | 'groundElevationM'
        | 'heightOffsetM'
        | 'notesMd'
        | 'authorId'
        | 'updatedAt'
        | 'syncStatus'
      >;
    const layerId =
      typeof obj.layerId === 'string' && validLayerIds.has(obj.layerId)
        ? obj.layerId
        : fallbackLayerId;
    const createdAt =
      typeof obj.createdAt === 'string' && obj.createdAt.trim()
        ? obj.createdAt
        : obj.updatedAt;
    const authorName =
      typeof obj.authorName === 'string' && obj.authorName.trim()
        ? obj.authorName
        : obj.authorId || operatorIdentity.displayName;
    const status = obj.status === 'inactive' ? 'inactive' : 'active';
    const movedAt = Array.isArray(obj.movedAt) ? obj.movedAt : [];
    const deactivatedAt = Array.isArray(obj.deactivatedAt) ? obj.deactivatedAt : [];
    const lifecycleLog =
      Array.isArray(obj.lifecycleLog) && obj.lifecycleLog.length > 0
        ? obj.lifecycleLog
        : [
            {
              action: 'created' as const,
              at: createdAt,
              byUid: obj.authorId || operatorIdentity.uid,
              byName: authorName,
            },
          ];

    const isPointGeom = !obj.geometryType || obj.geometryType === 'Point';
    const shouldUpgradeToPointSymbol =
      isPointGeom && (!obj.horizonFeatureType || obj.horizonFeatureType === 'map_object');

    const horizonFeatureType = shouldUpgradeToPointSymbol
      ? ('point_symbol' as const)
      : obj.horizonFeatureType;
    const horizonStyle = shouldUpgradeToPointSymbol
      ? {
          scaleMode: 'fixed_screen' as const,
          textContent: obj.name,
          ...obj.horizonStyle,
          symbolId:
            obj.horizonStyle?.symbolId ?? mapObjectKindToDefaultSymbolId(obj.kind),
        }
      : obj.horizonStyle;

    return {
      ...obj,
      layerId,
      authorName,
      status,
      ...(horizonFeatureType ? { horizonFeatureType } : {}),
      ...(horizonStyle ? { horizonStyle } : {}),
      createdAt,
      movedAt,
      deactivatedAt,
      lifecycleLog,
    };
  });

  const layers: VectorLayer[] = rawLayers.map((rawLayer) => {
    const partial = rawLayer as Partial<VectorLayer> & {
      teamId?: unknown;
      category?: unknown;
    } & Pick<VectorLayer, 'id' | 'name' | 'fileName' | 'visible' | 'updatedAt'>;
    const immutable =
      typeof partial.immutable === 'boolean' ? partial.immutable : false;
    const opTeamId =
      typeof partial.opTeamId === 'string' && partial.opTeamId.trim()
        ? partial.opTeamId.trim()
        : typeof partial.teamId === 'string' && partial.teamId.trim()
          ? partial.teamId.trim()
          : immutable
            ? HQ_DEFAULT_OP_TEAM_ID
            : undefined;
    const layerCat =
      typeof partial.layerCat === 'string' && partial.layerCat.trim()
        ? partial.layerCat.trim()
        : typeof partial.category === 'string' && partial.category.trim()
          ? partial.category.trim()
          : undefined;
    const relativePath =
      typeof partial.relativePath === 'string' && partial.relativePath.trim()
        ? partial.relativePath.trim()
        : immutable
          ? `layers/_hq/${partial.fileName}`
          : opTeamId
            ? `layers/${opTeamId}/${partial.fileName}`
            : `layers/${partial.fileName}`;

    const author =
      partial.author &&
      typeof partial.author === 'object' &&
      typeof partial.author.uid === 'string'
        ? partial.author
        : toLayerAuthorSignature(operatorIdentity);
    const revision =
      typeof partial.revision === 'number' &&
      Number.isFinite(partial.revision) &&
      partial.revision >= 1
        ? Math.floor(partial.revision)
        : 1;
    const contentHash =
      typeof partial.contentHash === 'string' && partial.contentHash.trim()
        ? partial.contentHash
        : computeLayerContentHash(
            {
              id: partial.id,
              name: partial.name,
              fileName: partial.fileName,
              immutable,
              opTeamId,
              author,
            },
            objects
          );
    return {
      id: partial.id,
      name: partial.name,
      fileName: partial.fileName,
      relativePath,
      ...(opTeamId ? { opTeamId } : {}),
      ...(layerCat ? { layerCat } : {}),
      immutable,
      visible: Boolean(partial.visible),
      locked: immutable ? true : typeof partial.locked === 'boolean' ? partial.locked : true,
      revision,
      contentHash,
      lastSyncedHash:
        typeof partial.lastSyncedHash === 'string' ? partial.lastSyncedHash : null,
      author,
      updatedAt: partial.updatedAt,
    };
  });

  const modeSelected =
    typeof bundle.modeSelected === 'boolean' ? bundle.modeSelected : true;
  const identityLocked = Boolean(bundle.identityLocked);
  const operationRoster = normalizeOperationRoster(
    bundle.operationRoster,
    operationManifest.operationId
  );
  const poiCatalogs = normalizePoiCatalogs(
    (bundle as Partial<AppStateBundle>).poiCatalogs
  );

  const cleanBundle = { ...bundle } as AppStateBundle & {
    visibilityConfig?: unknown;
  };
  delete cleanBundle.visibilityConfig;

  return {
    ...cleanBundle,
    networkMode: 'online_hub',
    workspaceMode,
    modeSelected,
    identityLocked,
    operationId: operationManifest.operationId,
    operationName: operationManifest.name,
    operationManifest,
    ...(operationRoster ? { operationRoster } : {}),
    activeLayerId,
    operatorIdentity,
    layers,
    objects,
    poiCatalogs,
  };
}

export function serializeStateBundle(bundle: AppStateBundle): string {
  const cleanBundle = { ...bundle } as AppStateBundle & {
    visibilityConfig?: unknown;
  };
  delete cleanBundle.visibilityConfig;

  return JSON.stringify(
    {
      ...cleanBundle,
      schemaVersion: '1.0',
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function parseStateBundle(rawJson: string): AppStateBundle {
  const parsed = JSON.parse(rawJson) as Partial<AppStateBundle>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    parsed.schemaVersion !== '1.0' ||
    !Array.isArray(parsed.objects) ||
    !Array.isArray(parsed.reports) ||
    !Array.isArray(parsed.operators)
  ) {
    throw new Error('Invalid JSON state bundle schema');
  }
  return normalizeAppStateBundle(parsed as AppStateBundle);
}

export function triggerTextDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
