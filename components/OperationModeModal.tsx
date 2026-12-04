'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Check,
  Cloud,
  Compass,
  FolderOpen,
  Layers,
  Link as LinkIcon,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  connectGoogleDrive,
  discoverOperationsOnDrive,
  fetchDriveFolderName,
  getCachedGoogleUser,
  openGoogleFolderPicker,
  parseDriveFolderId,
  pullOperationFromGoogleDrive,
  type DiscoveredDriveOperation,
} from '@/lib/adapters/googleDriveSyncAdapter';
import {
  pickWorkspaceDirectory,
  readWorkspaceFromDirectory,
} from '@/lib/adapters/diskFolderSyncAdapter';
import {
  normalizeUserId,
  slugifyIdentityToken,
} from '@/lib/identity/operatorIdentity';
import {
  createDefaultOperationManifest,
  resolveEditableOpTeams,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import { matchEmailAgainstRoster } from '@/lib/operation/roster';
import type { PulledOperationPayload } from '@/lib/operation/syncMerge';
import type {
  SyncConfigState,
  WorkspaceMode,
} from '@/lib/types/domain';

type ModalScreen = 'choose_mode' | 'hq_setup' | 'join_wizard';

interface OperationModeModalProps {
  open: boolean;
  currentMode: WorkspaceMode;
  currentOperationName: string;
  currentUserId: string;
  currentCallsign: string;
  syncConfig: SyncConfigState;
  onClose: () => void;
  onCreateHqOperation: (params: {
    operationId: string;
    operationName: string;
    cleanStart: boolean;
  }) => void;
  onJoinFieldOperation: (params: {
    pulled: PulledOperationPayload;
    operationFolderId?: string;
    targetFolderId?: string;
    targetFolderName?: string;
    googleUserEmail?: string;
    userId: string;
    callsign: string;
    opTeamId: string;
  }) => void;
}

export function OperationModeModal({
  open,
  currentMode,
  currentOperationName,
  currentUserId,
  currentCallsign,
  syncConfig,
  onClose,
  onCreateHqOperation,
  onJoinFieldOperation,
}: OperationModeModalProps) {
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
    <OperationModeModalContent
      currentMode={currentMode}
      currentOperationName={currentOperationName}
      currentUserId={currentUserId}
      currentCallsign={currentCallsign}
      syncConfig={syncConfig}
      onClose={onClose}
      onCreateHqOperation={onCreateHqOperation}
      onJoinFieldOperation={onJoinFieldOperation}
    />
  );
}

