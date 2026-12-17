import { useSyncExternalStore, type ComponentType } from 'react';
import type { AppModuleId } from '@/lib/store/appStore';
import type { SidebarPanelId, WorkspaceSlotId } from '@/components/panels/panelRegistry';
import type { Locale } from '@/lib/types/domain';

export type PluginDesktopPlacement = 'left_drawer' | 'floating' | 'bottom_tray';
export type PluginMobilePlacement = 'left_drawer' | 'right_drawer';

export interface PluginPlacement {
  desktop?: PluginDesktopPlacement;
  mobile?: PluginMobilePlacement;
}

export type LocalizedPluginTitle = string | { pl: string; en: string };

export interface HorizonPlugin {
  readonly id: AppModuleId;
  readonly name: string;
  readonly version: string;
  readonly isExternal?: boolean;
  readonly title?: LocalizedPluginTitle;
  readonly placement?: PluginPlacement;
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

export function resolvePluginTitle(
  plugin: Pick<HorizonPlugin, 'name' | 'title' | 'titleI18nKey'>,
  locale: Locale,
  t: (key: string) => string
): string {
  if (plugin.titleI18nKey) {
    const translated = t(plugin.titleI18nKey);
    if (translated && translated !== plugin.titleI18nKey) {
      return translated;
    }
  }
  if (typeof plugin.title === 'string' && plugin.title.trim()) {
    return plugin.title.trim();
  }
  if (plugin.title && typeof plugin.title === 'object') {
    const localized = locale === 'pl' ? plugin.title.pl : plugin.title.en;
    const fallback = plugin.title.en || plugin.title.pl;
    if (localized?.trim()) return localized.trim();
    if (fallback?.trim()) return fallback.trim();
  }
  return plugin.name;
}

class PluginRegistry {
  private plugins = new Map<AppModuleId, HorizonPlugin>();
  private listeners = new Set<() => void>();
  private snapshot: HorizonPlugin[] = [];

  private rebuildSnapshot(): void {
    this.snapshot = Array.from(this.plugins.values());
  }

  private notify(): void {
    this.rebuildSnapshot();
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // Keep registry notifications resilient
      }
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  register(plugin: HorizonPlugin): void {
    if (this.plugins.has(plugin.id)) return;
    this.plugins.set(plugin.id, plugin);
    if (typeof plugin.init === 'function') {
      try {
        plugin.init();
      } catch {
        // Suppress plugin init errors so a faulty plugin never blocks the host
      }
    }
    this.notify();
  }

  unregister(pluginId: AppModuleId): void {
    const plugin = this.plugins.get(pluginId);
    if (!plugin) return;
    if (typeof plugin.destroy === 'function') {
      try {
        plugin.destroy();
      } catch {
        // Suppress plugin destroy errors
      }
    }
    this.plugins.delete(pluginId);
    this.notify();
  }

  get(pluginId: AppModuleId): HorizonPlugin | undefined {
    return this.plugins.get(pluginId);
  }

  getAll(): HorizonPlugin[] {
    return this.snapshot;
  }

  getAllSnapshot = (): HorizonPlugin[] => {
    return this.snapshot;
  };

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

const subscribeRegistry = (cb: () => void) => pluginRegistry.subscribe(cb);
const getRegistrySnapshot = () => pluginRegistry.getAllSnapshot();

export function useRegisteredPlugins(): HorizonPlugin[] {
  return useSyncExternalStore(
    subscribeRegistry,
    getRegistrySnapshot,
    getRegistrySnapshot
  );
}
