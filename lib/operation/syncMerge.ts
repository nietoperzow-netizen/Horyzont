import {
  computeLayerContentHash,
  parseGeoJsonToLayerImport,
} from '@/lib/formats/geojsonLayer';
import {
  getLayerEditPermission,
  normalizeOperationManifest,
  resolveLayerRelativePath,
} from '@/lib/operation/operationManifest';
import { normalizeOperationRoster } from '@/lib/operation/roster';
import type {
  AppStateBundle,
  MapObject,
  OperationManifest,
  OperationRosterDocument,
  VectorLayer,
} from '@/lib/types/domain';

export interface RemoteLayerFilePayload {
  fileName: string;
  relativePath: string;
  raw: string;
}

export interface PulledOperationPayload {
  operationId: string;
  manifest: OperationManifest | null;
  roster: OperationRosterDocument | null;
  layerFiles: RemoteLayerFilePayload[];
}

function makeMergeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Safely merges a remotely pulled operation (operation.json, roster.json, and GeoJSON layers)
 * into the local AppStateBundle.
 *
 * Conflict protection:
 * - HQ immutable layers and other operators' layers are updated directly from Drive.
 * - The current operator's own layers are preserved locally if they have unsynced edits
 *   or an active draft edit session (editingLayerId).
 */
export function mergePulledOperationIntoBundle(params: {
  prev: AppStateBundle;
  pulled: PulledOperationPayload;
  editingLayerId: string | null;
  replaceOperation?: boolean;
}): {
  nextBundle: AppStateBundle;
  updatedCount: number;
  skippedOwnDraftCount: number;
} {
  const { prev, pulled, editingLayerId, replaceOperation = false } = params;
  const now = new Date().toISOString();

  const nextManifest = pulled.manifest
    ? normalizeOperationManifest(
        pulled.manifest,
        pulled.operationId || prev.operationId,
        pulled.manifest.name || prev.operationName
      )
    : prev.operationManifest;

  const nextRoster =
    normalizeOperationRoster(pulled.roster, nextManifest.operationId) ??
    (replaceOperation ? undefined : prev.operationRoster);

  let nextLayers: VectorLayer[] = replaceOperation ? [] : [...prev.layers];
  let nextObjects: MapObject[] = replaceOperation ? [] : [...prev.objects];
  let nextActiveLayerId = replaceOperation ? '' : prev.activeLayerId;

  let updatedCount = 0;
  let skippedOwnDraftCount = 0;

  for (const file of pulled.layerFiles) {
    try {
      const parsed = parseGeoJsonToLayerImport(
        file.raw,
        file.fileName,
        prev.operatorIdentity,
        file.relativePath
      );
      const targetRelPath = parsed.relativePath ?? file.relativePath;

      const existingLayer = nextLayers.find(
        (l) =>
          resolveLayerRelativePath(l, nextManifest) === targetRelPath ||
          l.fileName === parsed.fileName
      );

      // Protect local operator's unsynced changes or active editing session
      const canEditExisting = existingLayer
        ? getLayerEditPermission(
            existingLayer,
            prev.operatorIdentity.uid,
            prev.workspaceMode ?? 'hq_create'
          ).editable
        : false;
      if (!replaceOperation && existingLayer && canEditExisting) {
        const isCurrentlyEditing = existingLayer.id === editingLayerId;
        const hasLocalUnsyncedEdits =
          existingLayer.lastSyncedHash !== existingLayer.contentHash;
        if (isCurrentlyEditing || hasLocalUnsyncedEdits) {
          skippedOwnDraftCount++;
          continue;
        }
      }

      const targetLayerId = existingLayer
        ? existingLayer.id
        : makeMergeId('layer');

      const existingIds = new Set(
        nextObjects
          .filter((o) => o.layerId !== targetLayerId)
          .map((o) => o.id)
      );

      const loadedObjs: MapObject[] = parsed.objects.map((o) => {
        const uniqueId = existingIds.has(o.id) ? makeMergeId('obj') : o.id;
        existingIds.add(uniqueId);
        return {
          ...o,
          id: uniqueId,
          layerId: targetLayerId,
          syncStatus: 'synced_hub',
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
        ...(parsed.groups && parsed.groups.length > 0 ? { groups: parsed.groups } : {}),
      };

      const computedHash =
        parsed.contentHash ?? computeLayerContentHash(layerMeta, loadedObjs);

      if (existingLayer) {
        nextLayers = nextLayers.map((l) =>
          l.id === targetLayerId
            ? {
                ...l,
                ...layerMeta,
                ...(parsed.groups && parsed.groups.length > 0
                  ? { groups: parsed.groups }
                  : { groups: undefined }),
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
      if (!nextActiveLayerId) {
        nextActiveLayerId = targetLayerId;
      }
      updatedCount++;
    } catch {
      // Skip malformed GeoJSON cleanly
    }
  }

  if (
    !nextActiveLayerId ||
    !nextLayers.some((l) => l.id === nextActiveLayerId)
  ) {
    nextActiveLayerId = nextLayers[0]?.id ?? '';
  }

  return {
    nextBundle: {
      ...prev,
      operationId: nextManifest.operationId,
      operationName: nextManifest.name,
      operationManifest: nextManifest,
      ...(nextRoster ? { operationRoster: nextRoster } : { operationRoster: undefined }),
      activeLayerId: nextActiveLayerId,
      layers: nextLayers,
      objects: nextObjects,
    },
    updatedCount,
    skippedOwnDraftCount,
  };
}
