'use client';

import React, { useMemo, useState } from 'react';
import { Check, Lock, ShieldCheck, User } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { normalizeUserId } from '@/lib/identity/operatorIdentity';
import {
  buildDynamicLayerLocation,
  resolveEditableOpTeams,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import type {
  OperationManifest,
  OperatorIdentity,
  WorkspaceMode,
} from '@/lib/types/domain';
import { ModalDialog } from '@/ui/ModalDialog';
import { StatusNotice } from '@/ui/StatusNotice';

interface OperatorIdentityModalProps {
  open: boolean;
  onClose: () => void;
  workspaceMode: WorkspaceMode;
  identityLocked: boolean;
  operatorIdentity: OperatorIdentity;
  operationManifest: OperationManifest;
  onUpdateOperatorIdentity: (patch: {
    uid: string;
    displayName: string;
    opTeamId: string;
  }) => void;
}

export function OperatorIdentityModal({
  open,
  onClose,
  workspaceMode,
  identityLocked,
  operatorIdentity,
  operationManifest,
  onUpdateOperatorIdentity,
}: OperatorIdentityModalProps) {
  if (!open) return null;

  return (
    <OperatorIdentityModalContent
      onClose={onClose}
      workspaceMode={workspaceMode}
      identityLocked={identityLocked}
      operatorIdentity={operatorIdentity}
      operationManifest={operationManifest}
      onUpdateOperatorIdentity={onUpdateOperatorIdentity}
    />
  );
}

function OperatorIdentityModalContent({
  onClose,
  workspaceMode,
  identityLocked,
  operatorIdentity,
  operationManifest,
  onUpdateOperatorIdentity,
}: Omit<OperatorIdentityModalProps, 'open'>) {
  const { t } = useI18n();

  const editableOpTeams = useMemo(
    () => resolveEditableOpTeams(operationManifest, workspaceMode),
    [operationManifest, workspaceMode]
  );
  const currentOpTeam = useMemo(
    () =>
      resolveOperatorOpTeam(
        operationManifest,
        operatorIdentity.opTeamId,
        workspaceMode
      ),
    [operationManifest, operatorIdentity.opTeamId, workspaceMode]
  );

  const [draftUid, setDraftUid] = useState(operatorIdentity.uid);
  const [draftDisplayName, setDraftDisplayName] = useState(
    operatorIdentity.displayName
  );
  const [draftOpTeamId, setDraftOpTeamId] = useState(currentOpTeam.id);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = normalizeUserId(draftUid, operatorIdentity.uid);
    onUpdateOperatorIdentity({
      uid: cleanUid,
      displayName: draftDisplayName.trim(),
      opTeamId: draftOpTeamId,
    });
    onClose();
  };

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      maxWidthClass="max-w-[370px]"
      icon={<User className="w-4 h-4" />}
      title={t('header.identityTitle')}
      closeLabel={t('app.closeLabel')}
      bodyClassName="p-4 space-y-3 overflow-y-auto flex-1 min-h-0"
    >
      <form onSubmit={handleSubmit} className="space-y-2.5">
        {identityLocked ? (
          <StatusNotice tone="warning" icon={<Lock className="w-3.5 h-3.5" />}>
            {t('header.identityLockedNotice')}
          </StatusNotice>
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
            className="w-full min-h-[44px] md:min-h-[34px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)] disabled:opacity-60 disabled:cursor-not-allowed"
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
            className="w-full min-h-[44px] md:min-h-[34px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)] disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-mono text-[var(--text-muted)]">
            {t('header.identityTeamLabel')}
          </span>
          <select
            value={draftOpTeamId}
            onChange={(e) => setDraftOpTeamId(e.target.value)}
            className="w-full min-h-[44px] md:min-h-[34px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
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
          className="w-full min-h-[44px] md:min-h-[34px] flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-[var(--accent-primary-fg)] text-xs font-normal cursor-pointer"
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
    </ModalDialog>
  );
}
