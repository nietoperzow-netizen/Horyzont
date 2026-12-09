'use client';

import React, { useState } from 'react';
import {
  Check,
  Cloud,
  FolderOpen,
  HardDrive,
  Info,
  Link as LinkIcon,
  RefreshCw,
  RotateCcw,
  Server,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { syncService } from '@/lib/sync';
import type {
  PeriodicSyncIntervalMin,
  SyncBackendType,
  SyncConfigState,
  WorkspaceMode,
} from '@/lib/types/domain';
import { ModalDialog } from '@/ui/ModalDialog';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { StatusNotice } from '@/ui/StatusNotice';

interface SyncConfigModalProps {
  open: boolean;
  syncConfig: SyncConfigState;
  workspaceMode?: WorkspaceMode;
  onClose: () => void;
  onSaveSyncConfig: (nextConfig: SyncConfigState) => void;
  onSyncWorkspace?: () => Promise<{
    ok: boolean;
    count: number;
    pulledCount?: number;
    error?: string;
  }>;
}

export function SyncConfigModal({
  open,
  syncConfig,
  workspaceMode = 'hq_create',
  onClose,
  onSaveSyncConfig,
  onSyncWorkspace,
}: SyncConfigModalProps) {
  if (!open) return null;

  return (
    <SyncConfigModalContent
      syncConfig={syncConfig}
      workspaceMode={workspaceMode}
      onClose={onClose}
      onSaveSyncConfig={onSaveSyncConfig}
      onSyncWorkspace={onSyncWorkspace}
    />
  );
}

function SyncConfigModalContent({
  syncConfig,
  workspaceMode = 'hq_create',
  onClose,
  onSaveSyncConfig,
  onSyncWorkspace,
}: Omit<SyncConfigModalProps, 'open'>) {
  const { t } = useI18n();
  const [backend, setBackend] = useState<SyncBackendType>(syncConfig.backend);
  const [nasEndpoint, setNasEndpoint] = useState(syncConfig.nasEndpoint);
  const [googleConnected, setGoogleConnected] = useState(
    syncConfig.googleDriveConnected
  );
  const [userEmail, setUserEmail] = useState<string | undefined>(
    syncConfig.googleDriveUserEmail ??
      syncService.googleDrive.getCachedSession().email ??
      undefined
  );
  const [targetFolderId, setTargetFolderId] = useState(
    syncConfig.googleDriveFolderId || ''
  );
  const [targetFolderName, setTargetFolderName] = useState(
    syncConfig.googleDriveFolderName || ''
  );
  const [manualInputOpen, setManualInputOpen] = useState(false);
  const [rawFolderInput, setRawFolderInput] = useState('');
  const [isResolvingFolder, setIsResolvingFolder] = useState(false);
  const [autoSyncOnCommit, setAutoSyncOnCommit] = useState(
    Boolean(syncConfig.autoSyncOnCommit)
  );
  const [periodicSyncIntervalMin, setPeriodicSyncIntervalMin] =
    useState<PeriodicSyncIntervalMin>(syncConfig.periodicSyncIntervalMin ?? 0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<{
    tone: 'success' | 'danger';
    text: string;
  } | null>(null);

  const hasVercelEnv = syncService.googleDrive.isConfigured();

  const handleConnectGoogle = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await syncService.googleDrive.connect();
      if (res.ok) {
        setGoogleConnected(true);
        const email = res.email || 'operator@gmail.com';
        setUserEmail(email);
        setSyncFeedback({
          tone: 'success',
          text: res.simulated
            ? `${t('sync.connectedBadge')} (${t('sync.vercelEnvMissing')})`
            : `${t('sync.connectedBadge')}: ${email}`,
        });
      } else {
        setSyncFeedback({
          tone: 'danger',
          text: res.error || t('sync.statusError'),
        });
      }
    } catch {
      setSyncFeedback({ tone: 'danger', text: t('sync.statusError') });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnectGoogle = () => {
    syncService.googleDrive.disconnect();
    setGoogleConnected(false);
    setUserEmail(undefined);
    setSyncFeedback(null);
  };

  const handleOpenPicker = async () => {
    setSyncFeedback(null);
    await syncService.googleDrive.openFolderPicker({
      onSelect: (folderId, folderName) => {
        setTargetFolderId(folderId);
        setTargetFolderName(folderName);
        setSyncFeedback({
          tone: 'success',
          text: `${t('sync.folderSelectedSuccess')}: ${folderName}`,
        });
      },
      onError: (err) => {
        setSyncFeedback({ tone: 'danger', text: err });
      },
    });
  };

  const handleApplyManualFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = syncService.googleDrive.parseFolderId(rawFolderInput);
    if (!cleanId) return;

    setIsResolvingFolder(true);
    setSyncFeedback(null);
    try {
      const name = await syncService.googleDrive.fetchFolderName(cleanId);
      if (name) {
        setTargetFolderId(cleanId);
        setTargetFolderName(name);
        setSyncFeedback({
          tone: 'success',
          text: `${t('sync.folderSelectedSuccess')}: ${name}`,
        });
        setManualInputOpen(false);
        setRawFolderInput('');
      } else {
        setSyncFeedback({ tone: 'danger', text: t('sync.folderNotFound') });
      }
    } catch {
      setSyncFeedback({ tone: 'danger', text: t('sync.folderNotFound') });
    } finally {
      setIsResolvingFolder(false);
    }
  };

  const handleResetToRoot = () => {
    setTargetFolderId('');
    setTargetFolderName('');
    setSyncFeedback({ tone: 'success', text: t('sync.rootFolderLabel') });
  };

  const handleSyncNow = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      if (onSyncWorkspace) {
        const res = await onSyncWorkspace();
        if (res.ok) {
          const pullNote =
            typeof res.pulledCount === 'number' && res.pulledCount > 0
              ? ` · ${t('sync.pullSyncResult')}: ${res.pulledCount}`
              : '';
          setSyncFeedback({
            tone: 'success',
            text: `${t('sync.syncSuccessCount')} (${res.count})${pullNote}`,
          });
        } else {
          setSyncFeedback({
            tone: 'danger',
            text: res.error || t('sync.statusError'),
          });
        }
      } else {
        await new Promise((r) => setTimeout(r, 700));
        setSyncFeedback({ tone: 'success', text: t('sync.statusSynced') });
      }
    } catch {
      setSyncFeedback({ tone: 'danger', text: t('sync.statusError') });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSyncConfig({
      backend,
      googleDriveConnected: googleConnected,
      googleDriveUserEmail: googleConnected ? (userEmail || 'operator@gmail.com') : undefined,
      googleDriveFolderId: targetFolderId.trim() || undefined,
      googleDriveFolderName: targetFolderName.trim() || undefined,
      googleDriveOperationFolderId: syncConfig.googleDriveOperationFolderId,
      autoSyncOnCommit,
      periodicSyncIntervalMin,
      nasEndpoint: nasEndpoint.trim(),
      status: 'synced',
      lastSyncedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      maxWidthClass="max-w-[560px]"
      icon={<Cloud className="w-4 h-4" />}
      title={t('sync.title')}
      subtitle={t('sync.subtitle')}
      closeLabel={t('app.closeLabel')}
      bodyClassName="flex-1 min-h-0 overflow-y-auto p-4 space-y-4"
      footer={
        <>
          <button
            type="button"
            onClick={handleSyncNow}
            disabled={isSyncing}
            className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{t('sync.syncNowBtn')}</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t('objects.cancel')}
            </button>
            <button
              type="submit"
              form="sync-config-form"
              className="min-h-[44px] md:min-h-[34px] px-4 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium cursor-pointer"
            >
              {t('sync.saveSyncConfig')}
            </button>
          </div>
        </>
      }
    >
      <form id="sync-config-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Active Workspace Mode Scope Notice */}
        <StatusNotice tone="info" icon={<Info className="w-3.5 h-3.5" />}>
          {workspaceMode === 'field_join'
            ? t('sync.modeScopeField')
            : t('sync.modeScopeHq')}
        </StatusNotice>

        {/* Backend Selector Options */}
        <div className="space-y-2">
          {/* Option 1: Google Drive */}
          <label
            className={`flex items-start gap-3 p-3 rounded-[6px] border cursor-pointer transition-colors ${
              backend === 'google_drive'
                ? 'bg-[var(--surface-primary)] border-[var(--border-strong)]'
                : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
            }`}
          >
            <input
              type="radio"
              name="syncBackend"
              value="google_drive"
              checked={backend === 'google_drive'}
              onChange={() => setBackend('google_drive')}
              className="mt-1"
            />
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Cloud className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  {t('sync.backendGoogle')}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-snug">
                {t('sync.subtitle')}
              </p>
              {backend === 'google_drive' && (
                <div className="pt-2 space-y-2">
                  <div className="text-[11px] font-mono flex items-center gap-1.5">
                    {hasVercelEnv ? (
                      <span className="text-[var(--status-clear)] flex items-center gap-1">
                        <Check className="w-3 h-3" />
                        <span>{t('sync.vercelEnvReady')}</span>
                      </span>
                    ) : (
                      <span className="text-[var(--text-subtle)] flex items-center gap-1">
                        <Info className="w-3 h-3" />
                        <span>{t('sync.vercelEnvMissing')}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {googleConnected ? (
                      <div className="space-y-3 pt-2 w-full">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono text-[var(--status-clear)] flex items-center gap-1">
                            <Check className="w-3.5 h-3.5" />
                            <span>
                              {userEmail
                                ? `${t('sync.googleConnectedAccount')}: ${userEmail}`
                                : t('sync.connectedBadge')}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={handleDisconnectGoogle}
                            className="min-h-[44px] md:min-h-[30px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                          >
                            {t('sync.disconnectGoogleBtn')}
                          </button>
                        </div>

                        {/* Target Folder Selection Block */}
                        <div className="p-3 rounded-[6px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0">
                              <span className="text-[11px] font-mono text-[var(--text-muted)] block">
                                {t('sync.targetFolderLabel')}
                              </span>
                              <span className="text-xs font-medium text-[var(--text-primary)] truncate block">
                                {targetFolderName
                                  ? `${targetFolderName} (${targetFolderId})`
                                  : t('sync.rootFolderLabel')}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={handleOpenPicker}
                                disabled={isResolvingFolder}
                                className="min-h-[44px] md:min-h-[34px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                                <span>{t('sync.selectFolderPickerBtn')}</span>
                              </button>
                              {targetFolderId && (
                                <button
                                  type="button"
                                  onClick={handleResetToRoot}
                                  title={t('sync.resetRootFolderBtn')}
                                  aria-label={t('sync.resetRootFolderBtn')}
                                  className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => setManualInputOpen(!manualInputOpen)}
                              className="min-h-[44px] md:min-h-0 px-1 text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                            >
                              <LinkIcon className="w-3 h-3" />
                              <span>{t('sync.pasteFolderLinkBtn')}</span>
                            </button>
                          </div>

                          {manualInputOpen && (
                            <div className="flex gap-1.5 pt-1">
                              <input
                                type="text"
                                value={rawFolderInput}
                                onChange={(e) => setRawFolderInput(e.target.value)}
                                placeholder={t('sync.folderLinkPlaceholder')}
                                className="flex-1 min-h-[44px] md:min-h-[34px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)] font-mono"
                              />
                              <button
                                type="button"
                                onClick={handleApplyManualFolder}
                                disabled={isResolvingFolder || !rawFolderInput.trim()}
                                className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium shrink-0 cursor-pointer disabled:opacity-50"
                              >
                                {isResolvingFolder ? (
                                  <RefreshCw className="w-3 h-3 animate-spin" />
                                ) : (
                                  t('sync.applyFolderBtn')
                                )}
                              </button>
                            </div>
                          )}

                          <p className="text-[11px] text-[var(--text-subtle)] leading-snug">
                            {t('sync.smartHorizonHint')}
                          </p>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleConnectGoogle}
                        disabled={isSyncing}
                        className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                      >
                        <Cloud className="w-3.5 h-3.5" />
                        <span>{t('sync.connectGoogleBtn')}</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </label>

          {/* Option 2: Local NAS / IP Storage */}
          <label
            className={`flex items-start gap-3 p-3 rounded-[6px] border cursor-pointer transition-colors ${
              backend === 'nas_ip'
                ? 'bg-[var(--surface-primary)] border-[var(--border-strong)]'
                : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
            }`}
          >
            <input
              type="radio"
              name="syncBackend"
              value="nas_ip"
              checked={backend === 'nas_ip'}
              onChange={() => setBackend('nas_ip')}
              className="mt-1"
            />
            <div className="space-y-2 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  {t('sync.backendNas')}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-snug">
                {t('sync.backendNasDesc')}
              </p>
              {backend === 'nas_ip' && (
                <div className="space-y-1 pt-1">
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {t('sync.nasEndpointLabel')}
                  </span>
                  <input
                    type="text"
                    value={nasEndpoint}
                    onChange={(e) => setNasEndpoint(e.target.value)}
                    placeholder="http://192.168.1.50:8080/sync"
                    className="w-full min-h-[44px] md:min-h-[36px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                </div>
              )}
            </div>
          </label>

          {/* Option 3: Local Offline / Pendrive */}
          <label
            className={`flex items-start gap-3 p-3 rounded-[6px] border cursor-pointer transition-colors ${
              backend === 'local_offline'
                ? 'bg-[var(--surface-primary)] border-[var(--border-strong)]'
                : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
            }`}
          >
            <input
              type="radio"
              name="syncBackend"
              value="local_offline"
              checked={backend === 'local_offline'}
              onChange={() => setBackend('local_offline')}
              className="mt-1"
            />
            <div className="space-y-1 min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                <span className="text-sm font-medium text-[var(--text-primary)]">
                  {t('sync.backendLocal')}
                </span>
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-snug">
                {t('sync.backendLocalDesc')}
              </p>
            </div>
          </label>
        </div>

        {/* Sync Automation & Periodic Interval */}
        <div className="p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-3">
          <div className="text-xs font-mono font-medium text-[var(--text-primary)]">
            {t('sync.cadenceTitle')}
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoSyncOnCommit}
              onChange={(e) => setAutoSyncOnCommit(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
            />
            <div className="space-y-0.5">
              <span className="text-xs font-medium text-[var(--text-primary)] block">
                {t('sync.autoSyncOnCommitLabel')}
              </span>
              <span className="text-[11px] text-[var(--text-muted)] block leading-snug">
                {t('sync.autoSyncOnCommitHint')}
              </span>
            </div>
          </label>

          <div className="space-y-1.5">
            <span className="text-[11px] font-mono text-[var(--text-muted)] block">
              {t('sync.periodicIntervalLabel')}
            </span>
            <SegmentedControl
              fullWidth
              size="sm"
              ariaLabel={t('sync.periodicIntervalLabel')}
              value={String(periodicSyncIntervalMin) as '0' | '1' | '5' | '10'}
              onChange={(val) =>
                setPeriodicSyncIntervalMin(Number(val) as PeriodicSyncIntervalMin)
              }
              options={[
                { value: '0', label: t('sync.intervalOff') },
                { value: '1', label: t('sync.interval1m') },
                { value: '5', label: t('sync.interval5m') },
                { value: '10', label: t('sync.interval10m') },
              ]}
            />
          </div>
        </div>

        {syncFeedback && (
          <StatusNotice
            tone={syncFeedback.tone}
            icon={syncFeedback.tone === 'success' ? <Check className="w-3.5 h-3.5" /> : undefined}
          >
            <span className="font-mono">{syncFeedback.text}</span>
          </StatusNotice>
        )}
      </form>
    </ModalDialog>
  );
}
