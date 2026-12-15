import type {
  CoordinateGridBuildParams,
  CoordinateGridBuildResult,
  GeoViewportBounds,
  GridEdgeTick,
  GridLineFeatureProps,
  GridSquareLabel,
  MgrsCoordinate,
  MgrsPrecisionMeters,
  UtmCoordinate,
} from './types';

// WGS84 Ellipsoid Constants
const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const UTM_K0 = 0.9996;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

// MGRS Latitude Band Letters from 80S to 84N (no I or O)
const LAT_BANDS = 'CDEFGHJKLMNPQRSTUVWX';

// 100km Square Column & Row Lettering Sets (repeating cycle of 6 zones)
const COL_SETS = ['ABCDEFGH', 'JKLMNPQR', 'STUVWXYZ'] as const;
const ROW_SETS = ['ABCDEFGHJKLMNPQRSTUV', 'FGHJKLMNPQRSTUVABCDE'] as const;

const MGRS_STEPS_DESC: MgrsPrecisionMeters[] = [
  100000, 10000, 1000, 100, 10, 1,
];

const MGRS_MIN_LAT = -80;
const MGRS_MAX_LAT = 84;
const MAX_LINES_PER_VIEWPORT = 120;

interface GzdCell {
  zoneNumber: number;
  bandLetter: string;
  gzd: string;
  lonMin: number;
  lonMax: number;
  latMin: number;
  latMax: number;
}

function clampLatForMgrs(lat: number): number {
  return Math.max(MGRS_MIN_LAT, Math.min(MGRS_MAX_LAT - 1e-7, lat));
}

function normalizeLon(lon: number): number {
  if (!Number.isFinite(lon)) return 0;
  let wrapped = ((lon + 180) % 360 + 360) % 360 - 180;
  if (wrapped === -180 && lon > 0) wrapped = 180;
  return wrapped;
}

export function getMgrsBandLetter(lat: number): string {
  const clamped = clampLatForMgrs(lat);
  if (clamped >= 72) return 'X';
  const index = Math.floor((clamped + 80) / 8);
  return LAT_BANDS[Math.max(0, Math.min(LAT_BANDS.length - 1, index))];
}

export function getUtmZoneNumber(lat: number, lon: number): number {
  const nLon = normalizeLon(lon);
  let zoneNumber = Math.floor((nLon + 180) / 6) + 1;
  if (zoneNumber < 1) zoneNumber = 1;
  if (zoneNumber > 60) zoneNumber = 60;

  // Norway southwest exception (32V extended west to 3E)
  if (lat >= 56 && lat < 64 && nLon >= 3 && nLon < 12) {
    zoneNumber = 32;
  }

  // Svalbard exceptions in band X (72N..84N)
  if (lat >= 72 && lat <= 84) {
    if (nLon >= 0 && nLon < 9) zoneNumber = 31;
    else if (nLon >= 9 && nLon < 21) zoneNumber = 33;
    else if (nLon >= 21 && nLon < 33) zoneNumber = 35;
    else if (nLon >= 33 && nLon < 42) zoneNumber = 37;
  }

  return zoneNumber;
}

/**
 * Forward WGS84 (lat, lon in decimal degrees) -> UTM meters.
 * Based on Snyder Map Projections 4th-order Transverse Mercator expansion.
 */
