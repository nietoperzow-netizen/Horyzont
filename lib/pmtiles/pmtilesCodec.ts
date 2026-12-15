import { tileIdToZxy, zxyToTileId } from './hilbert';
import {
  PMTILES_COMPRESSION_GZIP,
  PMTILES_COMPRESSION_NONE,
  PMTILES_TILE_TYPE_JPEG,
  PMTILES_TILE_TYPE_MVT,
  PMTILES_TILE_TYPE_PNG,
  PMTILES_TILE_TYPE_WEBP,
  type PmtilesBounds,
  type PmtilesDirectoryEntry,
  type PmtilesHeader,
  type PmtilesRangeReader,
  type PmtilesTileFormat,
} from './types';

export const PMTILES_HEADER_SIZE = 127;
const PMTILES_MAGIC = 'PMTiles';

function readUint64Le(view: DataView, offset: number): number {
  const lo = view.getUint32(offset, true);
  const hi = view.getUint32(offset + 4, true);
  return hi * 0x100000000 + lo;
}

function writeUint64Le(view: DataView, offset: number, value: number): void {
  const safe = Math.max(0, Math.floor(value));
  const lo = safe >>> 0;
  const hi = Math.floor(safe / 0x100000000) >>> 0;
  view.setUint32(offset, lo, true);
  view.setUint32(offset + 4, hi, true);
}

const VARINT_ZERO = BigInt(0);
const VARINT_SEVEN = BigInt(7);
const VARINT_MASK = BigInt(0x7f);
const VARINT_CONT = BigInt(0x80);

function readVarint(buf: Uint8Array, pos: { index: number }): number {
  let result = VARINT_ZERO;
  let shift = VARINT_ZERO;
  while (pos.index < buf.length) {
    const byte = buf[pos.index++];
    result |= BigInt(byte & 0x7f) << shift;
    if ((byte & 0x80) === 0) {
      return Number(result);
    }
    shift += VARINT_SEVEN;
  }
  throw new Error('Unexpected end of varint buffer in PMTiles directory');
}

function writeVarint(out: number[], value: number): void {
  let v = BigInt(Math.max(0, Math.floor(value)));
  while (v >= VARINT_CONT) {
    out.push(Number(v & VARINT_MASK) | 0x80);
    v >>= VARINT_SEVEN;
  }
  out.push(Number(v));
}

export function tileTypeToFormat(tileType: number): PmtilesTileFormat {
  switch (tileType) {
    case PMTILES_TILE_TYPE_PNG:
      return 'png';
    case PMTILES_TILE_TYPE_WEBP:
      return 'webp';
    case PMTILES_TILE_TYPE_JPEG:
      return 'jpeg';
    case PMTILES_TILE_TYPE_MVT:
      return 'mvt';
    default:
      return 'unknown';
  }
}

export async function decompressBytes(
  bytes: Uint8Array,
  compression: number
): Promise<Uint8Array> {
  if (compression === PMTILES_COMPRESSION_NONE || compression === 0) {
    return bytes;
  }
  if (compression === PMTILES_COMPRESSION_GZIP) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Gzip decompression is not supported in this runtime');
    }
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream('gzip'));
    const ab = await new Response(stream).arrayBuffer();
    return new Uint8Array(ab);
  }
  throw new Error(`Unsupported PMTiles compression algorithm: ${compression}`);
}

export async function compressBytesGzip(
  bytes: Uint8Array
): Promise<{ data: Uint8Array; compression: number }> {
  if (typeof CompressionStream === 'undefined') {
    return { data: bytes, compression: PMTILES_COMPRESSION_NONE };
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy]).stream().pipeThrough(new CompressionStream('gzip'));
  const ab = await new Response(stream).arrayBuffer();
  return { data: new Uint8Array(ab), compression: PMTILES_COMPRESSION_GZIP };
}

