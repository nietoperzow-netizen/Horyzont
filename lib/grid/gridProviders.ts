import {
  buildMgrsViewportGrid,
  formatMgrs,
  formatUtm,
  formatWgs84,
} from './mgrs';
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
    available: false,
    format: (lat, lon) => formatUtm(lat, lon),
  },
  wgs84: {
    id: 'wgs84',
    available: false,
    format: (lat, lon) => formatWgs84(lat, lon, 5),
  },
};

export function getCoordinateGridProvider(
  id: CoordinateGridSystemId
): CoordinateGridProvider {
  return COORDINATE_GRID_PROVIDERS[id] ?? COORDINATE_GRID_PROVIDERS.mgrs;
}
