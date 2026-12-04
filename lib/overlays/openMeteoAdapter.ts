import type {
  OverlayBoundingBox,
  WeatherGridHourlySlice,
  WeatherGridSnapshot,
  WeatherPointSample,
} from './types';

const OPEN_METEO_ENDPOINT = 'https://api.open-meteo.com/v1/forecast';
// Minimum spatial span ~15 km (0.15 deg) to prevent sub-cell artificial oversampling of single NWP cells
export const MIN_WEATHER_ROI_SPAN_DEG = 0.15;
const MIN_SPAN_DEG = MIN_WEATHER_ROI_SPAN_DEG;
const MAX_FORECAST_HOURS = 48;

export const DEFAULT_REGIONAL_BUFFER_KM = 80;

export interface RegionalBufferOption {
  km: number;
  labelPl: string;
  labelEn: string;
  descPl: string;
  descEn: string;
}

export const REGIONAL_BUFFER_OPTIONS: RegionalBufferOption[] = [
  { km: 40, labelPl: '40 km', labelEn: '40 km', descPl: 'Taktyczny (lokalny sektor)', descEn: 'Tactical (local sector)' },
  { km: 80, labelPl: '80 km', labelEn: '80 km', descPl: 'Operacyjny (zalecany)', descEn: 'Operational (recommended)' },
  { km: 160, labelPl: '160 km', labelEn: '160 km', descPl: 'Rejonowy (szeroki front)', descEn: 'Sector (wide front)' },
  { km: 250, labelPl: '250 km', labelEn: '250 km', descPl: 'Strategiczny (teatr działań)', descEn: 'Strategic (theater)' },
];

export function calculateRegionalBounds(
  bounds: OverlayBoundingBox,
  bufferKm: number = DEFAULT_REGIONAL_BUFFER_KM
): OverlayBoundingBox {
  const centerLat = (bounds.south + bounds.north) / 2;
  const centerLon = (bounds.west + bounds.east) / 2;

  // 1 degree latitude ≈ 111.13 km
  const latPadDeg = Math.max(0.12, bufferKm / 111.13);
  // 1 degree longitude at latitude phi ≈ 111.13 * cos(lat) km
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  const lonPadDeg = Math.max(0.12, bufferKm / (111.13 * Math.max(0.2, Math.abs(cosLat))));

  const south = Math.max(-85, Math.min(bounds.south, centerLat - latPadDeg));
  const north = Math.min(85, Math.max(bounds.north, centerLat + latPadDeg));
  const west = Math.max(-179.9, Math.min(bounds.west, centerLon - lonPadDeg));
  const east = Math.min(179.9, Math.max(bounds.east, centerLon + lonPadDeg));

  return {
    west: Number(west.toFixed(4)),
    south: Number(south.toFixed(4)),
    east: Number(east.toFixed(4)),
    north: Number(north.toFixed(4)),
  };
}

export function normalizeBoundingBox(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number }
): OverlayBoundingBox {
  let west = Math.min(a.lon, b.lon);
  let east = Math.max(a.lon, b.lon);
  let south = Math.min(a.lat, b.lat);
  let north = Math.max(a.lat, b.lat);

  if (east - west < MIN_SPAN_DEG) {
    const midLon = (west + east) / 2;
    west = midLon - MIN_SPAN_DEG / 2;
    east = midLon + MIN_SPAN_DEG / 2;
  }
  if (north - south < MIN_SPAN_DEG) {
    const midLat = (south + north) / 2;
    south = midLat - MIN_SPAN_DEG / 2;
    north = midLat + MIN_SPAN_DEG / 2;
  }

  return {
    west: Number(Math.max(-179.9, west).toFixed(5)),
    south: Number(Math.max(-85, south).toFixed(5)),
    east: Number(Math.min(179.9, east).toFixed(5)),
    north: Number(Math.min(85, north).toFixed(5)),
  };
}

export function isPointInsideBox(
  lat: number,
  lon: number,
  bounds: OverlayBoundingBox
): boolean {
  return (
    lon >= bounds.west &&
    lon <= bounds.east &&
    lat >= bounds.south &&
    lat <= bounds.north
  );
}

