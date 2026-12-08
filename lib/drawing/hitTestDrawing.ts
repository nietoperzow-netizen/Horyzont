import type * as maplibregl from 'maplibre-gl';
import type { MapObject } from '@/lib/types/domain';
import {
  isPointInPolygonPx,
  pointToSegmentDistPx,
  resolveScalePixelMultiplier,
} from './drawingTypes';

/**
 * Pure screen-space hit test for spatial drawing features (symbols, texts, vector drawings, media frames)
 * projected onto the active MapLibre viewport. Standard 'map_object' items are handled by MapLibre layers.
 */
export function hitTestDrawingObject(
  map: maplibregl.Map,
  objects: MapObject[],
  screenX: number,
  screenY: number,
  options?: { includeLocked?: boolean }
): MapObject | null {
  const zoom = map.getZoom();
  const includeLocked = Boolean(options?.includeLocked);

  // Forward iterate so top-of-list items (index 0) win hit-testing; skip locked objects unless requested
  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    if (obj.locked && !includeLocked) continue;
    const rawType = obj.horizonFeatureType;
    const fType = !rawType || rawType === 'map_object' ? 'point_symbol' : rawType;

    if (fType === 'point_symbol' || fType === 'text_annotation') {
      const pt = map.project([obj.lon, obj.lat]);
      const mult = resolveScalePixelMultiplier(obj.horizonStyle?.scaleMode, zoom);
      const hitRadius =
        fType === 'point_symbol'
          ? Math.max(18, 18 * mult)
          : Math.max(22, 24 * mult);
      if (fType === 'text_annotation') {
        const labelLen = (obj.horizonStyle?.textContent ?? obj.name).length;
        const halfW = Math.max(24, Math.min(140, labelLen * 4.2 * mult));
        const halfH = Math.max(14, 14 * mult);
        if (
          Math.abs(screenX - pt.x) <= halfW &&
          Math.abs(screenY - pt.y) <= halfH
        ) {
          return obj;
        }
      } else if (Math.hypot(screenX - pt.x, screenY - pt.y) <= hitRadius) {
        return obj;
      }
      continue;
    }

    if (
      obj.geometryType === 'LineString' &&
      Array.isArray(obj.coordinates) &&
      obj.coordinates.length >= 2
    ) {
      const pts = (obj.coordinates as number[][]).map(([lon, lat]) =>
        map.project([lon, lat])
      );
      for (let k = 0; k < pts.length - 1; k++) {
        if (
          pointToSegmentDistPx(
            screenX,
            screenY,
            pts[k].x,
            pts[k].y,
            pts[k + 1].x,
            pts[k + 1].y
          ) <= 12
        ) {
          return obj;
        }
      }
      continue;
    }

    if (
      obj.geometryType === 'Polygon' &&
      Array.isArray(obj.coordinates) &&
      obj.coordinates.length > 0
    ) {
      const outer = (obj.coordinates as number[][][])[0];
      if (!outer || outer.length < 3) continue;
      const pts = outer.map(([lon, lat]) => map.project([lon, lat]));
      if (isPointInPolygonPx(screenX, screenY, pts)) {
        return obj;
      }
      for (let k = 0; k < pts.length - 1; k++) {
        if (
          pointToSegmentDistPx(
            screenX,
            screenY,
            pts[k].x,
            pts[k].y,
            pts[k + 1].x,
            pts[k + 1].y
          ) <= 10
        ) {
          return obj;
        }
      }
    }
  }

  return null;
}
