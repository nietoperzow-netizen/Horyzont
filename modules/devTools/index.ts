'use client';

import type { ComponentProps } from 'react';
import dynamic from 'next/dynamic';
import { pluginRegistry, type HorizonPlugin } from '@/lib/plugins/pluginRegistry';

const DevToolsModule = dynamic<
  ComponentProps<NonNullable<HorizonPlugin['MapOverlayComponent']>>
>(
  () => import('./DevToolsModule').then((m) => m.DevToolsModule),
  { ssr: false }
);

export { DevToolsFloatingPanel } from './DevToolsFloatingPanel';
export { DevMockGpsMapLayer } from './DevMockGpsMapLayer';
export { DevToolsModule } from './DevToolsModule';
export { DEV_MOCK_GPS_ID, useDevToolsStore } from './devToolsStore';

export const devToolsPlugin = {
  id: 'devTools' as const,
  name: 'Developer & Demo Tools Plugin',
  version: '1.0.0',
  slot: 'main_stage' as const,
  order: 9,
  titleI18nKey: 'devTools.title',
  MapOverlayComponent: DevToolsModule,
  init() {
    // Ephemeral dev & demo simulation tools; unmounts cleanly without affecting core or gpsServer
  },
};

pluginRegistry.register(devToolsPlugin);
