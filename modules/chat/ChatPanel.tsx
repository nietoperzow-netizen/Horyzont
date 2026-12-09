'use client';

import React, { useState } from 'react';
import { MapPin, Send } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { useChatStore } from './chatStore';
import { useAppStore } from '@/lib/store/appStore';
import { PanelFrame } from '@/components/panels/PanelFrame';
import { SegmentedControl } from '@/ui/SegmentedControl';

export function ChatPanel() {
  const { t } = useI18n();
  const { messages, addMessage, activeChannel, setActiveChannel } = useChatStore();
  const operatorIdentity = useAppStore((s) => s.operatorIdentity);
  const mapContext = useAppStore((s) => s.mapContext);
  const [inputText, setInputText] = useState('');
  const [attachCoords, setAttachCoords] = useState(false);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inputText.trim();
    if (!clean) return;

    const authorName = operatorIdentity.displayName.trim() || operatorIdentity.uid;
    addMessage({
      authorId: operatorIdentity.uid,
      authorName,
      channel: activeChannel,
      text: clean,
      lat: attachCoords ? mapContext.lat : null,
      lon: attachCoords ? mapContext.lon : null,
    });
    setInputText('');
    setAttachCoords(false);
  };

  return (
    <PanelFrame
      panelId="chat"
      title={t('chat.title')}
      scrollable={false}
      bodyClassName="flex-1 min-h-0 flex flex-col"
    >
      {/* Channel selector header */}
      <div className="shrink-0 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)]">
        <SegmentedControl
          fullWidth
          size="sm"
          ariaLabel={t('chat.title')}
          value={activeChannel}
          onChange={setActiveChannel}
          options={[
            { value: 'tactical', label: <span className="font-mono">{t('chat.channelTactical')}</span> },
            { value: 'hq_direct', label: <span className="font-mono">{t('chat.channelHq')}</span> },
            { value: 'broadcast', label: <span className="font-mono">{t('chat.channelGeneral')}</span> },
          ]}
        />
      </div>

      {/* Message history */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5 bg-[var(--surface-inset)]">
        {messages.map((m) => {
          const isOwn = m.authorId === operatorIdentity.uid;
          return (
            <div
              key={m.id}
              className={`p-2.5 rounded-[6px] border text-xs space-y-1 ${
                isOwn
                  ? 'bg-[var(--surface-primary)] border-[var(--border-strong)] ml-4'
                  : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] mr-4'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[var(--text-muted)]">
                <span className="font-medium text-[var(--text-primary)] truncate">{m.authorName}</span>
                <span className="tabular-nums shrink-0">{m.createdAt.slice(11, 16)}</span>
              </div>
              <p className="text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">{m.text}</p>
              {typeof m.lat === 'number' && typeof m.lon === 'number' && (
                <div className="pt-1 flex items-center gap-1 font-mono text-[10px] text-[var(--status-clear)]">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>
                    {m.lat.toFixed(4)}, {m.lon.toFixed(4)}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Message compose form */}
      <form onSubmit={handleSend} className="shrink-0 p-3 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAttachCoords(!attachCoords)}
            className={`min-h-[44px] md:min-h-[36px] px-2.5 rounded-[6px] border text-[11px] font-mono flex items-center gap-1 cursor-pointer transition-colors ${
              attachCoords
                ? 'bg-[var(--status-clear)]/15 border-[var(--status-clear)] text-[var(--status-clear)]'
                : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
            title={t('chat.attachMapCoords')}
            aria-label={t('chat.attachMapCoords')}
            aria-pressed={attachCoords}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>{t('chat.gpsShort')}</span>
          </button>
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={t('chat.inputPlaceholder')}
            aria-label={t('chat.inputPlaceholder')}
            className="flex-1 min-h-[44px] md:min-h-[36px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-3 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          <button
            type="submit"
            disabled={!inputText.trim()}
            aria-label={t('chat.inputPlaceholder')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[36px] px-3 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-[var(--accent-primary-fg)] text-xs font-medium flex items-center justify-center cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </PanelFrame>
  );
}
