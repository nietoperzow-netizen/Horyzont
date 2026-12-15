'use client';

import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  syncService,
  type DiscoveredDriveOperation,
  type PulledOperationPayload,
} from '@/lib/sync';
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
import type {
  SyncConfigState,
  WorkspaceMode,
} from '@/lib/types/domain';
import { ModalDialog } from '@/ui/ModalDialog';
import { StatusNotice } from '@/ui/StatusNotice';
import { AppColophonFooter } from './AppColophonFooter';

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
  if (!open) return null;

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
  const cachedUser = syncService.googleDrive.getCachedSession();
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
        selectedOp?.name || t('modes.newOperationDefaultName')
      );
    const editable = resolveEditableOpTeams(manifest, 'field_join');
    return editable.length > 0 ? editable : manifest.opTeams;
  }, [selectedOp, t]);

  const handleHqNameChange = (val: string) => {
    setHqOpName(val);
    if (!hqOpIdTouched) {
      setHqOpId(val.trim() ? slugifyIdentityToken(val, 'operacja') : '');
    }
  };

  const handleHqSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = hqOpName.trim() || t('modes.newOperationDefaultName');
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
      const res = await syncService.googleDrive.connect();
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
    await syncService.googleDrive.openFolderPicker({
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
    const editableTeamIds = new Set(editableTeams.map((item) => item.id));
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
        ? syncService.googleDrive.parseFolderId(linkInput.trim())
        : '';
      const targetId = linkCleanId || sourceFolderId || undefined;

      if (linkCleanId) {
        const resolvedName = await syncService.googleDrive.fetchFolderName(linkCleanId);
        if (resolvedName) {
          setSourceFolderId(linkCleanId);
          setSourceFolderName(resolvedName);
        }
      }

      const res = await syncService.googleDrive.discoverOperations(targetId);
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
      const res = await syncService.diskFolder.pickDirectory();
      if (!res.supported || res.cancelled || !res.handle) {
        setIsBusy(false);
        return;
      }
      const readRes = await syncService.diskFolder.readDirectory(
        res.handle,
        'local-operation',
        res.directoryName || t('modes.localOperationDefaultName')
      );
      if (!readRes.manifest) {
        setErrorMsg(t('modes.localDiskManifestMissing'));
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
      const editableTeamIds = new Set(editableTeams.map((item) => item.id));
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
        const pullRes = await syncService.googleDrive.pullOperation({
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

  const footerContent =
    screen === 'choose_mode' ? (
      <div className="w-full flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <AppColophonFooter unbordered className="min-w-0" />
        <button
          type="button"
          onClick={onClose}
          className="self-end sm:self-auto shrink-0 min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {t('modes.closeKeepCurrent')}
        </button>
      </div>
    ) : screen === 'hq_setup' ? (
      <div className="w-full flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {t('objects.cancel')}
        </button>
        <button
          type="submit"
          form="op-mode-hq-form"
          className="min-h-[44px] md:min-h-[34px] px-4 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{t('modes.hqConfirmBtn')}</span>
        </button>
      </div>
    ) : (
      <div className="w-full flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          {t('objects.cancel')}
        </button>
        <button
          type="submit"
          form="op-mode-join-form"
          disabled={!selectedOp || !joinUserId.trim() || isBusy}
          className="min-h-[44px] md:min-h-[34px] px-4 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>
            {isBusy ? t('modes.joinDownloading') : t('modes.joinDownloadBtn')}
          </span>
        </button>
      </div>
    );

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      disableBackdropClose
      maxWidthClass="max-w-[680px]"
      icon={<Compass className="w-4 h-4" />}
      title={t('modes.modalTitle')}
      subtitle={t('modes.modalSubtitle')}
      headerExtra={
        <span className="hidden sm:inline font-mono text-[11px] text-[var(--text-muted)] max-w-[200px] truncate">
          · {currentMode === 'field_join' ? t('header.modeFieldBadge') : t('header.modeHqBadge')} / {currentOperationName}
        </span>
      }
      closeLabel={t('app.closeLabel')}
      bodyClassName="flex-1 min-h-0 overflow-y-auto p-4 space-y-4"
      footer={footerContent}
    >
      {/* Screen 1: Choose Mode */}
      {screen === 'choose_mode' && (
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
      )}

      {/* Screen 2: HQ New Operation Setup */}
      {screen === 'hq_setup' && (
        <form id="op-mode-hq-form" onSubmit={handleHqSubmit} className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScreen('choose_mode')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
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
                placeholder={t('modes.hqOpNamePlaceholder')}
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
                placeholder={t('modes.hqOpIdPlaceholder')}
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
        </form>
      )}

      {/* Screen 3: Field Join Wizard */}
      {screen === 'join_wizard' && (
        <form id="op-mode-join-form" onSubmit={handleDownloadAndJoin} className="space-y-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScreen('choose_mode')}
              className="min-h-[44px] md:min-h-[32px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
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
                  className="min-h-[44px] md:min-h-[34px] px-3.5 py-2 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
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
                    className="min-h-[44px] md:min-h-[32px] px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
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
                className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer shrink-0"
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

              <StatusNotice tone="warning" icon={<Lock className="w-3.5 h-3.5" />}>
                {t('modes.joinIdentityOneTimeWarn')}
              </StatusNotice>
            </div>
          )}

          {errorMsg && (
            <StatusNotice tone="danger">
              <span className="font-mono">{errorMsg}</span>
            </StatusNotice>
          )}
        </form>
      )}
    </ModalDialog>
  );
}
