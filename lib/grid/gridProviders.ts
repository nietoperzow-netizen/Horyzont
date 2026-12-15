import { buildMgrsViewportGrid, formatMgrs, formatWgs84 } from './mgrs';
import { buildUtmViewportGrid, formatUtm } from './utm';
import { buildWgs84ViewportGrid } from './wgs84';
import type { CoordinateGridProvider, CoordinateGridSystemId } from './types';

export const COORDINATE_GRID_PROVIDERS: Record<
  CoordinateGridSystemId,
  CoordinateGridProvider
> = {
  mgrs: {
    id: 'mgrs',
    available: true,
    format: (lat, lon, precisionM = 1) => formatMgrs(lat, lon, precisionM),
    buildViewportGrid: buildMgrsViewportGrid,
  },
  utm: {
    id: 'utm',
    available: true,
    format: (lat, lon) => formatUtm(lat, lon),
    buildViewportGrid: buildUtmViewportGrid,
  },
  wgs84: {
    id: 'wgs84',
    available: true,
    format: (lat, lon) => formatWgs84(lat, lon, 5),
    buildViewportGrid: buildWgs84ViewportGrid,
  },
};

export function getCoordinateGridProvider(
  id: CoordinateGridSystemId
): CoordinateGridProvider {
  return COORDINATE_GRID_PROVIDERS[id] ?? COORDINATE_GRID_PROVIDERS.mgrs;
}
