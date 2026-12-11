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
  messages: [
    {
      id: 'chat-1',
      authorId: 'OP-01',
      authorName: 'OP-01 · Koordynator Hub',
      channel: 'tactical',
      text: 'Wszyscy operatorzy: zgłosić gotowość w rejonie PO-1.',
      createdAt: new Date(Date.now() - 300_000).toISOString(),
    },
    {
      id: 'chat-2',
      authorId: 'OP-02',
      authorName: 'OP-02 · Obserwator Alfa',
      channel: 'tactical',
      text: 'Alfa na pozycji na grzbiecie. Widoczność bezpośrednia dobra.',
      createdAt: new Date(Date.now() - 120_000).toISOString(),
      lat: 49.4218,
      lon: 20.9012,
    },
  ],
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