export function latLonToUtm(
  latInput: number,
  lonInput: number,
  forcedZoneNumber?: number
): UtmCoordinate {
  const lat = clampLatForMgrs(latInput);
  const lon = normalizeLon(lonInput);
  const bandLetter = getMgrsBandLetter(lat);
  const zoneNumber =
    forcedZoneNumber ?? getUtmZoneNumber(lat, lon);

  const phi = lat * DEG_TO_RAD;
  const lambda = lon * DEG_TO_RAD;
  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3;
  const lambda0 = lonOrigin * DEG_TO_RAD;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const t = tanPhi * tanPhi;
  const c = WGS84_EP2 * cosPhi * cosPhi;
  const a = cosPhi * (lambda - lambda0);

  const e4 = WGS84_E2 * WGS84_E2;
  const e6 = e4 * WGS84_E2;

  const m =
    WGS84_A *
    ((1 - WGS84_E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi -
      ((3 * WGS84_E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) *
        Math.sin(2 * phi) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) -
      ((35 * e6) / 3072) * Math.sin(6 * phi));

  const easting =
    UTM_K0 *
      n *
      (a +
        ((1 - t + c) * Math.pow(a, 3)) / 6 +
        ((5 - 18 * t + t * t + 72 * c - 58 * WGS84_EP2) * Math.pow(a, 5)) /
          120) +
    500000.0;

  let northing =
    UTM_K0 *
    (m +
      n *
        tanPhi *
        ((a * a) / 2 +
          ((5 - t + 9 * c + 4 * c * c) * Math.pow(a, 4)) / 24 +
          ((61 - 58 * t + t * t + 600 * c - 330 * WGS84_EP2) *
            Math.pow(a, 6)) /
            720));

  const hemisphere: 'N' | 'S' = lat >= 0 ? 'N' : 'S';
  if (lat < 0) {
    northing += 10000000.0;
  }

  return {
    zoneNumber,
    bandLetter,
    hemisphere,
    easting,
    northing,
  };
}

/**
 * Inverse UTM meters -> WGS84 (lat, lon in decimal degrees).
 */
export function utmToLatLon(
  zoneNumber: number,
  hemisphere: 'N' | 'S',
  easting: number,
  northing: number
): { lat: number; lon: number } {
  const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
  const x = easting - 500000.0;
  const y = hemisphere === 'S' ? northing - 10000000.0 : northing;

  const m = y / UTM_K0;
  const mu =
    m /
    (WGS84_A *
      (1 -
        WGS84_E2 / 4 -
        (3 * WGS84_E2 * WGS84_E2) / 64 -
        (5 * Math.pow(WGS84_E2, 3)) / 256));

  const e12 = e1 * e1;
  const e13 = e12 * e1;
  const e14 = e13 * e1;

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e13) / 32) * Math.sin(2 * mu) +
    ((21 * e12) / 16 - (55 * e14) / 32) * Math.sin(4 * mu) +
    ((151 * e13) / 96) * Math.sin(6 * mu) +
    ((1097 * e14) / 512) * Math.sin(8 * mu);

  const sinPhi1 = Math.sin(phi1);
  const cosPhi1 = Math.cos(phi1);
  const tanPhi1 = Math.tan(phi1);

  const n1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi1 * sinPhi1);
  const t1 = tanPhi1 * tanPhi1;
  const c1 = WGS84_EP2 * cosPhi1 * cosPhi1;
  const r1 =
    (WGS84_A * (1 - WGS84_E2)) /
    Math.pow(1 - WGS84_E2 * sinPhi1 * sinPhi1, 1.5);
  const d = x / (n1 * UTM_K0);

  const d2 = d * d;
  const d3 = d2 * d;
  const d4 = d3 * d;
  const d5 = d4 * d;
  const d6 = d5 * d;

  const latRad =
    phi1 -
    ((n1 * tanPhi1) / r1) *
      (d2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * WGS84_EP2) * d4) / 24 +
        ((61 +
          90 * t1 +
          298 * c1 +
          45 * t1 * t1 -
          252 * WGS84_EP2 -
          3 * c1 * c1) *
          d6) /
          720);

  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3;
  const lonRad =
    (d -
      ((1 + 2 * t1 + c1) * d3) / 6 +
      ((5 -
        2 * c1 +
        28 * t1 -
        3 * c1 * c1 +
        8 * WGS84_EP2 +
        24 * t1 * t1) *
        d5) /
        120) /
    cosPhi1;

  return {
    lat: latRad * RAD_TO_DEG,
    lon: lonOrigin + lonRad * RAD_TO_DEG,
  };
}

