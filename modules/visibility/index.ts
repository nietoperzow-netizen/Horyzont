'use client';

import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import { VisibilityMapLayer } from './VisibilityMapLayer';

export { VisibilityModule } from './VisibilityModule';
export { VisibilityMapLayer, type SetObserverEventDetail } from './VisibilityMapLayer';
export { useVisibilityStore } from './useVisibilityStore';

export const visibilityPlugin = {
  id: 'visibility' as const,
  name: 'Visibility & Viewshed Overlay Plugin',
  version: '1.0.0',
  panelId: 'visibility' as const,
  slot: 'main_stage' as const,
  order: 3,
  titleI18nKey: 'visibility.sectionTitle',
  MapOverlayComponent: VisibilityMapLayer,
  init() {
    // Ephemeral visual viewshed overlay; zero JSON/GeoJSON persistence
  },
};

pluginRegistry.register(visibilityPlugin);
