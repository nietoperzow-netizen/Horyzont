'use client';

import React, { useState } from 'react';
import { LocateFixed, Send } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type {
  DeliveryChannel,
  FieldReport,
  MapObject,
  OperatorProfile,
  ReportPriority,
} from '@/lib/types/domain';
import { PanelFrame } from './panels/PanelFrame';

interface ReportsPanelProps {
  reports: FieldReport[];
  objects: MapObject[];
  operators: OperatorProfile[];
  activeChannel: DeliveryChannel;
  observerLat: number;
  observerLon: number;
  onSendReport: (input: {
    priority: ReportPriority;
    text: string;
    linkedObjectId: string | null;
    attachObserverCoords: boolean;
    channel: DeliveryChannel;
  }) => void;
  onCenterOnCoords: (lat: number, lon: number) => void;
}

const PRIORITY_COLOR: Record<ReportPriority, string> = {
  routine: 'text-[var(--text-muted)]',
  priority: 'text-[var(--status-warning)]',
  urgent: 'text-[var(--status-blocked)] font-medium',
};

export function ReportsPanel({
  reports,
  objects,
  operators,
  activeChannel,
  observerLat,
  observerLon,
  onSendReport,
  onCenterOnCoords,
}: ReportsPanelProps) {
  const { t } = useI18n();
  const [priority, setPriority] = useState<ReportPriority>('routine');
  const [channel, setChannel] = useState<DeliveryChannel>(activeChannel);
  const [linkedObjectId, setLinkedObjectId] = useState<string>('');
  const [attachObserverCoords, setAttachObserverCoords] = useState(true);
  const [text, setText] = useState('');
  const [filterPriority, setFilterPriority] = useState<'all' | ReportPriority>('all');

  const onlineCount = operators.filter((o) => o.online).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSendReport({
      priority,
      text: text.trim(),
      linkedObjectId: linkedObjectId || null,
      attachObserverCoords,
      channel,
    });
    setText('');
  };

  const filtered =
    filterPriority === 'all'
      ? reports
      : reports.filter((r) => r.priority === filterPriority);

  return (
    <PanelFrame
      panelId="reports"
      title={t('reports.sectionTitle')}
      headerRight={
        <span className="text-[11px] font-mono tabular-nums text-[var(--text-muted)]">
          {onlineCount}/{operators.length} {t('reports.operatorsUnit')}
        </span>
      }
    >
      <div className="space-y-4">
        {/* Compose Form */}
        <form
          onSubmit={handleSubmit}
          className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5"
        >
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-xs text-[var(--text-muted)]">
                {t('reports.priorityLabel')}
              </span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ReportPriority)}
                className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
              >
                <option value="routine">{t('reports.priorities.routine')}</option>
                <option value="priority">{t('reports.priorities.priority')}</option>
                <option value="urgent">{t('reports.priorities.urgent')}</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-xs text-[var(--text-muted)]">
                {t('reports.channelLabel')}
              </span>
              <select
                value={channel}
                onChange={(e) => setChannel(e.target.value as DeliveryChannel)}
                className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
              >
                <option value="hub_custom">{t('reports.channels.hub_custom')}</option>
                <option value="signal_bridge">
                  {t('reports.channels.signal_bridge')}
                </option>
                <option value="self_hosted">{t('reports.channels.self_hosted')}</option>
                <option value="radio_lora_vhf">
                  {t('reports.channels.radio_lora_vhf')}
                </option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs text-[var(--text-muted)]">
              {t('reports.linkedObject')}
            </span>
            <select
              value={linkedObjectId}
              onChange={(e) => setLinkedObjectId(e.target.value)}
              className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            >
              <option value="">{t('reports.noLinkedObject')}</option>
              {objects.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.lat.toFixed(4)}, {o.lon.toFixed(4)})
                </option>
              ))}
            </select>
          </label>

          {!linkedObjectId && (
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={attachObserverCoords}
                onChange={(e) => setAttachObserverCoords(e.target.checked)}
                className="rounded-[3px] border-[var(--border-hover)] bg-[var(--surface-primary)] accent-[var(--accent-primary)]"
              />
              <span className="truncate font-mono text-[11px]">
                {t('reports.useMapCenter')} ({observerLat.toFixed(4)},{' '}
                {observerLon.toFixed(4)})
              </span>
            </label>
          )}

          <textarea
            rows={2}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('reports.messagePlaceholder')}
            className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-normal transition-colors cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>{t('reports.sendBtn')}</span>
          </button>
        </form>

        {/* Filter Segmented Bar */}
        <div className="flex items-center gap-1 p-1 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px]">
          {(['all', 'routine', 'priority', 'urgent'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilterPriority(f)}
              className={`flex-1 py-1 text-[11px] font-mono rounded-[4px] transition-colors cursor-pointer whitespace-nowrap ${
                filterPriority === f
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {f === 'all' ? t('reports.filterAll') : t(`reports.priorities.${f}`)}
            </button>
          ))}
        </div>

        {/* Reports Feed */}
        {filtered.length === 0 ? (
          <div className="p-4 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] text-xs text-[var(--text-muted)] text-center">
            {t('reports.empty')}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] rounded-[6px] bg-[var(--surface-primary)] overflow-hidden">
            {filtered.map((rep) => {
              const linked = rep.linkedObjectId
                ? objects.find((o) => o.id === rep.linkedObjectId)
                : null;
              return (
                <div key={rep.id} className="p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5 text-[var(--text-muted)] min-w-0">
                      <span className="font-mono font-medium text-[var(--text-primary)]">
                        {rep.authorId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-mono ${PRIORITY_COLOR[rep.priority]}`}>
                        {t(`reports.priorities.${rep.priority}`)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono truncate text-[var(--status-clear)]">
                        {t(`status.${rep.syncStatus}`)}
                      </span>
                    </div>
                    <span className="font-mono tabular-nums text-[var(--text-subtle)] shrink-0">
                      {rep.createdAt.slice(11, 16)} UTC
                    </span>
                  </div>

                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    {rep.text}
                  </p>

                  <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] pt-0.5">
                    <span className="truncate">
                      {t(`reports.channels.${rep.targetChannel}`)}
                      {linked ? ` · ${linked.name}` : ''}
                    </span>
                    {rep.lat !== null && rep.lon !== null && (
                      <button
                        type="button"
                        onClick={() => onCenterOnCoords(rep.lat!, rep.lon!)}
                        className="flex items-center gap-1 font-mono tabular-nums text-[var(--text-primary)] hover:underline shrink-0 cursor-pointer"
                      >
                        <LocateFixed className="w-3 h-3" />
                        <span>
                          {rep.lat.toFixed(4)}, {rep.lon.toFixed(4)}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PanelFrame>
  );
}
