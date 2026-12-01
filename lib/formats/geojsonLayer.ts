import type { MapObject, MapObjectKind, VectorLayer } from '@/lib/types/domain';

const VALID_KINDS = new Set<MapObjectKind>([
  'observation_post',
  'relay',
  'landmark',
  'hazard',
]);

export function slugifyLayerFileName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const base = normalized || 'layer';
  return base.endsWith('.geojson') ? base : `${base}.geojson`;
}

export function layerToGeoJson(
  layer: VectorLayer,
  objects: MapObject[]
): GeoJSON.FeatureCollection {
  const layerObjects = objects.filter((o) => o.layerId === layer.id);
  return {
    type: 'FeatureCollection',
    features: layerObjects.map((obj) => ({
      type: 'Feature',
      id: obj.id,
      geometry: {
        type: 'Point',
        coordinates: [obj.lon, obj.lat],
      },
      properties: {
        id: obj.id,
        horizonType: 'map_object',
        layerId: obj.layerId,
        kind: obj.kind,
        name: obj.name,
        groundElevationM: obj.groundElevationM,
        heightOffsetM: obj.heightOffsetM,
        notesMd: obj.notesMd,
        authorId: obj.authorId,
        updatedAt: obj.updatedAt,
        syncStatus: obj.syncStatus,
      },
    })),
  };
}

export function serializeLayerGeoJson(
  layer: VectorLayer,
  objects: MapObject[]
): string {
  const fc = layerToGeoJson(layer, objects);
  return JSON.stringify(
    {
      ...fc,
      name: layer.name,
      horizonLayer: {
        id: layer.id,
        fileName: layer.fileName,
        visible: layer.visible,
        locked: layer.locked,
        updatedAt: layer.updatedAt,
      },
    },
    null,
    2
  );
}

function extractPointCoords(geometry: GeoJSON.Geometry | null | undefined): [number, number] | null {
  if (!geometry) return null;
  if (geometry.type === 'Point') {
    const [lon, lat] = geometry.coordinates;
    if (Number.isFinite(lon) && Number.isFinite(lat)) return [lat, lon];
  }
  if (geometry.type === 'MultiPoint' && geometry.coordinates.length > 0) {
    const [lon, lat] = geometry.coordinates[0];
    if (Number.isFinite(lon) && Number.isFinite(lat)) return [lat, lon];
  }
  if (geometry.type === 'LineString' && geometry.coordinates.length > 0) {
    const [lon, lat] = geometry.coordinates[0];
    if (Number.isFinite(lon) && Number.isFinite(lat)) return [lat, lon];
  }
  if (
    geometry.type === 'Polygon' &&
    geometry.coordinates.length > 0 &&
    geometry.coordinates[0].length > 0
  ) {
    const ring = geometry.coordinates[0];
    let sumLat = 0;
    let sumLon = 0;
    for (const pt of ring) {
      sumLon += pt[0];
      sumLat += pt[1];
    }
    return [sumLat / ring.length, sumLon / ring.length];
  }
  return null;
}

export interface ImportedGeoJsonLayerPayload {
  layerName: string;
  fileName: string;
  locked: boolean;
  objects: Array<Omit<MapObject, 'layerId' | 'syncStatus' | 'authorId'>>;
}

export function parseGeoJsonToLayerImport(
  rawJson: string,
  fallbackFileName: string,
  defaultAuthorId: string
): ImportedGeoJsonLayerPayload & { authorId: string } {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object' || parsed.type !== 'FeatureCollection' || !Array.isArray(parsed.features)) {
    throw new Error('Invalid GeoJSON FeatureCollection');
  }

  const meta =
    parsed.horizonLayer && typeof parsed.horizonLayer === 'object'
      ? (parsed.horizonLayer as Record<string, unknown>)
      : null;

  const baseName = fallbackFileName.replace(/\.(geo)?json$/i, '') || 'Imported Layer';
  const layerName =
    typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim()
      : baseName;

  const fileName =
    meta && typeof meta.fileName === 'string' && meta.fileName.trim()
      ? slugifyLayerFileName(meta.fileName.trim())
      : slugifyLayerFileName(fallbackFileName);

  const locked = Boolean(meta?.locked);
  const now = new Date().toISOString();
  const objects: Array<Omit<MapObject, 'layerId' | 'syncStatus' | 'authorId'>> = [];

  parsed.features.forEach((rawFeat, idx) => {
    if (!rawFeat || typeof rawFeat !== 'object') return;
    const feat = rawFeat as GeoJSON.Feature;
    const coords = extractPointCoords(feat.geometry);
    if (!coords) return;

    const props = (feat.properties ?? {}) as Record<string, unknown>;
    const rawKind = props.kind;
    const kind: MapObjectKind =
      typeof rawKind === 'string' && VALID_KINDS.has(rawKind as MapObjectKind)
        ? (rawKind as MapObjectKind)
        : 'landmark';

    const name =
      typeof props.name === 'string' && props.name.trim()
        ? props.name.trim()
        : typeof props.title === 'string' && props.title.trim()
          ? props.title.trim()
          : `${layerName} #${idx + 1}`;

    const groundElevationM =
      typeof props.groundElevationM === 'number' && Number.isFinite(props.groundElevationM)
        ? props.groundElevationM
        : 500;

    const heightOffsetM =
      typeof props.heightOffsetM === 'number' && Number.isFinite(props.heightOffsetM)
        ? props.heightOffsetM
        : 0;

    const notesMd =
      typeof props.notesMd === 'string'
        ? props.notesMd
        : typeof props.description === 'string'
          ? props.description
          : '';

    const id =
      typeof props.id === 'string' && props.id.trim()
        ? props.id.trim()
        : typeof feat.id === 'string' && feat.id.trim()
          ? feat.id.trim()
          : `obj-imp-${Date.now().toString(36)}-${idx}`;

    const updatedAt =
      typeof props.updatedAt === 'string' && props.updatedAt.trim()
        ? props.updatedAt
        : now;

    objects.push({
      id,
      kind,
      name,
      lat: coords[0],
      lon: coords[1],
      groundElevationM,
      heightOffsetM,
      notesMd,
      updatedAt,
    });
  });

  return {
    layerName,
    fileName,
    locked,
    objects,
    authorId: defaultAuthorId,
  };
}