function OperationModeModalContent({
  currentMode,
  currentOperationName,
  currentUserId,
  currentCallsign,
  syncConfig,
  onClose,
  onCreateHqOperation,
  onJoinFieldOperation,
}: Omit<OperationModeModalProps, 'open'>) {
  const { t } = useI18n();
  const [screen, setScreen] = useState<ModalScreen>('choose_mode');

  // HQ Create state
  const [hqOpName, setHqOpName] = useState('');
  const [hqOpId, setHqOpId] = useState('');
  const [hqOpIdTouched, setHqOpIdTouched] = useState(false);
  const [hqCleanStart, setHqCleanStart] = useState(true);

  // Join Field state
  const cachedUser = getCachedGoogleUser();
  const [googleConnected, setGoogleConnected] = useState(
    Boolean(cachedUser.token) || syncConfig.googleDriveConnected
  );
  const [googleEmail, setGoogleEmail] = useState<string | undefined>(
    cachedUser.email ?? syncConfig.googleDriveUserEmail
  );
  const [sourceFolderId, setSourceFolderId] = useState(
    syncConfig.googleDriveFolderId || ''
  );
  const [sourceFolderName, setSourceFolderName] = useState(
    syncConfig.googleDriveFolderName || ''
  );
  const [linkInput, setLinkInput] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [discoveredOps, setDiscoveredOps] = useState<DiscoveredDriveOperation[]>(
    []
  );
  const [hasScanned, setHasScanned] = useState(false);
  const [selectedOp, setSelectedOp] =
    useState<DiscoveredDriveOperation | null>(null);

  // Step 3: Team + single-use identity
  const [joinTeamId, setJoinTeamId] = useState('');
  const [joinCallsign, setJoinCallsign] = useState(currentCallsign);
  const [joinUserId, setJoinUserId] = useState(currentUserId);
  const [rosterMatched, setRosterMatched] = useState(false);

  const selectedOpTeams = useMemo(() => {
    const manifest =
      selectedOp?.manifest ??
      createDefaultOperationManifest(
        selectedOp?.operationId || 'operacja',
        selectedOp?.name || 'Operacja'
      );
    const editable = resolveEditableOpTeams(manifest, 'field_join');
    return editable.length > 0 ? editable : manifest.opTeams;
  }, [selectedOp]);

  const handleHqNameChange = (val: string) => {
    setHqOpName(val);
    if (!hqOpIdTouched) {
      setHqOpId(val.trim() ? slugifyIdentityToken(val, 'operacja') : '');
    }
  };

  const handleHqSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = hqOpName.trim() || 'Nowa Operacja';
    const cleanId = slugifyIdentityToken(hqOpId || cleanName, 'nowa-operacja');
    onCreateHqOperation({
      operationId: cleanId,
      operationName: cleanName,
      cleanStart: hqCleanStart,
    });
    onClose();
  };

  const handleConnectGoogle = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await connectGoogleDrive();
      if (res.ok) {
        setGoogleConnected(true);
        setGoogleEmail(res.email);
      } else {
        setErrorMsg(res.error || t('sync.statusError'));
      }
    } catch {
      setErrorMsg(t('sync.statusError'));
    } finally {
      setIsBusy(false);
    }
  };

  const handlePickDriveSource = async () => {
    setErrorMsg(null);
    await openGoogleFolderPicker({
      onSelect: (id, name) => {
        setSourceFolderId(id);
        setSourceFolderName(name);
        setLinkInput('');
      },
      onError: (err) => setErrorMsg(err),
    });
  };

  const selectDiscoveredOperation = (op: DiscoveredDriveOperation) => {
    setSelectedOp(op);
    const manifest =
      op.manifest ?? createDefaultOperationManifest(op.operationId, op.name);
    const editableTeams = resolveEditableOpTeams(manifest, 'field_join');
    const editableTeamIds = new Set(editableTeams.map((t) => t.id));
    const defaultTeam = editableTeams[0]?.id ?? manifest.opTeams[0]?.id ?? 'zwiad';

    const matched = matchEmailAgainstRoster(googleEmail, op.roster ?? undefined);
    if (matched) {
      setRosterMatched(true);
      setJoinTeamId(
        editableTeamIds.has(matched.opTeamId) ? matched.opTeamId : defaultTeam
      );
      if (matched.callsignHint && !joinCallsign.trim()) {
        setJoinCallsign(matched.callsignHint);
      }
    } else {
      setRosterMatched(false);
      setJoinTeamId(defaultTeam);
    }
  };

  const handleScanOperations = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    setHasScanned(false);

    try {
      const linkCleanId = linkInput.trim()
        ? parseDriveFolderId(linkInput.trim())
        : '';
      const targetId = linkCleanId || sourceFolderId || undefined;

      if (linkCleanId) {
        const resolvedName = await fetchDriveFolderName(linkCleanId);
        if (resolvedName) {
          setSourceFolderId(linkCleanId);
          setSourceFolderName(resolvedName);
        }
      }

      const res = await discoverOperationsOnDrive(targetId);
      if (!res.ok) {
        setErrorMsg(res.error || t('sync.statusError'));
        setDiscoveredOps([]);
      } else {
        setDiscoveredOps(res.operations);
        setHasScanned(true);
        if (res.operations.length === 1) {
          selectDiscoveredOperation(res.operations[0]);
        } else {
          setSelectedOp(null);
        }
      }
    } catch {
      setErrorMsg(t('sync.statusError'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleOpenLocalDiskOperation = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await pickWorkspaceDirectory();
      if (!res.supported || res.cancelled || !res.handle) {
        setIsBusy(false);
        return;
      }
      const readRes = await readWorkspaceFromDirectory(
        res.handle,
        'local-operation',
        res.directoryName || 'Operacja lokalna'
      );
      if (!readRes.manifest) {
        setErrorMsg('Nie znaleziono pliku operation.json w wybranym folderze lokalnym / na pendrive.');
        setIsBusy(false);
        return;
      }

      const localOp: DiscoveredDriveOperation = {
        folderId: `local-${res.directoryName}`,
        folderName: res.directoryName || 'local-folder',
        operationId: readRes.manifest.operationId,
        name: readRes.manifest.name,
        teamCount: readRes.manifest.opTeams.length,
        manifest: readRes.manifest,
        roster: readRes.roster,
        layerFiles: readRes.layers.map((l) => ({
          fileName: l.fileName,
          relativePath: l.relativePath,
          raw: l.raw,
        })),
        isDirectLink: true,
      };

      setDiscoveredOps([localOp]);
      setSelectedOp(localOp);
      setHasScanned(true);
      setSourceFolderName(res.directoryName || 'pendrive');
      setSourceFolderId(`local-${res.directoryName}`);

      const editableTeams = resolveEditableOpTeams(readRes.manifest, 'field_join');
      const editableTeamIds = new Set(editableTeams.map((t) => t.id));
      const firstTeam = editableTeams[0]?.id || 'zwiad';
      setJoinTeamId(firstTeam);

      const matchedEntry = matchEmailAgainstRoster(googleEmail, readRes.roster ?? undefined);
      if (matchedEntry) {
        setJoinTeamId(
          editableTeamIds.has(matchedEntry.opTeamId)
            ? matchedEntry.opTeamId
            : firstTeam
        );
        if (matchedEntry.callsignHint) {
          setJoinCallsign(matchedEntry.callsignHint);
        }
        setRosterMatched(true);
      } else {
        setRosterMatched(false);
      }
    } catch {
      setErrorMsg(t('sync.statusError'));
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownloadAndJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOp) return;

    setIsBusy(true);
    setErrorMsg(null);
    try {
      let payloadManifest = selectedOp.manifest;
      let payloadRoster = selectedOp.roster;
      let payloadLayers = selectedOp.layerFiles;

      if (!selectedOp.folderId.startsWith('local-')) {
        const pullRes = await pullOperationFromGoogleDrive({
          operationId: selectedOp.operationId,
          targetFolderId: sourceFolderId || undefined,
          operationFolderId: selectedOp.folderId,
        });

        if (!pullRes.ok) {
          setErrorMsg(pullRes.error || t('sync.statusError'));
          setIsBusy(false);
          return;
        }
        payloadManifest = pullRes.manifest ?? selectedOp.manifest;
        payloadRoster = pullRes.roster ?? selectedOp.roster;
        payloadLayers = pullRes.layerFiles;
      }

      const cleanUid = normalizeUserId(joinUserId, currentUserId || 'usr-local-01');
      const effectiveManifest =
        payloadManifest ??
        createDefaultOperationManifest(selectedOp.operationId, selectedOp.name);
      const safeFieldTeamId = resolveOperatorOpTeam(
        effectiveManifest,
        joinTeamId || selectedOpTeams[0]?.id || 'zwiad',
        'field_join'
      ).id;
      onJoinFieldOperation({
        pulled: {
          operationId: selectedOp.operationId,
          manifest: payloadManifest,
          roster: payloadRoster,
          layerFiles: payloadLayers ?? [],
        },
        operationFolderId: selectedOp.folderId,
        targetFolderId: sourceFolderId || undefined,
        targetFolderName: sourceFolderName || undefined,
        googleUserEmail: googleEmail,
        userId: cleanUid,
        callsign: joinCallsign.trim(),
        opTeamId: safeFieldTeamId,
      });
      onClose();
    } catch {
      setErrorMsg(t('sync.statusError'));
    } finally {
      setIsBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 bg-black/45 dark:bg-black/80 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('modes.modalTitle')}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[680px] max-h-[92vh] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="shrink-0 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <Compass className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
              <h2 className="font-[family-name:var(--font-display)] text-[15px] font-medium text-[var(--text-primary)] truncate">
                {t('modes.modalTitle')}
              </h2>
              <span className="font-mono text-[11px] text-[var(--text-muted)]">
                · {currentMode === 'field_join' ? t('header.modeFieldBadge') : t('header.modeHqBadge')} / {currentOperationName}
              </span>
            </div>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug">
              {t('modes.modalSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('app.closeLabel')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Screen 1: Choose Mode */}
        {screen === 'choose_mode' && (
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* HQ Create Card */}
              <button
                type="button"
                onClick={() => setScreen('hq_setup')}
                className="text-left p-4 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-primary)] transition-colors flex flex-col justify-between gap-4 min-h-[164px] cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[family-name:var(--font-display)] text-[15px] font-medium text-[var(--text-primary)]">
                      {t('modes.hqCardTitle')}
                    </span>
                    <Plus className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {t('modes.hqCardDesc')}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-[var(--text-primary)]">
                  <span>{t('modes.hqCardAction')}</span>
                </span>
              </button>

              {/* Field Join Card */}
              <button
                type="button"
                onClick={() => setScreen('join_wizard')}
                className="text-left p-4 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-primary)] transition-colors flex flex-col justify-between gap-4 min-h-[164px] cursor-pointer"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-[family-name:var(--font-display)] text-[15px] font-medium text-[var(--text-primary)]">
                      {t('modes.joinCardTitle')}
                    </span>
                    <Cloud className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                  </div>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {t('modes.joinCardDesc')}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-[var(--text-primary)]">
                  <span>{t('modes.joinCardAction')}</span>
                </span>
              </button>
            </div>

            <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t('modes.closeKeepCurrent')}
              </button>
            </div>
          </div>
        )}

        {/* Screen 2: HQ New Operation Setup */}
        {screen === 'hq_setup' && (
          <form onSubmit={handleHqSubmit} className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScreen('choose_mode')}
                  className="min-h-[40px] md:min-h-0 px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t('modes.backBtn')}</span>
                </button>
                <h3 className="text-sm font-medium text-[var(--text-primary)]">
                  {t('modes.hqFormTitle')}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-mono text-[var(--text-muted)]">
                    {t('modes.hqOpNameLabel')}
                  </span>
                  <input
                    type="text"
                    required
                    value={hqOpName}
                    onChange={(e) => handleHqNameChange(e.target.value)}
                    placeholder="np. Beskid Niski"
                    className="w-full min-h-[44px] md:min-h-[38px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-3 py-1.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-mono text-[var(--text-muted)]">
                    {t('modes.hqOpIdLabel')}
                  </span>
                  <input
                    type="text"
                    required
                    value={hqOpId}
                    onChange={(e) => {
                      setHqOpIdTouched(true);
                      setHqOpId(e.target.value);
                    }}
                    placeholder="np. beskid-niski"
                    className="w-full min-h-[44px] md:min-h-[38px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-3 py-1.5 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  />
                </label>
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hqCleanStart}
                  onChange={(e) => setHqCleanStart(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
                />
                <span className="text-xs text-[var(--text-secondary)] leading-snug">
                  {t('modes.hqCleanStartToggle')}
                </span>
              </label>
            </div>

            <footer className="shrink-0 px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t('objects.cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[44px] md:min-h-0 px-4 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t('modes.hqConfirmBtn')}</span>
              </button>
            </footer>
          </form>
        )}

        {/* Screen 3: Field Join Wizard */}
        {screen === 'join_wizard' && (
          <form onSubmit={handleDownloadAndJoin} className="flex-1 min-h-0 flex flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setScreen('choose_mode')}
                  className="min-h-[40px] md:min-h-0 px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{t('modes.backBtn')}</span>
                </button>
                <span className="text-xs font-mono text-[var(--text-muted)]">
                  {t('modes.joinCardTitle')}
                </span>
              </div>

              {/* Step 1: Connect Google Drive & Pick Source */}
              <div className="p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-2.5">
                <div className="space-y-0.5">
                  <div className="text-xs font-mono font-medium text-[var(--text-primary)]">
                    {t('modes.joinStep1Title')}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    {t('modes.joinStep1Desc')}
                  </p>
                </div>

                {!googleConnected ? (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs text-[var(--status-warning)]">
                      {t('modes.joinConnectFirst')}
                    </p>
                    <button
                      type="button"
                      onClick={handleConnectGoogle}
                      disabled={isBusy}
                      className="min-h-[44px] md:min-h-0 px-3.5 py-2 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>{t('sync.connectGoogleBtn')}</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-mono text-[var(--status-clear)] flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>{googleEmail || t('sync.connectedBadge')}</span>
                      </span>
                      <button
                        type="button"
                        onClick={handlePickDriveSource}
                        className="min-h-[44px] md:min-h-0 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        <span>{t('sync.selectFolderPickerBtn')}</span>
                      </button>
                    </div>

                    {sourceFolderId && (
                      <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                        {t('modes.joinSourceLabel')}:{' '}
                        <span className="text-[var(--text-primary)]">
                          {sourceFolderName || sourceFolderId}
                        </span>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <LinkIcon className="w-3.5 h-3.5 text-[var(--text-subtle)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={linkInput}
                          onChange={(e) => setLinkInput(e.target.value)}
                          placeholder={t('modes.joinPasteLinkPlaceholder')}
                          className="w-full min-h-[44px] md:min-h-[38px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] pl-8 pr-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleScanOperations}
                        disabled={isBusy}
                        className="min-h-[44px] md:min-h-[38px] px-3.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                        <span>{isBusy ? t('modes.joinScanning') : t('modes.joinScanBtn')}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Local Disk / Pendrive Alternative */}
                <div className="pt-2.5 mt-2 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-2.5">
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {t('modes.joinOrLocalDiskHint')}
                  </span>
                  <button
                    type="button"
                    onClick={handleOpenLocalDiskOperation}
                    disabled={isBusy}
                    className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>{t('modes.joinLocalDiskBtn')}</span>
                  </button>
                </div>
              </div>

              {/* Step 2: Discovered Operations List */}
              {hasScanned && (
                <div className="p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-2">
                  <div className="space-y-0.5">
                    <div className="text-xs font-mono font-medium text-[var(--text-primary)]">
                      {t('modes.joinStep2Title')} ({discoveredOps.length})
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t('modes.joinStep2Desc')}
                    </p>
                  </div>

                  {discoveredOps.length === 0 ? (
                    <p className="text-xs text-[var(--status-warning)] py-1">
                      {t('modes.joinNoOperationsFound')}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {discoveredOps.map((op) => {
                        const isSelected = selectedOp?.folderId === op.folderId;
                        return (
                          <button
                            key={op.folderId}
                            type="button"
                            onClick={() => selectDiscoveredOperation(op)}
                            className={`w-full text-left min-h-[56px] px-3 py-2 rounded-[6px] border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--surface-primary)] border-[var(--border-strong)]'
                                : 'bg-[var(--surface-primary)]/60 border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
                            }`}
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="text-sm font-medium text-[var(--text-primary)] truncate">
                                {op.name}
                              </div>
                              <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-2">
                                <span>{op.operationId}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                  {op.teamCount} {t('modes.joinTeamsSuffix')}
                                </span>
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="w-4 h-4 text-[var(--status-clear)] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Team + Single-Use Identity */}
              {selectedOp && (
                <div className="p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-3">
                  <div className="space-y-0.5">
                    <div className="text-xs font-mono font-medium text-[var(--text-primary)]">
                      {t('modes.joinStep3Title')}
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      {t('modes.joinStep3Desc')}
                    </p>
                  </div>

                  <div className="text-xs font-mono flex items-center gap-1.5">
                    {rosterMatched ? (
                      <span className="text-[var(--status-clear)] flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('modes.joinRosterMatched')}</span>
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>{t('modes.joinRosterNotMatched')}</span>
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {t('modes.joinSelectTeamLabel')}
                      </span>
                      <select
                        value={joinTeamId}
                        onChange={(e) => setJoinTeamId(e.target.value)}
                        className="w-full min-h-[44px] md:min-h-[38px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                      >
                        {selectedOpTeams.map((team) => (
                          <option key={team.id} value={team.id}>
                            {team.name} ({team.id})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {t('modes.joinCallsignLabel')}
                      </span>
                      <input
                        type="text"
                        value={joinCallsign}
                        onChange={(e) => setJoinCallsign(e.target.value)}
                        placeholder={t('header.identityPlaceholder')}
                        className="w-full min-h-[44px] md:min-h-[38px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">
                        {t('modes.joinUserIdLabel')}
                      </span>
                      <input
                        type="text"
                        required
                        value={joinUserId}
                        onChange={(e) => setJoinUserId(e.target.value)}
                        placeholder={t('header.identityUserIdPlaceholder')}
                        className="w-full min-h-[44px] md:min-h-[38px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                      />
                    </label>
                  </div>

                  <div className="p-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-[var(--status-warning)] shrink-0 mt-0.5" />
                    <span>{t('modes.joinIdentityOneTimeWarn')}</span>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 rounded-[6px] border border-[var(--status-blocked)]/40 bg-[var(--canvas-bg)] text-xs font-mono text-[var(--status-blocked)]">
                  {errorMsg}
                </div>
              )}
            </div>

            <footer className="shrink-0 px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t('objects.cancel')}
              </button>
              <button
                type="submit"
                disabled={!selectedOp || !joinUserId.trim() || isBusy}
                className="min-h-[44px] md:min-h-0 px-4 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>
                  {isBusy ? t('modes.joinDownloading') : t('modes.joinDownloadBtn')}
                </span>
              </button>
            </footer>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
