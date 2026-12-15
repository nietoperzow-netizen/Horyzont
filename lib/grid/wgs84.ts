import {
  filterEdgeTicks,
  intersectScreenPolylineWithEdge,
} from './gridGeometry';
import type {
  CoordinateGridBuildParams,
  CoordinateGridBuildResult,
  GridEdgeTick,
  GridLineFeatureProps,
} from './types';

const WGS84_STEPS_DESC: readonly number[] = [
  30, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01, 0.005, 0.002, 0.001,
  0.0005, 0.0002, 0.0001, 0.00005, 0.00001,
];

const MAX_LINES_PER_AXIS = 45;

export function selectAutoWgs84StepDeg(
  zoom: number,
  centerLat: number
): number {
  const lonDegPerPx = 360 / (256 * Math.pow(2, zoom));
  const cosLat = Math.max(0.15, Math.cos((centerLat * Math.PI) / 180));
  const latDegPerPx = lonDegPerPx * cosLat;

  // Fine 0.00001° (~1.1 m) graticule only at extreme close-up zoom
  if (0.00001 / latDegPerPx >= 24) {
    return 0.00001;
  }

  for (let i = WGS84_STEPS_DESC.length - 2; i >= 0; i--) {
    const step = WGS84_STEPS_DESC[i];
    if (step / lonDegPerPx >= 56 && step / latDegPerPx >= 42) {
      return step;
    }
  }
  return 30;
}

function getStepDecimals(stepDeg: number): number {
  if (stepDeg >= 1) return 0;
  if (stepDeg >= 0.1) return 1;
  if (stepDeg >= 0.01) return 2;
  if (stepDeg >= 0.001) return 3;
  if (stepDeg >= 0.0001) return 4;
  return 5;
}

export function formatWgs84StepLabel(stepDeg: number): string {
  const decimals = getStepDecimals(stepDeg);
  return `${stepDeg.toFixed(decimals)}°`;
}

function formatWgs84AxisTick(
  val: number,
  axis: 'lat' | 'lon',
  decimals: number
): string {
  const clean = Math.abs(val) < 1e-9 ? 0 : val;
  const suffix =
    clean === 0
      ? ''
      : axis === 'lat'
        ? clean > 0
          ? 'N'
          : 'S'
        : clean > 0
          ? 'E'
          : 'W';
  return `${Math.abs(clean).toFixed(decimals)}°${suffix}`;
}

export function formatWgs84Dms(lat: number, lon: number): string {
  const toDms = (deg: number, posHem: string, negHem: string) => {
    const hem = deg >= 0 ? posHem : negHem;
    const abs = Math.abs(deg);
    const d = Math.floor(abs);
    const minFloat = (abs - d) * 60;
    const m = Math.floor(minFloat);
    const s = (minFloat - m) * 60;
    return `${d}°${String(m).padStart(2, '0')}'${s.toFixed(1).padStart(4, '0')}"${hem}`;
  };
  return `${toDms(lat, 'N', 'S')} ${toDms(lon, 'E', 'W')}`;
}

/**
 * Generates viewport-bounded WGS84 geographic graticule lines (parallels & meridians)
 * with 4-edge marginalia coordinate labels down to ~1 m (0.00001°) at extreme zoom.
 */
