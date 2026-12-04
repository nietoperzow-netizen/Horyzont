'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FolderCog, Plus, Trash2, Upload, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { slugifyIdentityToken } from '@/lib/identity/operatorIdentity';
import {
  FIXED_LAYER_FILENAME_SCHEMA,
  HQ_DEFAULT_OP_TEAM_ID,
  normalizeOperationManifest,
} from '@/lib/operation/operationManifest';
import {
  addHashedEmailToRoster,
  createEmptyOperationRoster,
  formatShortHash,
  removeHashFromRoster,
} from '@/lib/operation/roster';
import type {
  OperationManifest,
  OperationRosterDocument,
  OperationTeamDefinition,
  OperationTeamUploadPolicy,
} from '@/lib/types/domain';

interface OperationManifestModalProps {
  open: boolean;
  manifest: OperationManifest;
  roster?: OperationRosterDocument;
  onClose: () => void;
  onSaveManifest: (
    nextManifest: OperationManifest,
    nextRoster?: OperationRosterDocument
  ) => void;
}

export function OperationManifestModal({
  open,
  manifest,
  roster,
  onClose,
  onSaveManifest,
}: OperationManifestModalProps) {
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
    <OperationManifestModalContent
      manifest={manifest}
      roster={roster}
      onClose={onClose}
      onSaveManifest={onSaveManifest}
    />
  );
}