function buildUniformAxes(
  bounds: OverlayBoundingBox,
  rows: number,
  cols: number
): { latitudes: number[]; longitudes: number[] } {
  const latitudes: number[] = [];
  const longitudes: number[] = [];

  for (let r = 0; r < rows; r++) {
    const frac = rows === 1 ? 0.5 : r / (rows - 1);
    latitudes.push(Number((bounds.south + frac * (bounds.north - bounds.south)).toFixed(4)));
  }

  for (let c = 0; c < cols; c++) {
    const frac = cols === 1 ? 0.5 : c / (cols - 1);
    longitudes.push(Number((bounds.west + frac * (bounds.east - bounds.west)).toFixed(4)));
  }

  return { latitudes, longitudes };
}

interface OpenMeteoLocationPayload {
  hourly?: {
    time?: string[];
    temperature_2m?: Array<number | null>;
    cloud_cover?: Array<number | null>;
    precipitation?: Array<number | null>;
    wind_speed_10m?: Array<number | null>;
    wind_direction_10m?: Array<number | null>;
    surface_pressure?: Array<number | null>;
    visibility?: Array<number | null>;
  };
}

function readNum(arr: Array<number | null> | undefined, idx: number, fallback: number): number {
  const val = arr?.[idx];
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

/**
 * Fetches a 48-hour meteorological grid inside the user-drawn bounding box using
 * a single batched Open-Meteo Forecast API request (no API key required).
 */
export async function fetchOpenMeteoGrid(
  bounds: OverlayBoundingBox,
  signal?: AbortSignal
): Promise<WeatherGridSnapshot> {
  const lonSpan = Math.abs(bounds.east - bounds.west);
  const latSpan = Math.abs(bounds.north - bounds.south);
  const rows = latSpan > 2.0 ? 8 : latSpan > 1.0 ? 7 : 6;
  const cols = lonSpan > 2.5 ? 8 : lonSpan > 1.5 ? 7 : 6;

  const { latitudes, longitudes } = buildUniformAxes(bounds, rows, cols);

  const coordLats: number[] = [];
  const coordLons: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      coordLats.push(latitudes[r]);
      coordLons.push(longitudes[c]);
    }
  }

  const params = new URLSearchParams({
    latitude: coordLats.join(','),
    longitude: coordLons.join(','),
    hourly: [
      'temperature_2m',
      'cloud_cover',
      'precipitation',
      'wind_speed_10m',
      'wind_direction_10m',
      'surface_pressure',
      'visibility',
    ].join(','),
    forecast_hours: String(MAX_FORECAST_HOURS),
    wind_speed_unit: 'kmh',
    timezone: 'UTC',
  });

  const response = await fetch(`${OPEN_METEO_ENDPOINT}?${params.toString()}`, {
    method: 'GET',
    signal,
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }

  const rawJson = (await response.json()) as
    | OpenMeteoLocationPayload
    | OpenMeteoLocationPayload[];
  const points = Array.isArray(rawJson) ? rawJson : [rawJson];

  if (points.length === 0 || !points[0]?.hourly?.time?.length) {
    throw new Error('Open-Meteo returned an empty hourly grid.');
  }

  const timeList = points[0].hourly.time;
  const hourCount = Math.min(timeList.length, MAX_FORECAST_HOURS);
  const pointCount = rows * cols;
  const hours: WeatherGridHourlySlice[] = [];

  for (let h = 0; h < hourCount; h++) {
    const windSpeedKmh = new Array<number>(pointCount);
    const windDirectionDeg = new Array<number>(pointCount);
    const precipitationMm = new Array<number>(pointCount);
    const cloudCoverPct = new Array<number>(pointCount);
    const temperatureC = new Array<number>(pointCount);
    const surfacePressureHpa = new Array<number>(pointCount);
    const visibilityKm = new Array<number>(pointCount);

    for (let p = 0; p < pointCount; p++) {
      const hourly = points[p]?.hourly;
      windSpeedKmh[p] = readNum(hourly?.wind_speed_10m, h, 0);
      windDirectionDeg[p] = readNum(hourly?.wind_direction_10m, h, 0);
      precipitationMm[p] = Math.max(0, readNum(hourly?.precipitation, h, 0));
      cloudCoverPct[p] = Math.min(100, Math.max(0, readNum(hourly?.cloud_cover, h, 0)));
      temperatureC[p] = readNum(hourly?.temperature_2m, h, 10);
      surfacePressureHpa[p] = readNum(hourly?.surface_pressure, h, 1013);
      // Open-Meteo returns visibility in meters
      visibilityKm[p] = Math.max(0, readNum(hourly?.visibility, h, 24000) / 1000);
    }

    hours.push({
      timeIso: timeList[h],
      windSpeedKmh,
      windDirectionDeg,
      precipitationMm,
      cloudCoverPct,
      temperatureC,
      surfacePressureHpa,
      visibilityKm,
    });
  }

  return {
    providerId: 'open_meteo',
    bounds,
    rows,
    cols,
    latitudes,
    longitudes,
    hours,
    fetchedAtIso: new Date().toISOString(),
    fromCache: false,
  };
}

