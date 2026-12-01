export type FontPresetId = 'architectural' | 'technical_hud';

export interface FontPresetDefinition {
  id: FontPresetId;
  label: string;
  displayFont: string;
  bodyFont: string;
  monoFont: string;
}

/**
 * Central typography preset configuration.
 * Switching DEFAULT_FONT_PRESET (or binding a UI control to data-font-preset)
 * toggles between the paper-white architectural pairing and the earlier HUD display face.
 */
export const DEFAULT_FONT_PRESET: FontPresetId = 'architectural';

export const FONT_PRESETS: Record<FontPresetId, FontPresetDefinition> = {
  architectural: {
    id: 'architectural',
    label: 'Plus Jakarta Sans + JetBrains Mono',
    displayFont: 'Plus Jakarta Sans',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
  },
  technical_hud: {
    id: 'technical_hud',
    label: 'Chakra Petch + Plus Jakarta Sans + JetBrains Mono',
    displayFont: 'Chakra Petch',
    bodyFont: 'Plus Jakarta Sans',
    monoFont: 'JetBrains Mono',
  },
};
