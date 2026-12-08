import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import { PoiFloatingPanel } from './PoiFloatingPanel';
import { PoiMapOverlay } from './PoiMapOverlay';
import { usePoiStore } from './usePoiStore';

export { PoiFloatingPanel, PoiCatalogContent } from './PoiFloatingPanel';
export { PoiMapOverlay } from './PoiMapOverlay';
export { usePoiStore } from './usePoiStore';

export const poiPlugin = {
  id: 'poi' as const,
  name: 'POI Catalog Plugin',
  version: '1.0.0',
  slot: 'main_stage' as const,
  order: 2,
  titleI18nKey: 'poi.title',
  MapOverlayComponent: PoiMapOverlay,
  init() {
    // Registered cleanly into plugin system; panel & map overlay stay fault-isolated
  },
};

pluginRegistry.register(poiPlugin);
