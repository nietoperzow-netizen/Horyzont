export interface CachedDevicePosition {
  id: string;
  name: string;
  lat: number;
  lon: number;
  speedKmh: number;
  bearing: number | null;
  altitudeM: number | null;
  accuracyM: number | null;
  batteryPct: number | null;
  protocol?: string | null;
  valid?: boolean | null;
  updatedAt: string;
  receivedAt: string;
  rawParams?: Record<string, string>;
}

export type TelemetryStorageBackend = 'upstash-redis' | 'memory';

export interface TelemetryStorageInfo {
  storageBackend: TelemetryStorageBackend;
  keyPrefix: string;
}

export interface ListTraccarPositionsResult extends TelemetryStorageInfo {
  devices: CachedDevicePosition[];
}

interface UpstashRedisConfig {
  restUrl: string;
  writeToken: string;
  readToken: string;
}

const DEFAULT_REDIS_PREFIX = 'horyzont:alpha:traccar';
const TRACKER_SUFFIX = '_Horyzont_Track';
const UNIQUE_ID_PATTERN = /^[A-Za-z0-9._-]+$/;
const MAX_UNIQUE_ID_LENGTH = 128;
const MAX_DEVICE_NAME_LENGTH = 64;
const REDIS_TIMEOUT_MS = 4500;

// In-memory fallback for local dev, standalone offline setups, or transient Redis outages
const globalPositions = new Map<string, CachedDevicePosition>();

/**
 * Resolves Upstash Redis REST credentials from server-only environment variables.
 * Supports Vercel's custom STORAGE_ prefix first, then standard Upstash / Vercel KV names.
 */
function resolveRedisConfig(): UpstashRedisConfig | null {
  const candidates: Array<{
    url?: string;
    writeToken?: string;
    readToken?: string;
  }> = [
    {
      url: process.env.STORAGE_KV_REST_API_URL,
      writeToken: process.env.STORAGE_KV_REST_API_TOKEN,
      readToken:
        process.env.STORAGE_KV_REST_API_READ_ONLY_TOKEN ||
        process.env.STORAGE_KV_REST_API_TOKEN,
    },
    {
      url: process.env.UPSTASH_REDIS_REST_URL,
      writeToken: process.env.UPSTASH_REDIS_REST_TOKEN,
      readToken: process.env.UPSTASH_REDIS_REST_TOKEN,
    },
    {
      url: process.env.KV_REST_API_URL,
      writeToken: process.env.KV_REST_API_TOKEN,
      readToken:
        process.env.KV_REST_API_READ_ONLY_TOKEN || process.env.KV_REST_API_TOKEN,
    },
  ];

  for (const candidate of candidates) {
    const rawUrl = candidate.url?.trim();
    const writeToken = candidate.writeToken?.trim();
    const readToken = candidate.readToken?.trim();
    if (!rawUrl || !writeToken) continue;
    if (!rawUrl.startsWith('https://') && !rawUrl.startsWith('http://')) continue;

    return {
      restUrl: rawUrl.replace(/\/+$/, ''),
      writeToken,
      readToken: readToken || writeToken,
    };
  }

  return null;
}

/**
 * Returns the isolated Redis Hash key exclusively owned by Horyzont.
 * Never touches keys outside this namespace in shared Upstash instances.
 */
export function getPositionsHashKey(): string {
  const envPrefix = process.env.HORYZONT_REDIS_PREFIX?.trim();
  const safePrefix = envPrefix
    ? envPrefix.replace(/[^A-Za-z0-9:_-]/g, '').replace(/^:+|:+$/g, '')
    : '';
  const basePrefix = safePrefix || DEFAULT_REDIS_PREFIX;
  return `${basePrefix}:positions`;
}

export function getTelemetryStorageInfo(): TelemetryStorageInfo {
  const config = resolveRedisConfig();
  return {
    storageBackend: config ? 'upstash-redis' : 'memory',
    keyPrefix: getPositionsHashKey(),
  };
}

