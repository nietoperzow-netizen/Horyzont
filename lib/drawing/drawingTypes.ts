import type {
  HorizonFeatureType,
  HorizonGeometryType,
  HorizonScaleMode,
  HorizonStyleMetadata,
  MapObject,
  MapObjectKind,
  TextSizePreset,
} from '@/lib/types/domain';

export interface NewDrawingFeaturePayload {
  name: string;
  kind: MapObjectKind;
  lat: number;
  lon: number;
  groundElevationM: number;
  notesMd?: string;
  horizonFeatureType: HorizonFeatureType;
  geometryType: HorizonGeometryType;
  coordinates?: number[][] | number[][][];
  horizonStyle: HorizonStyleMetadata;
}

export type DrawingToolId =
  | 'select'
  | 'symbol'
  | 'text'
  | 'freehand'
  | 'line'
  | 'arrow'
  | 'curved_arrow'
  | 'rectangle'
  | 'circle'
  | 'polygon'
  | 'media_frame';

export interface DrawingDraftStyle {
  activeSymbolId: string;
  color: string;
  strokeWidth: number;
  lineDash: 'solid' | 'dashed' | 'dotted';
  roughness: number; // 0 = technical crisp, 1 = Excalidraw sketchy
  fillOpacity: number;
  fillEnabled: boolean;
  symbolScaleMode: HorizonScaleMode;
  textScaleMode: HorizonScaleMode;
  textSize: TextSizePreset;
  textHalo: boolean;
}

export const DRAWING_COLOR_SWATCHES = [
  { id: 'obsidian', hex: '#171717' },
  { id: 'paper', hex: '#ededed' },
  { id: 'cyan', hex: '#0e7490' },
  { id: 'green', hex: '#297a3a' },
  { id: 'red', hex: '#dc2626' },
  { id: 'amber', hex: '#b45309' },
] as const;

export const DEFAULT_DRAWING_STYLE: DrawingDraftStyle = {
  activeSymbolId: 'base.observation_post',
  color: '#171717',
  strokeWidth: 2.5,
  lineDash: 'solid',
  roughness: 1,
  fillOpacity: 0.12,
  fillEnabled: true,
  symbolScaleMode: 'fixed_screen',
  textScaleMode: 'fixed_screen',
  textSize: 'md',
  textHalo: true,
};

export function resolveFeatureRenderColor(
  obj: MapObject,
  basemapMode: 'osm' | 'dark'
): string {
  const raw = obj.horizonStyle?.color;
  if (raw) {
    if (basemapMode === 'dark' && raw.toLowerCase() === '#171717') {
      return '#ededed';
    }
    if (basemapMode === 'dark' && raw.toLowerCase() === '#4d4d4d') {
      return '#b8b8b8';
    }
    if (basemapMode === 'osm' && raw.toLowerCase() === '#ededed') {
      return '#171717';
    }
    if (basemapMode === 'osm' && raw.toLowerCase() === '#b8b8b8') {
      return '#4d4d4d';
    }
    return raw;
  }
  switch (obj.kind) {
    case 'relay':
      return basemapMode === 'dark' ? '#67b8cc' : '#0e7490';
    case 'hazard':
      return basemapMode === 'dark' ? '#f87171' : '#dc2626';
    case 'landmark':
      return basemapMode === 'dark' ? '#8a8a8a' : '#666666';
    default:
      return basemapMode === 'dark' ? '#ededed' : '#171717';
  }
}

export function resolveScalePixelMultiplier(
  scaleMode: HorizonScaleMode | undefined,
  zoom: number
): number {
  if (scaleMode !== 'map_scaled') return 1;
  const factor = Math.pow(2, zoom - 13);
  return Math.max(0.25, Math.min(4.5, factor));
}

