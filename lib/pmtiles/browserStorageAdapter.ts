import type {
  PmtilesPackManifest,
  PmtilesPackStoragePort,
  PmtilesRangeReader,
} from './types';

const OPFS_DIR_NAME = 'horizon_pmtiles_v1';
const MANIFEST_FILENAME = 'catalog.json';
const IDB_NAME = 'horizon_pmtiles_idb_v1';
const IDB_VERSION = 1;
const IDB_META_STORE = 'manifests';
const IDB_BLOB_STORE = 'archives';

class FileRangeReader implements PmtilesRangeReader {
  readonly sizeBytes: number;
  private readonly file: File;

  constructor(file: File) {
    this.file = file;
    this.sizeBytes = file.size;
  }

  async readBytes(offset: number, length: number): Promise<Uint8Array> {
    if (length <= 0 || offset >= this.file.size) {
      return new Uint8Array(0);
    }
    const end = Math.min(this.file.size, offset + length);
    const slice = this.file.slice(offset, end);
    const ab = await slice.arrayBuffer();
    return new Uint8Array(ab);
  }
}

class BlobRangeReader implements PmtilesRangeReader {
  readonly sizeBytes: number;
  private readonly blob: Blob;

  constructor(blob: Blob) {
    this.blob = blob;
    this.sizeBytes = blob.size;
  }

  async readBytes(offset: number, length: number): Promise<Uint8Array> {
    if (length <= 0 || offset >= this.blob.size) {
      return new Uint8Array(0);
    }
    const end = Math.min(this.blob.size, offset + length);
    const slice = this.blob.slice(offset, end);
    const ab = await slice.arrayBuffer();
    return new Uint8Array(ab);
  }
}

async function getOpfsDir(): Promise<FileSystemDirectoryHandle | null> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.getDirectory !== 'function'
  ) {
    return null;
  }
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(OPFS_DIR_NAME, { create: true });
  } catch {
    return null;
  }
}

function openPmtilesIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_META_STORE)) {
        db.createObjectStore(IDB_META_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(IDB_BLOB_STORE)) {
        db.createObjectStore(IDB_BLOB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open error'));
  });
}

async function requestPersistentStorage(): Promise<void> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.persist === 'function'
  ) {
    try {
      await navigator.storage.persist();
    } catch {
      // Best-effort browser quota protection
    }
  }
}

function packFileName(id: string): string {
  return `${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.pmtiles`;
}

async function readOpfsManifests(
  dir: FileSystemDirectoryHandle
): Promise<PmtilesPackManifest[]> {
  try {
    const handle = await dir.getFileHandle(MANIFEST_FILENAME);
    const file = await handle.getFile();
    const text = await file.text();
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? (parsed as PmtilesPackManifest[]) : [];
  } catch {
    return [];
  }
}

async function writeOpfsManifests(
  dir: FileSystemDirectoryHandle,
  list: PmtilesPackManifest[]
): Promise<void> {
  const handle = await dir.getFileHandle(MANIFEST_FILENAME, { create: true });
  const writable = await handle.createWritable();
  await writable.write(JSON.stringify(list));
  await writable.close();
}

export class BrowserPmtilesStorageAdapter implements PmtilesPackStoragePort {
  async listPacks(): Promise<PmtilesPackManifest[]> {
    const dir = await getOpfsDir();
    if (dir) {
      return readOpfsManifests(dir);
    }
    try {
      const db = await openPmtilesIdb();
      return await new Promise<PmtilesPackManifest[]>((resolve, reject) => {
        const tx = db.transaction(IDB_META_STORE, 'readonly');
        const req = tx.objectStore(IDB_META_STORE).getAll();
        req.onsuccess = () => resolve((req.result as PmtilesPackManifest[]) || []);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async savePack(manifest: PmtilesPackManifest, bytes: Uint8Array): Promise<void> {
    await requestPersistentStorage();
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const dir = await getOpfsDir();

    if (dir) {
      const fileHandle = await dir.getFileHandle(packFileName(manifest.id), {
        create: true,
      });
      const writable = await fileHandle.createWritable();
      await writable.write(new Blob([copy], { type: 'application/octet-stream' }));
      await writable.close();

      const existing = await readOpfsManifests(dir);
      const next = [
        manifest,
        ...existing.filter((item) => item.id !== manifest.id),
      ];
      await writeOpfsManifests(dir, next);
      return;
    }

    const db = await openPmtilesIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([IDB_META_STORE, IDB_BLOB_STORE], 'readwrite');
      tx.objectStore(IDB_META_STORE).put(manifest);
      tx.objectStore(IDB_BLOB_STORE).put(
        new Blob([copy], { type: 'application/octet-stream' }),
        manifest.id
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save PMTiles pack'));
    });
  }

  async updatePack(manifest: PmtilesPackManifest): Promise<void> {
    const dir = await getOpfsDir();
    if (dir) {
      const existing = await readOpfsManifests(dir);
      const next = existing.map((item) =>
        item.id === manifest.id ? manifest : item
      );
      await writeOpfsManifests(dir, next);
      return;
    }

    const db = await openPmtilesIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_META_STORE, 'readwrite');
      tx.objectStore(IDB_META_STORE).put(manifest);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async deletePack(id: string): Promise<void> {
    const dir = await getOpfsDir();
    if (dir) {
      try {
        await dir.removeEntry(packFileName(id));
      } catch {
        // File might already be missing
      }
      const existing = await readOpfsManifests(dir);
      await writeOpfsManifests(
        dir,
        existing.filter((item) => item.id !== id)
      );
      return;
    }

    const db = await openPmtilesIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([IDB_META_STORE, IDB_BLOB_STORE], 'readwrite');
      tx.objectStore(IDB_META_STORE).delete(id);
      tx.objectStore(IDB_BLOB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async openReader(id: string): Promise<PmtilesRangeReader | null> {
    const dir = await getOpfsDir();
    if (dir) {
      try {
        const handle = await dir.getFileHandle(packFileName(id));
        const file = await handle.getFile();
        return new FileRangeReader(file);
      } catch {
        return null;
      }
    }

    try {
      const db = await openPmtilesIdb();
      const blob = await new Promise<Blob | undefined>((resolve, reject) => {
        const tx = db.transaction(IDB_BLOB_STORE, 'readonly');
        const req = tx.objectStore(IDB_BLOB_STORE).get(id);
        req.onsuccess = () => resolve(req.result as Blob | undefined);
        req.onerror = () => reject(req.error);
      });
      return blob ? new BlobRangeReader(blob) : null;
    } catch {
      return null;
    }
  }

  async exportBytes(id: string): Promise<Uint8Array | null> {
    const reader = await this.openReader(id);
    if (!reader) return null;
    return reader.readBytes(0, reader.sizeBytes);
  }
}

export const browserPmtilesStorage = new BrowserPmtilesStorageAdapter();
