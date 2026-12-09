'use client';

import React from 'react';
import { Cloud, HardDrive, RefreshCw, Server, WifiOff } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { SyncConfigState, WorkspaceMode } from '@/lib/types/domain';

interface SyncStatusBadgeProps {
  syncConfig: SyncConfigState;
  networkMode: 'online_hub' | 'offgrid';
  workspaceMode: WorkspaceMode;
  onOpenSyncModal: () => void;
  inline?: boolean;
}

export function SyncStatusBadge({
  syncConfig,
  networkMode,
  workspaceMode,
  onOpenSyncModal,
  inline = false,
}: SyncStatusBadgeProps) {
  const { t } = useI18n();

  const getBackendIcon = () => {
    if (syncConfig.status === 'syncing') {
      return <RefreshCw className="w-3.5 h-3.5 text-[var(--text-primary)] animate-spin shrink-0" />;
    }
    if (networkMode === 'offgrid') return <WifiOff className="w-3.5 h-3.5 text-[var(--status-warning)] shrink-0" />;
    switch (syncConfig.backend) {
      case 'google_drive':
        return <Cloud className="w-3.5 h-3.5 text-[var(--status-clear)] shrink-0" />;
      case 'nas_ip':
        return <Server className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />;
      case 'local_offline':
      default:
        return <HardDrive className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />;
    }
  };

  const getBackendLabel = () => {
    if (networkMode === 'offgrid') return t('header.offgridMode');
    switch (syncConfig.backend) {
      case 'google_drive':
        return syncConfig.googleDriveConnected
          ? t('sync.badgeDriveConnected')
          : t('sync.badgeDriveDisconnected');
      case 'nas_ip':
        return t('sync.badgeNas');
      case 'local_offline':
      default:
        return t('sync.badgeOffline');
    }
  };

  return (
    <div
      className={
        inline
          ? 'pointer-events-auto'
          : 'absolute top-3 left-3 z-20 pointer-events-auto'
      }
    >
      <button
        type="button"
        onClick={onOpenSyncModal}
        className="min-h-[44px] md:min-h-[32px] flex items-center gap-2 px-2.5 py-1.5 rounded-[6px] bg-[var(--surface-elevated)]/90 backdrop-blur-md border border-[var(--border-strong)] shadow-[var(--shadow-popover)] text-xs font-mono text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-colors cursor-pointer"
        title={t('sync.badgeTitle')}
      >
        {getBackendIcon()}
        <span className="font-medium">{getBackendLabel()}</span>
        <span className="text-[var(--text-subtle)]" aria-hidden="true">
          ·
        </span>
        <span className="text-[var(--text-muted)]">
          {workspaceMode === 'field_join'
            ? t('header.modeFieldBadge')
            : t('header.modeHqBadge')}
        </span>
      </button>
    </div>
  );
}
