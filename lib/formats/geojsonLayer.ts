import { sha256HexSync } from '@/lib/crypto/sha256';
import {
  createDefaultOperatorIdentity,
  toLayerAuthorSignature,
} from '@/lib/identity/operatorIdentity';
import { mapObjectKindToDefaultSymbolId } from '@/lib/symbols/symbolRegistry';
import type {
  HorizonFeatureType,
  HorizonGeometryType,
  HorizonObjectGroup,
  HorizonStyleMetadata,
  IdentityMode,
  LayerAuthorSignature,
  MapObject,
  MapObjectKind,
  ObjectLifecycleAction,
  ObjectLifecycleEvent,
  ObjectStatus,
  OperatorIdentity,
  PhotoAttachmentRef,
  VectorLayer,
} from '@/lib/types/domain';

const VALID_KINDS = new Set<MapObjectKind>([
  'observation_post',
  'relay',
  'landmark',
  'hazard',
]);

const VALID_FEATURE_TYPES = new Set<HorizonFeatureType>([
  'map_object',
  'point_symbol',
  'text_annotation',
  'vector_drawing',
  'media_frame',
]);

const VALID_IDENTITY_MODES = new Set<IdentityMode>([
  'local_self_asserted',
  'drive_directory_matched',
  'central_verified',
]);

const VALID_LIFECYCLE_ACTIONS = new Set<ObjectLifecycleAction>([
  'created',
  'moved',
  'deactivated',
  'reactivated',
  'edited',
]);

export function slugifyLayerFileName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9_.-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = normalized || 'layer';
  return base.toLowerCase().endsWith('.geojson') ? base : `${base}.geojson`;
}

export function computeLayerContentHash(
  layer: Pick<
    VectorLayer,
    'id' | 'name' | 'fileName' | 'author' | 'immutable' | 'opTeamId' | 'groups'
  >,
  objects: MapObject[]
): string {
  // Preserve array order (z-order) so reordering objects invalidates the hash
  const canonicalObjects = objects
    .filter((o) => o.layerId === layer.id)
    .map((obj) => ({
      id: obj.id,
      kind: obj.kind,
      name: obj.name,
      lat: Number(obj.lat.toFixed(6)),
      lon: Number(obj.lon.toFixed(6)),
      groundElevationM: obj.groundElevationM,
      heightOffsetM: obj.heightOffsetM,
      notesMd: obj.notesMd,
      authorId: obj.authorId,
      authorName: obj.authorName,
      status: obj.status,
      createdAt: obj.createdAt,
      updatedAt: obj.updatedAt,
      movedAt: obj.movedAt,
      deactivatedAt: obj.deactivatedAt,
      lifecycleLog: obj.lifecycleLog,
      attachments: obj.attachments ?? [],
      horizonFeatureType: obj.horizonFeatureType ?? 'map_object',
      geometryType: obj.geometryType ?? 'Point',
      coordinates: obj.coordinates ?? null,
      horizonStyle: obj.horizonStyle ?? null,
      locked: Boolean(obj.locked),
      horizonGroupId: obj.horizonGroupId ?? null,
    }));

  const canonicalGroups = (layer.groups ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    collapsed: Boolean(g.collapsed),
    locked: Boolean(g.locked),
    visible: g.visible !== false,
  }));

  const payload = JSON.stringify({
    id: layer.id,
    name: layer.name,
    fileName: layer.fileName,
    immutable: Boolean(layer.immutable),
    opTeamId: layer.opTeamId ?? null,
    authorUid: layer.author.uid,
    groups: canonicalGroups,
    objects: canonicalObjects,
  });

  return sha256HexSync(payload);
}

function buildFeatureGeometry(obj: MapObject): GeoJSON.Geometry {
  if (
    obj.geometryType === 'LineString' &&
    Array.isArray(obj.coordinates) &&
    obj.coordinates.length >= 2 &&
    Array.isArray(obj.coordinates[0]) &&
    typeof obj.coordinates[0][0] === 'number'
  ) {
    return {
      type: 'LineString',
      coordinates: obj.coordinates as number[][],
    };
  }
  if (
    obj.geometryType === 'Polygon' &&
    Array.isArray(obj.coordinates) &&
    obj.coordinates.length > 0 &&
    Array.isArray(obj.coordinates[0]) &&
    Array.isArray(obj.coordinates[0][0])
  ) {
    return {
      type: 'Polygon',
      coordinates: obj.coordinates as number[][][],
    };
  }
  return {
    type: 'Point',
    coordinates: [obj.lon, obj.lat],
  };
}

