'use client';

import React, { useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  Download,
  FileCode,
  FileText,
  Radio,
  RefreshCw,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { compactRadioAdapter } from '@/lib/adapters/compactRadioAdapter';
import type {
  AppStateBundle,
  ChannelConfig,
  DeliveryChannel,
  SyncQueueItem,
  ViewshedResult,
} from '@/lib/types/domain';
import { generateOperationalMarkdown } from '@/lib/formats/markdownGenerator';
import { PanelFrame } from './panels/PanelFrame';

interface SyncDataPanelProps {
  bundle: AppStateBundle;
  viewshedResult: ViewshedResult | null;
  networkMode: 'online_hub' | 'offgrid';
  onFlushQueue: () => void;
  onClearDelivered: () => void;
  onUpdateChannelConfig: (channel: DeliveryChannel, endpointHint: string) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => { ok: boolean };
  onDownloadMarkdown: () => void;
  onResetDemo: () => void;
}

export function SyncDataPanel({
  bundle,
  viewshedResult,
  networkMode,
  onFlushQueue,
  onClearDelivered,
  onUpdateChannelConfig,
  onExportJson,
  onImportJson,
  onDownloadMarkdown,
  onResetDemo,
}: SyncDataPanelProps) {
  const { locale, t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importStatus, setImportStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [mdMode, setMdMode] = useState<'rendered' | 'raw'>('rendered');

  const pendingItems: SyncQueueItem[] = bundle.outbox.filter(
    (q) => q.status === 'pending'
  );
  const deliveredCount = bundle.outbox.length - pendingItems.length;

  // Live compact LoRa/VHF JSON preview from latest report or latest object
  const sampleRadio =
    bundle.reports.length > 0
      ? compactRadioAdapter.encodeReport(bundle.reports[0])
      : bundle.objects.length > 0
        ? compactRadioAdapter.encodeObject(bundle.objects[0])
        : null;

  const markdownDoc = generateOperationalMarkdown(bundle, viewshedResult, locale);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = onImportJson(text);
    setImportStatus(res.ok ? 'ok' : 'err');
    e.target.value = '';
  };

  return (
    <PanelFrame panelId="sync" title={t('sync.sectionTitle')}>
      <div className="space-y-4">
        {/* Honest Browser vs Raspberry Pi Hub Notice */}
        <p className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] text-xs text-[var(--text-secondary)] leading-relaxed">
          {t('sync.honestyNotice')}
        </p>

        {/* Offgrid Outbox Queue */}
        <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-muted)]">
              {t('sync.pendingItems')}:{' '}
              <strong className="font-mono tabular-nums text-[var(--status-warning)] font-medium">
                {pendingItems.length}
              </strong>
            </span>
            <span className="text-[var(--text-muted)]">
              {t('sync.deliveredItems')}:{' '}
              <strong className="font-mono tabular-nums text-[var(--status-clear)] font-medium">
                {deliveredCount}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={networkMode === 'offgrid' || pendingItems.length === 0}
              onClick={onFlushQueue}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40 text-[var(--accent-primary-fg)] text-xs font-normal transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('sync.flushQueueBtn')}</span>
            </button>

            {deliveredCount > 0 && (
              <button
                type="button"
                onClick={onClearDelivered}
                className="px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] cursor-pointer"
              >
                {t('sync.clearDeliveredBtn')}
              </button>
            )}
          </div>

          {bundle.outbox.length === 0 ? (
            <div className="text-xs text-[var(--text-muted)] pt-1 flex items-center gap-1.5">
              <span className="font-mono text-[var(--status-clear)]" aria-hidden="true">
                ✓
              </span>
              <span>{t('sync.queueEmpty')}</span>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)] max-h-40 overflow-y-auto">
              {bundle.outbox.slice(0, 12).map((item) => (
                <div key={item.id} className="py-2 text-[11px] space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[var(--text-primary)] truncate">
                      {item.entityType} · {item.channel}
                    </span>
                    <span
                      className={`font-mono tabular-nums shrink-0 ${
                        item.status === 'pending'
                          ? 'text-[var(--status-warning)]'
                          : 'text-[var(--status-clear)]'
                      }`}
                    >
                      {item.status === 'delivered' ? '✓ ' : ''}
                      {item.byteSize} {t('sync.bytes')}
                    </span>
                  </div>
                  <div className="text-[var(--text-muted)] truncate">
                    {item.summary}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Extensible Communication Ports (Hub WS / Signal / Self-hosted / LoRa) */}
        <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5">
          <div className="font-mono text-[11px] font-medium uppercase tracking-[0.071em] text-[var(--text-primary)]">
            {t('sync.channelPortsTitle')}
          </div>
          <div className="space-y-2">
            {bundle.channelConfigs.map((cfg: ChannelConfig) => (
              <label key={cfg.channel} className="block space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">
                  {t(`reports.channels.${cfg.channel}`)}
                </span>
                <input
                  type="text"
                  value={cfg.endpointHint}
                  onChange={(e) => onUpdateChannelConfig(cfg.channel, e.target.value)}
                  className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-[11px] font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </label>
            ))}
          </div>
        </div>

        {/* Compact Radio Packet Preview (Typeset CLI Output Panel) */}
        {sampleRadio && (
          <div className="p-4 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.071em] text-[var(--text-primary)]">
                <Radio className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                <span>{t('sync.radioPreviewTitle')}</span>
              </span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  sampleRadio.byteSize <= compactRadioAdapter.recommendedMaxBytes
                    ? 'text-[var(--status-clear)]'
                    : 'text-[var(--status-blocked)]'
                }`}
              >
                {sampleRadio.byteSize <= compactRadioAdapter.recommendedMaxBytes
                  ? '✓ '
                  : ''}
                {sampleRadio.byteSize} / {compactRadioAdapter.recommendedMaxBytes}{' '}
                {t('sync.bytes')}
              </span>
            </div>
            <pre className="p-3 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] text-[12px] font-mono text-[var(--text-primary)] overflow-x-auto leading-relaxed">
              <span className="select-none mr-1.5 text-[var(--text-primary)]">▲</span>
              {sampleRadio.json}
            </pre>
          </div>
        )}

        {/* JSON & Markdown Export / Import */}
        <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5">
          <div className="font-mono text-[11px] font-medium uppercase tracking-[0.071em] text-[var(--text-primary)]">
            {t('sync.formatsTitle')}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
            >
              <FileCode className="w-3.5 h-3.5 text-[var(--text-primary)]" />
              <span>{t('sync.exportJsonBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[var(--text-primary)]" />
              <span>{t('sync.importJsonBtn')}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {importStatus !== 'idle' && (
            <div
              className={`text-xs font-mono ${
                importStatus === 'ok'
                  ? 'text-[var(--status-clear)]'
                  : 'text-[var(--status-blocked)]'
              }`}
            >
              {importStatus === 'ok'
                ? `✓ ${t('sync.importSuccess')}`
                : t('sync.importError')}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onDownloadMarkdown}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[var(--status-clear)]" />
              <span>{t('sync.downloadMdBtn')}</span>
            </button>

            <button
              type="button"
              onClick={onResetDemo}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--status-blocked)]/50 text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('sync.resetDemoBtn')}</span>
            </button>
          </div>
        </div>

        {/* Markdown Live Preview */}
        <div className="p-3.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.071em] text-[var(--text-primary)]">
              <FileText className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span>{t('sync.mdPreviewTitle')}</span>
            </span>
            <div className="flex items-center bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] p-0.5 text-[11px] font-mono">
              <button
                type="button"
                onClick={() => setMdMode('rendered')}
                className={`px-2 py-0.5 rounded-[4px] cursor-pointer ${
                  mdMode === 'rendered'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                MD
              </button>
              <button
                type="button"
                onClick={() => setMdMode('raw')}
                className={`px-2 py-0.5 rounded-[4px] cursor-pointer ${
                  mdMode === 'raw'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Raw
              </button>
            </div>
          </div>

          {mdMode === 'raw' ? (
            <pre className="p-3 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] text-[11px] font-mono text-[var(--text-secondary)] max-h-52 overflow-y-auto whitespace-pre-wrap">
              {markdownDoc}
            </pre>
          ) : (
            <div className="p-3 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] text-xs text-[var(--text-secondary)] max-h-52 overflow-y-auto space-y-2 [&_h1]:text-sm [&_h1]:font-medium [&_h1]:text-[var(--text-primary)] [&_h2]:text-xs [&_h2]:font-medium [&_h2]:text-[var(--text-primary)] [&_h2]:pt-1 [&_h3]:text-xs [&_h3]:font-medium [&_h3]:text-[var(--text-primary)] [&_code]:font-mono [&_code]:text-[11px] [&_code]:text-[var(--status-clear)] [&_ul]:list-disc [&_ul]:pl-4">
              <Markdown>{markdownDoc}</Markdown>
            </div>
          )}
        </div>
      </div>
    </PanelFrame>
  );
}
