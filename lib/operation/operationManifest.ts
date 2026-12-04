import {
  normalizeUserId,
  resolveFilenameUserName,
  slugifyIdentityToken,
} from '@/lib/identity/operatorIdentity';
import type {
  OperationManifest,
  OperationRosterEntry,
  OperationTeamDefinition,
  OperationTeamUploadPolicy,
  OperatorIdentity,
  VectorLayer,
  WorkspaceMode,
} from '@/lib/types/domain';

export const HQ_DEFAULT_OP_TEAM_ID = 'hq';

/**
 * Fixed canonical GeoJSON layer filename schema shared across all teams and operations.
 * Not configurable per-team so every parser and sync target shares one deterministic contract.
 */
export const FIXED_LAYER_FILENAME_SCHEMA = '{userName}_{userId}_{layerCat}.geojson';

export function normalizeManifestFolderPath(
  rawPath: string,
  fallbackPrefix: 'layers' | 'media',
  opTeamId: string
): string {
  const cleaned = rawPath
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned) {
    return `${fallbackPrefix}/${slugifyIdentityToken(opTeamId, 'op-team')}`;
  }
  if (cleaned.startsWith(`${fallbackPrefix}/`) || cleaned === fallbackPrefix) {
    return cleaned;
  }
  return `${fallbackPrefix}/${cleaned}`;
}

export function createDefaultOperationManifest(
  operationId = 'beskid-sadecki',
  operationName = 'Beskid Sądecki'
): OperationManifest {
  return {
    version: '1.0.0',
    operationId,
    name: operationName,
    baselineImmutable: true,
    layerCats: ['obserwacja', 'orientacja', 'zagrozenia', 'lacznosc', 'media'],
    opTeams: [
      {
        id: HQ_DEFAULT_OP_TEAM_ID,
        name: 'Sztab (HQ)',
        parentOpTeamId: null,
        folder: 'layers/_hq',
        mediaFolder: 'media/_hq',
        uploadPolicy: 'immutable',
        allowedLayerCats: ['zalozenia', 'obserwacja', 'orientacja', 'rozkazy'],
      },
      {
        id: 'zwiad',
        name: 'Zwiad',
        parentOpTeamId: HQ_DEFAULT_OP_TEAM_ID,
        folder: 'layers/zwiad',
        mediaFolder: 'media/zwiad',
        uploadPolicy: 'owner_within_team',
        allowedLayerCats: ['obserwacja', 'zagrozenia', 'trasy', 'media'],
      },
      {
        id: 'lacznosc',
        name: 'Łączność',
        parentOpTeamId: HQ_DEFAULT_OP_TEAM_ID,
        folder: 'layers/lacznosc',
        mediaFolder: 'media/lacznosc',
        uploadPolicy: 'owner_within_team',
        allowedLayerCats: ['lacznosc', 'przekazniki', 'media'],
      },
    ],
  };
}

interface LegacyManifestShape {
  layerCats?: unknown;
  categories?: unknown;
  opTeams?: unknown;
  teams?: unknown;
  roster?: unknown;
}

interface LegacyTeamShape {
  id?: unknown;
  name?: unknown;
  parentOpTeamId?: unknown;
  parentTeamId?: unknown;
  folder?: unknown;
  mediaFolder?: unknown;
  uploadPolicy?: unknown;
  allowedLayerCats?: unknown;
  allowedCategories?: unknown;
}

