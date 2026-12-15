'use client';

import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import { WeatherModule } from './WeatherModule';

export { WeatherModule } from './WeatherModule';
export {
  WeatherModule as MapDataOverlayModule,
  type MapOverlaySlotContext,
} from './WeatherModule';

export const weatherPlugin = {
  id: 'weather' as const,
  name: 'Weather Map Layers Plugin',
  version: '1.0.0',
  slot: 'main_stage' as const,
  order: 1,
  titleI18nKey: 'overlays.paletteTitle',
  MapOverlayComponent: WeatherModule,
  init() {
    // Self-contained weather overlay plugin; unmounts cleanly without affecting core map
  },
};

pluginRegistry.register(weatherPlugin);
