import type { AppModuleId, ExternalPluginId } from '@/lib/store/appStore';
import type { SidebarPanelId } from '@/components/panels/panelRegistry';

export type MobileDrawerSide = 'left' | 'right';

export type MobileDrawerPanelId =
  | SidebarPanelId
  | 'systemActions'
  | ExternalPluginId;

export type MobileSlotActionKind =
  | { type: 'drawer'; panelId: MobileDrawerPanelId; side: MobileDrawerSide }
  | { type: 'toggle_layers' }
  | { type: 'toggle_poi' }
  | { type: 'toggle_drawing' }
  | { type: 'toggle_grid' }
  | { type: 'toggle_los' }
  | { type: 'center_map' };

export interface MobileRailSlotDefinition {
  slotCode: string;
  id: string;
  titleKey: string;
  iconId:
    | 'layers'
    | 'poi'
    | 'drawing'
    | 'symbols'
    | 'workspace'
    | 'chat'
    | 'gpsServer'
    | 'visibility'
    | 'grid'
    | 'los';
  requiredPlugin?: AppModuleId;
  requiresAnyPlugin?: AppModuleId[];
  action: MobileSlotActionKind;
}

/**
 * Declarative slot registry for the Mobile Left Rail.
 * Working slot codes (S01..SNN) are hidden in standard UI and displayed only in Developer Mode
 * so layout positions and drawer sides can be reassigned cleanly without rewriting components.
 */
export const MOBILE_RAIL_SLOTS: MobileRailSlotDefinition[] = [
  {
    slotCode: 'S01',
    id: 'layers',
    titleKey: 'rail.toggleLayerManager',
    iconId: 'layers',
    action: { type: 'toggle_layers' },
  },
  {
    slotCode: 'S02',
    id: 'drawing',
    titleKey: 'rail.toggleDrawingBar',
    iconId: 'drawing',
    action: { type: 'toggle_drawing' },
  },
  {
    slotCode: 'S03',
    id: 'symbols',
    titleKey: 'tabs.symbols',
    iconId: 'symbols',
    action: { type: 'drawer', panelId: 'symbols', side: 'right' },
  },
  {
    slotCode: 'S04',
    id: 'poi',
    titleKey: 'rail.togglePoiPanel',
    iconId: 'poi',
    requiredPlugin: 'poi',
    action: { type: 'toggle_poi' },
  },
  {
    slotCode: 'S05',
    id: 'workspace',
    titleKey: 'tabs.workspace',
    iconId: 'workspace',
    action: { type: 'drawer', panelId: 'workspace', side: 'left' },
  },
  {
    slotCode: 'S06',
    id: 'visibility',
    titleKey: 'tabs.visibility',
    iconId: 'visibility',
    requiresAnyPlugin: ['visibility', 'los'],
    action: { type: 'drawer', panelId: 'visibility', side: 'left' },
  },
  {
    slotCode: 'S07',
    id: 'grid',
    titleKey: 'rail.toggleGridPanel',
    iconId: 'grid',
    action: { type: 'toggle_grid' },
  },
  {
    slotCode: 'S08',
    id: 'los',
    titleKey: 'rail.toggleLosTray',
    iconId: 'los',
    requiredPlugin: 'los',
    action: { type: 'toggle_los' },
  },
  {
    slotCode: 'S09',
    id: 'chat',
    titleKey: 'tabs.chat',
    iconId: 'chat',
    requiredPlugin: 'chat',
    action: { type: 'drawer', panelId: 'chat', side: 'right' },
  },
  {
    slotCode: 'S10',
    id: 'gpsServer',
    titleKey: 'tabs.gpsServer',
    iconId: 'gpsServer',
    requiredPlugin: 'gpsServer',
    action: { type: 'drawer', panelId: 'gpsServer', side: 'right' },
  },
];

export const MOBILE_SYSTEM_MENU_SLOT_CODE = 'SYS';
export const MOBILE_OPTIONS_SLOT_CODE = 'OPT';
export const MOBILE_MAP_MENU_SLOT_CODE = 'MAP';

export const MOBILE_RIGHT_DRAWER_DEFAULT_PANEL: MobileDrawerPanelId = 'symbols';

export function getMobileDrawerPanelTitleKey(panelId: MobileDrawerPanelId): string {
  switch (panelId) {
    case 'systemActions':
      return 'mobileShell.systemMenuTitle';
    case 'visibility':
      return 'tabs.visibility';
    case 'symbols':
      return 'tabs.symbols';
    case 'workspace':
      return 'tabs.workspace';
    case 'chat':
      return 'tabs.chat';
    case 'gpsServer':
      return 'tabs.gpsServer';
    default:
      return 'app.name';
  }
}

export function isMobileSlotVisible(
  slot: MobileRailSlotDefinition,
  disabledModules: AppModuleId[]
): boolean {
  if (slot.requiredPlugin && disabledModules.includes(slot.requiredPlugin)) {
    return false;
  }
  if (
    slot.requiresAnyPlugin &&
    slot.requiresAnyPlugin.every((id) => disabledModules.includes(id))
  ) {
    return false;
  }
  return true;
}
