import type { ComponentType } from 'react';
import type { AppModuleId } from '@/lib/store/appStore';
import type { SidebarPanelId, WorkspaceSlotId } from '@/components/panels/panelRegistry';

export interface HorizonPlugin {
  readonly id: AppModuleId;
  readonly name: string;
  readonly version: string;
  panelId?: string;
  slot?: WorkspaceSlotId;
  order?: number;
  iconName?: string;
  titleI18nKey?: string;
  PanelComponent?: ComponentType;
  MapOverlayComponent?: ComponentType<{
    map: any;
    mapLoaded: boolean;
    basemapMode: 'osm' | 'dark';
    suppressInteractions?: boolean;
    isOffgrid?: boolean;
    topRightControlHost?: HTMLElement | null;
    bottomLeftControlHost?: HTMLElement | null;
    floatingPanelHost?: HTMLElement | null;
  }>;
  BottomTrayComponent?: ComponentType;
  HeaderControlComponent?: ComponentType<{
    variant: 'header' | 'mobileMenu';
    onAction?: () => void;
  }>;
  init?: () => void;
  destroy?: () => void;
}

class PluginRegistry {
  private plugins = new Map<AppModuleId, HorizonPlugin>();

  register(plugin: HorizonPlugin): void {
    if (this.plugins.has(plugin.id)) return;
    this.plugins.set(plugin.id, plugin);
    if (typeof plugin.init === 'function') {
      try {
        plugin.init();
      } catch {
        // Suppress plugin init errors
      }
    }
  }

  unregister(pluginId: AppModuleId): void {
    const plugin = this.plugins.get(pluginId);
    if (plugin && typeof plugin.destroy === 'function') {
      try {
        plugin.destroy();
      } catch {
        // Suppress plugin destroy errors
      }
    }
    this.plugins.delete(pluginId);
  }

  get(pluginId: AppModuleId): HorizonPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  getAll(): HorizonPlugin[] {
    return Array.from(this.plugins.values());
  }

  getPanels(): Array<{ pluginId: AppModuleId; panelId: SidebarPanelId; titleI18nKey: string; order: number }> {
    const list: Array<{ pluginId: AppModuleId; panelId: SidebarPanelId; titleI18nKey: string; order: number }> = [];
    for (const p of this.plugins.values()) {
      if (p.panelId && p.titleI18nKey) {
        list.push({
          pluginId: p.id,
          panelId: p.panelId as SidebarPanelId,
          titleI18nKey: p.titleI18nKey,
          order: p.order ?? 99,
        });
      }
    }
    return list.sort((a, b) => a.order - b.order);
  }
}

export const pluginRegistry = new PluginRegistry();
