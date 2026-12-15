export type CoordinateGridSystemId = 'mgrs' | 'utm' | 'wgs84';

export type GridHighlightColorId = 'neutral' | 'teal' | 'green' | 'orange';

export type GridBrightnessLevel = 25 | 50 | 75 | 100;

export type MgrsPrecisionMeters = 100000 | 10000 | 1000 | 100 | 10 | 1;

export type GridInstrumentSlotId = 'compass' | 'protractor';

export interface GridResolvedAppearance {
  strokeColor: string;
  effectiveBrightness: GridBrightnessLevel;
  autoAdjusted: boolean;
}

export interface UtmCoordinate {
  zoneNumber: number;
  bandLetter: string;
  hemisphere: 'N' | 'S';
  easting: number;
  northing: number;
}

export interface MgrsCoordinate {
  zoneNumber: number;
  bandLetter: string;
  gzd: string;
  squareId: string;
  easting: number;
  northing: number;
  precisionM: MgrsPrecisionMeters;
  formatted: string;
}

export type GridEdgeSide = 'top' | 'bottom' | 'left' | 'right';

export interface GridEdgeTick {
  id: string;
  side: GridEdgeSide;
  posPx: number;
  label: string;
  kind: 'gzd' | 'major' | 'minor';
  valueM: number;
}

export interface GridSquareLabel {
  id: string;
  xPx: number;
  yPx: number;
  label: string;
  kind: 'gzd' | 'square';
}

export interface GeoViewportBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface GridLineFeatureProps {
  kind: 'gzd' | 'major' | 'minor';
  axis: 'easting' | 'northing' | 'gzd' | 'lat' | 'lon';
  gzd: string;
  label: string;
}

export interface CoordinateGridBuildParams {
  bounds: GeoViewportBounds;
  zoom: number;
  centerLat: number;
  widthPx: number;
  heightPx: number;
  project: (lon: number, lat: number) => { x: number; y: number };
}

export interface CoordinateGridBuildResult {
  stepM: number;
  stepLabel: string;
  primaryZoneLabel: string | null;
  geoJson: GeoJSON.FeatureCollection<GeoJSON.LineString, GridLineFeatureProps>;
  edgeTicks: GridEdgeTick[];
  squareLabels: GridSquareLabel[];
}

export interface CoordinateGridProvider {
  readonly id: CoordinateGridSystemId;
  readonly available: boolean;
  format: (lat: number, lon: number, precisionM?: MgrsPrecisionMeters) => string;
  buildViewportGrid: (
    params: CoordinateGridBuildParams
  ) => CoordinateGridBuildResult;
}

export interface DevicePositionSnapshot {
  lat: number;
  lon: number;
  elevM?: number | null;
  accuracyM?: number | null;
  headingDeg?: number | null;
  speedMps?: number | null;
  mgrs: string;
  utm: string;
  wgs84: string;
  source: 'device_gps' | 'manual' | 'sim';
  updatedAt: number;
}

export interface OwnPositionReport {
  ok: boolean;
  position: DevicePositionSnapshot | null;
  fallbackCenter: {
    lat: number;
    lon: number;
    mgrs: string;
    utm: string;
    wgs84: string;
  };
}
