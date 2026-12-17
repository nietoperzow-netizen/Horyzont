'use client';

import dynamic from 'next/dynamic';
import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import { LosMapLayer } from './LosMapLayer';

const LosProfileTray = dynamic(
  () => import('./LosProfileTray').then((m) => m.LosProfileTray),
  { ssr: false }
);

export { LosControlsView } from './LosControlsView';
export { LosMapLayer, type CheckLosEventDetail } from './LosMapLayer';
export { LosProfileTray } from './LosProfileTray';
export { useLosStore, type LosStoreState } from './useLosStore';

export const losPlugin = {
  id: 'los' as const,
  name: 'Line-of-Sight Terrain Profile Plugin',
  version: '1.0.0',
  slot: 'main_stage' as const,
  order: 4,
  titleI18nKey: 'los.sectionTitle',
  MapOverlayComponent: LosMapLayer,
  BottomTrayComponent: LosProfileTray,
  init() {
    // Ephemeral LoS terrain overlay; zero JSON/GeoJSON persistence
  },
};

pluginRegistry.register(losPlugin);