export function get100kSquareId(
  zoneNumber: number,
  easting: number,
  northing: number
): string {
  const setNumber = ((zoneNumber - 1) % 6) + 1;
  const colIdx = Math.floor(easting / 100000);
  const rowIdx = Math.floor(northing / 100000) % 20;

  const colSet = COL_SETS[(setNumber - 1) % 3];
  const rowSet = ROW_SETS[(setNumber - 1) % 2];

  // colIdx is normally 1..8 inside any standard 6-degree zone (166km..833km)
  const safeColIdx = ((colIdx - 1) % 8 + 8) % 8;
  const safeRowIdx = ((rowIdx % 20) + 20) % 20;

  return `${colSet[safeColIdx]}${rowSet[safeRowIdx]}`;
}

export function getMgrsPrecisionDigits(precisionM: MgrsPrecisionMeters): number {
  switch (precisionM) {
    case 100000:
      return 0;
    case 10000:
      return 1;
    case 1000:
      return 2;
    case 100:
      return 3;
    case 10:
      return 4;
    case 1:
    default:
      return 5;
  }
}

export function latLonToMgrs(
  lat: number,
  lon: number,
  precisionM: MgrsPrecisionMeters = 1
): MgrsCoordinate {
  const utm = latLonToUtm(lat, lon);
  const gzd = `${utm.zoneNumber}${utm.bandLetter}`;
  const squareId = get100kSquareId(utm.zoneNumber, utm.easting, utm.northing);
  const digits = getMgrsPrecisionDigits(precisionM);

  if (digits === 0) {
    return {
      zoneNumber: utm.zoneNumber,
      bandLetter: utm.bandLetter,
      gzd,
      squareId,
      easting: utm.easting,
      northing: utm.northing,
      precisionM,
      formatted: `${gzd} ${squareId}`,
    };
  }

  const modE = ((utm.easting % 100000) + 100000) % 100000;
  const modN = ((utm.northing % 100000) + 100000) % 100000;
  const eVal = Math.min(Math.pow(10, digits) - 1, Math.floor(modE / precisionM));
  const nVal = Math.min(Math.pow(10, digits) - 1, Math.floor(modN / precisionM));
  const eStr = String(eVal).padStart(digits, '0');
  const nStr = String(nVal).padStart(digits, '0');

  return {
    zoneNumber: utm.zoneNumber,
    bandLetter: utm.bandLetter,
    gzd,
    squareId,
    easting: utm.easting,
    northing: utm.northing,
    precisionM,
    formatted: `${gzd} ${squareId} ${eStr} ${nStr}`,
  };
}

export function formatMgrs(
  lat: number,
  lon: number,
  precisionM: MgrsPrecisionMeters = 1
): string {
  return latLonToMgrs(lat, lon, precisionM).formatted;
}

export function formatUtm(lat: number, lon: number): string {
  const utm = latLonToUtm(lat, lon);
  return `${utm.zoneNumber}${utm.hemisphere} ${Math.round(utm.easting)}E ${Math.round(utm.northing)}N`;
}

export function formatWgs84(lat: number, lon: number, decimals = 5): string {
  return `${lat.toFixed(decimals)}, ${lon.toFixed(decimals)}`;
}

/**
 * Selects automatic MGRS grid spacing from map zoom and viewport center latitude.
 * Reaches 1m tactical raster only at very close zoom (when 1m >= 26 px on screen).
 */
export function selectAutoMgrsStepMeters(
  zoom: number,
  centerLat: number
): MgrsPrecisionMeters {
  const safeLatRad = Math.max(-80, Math.min(84, centerLat)) * DEG_TO_RAD;
  const mpp =
    (156543.03392 * Math.max(0.15, Math.cos(safeLatRad))) /
    Math.pow(2, zoom);

  if (1 / mpp >= 26) {
    return 1;
  }

  for (const step of [10, 100, 1000, 10000, 100000] as const) {
    if (step / mpp >= 44) {
      return step;
    }
  }
  return 100000;
}

