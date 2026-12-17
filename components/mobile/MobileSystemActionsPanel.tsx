'use client';

import React from 'react';
import {
  Cloud,
  Compass,
  Contrast,
  RefreshCw,
  Save,
  User,
  Wrench,
} from 'lucide-react';
import { getBrandFullName } from '@/lib/config/appBrand';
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
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface MobileSystemActionsPanelProps {
  workspaceMode: WorkspaceMode;
  operationName: string;
  operatorDisplayName: string;
  opTeamId: string;
  syncConfig: SyncConfigState;
  isOffline: boolean;
  devToolsOpen: boolean;
  onExportJson: () => void;
  onOpenChangelog: () => void;
  onOpenModeModal: () => void;
  onOpenSyncModal: () => void;
  onOpenIdentityModal: () => void;
  onToggleDevTools?: () => void;
  onCloseDrawer: () => void;
}

export function MobileSystemActionsPanel({
  workspaceMode,
  operationName,
  operatorDisplayName,
  opTeamId,
  syncConfig,
  isOffline,
  devToolsOpen,
  onExportJson,
  onOpenChangelog,
  onOpenModeModal,
  onOpenSyncModal,
  onOpenIdentityModal,
  onToggleDevTools,
  onCloseDrawer,
}: MobileSystemActionsPanelProps) {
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
  const identitySummary = hasCustomName
    ? `${operatorDisplayName} · ${opTeamId}`
    : `${t('header.setUsernameShort')} · ${opTeamId}`;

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

  const rowBtnClass =
    'w-full min-h-[44px] px-3 py-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] hover:border-[var(--border-hover)] hover:bg-[var(--surface-hover)] flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
      {/* Brand + Operation Header */}
      <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-[family-name:var(--font-display)] text-sm font-medium text-[var(--text-primary)] truncate">
            {getBrandFullName(locale)}
          </div>
          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
            {modeLabel} · {operationName}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onOpenChangelog();
            onCloseDrawer();
          }}
          className="min-h-[44px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] font-mono tabular-nums text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          title={t('app.changelogTitle')}
        >
          v{APP_VERSION}
        </button>
      </div>

      {/* Optional Observer Readout migrated from TopHeader */}
      {showObserverPosition && (
        <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] px-3 py-2 flex items-center justify-between gap-2">
          <span className="font-mono uppercase tracking-[0.08em] text-[11px] text-[var(--text-muted)]">
            {t('grid.observerBadgeLabel')}
          </span>
          <span className="font-mono tabular-nums text-sm font-semibold text-[var(--text-primary)] truncate">
            {observerCoordText}
          </span>
        </div>
      )}

      {/* Header Plugin Controls (e.g. Device GPS) replacing TopHeader controls on mobile */}
      {headerPluginControls.map((plugin) => {
        const Control = plugin.HeaderControlComponent!;
        return (
          <ErrorBoundary key={plugin.id} moduleId={plugin.id} compact>
            <Control variant="mobileMenu" />
          </ErrorBoundary>
        );
      })}

      {/* Workspace Mode / Operation Switch */}
      <button
        type="button"
        onClick={() => {
          onOpenModeModal();
          onCloseDrawer();
        }}
        className={rowBtnClass}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Compass className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-primary)] truncate">
              {t('modes.modalTitle')}
            </div>
            <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
              {modeLabel} · {operationName}
            </div>
          </div>
        </div>
      </button>

      {/* Sync & Storage */}
      <button
        type="button"
        onClick={() => {
          onOpenSyncModal();
          onCloseDrawer();
        }}
        className={rowBtnClass}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isSyncing ? (
            <RefreshCw className="w-4 h-4 text-[var(--text-secondary)] shrink-0 animate-spin" />
          ) : (
            <Cloud
              className={`w-4 h-4 shrink-0 ${
                isDriveConnected
                  ? 'text-[var(--status-clear)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            />
          )}
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-primary)] truncate">
              {t('sync.title')}
            </div>
            <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
              {syncStatusSummary}
            </div>
          </div>
        </div>
      </button>

      {/* Operator Identity */}
      <button
        type="button"
        onClick={() => {
          onOpenIdentityModal();
          onCloseDrawer();
        }}
        className={rowBtnClass}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <User className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-medium text-[var(--text-primary)] truncate">
              {t('header.identityTitle')}
            </div>
            <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
              {identitySummary}
            </div>
          </div>
        </div>
      </button>

      {/* Theme & Language Row */}
      <div className="rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-inset)] p-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="min-h-[44px] flex-1 px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] flex items-center justify-center gap-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer transition-colors"
        >
          <Contrast
            className={`w-4 h-4 shrink-0 transition-transform ${
              theme === 'dark' ? 'rotate-180' : ''
            }`}
          />
          <span className="truncate">
            {theme === 'dark' ? t('header.themeDark') : t('header.themeLight')}
          </span>
        </button>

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
      </div>

      {/* Developer Mode Toggle (if enabled) */}
      {onToggleDevTools && (
        <button
          type="button"
          onClick={() => {
            onToggleDevTools();
            onCloseDrawer();
          }}
          aria-pressed={devToolsOpen}
          className={rowBtnClass}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Wrench className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
            <span className="text-xs font-medium text-[var(--text-primary)] truncate">
              {t('devTools.title')}
            </span>
          </div>
          <span className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
            {devToolsOpen ? t('overlays.stateOn') : t('overlays.stateOff')}
          </span>
        </button>
      )}

      {/* PWA Install Trigger (auto-hidden when already standalone) */}
      <PWAInstallButton variant="menuRow" />

      {/* Save / Export Project State */}
      <button
        type="button"
        onClick={onExportJson}
        className="w-full min-h-[44px] px-3 py-2 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] flex items-center justify-center gap-2 text-xs font-medium cursor-pointer transition-colors"
      >
        <Save className="w-4 h-4 shrink-0" />
        <span>{t('header.saveProjectState')}</span>
      </button>
    </div>
  );
}
