import { APP_BRAND } from '@/lib/config/appBrand';
import type { ElevationSourceMode } from '@/lib/types/domain';

export interface ElevationSample {
  elevationM: number;
  source: ElevationSourceMode;
}

export interface LocalElevationTileSource {
  readonly id: string;
  getTileBlob(z: number, x: number, y: number): Promise<Blob | null>;
  isNetworkFallbackAllowed(): boolean;
}

export interface ElevationProvider {
  readonly id: string;
  prefetchArea(lat: number, lon: number, radiusM: number): Promise<ElevationSourceMode>;
  getElevationSync(lat: number, lon: number): ElevationSample;
  getElevation(lat: number, lon: number): Promise<ElevationSample>;
}

const TERRARIUM_CACHE_NAME = `${APP_BRAND.technicalId}-dem-v1`;
const DEFAULT_DEM_ZOOM = 12;
const TILE_SIZE = 256;

function lonToTileX(lon: number, zoom: number): number {
  return ((lon + 180) / 360) * Math.pow(2, zoom);
}

function latToTileY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    Math.pow(2, zoom)
  );
}

/**
 * Deterministic synthetic terrain fallback when completely offline with no cached DEM tiles.
 * Produces realistic rolling ridges and valleys around any coordinate so LoS math remains testable.
 */
export function computeSyntheticElevationM(lat: number, lon: number): number {
  const base = 420;
  const x = lon * 111.32;
  const y = lat * 110.57;
  const ridge1 = Math.sin(x * 0.48 + y * 0.31) * 145;
  const ridge2 = Math.cos(x * 0.92 - y * 0.74) * 85;
  const detail = Math.sin(x * 2.1 + y * 1.9) * 28;
  return Math.round((base + ridge1 + ridge2 + detail) * 10) / 10;
}

interface CachedTileGrid {
  elevations: Float32Array;
  source: 'terrarium_live' | 'terrarium_cache';
}

export class TerrariumElevationProvider implements ElevationProvider {
  readonly id = 'terrarium-dem-v1';
  private readonly zoom: number;
  private readonly tileCache = new Map<string, CachedTileGrid>();
  private readonly inflight = new Map<string, Promise<CachedTileGrid | null>>();
  private lastSourceMode: ElevationSourceMode = 'terrarium_live';
  private localTileSource: LocalElevationTileSource | null = null;

  constructor(zoom: number = DEFAULT_DEM_ZOOM) {
    this.zoom = zoom;
  }

  registerLocalTileSource(source: LocalElevationTileSource | null): void {
    this.localTileSource = source;
    this.tileCache.clear();
  }

  clearRuntimeTileCache(): void {
    this.tileCache.clear();
  }

  private tileKey(z: number, x: number, y: number): string {
    return `${z}/${x}/${y}`;
  }

