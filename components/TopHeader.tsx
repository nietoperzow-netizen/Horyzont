'use client';

import React from 'react';
import { Download, Radio, Wifi, WifiOff } from 'lucide-react';
import { getBrandFullName, getBrandShortName } from '@/lib/config/appBrand';
import { useI18n } from '@/lib/i18n';
import { useTheme, type ThemeMode } from '@/lib/theme';
import { APP_VERSION } from '@/lib/version';
import type { Locale, OperatorProfile } from '@/lib/types/domain';

interface TopHeaderProps {
  networkMode: 'online_hub' | 'offgrid';
  onToggleNetworkMode: () => void;
  pendingQueueCount: number;
  operators: OperatorProfile[];
  activeOperatorId: string;
  onChangeOperator: (id: string) => void;
  onExportJson: () => void;
  onOpenChangelog: () => void;
}

export function TopHeader({
  networkMode,
  onToggleNetworkMode,
  pendingQueueCount,
  operators,
  activeOperatorId,
  onChangeOperator,
  onExportJson,
  onOpenChangelog,
}: TopHeaderProps) {
  const { locale, setLocale, t } = useI18n();
  const { theme, setTheme } = useTheme();
  const isOnline = networkMode === 'online_hub';

  return (
    <header className="h-14 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)]/90 backdrop-blur-md px-5 flex items-center justify-between gap-8 overflow-x-auto">
      {/* Zone 1: Brand Wordmark (no icon) + Version trigger */}
      <div className="flex items-center gap-2.5 shrink-0">
        <span
          className="font-[family-name:var(--font-display)] text-[18px] font-medium tracking-[-0.02em] text-[var(--text-primary)] whitespace-nowrap"
          title={getBrandFullName(locale)}
        >
          {getBrandShortName(locale)}
        </span>
        <span className="text-[var(--text-subtle)] font-mono text-xs" aria-hidden="true">
          /
        </span>
        <button
          type="button"
          onClick={onOpenChangelog}
          className="font-mono tabular-nums text-[11px] tracking-[0.04em] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title={t('app.changelogTitle')}
        >
          v{APP_VERSION}
        </button>
      </div>

      {/* Zone 2 & 3: Operational Status, Operator, Theme & Language Controls, Primary Export */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Network / Offgrid Simulation Switch */}
        <button
          type="button"
          onClick={onToggleNetworkMode}
          title={isOnline ? t('header.toggleToOffgrid') : t('header.toggleToOnline')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-[6px] border font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isOnline
              ? 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--status-clear)] hover:border-[var(--border-hover)]'
              : 'bg-[var(--surface-primary)] border-[var(--status-warning)]/50 text-[var(--status-warning)] hover:border-[var(--status-warning)]'
          }`}
        >
          {isOnline ? (
            <Wifi className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{isOnline ? t('header.onlineHub') : t('header.offgridMode')}</span>
          {pendingQueueCount > 0 && (
            <span className="tabular-nums text-[var(--status-warning)]">
              · {pendingQueueCount} {t('header.queueCount')}
            </span>
          )}
        </button>

        {/* Active Operator Selector (~30 team roster) */}
        <label className="hidden sm:flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)] whitespace-nowrap shrink-0">
          <Radio className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
          <span>{t('header.operatorLabel')}</span>
          <select
            value={activeOperatorId}
            onChange={(e) => onChangeOperator(e.target.value)}
            className="bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono tabular-nums text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
          >
            {operators.map((op) => (
              <option key={op.id} value={op.id}>
                {op.callsign} ({op.role})
              </option>
            ))}
          </select>
        </label>

        {/* Segmented Light | Dark Theme Switcher */}
        <div
          className="flex items-center bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] p-0.5 shrink-0"
          role="group"
          aria-label={t('header.themeLabel')}
        >
          {(['light', 'dark'] as ThemeMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTheme(mode)}
              className={`px-2 py-1 text-[11px] font-mono rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                theme === mode
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {mode === 'light' ? t('header.themeLight') : t('header.themeDark')}
            </button>
          ))}
        </div>

        {/* Quick PL | EN Language Switcher */}
        <div
          className="flex items-center bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] p-0.5 shrink-0"
          role="group"
          aria-label="Language"
        >
          {(['pl', 'en'] as Locale[]).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLocale(lang)}
              className={`px-2 py-1 text-[11px] font-mono uppercase rounded-[4px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                locale === lang
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>

        {/* Primary Action */}
        <button
          type="button"
          onClick={onExportJson}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-normal transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{t('header.exportQuick')}</span>
        </button>
      </div>
    </header>
  );
}
