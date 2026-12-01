import type { ElevationProvider } from '@/lib/elevation/elevationProvider';
import type {
  ElevationSourceMode,
  LosProfileResult,
  LosSamplePoint,
  VisibilityConfig,
  ViewshedRayResult,
  ViewshedResult,
} from '@/lib/types/domain';

const EARTH_RADIUS_M = 6371000;
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function destinationPoint(
  lat: number,
  lon: number,
  distanceM: number,
  azimuthDeg: number
): [number, number] {
  const latRad = lat * DEG_TO_RAD;
  const lonRad = lon * DEG_TO_RAD;
  const bearing = azimuthDeg * DEG_TO_RAD;
  const angularDist = distanceM / EARTH_RADIUS_M;

  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinAng = Math.sin(angularDist);
  const cosAng = Math.cos(angularDist);

  const destLat = Math.asin(sinLat * cosAng + cosLat * sinAng * Math.cos(bearing));
  const destLon =
    lonRad +
    Math.atan2(
      Math.sin(bearing) * sinAng * cosLat,
      cosAng - sinLat * Math.sin(destLat)
    );

  return [destLat * RAD_TO_DEG, destLon * RAD_TO_DEG];
}

export function haversineDistanceM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const dLat = (lat2 - lat1) * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * DEG_TO_RAD) *
      Math.cos(lat2 * DEG_TO_RAD) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function bearingDeg(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const phi1 = lat1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const dLon = (lon2 - lon1) * DEG_TO_RAD;
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  return ((Math.atan2(y, x) * RAD_TO_DEG) + 360) % 360;
}

/**
 * Standard optical/radio refraction adjusted earth curvature drop in meters at distance d.
 */
function earthCurvatureDropM(distanceM: number): number {
  const effectiveRadius = EARTH_RADIUS_M * (4 / 3);
  return (distanceM * distanceM) / (2 * effectiveRadius);
}

export function computeEffectiveObserverHeightM(
  groundElevationM: number,
  humanHeightM: number,
  postureOffsetM: number
): number {
  // Clamp minimum eye clearance to 0.2m above ground so lying down never goes underground
  const aboveGround = Math.max(0.2, humanHeightM + postureOffsetM);
  return groundElevationM + aboveGround;
}

export async function computeLineOfSightProfile(
  provider: ElevationProvider,
  params: {
    fromLat: number;
    fromLon: number;
    toLat: number;
    toLon: number;
    humanHeightM: number;
    postureOffsetM: number;
    targetHeightM: number;
    earthCurvature: boolean;
    sampleCount?: number;
  }
): Promise<LosProfileResult> {
  const distanceM = haversineDistanceM(
    params.fromLat,
    params.fromLon,
    params.toLat,
    params.toLon
  );
  const azimuthDeg = bearingDeg(
    params.fromLat,
    params.fromLon,
    params.toLat,
    params.toLon
  );

  const midLat = (params.fromLat + params.toLat) / 2;
  const midLon = (params.fromLon + params.toLon) / 2;
  const prefetchedMode = await provider.prefetchArea(
    midLat,
    midLon,
    Math.max(500, distanceM / 2 + 250)
  );

  const count = Math.max(24, Math.min(120, params.sampleCount ?? 64));
  const originSample = provider.getElevationSync(params.fromLat, params.fromLon);
  const targetSample = provider.getElevationSync(params.toLat, params.toLon);

  const observerTotalM = computeEffectiveObserverHeightM(
    originSample.elevationM,
    params.humanHeightM,
    params.postureOffsetM
  );
  const targetDrop = params.earthCurvature ? earthCurvatureDropM(distanceM) : 0;
  const targetTotalM = targetSample.elevationM - targetDrop + params.targetHeightM;

  const samples: LosSamplePoint[] = [];
  let isClear = true;
  let firstObstructionDistanceM: number | null = null;
  let maxClearanceDeficitM = 0;
  let resolvedSource: ElevationSourceMode = prefetchedMode;

  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const d = t * distanceM;
    const [lat, lon] =
      i === 0
        ? [params.fromLat, params.fromLon]
        : i === count
          ? [params.toLat, params.toLon]
          : destinationPoint(params.fromLat, params.fromLon, d, azimuthDeg);

    const elevSample = provider.getElevationSync(lat, lon);
    if (elevSample.source === 'synthetic_fallback') {
      resolvedSource = 'synthetic_fallback';
    }

    const drop = params.earthCurvature ? earthCurvatureDropM(d) : 0;
    const effectiveTerrainM = elevSample.elevationM - drop;
    const losHeightM = observerTotalM + (targetTotalM - observerTotalM) * t;

    // Endpoints themselves are observer & target positions
    const blocked = i > 0 && i < count && effectiveTerrainM > losHeightM;
    if (blocked) {
      isClear = false;
      const deficit = effectiveTerrainM - losHeightM;
      if (deficit > maxClearanceDeficitM) {
        maxClearanceDeficitM = deficit;
      }
      if (firstObstructionDistanceM === null) {
        firstObstructionDistanceM = Math.round(d);
      }
    }

    samples.push({
      distanceM: Math.round(d),
      lat,
      lon,
      terrainM: Math.round(elevSample.elevationM * 10) / 10,
      effectiveTerrainM: Math.round(effectiveTerrainM * 10) / 10,
      losHeightM: Math.round(losHeightM * 10) / 10,
      visible: !blocked,
    });
  }

  return {
    fromLat: params.fromLat,
    fromLon: params.fromLon,
    toLat: params.toLat,
    toLon: params.toLon,
    distanceM: Math.round(distanceM),
    azimuthDeg: Math.round(azimuthDeg * 10) / 10,
    observerTotalM: Math.round(observerTotalM * 10) / 10,
    targetTotalM: Math.round(targetTotalM * 10) / 10,
    isClear,
    firstObstructionDistanceM,
    maxClearanceDeficitM: Math.round(maxClearanceDeficitM * 10) / 10,
    elevationSource: resolvedSource,
    samples,
  };
}