export function computeGeoAnchor(
  geometryType: 'Point' | 'LineString' | 'Polygon',
  coordinates?: number[][] | number[][][]
): { lat: number; lon: number } | null {
  if (!coordinates || coordinates.length === 0) return null;
  if (geometryType === 'LineString') {
    const pts = coordinates as number[][];
    let sumLon = 0;
    let sumLat = 0;
    for (const pt of pts) {
      sumLon += pt[0];
      sumLat += pt[1];
    }
    return { lat: sumLat / pts.length, lon: sumLon / pts.length };
  }
  if (geometryType === 'Polygon') {
    const rings = coordinates as number[][][];
    const ring = rings[0];
    if (!ring || ring.length === 0) return null;
    let sumLon = 0;
    let sumLat = 0;
    for (const pt of ring) {
      sumLon += pt[0];
      sumLat += pt[1];
    }
    return { lat: sumLat / ring.length, lon: sumLon / ring.length };
  }
  return null;
}

export function translateObjectCoordinates(
  obj: MapObject,
  dLat: number,
  dLon: number
): Partial<Pick<MapObject, 'lat' | 'lon' | 'coordinates' | 'horizonStyle'>> {
  const nextLat = Number((obj.lat + dLat).toFixed(6));
  const nextLon = Number((obj.lon + dLon).toFixed(6));
  const translatedControlPoints = obj.horizonStyle?.controlPoints
    ? obj.horizonStyle.controlPoints.map(([lon, lat]) => [
        Number((lon + dLon).toFixed(6)),
        Number((lat + dLat).toFixed(6)),
      ])
    : undefined;
  const nextHorizonStyle = translatedControlPoints
    ? { ...obj.horizonStyle, controlPoints: translatedControlPoints }
    : undefined;

  if (!obj.coordinates) {
    return {
      lat: nextLat,
      lon: nextLon,
      ...(nextHorizonStyle ? { horizonStyle: nextHorizonStyle } : {}),
    };
  }
  if (obj.geometryType === 'LineString') {
    const pts = obj.coordinates as number[][];
    return {
      lat: nextLat,
      lon: nextLon,
      coordinates: pts.map(([lon, lat]) => [
        Number((lon + dLon).toFixed(6)),
        Number((lat + dLat).toFixed(6)),
      ]),
      ...(nextHorizonStyle ? { horizonStyle: nextHorizonStyle } : {}),
    };
  }
  if (obj.geometryType === 'Polygon') {
    const rings = obj.coordinates as number[][][];
    return {
      lat: nextLat,
      lon: nextLon,
      coordinates: rings.map((ring) =>
        ring.map(([lon, lat]) => [
          Number((lon + dLon).toFixed(6)),
          Number((lat + dLat).toFixed(6)),
        ])
      ),
      ...(nextHorizonStyle ? { horizonStyle: nextHorizonStyle } : {}),
    };
  }
  return {
    lat: nextLat,
    lon: nextLon,
    ...(nextHorizonStyle ? { horizonStyle: nextHorizonStyle } : {}),
  };
}

export function buildExcalidrawJitterOffset(seedStr: string, index: number, amplitudePx: number): number {
  if (amplitudePx <= 0) return 0;
  let hash = 2166136261 ^ index;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normalized = ((hash >>> 0) % 1000) / 1000;
  return (normalized - 0.5) * 2 * amplitudePx;
}

export function pointToSegmentDistPx(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

export function isPointInPolygonPx(
  px: number,
  py: number,
  ring: Array<{ x: number; y: number }>
): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].x;
    const yi = ring[i].y;
    const xj = ring[j].x;
    const yj = ring[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function defaultStyleForFeature(
  style?: HorizonStyleMetadata
): HorizonStyleMetadata {
  return {
    color: style?.color ?? DEFAULT_DRAWING_STYLE.color,
    strokeWidth: style?.strokeWidth ?? DEFAULT_DRAWING_STYLE.strokeWidth,
    lineDash: style?.lineDash ?? DEFAULT_DRAWING_STYLE.lineDash,
    roughness: style?.roughness ?? DEFAULT_DRAWING_STYLE.roughness,
    fillOpacity: style?.fillOpacity ?? DEFAULT_DRAWING_STYLE.fillOpacity,
    fillEnabled: style?.fillEnabled ?? true,
    scaleMode: style?.scaleMode ?? 'map_scaled',
    ...style,
  };
}
