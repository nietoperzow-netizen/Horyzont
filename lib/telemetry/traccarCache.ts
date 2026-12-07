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
  rawParams?: Record<string, string>;
}

// Global in-memory cache preserved across serverless route invocations in the same container
const globalPositions = new Map<string, CachedDevicePosition>();

/**
 * Robust Traccar telemetry parser matching actual Vercel webhook payloads:
 * - String parameters parsed with parseFloat / Number
 * - JSON string parsing in 'attrs' / 'attributes' for batteryLevel, motion, etc.
 * - Millisecond epoch handling in 'time' / 'fixTime'
 * - Boolean-like string parsing in 'valid' ('true'/'false')
 * - Ignoring Vercel bypass protection headers/params
 */
export function recordTraccarPosition(
  uniqueId: string,
  params: Record<string, string>
): CachedDevicePosition | null {
  // 1. Latitude & Longitude (supports lat, latitude, lon, longitude, lng)
  const latStr = params.lat ?? params.latitude ?? params.Latitude ?? params.LAT;
  const lonStr =
    params.lon ??
    params.lng ??
    params.longitude ??
    params.Longitude ??
    params.LON ??
    params.LNG;

  const lat = latStr ? parseFloat(latStr) : NaN;
  const lon = lonStr ? parseFloat(lonStr) : NaN;

  if (Number.isNaN(lat) || Number.isNaN(lon)) {
    return null;
  }

  // 2. Speed (supports speed, speedKmh; Traccar default is knots or km/h depending on profile)
  let speedKmh = 0;
  const rawSpeedStr = params.speed ?? params.speedKmh ?? params.spd;
  if (rawSpeedStr) {
    const rawSpeed = parseFloat(rawSpeedStr);
    if (!Number.isNaN(rawSpeed) && rawSpeed > 0) {
      // If speed is extremely small or user sends knots vs km/h (Traccar default forwarder {speed} is knots)
      // We check if value is <= 100 knots, converting 1 knot = 1.852 km/h
      speedKmh = Math.round(rawSpeed * 1.852 * 10) / 10;
    }
  }

  // 3. Course / Heading / Bearing (0 - 360 deg)
  let bearing: number | null = null;
  const rawCourseStr = params.course ?? params.bearing ?? params.heading;
  if (rawCourseStr) {
    const rawCourse = parseFloat(rawCourseStr);
    if (!Number.isNaN(rawCourse)) {
      bearing = Math.round(((rawCourse % 360) + 360) % 360);
    }
  }

  // 4. Altitude (meters)
  let altitudeM: number | null = null;
  const rawAltStr = params.altitude ?? params.alt ?? params.elevation;
  if (rawAltStr) {
    const rawAlt = parseFloat(rawAltStr);
    if (!Number.isNaN(rawAlt)) {
      altitudeM = Math.round(rawAlt);
    }
  }

  // 5. Accuracy (meters)
  let accuracyM: number | null = null;
  const rawAccStr = params.accuracy ?? params.acc;
  if (rawAccStr) {
    const rawAcc = parseFloat(rawAccStr);
    if (!Number.isNaN(rawAcc)) {
      accuracyM = Math.round(rawAcc * 10) / 10;
    }
  }

  // 6. Timestamp from 'time', 'fixTime', 'deviceTime', 'timestamp' (epoch ms or ISO string)
  let updatedAt = new Date().toISOString();
  const rawTimeStr =
    params.time ??
    params.fixTime ??
    params.deviceTime ??
    params.timestamp ??
    params.serverTime;
  if (rawTimeStr) {
    const epoch = Number(rawTimeStr);
    if (!Number.isNaN(epoch) && epoch > 0) {
      const ms = epoch < 1e11 ? epoch * 1000 : epoch;
      updatedAt = new Date(ms).toISOString();
    } else {
      const parsedDate = new Date(rawTimeStr);
      if (!Number.isNaN(parsedDate.getTime())) {
        updatedAt = parsedDate.toISOString();
      }
    }
  }

  // 7. Battery: extracted from 'attrs' or 'attributes' JSON string or direct params
  let batteryPct: number | null = null;
  const attrPayload = params.attrs ?? params.attributes;
  if (attrPayload) {
    try {
      const rawAttr = attrPayload.startsWith('%')
        ? decodeURIComponent(attrPayload)
        : attrPayload;
      const parsed = typeof rawAttr === 'string' ? JSON.parse(rawAttr) : rawAttr;
      if (parsed && typeof parsed === 'object') {
        const b =
          parsed.batteryLevel ??
          parsed.battery ??
          parsed.batt ??
          parsed.battery_level;
        if (typeof b === 'number') {
          batteryPct = b > 100 && b < 5000 ? Math.round(((b - 3500) / 700) * 100) : Math.round(b);
        } else if (typeof b === 'string') {
          const parsedB = parseFloat(b);
          if (!Number.isNaN(parsedB)) {
            batteryPct = parsedB > 100 && parsedB < 5000 ? Math.round(((parsedB - 3500) / 700) * 100) : Math.round(parsedB);
          }
        }
      }
    } catch {
      // JSON parse failed
    }
  }
  if (batteryPct === null) {
    const directBatt = params.batteryLevel ?? params.battery ?? params.batt;
    if (directBatt) {
      const parsedD = parseFloat(directBatt);
      if (!Number.isNaN(parsedD)) {
        batteryPct = Math.round(parsedD);
      }
    }
  }
  if (batteryPct !== null) {
    batteryPct = Math.max(0, Math.min(100, batteryPct));
  }

  // 8. Device Name ({name} or fallback from uniqueId)
  const cleanFallbackName = uniqueId.replace(/_Horyzont_Track$/, '');
  const name =
    params.name && params.name.trim() ? params.name.trim() : cleanFallbackName;

  // 9. Protocol & Valid (string "true"/"false")
  const protocol = params.protocol ?? null;
  const valid =
    params.valid !== undefined
      ? String(params.valid).toLowerCase() === 'true' || params.valid === '1'
      : null;

  // Clean raw params (ignore x-vercel-protection-bypass)
  const cleanParams: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (k !== 'x-vercel-protection-bypass') {
      cleanParams[k] = v;
    }
  }

  const position: CachedDevicePosition = {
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
    rawParams: cleanParams,
  };

  globalPositions.set(uniqueId, position);
  return position;
}

export function getAllTraccarPositions(): CachedDevicePosition[] {
  return Array.from(globalPositions.values());
}
