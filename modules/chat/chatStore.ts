import { create } from 'zustand';

export interface ChatMessage {
  id: string;
  authorId: string;
  authorName: string;
  channel: string;
  text: string;
  createdAt: string;
  lat?: number | null;
  lon?: number | null;
}

export interface ChatPluginState {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
  messages: ChatMessage[];
  addMessage: (msg: Omit<ChatMessage, 'id' | 'createdAt'>) => void;
  activeChannel: string;
  setActiveChannel: (ch: string) => void;
}

export const useChatStore = create<ChatPluginState>((set) => ({
  isOpen: false,
  setIsOpen: (isOpen) => set({ isOpen }),
  messages: [],
  addMessage: (msg) =>
    set((state) => ({
      messages: [
        ...state.messages,
        {
          ...msg,
          id: `chat-${Date.now().toString(36)}`,
          createdAt: new Date().toISOString(),
        },
      ],
    })),
  activeChannel: 'tactical',
  setActiveChannel: (activeChannel) => set({ activeChannel }),
}));
