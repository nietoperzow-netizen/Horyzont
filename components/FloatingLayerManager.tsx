'use client';

import React, { useRef, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { MapObject, VectorLayer } from '@/lib/types/domain';

interface FloatingLayerManagerProps {
  layers: VectorLayer[];
  activeLayerId: string;
  editingLayerId: string | null;
  objects: MapObject[];
  onClose: () => void;
  onSelectActiveLayer: (layerId: string) => void;
  onToggleVisibility: (layerId: string) => void;
  onStartEditLayer: (layerId: string) => void;
  onCommitEditLayer: () => void;
  onDiscardEditLayer: () => void;
  onCreateLayer: (name: string) => void;
  onImportGeoJson: (raw: string, fileName: string) => { ok: boolean };
  onExportLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => { ok: boolean };
}

export function FloatingLayerManager({
  layers,
  activeLayerId,
  editingLayerId,
  objects,
  onClose,
  onSelectActiveLayer,
  onToggleVisibility,
  onStartEditLayer,
  onCommitEditLayer,
  onDiscardEditLayer,
  onCreateLayer,
  onImportGeoJson,
  onExportLayer,
  onDeleteLayer,
}: FloatingLayerManagerProps) {
  const { t } = useI18n();
  const [newLayerName, setNewLayerName] = useState('');
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLayerName.trim();
    if (!trimmed) return;
    onCreateLayer(trimmed);
    setNewLayerName('');
    setFeedback(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const res = onImportGeoJson(raw, file.name);
      setFeedback({
        kind: res.ok ? 'success' : 'error',
        text: res.ok ? t('layers.importSuccess') : t('layers.importError'),
      });
    } catch {
      setFeedback({ kind: 'error', text: t('layers.importError') });
    } finally {
      e.target.value = '';
    }
  };

  const actionBtnClass =
    'min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer shrink-0';

  return (
    <aside
      aria-label={t('layers.title')}
      data-panel-id="floating_layer_manager"
      className="absolute top-3 left-3 z-20 w-[355px] max-w-[calc(100%-24px)] max-h-[calc(100%-24px)] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <header className="shrink-0 px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-[family-name:var(--font-display)] text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] truncate">
            {t('layers.title')}
          </div>
          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
            {t('layers.subtitle')} · {layers.length}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          title={t('app.closeLabel')}
          aria-label={t('app.closeLabel')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* Create & Import Controls */}
      <div className="shrink-0 p-3 border-b border-[var(--border-subtle)] space-y-2 bg-[var(--surface-primary)]">
        <form onSubmit={handleCreate} className="flex items-center gap-1.5">
          <input
            type="text"
            value={newLayerName}
            onChange={(e) => setNewLayerName(e.target.value)}
            placeholder={t('layers.newLayerPlaceholder')}
            className="flex-1 min-w-0 min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          <button
            type="submit"
            disabled={!newLayerName.trim()}
            className="min-h-[40px] md:min-h-0 flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-[var(--accent-primary-fg)] text-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('layers.createBtn')}</span>
          </button>
        </form>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[40px] md:min-h-0 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('layers.importBtn')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".geojson,.json,application/geo+json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {feedback && (
          <div
            className={`text-[11px] font-mono ${
              feedback.kind === 'error'
                ? 'text-[var(--status-blocked)]'
                : 'text-[var(--status-clear)]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Layer List */}
      <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-[var(--border-subtle)] bg-[var(--surface-primary)]">
        {layers.map((layer) => {
          const isActive = layer.id === activeLayerId;
          const isEditingThis = layer.id === editingLayerId;
          const anotherEditing = editingLayerId !== null && !isEditingThis;
          const count = objects.filter((o) => o.layerId === layer.id).length;

          return (
            <div
              key={layer.id}
              className={`p-3 space-y-2 transition-colors ${
                isEditingThis
                  ? 'bg-[var(--canvas-bg)] border-l-2 border-l-[var(--status-clear)]'
                  : isActive
                    ? 'bg-[var(--canvas-bg)]'
                    : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectActiveLayer(layer.id)}
                  title={isActive ? t('layers.activeTag') : t('layers.setActiveBtn')}
                  className="min-w-0 flex-1 text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    {!isEditingThis && layer.locked && (
                      <Lock className="w-3 h-3 text-[var(--text-subtle)] shrink-0" />
                    )}
                    <span
                      className={`text-[13px] truncate ${
                        isActive || isEditingThis
                          ? 'font-medium text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {layer.name}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className="tabular-nums">
                      {count} {t('layers.objectsCount')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[140px]">{layer.fileName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[130px] text-[var(--text-secondary)]">
                      {layer.author.displayName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {t('layers.revisionPrefix')}
                      {layer.revision}
                    </span>
                    {isEditingThis ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--status-clear)] font-medium">
                          {t('layers.draftShort')}
                        </span>
                      </>
                    ) : (
                      isActive && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[var(--text-primary)] font-medium">
                            {t('layers.activeTag')}
                          </span>
                        </>
                      )
                    )}
                    {!layer.visible && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t('layers.hiddenShort')}</span>
                      </>
                    )}
                  </div>
                </button>
              </div>

              {/* Layer Action Row */}
              {isEditingThis ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onCommitEditLayer}
                    className="flex-1 min-h-[40px] md:min-h-0 px-2.5 py-1.5 rounded-[6px] bg-[var(--status-clear)] text-[var(--accent-primary-fg)] text-[11px] font-mono font-medium flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('layers.commitEditBtn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDiscardEditLayer}
                    className="min-h-[40px] md:min-h-0 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('layers.discardEditBtn')}</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectActiveLayer(layer.id)}
                      className={`min-h-[40px] md:min-h-0 px-2.5 py-1 rounded-[6px] border text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                          : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                      }`}
                    >
                      <Check className="w-3 h-3" />
                      <span>
                        {isActive ? t('layers.activeTag') : t('layers.setActiveBtn')}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={anotherEditing}
                      onClick={() => onStartEditLayer(layer.id)}
                      title={
                        anotherEditing
                          ? t('layers.otherLayerEditingNotice')
                          : t('layers.editLayerBtn')
                      }
                      className="min-h-[40px] md:min-h-0 px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>{t('layers.editLayerBtn')}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onToggleVisibility(layer.id)}
                      title={
                        layer.visible ? t('layers.hideLayer') : t('layers.showLayer')
                      }
                      aria-label={
                        layer.visible ? t('layers.hideLayer') : t('layers.showLayer')
                      }
                      aria-pressed={layer.visible}
                      className={`${actionBtnClass} ${
                        layer.visible
                          ? 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                          : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-subtle)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {layer.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => onExportLayer(layer.id)}
                      title={t('layers.exportLayer')}
                      aria-label={t('layers.exportLayer')}
                      className={`${actionBtnClass} bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]`}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      disabled={anotherEditing}
                      onClick={() => {
                        const res = onDeleteLayer(layer.id);
                        if (!res.ok) {
                          setFeedback({
                            kind: 'error',
                            text: t('layers.cannotDeleteLast'),
                          });
                        } else {
                          setFeedback(null);
                        }
                      }}
                      title={t('layers.deleteLayer')}
                      aria-label={t('layers.deleteLayer')}
                      className={`${actionBtnClass} bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--status-blocked)] hover:border-[var(--status-blocked)]/50 disabled:opacity-40`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
