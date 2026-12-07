import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import { GpsServerMapLayer } from './GpsServerMapLayer';
import { GpsServerPanel } from './GpsServerPanel';

export const gpsServerPlugin = {
  id: 'gpsServer' as const,
  name: 'GPS Server Telemetry Plugin',
  version: '1.0.0',
  panelId: 'gpsServer' as const,
  slot: 'left_rail' as const,
  order: 5,
  titleI18nKey: 'tabs.gpsServer',
  PanelComponent: GpsServerPanel,
  MapOverlayComponent: GpsServerMapLayer,
  init() {
    // Registered successfully into plugin system
  },
};

pluginRegistry.register(gpsServerPlugin);
