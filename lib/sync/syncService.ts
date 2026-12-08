import { browserStorageAdapter } from '@/lib/adapters/browserStorageAdapter';
import {
  isDirectoryPickerSupported,
  pickWorkspaceDirectory,
  readWorkspaceFromDirectory,
  writeWorkspaceFilesToDirectory,
  type DiskWorkspaceReadResult,
} from '@/lib/adapters/diskFolderSyncAdapter';
import {
  connectGoogleDrive,
  disconnectGoogleDrive,
  discoverOperationsOnDrive,
  fetchDriveFolderName,
  getCachedGoogleUser,
  getGoogleClientId,
  isBrowserOffline,
  isGoogleDriveConfigured,
  openGoogleFolderPicker,
  parseDriveFolderId,
  pullOperationFromGoogleDrive,
  pushSingleLayerToGoogleDrive,
  syncWorkspaceToGoogleDrive,
  type DiscoveredDriveOperation,
} from '@/lib/adapters/googleDriveSyncAdapter';
import type { UiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { exportWorkspaceZip } from '@/lib/adapters/zipExportAdapter';
import type { FontPresetId } from '@/lib/config/typography';
import {
  computeLayerContentHash,
  parseGeoJsonToLayerImport,
} from '@/lib/formats/geojsonLayer';
import {
  getLayerEditPermission,
  HQ_DEFAULT_OP_TEAM_ID,
  resolveLayerRelativePath,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import {
  mergePulledOperationIntoBundle,
  type PulledOperationPayload,
} from '@/lib/operation/syncMerge';
import {
  buildTeamPoiRelativePath,
  createEmptyPoiCatalogs,
  parsePoiCatalogJson,
  sanitizeTeamId,
} from '@/lib/poi/poiCatalog';
import type { ThemeMode } from '@/lib/theme';
import type {
  AppStateBundle,
  Locale,
  MapObject,
  PoiCatalogsState,
  SyncConfigState,
  VectorLayer,
} from '@/lib/types/domain';
import {
  buildVirtualWorkspaceTree,
  collectWorkspaceDirectoryPaths,
  flattenWorkspaceFiles,
  type VirtualWorkspaceNode,
} from '@/lib/workspace/virtualWorkspace';

export type { DiscoveredDriveOperation, DiskWorkspaceReadResult, PulledOperationPayload };

function makeSyncId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface SyncWorkspaceParams {
  bundle: AppStateBundle;
  syncConfig: SyncConfigState;
  uiLayout: UiLayoutPreferences;
  theme: ThemeMode;
  fontPreset: FontPresetId;
  locale: Locale;
  connectedFolderName: string | null;
  lastDiskSyncAt: string | null;
  editingLayerId: string | null;
}

export interface SyncWorkspaceResult {
  ok: boolean;
  count: number;
  pulledCount: number;
  nextBundle?: AppStateBundle;
  nextSyncConfig?: SyncConfigState;
  offline?: boolean;
  simulated?: boolean;
  error?: string;
}

export interface LoadDiskLayersResult {
  ok: boolean;
  count: number;
  nextBundle?: AppStateBundle;
  error?: string;
}

export interface SaveDiskWorkspaceResult {
  ok: boolean;
  count?: number;
  syncedAt?: string;
  error?: string;
}

/**
 * Unified infrastructure facade for Horyzont / Horizon persistence and synchronization.
 *
 * Responsibilities:
 * - Browser local persistence (IndexedDB / localStorage)
 * - Local disk folder sync (File System Access API)
 * - ZIP workspace export
 * - Google Drive OAuth, operation discovery, pull-merge, and mode-scoped push
 *
 * Resilience contract:
 * - Offline / offgrid checks are enforced before remote network sync.
 * - No adapter failure is permitted to throw an unhandled exception or disrupt map operations.
 */
export const syncService = {
  browserState: {
    load(): Promise<AppStateBundle | null> {
      return browserStorageAdapter.loadState();
    },
    save(bundle: AppStateBundle): Promise<void> {
      return browserStorageAdapter.saveState(bundle);
    },
    clear(): Promise<void> {
      return browserStorageAdapter.clearState();
    },
  },

  diskFolder: {
    isPickerSupported(): boolean {
      return isDirectoryPickerSupported();
    },

    pickDirectory() {
      return pickWorkspaceDirectory();
    },

    readDirectory(
      handle: FileSystemDirectoryHandle,
      fallbackOperationId: string,
      fallbackOperationName: string
    ): Promise<DiskWorkspaceReadResult> {
      return readWorkspaceFromDirectory(
        handle,
        fallbackOperationId,
        fallbackOperationName
      );
    },

    async saveWorkspace(params: {
      handle: FileSystemDirectoryHandle | null;
      virtualWorkspaceRoot: VirtualWorkspaceNode;
    }): Promise<SaveDiskWorkspaceResult> {
      const { handle, virtualWorkspaceRoot } = params;
      if (!handle) return { ok: false };
      try {
        const entries = flattenWorkspaceFiles(virtualWorkspaceRoot).map(
          ({ relativePath, content }) => ({ relativePath, content })
        );
        const emptyDirs = collectWorkspaceDirectoryPaths(virtualWorkspaceRoot);
        const result = await writeWorkspaceFilesToDirectory(handle, entries, emptyDirs);
        return {
          ok: true,
          count: result.writtenCount,
          syncedAt: result.syncedAt,
        };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : undefined,
        };
      }
    },

    async loadLayersFromDirectory(params: {
      handle: FileSystemDirectoryHandle | null;
      prevBundle: AppStateBundle;
    }): Promise<LoadDiskLayersResult> {
      const { handle, prevBundle } = params;
      if (!handle) return { ok: false, count: 0 };

      try {
        const scanned = await readWorkspaceFromDirectory(
          handle,
          prevBundle.operationId,
          prevBundle.operationName
        );
        if (
          scanned.layers.length === 0 &&
          scanned.poiFiles.length === 0 &&
          !scanned.manifest
        ) {
          return { ok: true, count: 0 };
        }

        let importedCount = 0;
        const now = new Date().toISOString();
        const nextManifest = scanned.manifest ?? prevBundle.operationManifest;
        let nextLayers: VectorLayer[] = [...prevBundle.layers];
        let nextObjects: MapObject[] = [...prevBundle.objects];
        let nextActiveLayerId = prevBundle.activeLayerId;

        for (const file of scanned.layers) {
          try {
            const parsed = parseGeoJsonToLayerImport(
              file.raw,
              file.fileName,
              prevBundle.operatorIdentity,
              file.relativePath
            );
            const targetRelPath = parsed.relativePath ?? file.relativePath;

            const existingLayer = nextLayers.find(
              (l) =>
                resolveLayerRelativePath(l, nextManifest) === targetRelPath ||
                l.fileName === parsed.fileName
            );
            const targetLayerId = existingLayer
              ? existingLayer.id
              : makeSyncId('layer');

            const existingIds = new Set(
              nextObjects
                .filter((o) => o.layerId !== targetLayerId)
                .map((o) => o.id)
            );
            const loadedObjs: MapObject[] = parsed.objects.map((o) => {
              const uniqueId = existingIds.has(o.id) ? makeSyncId('obj') : o.id;
              existingIds.add(uniqueId);
              return {
                ...o,
                id: uniqueId,
                layerId: targetLayerId,
                syncStatus: 'local_only',
              };
            });

            const layerMeta = {
              id: targetLayerId,
              name: parsed.layerName,
              fileName: parsed.fileName,
              relativePath: targetRelPath,
              ...(parsed.opTeamId ? { opTeamId: parsed.opTeamId } : {}),
              ...(parsed.layerCat ? { layerCat: parsed.layerCat } : {}),
              immutable: parsed.immutable,
              author: parsed.author,
              ...(parsed.groups && parsed.groups.length > 0
                ? { groups: parsed.groups }
                : {}),
            };
            const computedHash =
              parsed.contentHash ?? computeLayerContentHash(layerMeta, loadedObjs);

            if (existingLayer) {
              nextLayers = nextLayers.map((l) =>
                l.id === targetLayerId
                  ? {
                      ...l,
                      ...layerMeta,
                      locked: true,
                      revision: parsed.revision,
                      contentHash: computedHash,
                      lastSyncedHash: computedHash,
                      updatedAt: now,
                    }
                  : l
              );
              nextObjects = nextObjects.filter((o) => o.layerId !== targetLayerId);
            } else {
              nextLayers.push({
                ...layerMeta,
                visible: true,
                locked: true,
                revision: parsed.revision,
                contentHash: computedHash,
                lastSyncedHash: computedHash,
                updatedAt: now,
              });
            }

            nextObjects = [...loadedObjs, ...nextObjects];
            nextActiveLayerId = targetLayerId;
            importedCount++;
          } catch {
            // Skip invalid geojson files cleanly
          }
        }

        const basePoi = prevBundle.poiCatalogs ?? createEmptyPoiCatalogs();
        const nextPoiCatalogs: PoiCatalogsState = {
          hq: [...basePoi.hq],
          teams: { ...basePoi.teams },
        };
        for (const poiFile of scanned.poiFiles) {
          const normalizedPath = poiFile.relativePath
            .replace(/\\/g, '/')
            .replace(/^\/+/, '');
          if (normalizedPath === 'poi/hq.json') {
            const parsedHq = parsePoiCatalogJson(
              poiFile.raw,
              'hq',
              HQ_DEFAULT_OP_TEAM_ID
            );
            if (parsedHq) {
              nextPoiCatalogs.hq = parsedHq.items;
              importedCount++;
            }
          } else if (
            normalizedPath.startsWith('poi/teams/') &&
            normalizedPath.endsWith('.json')
          ) {
            const rawTeamId = normalizedPath.slice(
              'poi/teams/'.length,
              -'.json'.length
            );
            const cleanTeamId = sanitizeTeamId(rawTeamId);
            const parsedTeam = parsePoiCatalogJson(
              poiFile.raw,
              'team',
              cleanTeamId
            );
            if (parsedTeam) {
              nextPoiCatalogs.teams[cleanTeamId] = parsedTeam.items;
              importedCount++;
            }
          }
        }

        const resolvedOpTeam = resolveOperatorOpTeam(
          nextManifest,
          prevBundle.operatorIdentity.opTeamId,
          prevBundle.workspaceMode ?? 'hq_create'
        );

        const nextBundle: AppStateBundle = {
          ...prevBundle,
          operationId: nextManifest.operationId,
          operationName: nextManifest.name,
          operationManifest: nextManifest,
          operatorIdentity: {
            ...prevBundle.operatorIdentity,
            opTeamId: resolvedOpTeam.id,
          },
          activeLayerId: nextActiveLayerId,
          layers: nextLayers,
          objects: nextObjects,
          poiCatalogs: nextPoiCatalogs,
        };

        return {
          ok: true,
          count: importedCount,
          nextBundle,
        };
      } catch (err) {
        return {
          ok: false,
          count: 0,
          error: err instanceof Error ? err.message : undefined,
        };
      }
    },
  },

  zip: {
    exportWorkspace(
      rootNode: VirtualWorkspaceNode,
      operationId: string
    ): Promise<void> {
      return exportWorkspaceZip(rootNode, operationId);
    },
  },

  googleDrive: {
    isConfigured(): boolean {
      return isGoogleDriveConfigured();
    },

    getClientId(): string {
      return getGoogleClientId();
    },

    getCachedSession() {
      return getCachedGoogleUser();
    },

    parseFolderId(input: string): string {
      return parseDriveFolderId(input);
    },

    fetchFolderName(folderId: string): Promise<string | null> {
      return fetchDriveFolderName(folderId);
    },

    openFolderPicker(params: {
      onSelect: (folderId: string, folderName: string) => void;
      onError?: (error: string) => void;
    }): Promise<void> {
      return openGoogleFolderPicker(params);
    },

    connect() {
      return connectGoogleDrive();
    },

    disconnect(): void {
      disconnectGoogleDrive();
    },

    discoverOperations(targetFolderOrLinkId?: string) {
      return discoverOperationsOnDrive(targetFolderOrLinkId);
    },

    pullOperation(params: {
      operationId: string;
      targetFolderId?: string;
      operationFolderId?: string;
    }) {
      return pullOperationFromGoogleDrive(params);
    },

    async pushSingleLayer(params: {
      operationId: string;
      layerRelativePath: string;
      content: string;
      targetFolderId?: string;
      operationFolderId?: string;
      networkMode?: 'online_hub' | 'offgrid';
    }): Promise<{ ok: boolean; offline?: boolean; error?: string; simulated?: boolean }> {
      if (params.networkMode === 'offgrid' || isBrowserOffline()) {
        return { ok: false, offline: true };
      }
      try {
        return await pushSingleLayerToGoogleDrive(params);
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Google Drive push failed.',
        };
      }
    },

    async syncWorkspace(
      params: SyncWorkspaceParams
    ): Promise<SyncWorkspaceResult> {
      const {
        bundle,
        syncConfig,
        uiLayout,
        theme,
        fontPreset,
        locale,
        connectedFolderName,
        lastDiskSyncAt,
        editingLayerId,
      } = params;

      if (bundle.networkMode === 'offgrid' || isBrowserOffline()) {
        return {
          ok: false,
          count: 0,
          pulledCount: 0,
          offline: true,
        };
      }

      try {
        const activeSyncConfig = bundle.syncConfig ?? syncConfig;
        const workspaceMode = bundle.workspaceMode ?? 'hq_create';
        let pulledCount = 0;
        let latestBundle = bundle;

        // 1. Bidirectional Pull step: fetch updates from Google Drive operation folder safely
        if (activeSyncConfig.googleDriveConnected) {
          const pullRes = await pullOperationFromGoogleDrive({
            operationId: bundle.operationId,
            targetFolderId: activeSyncConfig.googleDriveFolderId,
            operationFolderId: activeSyncConfig.googleDriveOperationFolderId,
          });
          if (
            pullRes.ok &&
            (pullRes.layerFiles.length > 0 ||
              (pullRes.poiFiles && pullRes.poiFiles.length > 0) ||
              pullRes.manifest ||
              pullRes.roster)
          ) {
            const merged = mergePulledOperationIntoBundle({
              prev: bundle,
              pulled: {
                operationId: pullRes.operationId,
                manifest: pullRes.manifest,
                roster: pullRes.roster,
                layerFiles: pullRes.layerFiles,
                poiFiles: pullRes.poiFiles,
              },
              editingLayerId,
              replaceOperation: false,
            });
            pulledCount = merged.updatedCount;
            latestBundle = merged.nextBundle;
          }
        }

        // 2. Build workspace files from latest merged state
        const latestTree = buildVirtualWorkspaceTree({
          bundle: latestBundle,
          uiLayout,
          theme,
          fontPreset,
          locale,
          connectedFolderName,
          lastDiskSyncAt,
          editingLayerId,
        });
        const files = flattenWorkspaceFiles(latestTree).map(
          ({ relativePath, content }) => ({ relativePath, content })
        );

        // In field_join mode, restrict Push strictly to operator's own editable layers + own team POI catalog
        const ownTeamPoiPath =
          latestBundle.operatorIdentity.opTeamId &&
          latestBundle.operatorIdentity.opTeamId !== HQ_DEFAULT_OP_TEAM_ID
            ? `operations/${latestBundle.operationId}/${buildTeamPoiRelativePath(
                latestBundle.operatorIdentity.opTeamId
              )}`
            : null;
        const hasOwnTeamPois = Boolean(
          ownTeamPoiPath &&
            (latestBundle.poiCatalogs?.teams[
              sanitizeTeamId(latestBundle.operatorIdentity.opTeamId)
            ]?.length ?? 0) > 0
        );

        const allowedRelativePaths =
          workspaceMode === 'field_join'
            ? [
                ...latestBundle.layers
                  .filter(
                    (layer) =>
                      getLayerEditPermission(
                        layer,
                        latestBundle.operatorIdentity.uid,
                        'field_join'
                      ).editable
                  )
                  .map(
                    (layer) =>
                      `operations/${latestBundle.operationId}/${resolveLayerRelativePath(
                        layer,
                        latestBundle.operationManifest
                      )}`
                  ),
                ...(ownTeamPoiPath && hasOwnTeamPois ? [ownTeamPoiPath] : []),
              ]
            : undefined;

        const res = await syncWorkspaceToGoogleDrive({
          operationId: latestBundle.operationId,
          files,
          targetFolderId: activeSyncConfig.googleDriveFolderId,
          operationFolderId: activeSyncConfig.googleDriveOperationFolderId,
          workspaceMode,
          allowedRelativePaths,
        });

        if (res.ok) {
          const syncedSet = allowedRelativePaths
            ? new Set(allowedRelativePaths)
            : null;
          const nextSyncConfig: SyncConfigState = {
            ...activeSyncConfig,
            status: 'synced',
            lastSyncedAt: new Date().toISOString(),
          };
          const nextBundle: AppStateBundle = {
            ...latestBundle,
            syncConfig: nextSyncConfig,
            layers: latestBundle.layers.map((layer) => {
              const fullRel = `operations/${latestBundle.operationId}/${resolveLayerRelativePath(
                layer,
                latestBundle.operationManifest
              )}`;
              if (!syncedSet || syncedSet.has(fullRel)) {
                return { ...layer, lastSyncedHash: layer.contentHash };
              }
              return layer;
            }),
          };

          return {
            ok: true,
            count: res.count,
            pulledCount,
            simulated: res.simulated,
            nextBundle,
            nextSyncConfig,
          };
        }

        return {
          ok: false,
          count: 0,
          pulledCount,
          nextBundle: pulledCount > 0 ? latestBundle : undefined,
          error: res.error,
        };
      } catch (err) {
        return {
          ok: false,
          count: 0,
          pulledCount: 0,
          error: err instanceof Error ? err.message : undefined,
        };
      }
    },
  },

  operation: {
    mergePulled: mergePulledOperationIntoBundle,
  },
};
