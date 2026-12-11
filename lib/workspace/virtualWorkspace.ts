import { APP_BRAND } from '@/lib/config/appBrand';
import type { FontPresetId } from '@/lib/config/typography';
import type { UiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { serializeLayerGeoJson } from '@/lib/formats/geojsonLayer';
import {
  FIXED_LAYER_FILENAME_SCHEMA,
  getLayerEditPermission,
  getLayerSyncDirection,
  HQ_DEFAULT_OP_TEAM_ID,
  normalizeManifestFolderPath,
  resolveLayerRelativePath,
  type LayerSyncDirection,
} from '@/lib/operation/operationManifest';
import {
  buildTeamPoiRelativePath,
  createEmptyPoiCatalogs,
  POI_HQ_RELATIVE_PATH,
  sanitizeTeamId,
  serializePoiCatalogJson,
} from '@/lib/poi/poiCatalog';
import type { ThemeMode } from '@/lib/theme';
import type {
  AppStateBundle,
  Locale,
  VectorLayer,
} from '@/lib/types/domain';
import { APP_VERSION } from '@/lib/version';

export type WorkspaceNodeKind = 'folder' | 'file';

export type WorkspaceFileRole =
  | 'config'
  | 'schema'
  | 'gis'
  | 'operation'
  | 'layer';

export type WorkspaceFileSyncStatus = 'draft' | 'modified' | 'synced' | 'local';

export interface VirtualWorkspaceNode {
  id: string;
  name: string;
  path: string;
  kind: WorkspaceNodeKind;
  readonly: boolean;
  immutable?: boolean;
  syncDirection?: LayerSyncDirection;
  opTeamId?: string;
  isActiveEditZone?: boolean;
  isEmpty?: boolean;
  metaLabel?: string;
  syncStatus?: WorkspaceFileSyncStatus;
  role?: WorkspaceFileRole;
  mimeType?: string;
  content?: string;
  children?: VirtualWorkspaceNode[];
}

export interface BuildVirtualWorkspaceParams {
  bundle: AppStateBundle;
  uiLayout: UiLayoutPreferences;
  theme: ThemeMode;
  fontPreset: FontPresetId;
  locale: Locale;
  connectedFolderName: string | null;
  lastDiskSyncAt: string | null;
  editingLayerId: string | null;
}

function buildLayerFileNode(
  layer: VectorLayer,
  relativeLayerPath: string,
  bundle: AppStateBundle,
  editingLayerId: string | null,
  operationPrefix: string
): VirtualWorkspaceNode {
  const count = bundle.objects.filter((o) => o.layerId === layer.id).length;
  const isDraftEditing = layer.id === editingLayerId;
  const workspaceMode = bundle.workspaceMode ?? 'hq_create';
  const perm = getLayerEditPermission(layer, bundle.operatorIdentity.uid, workspaceMode);
  const syncDirection = getLayerSyncDirection(
    layer,
    bundle.operationManifest,
    bundle.operatorIdentity,
    workspaceMode
  );
  const syncStatus: WorkspaceFileSyncStatus = isDraftEditing
    ? 'draft'
    : layer.lastSyncedHash && layer.lastSyncedHash === layer.contentHash
      ? 'synced'
      : 'modified';

  return {
    id: `file-layer-${layer.id}`,
    name: layer.fileName,
    path: `${operationPrefix}${relativeLayerPath}`,
    kind: 'file',
    readonly: !perm.editable || !isDraftEditing,
    immutable: Boolean(layer.immutable),
    syncDirection,
    opTeamId: layer.opTeamId,
    role: 'layer',
    mimeType: 'application/geo+json',
    metaLabel: `${count}`,
    syncStatus,
    content: serializeLayerGeoJson(layer, bundle.objects),
  };
}

export function buildVirtualWorkspaceTree({
  bundle,
  uiLayout,
  theme,
  fontPreset,
  locale,
  connectedFolderName,
  lastDiskSyncAt,
  editingLayerId,
}: BuildVirtualWorkspaceParams): VirtualWorkspaceNode {
  const rootPrefix = `.${APP_BRAND.technicalId}`;
  const operationPrefix = `${rootPrefix}/operations/${bundle.operationId}/`;
  const manifest = bundle.operationManifest;
  const workspaceMode = bundle.workspaceMode ?? 'hq_create';

  const layerVisibility: Record<string, boolean> = {};
  for (const layer of bundle.layers) {
    layerVisibility[layer.id] = layer.visible;
  }

  const configJson = JSON.stringify(
    {
      $schema: './horizon.config.schema.json',
      version: '1.0.0',
      appVersion: APP_VERSION,
      ui: {
        theme,
        locale,
        fontPreset,
        basemapOverride: uiLayout.basemapOverride,
        drawerOpen: uiLayout.drawerOpen,
        activeTab: uiLayout.activeTab,
        losTrayOpen: uiLayout.losTrayOpen,
        layerManagerOpen: uiLayout.layerManagerOpen,
      },
      workspace: {
        activeOperationId: bundle.operationId,
        activeLayerId: bundle.activeLayerId,
        operatorIdentity: bundle.operatorIdentity,
        layerVisibility,
      },
      visibilityDefaults: {
        humanHeightM: bundle.visibilityConfig.observerHumanHeightM,
        postureOffsetM: bundle.visibilityConfig.postureOffsetM,
        targetHeightM: bundle.visibilityConfig.targetHeightM,
        radiusM: bundle.visibilityConfig.radiusM,
        earthCurvature: bundle.visibilityConfig.earthCurvature,
      },
    },
    null,
    2
  );

  const schemaJson = JSON.stringify(
    {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      title: 'Horizon Workspace Configuration',
      type: 'object',
      required: ['version', 'ui', 'workspace'],
      properties: {
        version: { type: 'string' },
        ui: {
          type: 'object',
          properties: {
            theme: { enum: ['light', 'dark'] },
            locale: { enum: ['pl', 'en'] },
            fontPreset: { enum: ['architectural', 'technical_hud'] },
          },
        },
        workspace: {
          type: 'object',
          properties: {
            activeOperationId: { type: 'string' },
            activeLayerId: { type: 'string' },
            operatorIdentity: { type: 'object' },
            layerVisibility: { type: 'object' },
          },
        },
      },
    },
    null,
    2
  );

  const syncTargetsJson = JSON.stringify(
    {
      version: '1.0.0',
      primaryTarget: connectedFolderName ? 'local_disk_folder' : 'browser_local',
      localDisk: {
        directoryName: connectedFolderName,
        lastSyncedAt: lastDiskSyncAt,
      },
      networkMode: bundle.networkMode,
      activeChannel: bundle.activeChannel,
      channels: bundle.channelConfigs,
    },
    null,
    2
  );

  const terrainSourcesJson = JSON.stringify(
    {
      version: '1.0.0',
      mode: 'readonly',
      basemap: {
        provider: 'OpenStreetMap Raster',
        cacheName: `${APP_BRAND.technicalId}-osm-v1`,
      },
      elevation: {
        provider: 'AWS Terrarium RGB DEM',
        zoom: 12,
        cacheName: `${APP_BRAND.technicalId}-dem-v1`,
        offlineFallback: 'synthetic_deterministic',
      },
    },
    null,
    2
  );

  const mgrsDefaultsJson = JSON.stringify(
    {
      version: '1.0.0',
      crs: 'EPSG:4326',
      supportedGrids: ['WGS84', 'MGRS', 'PUWG-92'],
      defaultGrid: 'WGS84',
    },
    null,
    2
  );

  const operationJson = JSON.stringify(
    {
      version: manifest.version,
      operationId: manifest.operationId,
      name: manifest.name,
      baselineImmutable: manifest.baselineImmutable,
      fixedLayerFilenameSchema: FIXED_LAYER_FILENAME_SCHEMA,
      layerCats: manifest.layerCats,
      opTeams: manifest.opTeams,
      camera: uiLayout.mapCamera ?? {
        lat: bundle.visibilityConfig.observerLat,
        lon: bundle.visibilityConfig.observerLon,
        zoom: 12.2,
      },
      layers: bundle.layers.map((layer) => ({
        id: layer.id,
        name: layer.name,
        file: resolveLayerRelativePath(layer, manifest),
        opTeamId: layer.opTeamId ?? null,
        layerCat: layer.layerCat ?? null,
        immutable: Boolean(layer.immutable),
        revision: layer.revision,
        contentHash: layer.contentHash,
        author: {
          uid: layer.author.uid,
          displayName: layer.author.displayName,
          identityMode: layer.author.identityMode,
        },
        featureCount: bundle.objects.filter((o) => o.layerId === layer.id).length,
      })),
    },
    null,
    2
  );

  // Build dynamic opTeam folders under layers/ driven by operation.json manifest
  const layersFolderMap = new Map<
    string,
    {
      folderRel: string;
      folderName: string;
      readonly: boolean;
      immutable: boolean;
      opTeamId?: string;
      syncDirection: LayerSyncDirection;
      children: VirtualWorkspaceNode[];
    }
  >();

  for (const opTeam of manifest.opTeams) {
    const folderRel = normalizeManifestFolderPath(opTeam.folder, 'layers', opTeam.id);
    const subName = folderRel.startsWith('layers/')
      ? folderRel.slice('layers/'.length)
      : folderRel;
    const isHqFolder =
      opTeam.uploadPolicy === 'immutable' || opTeam.id === HQ_DEFAULT_OP_TEAM_ID;
    const isImmutableForUser = workspaceMode === 'field_join' && isHqFolder;
    const isUserOpTeam =
      !isImmutableForUser && opTeam.id === bundle.operatorIdentity.opTeamId;

    layersFolderMap.set(folderRel, {
      folderRel,
      folderName: `${subName}/`,
      readonly: !isUserOpTeam,
      immutable: isHqFolder,
      opTeamId: opTeam.id,
      syncDirection: isUserOpTeam ? 'upload' : 'download',
      children: [],
    });
  }

  const rootLayerFiles: VirtualWorkspaceNode[] = [];

  for (const layer of bundle.layers) {
    const relPath = resolveLayerRelativePath(layer, manifest);
    const fileNode = buildLayerFileNode(
      layer,
      relPath,
      bundle,
      editingLayerId,
      operationPrefix
    );

    const lastSlash = relPath.lastIndexOf('/');
    const parentFolderRel = lastSlash > 0 ? relPath.slice(0, lastSlash) : 'layers';

    if (parentFolderRel === 'layers') {
      rootLayerFiles.push(fileNode);
    } else {
      let bucket = layersFolderMap.get(parentFolderRel);
      if (!bucket) {
        const subName = parentFolderRel.startsWith('layers/')
          ? parentFolderRel.slice('layers/'.length)
          : parentFolderRel;
        const isHqFolder = Boolean(layer.immutable) || subName === '_hq';
        const isImmutableForUser = workspaceMode === 'field_join' && isHqFolder;
        const isUserOpTeam =
          !isImmutableForUser && layer.opTeamId === bundle.operatorIdentity.opTeamId;
        bucket = {
          folderRel: parentFolderRel,
          folderName: `${subName}/`,
          readonly: !isUserOpTeam,
          immutable: isHqFolder,
          opTeamId: layer.opTeamId,
          syncDirection: isUserOpTeam ? 'upload' : 'download',
          children: [],
        };
        layersFolderMap.set(parentFolderRel, bucket);
      }
      bucket.children.push(fileNode);
    }
  }

  const layerFolderNodes: VirtualWorkspaceNode[] = [
    ...Array.from(layersFolderMap.values()).map((bucket) => ({
      id: `dir-layers-${bucket.folderRel.replace(/[^a-z0-9_-]+/gi, '-')}`,
      name: bucket.folderName,
      path: `${operationPrefix}${bucket.folderRel}/`,
      kind: 'folder' as const,
      readonly: bucket.readonly,
      immutable: bucket.immutable,
      syncDirection: bucket.syncDirection,
      opTeamId: bucket.opTeamId,
      isEmpty: bucket.children.length === 0,
      metaLabel:
        bucket.children.length > 0 ? `${bucket.children.length}` : undefined,
      children: bucket.children,
    })),
    ...rootLayerFiles,
  ];

  // Dynamic media/ subfolders driven by manifest.opTeams
  const mediaFolderNodes: VirtualWorkspaceNode[] = manifest.opTeams.map((opTeam) => {
    const mediaRel = normalizeManifestFolderPath(opTeam.mediaFolder, 'media', opTeam.id);
    const subName = mediaRel.startsWith('media/')
      ? mediaRel.slice('media/'.length)
      : mediaRel;
    const isHqFolder =
      opTeam.uploadPolicy === 'immutable' || opTeam.id === HQ_DEFAULT_OP_TEAM_ID;
    const isImmutableForUser = workspaceMode === 'field_join' && isHqFolder;
    const isUserOpTeam =
      !isImmutableForUser && opTeam.id === bundle.operatorIdentity.opTeamId;
    return {
      id: `dir-media-${opTeam.id}`,
      name: `${subName}/`,
      path: `${operationPrefix}${mediaRel}/`,
      kind: 'folder',
      readonly: !isUserOpTeam,
      immutable: isHqFolder,
      syncDirection: isUserOpTeam ? 'upload' : 'download',
      opTeamId: opTeam.id,
      isEmpty: true,
      children: [],
    };
  });

  // POI catalog JSON nodes (HQ + Teams; personal favorites never appear here)
  const poiCatalogs = bundle.poiCatalogs ?? createEmptyPoiCatalogs();
  const hqPoiContent = serializePoiCatalogJson({
    operationId: bundle.operationId,
    scope: 'hq',
    opTeamId: HQ_DEFAULT_OP_TEAM_ID,
    items: poiCatalogs.hq,
  });

  const knownTeamIds = new Set<string>();
  for (const opTeam of manifest.opTeams) {
    if (opTeam.id !== HQ_DEFAULT_OP_TEAM_ID && opTeam.uploadPolicy !== 'immutable') {
      knownTeamIds.add(sanitizeTeamId(opTeam.id));
    }
  }
  for (const teamKey of Object.keys(poiCatalogs.teams)) {
    knownTeamIds.add(sanitizeTeamId(teamKey));
  }

  const teamPoiFileNodes: VirtualWorkspaceNode[] = Array.from(knownTeamIds)
    .filter((teamId) => (poiCatalogs.teams[teamId]?.length ?? 0) > 0 || teamId === sanitizeTeamId(bundle.operatorIdentity.opTeamId))
    .filter((teamId) => teamId !== HQ_DEFAULT_OP_TEAM_ID)
    .map((teamId) => {
      const items = poiCatalogs.teams[teamId] ?? [];
      const relPath = buildTeamPoiRelativePath(teamId);
      const isUserTeam =
        workspaceMode === 'hq_create' ||
        teamId === sanitizeTeamId(bundle.operatorIdentity.opTeamId);
      return {
        id: `file-poi-team-${teamId}`,
        name: `${teamId}.json`,
        path: `${operationPrefix}${relPath}`,
        kind: 'file' as const,
        readonly: !isUserTeam,
        syncDirection: isUserTeam ? ('upload' as const) : ('download' as const),
        opTeamId: teamId,
        role: 'operation' as const,
        mimeType: 'application/json',
        metaLabel: `${items.length}`,
        content: serializePoiCatalogJson({
          operationId: bundle.operationId,
          scope: 'team',
          opTeamId: teamId,
          items,
        }),
      };
    });

  const poiFolderNodes: VirtualWorkspaceNode[] = [
    {
      id: 'file-poi-hq',
      name: 'hq.json',
      path: `${operationPrefix}${POI_HQ_RELATIVE_PATH}`,
      kind: 'file',
      readonly: workspaceMode === 'field_join',
      immutable: true,
      syncDirection: workspaceMode === 'hq_create' ? 'upload' : 'download',
      opTeamId: HQ_DEFAULT_OP_TEAM_ID,
      role: 'operation',
      mimeType: 'application/json',
      metaLabel: `${poiCatalogs.hq.length}`,
      content: hqPoiContent,
    },
    {
      id: 'dir-poi-teams',
      name: 'teams/',
      path: `${operationPrefix}poi/teams/`,
      kind: 'folder',
      readonly: false,
      isEmpty: teamPoiFileNodes.length === 0,
      metaLabel:
        teamPoiFileNodes.length > 0 ? `${teamPoiFileNodes.length}` : undefined,
      children: teamPoiFileNodes,
    },
  ];

  return {
    id: 'root-horizon',
    name: `${rootPrefix}/`,
    path: `${rootPrefix}/`,
    kind: 'folder',
    readonly: false,
    children: [
      {
        id: 'file-horizon-config',
        name: 'horizon.config.json',
        path: `${rootPrefix}/horizon.config.json`,
        kind: 'file',
        readonly: true,
        role: 'config',
        syncStatus: 'local',
        mimeType: 'application/json',
        content: configJson,
      },
      {
        id: 'file-horizon-schema',
        name: 'horizon.config.schema.json',
        path: `${rootPrefix}/horizon.config.schema.json`,
        kind: 'file',
        readonly: true,
        role: 'schema',
        mimeType: 'application/schema+json',
        content: schemaJson,
      },
      {
        id: 'file-sync-targets',
        name: 'sync-targets.json',
        path: `${rootPrefix}/sync-targets.json`,
        kind: 'file',
        readonly: true,
        role: 'config',
        syncStatus: 'local',
        mimeType: 'application/json',
        content: syncTargetsJson,
      },
      {
        id: 'dir-gis',
        name: 'gis/',
        path: `${rootPrefix}/gis/`,
        kind: 'folder',
        readonly: true,
        children: [
          {
            id: 'file-terrain-sources',
            name: 'terrain-sources.json',
            path: `${rootPrefix}/gis/terrain-sources.json`,
            kind: 'file',
            readonly: true,
            role: 'gis',
            mimeType: 'application/json',
            content: terrainSourcesJson,
          },
          {
            id: 'dir-gis-grids',
            name: 'grids/',
            path: `${rootPrefix}/gis/grids/`,
            kind: 'folder',
            readonly: true,
            children: [
              {
                id: 'file-mgrs-defaults',
                name: 'mgrs-defaults.json',
                path: `${rootPrefix}/gis/grids/mgrs-defaults.json`,
                kind: 'file',
                readonly: true,
                role: 'gis',
                mimeType: 'application/json',
                content: mgrsDefaultsJson,
              },
            ],
          },
        ],
      },
      {
        id: 'dir-operations',
        name: 'operations/',
        path: `${rootPrefix}/operations/`,
        kind: 'folder',
        readonly: false,
        children: [
          {
            id: `dir-op-${bundle.operationId}`,
            name: `${bundle.operationId}/`,
            path: operationPrefix,
            kind: 'folder',
            readonly: false,
            isActiveEditZone: true,
            metaLabel: `${bundle.layers.length} .geojson`,
            children: [
              {
                id: 'file-operation-meta',
                name: 'operation.json',
                path: `${operationPrefix}operation.json`,
                kind: 'file',
                readonly: true,
                immutable: manifest.baselineImmutable,
                role: 'operation',
                mimeType: 'application/json',
                content: operationJson,
              },
              ...(bundle.operationRoster &&
              bundle.operationRoster.entries.length > 0
                ? [
                    {
                      id: 'file-operation-roster',
                      name: 'roster.json',
                      path: `${operationPrefix}roster.json`,
                      kind: 'file' as const,
                      readonly: true,
                      immutable: manifest.baselineImmutable,
                      role: 'operation' as const,
                      mimeType: 'application/json',
                      metaLabel: `${bundle.operationRoster.entries.length}`,
                      content: JSON.stringify(bundle.operationRoster, null, 2),
                    },
                  ]
                : []),
              {
                id: 'dir-layers',
                name: 'layers/',
                path: `${operationPrefix}layers/`,
                kind: 'folder',
                readonly: false,
                metaLabel: `${bundle.layers.length}`,
                children: layerFolderNodes,
              },
              {
                id: 'dir-media',
                name: 'media/',
                path: `${operationPrefix}media/`,
                kind: 'folder',
                readonly: false,
                metaLabel: `${mediaFolderNodes.length}`,
                children: mediaFolderNodes,
              },
              {
                id: 'dir-poi',
                name: 'poi/',
                path: `${operationPrefix}poi/`,
                kind: 'folder',
                readonly: false,
                metaLabel: `${poiCatalogs.hq.length + Object.values(poiCatalogs.teams).reduce((acc, arr) => acc + arr.length, 0)}`,
                children: poiFolderNodes,
              },
            ],
          },
        ],
      },
    ],
  };
}

export function flattenWorkspaceFiles(
  node: VirtualWorkspaceNode
): Array<{ relativePath: string; content: string; node: VirtualWorkspaceNode }> {
  const result: Array<{
    relativePath: string;
    content: string;
    node: VirtualWorkspaceNode;
  }> = [];

  const rootPrefix = `.${APP_BRAND.technicalId}/`;

  function visit(current: VirtualWorkspaceNode) {
    if (current.kind === 'file' && typeof current.content === 'string') {
      const relativePath = current.path.startsWith(rootPrefix)
        ? current.path.slice(rootPrefix.length)
        : current.path;
      result.push({ relativePath, content: current.content, node: current });
    }
    if (current.children) {
      for (const child of current.children) {
        visit(child);
      }
    }
  }

  visit(node);
  return result;
}

export function collectWorkspaceDirectoryPaths(
  node: VirtualWorkspaceNode
): string[] {
  const dirs: string[] = [];
  const rootPrefix = `.${APP_BRAND.technicalId}/`;

  function visit(current: VirtualWorkspaceNode) {
    if (current.kind === 'folder' && current.id !== 'root-horizon') {
      const rel = current.path.startsWith(rootPrefix)
        ? current.path.slice(rootPrefix.length).replace(/\/+$/, '')
        : current.path.replace(/\/+$/, '');
      if (rel) dirs.push(rel);
    }
    if (current.children) {
      for (const child of current.children) {
        visit(child);
      }
    }
  }

  visit(node);
  return dirs;
}