/**
 * Validates tracker uniqueId: safe characters, bounded length, and required _Horyzont_Track suffix.
 */
export function isValidHoryzontTrackId(uniqueId: string): boolean {
  if (typeof uniqueId !== 'string') return false;
  const trimmed = uniqueId.trim();
  if (
    trimmed.length <= TRACKER_SUFFIX.length ||
    trimmed.length > MAX_UNIQUE_ID_LENGTH
  ) {
    return false;
  }
  if (!trimmed.endsWith(TRACKER_SUFFIX)) return false;
  return UNIQUE_ID_PATTERN.test(trimmed);
}

/**
 * Removes Vercel preview bypass secrets and sensitive headers before logging or storing.
 * Note: x-vercel-protection-bypass is a temporary workaround for Vercel preview deployments only.
 */
export function sanitizeTraccarParams(
  params: Record<string, string>
): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    const lower = key.toLowerCase();
    if (
      lower === 'x-vercel-protection-bypass' ||
      lower.startsWith('x-vercel-')
    ) {
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

async function runUpstashCommand<T = unknown>(
  config: UpstashRedisConfig,
  command: string[],
  mode: 'read' | 'write'
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REDIS_TIMEOUT_MS);

  try {
    const token = mode === 'read' ? config.readToken : config.writeToken;
    const response = await fetch(config.restUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(command),
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Upstash REST HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      result?: T;
      error?: string;
    };

    if (payload.error) {
      throw new Error(`Upstash REST error: ${payload.error}`);
    }

    return payload.result as T;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Pure Traccar telemetry parser matching actual Vercel webhook payloads:
 * - String parameters parsed with parseFloat / Number + coordinate bounds checks
 * - JSON string parsing in 'attrs' / 'attributes' for batteryLevel (percent or mV)
 * - Millisecond/second epoch or ISO timestamp handling in 'time' / 'fixTime'
 * - Boolean-like string parsing in 'valid' ('true'/'false')
 * - Strips temporary Vercel preview bypass params
 */
export function parseTraccarPosition(
  uniqueId: string,
  params: Record<string, string>
): CachedDevicePosition | null {
  if (!isValidHoryzontTrackId(uniqueId)) {
    return null;
  }

  const cleanParams = sanitizeTraccarParams(params);

  // 1. Latitude & Longitude (supports lat, latitude, lon, longitude, lng)
  const latStr =
    cleanParams.lat ??
    cleanParams.latitude ??
    cleanParams.Latitude ??
    cleanParams.LAT;
  const lonStr =
    cleanParams.lon ??
    cleanParams.lng ??
    cleanParams.longitude ??
    cleanParams.Longitude ??
    cleanParams.LON ??
    cleanParams.LNG;

  const lat = latStr ? parseFloat(latStr) : NaN;
  const lon = lonStr ? parseFloat(lonStr) : NaN;

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) {
    return null;
  }

  // 2. Speed (Traccar forwarder sends knots by default -> convert 1 knot = 1.852 km/h)
  let speedKmh = 0;
  const rawSpeedStr = cleanParams.speed ?? cleanParams.speedKmh ?? cleanParams.spd;
  if (rawSpeedStr) {
    const rawSpeed = parseFloat(rawSpeedStr);
    if (Number.isFinite(rawSpeed) && rawSpeed > 0) {
      speedKmh = Math.round(rawSpeed * 1.852 * 10) / 10;
    }
  }

  // 3. Course / Heading / Bearing (0 - 359 deg)
  let bearing: number | null = null;
  const rawCourseStr =
    cleanParams.course ?? cleanParams.bearing ?? cleanParams.heading;
  if (rawCourseStr !== undefined && rawCourseStr !== '') {
    const rawCourse = parseFloat(rawCourseStr);
    if (Number.isFinite(rawCourse)) {
      bearing = Math.round(((rawCourse % 360) + 360) % 360) % 360;
    }
  }

  // 4. Altitude (meters)
  let altitudeM: number | null = null;
  const rawAltStr =
    cleanParams.altitude ?? cleanParams.alt ?? cleanParams.elevation;
  if (rawAltStr !== undefined && rawAltStr !== '') {
    const rawAlt = parseFloat(rawAltStr);
    if (Number.isFinite(rawAlt)) {
      altitudeM = Math.round(rawAlt);
    }
  }

  // 5. Accuracy (meters)
  let accuracyM: number | null = null;
  const rawAccStr = cleanParams.accuracy ?? cleanParams.acc;
  if (rawAccStr !== undefined && rawAccStr !== '') {
    const rawAcc = parseFloat(rawAccStr);
    if (Number.isFinite(rawAcc) && rawAcc >= 0) {
      accuracyM = Math.round(rawAcc * 10) / 10;
    }
  }

  // 6. Device fix timestamp (epoch ms/s or ISO string) + server receipt timestamp
  const receivedAt = new Date().toISOString();
  let updatedAt = receivedAt;
  const rawTimeStr =
    cleanParams.time ??
    cleanParams.fixTime ??
    cleanParams.deviceTime ??
    cleanParams.timestamp ??
    cleanParams.serverTime;
  if (rawTimeStr) {
    const epoch = Number(rawTimeStr);
    if (Number.isFinite(epoch) && epoch > 0) {
      const ms = epoch < 1e11 ? epoch * 1000 : epoch;
      const d = new Date(ms);
      if (!Number.isNaN(d.getTime())) {
        updatedAt = d.toISOString();
      }
    } else {
      const parsedDate = new Date(rawTimeStr);
      if (!Number.isNaN(parsedDate.getTime())) {
        updatedAt = parsedDate.toISOString();
      }
    }
  }

  // 7. Battery: extracted from 'attrs' or 'attributes' JSON string or direct params
  let batteryPct: number | null = null;
  const attrPayload = cleanParams.attrs ?? cleanParams.attributes;
  if (attrPayload) {
    try {
      const rawAttr = attrPayload.startsWith('%')
        ? decodeURIComponent(attrPayload)
        : attrPayload;
      const parsed =
        typeof rawAttr === 'string' ? JSON.parse(rawAttr) : rawAttr;
      if (parsed && typeof parsed === 'object') {
        const b =
          parsed.batteryLevel ??
          parsed.battery ??
          parsed.batt ??
          parsed.battery_level;
        if (typeof b === 'number' && Number.isFinite(b)) {
          batteryPct =
            b > 100 && b < 5000
              ? Math.round(((b - 3500) / 700) * 100)
              : Math.round(b);
        } else if (typeof b === 'string') {
          const parsedB = parseFloat(b);
          if (Number.isFinite(parsedB)) {
            batteryPct =
              parsedB > 100 && parsedB < 5000
                ? Math.round(((parsedB - 3500) / 700) * 100)
                : Math.round(parsedB);
          }
        }
      }
    } catch {
      // Malformed JSON in attributes must not drop valid coordinates
    }
  }
  if (batteryPct === null) {
    const directBatt =
      cleanParams.batteryLevel ?? cleanParams.battery ?? cleanParams.batt;
    if (directBatt) {
      const parsedD = parseFloat(directBatt);
      if (Number.isFinite(parsedD)) {
        batteryPct =
          parsedD > 100 && parsedD < 5000
            ? Math.round(((parsedD - 3500) / 700) * 100)
            : Math.round(parsedD);
      }
    }
  }
  if (batteryPct !== null) {
    batteryPct = Math.max(0, Math.min(100, batteryPct));
  }

  // 8. Device Name ({name} or fallback from uniqueId without _Horyzont_Track)
  const cleanFallbackName = uniqueId.slice(0, -TRACKER_SUFFIX.length);
  const rawName =
    cleanParams.name && cleanParams.name.trim()
      ? cleanParams.name.trim()
      : cleanFallbackName;
  const name = rawName.slice(0, MAX_DEVICE_NAME_LENGTH);

  // 9. Protocol & Valid (string "true"/"false")
  const protocol = cleanParams.protocol ? cleanParams.protocol.slice(0, 32) : null;
  const valid =
    cleanParams.valid !== undefined
      ? String(cleanParams.valid).toLowerCase() === 'true' ||
        cleanParams.valid === '1'
      : null;

  return {
    id: uniqueId,
    name,
    lat,
    lon,
    speedKmh,
    bearing,
    altitudeM,
    accuracyM,
    batteryPct,
    protocol,
    valid,
    updatedAt,
    receivedAt,
    rawParams: cleanParams,
  };
}

/**
 * Parses and saves a Traccar position to the isolated Horyzont Hash in Upstash Redis,
 * with automatic fallback to process memory when Redis is not configured.
 */
export async function saveTraccarPosition(
  uniqueId: string,
  params: Record<string, string>
): Promise<{
  position: CachedDevicePosition | null;
  storageBackend: TelemetryStorageBackend;
  keyPrefix: string;
}> {
  const position = parseTraccarPosition(uniqueId, params);
  const keyPrefix = getPositionsHashKey();

  if (!position) {
    return {
      position: null,
      storageBackend: resolveRedisConfig() ? 'upstash-redis' : 'memory',
      keyPrefix,
    };
  }

  // Always update in-memory mirror for local/fallback continuity
  globalPositions.set(position.id, position);

  const config = resolveRedisConfig();
  if (!config) {
    return { position, storageBackend: 'memory', keyPrefix };
  }

  try {
    await runUpstashCommand(
      config,
      ['HSET', keyPrefix, position.id, JSON.stringify(position)],
      'write'
    );
    return { position, storageBackend: 'upstash-redis', keyPrefix };
  } catch (err) {
    console.error(
      'Traccar telemetry HSET fallback to memory:',
      err instanceof Error ? err.message : 'unknown error'
    );
    return { position, storageBackend: 'memory', keyPrefix };
  }
}

function parseHgetAllResult(raw: unknown): CachedDevicePosition[] {
  const entries: string[] = [];

  if (Array.isArray(raw)) {
    // Standard Redis HGETALL flat array: [field1, value1, field2, value2, ...]
    for (let i = 1; i < raw.length; i += 2) {
      if (typeof raw[i] === 'string') {
        entries.push(raw[i]);
      }
    }
  } else if (raw && typeof raw === 'object') {
    for (const val of Object.values(raw as Record<string, unknown>)) {
      if (typeof val === 'string') {
        entries.push(val);
      }
    }
  }

  const devices: CachedDevicePosition[] = [];
  for (const jsonStr of entries) {
    try {
      const parsed = JSON.parse(jsonStr) as Partial<CachedDevicePosition>;
      if (
        parsed &&
        typeof parsed.id === 'string' &&
        typeof parsed.lat === 'number' &&
        typeof parsed.lon === 'number' &&
        Number.isFinite(parsed.lat) &&
        Number.isFinite(parsed.lon)
      ) {
        devices.push({
          id: parsed.id,
          name:
            typeof parsed.name === 'string' && parsed.name.trim()
              ? parsed.name
              : parsed.id.replace(/_Horyzont_Track$/, ''),
          lat: parsed.lat,
          lon: parsed.lon,
          speedKmh: typeof parsed.speedKmh === 'number' ? parsed.speedKmh : 0,
          bearing: typeof parsed.bearing === 'number' ? parsed.bearing : null,
          altitudeM:
            typeof parsed.altitudeM === 'number' ? parsed.altitudeM : null,
          accuracyM:
            typeof parsed.accuracyM === 'number' ? parsed.accuracyM : null,
          batteryPct:
            typeof parsed.batteryPct === 'number' ? parsed.batteryPct : null,
          protocol: typeof parsed.protocol === 'string' ? parsed.protocol : null,
          valid: typeof parsed.valid === 'boolean' ? parsed.valid : null,
          updatedAt:
            typeof parsed.updatedAt === 'string'
              ? parsed.updatedAt
              : new Date().toISOString(),
          receivedAt:
            typeof parsed.receivedAt === 'string'
              ? parsed.receivedAt
              : typeof parsed.updatedAt === 'string'
                ? parsed.updatedAt
                : new Date().toISOString(),
        });
      }
    } catch {
      // Skip corrupted individual hash field without affecting other trackers
    }
  }

  return sortDevicesByRecency(devices);
}

function sortDevicesByRecency(
  devices: CachedDevicePosition[]
): CachedDevicePosition[] {
  return [...devices].sort((a, b) => {
    const timeA = Date.parse(a.receivedAt || a.updatedAt) || 0;
    const timeB = Date.parse(b.receivedAt || b.updatedAt) || 0;
    return timeB - timeA;
  });
}

/**
 * Lists all Horyzont tracker positions from the isolated Redis Hash key,
 * falling back cleanly to process memory when Redis is unavailable.
 */
export async function listTraccarPositions(): Promise<ListTraccarPositionsResult> {
  const keyPrefix = getPositionsHashKey();
  const config = resolveRedisConfig();

  if (!config) {
    return {
      devices: sortDevicesByRecency(Array.from(globalPositions.values())),
      storageBackend: 'memory',
      keyPrefix,
    };
  }

  try {
    const raw = await runUpstashCommand<unknown>(
      config,
      ['HGETALL', keyPrefix],
      'read'
    );
    const devices = parseHgetAllResult(raw);
    return {
      devices,
      storageBackend: 'upstash-redis',
      keyPrefix,
    };
  } catch (err) {
    console.error(
      'Traccar telemetry HGETALL fallback to memory:',
      err instanceof Error ? err.message : 'unknown error'
    );
    return {
      devices: sortDevicesByRecency(Array.from(globalPositions.values())),
      storageBackend: 'memory',
      keyPrefix,
    };
  }
}

/**
 * Deletes a single tracker entry strictly within Horyzont's isolated Redis Hash key.
 */
export async function deleteTraccarPosition(uniqueId: string): Promise<{
  deleted: boolean;
  storageBackend: TelemetryStorageBackend;
  keyPrefix: string;
}> {
  const keyPrefix = getPositionsHashKey();
  if (!isValidHoryzontTrackId(uniqueId)) {
    return {
      deleted: false,
      storageBackend: resolveRedisConfig() ? 'upstash-redis' : 'memory',
      keyPrefix,
    };
  }

  const deletedMemory = globalPositions.delete(uniqueId);
  const config = resolveRedisConfig();
  if (!config) {
    return { deleted: deletedMemory, storageBackend: 'memory', keyPrefix };
  }

  try {
    const removedCount = await runUpstashCommand<number>(
      config,
      ['HDEL', keyPrefix, uniqueId],
      'write'
    );
    return {
      deleted: deletedMemory || Number(removedCount) > 0,
      storageBackend: 'upstash-redis',
      keyPrefix,
    };
  } catch (err) {
    console.error(
      'Traccar telemetry HDEL fallback to memory:',
      err instanceof Error ? err.message : 'unknown error'
    );
    return { deleted: deletedMemory, storageBackend: 'memory', keyPrefix };
  }
}

// Synchronous legacy exports kept for compatibility with local/unit usage
export function recordTraccarPosition(
  uniqueId: string,
  params: Record<string, string>
): CachedDevicePosition | null {
  const parsed = parseTraccarPosition(uniqueId, params);
  if (parsed) {
    globalPositions.set(parsed.id, parsed);
  }
  return parsed;
}

export function getAllTraccarPositions(): CachedDevicePosition[] {
  return sortDevicesByRecency(Array.from(globalPositions.values()));
}