export function buildWgs84ViewportGrid(
  params: CoordinateGridBuildParams
): CoordinateGridBuildResult {
  const { bounds, zoom, centerLat, widthPx, heightPx, project } = params;
  const stepDeg = selectAutoWgs84StepDeg(zoom, centerLat);
  const decimals = getStepDecimals(stepDeg);
  const stepLabel = formatWgs84StepLabel(stepDeg);
  const approxStepM = Math.max(1, Math.round(stepDeg * 111320));

  const features: GeoJSON.Feature<GeoJSON.LineString, GridLineFeatureProps>[] = [];
  const rawTicks: GridEdgeTick[] = [];

  const west = Math.max(-180, bounds.west);
  const east = Math.min(180, bounds.east);
  const south = Math.max(-85, bounds.south);
  const north = Math.min(85, bounds.north);

  if (west >= east || south >= north) {
    return {
      stepM: approxStepM,
      stepLabel,
      primaryZoneLabel: 'WGS84',
      geoJson: { type: 'FeatureCollection', features: [] },
      edgeTicks: [],
      squareLabels: [],
    };
  }

  const startLonIdx = Math.ceil(west / stepDeg);
  const endLonIdx = Math.floor(east / stepDeg);
  const startLatIdx = Math.ceil(south / stepDeg);
  const endLatIdx = Math.floor(north / stepDeg);

  // Meridians (constant longitude)
  const lonCount = endLonIdx - startLonIdx + 1;
  const lonStride = lonCount > MAX_LINES_PER_AXIS ? Math.ceil(lonCount / MAX_LINES_PER_AXIS) : 1;

  for (let idx = startLonIdx; idx <= endLonIdx; idx += lonStride) {
    const lon = Number((idx * stepDeg).toFixed(7));
    if (lon < -180 || lon > 180) continue;

    const isPrime = Math.abs(lon) < 1e-8 || Math.abs(Math.abs(lon) - 180) < 1e-8;
    const isMajor = isPrime || idx % 5 === 0;
    const kind: 'gzd' | 'major' | 'minor' = isPrime
      ? 'gzd'
      : isMajor
        ? 'major'
        : 'minor';
    const label = formatWgs84AxisTick(lon, 'lon', decimals);

    const coords: [number, number][] = [
      [lon, south],
      [lon, north],
    ];

    features.push({
      type: 'Feature',
      properties: {
        kind,
        axis: 'lon',
        gzd: 'WGS84',
        label,
      },
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
    });

    const screenPts = coords.map(([lo, la]) => project(lo, la));
    const topX = intersectScreenPolylineWithEdge(screenPts, 'top', 4);
    if (topX !== null) {
      rawTicks.push({
        id: `wgs-t-${idx}`,
        side: 'top',
        posPx: topX,
        label,
        kind,
        valueM: lon,
      });
    }
    const botX = intersectScreenPolylineWithEdge(
      screenPts,
      'bottom',
      heightPx - 4
    );
    if (botX !== null) {
      rawTicks.push({
        id: `wgs-b-${idx}`,
        side: 'bottom',
        posPx: botX,
        label,
        kind,
        valueM: lon,
      });
    }
  }

  // Parallels (constant latitude)
  const latCount = endLatIdx - startLatIdx + 1;
  const latStride = latCount > MAX_LINES_PER_AXIS ? Math.ceil(latCount / MAX_LINES_PER_AXIS) : 1;

  for (let idx = startLatIdx; idx <= endLatIdx; idx += latStride) {
    const lat = Number((idx * stepDeg).toFixed(7));
    if (lat < -85 || lat > 85) continue;

    const isEquator = Math.abs(lat) < 1e-8;
    const isMajor = isEquator || idx % 5 === 0;
    const kind: 'gzd' | 'major' | 'minor' = isEquator
      ? 'gzd'
      : isMajor
        ? 'major'
        : 'minor';
    const label = formatWgs84AxisTick(lat, 'lat', decimals);

    const coords: [number, number][] = [
      [west, lat],
      [east, lat],
    ];

    features.push({
      type: 'Feature',
      properties: {
        kind,
        axis: 'lat',
        gzd: 'WGS84',
        label,
      },
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
    });

    const screenPts = coords.map(([lo, la]) => project(lo, la));
    const leftY = intersectScreenPolylineWithEdge(screenPts, 'left', 4);
    if (leftY !== null) {
      rawTicks.push({
        id: `wgs-l-${idx}`,
        side: 'left',
        posPx: leftY,
        label,
        kind,
        valueM: lat,
      });
    }
    const rightY = intersectScreenPolylineWithEdge(
      screenPts,
      'right',
      widthPx - 4
    );
    if (rightY !== null) {
      rawTicks.push({
        id: `wgs-r-${idx}`,
        side: 'right',
        posPx: rightY,
        label,
        kind,
        valueM: lat,
      });
    }
  }

  return {
    stepM: approxStepM,
    stepLabel,
    primaryZoneLabel: 'WGS84',
    geoJson: {
      type: 'FeatureCollection',
      features,
    },
    edgeTicks: filterEdgeTicks(rawTicks, widthPx, heightPx, 78, 28),
    squareLabels: [],
  };
}
