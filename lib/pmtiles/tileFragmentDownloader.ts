import { browserPmtilesStorage } from './browserStorageAdapter';
import {
  buildPmtilesArchive,
  extractPmtilesSubset,
  HttpRangeReader,
  MemoryRangeReader,
  PmtilesArchiveReader,
  tileTypeToFormat,
} from './pmtilesCodec';
import {
  PMTILES_COMPRESSION_NONE,
  PMTILES_TILE_TYPE_PNG,
  type PmtilesBounds,
  type PmtilesDownloadProgress,
  type PmtilesPackKind,
  type PmtilesPackManifest,
} from './types';

export const MAX_FRAGMENT_TILES = 3000;
export const MAX_DEM_ZOOM = 14;

export interface ZoomPreset {
  id: 'overview' | 'tactical' | 'detail';
  minZoom: number;
  maxZoom: number;
}

export const ZOOM_PRESETS: ZoomPreset[] = [
  { id: 'overview', minZoom: 8, maxZoom: 13 },
  { id: 'tactical', minZoom: 10, maxZoom: 15 },
  { id: 'detail', minZoom: 11, maxZoom: 16 },
];

export function normalizeBounds(bounds: PmtilesBounds): PmtilesBounds {
  const minLon = Math.max(-180, Math.min(180, Math.min(bounds.minLon, bounds.maxLon)));
  const maxLon = Math.max(-180, Math.min(180, Math.max(bounds.minLon, bounds.maxLon)));
  const minLat = Math.max(-85.0511, Math.min(85.0511, Math.min(bounds.minLat, bounds.maxLat)));
  const maxLat = Math.max(-85.0511, Math.min(85.0511, Math.max(bounds.minLat, bounds.maxLat)));
  return { minLon, minLat, maxLon, maxLat };
}

export function lonLatToTile(lon: number, lat: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const x = Math.max(0, Math.min(n - 1, Math.floor(((lon + 180) / 360) * n)));
  const latRad = (clampedLat * Math.PI) / 180;
  const y = Math.max(
    0,
    Math.min(
      n - 1,
      Math.floor(
        ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
      )
    )
  );
  return { x, y };
}

export function countTilesInBounds(
  rawBounds: PmtilesBounds,
  minZoom: number,
  maxZoom: number
): number {
  const bounds = normalizeBounds(rawBounds);
  let total = 0;
  for (let z = minZoom; z <= maxZoom; z++) {
    const nw = lonLatToTile(bounds.minLon, bounds.maxLat, z);
    const se = lonLatToTile(bounds.maxLon, bounds.minLat, z);
    const width = Math.max(0, se.x - nw.x + 1);
    const height = Math.max(0, se.y - nw.y + 1);
    total += width * height;
  }
  return total;
}

export function enumerateTilesInBounds(
  rawBounds: PmtilesBounds,
  minZoom: number,
  maxZoom: number,
  limit = MAX_FRAGMENT_TILES
): Array<{ z: number; x: number; y: number }> {
  const bounds = normalizeBounds(rawBounds);
  const coords: Array<{ z: number; x: number; y: number }> = [];

  for (let z = minZoom; z <= maxZoom; z++) {
    const nw = lonLatToTile(bounds.minLon, bounds.maxLat, z);
    const se = lonLatToTile(bounds.maxLon, bounds.minLat, z);
    for (let x = nw.x; x <= se.x; x++) {
      for (let y = nw.y; y <= se.y; y++) {
        coords.push({ z, x, y });
        if (coords.length >= limit) {
          return coords;
        }
      }
    }
  }
  return coords;
}

export function estimateFragmentStats(options: {
  bounds: PmtilesBounds;
  minZoom: number;
  maxZoom: number;
  includeBasemap: boolean;
  includeDem: boolean;
}): { basemapTiles: number; demTiles: number; totalTiles: number; estimatedMb: number } {
  const basemapTiles = options.includeBasemap
    ? countTilesInBounds(options.bounds, options.minZoom, options.maxZoom)
    : 0;
  const demMax = Math.min(MAX_DEM_ZOOM, options.maxZoom);
  const demMin = Math.min(options.minZoom, demMax);
  const demTiles = options.includeDem
    ? countTilesInBounds(options.bounds, demMin, demMax)
    : 0;
  const totalTiles = basemapTiles + demTiles;
  const estBytes = basemapTiles * 22_000 + demTiles * 42_000;
  return {
    basemapTiles,
    demTiles,
    totalTiles,
    estimatedMb: Math.max(0.1, Math.round((estBytes / (1024 * 1024)) * 10) / 10),
  };
}

