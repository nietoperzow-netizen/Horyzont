'use client';

import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import { PmtilesModule } from './PmtilesModule';

export { PmtilesModule } from './PmtilesModule';
export { PmtilesMapLayer } from './PmtilesMapLayer';
export { PmtilesFloatingPanel } from './PmtilesFloatingPanel';
export { usePmtilesStore } from './pmtilesStore';

export const pmtilesPlugin = {
  id: 'pmtiles' as const,
  name: 'PMTiles Offline Maps Plugin',
  version: '1.0.0',
  slot: 'main_stage' as const,
  order: 7,
  titleI18nKey: 'pmtiles.pluginTitle',
  MapOverlayComponent: PmtilesModule,
  init() {
    // Self-contained PMTiles offline map & DEM plugin
  },
};

pluginRegistry.register(pmtilesPlugin);