export function normalizeOperationManifest(
  raw: (Partial<OperationManifest> & LegacyManifestShape) | null | undefined,
  fallbackOperationId: string,
  fallbackOperationName: string
): OperationManifest {
  const defaults = createDefaultOperationManifest(
    fallbackOperationId,
    fallbackOperationName
  );
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  const operationId =
    typeof raw.operationId === 'string' && raw.operationId.trim()
      ? slugifyIdentityToken(raw.operationId.trim(), fallbackOperationId)
      : defaults.operationId;
  const name =
    typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : defaults.name;
  const baselineImmutable =
    typeof raw.baselineImmutable === 'boolean' ? raw.baselineImmutable : true;

  const rawLayerCats = Array.isArray(raw.layerCats)
    ? raw.layerCats
    : Array.isArray(raw.categories)
      ? raw.categories
      : null;

  const layerCats =
    rawLayerCats && rawLayerCats.length > 0
      ? Array.from(
          new Set(
            rawLayerCats
              .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
              .map((c) => slugifyIdentityToken(c, 'warstwa'))
          )
        )
      : defaults.layerCats;

  const rawOpTeams = Array.isArray(raw.opTeams)
    ? raw.opTeams
    : Array.isArray(raw.teams)
      ? raw.teams
      : [];

  const parsedTeams: OperationTeamDefinition[] = [];
  const seenTeamIds = new Set<string>();

  for (const item of rawOpTeams) {
    if (!item || typeof item !== 'object') continue;
    const t = item as LegacyTeamShape;
    const rawId = typeof t.id === 'string' ? t.id.trim() : '';
    const id = slugifyIdentityToken(rawId, `op-team-${parsedTeams.length + 1}`);
    if (seenTeamIds.has(id)) continue;
    seenTeamIds.add(id);

    const uploadPolicy: OperationTeamUploadPolicy =
      t.uploadPolicy === 'immutable' ? 'immutable' : 'owner_within_team';

    const rawParent =
      typeof t.parentOpTeamId === 'string'
        ? t.parentOpTeamId
        : typeof t.parentTeamId === 'string'
          ? t.parentTeamId
          : null;

    const rawAllowed = Array.isArray(t.allowedLayerCats)
      ? t.allowedLayerCats
      : Array.isArray(t.allowedCategories)
        ? t.allowedCategories
        : null;

    parsedTeams.push({
      id,
      name: typeof t.name === 'string' && t.name.trim() ? t.name.trim() : id,
      parentOpTeamId:
        rawParent && rawParent.trim()
          ? slugifyIdentityToken(rawParent.trim(), HQ_DEFAULT_OP_TEAM_ID)
          : null,
      folder: id === 'hq' || id === '_hq' ? 'layers/_hq' : `layers/${id}`,
      mediaFolder: id === 'hq' || id === '_hq' ? 'media/_hq' : `media/${id}`,
      uploadPolicy,
      allowedLayerCats:
        rawAllowed && rawAllowed.length > 0
          ? rawAllowed
              .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
              .map((c) => slugifyIdentityToken(c, 'warstwa'))
          : layerCats,
    });
  }

  const opTeams = parsedTeams.length > 0 ? parsedTeams : defaults.opTeams;

  const roster: OperationRosterEntry[] | undefined = Array.isArray(raw.roster)
    ? raw.roster
        .map((entry) => {
          if (!entry || typeof entry !== 'object') return null;
          const r = entry as unknown as Record<string, unknown>;
          const userId = typeof r.userId === 'string' ? r.userId.trim() : '';
          const userName =
            typeof r.userName === 'string'
              ? r.userName.trim()
              : typeof r.displayName === 'string'
                ? r.displayName.trim()
                : '';
          const opTeamId =
            typeof r.opTeamId === 'string'
              ? r.opTeamId.trim()
              : typeof r.teamId === 'string'
                ? r.teamId.trim()
                : '';
          if (!userId || !opTeamId) return null;
          return {
            userId,
            userName: userName || 'user',
            opTeamId,
          };
        })
        .filter((item): item is OperationRosterEntry => item !== null)
    : undefined;

  return {
    version: '1.0.0',
    operationId,
    name,
    baselineImmutable,
    layerCats,
    opTeams,
    ...(roster && roster.length > 0 ? { roster } : {}),
  };
}

export function isHqLayerOrTeam(
  layer: Pick<VectorLayer, 'immutable' | 'opTeamId' | 'relativePath'>
): boolean {
  if (layer.immutable) return true;
  if (layer.opTeamId === HQ_DEFAULT_OP_TEAM_ID) return true;
  if (
    typeof layer.relativePath === 'string' &&
    layer.relativePath.replace(/^\/+/, '').startsWith('layers/_hq/')
  ) {
    return true;
  }
  return false;
}

export function resolveEditableOpTeams(
  manifest: OperationManifest,
  workspaceMode: WorkspaceMode = 'field_join'
): OperationTeamDefinition[] {
  if (workspaceMode === 'hq_create') {
    return manifest.opTeams;
  }
  return manifest.opTeams.filter(
    (t) => t.uploadPolicy !== 'immutable' && t.id !== HQ_DEFAULT_OP_TEAM_ID
  );
}

export function resolveOperatorOpTeam(
  manifest: OperationManifest,
  opTeamId: string,
  workspaceMode: WorkspaceMode = 'field_join'
): OperationTeamDefinition {
  const editableTeams = resolveEditableOpTeams(manifest, workspaceMode);
  const matched = editableTeams.find((t) => t.id === opTeamId);
  if (matched) return matched;
  if (workspaceMode === 'hq_create') {
    const anyMatch = manifest.opTeams.find((t) => t.id === opTeamId);
    if (anyMatch) return anyMatch;
  }
  return editableTeams[0] ?? manifest.opTeams[0];
}

export function formatFixedLayerFileName(params: {
  userName: string;
  userId: string;
  layerCat: string;
}): string {
  const safeUserName = params.userName.trim() || 'user';
  const safeUserId = normalizeUserId(params.userId, 'usr-local-01');
  const safeLayerCat = slugifyIdentityToken(params.layerCat, 'warstwa');
  return `${safeUserName}_${safeUserId}_${safeLayerCat}.geojson`;
}