export function layerToGeoJson(
  layer: VectorLayer,
  objects: MapObject[]
): GeoJSON.FeatureCollection {
  const layerObjects = objects.filter((o) => o.layerId === layer.id);
  return {
    type: 'FeatureCollection',
    features: layerObjects.map((obj) => ({
      type: 'Feature',
      id: obj.id,
      geometry: buildFeatureGeometry(obj),
      properties: {
        id: obj.id,
        horizonType: obj.horizonFeatureType ?? 'map_object',
        layerId: obj.layerId,
        kind: obj.kind,
        name: obj.name,
        groundElevationM: obj.groundElevationM,
        heightOffsetM: obj.heightOffsetM,
        notesMd: obj.notesMd,
        authorId: obj.authorId,
        authorName: obj.authorName,
        status: obj.status,
        createdAt: obj.createdAt,
        updatedAt: obj.updatedAt,
        movedAt: obj.movedAt,
        deactivatedAt: obj.deactivatedAt,
        lifecycleLog: obj.lifecycleLog,
        ...(obj.locked ? { locked: true } : {}),
        ...(obj.horizonGroupId ? { horizonGroupId: obj.horizonGroupId } : {}),
        ...(obj.horizonStyle ? { horizonStyle: obj.horizonStyle } : {}),
        ...(obj.attachments && obj.attachments.length > 0
          ? { attachments: obj.attachments }
          : {}),
      },
    })),
  };
}

export function serializeLayerGeoJson(
  layer: VectorLayer,
  objects: MapObject[]
): string {
  const fc = layerToGeoJson(layer, objects);
  const groups = layer.groups && layer.groups.length > 0 ? layer.groups : undefined;
  return JSON.stringify(
    {
      ...fc,
      name: layer.name,
      ...(groups ? { metadata: { horizonGroups: groups } } : {}),
      horizonLayer: {
        id: layer.id,
        fileName: layer.fileName,
        ...(layer.relativePath ? { relativePath: layer.relativePath } : {}),
        ...(layer.opTeamId ? { opTeamId: layer.opTeamId } : {}),
        ...(layer.layerCat ? { layerCat: layer.layerCat } : {}),
        immutable: Boolean(layer.immutable),
        revision: layer.revision,
        contentHash: layer.contentHash,
        author: layer.author,
        updatedAt: layer.updatedAt,
      },
    },
    null,
    2
  );
}

function extractGeometryPayload(geometry: GeoJSON.Geometry | null | undefined): {
  anchor: [number, number];
  geometryType: HorizonGeometryType;
  coordinates?: number[][] | number[][][];
} | null {
  if (!geometry) return null;
  if (geometry.type === 'Point') {
    const [lon, lat] = geometry.coordinates;
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      return { anchor: [lat, lon], geometryType: 'Point' };
    }
  }
  if (geometry.type === 'MultiPoint' && geometry.coordinates.length > 0) {
    const [lon, lat] = geometry.coordinates[0];
    if (Number.isFinite(lon) && Number.isFinite(lat)) {
      return { anchor: [lat, lon], geometryType: 'Point' };
    }
  }
  if (geometry.type === 'LineString' && geometry.coordinates.length > 0) {
    const validPts = geometry.coordinates.filter(
      (pt) => Array.isArray(pt) && pt.length >= 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])
    );
    if (validPts.length === 0) return null;
    let sumLat = 0;
    let sumLon = 0;
    for (const pt of validPts) {
      sumLon += pt[0];
      sumLat += pt[1];
    }
    return {
      anchor: [sumLat / validPts.length, sumLon / validPts.length],
      geometryType: validPts.length >= 2 ? 'LineString' : 'Point',
      coordinates: validPts.length >= 2 ? validPts.map((pt) => [pt[0], pt[1]]) : undefined,
    };
  }
  if (
    geometry.type === 'Polygon' &&
    geometry.coordinates.length > 0 &&
    geometry.coordinates[0].length > 0
  ) {
    const ring = geometry.coordinates[0];
    let sumLat = 0;
    let sumLon = 0;
    for (const pt of ring) {
      sumLon += pt[0];
      sumLat += pt[1];
    }
    return {
      anchor: [sumLat / ring.length, sumLon / ring.length],
      geometryType: 'Polygon',
      coordinates: geometry.coordinates.map((r) => r.map((pt) => [pt[0], pt[1]])),
    };
  }
  return null;
}