function OperationManifestModalContent({
  manifest,
  roster,
  onClose,
  onSaveManifest,
}: Omit<OperationManifestModalProps, 'open'>) {
  const { t } = useI18n();
  const [operationId, setOperationId] = useState(manifest.operationId);
  const [operationName, setOperationName] = useState(manifest.name);
  const [layerCatsText, setLayerCatsText] = useState(
    manifest.layerCats.join(', ')
  );
  const [opTeams, setOpTeams] = useState<OperationTeamDefinition[]>(() =>
    manifest.opTeams.map((item) => ({ ...item }))
  );
  const [draftRoster, setDraftRoster] = useState<OperationRosterDocument>(
    () => roster ?? createEmptyOperationRoster(manifest.operationId)
  );
  const [rosterEmailInput, setRosterEmailInput] = useState('');
  const [rosterTeamInput, setRosterTeamInput] = useState(
    manifest.opTeams.find(
      (team) => team.uploadPolicy !== 'immutable' && team.id !== HQ_DEFAULT_OP_TEAM_ID
    )?.id ??
      manifest.opTeams[0]?.id ??
      'zwiad'
  );
  const [rosterHintInput, setRosterHintInput] = useState('');
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleTeamChange = (
    idx: number,
    patch: Partial<OperationTeamDefinition>
  ) => {
    setOpTeams((prev) =>
      prev.map((opTeam, i) => (i === idx ? { ...opTeam, ...patch } : opTeam))
    );
  };

  const handleAddTeam = () => {
    const nextIdx = opTeams.length + 1;
    const nextId = `op-team-${nextIdx}`;
    setOpTeams((prev) => [
      ...prev,
      {
        id: nextId,
        name: `Zespół ${nextIdx}`,
        parentOpTeamId: prev[0]?.id ?? null,
        folder: `layers/${nextId}`,
        mediaFolder: `media/${nextId}`,
        uploadPolicy: 'owner_within_team',
        allowedLayerCats: manifest.layerCats,
      },
    ]);
  };

  const handleRemoveTeam = (idx: number) => {
    if (opTeams.length <= 1) return;
    setOpTeams((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleImportManifestFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw) as Partial<OperationManifest>;
      const normalized = normalizeOperationManifest(
        parsed,
        operationId,
        operationName
      );
      setOperationId(normalized.operationId);
      setOperationName(normalized.name);
      setLayerCatsText(normalized.layerCats.join(', '));
      setOpTeams(normalized.opTeams);
      setImportFeedback({
        kind: 'success',
        text: t('workspace.hqImportSuccess'),
      });
    } catch {
      setImportFeedback({
        kind: 'error',
        text: t('workspace.hqImportError'),
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleAddRosterEntry = () => {
    if (!rosterEmailInput.trim() || !rosterTeamInput) return;
    const next = addHashedEmailToRoster(
      draftRoster,
      operationId || manifest.operationId,
      rosterEmailInput,
      rosterTeamInput,
      rosterHintInput
    );
    setDraftRoster(next);
    // Immediately wipe plaintext email from component state
    setRosterEmailInput('');
    setRosterHintInput('');
  };

  const handleRemoveRosterEntry = (emailHash: string) => {
    const next = removeHashFromRoster(draftRoster, emailHash);
    if (next) setDraftRoster(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLayerCats = layerCatsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const normalized = normalizeOperationManifest(
      {
        version: '1.0.0',
        operationId: slugifyIdentityToken(operationId, manifest.operationId),
        name: operationName.trim() || manifest.name,
        baselineImmutable: true,
        layerCats:
          parsedLayerCats.length > 0 ? parsedLayerCats : manifest.layerCats,
        opTeams,
      },
      manifest.operationId,
      manifest.name
    );

    const syncedRoster: OperationRosterDocument = {
      ...draftRoster,
      operationId: normalized.operationId,
    };

    onSaveManifest(normalized, syncedRoster);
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
        aria-label={t('workspace.hqModalTitle')}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[720px] max-h-[90vh] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="shrink-0 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <FolderCog className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
              <h2 className="font-[family-name:var(--font-display)] text-[15px] font-medium text-[var(--text-primary)] truncate">
                {t('workspace.hqModalTitle')}
              </h2>
            </div>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug">
              {t('workspace.hqModalSubtitle')}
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

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 min-h-0 flex flex-col">
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {/* Fixed Filename Schema + Import bar */}
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="space-y-0.5 min-w-0">
                <div className="text-[13px] font-mono text-[var(--text-primary)]">
                  {t('workspace.hqFixedFileSchemaLabel')}:{' '}
                  <span className="font-medium">{FIXED_LAYER_FILENAME_SCHEMA}</span>
                </div>
                <p className="text-[13px] font-mono text-[var(--text-muted)] leading-snug">
                  {t('workspace.hqFixedFileSchemaHint')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] md:min-h-0 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[13px] font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t('workspace.hqImportManifestBtn')}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportManifestFile}
                  className="hidden"
                />
              </div>
            </div>

            {importFeedback && (
              <div
                className={`text-[13px] font-mono ${
                  importFeedback.kind === 'error'
                    ? 'text-[var(--status-blocked)]'
                    : 'text-[var(--status-clear)]'
                }`}
              >
                {importFeedback.text}
              </div>
            )}

            {/* Operation Metadata */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[13px] font-mono text-[var(--text-muted)]">
                  {t('workspace.hqOperationIdLabel')}
                </span>
                <input
                  type="text"
                  value={operationId}
                  onChange={(e) => setOperationId(e.target.value)}
                  className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[13px] font-mono text-[var(--text-muted)]">
                  {t('workspace.hqOperationNameLabel')}
                </span>
                <input
                  type="text"
                  value={operationName}
                  onChange={(e) => setOperationName(e.target.value)}
                  className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[13px] font-mono text-[var(--text-muted)]">
                {t('workspace.hqCategoriesLabel')}
              </span>
              <input
                type="text"
                value={layerCatsText}
                onChange={(e) => setLayerCatsText(e.target.value)}
                className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
              />
            </label>

            {/* Operation Teams */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[13px] font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
                  {t('workspace.hqTeamsTitle')} ({opTeams.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddTeam}
                  className="min-h-[38px] md:min-h-0 px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[13px] font-mono text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('workspace.hqAddTeamBtn')}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {opTeams.map((opTeam, idx) => (
                  <div
                    key={`${opTeam.id}-${idx}`}
                    className="p-3 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-0.5">
                          <span className="text-[11px] font-mono text-[var(--text-muted)]">
                            {t('workspace.hqTeamId')}
                          </span>
                          <input
                            type="text"
                            value={opTeam.id}
                            onChange={(e) =>
                              handleTeamChange(idx, { id: e.target.value })
                            }
                            className="w-full min-h-[36px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                          />
                        </label>

                        <label className="space-y-0.5">
                          <span className="text-[11px] font-mono text-[var(--text-muted)]">
                            {t('workspace.hqTeamName')}
                          </span>
                          <input
                            type="text"
                            value={opTeam.name}
                            onChange={(e) =>
                              handleTeamChange(idx, { name: e.target.value })
                            }
                            className="w-full min-h-[36px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                          />
                        </label>
                      </div>

                      <label className="block space-y-0.5">
                        <span className="text-[11px] font-mono text-[var(--text-muted)]">
                          {t('workspace.hqParentTeam')}
                        </span>
                        <select
                          value={opTeam.parentOpTeamId ?? ''}
                          onChange={(e) =>
                            handleTeamChange(idx, {
                              parentOpTeamId: e.target.value || null,
                            })
                          }
                          className="w-full min-h-[36px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        >
                          <option value="">{t('workspace.hqNoParent')}</option>
                          {opTeams
                            .filter((other) => other.id !== opTeam.id)
                            .map((other) => (
                              <option key={other.id} value={other.id}>
                                {other.name} ({other.id})
                              </option>
                            ))}
                        </select>
                      </label>

                      <div className="text-[11px] font-mono py-1 space-y-0.5">
                        <div className="truncate">
                          <span className="text-[var(--text-muted)]">Folder:</span>{' '}
                          <span className="text-[var(--text-primary)]">
                            {opTeam.id === 'hq' || opTeam.id === '_hq' ? 'layers/_hq' : `layers/${opTeam.id}`}
                          </span>
                        </div>
                        <div className="truncate">
                          <span className="text-[var(--text-muted)]">Media:</span>{' '}
                          <span className="text-[var(--text-primary)]">
                            {opTeam.id === 'hq' || opTeam.id === '_hq' ? 'media/_hq' : `media/${opTeam.id}`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={opTeam.uploadPolicy === 'immutable'}
                          onChange={(e) =>
                            handleTeamChange(idx, {
                              uploadPolicy: e.target.checked
                                ? 'immutable'
                                : 'owner_within_team',
                            })
                          }
                          className="w-4 h-4 rounded-[4px] accent-[var(--accent-primary)] cursor-pointer"
                        />
                        <span className="text-xs font-mono text-[var(--text-secondary)]">
                          {t('workspace.hqPolicyImmutable')}
                        </span>
                      </label>

                      <button
                        type="button"
                        disabled={opTeams.length <= 1}
                        onClick={() => handleRemoveTeam(idx)}
                        title={t('workspace.hqRemoveTeam')}
                        aria-label={t('workspace.hqRemoveTeam')}
                        className="min-w-[36px] min-h-[36px] md:min-w-0 md:min-h-0 md:h-[28px] px-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-[var(--text-muted)] hover:text-[var(--status-blocked)] hover:border-[var(--status-blocked)]/50 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Hashed Roster (roster.json) */}
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2.5">
              <div className="space-y-0.5">
                <div className="font-mono text-[13px] font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
                  {t('workspace.hqRosterTitle')} ({draftRoster.entries.length})
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  {t('workspace.hqRosterHint')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="email"
                  value={rosterEmailInput}
                  onChange={(e) => setRosterEmailInput(e.target.value)}
                  placeholder={t('workspace.hqRosterEmailPlaceholder')}
                  className="sm:col-span-5 min-h-[40px] md:min-h-[36px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
                <select
                  value={rosterTeamInput}
                  onChange={(e) => setRosterTeamInput(e.target.value)}
                  className="sm:col-span-3 min-h-[40px] md:min-h-[36px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                >
                  {(opTeams.some(
                    (team) =>
                      team.uploadPolicy !== 'immutable' && team.id !== HQ_DEFAULT_OP_TEAM_ID
                  )
                    ? opTeams.filter(
                        (team) =>
                          team.uploadPolicy !== 'immutable' &&
                          team.id !== HQ_DEFAULT_OP_TEAM_ID
                      )
                    : opTeams
                  ).map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name} ({team.id})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={rosterHintInput}
                  onChange={(e) => setRosterHintInput(e.target.value)}
                  placeholder={t('workspace.hqRosterHintPlaceholder')}
                  className="sm:col-span-2 min-h-[40px] md:min-h-[36px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
                <button
                  type="button"
                  onClick={handleAddRosterEntry}
                  disabled={!rosterEmailInput.trim()}
                  className="sm:col-span-2 min-h-[40px] md:min-h-[36px] px-2.5 py-1 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-[var(--accent-primary-fg)] text-xs font-mono flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('workspace.hqRosterAddBtn')}</span>
                </button>
              </div>

              {draftRoster.entries.length === 0 ? (
                <p className="text-xs text-[var(--text-subtle)]">
                  {t('workspace.hqRosterEmpty')}
                </p>
              ) : (
                <div className="space-y-1">
                  {draftRoster.entries.map((entry) => (
                    <div
                      key={entry.emailHash}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-xs font-mono"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[var(--text-primary)] truncate">
                          sha256:{formatShortHash(entry.emailHash)}
                        </span>
                        <span className="text-[var(--text-subtle)]" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-[var(--text-secondary)]">
                          {entry.opTeamId}
                        </span>
                        {entry.callsignHint && (
                          <>
                            <span className="text-[var(--text-subtle)]" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {entry.callsignHint}
                            </span>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveRosterEntry(entry.emailHash)}
                        title={t('workspace.hqRosterRemove')}
                        className="min-w-[32px] min-h-[32px] rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <footer className="shrink-0 px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t('app.closeLabel')}
            </button>
            <button
              type="submit"
              className="min-h-[40px] md:min-h-0 px-3.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-sm font-normal flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t('workspace.hqApplyBtn')}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.body
  );
}
