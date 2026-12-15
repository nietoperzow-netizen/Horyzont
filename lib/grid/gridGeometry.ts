import type { GridEdgeTick } from './types';

export interface GeoClipRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Liang-Barsky 2D segment clipper against an axis-aligned [minX, minY, maxX, maxY] box.
 */
export function clipSegmentToRect(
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

export function appendClippedPolyline(
  rawPoints: [number, number][],
  clipBox: GeoClipRect,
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

export function intersectScreenPolylineWithEdge(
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
      if (
        coordValue >= minY &&
        coordValue <= maxY &&
        Math.abs(b.y - a.y) > 0.01
      ) {
        const t = (coordValue - a.y) / (b.y - a.y);
        if (t >= 0 && t <= 1) {
          return a.x + t * (b.x - a.x);
        }
      }
    } else {
      const minX = Math.min(a.x, b.x);
      const maxX = Math.max(a.x, b.x);
      if (
        coordValue >= minX &&
        coordValue <= maxX &&
        Math.abs(b.x - a.x) > 0.01
      ) {
        const t = (coordValue - a.x) / (b.x - a.x);
        if (t >= 0 && t <= 1) {
          return a.y + t * (b.y - a.y);
        }
      }
    }
  }
  return null;
}

export function filterEdgeTicks(
  rawTicks: GridEdgeTick[],
  widthPx: number,
  heightPx: number,
  minGapHorizontalPx = 50,
  minGapVerticalPx = 28
): GridEdgeTick[] {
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
    const minGapPx = isHorizontal ? minGapHorizontalPx : minGapVerticalPx;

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

  return edgeTicks;
}

export function formatMetricStepLabel(stepM: number): string {
  if (stepM >= 1000) return `${stepM / 1000} km`;
  return `${stepM} m`;
}