async function fetchTileBatch(
  coords: Array<{ z: number; x: number; y: number }>,
  buildUrl: (z: number, x: number, y: number) => string,
  stage: 'basemap' | 'dem',
  label: string,
  signal: AbortSignal,
  onProgress?: (p: PmtilesDownloadProgress) => void
): Promise<Array<{ z: number; x: number; y: number; data: Uint8Array }>> {
  const results: Array<{ z: number; x: number; y: number; data: Uint8Array }> = [];
  const total = coords.length;
  let nextIdx = 0;
  let done = 0;
  const concurrency = 6;

  async function worker(): Promise<void> {
    while (nextIdx < coords.length) {
      if (signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const idx = nextIdx++;
      const coord = coords[idx];
      const url = buildUrl(coord.z, coord.x, coord.y);
      try {
        const resp = await fetch(url, { signal, mode: 'cors' });
        if (resp.ok) {
          const ab = await resp.arrayBuffer();
          results.push({ ...coord, data: new Uint8Array(ab) });
        }
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') {
          throw err;
        }
      } finally {
        done += 1;
        onProgress?.({ stage, done, total, label });
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, Math.max(1, coords.length)) }, () =>
      worker()
    )
  );
  return results;
}

export async function downloadFragmentAsPmtiles(options: {
  name: string;
  bounds: PmtilesBounds;
  minZoom: number;
  maxZoom: number;
  includeBasemap: boolean;
  includeDem: boolean;
  signal: AbortSignal;
  onProgress?: (p: PmtilesDownloadProgress) => void;
}): Promise<PmtilesPackManifest[]> {
  const bounds = normalizeBounds(options.bounds);
  const created: PmtilesPackManifest[] = [];
  const stamp = new Date().toISOString();
  const baseSlug =
    options.name.trim() ||
    `${bounds.minLat.toFixed(2)},${bounds.minLon.toFixed(2)}`;

  if (options.includeBasemap) {
    const coords = enumerateTilesInBounds(
      bounds,
      options.minZoom,
      options.maxZoom,
      MAX_FRAGMENT_TILES
    );
    const tiles = await fetchTileBatch(
      coords,
      (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
      'basemap',
      baseSlug,
      options.signal,
      options.onProgress
    );
    if (tiles.length === 0) {
      throw new Error('No basemap tiles could be downloaded');
    }
    const { bytes, header } = await buildPmtilesArchive({
      tiles,
      tileType: PMTILES_TILE_TYPE_PNG,
      tileCompression: PMTILES_COMPRESSION_NONE,
      bounds,
      minZoom: options.minZoom,
      maxZoom: options.maxZoom,
      metadata: {
        name: `${baseSlug} (OSM)`,
        type: 'baselayer',
        format: 'png',
      },
    });
    const manifest: PmtilesPackManifest = {
      id: `pm-base-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${baseSlug} · OSM`,
      kind: 'basemap',
      tileFormat: 'png',
      tileCompression: header.tileCompression,
      minZoom: header.minZoom,
      maxZoom: header.maxZoom,
      bounds,
      sizeBytes: bytes.byteLength,
      tileCount: header.numAddressedTiles,
      enabled: true,
      createdAt: stamp,
      sourceLabel: 'OSM fragment',
    };
    await browserPmtilesStorage.savePack(manifest, bytes);
    created.push(manifest);
  }

  if (options.includeDem) {
    const demMax = Math.min(MAX_DEM_ZOOM, options.maxZoom);
    const demMin = Math.min(options.minZoom, demMax);
    const coords = enumerateTilesInBounds(bounds, demMin, demMax, MAX_FRAGMENT_TILES);
    const tiles = await fetchTileBatch(
      coords,
      (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`,
      'dem',
      baseSlug,
      options.signal,
      options.onProgress
    );
    if (tiles.length === 0) {
      throw new Error('No DEM tiles could be downloaded');
    }
    const { bytes, header } = await buildPmtilesArchive({
      tiles,
      tileType: PMTILES_TILE_TYPE_PNG,
      tileCompression: PMTILES_COMPRESSION_NONE,
      bounds,
      minZoom: demMin,
      maxZoom: demMax,
      metadata: {
        name: `${baseSlug} (Terrarium DEM)`,
        type: 'dem',
        encoding: 'terrarium',
        format: 'png',
      },
    });
    const manifest: PmtilesPackManifest = {
      id: `pm-dem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${baseSlug} · DEM`,
      kind: 'dem',
      tileFormat: 'png',
      tileCompression: header.tileCompression,
      minZoom: header.minZoom,
      maxZoom: header.maxZoom,
      bounds,
      sizeBytes: bytes.byteLength,
      tileCount: header.numAddressedTiles,
      enabled: true,
      createdAt: stamp,
      sourceLabel: 'Terrarium DEM',
    };
    await browserPmtilesStorage.savePack(manifest, bytes);
    created.push(manifest);
  }

  return created;
}

function inferKindFromMetadata(
  meta: Record<string, unknown>,
  fileName: string
): PmtilesPackKind {
  const typeVal = String(meta.type ?? '').toLowerCase();
  const encVal = String(meta.encoding ?? '').toLowerCase();
  const nameVal = `${String(meta.name ?? '')} ${fileName}`.toLowerCase();
  if (
    typeVal === 'dem' ||
    encVal === 'terrarium' ||
    nameVal.includes('terrarium') ||
    nameVal.includes('dem')
  ) {
    return 'dem';
  }
  return 'basemap';
}

function extractVectorLayerIds(meta: Record<string, unknown>): string[] | undefined {
  const vl = meta.vector_layers;
  if (!Array.isArray(vl)) return undefined;
  const ids = vl
    .map((item) =>
      item && typeof item === 'object' ? String((item as Record<string, unknown>).id ?? '') : ''
    )
    .filter(Boolean);
  return ids.length > 0 ? ids : undefined;
}

export async function importLocalPmtilesFile(
  file: File
): Promise<PmtilesPackManifest> {
  const ab = await file.arrayBuffer();
  const bytes = new Uint8Array(ab);
  const reader = new PmtilesArchiveReader(new MemoryRangeReader(bytes));
  const header = await reader.getHeader();
  const meta = await reader.getMetadataJson();

  const kind = inferKindFromMetadata(meta, file.name);
  const displayName =
    typeof meta.name === 'string' && meta.name.trim()
      ? meta.name.trim()
      : file.name.replace(/\.pmtiles$/i, '');

  const manifest: PmtilesPackManifest = {
    id: `pm-import-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: displayName,
    kind,
    tileFormat: tileTypeToFormat(header.tileType),
    tileCompression: header.tileCompression,
    minZoom: header.minZoom,
    maxZoom: header.maxZoom,
    bounds: {
      minLon: header.minLon,
      minLat: header.minLat,
      maxLon: header.maxLon,
      maxLat: header.maxLat,
    },
    sizeBytes: bytes.byteLength,
    tileCount: header.numAddressedTiles,
    enabled: true,
    createdAt: new Date().toISOString(),
    sourceLabel: file.name,
    vectorSourceLayers: extractVectorLayerIds(meta),
  };

  await browserPmtilesStorage.savePack(manifest, bytes);
  return manifest;
}

export async function downloadRemotePmtilesPack(options: {
  url: string;
  name?: string;
  bounds?: PmtilesBounds | null;
  minZoom?: number;
  maxZoom?: number;
  extractBoundsOnly: boolean;
  signal: AbortSignal;
  onProgress?: (p: PmtilesDownloadProgress) => void;
}): Promise<PmtilesPackManifest> {
  const cleanUrl = options.url.trim();
  const label = options.name?.trim() || cleanUrl.split('/').pop() || 'remote.pmtiles';
  let bytes: Uint8Array;

  if (options.extractBoundsOnly && options.bounds) {
    const reader = new PmtilesArchiveReader(new HttpRangeReader(cleanUrl));
    const subset = await extractPmtilesSubset(reader, {
      bounds: normalizeBounds(options.bounds),
      minZoom: options.minZoom ?? 0,
      maxZoom: options.maxZoom ?? 15,
      signal: options.signal,
      onProgress: (done, total) =>
        options.onProgress?.({ stage: 'remote', done, total, label }),
    });
    bytes = subset.bytes;
  } else {
    options.onProgress?.({ stage: 'remote', done: 0, total: 1, label });
    const resp = await fetch(cleanUrl, { signal: options.signal, mode: 'cors' });
    if (!resp.ok) {
      throw new Error(`HTTP ${resp.status}`);
    }
    const ab = await resp.arrayBuffer();
    bytes = new Uint8Array(ab);
    options.onProgress?.({ stage: 'remote', done: 1, total: 1, label });
  }

  const archiveReader = new PmtilesArchiveReader(new MemoryRangeReader(bytes));
  const header = await archiveReader.getHeader();
  const meta = await archiveReader.getMetadataJson();
  const kind = inferKindFromMetadata(meta, label);

  const manifest: PmtilesPackManifest = {
    id: `pm-remote-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name:
      options.name?.trim() ||
      (typeof meta.name === 'string' && meta.name.trim()) ||
      label.replace(/\.pmtiles$/i, ''),
    kind,
    tileFormat: tileTypeToFormat(header.tileType),
    tileCompression: header.tileCompression,
    minZoom: header.minZoom,
    maxZoom: header.maxZoom,
    bounds: {
      minLon: header.minLon,
      minLat: header.minLat,
      maxLon: header.maxLon,
      maxLat: header.maxLat,
    },
    sizeBytes: bytes.byteLength,
    tileCount: header.numAddressedTiles,
    enabled: true,
    createdAt: new Date().toISOString(),
    sourceLabel: cleanUrl,
    vectorSourceLayers: extractVectorLayerIds(meta),
  };

  await browserPmtilesStorage.savePack(manifest, bytes);
  return manifest;
}
