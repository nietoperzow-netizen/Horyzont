'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FolderCog, Plus, Trash2, Upload, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  normalizeOperationManifest,
} from '@/lib/operation/operationManifest';
import { slugifyIdentityToken } from '@/lib/identity/operatorIdentity';
import type {
  OperationManifest,
  OperationTeamDefinition,
  OperationTeamUploadPolicy,
} from '@/lib/types/domain';

interface OperationManifestModalProps {
  open: boolean;
  manifest: OperationManifest;
  onClose: () => void;
  onSaveManifest: (nextManifest: OperationManifest) => void;
}

export function OperationManifestModal({
  open,
  manifest,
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
      onClose={onClose}
      onSaveManifest={onSaveManifest}
    />
  );
}

function OperationManifestModalContent({
  manifest,
  onClose,
  onSaveManifest,
}: Omit<OperationManifestModalProps, 'open'>) {
  const { t } = useI18n();
  const [operationId, setOperationId] = useState(manifest.operationId);
  const [operationName, setOperationName] = useState(manifest.name);
  const [categoriesText, setCategoriesText] = useState(
    manifest.categories.join(', ')
  );
  const [teams, setTeams] = useState<OperationTeamDefinition[]>(() =>
    manifest.teams.map((item) => ({ ...item }))
  );
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleTeamChange = (
    idx: number,
    patch: Partial<OperationTeamDefinition>
  ) => {
    setTeams((prev) =>
      prev.map((team, i) => (i === idx ? { ...team, ...patch } : team))
    );
  };

  const handleAddTeam = () => {
    const nextIdx = teams.length + 1;
    const nextId = `team-${nextIdx}`;
    setTeams((prev) => [
      ...prev,
      {
        id: nextId,
        name: `Zespół ${nextIdx}`,
        parentTeamId: prev[0]?.id ?? null,
        folder: `layers/${nextId}`,
        mediaFolder: `media/${nextId}`,
        namingPattern: manifest.defaultNamingPattern || '{userId}_{category}.geojson',
        uploadPolicy: 'owner_within_team',
        allowedCategories: manifest.categories,
      },
    ]);
  };

  const handleRemoveTeam = (idx: number) => {
    if (teams.length <= 1) return;
    setTeams((prev) => prev.filter((_, i) => i !== idx));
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
      setCategoriesText(normalized.categories.join(', '));
      setTeams(normalized.teams);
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCategories = categoriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const normalized = normalizeOperationManifest(
      {
        version: '1.0.0',
        operationId: slugifyIdentityToken(operationId, manifest.operationId),
        name: operationName.trim() || manifest.name,
        baselineImmutable: true,
        defaultNamingPattern: manifest.defaultNamingPattern,
        categories:
          parsedCategories.length > 0 ? parsedCategories : manifest.categories,
        teams,
        roster: manifest.roster,
      },
      manifest.operationId,
      manifest.name
    );

    onSaveManifest(normalized);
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
              <h2 className="font-[family-name:var(--font-display)] text-sm font-medium text-[var(--text-primary)] truncate">
                {t('workspace.hqModalTitle')}
              </h2>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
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
            {/* Import bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
              <p className="text-[11px] font-mono text-[var(--text-muted)]">
                {t('workspace.hqNamingPatternHint')}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] md:min-h-0 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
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
                className={`text-[11px] font-mono ${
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
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {t('workspace.hqOperationIdLabel')}
                </span>
                <input
                  type="text"
                  value={operationId}
                  onChange={(e) => setOperationId(e.target.value)}
                  className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-mono text-[var(--text-muted)]">
                  {t('workspace.hqOperationNameLabel')}
                </span>
                <input
                  type="text"
                  value={operationName}
                  onChange={(e) => setOperationName(e.target.value)}
                  className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-[11px] font-mono text-[var(--text-muted)]">
                {t('workspace.hqCategoriesLabel')}
              </span>
              <input
                type="text"
                value={categoriesText}
                onChange={(e) => setCategoriesText(e.target.value)}
                className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
              />
            </label>

            {/* Teams */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
                  {t('workspace.hqTeamsTitle')} ({teams.length})
                </span>
                <button
                  type="button"
                  onClick={handleAddTeam}
                  className="min-h-[38px] md:min-h-0 px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('workspace.hqAddTeamBtn')}</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {teams.map((team, idx) => (
                  <div
                    key={`${team.id}-${idx}`}
                    className="p-3 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t('workspace.hqTeamId')}
                        </span>
                        <input
                          type="text"
                          value={team.id}
                          onChange={(e) =>
                            handleTeamChange(idx, { id: e.target.value })
                          }
                          className="w-full min-h-[38px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t('workspace.hqTeamName')}
                        </span>
                        <input
                          type="text"
                          value={team.name}
                          onChange={(e) =>
                            handleTeamChange(idx, { name: e.target.value })
                          }
                          className="w-full min-h-[38px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t('workspace.hqParentTeam')}
                        </span>
                        <select
                          value={team.parentTeamId ?? ''}
                          onChange={(e) =>
                            handleTeamChange(idx, {
                              parentTeamId: e.target.value || null,
                            })
                          }
                          className="w-full min-h-[38px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        >
                          <option value="">{t('workspace.hqNoParent')}</option>
                          {teams
                            .filter((other) => other.id !== team.id)
                            .map((other) => (
                              <option key={other.id} value={other.id}>
                                {other.name} ({other.id})
                              </option>
                            ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t('workspace.hqTeamFolder')}
                        </span>
                        <input
                          type="text"
                          value={team.folder}
                          onChange={(e) =>
                            handleTeamChange(idx, { folder: e.target.value })
                          }
                          className="w-full min-h-[38px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t('workspace.hqMediaFolder')}
                        </span>
                        <input
                          type="text"
                          value={team.mediaFolder}
                          onChange={(e) =>
                            handleTeamChange(idx, { mediaFolder: e.target.value })
                          }
                          className="w-full min-h-[38px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-2 items-end">
                      <label className="space-y-1">
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t('workspace.hqNamingPattern')}
                        </span>
                        <input
                          type="text"
                          value={team.namingPattern}
                          onChange={(e) =>
                            handleTeamChange(idx, { namingPattern: e.target.value })
                          }
                          className="w-full min-h-[38px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-mono text-[var(--text-muted)]">
                          {t('workspace.hqPolicyLabel')}
                        </span>
                        <select
                          value={team.uploadPolicy}
                          onChange={(e) =>
                            handleTeamChange(idx, {
                              uploadPolicy: e.target
                                .value as OperationTeamUploadPolicy,
                            })
                          }
                          className="w-full min-h-[38px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                        >
                          <option value="owner_within_team">
                            {t('workspace.hqPolicyOwnerTeam')}
                          </option>
                          <option value="immutable">
                            {t('workspace.hqPolicyImmutable')}
                          </option>
                        </select>
                      </label>

                      <button
                        type="button"
                        disabled={teams.length <= 1}
                        onClick={() => handleRemoveTeam(idx)}
                        title={t('workspace.hqRemoveTeam')}
                        aria-label={t('workspace.hqRemoveTeam')}
                        className="min-w-[38px] min-h-[38px] md:min-w-0 md:min-h-0 md:h-[30px] px-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-[var(--text-muted)] hover:text-[var(--status-blocked)] hover:border-[var(--status-blocked)]/50 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <footer className="shrink-0 px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] md:min-h-0 px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t('app.closeLabel')}
            </button>
            <button
              type="submit"
              className="min-h-[40px] md:min-h-0 px-3.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-normal flex items-center gap-1.5 cursor-pointer"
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
