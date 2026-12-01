import { APP_BRAND } from '@/lib/config/appBrand';

export interface DirectoryPickerWindow extends Window {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
  }) => Promise<FileSystemDirectoryHandle>;
}

export interface DiskWorkspaceFileEntry {
  /** Path relative to the .horizon workspace root, e.g. "operations/beskid-sadecki/layers/01-obserwacja.geojson" */
  relativePath: string;
  content: string;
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
  files: DiskWorkspaceFileEntry[]
): Promise<{ writtenCount: number; syncedAt: string }> {
  const workspaceRoot = await rootHandle.getDirectoryHandle(
    `.${APP_BRAND.technicalId}`,
    { create: true }
  );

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

async function collectGeoJsonFilesRecursive(
  dirHandle: FileSystemDirectoryHandle,
  depth = 0
): Promise<Array<{ fileName: string; raw: string }>> {
  if (depth > 4) return [];
  const collected: Array<{ fileName: string; raw: string }> = [];
  const entries = (
    dirHandle as unknown as {
      values: () => AsyncIterable<FileSystemDirectoryHandle | FileSystemFileHandle>;
    }
  ).values();

  for await (const entry of entries) {
    if (entry.kind === 'file') {
      if (entry.name.toLowerCase().endsWith('.geojson')) {
        const file = await (entry as FileSystemFileHandle).getFile();
        collected.push({
          fileName: entry.name,
          raw: await file.text(),
        });
      }
    } else if (entry.kind === 'directory') {
      const nested = await collectGeoJsonFilesRecursive(
        entry as FileSystemDirectoryHandle,
        depth + 1
      );
      collected.push(...nested);
    }
  }
  return collected;
}

export async function readGeoJsonLayersFromDirectory(
  rootHandle: FileSystemDirectoryHandle
): Promise<Array<{ fileName: string; raw: string }>> {
  try {
    const workspaceRoot = await rootHandle.getDirectoryHandle(
      `.${APP_BRAND.technicalId}`,
      { create: false }
    );
    return await collectGeoJsonFilesRecursive(workspaceRoot);
  } catch {
    return await collectGeoJsonFilesRecursive(rootHandle);
  }
}
