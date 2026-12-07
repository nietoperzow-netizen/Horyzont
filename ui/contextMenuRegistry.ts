import type {
  MapContextMenuSection,
  MapContextMenuTarget,
} from '@/lib/map/contextMenuTypes';

export type ContextMenuProviderScope = 'module' | 'overlay' | 'core';

export type ContextMenuActionsFactory =
  | MapContextMenuSection[]
  | ((target: MapContextMenuTarget) => MapContextMenuSection[]);

export interface ContextMenuRegistrationOptions {
  /**
   * - 'module': shown first when `activeModule === moduleId`
   * - 'overlay': queried regardless of active module when relevant to target (e.g. Weather ROI)
   * - 'core': baseline actions always included as fallback/footer section
   */
  scope?: ContextMenuProviderScope;
  order?: number;
}

interface ContextMenuEntry {
  moduleId: string;
  scope: ContextMenuProviderScope;
  order: number;
  actions: ContextMenuActionsFactory;
}

class ContextMenuRegistry {
  private entries = new Map<string, ContextMenuEntry>();
  private activeModuleId = 'core';
  private listeners = new Set<() => void>();

  register(
    moduleId: string,
    actions: ContextMenuActionsFactory,
    options: ContextMenuRegistrationOptions = {}
  ): () => void {
    const scope: ContextMenuProviderScope =
      options.scope ?? (moduleId === 'core' ? 'core' : 'module');
    const order = options.order ?? (scope === 'module' ? 10 : scope === 'overlay' ? 50 : 100);

    this.entries.set(moduleId, {
      moduleId,
      scope,
      order,
      actions,
    });
    this.notify();

    return () => {
      this.unregister(moduleId);
    };
  }

  unregister(moduleId: string): void {
    if (this.entries.delete(moduleId)) {
      this.notify();
    }
  }

  setActive(moduleId: string): void {
    if (this.activeModuleId === moduleId) return;
    this.activeModuleId = moduleId || 'core';
    this.notify();
  }

  getActiveModule(): string {
    return this.activeModuleId;
  }

  getActiveActions(target: MapContextMenuTarget): MapContextMenuSection[] {
    const sections: MapContextMenuSection[] = [];
    const seenIds = new Set<string>();

    const appendResolved = (entry: ContextMenuEntry) => {
      const resolved =
        typeof entry.actions === 'function' ? entry.actions(target) : entry.actions;
      for (const section of resolved) {
        if (seenIds.has(section.id) || section.actions.length === 0) continue;
        seenIds.add(section.id);
        sections.push(section);
      }
    };

    // 1. Active module actions (when active module is not 'core')
    if (this.activeModuleId && this.activeModuleId !== 'core') {
      const activeEntry = this.entries.get(this.activeModuleId);
      if (activeEntry && activeEntry.scope === 'module') {
        appendResolved(activeEntry);
      }
    }

    // 2. Always-available / target-aware overlay sections sorted by order
    const overlayEntries = Array.from(this.entries.values())
      .filter((entry) => entry.scope === 'overlay')
      .sort((a, b) => a.order - b.order);
    for (const entry of overlayEntries) {
      appendResolved(entry);
    }

    // 3. Core baseline sections sorted by order
    const coreEntries = Array.from(this.entries.values())
      .filter((entry) => entry.scope === 'core')
      .sort((a, b) => a.order - b.order);
    for (const entry of coreEntries) {
      appendResolved(entry);
    }

    return sections;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const contextMenuRegistry = new ContextMenuRegistry();

export function registerContextMenuActions(
  moduleId: string,
  actions: ContextMenuActionsFactory,
  options?: ContextMenuRegistrationOptions
): () => void {
  return contextMenuRegistry.register(moduleId, actions, options);
}

export function unregisterContextMenuActions(moduleId: string): void {
  contextMenuRegistry.unregister(moduleId);
}

export function setActiveContextMenuModule(moduleId: string): void {
  contextMenuRegistry.setActive(moduleId);
}

export function getActiveContextMenuActions(
  target: MapContextMenuTarget
): MapContextMenuSection[] {
  return contextMenuRegistry.getActiveActions(target);
}