  private tileUrl(z: number, x: number, y: number): string {
    return `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
  }

  private async decodePngBlob(blob: Blob): Promise<Float32Array | null> {
    if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') {
      return null;
    }
    try {
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = TILE_SIZE;
      canvas.height = TILE_SIZE;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        bitmap.close();
        return null;
      }
      ctx.drawImage(bitmap, 0, 0, TILE_SIZE, TILE_SIZE);
      bitmap.close();
      const imageData = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
      const elevations = new Float32Array(TILE_SIZE * TILE_SIZE);
      for (let i = 0; i < elevations.length; i++) {
        const idx = i * 4;
        const r = imageData[idx];
        const g = imageData[idx + 1];
        const b = imageData[idx + 2];
        // Terrarium formula: (R * 256 + G + B / 256) - 32768
        elevations[i] = r * 256 + g + b / 256 - 32768;
      }
      return elevations;
    } catch {
      return null;
    }
  }

  private async loadTile(z: number, x: number, y: number): Promise<CachedTileGrid | null> {
    const key = this.tileKey(z, x, y);
    const existing = this.tileCache.get(key);
    if (existing) {
      return existing;
    }

    const pending = this.inflight.get(key);
    if (pending) {
      return pending;
    }

    const promise = (async (): Promise<CachedTileGrid | null> => {
      const url = this.tileUrl(z, x, y);
      const localSource = this.localTileSource;
      const allowNetwork = localSource ? localSource.isNetworkFallbackAllowed() : true;

      try {
        // 0. Check pluggable local PMTiles DEM source first when attached
        if (localSource) {
          const localBlob = await localSource.getTileBlob(z, x, y);
          if (localBlob) {
            const elevations = await this.decodePngBlob(localBlob);
            if (elevations) {
              const grid: CachedTileGrid = { elevations, source: 'terrarium_cache' };
              this.tileCache.set(key, grid);
              return grid;
            }
          }
        }

        // 1. Check Cache API for offline resilience
        if (typeof caches !== 'undefined') {
          const cache = await caches.open(TERRARIUM_CACHE_NAME);
          const cachedResponse = await cache.match(url);
          if (cachedResponse) {
            const blob = await cachedResponse.blob();
            const elevations = await this.decodePngBlob(blob);
            if (elevations) {
              const grid: CachedTileGrid = { elevations, source: 'terrarium_cache' };
              this.tileCache.set(key, grid);
              return grid;
            }
          }

          // 2. Fetch live if online and network fallback is permitted
          if (
            allowNetwork &&
            (typeof navigator === 'undefined' || navigator.onLine !== false)
          ) {
            const networkResponse = await fetch(url, { mode: 'cors' });
            if (networkResponse.ok) {
              await cache.put(url, networkResponse.clone());
              const blob = await networkResponse.blob();
              const elevations = await this.decodePngBlob(blob);
              if (elevations) {
                const grid: CachedTileGrid = { elevations, source: 'terrarium_live' };
                this.tileCache.set(key, grid);
                return grid;
              }
            }
          }
        } else if (allowNetwork && typeof fetch !== 'undefined') {
          const networkResponse = await fetch(url, { mode: 'cors' });
          if (networkResponse.ok) {
            const blob = await networkResponse.blob();
            const elevations = await this.decodePngBlob(blob);
            if (elevations) {
              const grid: CachedTileGrid = { elevations, source: 'terrarium_live' };
              this.tileCache.set(key, grid);
              return grid;
            }
          }
        }
      } catch {
        // Network blocked or offline -> caller handles synthetic fallback
      }
      return null;
    })();

    this.inflight.set(key, promise);
    try {
      return await promise;
    } finally {
      this.inflight.delete(key);
    }
  }

  async prefetchArea(lat: number, lon: number, radiusM: number): Promise<ElevationSourceMode> {
    const dLat = radiusM / 111320;
    const dLon = radiusM / (111320 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));

    const minX = Math.floor(lonToTileX(lon - dLon, this.zoom));
    const maxX = Math.floor(lonToTileX(lon + dLon, this.zoom));
    const minY = Math.floor(latToTileY(lat + dLat, this.zoom));
    const maxY = Math.floor(latToTileY(lat - dLat, this.zoom));

    const maxTileCoord = Math.pow(2, this.zoom) - 1;
    const tasks: Array<Promise<CachedTileGrid | null>> = [];

    for (let x = Math.max(0, minX); x <= Math.min(maxTileCoord, maxX); x++) {
      for (let y = Math.max(0, minY); y <= Math.min(maxTileCoord, maxY); y++) {
        tasks.push(this.loadTile(this.zoom, x, y));
      }
    }

    const results = await Promise.all(tasks);
    const valid = results.filter((r): r is CachedTileGrid => r !== null);

    if (valid.length === 0) {
      this.lastSourceMode = 'synthetic_fallback';
      return this.lastSourceMode;
    }

    const hasLive = valid.some((r) => r.source === 'terrarium_live');
    this.lastSourceMode = hasLive ? 'terrarium_live' : 'terrarium_cache';
    return this.lastSourceMode;
  }

  getElevationSync(lat: number, lon: number): ElevationSample {
    const fx = lonToTileX(lon, this.zoom);
    const fy = latToTileY(lat, this.zoom);
    const tx = Math.floor(fx);
    const ty = Math.floor(fy);
    const key = this.tileKey(this.zoom, tx, ty);
    const grid = this.tileCache.get(key);

    if (!grid) {
      return {
        elevationM: computeSyntheticElevationM(lat, lon),
        source: 'synthetic_fallback',
      };
    }

    // Bilinear interpolation within the 256x256 tile for smoother slopes
    const px = Math.min(TILE_SIZE - 1.001, Math.max(0, (fx - tx) * TILE_SIZE));
    const py = Math.min(TILE_SIZE - 1.001, Math.max(0, (fy - ty) * TILE_SIZE));
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const x1 = Math.min(TILE_SIZE - 1, x0 + 1);
    const y1 = Math.min(TILE_SIZE - 1, y0 + 1);
    const dx = px - x0;
    const dy = py - y0;

    const e00 = grid.elevations[y0 * TILE_SIZE + x0];
    const e10 = grid.elevations[y0 * TILE_SIZE + x1];
    const e01 = grid.elevations[y1 * TILE_SIZE + x0];
    const e11 = grid.elevations[y1 * TILE_SIZE + x1];

    const top = e00 * (1 - dx) + e10 * dx;
    const bottom = e01 * (1 - dx) + e11 * dx;
    const elevationM = Math.round((top * (1 - dy) + bottom * dy) * 10) / 10;

    return {
      elevationM,
      source: grid.source,
    };
  }

  async getElevation(lat: number, lon: number): Promise<ElevationSample> {
    const tx = Math.floor(lonToTileX(lon, this.zoom));
    const ty = Math.floor(latToTileY(lat, this.zoom));
    await this.loadTile(this.zoom, tx, ty);
    return this.getElevationSync(lat, lon);
  }
}

export const sharedElevationProvider = new TerrariumElevationProvider(DEFAULT_DEM_ZOOM);