function getBandLatRange(bandIndex: number): [number, number] {
  const latMin = -80 + bandIndex * 8;
  const latMax = bandIndex === LAT_BANDS.length - 1 ? 84 : latMin + 8;
  return [latMin, latMax];
}

function getZoneCellsForBand(bandLetter: string, bandIndex: number): GzdCell[] {
  const [latMin, latMax] = getBandLatRange(bandIndex);
  const cells: GzdCell[] = [];

  for (let z = 1; z <= 60; z++) {
    let lonMin = (z - 1) * 6 - 180;
    let lonMax = lonMin + 6;

    // Norway exception in band V (56N..64N)
    if (bandLetter === 'V') {
      if (z === 31) lonMax = 3;
      else if (z === 32) lonMin = 3;
    }

    // Svalbard exceptions in band X (72N..84N)
    if (bandLetter === 'X') {
      if (z === 32 || z === 34 || z === 36) continue;
      if (z === 31) lonMax = 9;
      else if (z === 33) {
        lonMin = 9;
        lonMax = 21;
      } else if (z === 35) {
        lonMin = 21;
        lonMax = 33;
      } else if (z === 37) {
        lonMin = 33;
        lonMax = 42;
      }
    }

    cells.push({
      zoneNumber: z,
      bandLetter,
      gzd: `${z}${bandLetter}`,
      lonMin,
      lonMax,
      latMin,
      latMax,
    });
  }
  return cells;
}

function enumerateVisibleGzdCells(bounds: GeoViewportBounds): GzdCell[] {
  const west = Math.max(-180, bounds.west);
  const east = Math.min(180, bounds.east);
  const south = Math.max(MGRS_MIN_LAT, bounds.south);
  const north = Math.min(MGRS_MAX_LAT, bounds.north);
  if (west >= east || south >= north) return [];

  const cells: GzdCell[] = [];
  for (let bi = 0; bi < LAT_BANDS.length; bi++) {
    const [bLatMin, bLatMax] = getBandLatRange(bi);
    if (bLatMax <= south || bLatMin >= north) continue;
    const bandLetter = LAT_BANDS[bi];
    for (const cell of getZoneCellsForBand(bandLetter, bi)) {
      if (cell.lonMax <= west || cell.lonMin >= east) continue;
      cells.push(cell);
    }
  }
  return cells;
}

/**
 * Liang-Barsky 2D segment clipper against an axis-aligned [minX, minY, maxX, maxY] box.
 */
function clipSegmentToRect(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): [number, number, number, number] | null {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let t0 = 0;
  let t1 = 1;

  const checks: [number, number][] = [
    [-dx, x0 - minX],
    [dx, maxX - x0],
    [-dy, y0 - minY],
    [dy, maxY - y0],
  ];

  for (const [p, q] of checks) {
    if (p === 0) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }

  return [x0 + t0 * dx, y0 + t0 * dy, x0 + t1 * dx, y0 + t1 * dy];
}

function appendClippedPolyline(
  rawPoints: [number, number][],
  clipBox: { minX: number; minY: number; maxX: number; maxY: number },
  onSegment: (coords: [number, number][]) => void
): void {
  let currentRun: [number, number][] = [];

  for (let i = 0; i < rawPoints.length - 1; i++) {
    const [ax, ay] = rawPoints[i];
    const [bx, by] = rawPoints[i + 1];
    const clipped = clipSegmentToRect(
      ax,
      ay,
      bx,
      by,
      clipBox.minX,
      clipBox.minY,
      clipBox.maxX,
      clipBox.maxY
    );
    if (!clipped) {
      if (currentRun.length >= 2) {
        onSegment(currentRun);
      }
      currentRun = [];
      continue;
    }
    const [cx0, cy0, cx1, cy1] = clipped;
    if (currentRun.length === 0) {
      currentRun.push([cx0, cy0], [cx1, cy1]);
    } else {
      const last = currentRun[currentRun.length - 1];
      if (
        Math.abs(last[0] - cx0) < 1e-8 &&
        Math.abs(last[1] - cy0) < 1e-8
      ) {
        currentRun.push([cx1, cy1]);
      } else {
        if (currentRun.length >= 2) onSegment(currentRun);
        currentRun = [
          [cx0, cy0],
          [cx1, cy1],
        ];
      }
    }
  }

  if (currentRun.length >= 2) {
    onSegment(currentRun);
  }
}