function yieldFrame(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function computeViewshed(
  provider: ElevationProvider,
  config: VisibilityConfig,
  onProgress?: (percent: number) => void,
  signal?: AbortSignal
): Promise<ViewshedResult> {
  const started = performance.now();
  const prefetchedMode = await provider.prefetchArea(
    config.observerLat,
    config.observerLon,
    config.radiusM
  );

  if (signal?.aborted) {
    throw new DOMException('Viewshed calculation aborted', 'AbortError');
  }

  const originSample = provider.getElevationSync(
    config.observerLat,
    config.observerLon
  );
  const observerTotalM = computeEffectiveObserverHeightM(
    originSample.elevationM,
    config.observerHumanHeightM,
    config.postureOffsetM
  );

  const isFullCircle = config.sectorAngleDeg >= 360;
  const totalAngle = isFullCircle ? 360 : Math.max(15, Math.min(359, config.sectorAngleDeg));
  const rayCount = Math.max(
    18,
    Math.min(180, isFullCircle ? config.rayCount : Math.ceil((config.rayCount * totalAngle) / 360) + 2)
  );
  const samplesPerRay = Math.max(20, Math.min(80, config.samplesPerRay));

  const startAzimuth = isFullCircle
    ? 0
    : config.azimuthDeg - totalAngle / 2;
  const stepAzimuth = isFullCircle ? 360 / rayCount : totalAngle / Math.max(1, rayCount - 1);

  const rays: ViewshedRayResult[] = [];
  const visibleFeatures: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
  let visibleCells = 0;
  let totalCells = 0;
  let resolvedSource: ElevationSourceMode = prefetchedMode;

  const halfStepDeg = stepAzimuth / 2;

  for (let r = 0; r < rayCount; r++) {
    if (signal?.aborted) {
      throw new DOMException('Viewshed calculation aborted', 'AbortError');
    }

    const az = ((startAzimuth + r * stepAzimuth) % 360 + 360) % 360;
    let maxSlope = -Infinity;
    const visibleSegments: Array<[number, number]> = [];
    let segStart: number | null = null;
    let prevDist = 0;
    let maxVisibleDistanceM = 0;

    for (let s = 1; s <= samplesPerRay; s++) {
      const dist = (s / samplesPerRay) * config.radiusM;
      const [lat, lon] = destinationPoint(
        config.observerLat,
        config.observerLon,
        dist,
        az
      );
      const elevSample = provider.getElevationSync(lat, lon);
      if (elevSample.source === 'synthetic_fallback') {
        resolvedSource = 'synthetic_fallback';
      }

      const drop = config.earthCurvature ? earthCurvatureDropM(dist) : 0;
      const groundEffective = elevSample.elevationM - drop;

      // Slope from observer eye to ground point vs slope to target tip above ground
      const targetTipSlope =
        (groundEffective + config.targetHeightM - observerTotalM) / dist;
      const groundSlope = (groundEffective - observerTotalM) / dist;

      const isVisible = targetTipSlope >= maxSlope;
      if (groundSlope > maxSlope) {
        maxSlope = groundSlope;
      }

      totalCells++;
      if (isVisible) {
        visibleCells++;
        maxVisibleDistanceM = dist;
        if (segStart === null) {
          segStart = prevDist;
        }
      } else if (segStart !== null) {
        visibleSegments.push([segStart, prevDist]);
        segStart = null;
      }

      prevDist = dist;
    }

    if (segStart !== null) {
      visibleSegments.push([segStart, config.radiusM]);
    }

    const [endLat, endLon] = destinationPoint(
      config.observerLat,
      config.observerLon,
      config.radiusM,
      az
    );

    rays.push({
      azimuthDeg: az,
      maxVisibleDistanceM: Math.round(maxVisibleDistanceM),
      visibleSegments,
      endLat,
      endLon,
    });

    // Build crisp 2D wedge polygons for each contiguous visible band along this ray
    const azLeft = az - halfStepDeg;
    const azRight = az + halfStepDeg;

    for (const [d0, d1] of visibleSegments) {
      if (d1 - d0 < 1) continue;
      if (d0 <= 1) {
        const [p1Lat, p1Lon] = destinationPoint(
          config.observerLat,
          config.observerLon,
          d1,
          azLeft
        );
        const [p2Lat, p2Lon] = destinationPoint(
          config.observerLat,
          config.observerLon,
          d1,
          azRight
        );
        visibleFeatures.push({
          type: 'Feature',
          properties: { band: 'primary' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [config.observerLon, config.observerLat],
                [p1Lon, p1Lat],
                [p2Lon, p2Lat],
                [config.observerLon, config.observerLat],
              ],
            ],
          },
        });
      } else {
        const [aLat, aLon] = destinationPoint(config.observerLat, config.observerLon, d0, azLeft);
        const [bLat, bLon] = destinationPoint(config.observerLat, config.observerLon, d1, azLeft);
        const [cLat, cLon] = destinationPoint(config.observerLat, config.observerLon, d1, azRight);
        const [dLat, dLon] = destinationPoint(config.observerLat, config.observerLon, d0, azRight);
        visibleFeatures.push({
          type: 'Feature',
          properties: { band: 'secondary' },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [aLon, aLat],
                [bLon, bLat],
                [cLon, cLat],
                [dLon, dLat],
                [aLon, aLat],
              ],
            ],
          },
        });
      }
    }

    // Yield periodically to keep UI responsive
    if (r % 18 === 17) {
      onProgress?.(Math.round(((r + 1) / rayCount) * 100));
      await yieldFrame();
    }
  }

  onProgress?.(100);

  // Build sector perimeter outline GeoJSON
  const outlineCoords: Array<[number, number]> = [];
  if (!isFullCircle) {
    outlineCoords.push([config.observerLon, config.observerLat]);
  }
  const perimeterSteps = Math.max(36, rayCount);
  for (let i = 0; i <= perimeterSteps; i++) {
    const az = startAzimuth + (i / perimeterSteps) * totalAngle;
    const [lat, lon] = destinationPoint(
      config.observerLat,
      config.observerLon,
      config.radiusM,
      az
    );
    outlineCoords.push([lon, lat]);
  }
  if (!isFullCircle) {
    outlineCoords.push([config.observerLon, config.observerLat]);
  }

  const sectorOutlineGeoJson: GeoJSON.FeatureCollection = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { role: 'perimeter' },
        geometry: {
          type: 'LineString',
          coordinates: outlineCoords,
        },
      },
    ],
  };

  return {
    observerLat: config.observerLat,
    observerLon: config.observerLon,
    observerTotalM: Math.round(observerTotalM * 10) / 10,
    radiusM: config.radiusM,
    computedAt: new Date().toISOString(),
    durationMs: Math.round(performance.now() - started),
    elevationSource: resolvedSource,
    visibleAreaPercent:
      totalCells > 0 ? Math.round((visibleCells / totalCells) * 1000) / 10 : 0,
    rays,
    visiblePolygonGeoJson: {
      type: 'FeatureCollection',
      features: visibleFeatures,
    },
    sectorOutlineGeoJson,
  };
}
