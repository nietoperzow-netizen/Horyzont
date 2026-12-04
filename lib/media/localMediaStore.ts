// Isolated client-side media binary cache (Memory ObjectURL + IndexedDB persistence)
// Keeps .geojson layer files lightweight with relative paths (e.g. media/zwiad/photo.jpg)
// while allowing instant in-browser preview of local photos and videos inside media frames.

const DB_NAME = 'horizon_local_media_v1';
const STORE_NAME = 'media_blobs';

const objectUrlByKey = new Map<string, string>();
const checkedKeys = new Set<string>();
const hydratingKeys = new Set<string>();
const listeners = new Set<() => void>();

let storeVersion = 0;

function normalizeMediaKey(rawPath: string): string {
  return rawPath.trim().replace(/^\/+/, '');
}

function extractBaseName(rawPath: string): string {
  const norm = normalizeMediaKey(rawPath);
  const idx = norm.lastIndexOf('/');
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

function notifySubscribers(): void {
  storeVersion += 1;
  listeners.forEach((cb) => cb());
}

export function subscribeLocalMedia(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLocalMediaSnapshotVersion(): number {
  return storeVersion;
}

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readBlobFromDb(key: string): Promise<Blob | null> {
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => {
        const rec = req.result as { key: string; blob?: Blob } | undefined;
        resolve(rec?.blob ?? null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeBlobToDb(key: string, blob: Blob): Promise<void> {
  const db = await openMediaDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({ key, blob, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function putLocalMediaFile(fileName: string, file: Blob): Promise<void> {
  if (typeof window === 'undefined') return;
  const exactKey = normalizeMediaKey(fileName);
  if (!exactKey) return;

  const prevUrl = objectUrlByKey.get(exactKey);
  if (prevUrl) {
    URL.revokeObjectURL(prevUrl);
  }
  const objectUrl = URL.createObjectURL(file);
  objectUrlByKey.set(exactKey, objectUrl);
  checkedKeys.add(exactKey);

  const baseKey = extractBaseName(exactKey);
  if (baseKey && baseKey !== exactKey && !objectUrlByKey.has(baseKey)) {
    objectUrlByKey.set(baseKey, objectUrl);
    checkedKeys.add(baseKey);
  }

  notifySubscribers();

  await writeBlobToDb(exactKey, file);
  if (baseKey && baseKey !== exactKey) {
    await writeBlobToDb(baseKey, file);
  }
}

export async function hydrateLocalMediaKey(fileName: string): Promise<void> {
  if (typeof window === 'undefined') return;
  const exactKey = normalizeMediaKey(fileName);
  if (!exactKey) return;
  const baseKey = extractBaseName(exactKey);

  if (
    objectUrlByKey.has(exactKey) ||
    (checkedKeys.has(exactKey) && (!baseKey || checkedKeys.has(baseKey))) ||
    hydratingKeys.has(exactKey)
  ) {
    return;
  }

  hydratingKeys.add(exactKey);
  try {
    let blob = await readBlobFromDb(exactKey);
    if (!blob && baseKey && baseKey !== exactKey) {
      blob = await readBlobFromDb(baseKey);
    }
    checkedKeys.add(exactKey);
    if (baseKey) checkedKeys.add(baseKey);

    if (blob && !objectUrlByKey.has(exactKey)) {
      const objectUrl = URL.createObjectURL(blob);
      objectUrlByKey.set(exactKey, objectUrl);
      if (baseKey && !objectUrlByKey.has(baseKey)) {
        objectUrlByKey.set(baseKey, objectUrl);
      }
      notifySubscribers();
    }
  } finally {
    hydratingKeys.delete(exactKey);
  }
}

export function getMediaPreviewUrlSync(fileName: string): string | null {
  const trimmed = fileName.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/assets/')
  ) {
    return trimmed;
  }
  const exactKey = normalizeMediaKey(trimmed);
  const direct = objectUrlByKey.get(exactKey);
  if (direct) return direct;
  const baseKey = extractBaseName(exactKey);
  if (baseKey && baseKey !== exactKey) {
    return objectUrlByKey.get(baseKey) ?? null;
  }
  return null;
}