function formatGridAxisLabel(
  valueM: number,
  stepM: MgrsPrecisionMeters
): string {
  if (stepM === 100000) {
    return `${Math.round(valueM / 1000)}km`;
  }
  const digits = getMgrsPrecisionDigits(stepM);
  const mod = ((Math.round(valueM) % 100000) + 100000) % 100000;
  const scaled = Math.floor(mod / stepM) % Math.pow(10, digits);
  return String(scaled).padStart(digits, '0');
}

function intersectScreenPolylineWithEdge(
  pts: Array<{ x: number; y: number }>,
  edge: 'top' | 'bottom' | 'left' | 'right',
  coordValue: number
): number | null {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (edge === 'top' || edge === 'bottom') {
      const minY = Math.min(a.y, b.y);
      const maxY = Math.max(a.y, b.y);
      if (coordValue >= minY && coordValue <= maxY && Math.abs(b.y - a.y) > 0.01) {
        const t = (coordValue - a.y) / (b.y - a.y);
        if (t >= 0 && t <= 1) {
          return a.x + t * (b.x - a.x);
        }
      }
    } else {
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      if (coordValue >= minX && coordValue <= maxX && Math.abs(b.x - a.x) > 0.01) {
        const t = (coordValue - a.x) / (b.x - a.x);
        if (t >= 0 && t <= 1) {
          return a.y + t * (b.y - a.y);
        }
      }
    }
  }
  return null;
}

/**
 * Generates viewport-clipped MGRS vector lines (GeoJSON LineStrings),
 * 4-edge marginalia coordinate ticks, and square identifier labels.
 * Zero network calls, zero static grid JSON files.
 */
