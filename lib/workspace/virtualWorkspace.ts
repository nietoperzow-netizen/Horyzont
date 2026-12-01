import { APP_BRAND } from '@/lib/config/appBrand';
import type { FontPresetId } from '@/lib/config/typography';
import type { UiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { serializeLayerGeoJson } from '@/lib/formats/geojsonLayer';
import { generateOperationalMarkdown } from '@/lib/formats/markdownGenerator';
import type { ThemeMode } from '@/lib/theme';
import type { AppStateBundle, Locale, ViewshedResult } from '@/lib/types/domain';
import { APP_VERSION } from '@/lib/version';

export type WorkspaceNodeKind = 'folder' | 'file';

export type WorkspaceFileRole =
  | 'config'
  | 'schema'
  | 'gis'
  | 'operation'
  | 'layer'
  | 'note'
  | 'outbox';

export type WorkspaceFileSyncStatus = 'draft' | 'modified' | 'synced' | 'local';

export interface VirtualWorkspaceNode {
  id: string;
  name: string;
  path: string;
  kind: WorkspaceNodeKind;
  readonly: boolean;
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
  viewshedResult: ViewshedResult | null;
  connectedFolderName: string | null;
  lastDiskSyncAt: string | null;
  editingLayerId: string | null;
}

export function buildVirtualWorkspaceTree({
  bundle,
  uiLayout,
  theme,
  fontPreset,
  locale,
  viewshedResult,
  connectedFolderName,
  lastDiskSyncAt,
  editingLayerId,
}: BuildVirtualWorkspaceParams): VirtualWorkspaceNode {
  const rootPrefix = `.${APP_BRAND.technicalId}`;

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
        activeOperatorId: bundle.activeOperatorId,
        operatorIdentity: bundle.operatorIdentity,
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
      version: '1.0.0',
      operationId: bundle.operationId,
      name: bundle.operationName,
      camera: uiLayout.mapCamera ?? {
        lat: bundle.visibilityConfig.observerLat,
        lon: bundle.visibilityConfig.observerLon,
        zoom: 12.2,
      },
      activeLayerId: bundle.activeLayerId,
      layers: bundle.layers.map((layer) => ({
        id: layer.id,
        name: layer.name,
        file: `layers/${layer.fileName}`,
        visible: layer.visible,
        locked: layer.locked,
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

  const layerNodes: VirtualWorkspaceNode[] = bundle.layers.map((layer) => {
    const count = bundle.objects.filter((o) => o.layerId === layer.id).length;
    const isDraftEditing = layer.id === editingLayerId;
    const syncStatus: WorkspaceFileSyncStatus = isDraftEditing
      ? 'draft'
      : layer.lastSyncedHash && layer.lastSyncedHash === layer.contentHash
        ? 'synced'
        : 'modified';

    return {
      id: `file-layer-${layer.id}`,
      name: layer.fileName,
      path: `${rootPrefix}/operations/${bundle.operationId}/layers/${layer.fileName}`,
      kind: 'file',
      readonly: !isDraftEditing && layer.locked,
      role: 'layer',
      mimeType: 'application/geo+json',
      metaLabel: `${count}`,
      syncStatus,
      content: serializeLayerGeoJson(layer, bundle.objects),
    };
  });

  const operationalSummaryMd = generateOperationalMarkdown(
    bundle,
    viewshedResult,
    locale,
    bundle.exportedAt
  );

  const outboxChildren: VirtualWorkspaceNode[] =
    bundle.outbox.length > 0
      ? [
          {
            id: 'file-outbox-queue',
            name: 'pending-outbox.json',
            path: `${rootPrefix}/operations/${bundle.operationId}/outbox/pending-outbox.json`,
            kind: 'file',
            readonly: true,
            role: 'outbox',
            syncStatus: 'local',
            mimeType: 'application/json',
            metaLabel: `${bundle.outbox.length}`,
            content: JSON.stringify(bundle.outbox, null, 2),
          },
        ]
      : [];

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
            path: `${rootPrefix}/operations/${bundle.operationId}/`,
            kind: 'folder',
            readonly: false,
            isActiveEditZone: true,
            metaLabel: `${bundle.layers.length} .geojson`,
            children: [
              {
                id: 'file-operation-meta',
                name: 'operation.json',
                path: `${rootPrefix}/operations/${bundle.operationId}/operation.json`,
                kind: 'file',
                readonly: true,
                role: 'operation',
                mimeType: 'application/json',
                content: operationJson,
              },
              {
                id: 'dir-layers',
                name: 'layers/',
                path: `${rootPrefix}/operations/${bundle.operationId}/layers/`,
                kind: 'folder',
                readonly: false,
                metaLabel: `${layerNodes.length}`,
                children: layerNodes,
              },
              {
                id: 'dir-notes',
                name: 'notes/',
                path: `${rootPrefix}/operations/${bundle.operationId}/notes/`,
                kind: 'folder',
                readonly: true,
                metaLabel: '1 .md',
                children: [
                  {
                    id: 'file-operational-summary',
                    name: 'operational-summary.md',
                    path: `${rootPrefix}/operations/${bundle.operationId}/notes/operational-summary.md`,
                    kind: 'file',
                    readonly: true,
                    role: 'note',
                    mimeType: 'text/markdown',
                    content: operationalSummaryMd,
                  },
                ],
              },
              {
                id: 'dir-media',
                name: 'media/',
                path: `${rootPrefix}/operations/${bundle.operationId}/media/`,
                kind: 'folder',
                readonly: true,
                isEmpty: true,
                children: [],
              },
              {
                id: 'dir-outbox',
                name: 'outbox/',
                path: `${rootPrefix}/operations/${bundle.operationId}/outbox/`,
                kind: 'folder',
                readonly: true,
                isEmpty: outboxChildren.length === 0,
                children: outboxChildren,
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
