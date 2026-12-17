'use client';

import dynamic from 'next/dynamic';
import { pluginRegistry } from '@/lib/plugins/pluginRegistry';

const WeatherModule = dynamic(
  () => import('./WeatherModule').then((m) => m.WeatherModule),
  { ssr: false }
);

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