export function buildMgrsViewportGrid(
  params: CoordinateGridBuildParams
): CoordinateGridBuildResult {
  const { bounds, zoom, centerLat, widthPx, heightPx, project } = params;
  const stepM = selectAutoMgrsStepMeters(zoom, centerLat);
  const features: GeoJSON.Feature<GeoJSON.LineString, GridLineFeatureProps>[] = [];
  const rawTicks: GridEdgeTick[] = [];
  const squareLabels: GridSquareLabel[] = [];

  const visibleCells = enumerateVisibleGzdCells(bounds);
  if (visibleCells.length === 0) {
    return {
      stepM,
      geoJson: { type: 'FeatureCollection', features: [] },
      edgeTicks: [],
      squareLabels: [],
    };
  }

  // 1. Always draw visible GZD cell borders cleanly
  for (const cell of visibleCells) {
    const cLonMin = Math.max(cell.lonMin, bounds.west - 0.5);
    const cLonMax = Math.min(cell.lonMax, bounds.east + 0.5);
    const cLatMin = Math.max(cell.latMin, bounds.south - 0.5);
    const cLatMax = Math.min(cell.latMax, bounds.north + 0.5);
    if (cLonMin >= cLonMax || cLatMin >= cLatMax) continue;

    // West meridian of cell if inside viewport
    if (cell.lonMin >= bounds.west - 0.1 && cell.lonMin <= bounds.east + 0.1) {
      features.push({
        type: 'Feature',
        properties: {
          kind: 'gzd',
          axis: 'gzd',
          gzd: cell.gzd,
          label: cell.gzd,
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [cell.lonMin, cLatMin],
            [cell.lonMin, cLatMax],
          ],
        },
      });
    }
    // South parallel of cell if inside viewport
    if (cell.latMin >= bounds.south - 0.1 && cell.latMin <= bounds.north + 0.1) {
      features.push({
        type: 'Feature',
        properties: {
          kind: 'gzd',
          axis: 'gzd',
          gzd: cell.gzd,
          label: cell.gzd,
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [cLonMin, cell.latMin],
            [cLonMax, cell.latMin],
          ],
        },
      });
    }

    // Add GZD label when cell is wide enough on screen
    const centerCellLon = (cLonMin + cLonMax) / 2;
    const centerCellLat = (cLatMin + cLatMax) / 2;
    const nwPx = project(cLonMin, cLatMax);
    const sePx = project(cLonMax, cLatMin);
    if (
      Math.abs(sePx.x - nwPx.x) >= 90 &&
      Math.abs(sePx.y - nwPx.y) >= 65 &&
      stepM >= 10000
    ) {
      const centerPx = project(centerCellLon, centerCellLat);
      if (
        centerPx.x > 64 &&
        centerPx.x < widthPx - 64 &&
        centerPx.y > 44 &&
        centerPx.y < heightPx - 56
      ) {
        squareLabels.push({
          id: `gzd-${cell.gzd}`,
          xPx: centerPx.x,
          yPx: centerPx.y,
          label: cell.gzd,
          kind: 'gzd',
        });
      }
    }
  }

  // Only generate inner UTM/MGRS lines when visible GZD cell count is reasonable
  const safeGridCells = visibleCells.slice(0, 12);
  let totalGeneratedLines = 0;

  for (const cell of safeGridCells) {
    if (totalGeneratedLines >= MAX_LINES_PER_VIEWPORT) break;

    const lonMin = Math.max(cell.lonMin, bounds.west);
    const lonMax = Math.min(cell.lonMax, bounds.east);
    const latMin = Math.max(cell.latMin, bounds.south);
    const latMax = Math.min(cell.latMax, bounds.north);
    if (lonMin >= lonMax || latMin >= latMax) continue;

    // Sample perimeter & center of clipped cell in cell's forced UTM zone
    let eMin = Infinity;
    let eMax = -Infinity;
    let nMin = Infinity;
    let nMax = -Infinity;
    const hemisphere: 'N' | 'S' = latMin + (latMax - latMin) / 2 >= 0 ? 'N' : 'S';

    const sampleGrid = 3;
    for (let ix = 0; ix <= sampleGrid; ix++) {
      for (let iy = 0; iy <= sampleGrid; iy++) {
        const sLon = lonMin + ((lonMax - lonMin) * ix) / sampleGrid;
        const sLat = latMin + ((latMax - latMin) * iy) / sampleGrid;
        const u = latLonToUtm(sLat, sLon, cell.zoneNumber);
        // Convert southern northing consistently if spanning equator
        const adjustedN =
          hemisphere === 'N' && sLat < 0
            ? u.northing - 10000000
            : hemisphere === 'S' && sLat >= 0
              ? u.northing + 10000000
              : u.northing;
        if (u.easting < eMin) eMin = u.easting;
        if (u.easting > eMax) eMax = u.easting;
        if (adjustedN < nMin) nMin = adjustedN;
        if (adjustedN > nMax) nMax = adjustedN;
      }
    }

    // Slight padding so tilted UTM grid lines reach viewport corners cleanly
    const pad = stepM;
    const startE = Math.floor((eMin - pad) / stepM) * stepM;
    const endE = Math.ceil((eMax + pad) / stepM) * stepM;
    const startN = Math.floor((nMin - pad) / stepM) * stepM;
    const endN = Math.ceil((nMax + pad) / stepM) * stepM;

    const eCount = Math.floor((endE - startE) / stepM) + 1;
    const nCount = Math.floor((endN - startN) / stepM) + 1;

    // Determine hierarchical step for major emphasis lines
    const majorDivisor =
      stepM >= 100000
        ? 100000
        : stepM >= 10000
          ? 100000
          : stepM * 10;

    // Clip against slightly expanded geographic box for smooth border contact
    const clipBox = {
      minX: cell.lonMin,
      minY: cell.latMin,
      maxX: cell.lonMax,
      maxY: cell.latMax,
    };
    const clipSpanLon = bounds.east - bounds.west;
    const clipSpanLat = bounds.north - bounds.south;
    const viewClipBox = {
      minX: Math.max(clipBox.minX, bounds.west - clipSpanLon * 0.08),
      minY: Math.max(clipBox.minY, bounds.south - clipSpanLat * 0.08),
      maxX: Math.min(clipBox.maxX, bounds.east + clipSpanLon * 0.08),
      maxY: Math.min(clipBox.maxY, bounds.north + clipSpanLat * 0.08),
    };

    const sampleSteps = stepM >= 10000 ? 6 : 2;

    if (eCount <= 70 && totalGeneratedLines < MAX_LINES_PER_VIEWPORT) {
      for (let e = startE; e <= endE; e += stepM) {
        if (totalGeneratedLines >= MAX_LINES_PER_VIEWPORT) break;
        const rawPts: [number, number][] = [];
        for (let i = 0; i <= sampleSteps; i++) {
          const n = startN + ((endN - startN) * i) / sampleSteps;
          const geo = utmToLatLon(cell.zoneNumber, hemisphere, e, n);
          rawPts.push([geo.lon, geo.lat]);
        }
        const label = formatGridAxisLabel(e, stepM);
        const isMajor = Math.round(e) % majorDivisor === 0;

        appendClippedPolyline(rawPts, viewClipBox, (coords) => {
          totalGeneratedLines++;
          features.push({
            type: 'Feature',
            properties: {
              kind: isMajor ? 'major' : 'minor',
              axis: 'easting',
              gzd: cell.gzd,
              label,
            },
            geometry: {
              type: 'LineString',
              coordinates: coords,
            },
          });

          const screenPts = coords.map(([lon, lat]) => project(lon, lat));
          const topX = intersectScreenPolylineWithEdge(screenPts, 'top', 4);
          if (topX !== null) {
            rawTicks.push({
              id: `t-e-${cell.gzd}-${e}`,
              side: 'top',
              posPx: topX,
              label,
              kind: isMajor ? 'major' : 'minor',
              valueM: e,
            });
          }
          const botX = intersectScreenPolylineWithEdge(
            screenPts,
            'bottom',
            heightPx - 4
          );
          if (botX !== null) {
            rawTicks.push({
              id: `b-e-${cell.gzd}-${e}`,
              side: 'bottom',
              posPx: botX,
              label,
              kind: isMajor ? 'major' : 'minor',
              valueM: e,
            });
          }
        });
      }
    }

    if (nCount <= 70 && totalGeneratedLines < MAX_LINES_PER_VIEWPORT) {
      for (let n = startN; n <= endN; n += stepM) {
        if (totalGeneratedLines >= MAX_LINES_PER_VIEWPORT) break;
        const rawPts: [number, number][] = [];
        for (let i = 0; i <= sampleSteps; i++) {
          const e = startE + ((endE - startE) * i) / sampleSteps;
          const geo = utmToLatLon(cell.zoneNumber, hemisphere, e, n);
          rawPts.push([geo.lon, geo.lat]);
        }
        const label = formatGridAxisLabel(n, stepM);
        const isMajor = Math.round(n) % majorDivisor === 0;

        appendClippedPolyline(rawPts, viewClipBox, (coords) => {
          totalGeneratedLines++;
          features.push({
            type: 'Feature',
            properties: {
              kind: isMajor ? 'major' : 'minor',
              axis: 'northing',
              gzd: cell.gzd,
              label,
            },
            geometry: {
              type: 'LineString',
              coordinates: coords,
            },
          });

          const screenPts = coords.map(([lon, lat]) => project(lon, lat));
          const leftY = intersectScreenPolylineWithEdge(screenPts, 'left', 4);
          if (leftY !== null) {
            rawTicks.push({
              id: `l-n-${cell.gzd}-${n}`,
              side: 'left',
              posPx: leftY,
              label,
              kind: isMajor ? 'major' : 'minor',
              valueM: n,
            });
          }
          const rightY = intersectScreenPolylineWithEdge(
            screenPts,
            'right',
            widthPx - 4
          );
          if (rightY !== null) {
            rawTicks.push({
              id: `r-n-${cell.gzd}-${n}`,
              side: 'right',
              posPx: rightY,
              label,
              kind: isMajor ? 'major' : 'minor',
              valueM: n,
            });
          }
        });
      }
    }

    // 100km square labels when zoomed into tactical scale (10km / 1km)
    if (stepM <= 10000 && stepM >= 1000 && safeGridCells.length <= 4) {
      const sqStartE = Math.floor(eMin / 100000) * 100000;
      const sqStartN = Math.floor(nMin / 100000) * 100000;
      let sqAdded = 0;
      for (let se = sqStartE; se <= eMax && sqAdded < 6; se += 100000) {
        for (let sn = sqStartN; sn <= nMax && sqAdded < 6; sn += 100000) {
          const intEMin = Math.max(se, eMin);
          const intEMax = Math.min(se + 100000, eMax);
          const intNMin = Math.max(sn, nMin);
          const intNMax = Math.min(sn + 100000, nMax);
          if (intEMin >= intEMax || intNMin >= intNMax) continue;
          const midE = (intEMin + intEMax) / 2;
          const midN = (intNMin + intNMax) / 2;
          const geo = utmToLatLon(cell.zoneNumber, hemisphere, midE, midN);
          if (
            geo.lon >= viewClipBox.minX &&
            geo.lon <= viewClipBox.maxX &&
            geo.lat >= viewClipBox.minY &&
            geo.lat <= viewClipBox.maxY
          ) {
            const px = project(geo.lon, geo.lat);
            if (
              px.x > 70 &&
              px.x < widthPx - 70 &&
              px.y > 46 &&
              px.y < heightPx - 64
            ) {
              const sqId = get100kSquareId(cell.zoneNumber, se + 10, sn + 10);
              squareLabels.push({
                id: `sq-${cell.gzd}-${sqId}-${se}-${sn}`,
                xPx: px.x,
                yPx: px.y,
                label: `${cell.gzd} ${sqId}`,
                kind: 'square',
              });
              sqAdded++;
            }
          }
        }
      }
    }
  }

  // Filter & space edge ticks so labels never overlap each other or HUD corners
  const edgeTicks: GridEdgeTick[] = [];
  const sides: Array<'top' | 'bottom' | 'left' | 'right'> = [
    'top',
    'bottom',
    'left',
    'right',
  ];

  for (const side of sides) {
    const isHorizontal = side === 'top' || side === 'bottom';
    const minPos = isHorizontal ? 54 : 52;
    const maxPos = isHorizontal
      ? Math.max(minPos, widthPx - (side === 'top' ? 128 : 54))
      : Math.max(minPos, heightPx - (side === 'left' ? 68 : 48));
    const minGapPx = isHorizontal ? 50 : 28;

    const candidates = rawTicks
      .filter((t) => t.side === side && t.posPx >= minPos && t.posPx <= maxPos)
      .sort((a, b) => a.posPx - b.posPx);

    let lastPos = -Infinity;
    for (const cand of candidates) {
      if (cand.posPx - lastPos >= minGapPx) {
        edgeTicks.push(cand);
        lastPos = cand.posPx;
      }
    }
  }

  return {
    stepM,
    geoJson: {
      type: 'FeatureCollection',
      features,
    },
    edgeTicks,
    squareLabels,
  };
}