export function buildDynamicLayerLocation(params: {
  manifest: OperationManifest;
  identity: OperatorIdentity;
  layerCatInput: string;
  existingRelativePaths: Set<string>;
  workspaceMode?: WorkspaceMode;
}): {
  opTeam: OperationTeamDefinition;
  layerCat: string;
  fileName: string;
  relativePath: string;
} {
  const {
    manifest,
    identity,
    layerCatInput,
    existingRelativePaths,
    workspaceMode = 'field_join',
  } = params;
  const opTeam = resolveOperatorOpTeam(manifest, identity.opTeamId, workspaceMode);
  const layerCat = slugifyIdentityToken(layerCatInput, 'warstwa');
  const userNameSegment = resolveFilenameUserName(identity);

  let fileName = formatFixedLayerFileName({
    userName: userNameSegment,
    userId: identity.uid,
    layerCat,
  });

  const folder = normalizeManifestFolderPath(opTeam.folder, 'layers', opTeam.id);
  let relativePath = `${folder}/${fileName}`;
  let suffix = 2;
  while (existingRelativePaths.has(relativePath)) {
    const base = fileName.replace(/\.geojson$/i, '');
    const candidateFileName = `${base}-${suffix}.geojson`;
    const candidatePath = `${folder}/${candidateFileName}`;
    if (!existingRelativePaths.has(candidatePath)) {
      fileName = candidateFileName;
      relativePath = candidatePath;
      break;
    }
    suffix++;
  }

  return {
    opTeam,
    layerCat,
    fileName,
    relativePath,
  };
}

export function resolveLayerRelativePath(
  layer: Pick<VectorLayer, 'fileName' | 'relativePath' | 'opTeamId' | 'immutable'>,
  manifest?: OperationManifest
): string {
  if (layer.relativePath && layer.relativePath.trim()) {
    return layer.relativePath.replace(/^\/+/, '');
  }
  if (layer.immutable) {
    const hqTeam = manifest?.opTeams.find((t) => t.uploadPolicy === 'immutable');
    const folder = hqTeam?.folder ?? 'layers/_hq';
    return `${folder}/${layer.fileName}`;
  }
  if (layer.opTeamId) {
    const matchedTeam = manifest?.opTeams.find((t) => t.id === layer.opTeamId);
    const folder = matchedTeam?.folder ?? `layers/${layer.opTeamId}`;
    return `${folder}/${layer.fileName}`;
  }
  return `layers/${layer.fileName}`;
}

export type LayerEditPermissionReason = 'owner' | 'immutable_hq' | 'not_owner';

export function getLayerEditPermission(
  layer: Pick<VectorLayer, 'immutable' | 'author' | 'opTeamId' | 'relativePath'>,
  currentUserUid: string,
  workspaceMode: WorkspaceMode = 'field_join'
): { editable: boolean; reason: LayerEditPermissionReason } {
  const isHq = isHqLayerOrTeam(layer);
  if (workspaceMode === 'field_join') {
    if (isHq) {
      return { editable: false, reason: 'immutable_hq' };
    }
    if (layer.author.uid !== currentUserUid) {
      return { editable: false, reason: 'not_owner' };
    }
    return { editable: true, reason: 'owner' };
  }

  // hq_create mode: HQ operator can always edit HQ baseline layers
  if (isHq) {
    return { editable: true, reason: 'owner' };
  }
  if (layer.author.uid !== currentUserUid) {
    return { editable: false, reason: 'not_owner' };
  }
  return { editable: true, reason: 'owner' };
}

export type LayerSyncDirection = 'upload' | 'download';

export function getLayerSyncDirection(
  layer: Pick<VectorLayer, 'immutable' | 'author' | 'opTeamId' | 'relativePath'>,
  manifest: OperationManifest,
  identity: OperatorIdentity,
  workspaceMode: WorkspaceMode = 'field_join'
): LayerSyncDirection {
  const isHq = isHqLayerOrTeam(layer);
  if (workspaceMode === 'hq_create' && isHq) {
    return 'upload';
  }
  if (isHq) return 'download';
  if (layer.author.uid !== identity.uid) return 'download';
  const userOpTeam = resolveOperatorOpTeam(manifest, identity.opTeamId, workspaceMode);
  if (
    workspaceMode === 'field_join' &&
    (userOpTeam.uploadPolicy === 'immutable' || userOpTeam.id === HQ_DEFAULT_OP_TEAM_ID)
  ) {
    return 'download';
  }
  if (layer.opTeamId && layer.opTeamId !== userOpTeam.id) return 'download';
  return 'upload';
}
