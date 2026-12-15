import type { GridHighlightColorId } from './types';

export interface GridHighlightPaletteEntry {
  id: GridHighlightColorId;
  swatchLight: string;
  swatchDark: string;
}

export const GRID_HIGHLIGHT_PALETTE: Record<
  GridHighlightColorId,
  GridHighlightPaletteEntry
> = {
  neutral: {
    id: 'neutral',
    swatchLight: '#171717',
    swatchDark: '#EDEDED',
  },
  teal: {
    id: 'teal',
    swatchLight: '#2DD4BF',
    swatchDark: '#2DD4BF',
  },
  green: {
    id: 'green',
    swatchLight: '#4ADE80',
    swatchDark: '#4ADE80',
  },
  orange: {
    id: 'orange',
    swatchLight: '#FB923C',
    swatchDark: '#FB923C',
  },
};

export const GRID_HIGHLIGHT_ORDER: GridHighlightColorId[] = [
  'neutral',
  'teal',
  'green',
  'orange',
];