export function parsePmtilesHeader(bytes: Uint8Array): PmtilesHeader {
  if (bytes.byteLength < PMTILES_HEADER_SIZE) {
    throw new Error('Invalid PMTiles header: buffer smaller than 127 bytes');
  }
  const magic = String.fromCharCode(...bytes.slice(0, 7));
  if (magic !== PMTILES_MAGIC) {
    throw new Error(`Invalid PMTiles signature: "${magic}"`);
  }
  const specVersion = bytes[7];
  if (specVersion !== 3) {
    throw new Error(`Unsupported PMTiles version: ${specVersion} (expected v3)`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return {
    specVersion,
    rootDirectoryOffset: readUint64Le(view, 8),
    rootDirectoryLength: readUint64Le(view, 16),
    jsonMetadataOffset: readUint64Le(view, 24),
    jsonMetadataLength: readUint64Le(view, 32),
    leafDirectoriesOffset: readUint64Le(view, 40),
    leafDirectoriesLength: readUint64Le(view, 48),
    tileDataOffset: readUint64Le(view, 56),
    tileDataLength: readUint64Le(view, 64),
    numAddressedTiles: readUint64Le(view, 72),
    numTileEntries: readUint64Le(view, 80),
    numTileContents: readUint64Le(view, 88),
    clustered: bytes[96] === 1,
    internalCompression: bytes[97],
    tileCompression: bytes[98],
    tileType: bytes[99],
    minZoom: bytes[100],
    maxZoom: bytes[101],
    minLon: view.getInt32(102, true) / 1e7,
    minLat: view.getInt32(106, true) / 1e7,
    maxLon: view.getInt32(110, true) / 1e7,
    maxLat: view.getInt32(114, true) / 1e7,
    centerZoom: bytes[118],
    centerLon: view.getInt32(119, true) / 1e7,
    centerLat: view.getInt32(123, true) / 1e7,
  };
}

export function serializePmtilesHeader(h: PmtilesHeader): Uint8Array {
  const out = new Uint8Array(PMTILES_HEADER_SIZE);
  for (let i = 0; i < PMTILES_MAGIC.length; i++) {
    out[i] = PMTILES_MAGIC.charCodeAt(i);
  }
  out[7] = 3;
  const view = new DataView(out.buffer);
  writeUint64Le(view, 8, h.rootDirectoryOffset);
  writeUint64Le(view, 16, h.rootDirectoryLength);
  writeUint64Le(view, 24, h.jsonMetadataOffset);
  writeUint64Le(view, 32, h.jsonMetadataLength);
  writeUint64Le(view, 40, h.leafDirectoriesOffset);
  writeUint64Le(view, 48, h.leafDirectoriesLength);
  writeUint64Le(view, 56, h.tileDataOffset);
  writeUint64Le(view, 64, h.tileDataLength);
  writeUint64Le(view, 72, h.numAddressedTiles);
  writeUint64Le(view, 80, h.numTileEntries);
  writeUint64Le(view, 88, h.numTileContents);
  out[96] = h.clustered ? 1 : 0;
  out[97] = h.internalCompression;
  out[98] = h.tileCompression;
  out[99] = h.tileType;
  out[100] = Math.max(0, Math.min(255, h.minZoom));
  out[101] = Math.max(0, Math.min(255, h.maxZoom));
  view.setInt32(102, Math.round(h.minLon * 1e7), true);
  view.setInt32(106, Math.round(h.minLat * 1e7), true);
  view.setInt32(110, Math.round(h.maxLon * 1e7), true);
  view.setInt32(114, Math.round(h.maxLat * 1e7), true);
  out[118] = Math.max(0, Math.min(255, h.centerZoom));
  view.setInt32(119, Math.round(h.centerLon * 1e7), true);
  view.setInt32(123, Math.round(h.centerLat * 1e7), true);
  return out;
}

export function readDirectory(buf: Uint8Array): PmtilesDirectoryEntry[] {
  const pos = { index: 0 };
  const numEntries = readVarint(buf, pos);
  const entries: PmtilesDirectoryEntry[] = new Array(numEntries);

  let lastId = 0;
  for (let i = 0; i < numEntries; i++) {
    const val = readVarint(buf, pos);
    entries[i] = { tileId: lastId + val, offset: 0, length: 0, runLength: 1 };
    lastId = entries[i].tileId;
  }

  for (let i = 0; i < numEntries; i++) {
    entries[i].runLength = readVarint(buf, pos);
  }

  for (let i = 0; i < numEntries; i++) {
    entries[i].length = readVarint(buf, pos);
  }

  for (let i = 0; i < numEntries; i++) {
    const tmp = readVarint(buf, pos);
    if (tmp === 0 && i > 0) {
      entries[i].offset = entries[i - 1].offset + entries[i - 1].length;
    } else {
      entries[i].offset = tmp - 1;
    }
  }

  return entries;
}

export function serializeDirectory(entries: PmtilesDirectoryEntry[]): Uint8Array {
  const out: number[] = [];
  writeVarint(out, entries.length);

  let lastId = 0;
  for (const e of entries) {
    writeVarint(out, e.tileId - lastId);
    lastId = e.tileId;
  }

  for (const e of entries) {
    writeVarint(out, e.runLength);
  }

  for (const e of entries) {
    writeVarint(out, e.length);
  }

  for (let i = 0; i < entries.length; i++) {
    if (i > 0 && entries[i].offset === entries[i - 1].offset + entries[i - 1].length) {
      writeVarint(out, 0);
    } else {
      writeVarint(out, entries[i].offset + 1);
    }
  }

  return new Uint8Array(out);
}

export function findTileEntry(
  entries: PmtilesDirectoryEntry[],
  tileId: number
): PmtilesDirectoryEntry | null {
  let m = 0;
  let n = entries.length - 1;
  while (m <= n) {
    const k = (n + m) >> 1;
    const cmp = tileId - entries[k].tileId;
    if (cmp > 0) {
      m = k + 1;
    } else if (cmp < 0) {
      n = k - 1;
    } else {
      return entries[k];
    }
  }
  if (n >= 0) {
    if (entries[n].runLength === 0) {
      return entries[n];
    }
    if (tileId - entries[n].tileId < entries[n].runLength) {
      return entries[n];
    }
  }
  return null;
}

export class MemoryRangeReader implements PmtilesRangeReader {
  readonly sizeBytes: number;
  private readonly bytes: Uint8Array;

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    this.sizeBytes = bytes.byteLength;
  }

  async readBytes(offset: number, length: number): Promise<Uint8Array> {
    const end = Math.min(this.bytes.byteLength, offset + length);
    return this.bytes.subarray(offset, end);
  }
}

export class HttpRangeReader implements PmtilesRangeReader {
  readonly sizeBytes: number;
  private readonly url: string;

  constructor(url: string, sizeBytes = 0) {
    this.url = url;
    this.sizeBytes = sizeBytes;
  }

  async readBytes(offset: number, length: number): Promise<Uint8Array> {
    if (length <= 0) return new Uint8Array(0);
    const end = offset + length - 1;
    const resp = await fetch(this.url, {
      headers: { Range: `bytes=${offset}-${end}` },
    });
    if (!resp.ok && resp.status !== 206) {
      throw new Error(`HTTP Range read failed (${resp.status}) for ${this.url}`);
    }
    const ab = await resp.arrayBuffer();
    const arr = new Uint8Array(ab);
    if (resp.status === 200 && arr.byteLength > length) {
      return arr.subarray(offset, offset + length);
    }
    return arr;
  }
}

export class PmtilesArchiveReader {
  private readonly reader: PmtilesRangeReader;
  private headerPromise: Promise<PmtilesHeader> | null = null;
  private rootDirPromise: Promise<PmtilesDirectoryEntry[]> | null = null;
  private metadataPromise: Promise<Record<string, unknown>> | null = null;
  private leafCache = new Map<string, Promise<PmtilesDirectoryEntry[]>>();

  constructor(reader: PmtilesRangeReader) {
    this.reader = reader;
  }

  async getHeader(): Promise<PmtilesHeader> {
    if (!this.headerPromise) {
      this.headerPromise = (async () => {
        const headBytes = await this.reader.readBytes(0, PMTILES_HEADER_SIZE);
        return parsePmtilesHeader(headBytes);
      })();
    }
    return this.headerPromise;
  }

  async getRootDirectory(): Promise<PmtilesDirectoryEntry[]> {
    if (!this.rootDirPromise) {
      this.rootDirPromise = (async () => {
        const h = await this.getHeader();
        if (h.rootDirectoryLength === 0) return [];
        const raw = await this.reader.readBytes(
          h.rootDirectoryOffset,
          h.rootDirectoryLength
        );
        const decompressed = await decompressBytes(raw, h.internalCompression);
        return readDirectory(decompressed);
      })();
    }
    return this.rootDirPromise;
  }

  async getMetadataJson(): Promise<Record<string, unknown>> {
    if (!this.metadataPromise) {
      this.metadataPromise = (async () => {
        const h = await this.getHeader();
        if (h.jsonMetadataLength === 0) return {};
        const raw = await this.reader.readBytes(
          h.jsonMetadataOffset,
          h.jsonMetadataLength
        );
        const decompressed = await decompressBytes(raw, h.internalCompression);
        const text = new TextDecoder().decode(decompressed);
        try {
          const parsed = JSON.parse(text);
          return parsed && typeof parsed === 'object' ? parsed : {};
        } catch {
          return {};
        }
      })();
    }
    return this.metadataPromise;
  }

  private async getLeafDirectory(
    offset: number,
    length: number,
    internalCompression: number
  ): Promise<PmtilesDirectoryEntry[]> {
    const key = `${offset}:${length}`;
    let cached = this.leafCache.get(key);
    if (!cached) {
      cached = (async () => {
        const raw = await this.reader.readBytes(offset, length);
        const decompressed = await decompressBytes(raw, internalCompression);
        return readDirectory(decompressed);
      })();
      this.leafCache.set(key, cached);
    }
    return cached;
  }

  async getTile(
    z: number,
    x: number,
    y: number
  ): Promise<{
    data: Uint8Array;
    tileType: number;
    tileCompression: number;
  } | null> {
    const header = await this.getHeader();
    if (z < header.minZoom || z > header.maxZoom) {
      return null;
    }
    const tileId = zxyToTileId(z, x, y);
    let entries = await this.getRootDirectory();

    for (let depth = 0; depth < 4; depth++) {
      const entry = findTileEntry(entries, tileId);
      if (!entry) return null;
      if (entry.runLength > 0) {
        const rawTile = await this.reader.readBytes(
          header.tileDataOffset + entry.offset,
          entry.length
        );
        return {
          data: rawTile,
          tileType: header.tileType,
          tileCompression: header.tileCompression,
        };
      }
      entries = await this.getLeafDirectory(
        header.leafDirectoriesOffset + entry.offset,
        entry.length,
        header.internalCompression
      );
    }

    return null;
  }

  async *iterateEntries(): AsyncGenerator<PmtilesDirectoryEntry> {
    const header = await this.getHeader();
    const stack: PmtilesDirectoryEntry[][] = [await this.getRootDirectory()];
    while (stack.length > 0) {
      const current = stack.pop()!;
      for (const entry of current) {
        if (entry.runLength === 0) {
          const leaf = await this.getLeafDirectory(
            header.leafDirectoriesOffset + entry.offset,
            entry.length,
            header.internalCompression
          );
          stack.push(leaf);
        } else {
          yield entry;
        }
      }
    }
  }
}

export interface BuildPmtilesInput {
  tiles: Array<{ z: number; x: number; y: number; data: Uint8Array }>;
  tileType: number;
  tileCompression: number;
  bounds: PmtilesBounds;
  minZoom: number;
  maxZoom: number;
  metadata?: Record<string, unknown>;
}

function fnv1aHex(bytes: Uint8Array): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.byteLength; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16)}:${bytes.byteLength}`;
}

function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false;
  for (let i = 0; i < a.byteLength; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export async function buildPmtilesArchive(
  input: BuildPmtilesInput
): Promise<{ bytes: Uint8Array; header: PmtilesHeader }> {
  const sorted = input.tiles
    .map((t) => ({
      tileId: zxyToTileId(t.z, t.x, t.y),
      data: t.data,
    }))
    .sort((a, b) => a.tileId - b.tileId);

  const uniqueChunks: Uint8Array[] = [];
  const hashBuckets = new Map<
    string,
    Array<{ offset: number; length: number; data: Uint8Array }>
  >();
  let totalTileDataLength = 0;

  const rawEntries: PmtilesDirectoryEntry[] = [];

  for (const item of sorted) {
    const hash = fnv1aHex(item.data);
    const bucket = hashBuckets.get(hash);
    let matched: { offset: number; length: number } | null = null;
    if (bucket) {
      for (const cand of bucket) {
        if (bytesEqual(cand.data, item.data)) {
          matched = { offset: cand.offset, length: cand.length };
          break;
        }
      }
    }

    if (!matched) {
      matched = { offset: totalTileDataLength, length: item.data.byteLength };
      uniqueChunks.push(item.data);
      totalTileDataLength += item.data.byteLength;
      if (bucket) {
        bucket.push({ ...matched, data: item.data });
      } else {
        hashBuckets.set(hash, [{ ...matched, data: item.data }]);
      }
    }

    const prev = rawEntries[rawEntries.length - 1];
    if (
      prev &&
      prev.tileId + prev.runLength === item.tileId &&
      prev.offset === matched.offset &&
      prev.length === matched.length
    ) {
      prev.runLength += 1;
    } else {
      rawEntries.push({
        tileId: item.tileId,
        offset: matched.offset,
        length: matched.length,
        runLength: 1,
      });
    }
  }

  const rawDirBytes = serializeDirectory(rawEntries);
  const compressedDir = await compressBytesGzip(rawDirBytes);
  const internalCompression = compressedDir.compression;

  const metaJsonBytes = new TextEncoder().encode(
    JSON.stringify(input.metadata ?? {})
  );
  const compressedMeta =
    internalCompression === PMTILES_COMPRESSION_GZIP
      ? (await compressBytesGzip(metaJsonBytes)).data
      : metaJsonBytes;

  const rootDirectoryOffset = PMTILES_HEADER_SIZE;
  const rootDirectoryLength = compressedDir.data.byteLength;
  const jsonMetadataOffset = rootDirectoryOffset + rootDirectoryLength;
  const jsonMetadataLength = compressedMeta.byteLength;
  const leafDirectoriesOffset = jsonMetadataOffset + jsonMetadataLength;
  const leafDirectoriesLength = 0;
  const tileDataOffset = leafDirectoriesOffset;

  const centerLon = (input.bounds.minLon + input.bounds.maxLon) / 2;
  const centerLat = (input.bounds.minLat + input.bounds.maxLat) / 2;
  const centerZoom = Math.round((input.minZoom + input.maxZoom) / 2);

  const header: PmtilesHeader = {
    specVersion: 3,
    rootDirectoryOffset,
    rootDirectoryLength,
    jsonMetadataOffset,
    jsonMetadataLength,
    leafDirectoriesOffset,
    leafDirectoriesLength,
    tileDataOffset,
    tileDataLength: totalTileDataLength,
    numAddressedTiles: sorted.length,
    numTileEntries: rawEntries.length,
    numTileContents: uniqueChunks.length,
    clustered: true,
    internalCompression,
    tileCompression: input.tileCompression,
    tileType: input.tileType,
    minZoom: input.minZoom,
    maxZoom: input.maxZoom,
    minLon: input.bounds.minLon,
    minLat: input.bounds.minLat,
    maxLon: input.bounds.maxLon,
    maxLat: input.bounds.maxLat,
    centerZoom,
    centerLon,
    centerLat,
  };

  const totalSize = tileDataOffset + totalTileDataLength;
  const out = new Uint8Array(totalSize);
  out.set(serializePmtilesHeader(header), 0);
  out.set(compressedDir.data, rootDirectoryOffset);
  out.set(compressedMeta, jsonMetadataOffset);

  let writePos = tileDataOffset;
  for (const chunk of uniqueChunks) {
    out.set(chunk, writePos);
    writePos += chunk.byteLength;
  }

  return { bytes: out, header };
}

function tileIntersectsBounds(
  z: number,
  x: number,
  y: number,
  bounds: PmtilesBounds
): boolean {
  const n = Math.pow(2, z);
  const minLon = (x / n) * 360 - 180;
  const maxLon = ((x + 1) / n) * 360 - 180;
  const latMaxRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const latMinRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n)));
  const maxLat = (latMaxRad * 180) / Math.PI;
  const minLat = (latMinRad * 180) / Math.PI;

  return !(
    maxLon < bounds.minLon ||
    minLon > bounds.maxLon ||
    maxLat < bounds.minLat ||
    minLat > bounds.maxLat
  );
}

export async function extractPmtilesSubset(
  reader: PmtilesArchiveReader,
  options: {
    bounds: PmtilesBounds;
    minZoom: number;
    maxZoom: number;
    maxTiles?: number;
    onProgress?: (done: number, total: number) => void;
    signal?: AbortSignal;
  }
): Promise<{ bytes: Uint8Array; header: PmtilesHeader }> {
  const srcHeader = await reader.getHeader();
  const srcMetadata = await reader.getMetadataJson();
  const minZ = Math.max(srcHeader.minZoom, options.minZoom);
  const maxZ = Math.min(srcHeader.maxZoom, options.maxZoom);
  const cap = options.maxTiles ?? 3500;

  const matchingCoords: Array<{ z: number; x: number; y: number }> = [];
  for await (const entry of reader.iterateEntries()) {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    for (let r = 0; r < entry.runLength; r++) {
      const [z, x, y] = tileIdToZxy(entry.tileId + r);
      if (z < minZ || z > maxZ) continue;
      if (!tileIntersectsBounds(z, x, y, options.bounds)) continue;
      matchingCoords.push({ z, x, y });
      if (matchingCoords.length >= cap) break;
    }
    if (matchingCoords.length >= cap) break;
  }

  const tiles: Array<{ z: number; x: number; y: number; data: Uint8Array }> = [];
  for (let i = 0; i < matchingCoords.length; i++) {
    if (options.signal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const { z, x, y } = matchingCoords[i];
    const t = await reader.getTile(z, x, y);
    if (t) {
      tiles.push({ z, x, y, data: t.data });
    }
    options.onProgress?.(i + 1, matchingCoords.length);
  }

  return buildPmtilesArchive({
    tiles,
    tileType: srcHeader.tileType,
    tileCompression: srcHeader.tileCompression,
    bounds: options.bounds,
    minZoom: minZ,
    maxZoom: maxZ,
    metadata: srcMetadata,
  });
}
