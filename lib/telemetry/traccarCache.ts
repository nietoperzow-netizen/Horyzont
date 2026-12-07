export interface CachedDevicePosition {
  id: string;
  name: string;
  lat: number;
  lon: number;
  speedKmh: number;
  bearing: number | null;
  altitudeM: number | null;
  accuracyM: number | null;
  batteryPct: number;
  updatedAt: string;
  rawParams?: Record<string, string>;
}

// Global in-memory cache preserved across serverless route invocations in the same container
const globalPositions = new Map<string, CachedDevicePosition>();

export function recordTraccarPosition(
  uniqueId: string,
  params: Record<string, string>
): CachedDevicePosition | null {
  // 1. Latitude & Longitude (supports lat, latitude, lon, lng, longitude)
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

  // 2. Speed (supports speed, speedKmh, spd; auto-detects knots vs km/h)
  let speedKmh = 0;
  const rawSpeedStr =
    params.speedKmh ?? params.speed ?? params.spd ?? params.Speed;
  if (rawSpeedStr) {
    const rawSpeed = parseFloat(rawSpeedStr);
    if (!Number.isNaN(rawSpeed) && rawSpeed > 0) {
      const unit = (params.unit ?? params.speedUnit ?? '').toLowerCase();
      if (unit.includes('knot') || (!params.speedKmh && !unit.includes('km'))) {
        // Traccar default raw speed is often in knots (1 knot = 1.852 km/h)
        speedKmh = Math.round(rawSpeed * 1.852 * 10) / 10;
      } else {
        speedKmh = Math.round(rawSpeed * 10) / 10;
      }
    }
  }

  // 3. Bearing / Course / Heading (0 - 360 deg)
  let bearing: number | null = null;
  const rawBearingStr =
    params.bearing ?? params.course ?? params.heading ?? params.deg;
  if (rawBearingStr) {
    const rawBearing = parseFloat(rawBearingStr);
    if (!Number.isNaN(rawBearing)) {
      bearing = Math.round(((rawBearing % 360) + 360) % 360);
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
  const rawAccStr = params.accuracy ?? params.acc ?? params.hdop;
  if (rawAccStr) {
    const rawAcc = parseFloat(rawAccStr);
    if (!Number.isNaN(rawAcc)) {
      accuracyM = Math.round(rawAcc * 10) / 10;
    }
  }

  // 6. Battery (percentage or voltage conversion)
  let batteryPct = 100;
  const rawBattStr =
    params.batt ??
    params.batteryLevel ??
    params.battery ??
    params.level ??
    params.battLevel;
  if (rawBattStr) {
    const rawBatt = parseFloat(rawBattStr);
    if (!Number.isNaN(rawBatt)) {
      if (rawBatt > 0 && rawBatt <= 1) {
        batteryPct = Math.round(rawBatt * 100);
      } else if (rawBatt > 1 && rawBatt <= 100) {
        batteryPct = Math.round(rawBatt);
      } else if (rawBatt > 100 && rawBatt < 5000) {
        // Voltage in millivolts e.g. 4150 mV -> 100%, 3500 mV -> 0%
        const pct = ((rawBatt - 3500) / (4200 - 3500)) * 100;
        batteryPct = Math.max(0, Math.min(100, Math.round(pct)));
      }
    }
  }

  // 7. Timestamp (epoch ms, epoch sec, or ISO date string)
  let updatedAt = new Date().toISOString();
  const rawTimeStr =
    params.timestamp ??
    params.time ??
    params.fixTime ??
    params.deviceTime ??
    params.serverTime;
  if (rawTimeStr) {
    const epoch = parseFloat(rawTimeStr);
    if (!Number.isNaN(epoch) && epoch > 1e9) {
      const ms = epoch < 1e11 ? epoch * 1000 : epoch;
      updatedAt = new Date(ms).toISOString();
    } else {
      const parsedDate = new Date(rawTimeStr);
      if (!Number.isNaN(parsedDate.getTime())) {
        updatedAt = parsedDate.toISOString();
      }
    }
  }

  const cleanName = uniqueId.replace(/_Horyzont_Track$/, '');

  const position: CachedDevicePosition = {
    id: uniqueId,
    name: cleanName || uniqueId,
    lat,
    lon,
    speedKmh,
    bearing,
    altitudeM,
    accuracyM,
    batteryPct,
    updatedAt,
    rawParams: params,
  };

  globalPositions.set(uniqueId, position);
  return position;
}

export function getAllTraccarPositions(): CachedDevicePosition[] {
  return Array.from(globalPositions.values());
}
