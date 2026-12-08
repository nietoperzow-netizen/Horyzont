import { APP_BRAND } from '@/lib/config/appBrand';
import { normalizeOperationManifest } from '@/lib/operation/operationManifest';
import type { RemotePoiFilePayload } from '@/lib/operation/syncMerge';
import type { OperationManifest, OperationRosterDocument } from '@/lib/types/domain';

export interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandle>;
}

export interface DiskWorkspaceFileEntry {
  /** Path relative to the .horizon workspace root, e.g. "operations/beskid-sadecki/layers/zwiad/usr-local-01_obserwacja.geojson" */
  relativePath: string;
  content: string;
}

export interface DiskGeoJsonLayerFile {
  fileName: string;
  relativePath: string;
  raw: string;
}

export interface DiskWorkspaceReadResult {
  layers: DiskGeoJsonLayerFile[];
  poiFiles: RemotePoiFilePayload[];
  manifest: OperationManifest | null;
  roster: OperationRosterDocument | null;
}

export interface DiskDirectoryConnection {
  directoryName: string;
  handle: FileSystemDirectoryHandle;
  lastSyncedAt: string | null;
}

export function isDirectoryPickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function';
}

export async function pickWorkspaceDirectory(): Promise<{
  supported: boolean;
  handle: FileSystemDirectoryHandle | null;
  directoryName: string | null;
  cancelled?: boolean;
  error?: string;
}> {
  if (!isDirectoryPickerSupported()) {
    return {
      supported: false,
      handle: null,
      directoryName: null,
    };
  }

  try {
    const picker = (window as DirectoryPickerWindow).showDirectoryPicker!;
    const handle = await picker({
      id: `${APP_BRAND.technicalId}-workspace`,
      mode: 'readwrite',
    });
    return {
      supported: true,
      handle,
      directoryName: handle.name,
    };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        supported: true,
        handle: null,
        directoryName: null,
        cancelled: true,
      };
    }
    return {
      supported: true,
      handle: null,
      directoryName: null,
      error: err instanceof Error ? err.message : 'Directory picker failed',
    };
  }
}

async function ensureSubdirectory(
  root: FileSystemDirectoryHandle,
  segments: string[]
): Promise<FileSystemDirectoryHandle> {
  let current = root;
  for (const segment of segments) {
    if (!segment) continue;
    current = await current.getDirectoryHandle(segment, { create: true });
  }
  return current;
}

