import {
  resolveOperatorDisplayName,
  slugifyIdentityToken,
} from '@/lib/identity/operatorIdentity';
import type {
  OperationManifest,
  OperationTeamDefinition,
  OperationTeamUploadPolicy,
  OperatorIdentity,
  VectorLayer,
} from '@/lib/types/domain';

export const HQ_DEFAULT_TEAM_ID = 'hq';

export function normalizeManifestFolderPath(
  rawPath: string,
  fallbackPrefix: 'layers' | 'media',
  teamId: string
): string {
  const cleaned = rawPath
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '');
  if (!cleaned) {
    return `${fallbackPrefix}/${slugifyIdentityToken(teamId, 'team')}`;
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
    defaultNamingPattern: '{userId}_{category}.geojson',
    categories: ['obserwacja', 'orientacja', 'zagrozenia', 'lacznosc', 'media'],
    teams: [
      {
        id: HQ_DEFAULT_TEAM_ID,
        name: 'Sztab (HQ)',
        parentTeamId: null,
        folder: 'layers/_hq',
        mediaFolder: 'media/_hq',
        namingPattern: '{userId}_{category}.geojson',
        uploadPolicy: 'immutable',
        allowedCategories: ['zalozenia', 'obserwacja', 'orientacja', 'rozkazy'],
      },
      {
        id: 'zwiad',
        name: 'Zwiad',
        parentTeamId: HQ_DEFAULT_TEAM_ID,
        folder: 'layers/zwiad',
        mediaFolder: 'media/zwiad',
        namingPattern: '{userId}_{category}.geojson',
        uploadPolicy: 'owner_within_team',
        allowedCategories: ['obserwacja', 'zagrozenia', 'trasy', 'media'],
      },
      {
        id: 'lacznosc',
        name: 'Łączność',
        parentTeamId: HQ_DEFAULT_TEAM_ID,
        folder: 'layers/lacznosc',
        mediaFolder: 'media/lacznosc',
        namingPattern: '{userId}_{category}.geojson',
        uploadPolicy: 'owner_within_team',
        allowedCategories: ['lacznosc', 'przekazniki', 'media'],
      },
    ],
  };
}

export function normalizeOperationManifest(
  raw: Partial<OperationManifest> | null | undefined,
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
  const defaultNamingPattern =
    typeof raw.defaultNamingPattern === 'string' && raw.defaultNamingPattern.trim()
      ? raw.defaultNamingPattern.trim()
      : defaults.defaultNamingPattern;

  const categories =
    Array.isArray(raw.categories) && raw.categories.length > 0
      ? Array.from(
          new Set(
            raw.categories
              .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
              .map((c) => slugifyIdentityToken(c, 'warstwa'))
          )
        )
      : defaults.categories;

  const rawTeams = Array.isArray(raw.teams) && raw.teams.length > 0 ? raw.teams : [];
  const parsedTeams: OperationTeamDefinition[] = [];
  const seenTeamIds = new Set<string>();

  for (const item of rawTeams) {
    if (!item || typeof item !== 'object') continue;
    const t = item as Partial<OperationTeamDefinition>;
    const rawId = typeof t.id === 'string' ? t.id.trim() : '';
    const id = slugifyIdentityToken(rawId, `team-${parsedTeams.length + 1}`);
    if (seenTeamIds.has(id)) continue;
    seenTeamIds.add(id);

    const uploadPolicy: OperationTeamUploadPolicy =
      t.uploadPolicy === 'immutable' ? 'immutable' : 'owner_within_team';

    parsedTeams.push({
      id,
      name: typeof t.name === 'string' && t.name.trim() ? t.name.trim() : id,
      parentTeamId:
        typeof t.parentTeamId === 'string' && t.parentTeamId.trim()
          ? slugifyIdentityToken(t.parentTeamId.trim(), HQ_DEFAULT_TEAM_ID)
          : null,
      folder: normalizeManifestFolderPath(
        typeof t.folder === 'string' ? t.folder : `layers/${id}`,
        'layers',
        id
      ),
      mediaFolder: normalizeManifestFolderPath(
        typeof t.mediaFolder === 'string' ? t.mediaFolder : `media/${id}`,
        'media',
        id
      ),
      namingPattern:
        typeof t.namingPattern === 'string' && t.namingPattern.trim()
          ? t.namingPattern.trim()
          : defaultNamingPattern,
      uploadPolicy,
      allowedCategories:
        Array.isArray(t.allowedCategories) && t.allowedCategories.length > 0
          ? t.allowedCategories
              .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
              .map((c) => slugifyIdentityToken(c, 'warstwa'))
          : categories,
    });
  }

  const teams = parsedTeams.length > 0 ? parsedTeams : defaults.teams;
  const roster = Array.isArray(raw.roster)
    ? raw.roster.filter(
        (entry) =>
          entry &&
          typeof entry.userId === 'string' &&
          typeof entry.displayName === 'string' &&
          typeof entry.teamId === 'string'
      )
    : undefined;

  return {
    version: '1.0.0',
    operationId,
    name,
    baselineImmutable,
    defaultNamingPattern,
    categories,
    teams,
    ...(roster && roster.length > 0 ? { roster } : {}),
  };
}

