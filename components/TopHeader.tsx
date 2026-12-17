'use client';

import React from 'react';
import { Cloud, Compass, Contrast, RefreshCw, Save, User, Wrench } from 'lucide-react';
import { getBrandFullName, getBrandShortName } from '@/lib/config/appBrand';
import { formatMgrs, formatUtm } from '@/lib/grid/mgrs';
import { formatWgs84Dms } from '@/lib/grid/wgs84';
import { useI18n } from '@/lib/i18n';
import { useAppStore } from '@/lib/store/appStore';
import { useTheme } from '@/lib/theme';
import type { Locale, SyncConfigState, WorkspaceMode } from '@/lib/types/domain';
import { APP_VERSION } from '@/lib/version';
import { useRegisteredPlugins } from '@/lib/plugins/pluginRegistry';
import { useGridStore } from '@/modules/grid/gridStore';
import { ErrorBoundary } from '@/ui/ErrorBoundary';
import { SegmentedControl } from '@/ui/SegmentedControl';

interface TopHeaderProps {
  workspaceMode: WorkspaceMode;
  operationName: string;
  operatorDisplayName: string;
  opTeamId: string;
  syncConfig: SyncConfigState;
  isOffline?: boolean;
  modeModalOpen?: boolean;
  syncModalOpen?: boolean;
  identityModalOpen?: boolean;
  devToolsOpen?: boolean;
  onExportJson: () => void;
  onOpenChangelog: () => void;
  onOpenModeModal: () => void;
  onOpenSyncModal: () => void;
  onOpenIdentityModal: () => void;
  onToggleDevTools?: () => void;
}

