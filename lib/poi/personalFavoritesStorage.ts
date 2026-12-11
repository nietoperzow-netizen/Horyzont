import { APP_BRAND } from '@/lib/config/appBrand';
import type { PersonalPoiFavorite } from '@/lib/types/domain';

const FAVORITES_STORAGE_KEY = `${APP_BRAND.technicalId}_poi_favorites_v1`;

type FavoritesByOperationMap = Record<string, PersonalPoiFavorite[]>;

function isValidCoord(lat: unknown, lon: unknown): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

function sanitizeFavorite(
  raw: unknown,
  fallbackOperationId: string
): PersonalPoiFavorite | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim()) return null;
  if (r.targetType !== 'object' && r.targetType !== 'poi') return null;
  if (typeof r.targetId !== 'string' || !r.targetId.trim()) return null;
  if (typeof r.cachedTitle !== 'string' || !r.cachedTitle.trim()) return null;
  if (!isValidCoord(r.cachedLat, r.cachedLon)) return null;

  return {
    id: r.id.trim(),
    operationId:
      typeof r.operationId === 'string' && r.operationId.trim()
        ? r.operationId.trim()
        : fallbackOperationId,
    targetType: r.targetType,
    targetId: r.targetId.trim(),
    ...(typeof r.linkedLayerId === 'string' && r.linkedLayerId.trim()
      ? { linkedLayerId: r.linkedLayerId.trim() }
      : {}),
    ...(r.poiScope === 'hq' || r.poiScope === 'team'
      ? { poiScope: r.poiScope }
      : {}),
    ...(typeof r.poiTeamId === 'string' && r.poiTeamId.trim()
      ? { poiTeamId: r.poiTeamId.trim() }
      : {}),
    cachedTitle: r.cachedTitle.trim(),
    cachedLat: r.cachedLat as number,
    cachedLon: r.cachedLon as number,
    ...(typeof r.note === 'string' && r.note.trim()
      ? { note: r.note.trim() }
      : {}),
    createdAt:
      typeof r.createdAt === 'string' && r.createdAt.trim()
        ? r.createdAt
        : new Date().toISOString(),
  };
}

function readAllFavoritesMap(): FavoritesByOperationMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: FavoritesByOperationMap = {};
    for (const [opId, list] of Object.entries(parsed)) {
      if (!Array.isArray(list)) continue;
      const items: PersonalPoiFavorite[] = [];
      const seen = new Set<string>();
      for (const entry of list) {
        const fav = sanitizeFavorite(entry, opId);
        if (fav && !seen.has(fav.id)) {
          seen.add(fav.id);
          items.push(fav);
        }
      }
      if (items.length > 0) {
        clean[opId] = items;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function loadPersonalFavorites(operationId: string): PersonalPoiFavorite[] {
  if (!operationId) return [];
  const all = readAllFavoritesMap();
  return all[operationId] ?? [];
}

export function savePersonalFavorites(
  operationId: string,
  favorites: PersonalPoiFavorite[]
): void {
  if (typeof window === 'undefined' || !operationId) return;
  try {
    const all = readAllFavoritesMap();
    if (favorites.length === 0) {
      delete all[operationId];
    } else {
      all[operationId] = favorites;
    }
    window.localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

export function clearAllPersonalFavorites(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(FAVORITES_STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly
  }
}
