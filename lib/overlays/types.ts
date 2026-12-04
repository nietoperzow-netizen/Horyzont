export type WeatherLayerId =
  | 'wind'
  | 'precipitation'
  | 'clouds'
  | 'temperature'
  | 'pressure_visibility';

export interface OverlayBoundingBox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface WeatherGridHourlySlice {
  /** ISO 8601 UTC timestamp for this forecast step */
  timeIso: string;
  /** Row-major grid arrays (length = rows * cols) */
  windSpeedKmh: number[];
  windDirectionDeg: number[];
  precipitationMm: number[];
  cloudCoverPct: number[];
  temperatureC: number[];
  surfacePressureHpa: number[];
  visibilityKm: number[];
}

export interface WeatherGridSnapshot {
  providerId: 'open_meteo';
  bounds: OverlayBoundingBox;
  rows: number;
  cols: number;
  /** Uniform grid coordinates (length = rows and cols) */
  latitudes: number[];
  longitudes: number[];
  /** Hourly slices up to 48 hours */
  hours: WeatherGridHourlySlice[];
  fetchedAtIso: string;
  fromCache?: boolean;
}

export interface WeatherPointSample {
  lat: number;
  lon: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  precipitationMm: number;
  cloudCoverPct: number;
  temperatureC: number;
  surfacePressureHpa: number;
  visibilityKm: number;
}

export interface WeatherAreaROI {
  id: string;
  name: string;
  bounds: OverlayBoundingBox;
  snapshot: WeatherGridSnapshot | null;
  activeLayers: WeatherLayerId[];
  hourIndex: number;
}

export interface OverlayLayerDefinition {
  id: WeatherLayerId;
  labelKey: string;
  descriptionKey: string;
}

export interface MapOverlayProviderDescriptor {
  id: string;
  nameKey: string;
  requiresNetwork: boolean;
  supportsTimeline: boolean;
  layers: OverlayLayerDefinition[];
}

export type WindDensityMode = 'screen_auto' | 'fixed';

export interface WindRenderOptions {
  densityMode: WindDensityMode;
  particlesPer100PxSq: number;
  minParticles: number;
  maxParticles: number;
  fixedParticleCount: number;
  speedMultiplier: number;
  trailLength: number;
  lineWidthPx: number;
  minAlpha: number;
}

export type RegionalBufferKm = 40 | 80 | 160 | 250;

export interface OverlayCacheState {
  version: 2;
  areas: WeatherAreaROI[];
  activeAreaId: string | null;
  globalWeatherActive: boolean;
  hourIndex: number;
  activeLayers: WeatherLayerId[];
  windOptions?: WindRenderOptions;
  regionalBufferKm?: number;
  clipToRoi?: boolean;
}

