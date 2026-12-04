/**
 * Bézier curve fitting and sampling helpers for smooth curved tactical arrows and geometry.
 */

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Calculates metric great-circle distance between two geographic coordinates in meters.
 */
export function haversineDistanceM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Generates an array of closed coordinate points forming a geodetic circle on the map.
 */
export function generateGeodeticCircle(
  centerLon: number,
  centerLat: number,
  radiusMeters: number,
  steps = 36
): number[][] {
  const ring: number[][] = [];
  const latRad = (centerLat * Math.PI) / 180;
  const metersPerLatDeg = 111320;
  const metersPerLonDeg = Math.max(10, 111320 * Math.cos(latRad));

  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * 2 * Math.PI;
    const dLat = (radiusMeters * Math.sin(theta)) / metersPerLatDeg;
    const dLon = (radiusMeters * Math.cos(theta)) / metersPerLonDeg;
    ring.push([
      Number((centerLon + dLon).toFixed(6)),
      Number((centerLat + dLat).toFixed(6)),
    ]);
  }
  return ring;
}

/**
 * Evaluates cubic Bézier curve at parameter t in [0, 1].
 */
export function evaluateCubicBezier(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  t: number
): Point2D {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

/**
 * Fits a 4-point cubic Bézier curve (P0, P1, P2, P3) through an arbitrary set of stroke points.
 * Uses exact linear system inversion sampled at 1/3 and 2/3 of chord length.
 */
export function fitCubicBezierControlPoints(
  rawPoints: Array<{ x: number; y: number }>
): [Point2D, Point2D, Point2D, Point2D] {
  if (rawPoints.length === 0) {
    return [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
  }
  if (rawPoints.length === 1) {
    const p = rawPoints[0];
    return [{ ...p }, { ...p }, { ...p }, { ...p }];
  }

  const p0 = rawPoints[0];
  const p3 = rawPoints[rawPoints.length - 1];

  if (rawPoints.length === 2) {
    // Linear interpolation for simple 2-point line
    return [
      p0,
      { x: p0.x + (p3.x - p0.x) / 3, y: p0.y + (p3.y - p0.y) / 3 },
      { x: p0.x + ((p3.x - p0.x) * 2) / 3, y: p0.y + ((p3.y - p0.y) * 2) / 3 },
      p3,
    ];
  }

  // Calculate cumulative chord lengths
  const dists: number[] = [0];
  for (let i = 1; i < rawPoints.length; i++) {
    const d = Math.hypot(
      rawPoints[i].x - rawPoints[i - 1].x,
      rawPoints[i].y - rawPoints[i - 1].y
    );
    dists.push(dists[i - 1] + Math.max(1e-4, d));
  }
  const totalDist = dists[dists.length - 1];

  const getPointAtArcFrac = (targetFrac: number): Point2D => {
    const targetDist = totalDist * targetFrac;
    for (let i = 1; i < dists.length; i++) {
      if (dists[i] >= targetDist) {
        const span = dists[i] - dists[i - 1];
        const t = span > 0 ? (targetDist - dists[i - 1]) / span : 0;
        return {
          x: rawPoints[i - 1].x + (rawPoints[i].x - rawPoints[i - 1].x) * t,
          y: rawPoints[i - 1].y + (rawPoints[i].y - rawPoints[i - 1].y) * t,
        };
      }
    }
    return rawPoints[rawPoints.length - 1];
  };

  const q1 = getPointAtArcFrac(1 / 3);
  const q2 = getPointAtArcFrac(2 / 3);

  // Solve the 2x2 system for P1 and P2:
  // B(1/3) = (8/27)*P0 + (12/27)*P1 + (6/27)*P2 + (1/27)*P3 = Q1
  // B(2/3) = (1/27)*P0 + (6/27)*P1 + (12/27)*P2 + (8/27)*P3 = Q2
  // R1 = 27*Q1 - 8*P0 - P3 = 12*P1 + 6*P2
  // R2 = 27*Q2 - P0 - 8*P3 = 6*P1 + 12*P2
  // 2*R1 - R2 = 18*P1 => P1 = (2*R1 - R2) / 18
  // 2*R2 - R1 = 18*P2 => P2 = (2*R2 - R1) / 18
  const r1x = 27 * q1.x - 8 * p0.x - p3.x;
  const r1y = 27 * q1.y - 8 * p0.y - p3.y;

  const r2x = 27 * q2.x - p0.x - 8 * p3.x;
  const r2y = 27 * q2.y - p0.y - 8 * p3.y;

  const p1 = {
    x: (2 * r1x - r2x) / 18,
    y: (2 * r1y - r2y) / 18,
  };
  const p2 = {
    x: (2 * r2x - r1x) / 18,
    y: (2 * r2y - r1y) / 18,
  };

  return [p0, p1, p2, p3];
}

/**
 * Samples a cubic Bézier curve into N discrete points for GeoJSON LineString coordinates.
 */
export function sampleCubicBezierCoordinates(
  p0: [number, number], // [lon, lat]
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  numSamples = 28
): Array<[number, number]> {
  const result: Array<[number, number]> = [];
  const pt0: Point2D = { x: p0[0], y: p0[1] };
  const pt1: Point2D = { x: p1[0], y: p1[1] };
  const pt2: Point2D = { x: p2[0], y: p2[1] };
  const pt3: Point2D = { x: p3[0], y: p3[1] };

  for (let i = 0; i <= numSamples; i++) {
    const t = i / numSamples;
    const sampled = evaluateCubicBezier(pt0, pt1, pt2, pt3, t);
    result.push([
      Number(sampled.x.toFixed(6)),
      Number(sampled.y.toFixed(6)),
    ]);
  }
  return result;
}
