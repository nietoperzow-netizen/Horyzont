import { HQ_DEFAULT_OP_TEAM_ID } from '@/lib/operation/operationManifest';
import type {
  MapObject,
  PoiCatalogDocument,
  PoiCatalogsState,
  PoiItem,
  PoiPriority,
  PoiScope,
  VectorLayer,
  WorkspaceMode,
} from '@/lib/types/domain';

export const POI_HQ_RELATIVE_PATH = 'poi/hq.json';

export function buildTeamPoiRelativePath(opTeamId: string): string {
  const safeId = sanitizeTeamId(opTeamId);
  return `poi/teams/${safeId}.json`;
}

export function sanitizeTeamId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned || 'team';
}

export function createEmptyPoiCatalogs(): PoiCatalogsState {
  return {
    hq: [],
    teams: {},
  };
}

function isFiniteCoord(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function normalizePriority(raw: unknown): PoiPriority {
  if (raw === 'high' || raw === 'low') return raw;
  return 'normal';
}

export function normalizePoiItem(
  raw: unknown,
  fallbackScope: PoiScope,
  fallbackOpTeamId: string
): PoiItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return null;
  if (typeof r.title !== 'string' || !r.title.trim()) return null;
  if (!isFiniteCoord(r.lat, r.lon)) return null;

  const scope: PoiScope = r.scope === 'hq' || r.scope === 'team' ? r.scope : fallbackScope;
  const opTeamId =
    scope === 'hq'
      ? HQ_DEFAULT_OP_TEAM_ID
      : typeof r.opTeamId === 'string' && r.opTeamId.trim()
        ? r.opTeamId.trim()
        : fallbackOpTeamId;

  const linkMode =
    r.linkMode === 'object' &&
    typeof r.linkedObjectId === 'string' &&
    r.linkedObjectId.trim()
      ? 'object'
      : 'coordinates';

  const now = new Date().toISOString();

  return {
    id: r.id.trim(),
    scope,
    opTeamId,
    title: r.title.trim(),
    role: typeof r.role === 'string' ? r.role.trim() : '',
    priority: normalizePriority(r.priority),
    ...(typeof r.notesMd === 'string' && r.notesMd.trim()
      ? { notesMd: r.notesMd.trim() }
      : {}),
    linkMode,
    ...(linkMode === 'object' && typeof r.linkedObjectId === 'string'
      ? { linkedObjectId: r.linkedObjectId.trim() }
      : {}),
    ...(linkMode === 'object' && typeof r.linkedLayerId === 'string'
      ? { linkedLayerId: r.linkedLayerId.trim() }
      : {}),
    ...(typeof r.fallbackName === 'string' && r.fallbackName.trim()
      ? { fallbackName: r.fallbackName.trim() }
      : {}),
    lat: r.lat as number,
    lon: r.lon as number,
    createdAt:
      typeof r.createdAt === 'string' && r.createdAt.trim() ? r.createdAt : now,
    updatedAt:
      typeof r.updatedAt === 'string' && r.updatedAt.trim() ? r.updatedAt : now,
    authorUid:
      typeof r.authorUid === 'string' && r.authorUid.trim()
        ? r.authorUid.trim()
        : 'unknown',
    authorName:
      typeof r.authorName === 'string' && r.authorName.trim()
        ? r.authorName.trim()
        : 'Operator',
  };
}

export function normalizePoiCatalogs(raw: unknown): PoiCatalogsState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyPoiCatalogs();
  }
  const rec = raw as Record<string, unknown>;

  const hqRaw = Array.isArray(rec.hq) ? rec.hq : [];
  const hq: PoiItem[] = [];
  const seenHq = new Set<string>();
  for (const entry of hqRaw) {
    const item = normalizePoiItem(entry, 'hq', HQ_DEFAULT_OP_TEAM_ID);
    if (item && !seenHq.has(item.id)) {
      seenHq.add(item.id);
      hq.push(item);
    }
  }

  const teams: Record<string, PoiItem[]> = {};
  if (rec.teams && typeof rec.teams === 'object' && !Array.isArray(rec.teams)) {
    for (const [teamKey, listRaw] of Object.entries(
      rec.teams as Record<string, unknown>
    )) {
      if (!Array.isArray(listRaw)) continue;
      const cleanTeamKey = sanitizeTeamId(teamKey);
      const teamItems: PoiItem[] = [];
      const seenTeam = new Set<string>();
      for (const entry of listRaw) {
        const item = normalizePoiItem(entry, 'team', cleanTeamKey);
        if (item && !seenTeam.has(item.id)) {
          seenTeam.add(item.id);
          teamItems.push(item);
        }
      }
      if (teamItems.length > 0) {
        teams[cleanTeamKey] = teamItems;
      }
    }
  }

  return { hq, teams };
}

export function serializePoiCatalogJson(params: {
  operationId: string;
  scope: PoiScope;
  opTeamId: string;
  items: PoiItem[];
}): string {
  const doc: PoiCatalogDocument = {
    schemaVersion: '1.0.0',
    operationId: params.operationId,
    scope: params.scope,
    opTeamId: params.scope === 'hq' ? HQ_DEFAULT_OP_TEAM_ID : params.opTeamId,
    updatedAt: new Date().toISOString(),
    items: params.items,
  };
  return JSON.stringify(doc, null, 2);
}

