import { pluginRegistry } from '@/lib/plugins/pluginRegistry';
import { ChatPanel } from './ChatPanel';

export const chatPlugin = {
  id: 'chat' as const,
  name: 'Secure Tactical Chat Plugin',
  version: '1.0.0',
  panelId: 'chat' as const,
  slot: 'left_rail' as const,
  order: 4,
  titleI18nKey: 'tabs.chat',
  PanelComponent: ChatPanel,
  init() {
    // Registered successfully into plugin system
  },
};

// Auto-register chat plugin
pluginRegistry.register(chatPlugin);
