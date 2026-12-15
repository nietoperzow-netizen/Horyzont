export const PMTILES_COMPRESSION_NONE = 1;
export const PMTILES_COMPRESSION_GZIP = 2;

export const PMTILES_TILE_TYPE_UNKNOWN = 0;
export const PMTILES_TILE_TYPE_MVT = 1;
export const PMTILES_TILE_TYPE_PNG = 2;
export const PMTILES_TILE_TYPE_JPEG = 3;
export const PMTILES_TILE_TYPE_WEBP = 4;

export type PmtilesSourceMode = 'online' | 'hybrid' | 'offline';
export type PmtilesPackKind = 'basemap' | 'dem';
export type PmtilesTileFormat = 'png' | 'webp' | 'jpeg' | 'mvt' | 'unknown';

export interface PmtilesBounds {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

export interface PmtilesHeader {
  specVersion: number;
  rootDirectoryOffset: number;
  rootDirectoryLength: number;
  jsonMetadataOffset: number;
  jsonMetadataLength: number;
  leafDirectoriesOffset: number;
  leafDirectoriesLength: number;
  tileDataOffset: number;
  tileDataLength: number;
  numAddressedTiles: number;
  numTileEntries: number;
  numTileContents: number;
  clustered: boolean;
  internalCompression: number;
  tileCompression: number;
  tileType: number;
  minZoom: number;
  maxZoom: number;
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
  centerZoom: number;
  centerLon: number;
  centerLat: number;
}

export interface PmtilesDirectoryEntry {
  tileId: number;
  offset: number;
  length: number;
  runLength: number;
}

export interface PmtilesPackManifest {
  id: string;
  name: string;
  kind: PmtilesPackKind;
  tileFormat: PmtilesTileFormat;
  tileCompression: number;
  minZoom: number;
  maxZoom: number;
  bounds: PmtilesBounds;
  sizeBytes: number;
  tileCount: number;
  enabled: boolean;
  createdAt: string;
  sourceLabel?: string;
  vectorSourceLayers?: string[];
}

export interface PmtilesRangeReader {
  readonly sizeBytes: number;
  readBytes(offset: number, length: number): Promise<Uint8Array>;
}

export interface PmtilesPackStoragePort {
  listPacks(): Promise<PmtilesPackManifest[]>;
  savePack(manifest: PmtilesPackManifest, bytes: Uint8Array): Promise<void>;
  updatePack(manifest: PmtilesPackManifest): Promise<void>;
  deletePack(id: string): Promise<void>;
  openReader(id: string): Promise<PmtilesRangeReader | null>;
  exportBytes(id: string): Promise<Uint8Array | null>;
}

export interface PmtilesDownloadProgress {
  stage: 'basemap' | 'dem' | 'remote';
  done: number;
  total: number;
  label: string;
}