export function parsePoiCatalogJson(
  rawJson: string,
  expectedScope: PoiScope,
  expectedOpTeamId: string
): PoiCatalogDocument | null {
  try {
    const parsed = JSON.parse(rawJson) as Partial<PoiCatalogDocument>;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) {
      return null;
    }
    const items: PoiItem[] = [];
    const seen = new Set<string>();
    for (const rawItem of parsed.items) {
      const normalized = normalizePoiItem(rawItem, expectedScope, expectedOpTeamId);
      if (normalized && !seen.has(normalized.id)) {
        seen.add(normalized.id);
        items.push(normalized);
      }
    }
    return {
      schemaVersion: '1.0.0',
      operationId:
        typeof parsed.operationId === 'string' ? parsed.operationId : '',
      scope: expectedScope,
      opTeamId:
        expectedScope === 'hq' ? HQ_DEFAULT_OP_TEAM_ID : expectedOpTeamId,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
      items,
    };
  } catch {
    return null;
  }
}

export function canEditPoiScope(params: {
  scope: PoiScope;
  targetOpTeamId?: string;
  operatorOpTeamId: string;
  workspaceMode: WorkspaceMode;
}): boolean {
  const { scope, targetOpTeamId, operatorOpTeamId, workspaceMode } = params;
  const normalizedOperatorTeam = sanitizeTeamId(operatorOpTeamId);
  const isHqMember =
    workspaceMode === 'hq_create' &&
    normalizedOperatorTeam === HQ_DEFAULT_OP_TEAM_ID;

  if (scope === 'hq') {
    return isHqMember;
  }
  if (isHqMember) {
    return true;
  }
  const effectiveTargetTeam = sanitizeTeamId(targetOpTeamId || operatorOpTeamId);
  return effectiveTargetTeam === normalizedOperatorTeam;
}

export interface ResolvedPoiState {
  item: PoiItem;
  lat: number;
  lon: number;
  displayTitle: string;
  sourceStatus: 'live_object' | 'layer_hidden' | 'object_missing' | 'standalone';
  linkedObject: MapObject | null;
  linkedLayer: VectorLayer | null;
}

export function resolvePoiState(
  item: PoiItem,
  objectsById: Map<string, MapObject>,
  layersById: Map<string, VectorLayer>
): ResolvedPoiState {
  if (item.linkMode !== 'object' || !item.linkedObjectId) {
    return {
      item,
      lat: item.lat,
      lon: item.lon,
      displayTitle: item.title,
      sourceStatus: 'standalone',
      linkedObject: null,
      linkedLayer: null,
    };
  }

  const obj = objectsById.get(item.linkedObjectId) ?? null;
  if (!obj || obj.status === 'inactive') {
    const layer = item.linkedLayerId
      ? layersById.get(item.linkedLayerId) ?? null
      : null;
    return {
      item,
      lat: item.lat,
      lon: item.lon,
      displayTitle: item.title,
      sourceStatus: 'object_missing',
      linkedObject: null,
      linkedLayer: layer,
    };
  }

  const layer = layersById.get(obj.layerId) ?? null;
  const isLayerHidden = layer ? !layer.visible : false;

  return {
    item,
    lat: obj.lat,
    lon: obj.lon,
    displayTitle: item.title,
    sourceStatus: isLayerHidden ? 'layer_hidden' : 'live_object',
    linkedObject: obj,
    linkedLayer: layer,
  };
}

export function getVisibleScopedPois(
  poiCatalogs: PoiCatalogsState,
  workspaceMode: WorkspaceMode,
  operatorOpTeamId: string
): PoiItem[] {
  if (workspaceMode === 'hq_create') {
    const teamList: PoiItem[] = [];
    for (const arr of Object.values(poiCatalogs.teams)) {
      teamList.push(...arr);
    }
    return [...poiCatalogs.hq, ...teamList];
  }
  const myTeam = sanitizeTeamId(operatorOpTeamId);
  return [...poiCatalogs.hq, ...(poiCatalogs.teams[myTeam] ?? [])];
}

export function buildLinkedPoiByObjectId(
  pois: PoiItem[]
): Map<string, PoiItem> {
  const byObjectId = new Map<string, PoiItem>();
  for (const item of pois) {
    if (item.linkMode !== 'object' || !item.linkedObjectId) continue;
    const prev = byObjectId.get(item.linkedObjectId);
    if (!prev || (prev.priority !== 'high' && item.priority === 'high')) {
      byObjectId.set(item.linkedObjectId, item);
    }
  }
  return byObjectId;
}

export function isPointSymbolObject(
  obj: Pick<MapObject, 'horizonFeatureType'>
): boolean {
  return (
    !obj.horizonFeatureType ||
    obj.horizonFeatureType === 'map_object' ||
    obj.horizonFeatureType === 'point_symbol'
  );
}