function bilinearScalar(
  values: number[],
  rows: number,
  cols: number,
  r0: number,
  r1: number,
  c0: number,
  c1: number,
  ty: number,
  tx: number
): number {
  const v00 = values[r0 * cols + c0] ?? 0;
  const v10 = values[r0 * cols + c1] ?? v00;
  const v01 = values[r1 * cols + c0] ?? v00;
  const v11 = values[r1 * cols + c1] ?? v00;
  const top = v00 + (v10 - v00) * tx;
  const bottom = v01 + (v11 - v01) * tx;
  return top + (bottom - top) * ty;
}

/**
 * Bilinearly samples weather parameters (with vector-component wind interpolation)
 * at any geographic point inside the snapshot bounding box.
 */
export function sampleWeatherGridAt(
  snapshot: WeatherGridSnapshot,
  hourIndex: number,
  lat: number,
  lon: number
): WeatherPointSample | null {
  const { bounds, rows, cols, hours } = snapshot;
  if (!hours.length || rows < 1 || cols < 1) return null;
  if (!isPointInsideBox(lat, lon, bounds)) return null;

  const clampedHour = Math.max(0, Math.min(hours.length - 1, hourIndex));
  const slice = hours[clampedHour];

  const lonSpan = Math.max(1e-6, bounds.east - bounds.west);
  const latSpan = Math.max(1e-6, bounds.north - bounds.south);

  const fx = Math.max(0, Math.min(1, (lon - bounds.west) / lonSpan)) * (cols - 1);
  const fy = Math.max(0, Math.min(1, (lat - bounds.south) / latSpan)) * (rows - 1);

  const c0 = Math.floor(fx);
  const c1 = Math.min(cols - 1, c0 + 1);
  const r0 = Math.floor(fy);
  const r1 = Math.min(rows - 1, r0 + 1);
  const tx = fx - c0;
  const ty = fy - r0;

  // Interpolate wind via u/v vector components (Open-Meteo wind_direction_10m is meteorological "coming from" azimuth)
  const idxList = [
    r0 * cols + c0,
    r0 * cols + c1,
    r1 * cols + c0,
    r1 * cols + c1,
  ];
  const weights = [
    (1 - tx) * (1 - ty),
    tx * (1 - ty),
    (1 - tx) * ty,
    tx * ty,
  ];

  let uSum = 0;
  let vSum = 0;
  for (let i = 0; i < 4; i++) {
    const idx = idxList[i];
    const spd = slice.windSpeedKmh[idx] ?? 0;
    const dirFromRad = ((slice.windDirectionDeg[idx] ?? 0) * Math.PI) / 180;
    // Meteorological wind direction is where wind blows FROM -> flow vector is +180 deg
    const u = -spd * Math.sin(dirFromRad);
    const v = -spd * Math.cos(dirFromRad);
    uSum += u * weights[i];
    vSum += v * weights[i];
  }

  const windSpeedKmh = Math.hypot(uSum, vSum);
  const flowAzimuthRad = Math.atan2(uSum, vSum);
  const windDirectionDeg =
    ((flowAzimuthRad * 180) / Math.PI + 180 + 360) % 360;

  return {
    lat,
    lon,
    windSpeedKmh,
    windDirectionDeg,
    precipitationMm: bilinearScalar(
      slice.precipitationMm,
      rows,
      cols,
      r0,
      r1,
      c0,
      c1,
      ty,
      tx
    ),
    cloudCoverPct: bilinearScalar(
      slice.cloudCoverPct,
      rows,
      cols,
      r0,
      r1,
      c0,
      c1,
      ty,
      tx
    ),
    temperatureC: bilinearScalar(
      slice.temperatureC,
      rows,
      cols,
      r0,
      r1,
      c0,
      c1,
      ty,
      tx
    ),
    surfacePressureHpa: bilinearScalar(
      slice.surfacePressureHpa,
      rows,
      cols,
      r0,
      r1,
      c0,
      c1,
      ty,
      tx
    ),
    visibilityKm: bilinearScalar(
      slice.visibilityKm,
      rows,
      cols,
      r0,
      r1,
      c0,
      c1,
      ty,
      tx
    ),
  };
}