function parseAuthorSignature(
  rawAuthor: unknown,
  fallbackIdentity: OperatorIdentity
): LayerAuthorSignature {
  if (rawAuthor && typeof rawAuthor === 'object') {
    const a = rawAuthor as Record<string, unknown>;
    const uid =
      typeof a.uid === 'string' && a.uid.trim()
        ? a.uid.trim()
        : fallbackIdentity.uid;
    const displayName =
      typeof a.displayName === 'string' && a.displayName.trim()
        ? a.displayName.trim()
        : fallbackIdentity.displayName.trim() || 'user';
    const identityMode: IdentityMode =
      typeof a.identityMode === 'string' &&
      VALID_IDENTITY_MODES.has(a.identityMode as IdentityMode)
        ? (a.identityMode as IdentityMode)
        : 'local_self_asserted';
    const publicKeyFingerprint =
      typeof a.publicKeyFingerprint === 'string' ? a.publicKeyFingerprint : null;
    const signature = typeof a.signature === 'string' ? a.signature : null;
    return {
      uid,
      displayName,
      identityMode,
      publicKeyFingerprint,
      signature,
    };
  }
  return toLayerAuthorSignature(fallbackIdentity);
}

function parseStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function parseLifecycleLog(
  raw: unknown,
  fallbackAt: string,
  fallbackUid: string,
  fallbackName: string
): ObjectLifecycleEvent[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [
      {
        action: 'created',
        at: fallbackAt,
        byUid: fallbackUid,
        byName: fallbackName,
      },
    ];
  }
  const parsed: ObjectLifecycleEvent[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const entry = item as Record<string, unknown>;
    const action: ObjectLifecycleAction =
      typeof entry.action === 'string' &&
      VALID_LIFECYCLE_ACTIONS.has(entry.action as ObjectLifecycleAction)
        ? (entry.action as ObjectLifecycleAction)
        : 'edited';
    const at = typeof entry.at === 'string' && entry.at.trim() ? entry.at : fallbackAt;
    const byUid =
      typeof entry.byUid === 'string' && entry.byUid.trim() ? entry.byUid : fallbackUid;
    const byName =
      typeof entry.byName === 'string' && entry.byName.trim()
        ? entry.byName
        : fallbackName;
    let coordinates: [number, number] | undefined;
    if (
      Array.isArray(entry.coordinates) &&
      entry.coordinates.length >= 2 &&
      typeof entry.coordinates[0] === 'number' &&
      typeof entry.coordinates[1] === 'number'
    ) {
      coordinates = [entry.coordinates[0], entry.coordinates[1]];
    }
    parsed.push({
      action,
      at,
      byUid,
      byName,
      ...(coordinates ? { coordinates } : {}),
    });
  }
  return parsed.length > 0
    ? parsed
    : [
        {
          action: 'created',
          at: fallbackAt,
          byUid: fallbackUid,
          byName: fallbackName,
        },
      ];
}

export interface ImportedGeoJsonLayerPayload {
  layerName: string;
  fileName: string;
  relativePath?: string;
  opTeamId?: string;
  layerCat?: string;
  immutable: boolean;
  locked: boolean;
  revision: number;
  contentHash: string | null;
  author: LayerAuthorSignature;
  groups?: HorizonObjectGroup[];
  objects: Array<Omit<MapObject, 'layerId' | 'syncStatus'>>;
}

