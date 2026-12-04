export type SidebarPanelId =
  | 'visibility'
  | 'symbols'
  | 'objects'
  | 'reports'
  | 'sync'
  | 'workspace';

export type WorkspaceSlotId = 'left_rail' | 'right_rail' | 'bottom_tray' | 'main_stage';

export interface PanelRegistryEntry {
  id: SidebarPanelId | 'los_profile' | 'map_stage';
  defaultSlot: WorkspaceSlotId;
  order: number;
  titleI18nKey: string;
}

/**
 * Central layout slot registry for standalone UI modules.
 * Moving a panel to a different dock zone only requires updating its slot assignment.
 */
export const PANEL_REGISTRY: PanelRegistryEntry[] = [
  {
    id: 'visibility',
    defaultSlot: 'left_rail',
    order: 1,
    titleI18nKey: 'tabs.visibility',
  },
  {
    id: 'symbols',
    defaultSlot: 'left_rail',
    order: 2,
    titleI18nKey: 'tabs.symbols',
  },
  {
    id: 'objects',
    defaultSlot: 'left_rail',
    order: 3,
    titleI18nKey: 'tabs.objects',
  },
  {
    id: 'reports',
    defaultSlot: 'left_rail',
    order: 4,
    titleI18nKey: 'tabs.reports',
  },
  {
    id: 'sync',
    defaultSlot: 'left_rail',
    order: 5,
    titleI18nKey: 'tabs.syncData',
  },
  {
    id: 'workspace',
    defaultSlot: 'left_rail',
    order: 6,
    titleI18nKey: 'tabs.workspace',
  },
  {
    id: 'map_stage',
    defaultSlot: 'main_stage',
    order: 1,
    titleI18nKey: 'app.name',
  },
  {
    id: 'los_profile',
    defaultSlot: 'bottom_tray',
    order: 1,
    titleI18nKey: 'visibility.profileTitle',
  },
];

export function getPanelsForSlot(slot: WorkspaceSlotId): PanelRegistryEntry[] {
  return PANEL_REGISTRY.filter((p) => p.defaultSlot === slot).sort(
    (a, b) => a.order - b.order
  );
}