export function formatCompassBearing(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

const KNOWN_LOCATIONS = [
  { name: 'Warszawa', lat: 52.2297, lon: 21.0122 },
  { name: 'Kraków', lat: 50.0647, lon: 19.9450 },
  { name: 'Wrocław', lat: 51.1079, lon: 17.0385 },
  { name: 'Łódź', lat: 51.7592, lon: 19.4560 },
  { name: 'Poznań', lat: 52.4064, lon: 16.9252 },
  { name: 'Gdańsk', lat: 54.3520, lon: 18.6466 },
  { name: 'Szczecin', lat: 53.4285, lon: 14.5528 },
  { name: 'Bydgoszcz', lat: 53.1235, lon: 18.0084 },
  { name: 'Lublin', lat: 51.2465, lon: 22.5684 },
  { name: 'Katowice', lat: 50.2649, lon: 19.0238 },
  { name: 'Białystok', lat: 53.1325, lon: 23.1688 },
  { name: 'Gdynia', lat: 54.5189, lon: 18.5305 },
  { name: 'Częstochowa', lat: 50.8118, lon: 19.1203 },
  { name: 'Radom', lat: 51.4027, lon: 21.1471 },
  { name: 'Toruń', lat: 53.0138, lon: 18.5984 },
  { name: 'Kielce', lat: 50.8661, lon: 20.6286 },
  { name: 'Rzeszów', lat: 50.0413, lon: 21.9990 },
  { name: 'Olsztyn', lat: 53.7784, lon: 20.4801 },
  { name: 'Zakopane', lat: 49.2992, lon: 19.9496 },
  { name: 'Beskidy', lat: 49.6833, lon: 19.0167 },
  { name: 'Tatry', lat: 49.2000, lon: 20.0000 },
  { name: 'Bieszczady', lat: 49.2000, lon: 22.5000 },
  { name: 'Mazury', lat: 53.8000, lon: 21.5000 },
];

export function getNearestLocationName(lat: number, lon: number): string {
  let closestName = '';
  let minDistanceSq = Infinity;
  for (const loc of KNOWN_LOCATIONS) {
    const dLat = loc.lat - lat;
    const dLon = loc.lon - lon;
    const distSq = dLat * dLat + dLon * dLon;
    if (distSq < minDistanceSq) {
      minDistanceSq = distSq;
      closestName = loc.name;
    }
  }
  // Roughly 1.5 deg ~ 150km radius
  if (minDistanceSq < 2.25 && closestName) {
    return closestName;
  }
  return `Obszar [${lat.toFixed(1)}, ${lon.toFixed(1)}]`;
}