export function TopHeader({
  workspaceMode,
  operationName,
  operatorDisplayName,
  opTeamId,
  syncConfig,
  isOffline = false,
  modeModalOpen = false,
  syncModalOpen = false,
  identityModalOpen = false,
  devToolsOpen = false,
  onExportJson,
  onOpenChangelog,
  onOpenModeModal,
  onOpenSyncModal,
  onOpenIdentityModal,
  onToggleDevTools,
}: TopHeaderProps) {
  const { locale, setLocale, t } = useI18n();
  const { theme, setTheme } = useTheme();
  const showObserverPosition = useGridStore((s) => s.showObserverPosition);
  const gridSystem = useGridStore((s) => s.system);
  const observer = useAppStore((s) => s.mapContext.observer);
  const disabledModules = useAppStore((s) => s.disabledModules);
  const registeredPlugins = useRegisteredPlugins();
  const headerPluginControls = registeredPlugins
    .filter((p) => p.HeaderControlComponent && !disabledModules.includes(p.id))
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  const observerCoordText =
    gridSystem === 'utm'
      ? `UTM ${formatUtm(observer.lat, observer.lon)}`
      : gridSystem === 'wgs84'
        ? formatWgs84Dms(observer.lat, observer.lon)
        : `MGRS ${formatMgrs(observer.lat, observer.lon, 1)}`;

  const hasCustomName = operatorDisplayName.trim().length > 0;
  const modeLabel =
    workspaceMode === 'field_join'
      ? t('header.modeFieldBadge')
      : t('header.modeHqBadge');
  const modeTitle = `${t('header.switchModeTitle')} (${modeLabel} · ${operationName})`;
  const identitySummary = hasCustomName
    ? `${operatorDisplayName} · ${opTeamId}`
    : `${t('header.setUsernameShort')} · ${opTeamId}`;
  const identityTitle = `${t('header.identityTitle')} (${identitySummary})`;

  const isSyncing = syncConfig.status === 'syncing';
  const isDriveConnected =
    !isOffline &&
    syncConfig.backend === 'google_drive' &&
    syncConfig.googleDriveConnected;
  const syncStatusSummary = isSyncing
    ? t('sync.statusSyncing')
    : isOffline
      ? t('sync.offlineBadge')
      : syncConfig.backend === 'google_drive'
        ? syncConfig.googleDriveConnected
          ? t('sync.badgeDriveConnected')
          : t('sync.badgeDriveDisconnected')
        : syncConfig.backend === 'nas_ip'
          ? t('sync.badgeNas')
          : t('sync.badgeOffline');
  const syncTitle = `${t('sync.title')} · ${syncStatusSummary}`;
  const themeToggleTitle =
    theme === 'dark'
      ? t('header.themeSwitchToLight')
      : t('header.themeSwitchToDark');

  const iconBtnBase =
    'min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] border flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]';

  const getIconBtnTone = (active: boolean, muted = false) =>
    active
      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
      : `bg-[var(--surface-primary)] border-[var(--border-subtle)] ${
          muted ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
        } hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)]`;

  return (
    <header className="relative z-30 h-14 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)]/90 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3 sm:gap-8 overflow-x-auto">
      {/* Zone 1: Brand Wordmark + Version + DevTools trigger */}
      <div className="relative z-20 flex items-center gap-2.5 shrink-0">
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
          className="min-h-[44px] md:min-h-0 px-1 font-mono tabular-nums text-[11px] tracking-[0.04em] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title={t('app.changelogTitle')}
        >
          v{APP_VERSION}
        </button>
        {onToggleDevTools && (
          <button
            type="button"
            onClick={onToggleDevTools}
            aria-pressed={devToolsOpen}
            title={t('devTools.triggerTitle')}
            className={`min-h-[44px] md:min-h-[26px] px-1.5 py-0.5 rounded-[6px] border font-mono text-[10px] font-medium uppercase tracking-[0.05em] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              devToolsOpen
                ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
            }`}
          >
            <Wrench className="w-3 h-3 shrink-0" />
            <span>{t('devTools.triggerLabel')}</span>
          </button>
        )}
      </div>

      {/* Centered Observer Position Typographic Overlay on Top Navigation Bar */}
      {showObserverPosition && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none shrink-0 flex items-baseline justify-center gap-2.5 px-2 select-text lg:absolute lg:inset-0 lg:z-10 lg:items-center lg:px-0"
        >
          <span className="font-mono uppercase tracking-[0.08em] text-[11px] text-[var(--text-muted)] whitespace-nowrap">
            {t('grid.observerBadgeLabel')}
          </span>
          <span className="font-mono tabular-nums text-[18px] sm:text-[20px] lg:text-[22px] font-semibold tracking-[-0.02em] leading-none text-[var(--text-primary)] whitespace-nowrap">
            {observerCoordText}
          </span>
        </div>
      )}

      {/* Zone 2 & 3: Compact Icon Actions, Theme/Language Switchers, Primary Export */}
      <div className="relative z-20 flex items-center gap-2 sm:gap-2.5 shrink-0">
        {headerPluginControls.length > 0 && (
          <div className="flex items-center gap-1.5 pr-2.5 mr-0.5 border-r border-[var(--border-subtle)] shrink-0">
            {headerPluginControls.map((plugin) => {
              const Control = plugin.HeaderControlComponent!;
              return (
                <ErrorBoundary key={plugin.id} moduleId={plugin.id} compact>
                  <Control variant="header" />
                </ErrorBoundary>
              );
            })}
          </div>
        )}

        {/* Operation Mode / HQ Switcher */}
        <button
          type="button"
          onClick={onOpenModeModal}
          aria-pressed={modeModalOpen}
          aria-label={modeTitle}
          title={modeTitle}
          className={`${iconBtnBase} ${getIconBtnTone(modeModalOpen)}`}
        >
          <Compass className="w-4 h-4 shrink-0" />
        </button>

        {/* Storage & Sync Config */}
        <button
          type="button"
          onClick={onOpenSyncModal}
          aria-pressed={syncModalOpen}
          aria-label={syncTitle}
          title={syncTitle}
          className={`${iconBtnBase} ${
            syncModalOpen
              ? getIconBtnTone(true)
              : isDriveConnected
                ? 'bg-[var(--surface-primary)] border-[var(--status-clear)]/50 text-[var(--status-clear)] hover:border-[var(--status-clear)] hover:bg-[var(--surface-hover)]'
                : getIconBtnTone(false)
          }`}
        >
          {isSyncing ? (
            <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
          ) : (
            <Cloud className="w-4 h-4 shrink-0" />
          )}
        </button>

        {/* Operator Identity / Set Username */}
        <button
          type="button"
          onClick={onOpenIdentityModal}
          aria-pressed={identityModalOpen}
          aria-label={identityTitle}
          title={identityTitle}
          className={`${iconBtnBase} ${getIconBtnTone(identityModalOpen, !hasCustomName)}`}
        >
          <User className="w-4 h-4 shrink-0" />
        </button>

        {/* Compact App Light | Dark Theme Switcher */}
        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-pressed={theme === 'dark'}
          aria-label={themeToggleTitle}
          title={themeToggleTitle}
          className={`${iconBtnBase} ${getIconBtnTone(false)}`}
        >
          <Contrast
            className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
              theme === 'dark' ? 'rotate-180' : ''
            }`}
          />
        </button>

        {/* Quick PL | EN Language Switcher */}
        <SegmentedControl
          size="sm"
          ariaLabel="Language"
          value={locale}
          onChange={(val) => setLocale(val as Locale)}
          className="shrink-0"
          options={[
            { value: 'pl', label: <span className="font-mono uppercase">pl</span> },
            { value: 'en', label: <span className="font-mono uppercase">en</span> },
          ]}
        />

        {/* Save Project State */}
        <button
          type="button"
          onClick={onExportJson}
          aria-label={t('header.saveProjectState')}
          title={t('header.saveProjectState')}
          className={`${iconBtnBase} bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]`}
        >
          <Save className="w-4 h-4 shrink-0" />
        </button>
      </div>
    </header>
  );
}
