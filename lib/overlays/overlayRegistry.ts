import type {
  MapOverlayProviderDescriptor,
  WeatherLayerId,
  WindRenderOptions,
} from './types';

export const OPEN_METEO_LAYERS: MapOverlayProviderDescriptor['layers'] = [
  {
    id: 'wind',
    labelKey: 'overlays.layerWind',
    descriptionKey: 'overlays.layerWindDesc',
  },
  {
    id: 'precipitation',
    labelKey: 'overlays.layerPrecipitation',
    descriptionKey: 'overlays.layerPrecipitationDesc',
  },
  {
    id: 'clouds',
    labelKey: 'overlays.layerClouds',
    descriptionKey: 'overlays.layerCloudsDesc',
  },
  {
    id: 'temperature',
    labelKey: 'overlays.layerTemperature',
    descriptionKey: 'overlays.layerTemperatureDesc',
  },
  {
    id: 'pressure_visibility',
    labelKey: 'overlays.layerPressureVisibility',
    descriptionKey: 'overlays.layerPressureVisibilityDesc',
  },
];

export const OPEN_METEO_PROVIDER: MapOverlayProviderDescriptor = {
  id: 'open_meteo',
  nameKey: 'overlays.providerOpenMeteo',
  requiresNetwork: true,
  supportsTimeline: true,
  layers: OPEN_METEO_LAYERS,
};

/**
 * Central registry of independent map data overlay providers.
 * Additional providers (e.g. air quality, radar tiles, RF propagation) can be
 * appended here without altering core map or mission logic.
 */
export const MAP_OVERLAY_PROVIDERS: MapOverlayProviderDescriptor[] = [
  OPEN_METEO_PROVIDER,
];

export const DEFAULT_WEATHER_LAYERS: WeatherLayerId[] = ['wind'];

export const DEFAULT_WIND_RENDER_OPTIONS: WindRenderOptions = {
  densityMode: 'screen_auto',
  particlesPer100PxSq: 18,
  minParticles: 40,
  maxParticles: 450,
  fixedParticleCount: 150,
  speedMultiplier: 1.0,
  trailLength: 12,
  lineWidthPx: 1.75,
  minAlpha: 0.24,
};
