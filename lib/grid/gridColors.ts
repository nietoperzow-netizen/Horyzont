import type {
  GridBrightnessLevel,
  GridHighlightColorId,
  GridResolvedAppearance,
} from './types';

export interface GridHighlightPaletteEntry {
  id: GridHighlightColorId;
  swatchLight: string;
  swatchDark: string;
  autoSwatchLight: string;
  autoSwatchDark: string;
}

export const GRID_AUTO_CONTRAST_DEFAULT = true;

export const GRID_HIGHLIGHT_PALETTE: Record<
  GridHighlightColorId,
  GridHighlightPaletteEntry
> = {
  neutral: {
    id: 'neutral',
    swatchLight: '#171717',
    swatchDark: '#EDEDED',
    autoSwatchLight: '#171717',
    autoSwatchDark: '#EDEDED',
  },
  teal: {
    id: 'teal',
    swatchLight: '#2DD4BF',
    swatchDark: '#2DD4BF',
    autoSwatchLight: '#0F766E',
    autoSwatchDark: '#2DD4BF',
  },
  green: {
    id: 'green',
    swatchLight: '#4ADE80',
    swatchDark: '#4ADE80',
    autoSwatchLight: '#15803D',
    autoSwatchDark: '#4ADE80',
  },
  orange: {
    id: 'orange',
    swatchLight: '#FB923C',
    swatchDark: '#FB923C',
    autoSwatchLight: '#C2410C',
    autoSwatchDark: '#FB923C',
  },
};

export const GRID_HIGHLIGHT_ORDER: GridHighlightColorId[] = [
  'neutral',
  'teal',
  'green',
  'orange',
];

function resolveAutoContrastBrightness(
  brightness: GridBrightnessLevel,
  basemapMode: 'osm' | 'dark'
): GridBrightnessLevel {
  if (basemapMode === 'osm') {
    // Boost daylight opacity on light OSM basemaps for crisp contrast
    if (brightness <= 50) return 75;
    return 100;
  }
  // Keep dark basemaps readable without excessive glare at 100%
  if (brightness === 100) return 75;
  if (brightness === 25) return 50;
  return brightness;
}

export function resolveGridSwatchColor(
  colorId: GridHighlightColorId,
  basemapMode: 'osm' | 'dark',
  autoContrast: boolean
): string {
  const entry = GRID_HIGHLIGHT_PALETTE[colorId] ?? GRID_HIGHLIGHT_PALETTE.neutral;
  if (autoContrast) {
    return basemapMode === 'dark' ? entry.autoSwatchDark : entry.autoSwatchLight;
  }
  return basemapMode === 'dark' ? entry.swatchDark : entry.swatchLight;
}

/**
 * Resolves final stroke color and brightness based on active basemap mode and
 * optional auto-contrast setting. Isolated here for easy tuning or removal.
 */
export function resolveGridAppearance(params: {
  colorId: GridHighlightColorId;
  brightness: GridBrightnessLevel;
  basemapMode: 'osm' | 'dark';
  autoContrast: boolean;
}): GridResolvedAppearance {
  const strokeColor = resolveGridSwatchColor(
    params.colorId,
    params.basemapMode,
    params.autoContrast
  );
  const effectiveBrightness = params.autoContrast
    ? resolveAutoContrastBrightness(params.brightness, params.basemapMode)
    : params.brightness;

  return {
    strokeColor,
    effectiveBrightness,
    autoAdjusted: params.autoContrast,
  };
}