export function resolveEditableTeams(
  manifest: OperationManifest
): OperationTeamDefinition[] {
  return manifest.teams.filter((t) => t.uploadPolicy !== 'immutable');
}

export function resolveOperatorTeam(
  manifest: OperationManifest,
  teamId: string
): OperationTeamDefinition {
  const editableTeams = resolveEditableTeams(manifest);
  const matched = editableTeams.find((t) => t.id === teamId);
  if (matched) return matched;
  const anyMatch = manifest.teams.find((t) => t.id === teamId);
  if (anyMatch && anyMatch.uploadPolicy !== 'immutable') return anyMatch;
  return editableTeams[0] ?? manifest.teams[0];
}

export function formatNamingPattern(
  pattern: string,
  params: {
    userId: string;
    username: string;
    category: string;
    teamId: string;
  }
): string {
  const safeUserId = slugifyIdentityToken(params.userId, 'usr-local-01').replace(
    /-/g,
    '-'
  );
  const safeUsername = slugifyIdentityToken(params.username, 'operator');
  const safeCategory = slugifyIdentityToken(params.category, 'warstwa');
  const safeTeam = slugifyIdentityToken(params.teamId, 'team');

  const raw = pattern
    .replace(/\{userId\}/gi, safeUserId)
    .replace(/\{username\}/gi, safeUsername)
    .replace(/\{category\}/gi, safeCategory)
    .replace(/\{team\}/gi, safeTeam);

  const sanitized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const base = sanitized || `${safeUserId}_${safeCategory}`;
  return base.endsWith('.geojson') ? base : `${base}.geojson`;
}

export function buildDynamicLayerLocation(params: {
  manifest: OperationManifest;
  identity: OperatorIdentity;
  categoryOrName: string;
  existingRelativePaths: Set<string>;
}): {
  team: OperationTeamDefinition;
  categorySlug: string;
  fileName: string;
  relativePath: string;
} {
  const { manifest, identity, categoryOrName, existingRelativePaths } = params;
  const team = resolveOperatorTeam(manifest, identity.teamId);
  const categorySlug = slugifyIdentityToken(categoryOrName, 'warstwa');
  const pattern = team.namingPattern || manifest.defaultNamingPattern;

  let fileName = formatNamingPattern(pattern, {
    userId: identity.uid,
    username: resolveOperatorDisplayName(identity),
    category: categorySlug,
    teamId: team.id,
  });

  const folder = normalizeManifestFolderPath(team.folder, 'layers', team.id);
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
    team,
    categorySlug,
    fileName,
    relativePath,
  };
}

export function resolveLayerRelativePath(
  layer: Pick<VectorLayer, 'fileName' | 'relativePath' | 'teamId' | 'immutable'>,
  manifest?: OperationManifest
): string {
  if (layer.relativePath && layer.relativePath.trim()) {
    return layer.relativePath.replace(/^\/+/, '');
  }
  if (layer.immutable) {
    const hqTeam = manifest?.teams.find((t) => t.uploadPolicy === 'immutable');
    const folder = hqTeam?.folder ?? 'layers/_hq';
    return `${folder}/${layer.fileName}`;
  }
  if (layer.teamId) {
    const matchedTeam = manifest?.teams.find((t) => t.id === layer.teamId);
    const folder = matchedTeam?.folder ?? `layers/${layer.teamId}`;
    return `${folder}/${layer.fileName}`;
  }
  return `layers/${layer.fileName}`;
}

export type LayerEditPermissionReason = 'owner' | 'immutable_hq' | 'not_owner';

export function getLayerEditPermission(
  layer: Pick<VectorLayer, 'immutable' | 'author'>,
  currentUserUid: string
): { editable: boolean; reason: LayerEditPermissionReason } {
  if (layer.immutable) {
    return { editable: false, reason: 'immutable_hq' };
  }
  if (layer.author.uid !== currentUserUid) {
    return { editable: false, reason: 'not_owner' };
  }
  return { editable: true, reason: 'owner' };
}

export type LayerSyncDirection = 'upload' | 'download';

export function getLayerSyncDirection(
  layer: Pick<VectorLayer, 'immutable' | 'author' | 'teamId'>,
  manifest: OperationManifest,
  identity: OperatorIdentity
): LayerSyncDirection {
  if (layer.immutable) return 'download';
  if (layer.author.uid !== identity.uid) return 'download';
  const userTeam = resolveOperatorTeam(manifest, identity.teamId);
  if (userTeam.uploadPolicy === 'immutable') return 'download';
  if (layer.teamId && layer.teamId !== userTeam.id) return 'download';
  return 'upload';
}
