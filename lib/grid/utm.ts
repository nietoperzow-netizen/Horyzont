import {
  appendClippedPolyline,
  filterEdgeTicks,
  formatMetricStepLabel,
  intersectScreenPolylineWithEdge,
} from './gridGeometry';
import {
  formatUtm,
  latLonToUtm,
  selectAutoMgrsStepMeters,
  utmToLatLon,
} from './mgrs';
import type {
  CoordinateGridBuildParams,
  CoordinateGridBuildResult,
  GeoViewportBounds,
  GridEdgeTick,
  GridLineFeatureProps,
  GridSquareLabel,
  MgrsPrecisionMeters,
} from './types';

const UTM_MIN_LAT = -80;
const UTM_MAX_LAT = 84;
const MAX_LINES_PER_VIEWPORT = 120;

interface UtmZoneCell {
  zoneNumber: number;
  hemisphere: 'N' | 'S';
  label: string;
  lonMin: number;
  lonMax: number;
  latMin: number;
  latMax: number;
}

export function selectAutoUtmStepMeters(
  zoom: number,
  centerLat: number
): MgrsPrecisionMeters {
  return selectAutoMgrsStepMeters(zoom, centerLat);
}

function enumerateVisibleUtmCells(bounds: GeoViewportBounds): UtmZoneCell[] {
  const west = Math.max(-180, bounds.west);
  const east = Math.min(180, bounds.east);
  const south = Math.max(UTM_MIN_LAT, bounds.south);
  const north = Math.min(UTM_MAX_LAT, bounds.north);
  if (west >= east || south >= north) return [];

  const cells: UtmZoneCell[] = [];
  const startZone = Math.max(1, Math.floor((west + 180) / 6) + 1);
  const endZone = Math.min(60, Math.floor((east + 180) / 6) + 1);

  for (let z = startZone; z <= endZone; z++) {
    const lonMin = (z - 1) * 6 - 180;
    const lonMax = lonMin + 6;
    if (lonMax <= west || lonMin >= east) continue;

    if (south < 0) {
      cells.push({
        zoneNumber: z,
        hemisphere: 'S',
        label: `${z}S`,
        lonMin,
        lonMax,
        latMin: UTM_MIN_LAT,
        latMax: 0,
      });
    }
    if (north > 0) {
      cells.push({
        zoneNumber: z,
        hemisphere: 'N',
        label: `${z}N`,
        lonMin,
        lonMax,
        latMin: 0,
        latMax: UTM_MAX_LAT,
      });
    }
  }

  return cells;
}

function formatUtmAxisLabel(valueM: number): string {
  return String(Math.round(valueM));
}

/**
 * Generates viewport-clipped standard UTM 6-degree zone metric grid lines,
 * 4-edge marginalia Easting/Northing meter ticks, and zone labels.
 * 100% offline deterministic math.
 */
