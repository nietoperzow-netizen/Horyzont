'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Cloud,
  Database,
  Folder,
  FolderOpen,
  HardDrive,
  Info,
  Link as LinkIcon,
  RefreshCw,
  RotateCcw,
  Server,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  connectGoogleDrive,
  disconnectGoogleDrive,
  fetchDriveFolderName,
  getCachedGoogleUser,
  isGoogleDriveConfigured,
  openGoogleFolderPicker,
  parseDriveFolderId,
} from '@/lib/adapters/googleDriveSyncAdapter';
import type {
  PeriodicSyncIntervalMin,
  SyncBackendType,
  SyncConfigState,
  WorkspaceMode,
} from '@/lib/types/domain';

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
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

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
    syncConfig.googleDriveUserEmail ?? getCachedGoogleUser().email ?? undefined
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
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const hasVercelEnv = isGoogleDriveConfigured();

  const handleConnectGoogle = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await connectGoogleDrive();
      if (res.ok) {
        setGoogleConnected(true);
        const email = res.email || 'operator@gmail.com';
        setUserEmail(email);
        setSyncFeedback(
          res.simulated
            ? `${t('sync.connectedBadge')} (${t('sync.vercelEnvMissing')})`
            : `${t('sync.connectedBadge')}: ${email}`
        );
      } else {
        setSyncFeedback(res.error || t('sync.statusError'));
      }
    } catch {
      setSyncFeedback(t('sync.statusError'));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDisconnectGoogle = () => {
    disconnectGoogleDrive();
    setGoogleConnected(false);
    setUserEmail(undefined);
    setSyncFeedback(null);
  };

  const handleOpenPicker = async () => {
    setSyncFeedback(null);
    await openGoogleFolderPicker({
      onSelect: (folderId, folderName) => {
        setTargetFolderId(folderId);
        setTargetFolderName(folderName);
        setSyncFeedback(`${t('sync.folderSelectedSuccess')}: ${folderName}`);
      },
      onError: (err) => {
        setSyncFeedback(err);
      },
    });
  };

  const handleApplyManualFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = parseDriveFolderId(rawFolderInput);
    if (!cleanId) return;

    setIsResolvingFolder(true);
    setSyncFeedback(null);
    try {
      const name = await fetchDriveFolderName(cleanId);
      if (name) {
        setTargetFolderId(cleanId);
        setTargetFolderName(name);
        setSyncFeedback(`${t('sync.folderSelectedSuccess')}: ${name}`);
        setManualInputOpen(false);
        setRawFolderInput('');
      } else {
        setSyncFeedback(t('sync.folderNotFound'));
      }
    } catch {
      setSyncFeedback(t('sync.folderNotFound'));
    } finally {
      setIsResolvingFolder(false);
    }
  };

  const handleResetToRoot = () => {
    setTargetFolderId('');
    setTargetFolderName('');
    setSyncFeedback(t('sync.rootFolderLabel'));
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
          setSyncFeedback(`${t('sync.syncSuccessCount')} (${res.count})${pullNote}`);
        } else {
          setSyncFeedback(res.error || t('sync.statusError'));
        }
      } else {
        await new Promise((r) => setTimeout(r, 700));
        setSyncFeedback(t('sync.statusSynced'));
      }
    } catch {
      setSyncFeedback(t('sync.statusError'));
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

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/40 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('sync.title')}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[560px] max-h-[90vh] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden"
      >
        <header className="shrink-0 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
              <h2 className="font-[family-name:var(--font-display)] text-[15px] font-medium text-[var(--text-primary)] truncate">
                {t('sync.title')}
              </h2>
            </div>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug">
              {t('sync.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.closeLabel')}
            className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {/* Active Workspace Mode Scope Notice */}
            <div className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-xs text-[var(--text-secondary)] flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0 mt-0.5" />
              <span>
                {workspaceMode === 'field_join'
                  ? t('sync.modeScopeField')
                  : t('sync.modeScopeHq')}
              </span>
            </div>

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
                          <div className="space-y-3 pt-2">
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
                                className="min-h-[40px] md:min-h-0 px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                              >
                                {t('sync.disconnectGoogleBtn')}
                              </button>
                            </div>

                            {/* Target Folder Selection Block */}
                            <div className="p-3 rounded-[6px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="text-[11px] font-mono text-[var(--text-muted)] block">
                                    {t('sync.targetFolderLabel')}
                                  </span>
                                  <span className="text-xs font-medium text-[var(--text-primary)] truncate block">
                                    {targetFolderName ? `${targetFolderName} (${targetFolderId})` : t('sync.rootFolderLabel')}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={handleOpenPicker}
                                    disabled={isResolvingFolder}
                                    className="min-h-[36px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                                  >
                                    <FolderOpen className="w-3.5 h-3.5" />
                                    <span>{t('sync.selectFolderPickerBtn')}</span>
                                  </button>
                                  {targetFolderId && (
                                    <button
                                      type="button"
                                      onClick={handleResetToRoot}
                                      title={t('sync.resetRootFolderBtn')}
                                      className="min-h-[36px] w-[36px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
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
                                  className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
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
                                    className="flex-1 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)] font-mono"
                                  />
                                  <button
                                    type="button"
                                    onClick={handleApplyManualFolder}
                                    disabled={isResolvingFolder || !rawFolderInput.trim()}
                                    className="px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium shrink-0 cursor-pointer disabled:opacity-50"
                                  >
                                    {isResolvingFolder ? <RefreshCw className="w-3 h-3 animate-spin" /> : t('sync.applyFolderBtn')}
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
                            className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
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
                    Lokalna sieć sztabowa lub serwer NAS udostępniany po adresie IP (np. w polowej sieci Wi-Fi).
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
                        className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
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
                    Praca w trybie w pełni odłączonym (air-gapped). Stan misji zapisywany jest w pamięci przeglądarki (IndexedDB) z możliwością szybkiego eksportu całego środowiska na pendrive.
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
                <div className="grid grid-cols-4 gap-1.5">
                  {([0, 1, 5, 10] as PeriodicSyncIntervalMin[]).map((minutes) => {
                    const active = periodicSyncIntervalMin === minutes;
                    const label =
                      minutes === 0
                        ? t('sync.intervalOff')
                        : minutes === 1
                          ? t('sync.interval1m')
                          : minutes === 5
                            ? t('sync.interval5m')
                            : t('sync.interval10m');
                    return (
                      <button
                        key={minutes}
                        type="button"
                        onClick={() => setPeriodicSyncIntervalMin(minutes)}
                        className={`min-h-[40px] md:min-h-[34px] px-2 py-1 rounded-[6px] border text-xs font-mono transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                            : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {syncFeedback && (
              <div className="p-2 rounded-[6px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--status-clear)] flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{syncFeedback}</span>
              </div>
            )}
          </div>

          <footer className="shrink-0 px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleSyncNow}
              disabled={isSyncing}
              className="min-h-[40px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{t('sync.syncNowBtn')}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t('objects.cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[40px] md:min-h-0 px-4 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium cursor-pointer"
              >
                {t('sync.saveSyncConfig')}
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>,
    document.body
  );
}