export async function writeWorkspaceFilesToDirectory(
  rootHandle: FileSystemDirectoryHandle,
  files: DiskWorkspaceFileEntry[],
  emptyDirectoryPaths: string[] = []
): Promise<{ writtenCount: number; syncedAt: string }> {
  const workspaceRoot = await rootHandle.getDirectoryHandle(
    `.${APP_BRAND.technicalId}`,
    { create: true }
  );

  for (const dirPath of emptyDirectoryPaths) {
    const segments = dirPath.split('/').filter(Boolean);
    if (segments.length > 0) {
      await ensureSubdirectory(workspaceRoot, segments);
    }
  }

  let writtenCount = 0;
  for (const file of files) {
    const parts = file.relativePath.split('/').filter(Boolean);
    const fileName = parts.pop();
    if (!fileName) continue;
    const parentDir = await ensureSubdirectory(workspaceRoot, parts);
    const fileHandle = await parentDir.getFileHandle(fileName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(file.content);
    await writable.close();
    writtenCount++;
  }

  return {
    writtenCount,
    syncedAt: new Date().toISOString(),
  };
}

function extractLayerRelativePath(fullPath: string, fileName: string): string {
  const normalized = fullPath.replace(/\\/g, '/');
  const marker = '/layers/';
  const idx = normalized.lastIndexOf(marker);
  if (idx >= 0) {
    return normalized.slice(idx + 1); // starts with "layers/..."
  }
  if (normalized.startsWith('layers/')) return normalized;
  return `layers/${fileName}`;
}

function extractPoiRelativePath(fullPath: string): string | null {
  const normalized = fullPath.replace(/\\/g, '/');
  const marker = '/poi/';
  const idx = normalized.lastIndexOf(marker);
  if (idx >= 0) {
    return normalized.slice(idx + 1); // starts with "poi/..."
  }
  if (normalized.startsWith('poi/')) return normalized;
  return null;
}

async function collectWorkspaceFilesRecursive(
  dirHandle: FileSystemDirectoryHandle,
  currentPrefix = '',
  depth = 0
): Promise<{
  layers: DiskGeoJsonLayerFile[];
  poiFiles: RemotePoiFilePayload[];
  operationJsonRaw: string | null;
  rosterJsonRaw: string | null;
}> {
  if (depth > 6) {
    return { layers: [], poiFiles: [], operationJsonRaw: null, rosterJsonRaw: null };
  }
  const layers: DiskGeoJsonLayerFile[] = [];
  const poiFiles: RemotePoiFilePayload[] = [];
  let operationJsonRaw: string | null = null;
  let rosterJsonRaw: string | null = null;

  const entries = (
    dirHandle as unknown as {
      values: () => AsyncIterable<FileSystemDirectoryHandle | FileSystemFileHandle>;
    }
  ).values();

  for await (const entry of entries) {
    const nextPath = currentPrefix ? `${currentPrefix}/${entry.name}` : entry.name;
    if (entry.kind === 'file') {
      if (entry.name.toLowerCase().endsWith('.geojson')) {
        const file = await (entry as FileSystemFileHandle).getFile();
        layers.push({
          fileName: entry.name,
          relativePath: extractLayerRelativePath(nextPath, entry.name),
          raw: await file.text(),
        });
      } else if (entry.name.toLowerCase().endsWith('.json')) {
        const poiRel = extractPoiRelativePath(nextPath);
        if (poiRel) {
          const file = await (entry as FileSystemFileHandle).getFile();
          poiFiles.push({
            fileName: entry.name,
            relativePath: poiRel,
            raw: await file.text(),
          });
        } else if (entry.name === 'operation.json' && !operationJsonRaw) {
          const file = await (entry as FileSystemFileHandle).getFile();
          operationJsonRaw = await file.text();
        } else if (entry.name === 'roster.json' && !rosterJsonRaw) {
          const file = await (entry as FileSystemFileHandle).getFile();
          rosterJsonRaw = await file.text();
        }
      }
    } else if (entry.kind === 'directory') {
      const nested = await collectWorkspaceFilesRecursive(
        entry as FileSystemDirectoryHandle,
        nextPath,
        depth + 1
      );
      layers.push(...nested.layers);
      poiFiles.push(...nested.poiFiles);
      if (!operationJsonRaw && nested.operationJsonRaw) {
        operationJsonRaw = nested.operationJsonRaw;
      }
      if (!rosterJsonRaw && nested.rosterJsonRaw) {
        rosterJsonRaw = nested.rosterJsonRaw;
      }
    }
  }
  return { layers, poiFiles, operationJsonRaw, rosterJsonRaw };
}

export async function readWorkspaceFromDirectory(
  rootHandle: FileSystemDirectoryHandle,
  fallbackOperationId: string,
  fallbackOperationName: string
): Promise<DiskWorkspaceReadResult> {
  let scanned: {
    layers: DiskGeoJsonLayerFile[];
    poiFiles: RemotePoiFilePayload[];
    operationJsonRaw: string | null;
    rosterJsonRaw: string | null;
  };
  try {
    const workspaceRoot = await rootHandle.getDirectoryHandle(
      `.${APP_BRAND.technicalId}`,
      { create: false }
    );
    scanned = await collectWorkspaceFilesRecursive(workspaceRoot);
  } catch {
    scanned = await collectWorkspaceFilesRecursive(rootHandle);
  }

  let manifest: OperationManifest | null = null;
  if (scanned.operationJsonRaw) {
    try {
      const parsed = JSON.parse(scanned.operationJsonRaw) as Partial<OperationManifest>;
      manifest = normalizeOperationManifest(
        parsed,
        fallbackOperationId,
        fallbackOperationName
      );
    } catch {
      manifest = null;
    }
  }

  let roster: OperationRosterDocument | null = null;
  if (scanned.rosterJsonRaw) {
    try {
      roster = JSON.parse(scanned.rosterJsonRaw) as OperationRosterDocument;
    } catch {
      roster = null;
    }
  }

  return {
    layers: scanned.layers,
    poiFiles: scanned.poiFiles,
    manifest,
    roster,
  };
}
