'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Cloud,
  Compass,
  Download,
  Lock,
  Pencil,
  ShieldCheck,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { getBrandFullName, getBrandShortName } from '@/lib/config/appBrand';
import { useI18n } from '@/lib/i18n';
import { normalizeUserId } from '@/lib/identity/operatorIdentity';
import {
  buildDynamicLayerLocation,
  resolveEditableOpTeams,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import { useTheme, type ThemeMode } from '@/lib/theme';
import { APP_VERSION } from '@/lib/version';
import type {
  Locale,
  OperationManifest,
  OperatorIdentity,
  WorkspaceMode,
} from '@/lib/types/domain';

interface TopHeaderProps {
  networkMode: 'online_hub' | 'offgrid';
  onToggleNetworkMode: () => void;
  pendingQueueCount: number;
  workspaceMode: WorkspaceMode;
  operationName: string;
  identityLocked: boolean;
  operatorIdentity: OperatorIdentity;
  operationManifest: OperationManifest;
  onUpdateOperatorIdentity: (patch: {
    uid: string;
    displayName: string;
    opTeamId: string;
  }) => void;
  onExportJson: () => void;
  onOpenChangelog: () => void;
  onOpenSyncModal: () => void;
  onOpenModeModal: () => void;
}

export function TopHeader({
  networkMode,
  onToggleNetworkMode,
  pendingQueueCount,
  workspaceMode,
  operationName,
  identityLocked,
  operatorIdentity,
  operationManifest,
  onUpdateOperatorIdentity,
  onExportJson,
  onOpenChangelog,
  onOpenSyncModal,
  onOpenModeModal,
}: TopHeaderProps) {
  const { locale, setLocale, t } = useI18n();
  const { theme, setTheme } = useTheme();
  const isOnline = networkMode === 'online_hub';

  const editableOpTeams = useMemo(
    () => resolveEditableOpTeams(operationManifest, workspaceMode),
    [operationManifest, workspaceMode]
  );
  const currentOpTeam = useMemo(
    () => resolveOperatorOpTeam(operationManifest, operatorIdentity.opTeamId, workspaceMode),
    [operationManifest, operatorIdentity.opTeamId, workspaceMode]
  );

  const [identityOpen, setIdentityOpen] = useState(false);
  const [draftUid, setDraftUid] = useState(operatorIdentity.uid);
  const [draftDisplayName, setDraftDisplayName] = useState(
    operatorIdentity.displayName
  );
  const [draftOpTeamId, setDraftOpTeamId] = useState(currentOpTeam.id);

  const hasCustomName = operatorIdentity.displayName.trim().length > 0;

  const handleToggleIdentity = () => {
    setDraftUid(operatorIdentity.uid);
    setDraftDisplayName(operatorIdentity.displayName);
    setDraftOpTeamId(currentOpTeam.id);
    setIdentityOpen((prev) => !prev);
  };

  useEffect(() => {
    if (!identityOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIdentityOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [identityOpen]);

  const previewPath = useMemo(() => {
    const cleanUid = normalizeUserId(draftUid, operatorIdentity.uid);
    const sampleLayerCat = operationManifest.layerCats[0] || 'obserwacja';
    return buildDynamicLayerLocation({
      manifest: operationManifest,
      identity: {
        ...operatorIdentity,
        uid: cleanUid,
        displayName: draftDisplayName.trim(),
        opTeamId: draftOpTeamId,
      },
      layerCatInput: sampleLayerCat,
      existingRelativePaths: new Set(),
      workspaceMode,
    }).relativePath;
  }, [
    draftDisplayName,
    draftOpTeamId,
    draftUid,
    operationManifest,
    operatorIdentity,
    workspaceMode,
  ]);

  const handleSubmitIdentity = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = normalizeUserId(draftUid, operatorIdentity.uid);
    onUpdateOperatorIdentity({
      uid: cleanUid,
      displayName: draftDisplayName.trim(),
      opTeamId: draftOpTeamId,
    });
    setIdentityOpen(false);
  };

  return (
    <header className="h-14 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)]/90 backdrop-blur-md px-3 sm:px-5 flex items-center justify-between gap-3 sm:gap-8 overflow-x-auto">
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

      {/* Zone 2 & 3: Operational Status, User Profile, Theme & Language Controls, Primary Export */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Workspace Mode & Operation Switcher */}
        <button
          type="button"
          onClick={onOpenModeModal}
          title={t('header.switchModeTitle')}
          className="min-h-[38px] md:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] font-mono text-[11px] text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Compass className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span>
            {workspaceMode === 'field_join'
              ? t('header.modeFieldBadge')
              : t('header.modeHqBadge')}
          </span>
          <span className="hidden lg:inline text-[var(--text-subtle)]" aria-hidden="true">
            ·
          </span>
          <span className="hidden lg:inline max-w-[130px] truncate text-[var(--text-muted)]">
            {operationName}
          </span>
        </button>

        {/* Google Drive & Storage Sync Trigger */}
        <button
          type="button"
          onClick={onOpenSyncModal}
          title={t('sync.title')}
          className="min-h-[38px] md:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] font-mono text-[11px] text-[var(--text-primary)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Cloud className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          <span className="hidden md:inline">{t('sync.headerSyncBtn')}</span>
        </button>

        {/* Network / Offgrid Simulation Switch */}
        <button
          type="button"
          onClick={onToggleNetworkMode}
          title={isOnline ? t('header.toggleToOffgrid') : t('header.toggleToOnline')}
          className={`min-h-[38px] md:min-h-0 flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-[6px] border font-mono text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
          <span className="hidden md:inline">
            {isOnline ? t('header.onlineHub') : t('header.offgridMode')}
          </span>
          {pendingQueueCount > 0 && (
            <span className="tabular-nums text-[var(--status-warning)]">
              · {pendingQueueCount} {t('header.queueCount')}
            </span>
          )}
        </button>

        {/* User Profile / User ID + Team Trigger */}
        <button
          type="button"
          onClick={handleToggleIdentity}
          aria-expanded={identityOpen}
          title={t('header.identityTitle')}
          className={`min-h-[38px] md:min-h-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border text-xs font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            identityOpen
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : hasCustomName
                ? 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
          }`}
        >
          <User className="w-3.5 h-3.5 shrink-0" />
          <span className="max-w-[140px] sm:max-w-[210px] truncate">
            {hasCustomName
              ? `${operatorIdentity.displayName} · ${currentOpTeam.id}`
              : `${t('header.setUsernameShort')} · ${currentOpTeam.id}`}
          </span>
          <Pencil className="w-3 h-3 opacity-60 shrink-0" />
        </button>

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
          className="min-h-[38px] md:min-h-0 flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-normal transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{t('header.exportQuick')}</span>
        </button>
      </div>

      {/* Portal-mounted User Profile Dialog */}
      {identityOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 bg-black/35 dark:bg-black/70 backdrop-blur-[2px] flex items-start justify-end pt-16 px-3 sm:px-5"
            onClick={() => setIdentityOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={t('header.identityTitle')}
              onClick={(e) => e.stopPropagation()}
              className="w-[370px] max-w-[calc(100vw-24px)] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2 min-w-0">
                  <User className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                  <span className="font-[family-name:var(--font-display)] text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] truncate">
                    {t('header.identityTitle')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIdentityOpen(false)}
                  aria-label={t('app.closeLabel')}
                  className="min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitIdentity} className="space-y-2.5">
                {identityLocked ? (
                  <div className="p-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-[11px] text-[var(--text-secondary)] flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-[var(--status-warning)] shrink-0 mt-0.5" />
                    <span>{t('header.identityLockedNotice')}</span>
                  </div>
                ) : (
                  <div className="text-[11px] text-[var(--text-muted)] leading-snug">
                    {t('header.identitySingleUseHint')}
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {t('header.identityUserId')}
                  </span>
                  <input
                    type="text"
                    required
                    disabled={identityLocked}
                    value={draftUid}
                    onChange={(e) => setDraftUid(e.target.value)}
                    placeholder={t('header.identityUserIdPlaceholder')}
                    className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)] disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                  <span className="block text-[10px] text-[var(--text-subtle)] leading-snug">
                    {t('header.identityUserIdHint')}
                  </span>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {t('header.identityDisplayName')}
                  </span>
                  <input
                    type="text"
                    autoFocus={!identityLocked}
                    disabled={identityLocked}
                    value={draftDisplayName}
                    onChange={(e) => setDraftDisplayName(e.target.value)}
                    placeholder={t('header.identityPlaceholder')}
                    className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)] disabled:opacity-60 disabled:cursor-not-allowed"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-mono text-[var(--text-muted)]">
                    {t('header.identityTeamLabel')}
                  </span>
                  <select
                    value={draftOpTeamId}
                    onChange={(e) => setDraftOpTeamId(e.target.value)}
                    className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                  >
                    {editableOpTeams.map((opTeam) => (
                      <option key={opTeam.id} value={opTeam.id}>
                        {opTeam.name} ({opTeam.folder}/)
                      </option>
                    ))}
                  </select>
                </label>

                <div className="p-2 rounded-[6px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] space-y-0.5">
                  <div className="text-[10px] font-mono text-[var(--text-muted)]">
                    {t('header.identityFilePreviewLabel')}
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-primary)] break-all">
                    {previewPath}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!draftUid.trim()}
                  className="w-full min-h-[44px] md:min-h-0 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-[var(--accent-primary-fg)] text-xs font-normal cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{t('header.identitySave')}</span>
                </button>
              </form>

              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5 text-[11px] font-mono">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[var(--text-muted)] shrink-0">
                    {t('header.identityModeLabel')}
                  </span>
                  <span className="text-[var(--status-clear)] text-right flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span>
                      {t(`header.identityModes.${operatorIdentity.identityMode}`)}
                    </span>
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-[var(--text-subtle)] leading-relaxed">
                {t('header.identityFutureHint')}
              </p>
            </div>
          </div>,
          document.body
        )}
    </header>
  );
}