export function buildUtmViewportGrid(
  params: CoordinateGridBuildParams
): CoordinateGridBuildResult {
  const { bounds, zoom, centerLat, widthPx, heightPx, project } = params;
  const stepM = selectAutoUtmStepMeters(zoom, centerLat);
  const stepLabel = formatMetricStepLabel(stepM);
  const features: GeoJSON.Feature<GeoJSON.LineString, GridLineFeatureProps>[] = [];
  const rawTicks: GridEdgeTick[] = [];
  const squareLabels: GridSquareLabel[] = [];

  const centerLon = (bounds.west + bounds.east) / 2;
  const centerUtm = latLonToUtm(centerLat, centerLon);
  const primaryZoneLabel = `${centerUtm.zoneNumber}${centerUtm.hemisphere}`;

  const visibleCells = enumerateVisibleUtmCells(bounds);
  if (visibleCells.length === 0) {
    return {
      stepM,
      stepLabel,
      primaryZoneLabel,
      geoJson: { type: 'FeatureCollection', features: [] },
      edgeTicks: [],
      squareLabels: [],
    };
  }

  // 1. Zone meridians & equator boundary
  const drawnMeridians = new Set<number>();
  let drawnEquator = false;

  for (const cell of visibleCells) {
    const cLonMin = Math.max(cell.lonMin, bounds.west - 0.5);
    const cLonMax = Math.min(cell.lonMax, bounds.east + 0.5);
    const cLatMin = Math.max(cell.latMin, bounds.south - 0.5);
    const cLatMax = Math.min(cell.latMax, bounds.north + 0.5);
    if (cLonMin >= cLonMax || cLatMin >= cLatMax) continue;

    if (
      !drawnMeridians.has(cell.lonMin) &&
      cell.lonMin >= bounds.west - 0.1 &&
      cell.lonMin <= bounds.east + 0.1
    ) {
      drawnMeridians.add(cell.lonMin);
      features.push({
        type: 'Feature',
        properties: {
          kind: 'gzd',
          axis: 'gzd',
          gzd: cell.label,
          label: cell.label,
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [cell.lonMin, Math.max(UTM_MIN_LAT, bounds.south - 0.5)],
            [cell.lonMin, Math.min(UTM_MAX_LAT, bounds.north + 0.5)],
          ],
        },
      });
    }

    if (
      !drawnEquator &&
      bounds.south <= 0 &&
      bounds.north >= 0
    ) {
      drawnEquator = true;
      features.push({
        type: 'Feature',
        properties: {
          kind: 'gzd',
          axis: 'gzd',
          gzd: '0°',
          label: '0°',
        },
        geometry: {
          type: 'LineString',
          coordinates: [
            [Math.max(-180, bounds.west - 0.5), 0],
            [Math.min(180, bounds.east + 0.5), 0],
          ],
        },
      });
    }

    if (stepM >= 1000 && visibleCells.length <= 8) {
      const nwPx = project(cLonMin, cLatMax);
      const sePx = project(cLonMax, cLatMin);
      if (Math.abs(sePx.x - nwPx.x) >= 90 && Math.abs(sePx.y - nwPx.y) >= 65) {
        const centerPx = project(
          (cLonMin + cLonMax) / 2,
          (cLatMin + cLatMax) / 2
        );
        if (
          centerPx.x > 64 &&
          centerPx.x < widthPx - 64 &&
          centerPx.y > 44 &&
          centerPx.y < heightPx - 56
        ) {
          squareLabels.push({
            id: `utm-${cell.label}`,
            xPx: centerPx.x,
            yPx: centerPx.y,
            label: cell.label,
            kind: 'gzd',
          });
        }
      }
    }
  }

  // 2. Metric UTM Easting & Northing lines per visible zone
  const safeCells = visibleCells.slice(0, 12);
  let totalGeneratedLines = 0;

  for (const cell of safeCells) {
    if (totalGeneratedLines >= MAX_LINES_PER_VIEWPORT) break;

    const lonMin = Math.max(cell.lonMin, bounds.west);
    const lonMax = Math.min(cell.lonMax, bounds.east);
    const latMin = Math.max(cell.latMin, bounds.south);
    const latMax = Math.min(cell.latMax, bounds.north);
    if (lonMin >= lonMax || latMin >= latMax) continue;

    let eMin = Infinity;
    let eMax = -Infinity;
    let nMin = Infinity;
    let nMax = -Infinity;

    for (let ix = 0; ix <= 3; ix++) {
      for (let iy = 0; iy <= 3; iy++) {
        const sLon = lonMin + ((lonMax - lonMin) * ix) / 3;
        const sLat = latMin + ((latMax - latMin) * iy) / 3;
        const u = latLonToUtm(sLat, sLon, cell.zoneNumber);
        // Handle equator boundary precisely (south side goes up to 10,000,000)
        const nVal =
          cell.hemisphere === 'S' && sLat === 0 ? 10000000 : u.northing;
        if (u.easting < eMin) eMin = u.easting;
        if (u.easting > eMax) eMax = u.easting;
        if (nVal < nMin) nMin = nVal;
        if (nVal > nMax) nMax = nVal;
      }
    }

    const pad = stepM;
    const startE = Math.floor((eMin - pad) / stepM) * stepM;
    const endE = Math.ceil((eMax + pad) / stepM) * stepM;
    const startN = Math.floor((nMin - pad) / stepM) * stepM;
    const endN = Math.ceil((nMax + pad) / stepM) * stepM;

    const eCount = Math.floor((endE - startE) / stepM) + 1;
    const nCount = Math.floor((endN - startN) / stepM) + 1;

    const majorDivisor =
      stepM >= 100000
        ? 100000
        : stepM >= 10000
          ? 100000
          : stepM * 10;

    const clipSpanLon = bounds.east - bounds.west;
    const clipSpanLat = bounds.north - bounds.south;
    const viewClipBox = {
      minX: Math.max(cell.lonMin, bounds.west - clipSpanLon * 0.08),
      minY: Math.max(cell.latMin, bounds.south - clipSpanLat * 0.08),
      maxX: Math.min(cell.lonMax, bounds.east + clipSpanLon * 0.08),
      maxY: Math.min(cell.latMax, bounds.north + clipSpanLat * 0.08),
    };

    const sampleSteps = stepM >= 10000 ? 6 : 2;

    if (eCount <= 70 && totalGeneratedLines < MAX_LINES_PER_VIEWPORT) {
      for (let e = startE; e <= endE; e += stepM) {
        if (totalGeneratedLines >= MAX_LINES_PER_VIEWPORT) break;
        const rawPts: [number, number][] = [];
        for (let i = 0; i <= sampleSteps; i++) {
          const n = startN + ((endN - startN) * i) / sampleSteps;
          const geo = utmToLatLon(cell.zoneNumber, cell.hemisphere, e, n);
          rawPts.push([geo.lon, geo.lat]);
        }
        const label = formatUtmAxisLabel(e);
        const isMajor = Math.round(e) % majorDivisor === 0;

        appendClippedPolyline(rawPts, viewClipBox, (coords) => {
          totalGeneratedLines++;
          features.push({
            type: 'Feature',
            properties: {
              kind: isMajor ? 'major' : 'minor',
              axis: 'easting',
              gzd: cell.label,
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
              id: `utm-t-e-${cell.label}-${e}`,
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
              id: `utm-b-e-${cell.label}-${e}`,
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
          const geo = utmToLatLon(cell.zoneNumber, cell.hemisphere, e, n);
          rawPts.push([geo.lon, geo.lat]);
        }
        const label = formatUtmAxisLabel(n);
        const isMajor = Math.round(n) % majorDivisor === 0;

        appendClippedPolyline(rawPts, viewClipBox, (coords) => {
          totalGeneratedLines++;
          features.push({
            type: 'Feature',
            properties: {
              kind: isMajor ? 'major' : 'minor',
              axis: 'northing',
              gzd: cell.label,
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
              id: `utm-l-n-${cell.label}-${n}`,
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
              id: `utm-r-n-${cell.label}-${n}`,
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
  }

  return {
    stepM,
    stepLabel,
    primaryZoneLabel,
    geoJson: {
      type: 'FeatureCollection',
      features,
    },
    edgeTicks: filterEdgeTicks(rawTicks, widthPx, heightPx, 66, 28),
    squareLabels,
  };
}

export { formatUtm };