export function parseGeoJsonToLayerImport(
  rawJson: string,
  fallbackFileName: string,
  fallbackIdentity?: OperatorIdentity,
  fallbackRelativePath?: string
): ImportedGeoJsonLayerPayload {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    parsed.type !== 'FeatureCollection' ||
    !Array.isArray(parsed.features)
  ) {
    throw new Error('Invalid GeoJSON FeatureCollection');
  }

  const identity = fallbackIdentity ?? createDefaultOperatorIdentity();
  const meta =
    parsed.horizonLayer && typeof parsed.horizonLayer === 'object'
      ? (parsed.horizonLayer as Record<string, unknown>)
      : null;

  const baseName = fallbackFileName.replace(/\.(geo)?json$/i, '') || 'Imported Layer';
  const layerName =
    typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim()
      : baseName;

  const fileName =
    meta && typeof meta.fileName === 'string' && meta.fileName.trim()
      ? slugifyLayerFileName(meta.fileName.trim())
      : slugifyLayerFileName(fallbackFileName);

  const relativePath =
    meta && typeof meta.relativePath === 'string' && meta.relativePath.trim()
      ? meta.relativePath.trim()
      : fallbackRelativePath;
  const opTeamId =
    meta && typeof meta.opTeamId === 'string' && meta.opTeamId.trim()
      ? meta.opTeamId.trim()
      : meta && typeof meta.teamId === 'string' && meta.teamId.trim()
        ? meta.teamId.trim()
        : undefined;
  const layerCat =
    meta && typeof meta.layerCat === 'string' && meta.layerCat.trim()
      ? meta.layerCat.trim()
      : meta && typeof meta.category === 'string' && meta.category.trim()
        ? meta.category.trim()
        : undefined;
  const immutable =
    typeof meta?.immutable === 'boolean'
      ? meta.immutable
      : Boolean(relativePath && relativePath.includes('/_hq/'));

  // Imported/shared layers always default to locked in UI
  const locked = immutable ? true : typeof meta?.locked === 'boolean' ? meta.locked : true;
  const revision =
    typeof meta?.revision === 'number' &&
    Number.isFinite(meta.revision) &&
    meta.revision >= 1
      ? Math.floor(meta.revision)
      : 1;
  const author = parseAuthorSignature(meta?.author, identity);
  const contentHash =
    typeof meta?.contentHash === 'string' && meta.contentHash.trim()
      ? meta.contentHash.trim()
      : null;

  const metadataBlock =
    parsed.metadata && typeof parsed.metadata === 'object'
      ? (parsed.metadata as Record<string, unknown>)
      : null;
  const rawGroups = Array.isArray(metadataBlock?.horizonGroups)
    ? metadataBlock.horizonGroups
    : [];
  const groups: HorizonObjectGroup[] = [];
  for (const g of rawGroups) {
    if (!g || typeof g !== 'object') continue;
    const gr = g as Record<string, unknown>;
    if (typeof gr.id === 'string' && gr.id.trim() && typeof gr.name === 'string') {
      groups.push({
        id: gr.id.trim(),
        name: gr.name.trim() || gr.id.trim(),
        ...(typeof gr.collapsed === 'boolean' ? { collapsed: gr.collapsed } : {}),
        ...(typeof gr.locked === 'boolean' ? { locked: gr.locked } : {}),
        ...(typeof gr.visible === 'boolean' ? { visible: gr.visible } : {}),
      });
    }
  }

  const now = new Date().toISOString();
  const objects: Array<Omit<MapObject, 'layerId' | 'syncStatus'>> = [];

  parsed.features.forEach((rawFeat, idx) => {
    if (!rawFeat || typeof rawFeat !== 'object') return;
    const feat = rawFeat as GeoJSON.Feature;
    const geomPayload = extractGeometryPayload(feat.geometry);
    if (!geomPayload) return;

    const props = (feat.properties ?? {}) as Record<string, unknown>;
    const rawKind = props.kind;
    const kind: MapObjectKind =
      typeof rawKind === 'string' && VALID_KINDS.has(rawKind as MapObjectKind)
        ? (rawKind as MapObjectKind)
        : 'landmark';

    const rawFeatureType = props.horizonType ?? props.horizonFeatureType;
    const parsedFeatureType: HorizonFeatureType | undefined =
      typeof rawFeatureType === 'string' &&
      VALID_FEATURE_TYPES.has(rawFeatureType as HorizonFeatureType)
        ? (rawFeatureType as HorizonFeatureType)
        : geomPayload.geometryType !== 'Point'
          ? 'vector_drawing'
          : undefined;

    const horizonFeatureType: HorizonFeatureType =
      geomPayload.geometryType === 'Point' &&
      (!parsedFeatureType || parsedFeatureType === 'map_object')
        ? 'point_symbol'
        : (parsedFeatureType ?? 'vector_drawing');

    const rawHorizonStyle =
      props.horizonStyle && typeof props.horizonStyle === 'object'
        ? (props.horizonStyle as HorizonStyleMetadata)
        : undefined;

    const name =
      typeof props.name === 'string' && props.name.trim()
        ? props.name.trim()
        : typeof props.title === 'string' && props.title.trim()
          ? props.title.trim()
          : `${layerName} #${idx + 1}`;

    const horizonStyle: HorizonStyleMetadata | undefined =
      horizonFeatureType === 'point_symbol'
        ? {
            scaleMode: 'fixed_screen',
            textContent: name,
            ...rawHorizonStyle,
            symbolId:
              rawHorizonStyle?.symbolId ?? mapObjectKindToDefaultSymbolId(kind),
          }
        : rawHorizonStyle;

    const groundElevationM =
      typeof props.groundElevationM === 'number' && Number.isFinite(props.groundElevationM)
        ? props.groundElevationM
        : 500;

    const heightOffsetM =
      typeof props.heightOffsetM === 'number' && Number.isFinite(props.heightOffsetM)
        ? props.heightOffsetM
        : 0;

    const notesMd =
      typeof props.notesMd === 'string'
        ? props.notesMd
        : typeof props.description === 'string'
          ? props.description
          : '';

    const id =
      typeof props.id === 'string' && props.id.trim()
        ? props.id.trim()
        : typeof feat.id === 'string' && feat.id.trim()
          ? feat.id.trim()
          : `obj-imp-${Date.now().toString(36)}-${idx}`;

    const updatedAt =
      typeof props.updatedAt === 'string' && props.updatedAt.trim()
        ? props.updatedAt
        : now;

    const createdAt =
      typeof props.createdAt === 'string' && props.createdAt.trim()
        ? props.createdAt
        : updatedAt;

    const authorId =
      typeof props.authorId === 'string' && props.authorId.trim()
        ? props.authorId.trim()
        : author.uid;

    const authorName =
      typeof props.authorName === 'string' && props.authorName.trim()
        ? props.authorName.trim()
        : author.displayName;

    const status: ObjectStatus = props.status === 'inactive' ? 'inactive' : 'active';
    const movedAt = parseStringArray(props.movedAt);
    const deactivatedAt = parseStringArray(props.deactivatedAt);
    const lifecycleLog = parseLifecycleLog(
      props.lifecycleLog,
      createdAt,
      authorId,
      authorName
    );
    const attachments = Array.isArray(props.attachments)
      ? (props.attachments as PhotoAttachmentRef[])
      : undefined;
    const objLocked = props.locked === true;
    const horizonGroupId =
      typeof props.horizonGroupId === 'string' && props.horizonGroupId.trim()
        ? props.horizonGroupId.trim()
        : undefined;

    objects.push({
      id,
      kind,
      name,
      lat: geomPayload.anchor[0],
      lon: geomPayload.anchor[1],
      groundElevationM,
      heightOffsetM,
      notesMd,
      authorId,
      authorName,
      status,
      createdAt,
      updatedAt,
      movedAt,
      deactivatedAt,
      lifecycleLog,
      ...(objLocked ? { locked: true } : {}),
      ...(horizonGroupId ? { horizonGroupId } : {}),
      horizonFeatureType,
      ...(geomPayload.geometryType !== 'Point'
        ? { geometryType: geomPayload.geometryType }
        : {}),
      ...(geomPayload.coordinates ? { coordinates: geomPayload.coordinates } : {}),
      ...(horizonStyle ? { horizonStyle } : {}),
      ...(attachments && attachments.length > 0 ? { attachments } : {}),
    });
  });

  return {
    layerName,
    fileName,
    relativePath,
    opTeamId,
    layerCat,
    immutable,
    locked,
    revision,
    contentHash,
    author,
    ...(groups.length > 0 ? { groups } : {}),
    objects,
  };
}
