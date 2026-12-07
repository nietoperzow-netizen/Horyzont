'use client';

import React, { useEffect, useMemo } from 'react';
import { Layers, Lock, Plus, Unlock, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { getLayerEditPermission } from '@/lib/operation/operationManifest';
import { useAppStore } from '@/lib/store/appStore';
import {
  useLayersStore,
  type TargetLayerPendingAction,
} from './useLayersStore';

export function TargetLayerPickerModal() {
  const { t } = useI18n();
  const pendingUnlockAction = useLayersStore((s) => s.pendingUnlockAction);
  const setPendingUnlockAction = useLayersStore((s) => s.setPendingUnlockAction);
  const clearPendingUnlockAction = useLayersStore(
    (s) => s.clearPendingUnlockAction
  );

  const layers = useAppStore((s) => s.layers);
  const objects = useAppStore((s) => s.objects);
  const operatorIdentity = useAppStore((s) => s.operatorIdentity);
  const workspaceMode = useAppStore((s) => s.workspaceMode);
  const workspaceCommands = useAppStore((s) => s.workspaceCommands);

  useEffect(() => {
    const handleOpenPicker = (ev: Event) => {
      const detail = (ev as CustomEvent<TargetLayerPendingAction>).detail;
      if (detail) {
        setPendingUnlockAction(detail);
      }
    };
    window.addEventListener('horizon:open-target-layer-picker', handleOpenPicker);
    return () =>
      window.removeEventListener(
        'horizon:open-target-layer-picker',
        handleOpenPicker
      );
  }, [setPendingUnlockAction]);

  const editableLayers = useMemo(() => {
    return layers
      .filter(
        (l) =>
          getLayerEditPermission(l, operatorIdentity.uid, workspaceMode).editable
      )
      .map((layer) => ({
        layer,
        objectCount: objects.filter((o) => o.layerId === layer.id).length,
      }));
  }, [layers, objects, operatorIdentity.uid, workspaceMode]);

  if (!pendingUnlockAction) return null;

  const mode =
    pendingUnlockAction.type === 'drop_symbol' ? 'drop_symbol' : 'activate_tool';

  const handleSelectLayer = (layerId: string) => {
    const pending = pendingUnlockAction;
    const ok = workspaceCommands.startEditLayer(layerId);
    clearPendingUnlockAction();
    if (ok && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('horizon:target-layer-unlocked', {
          detail: { layerId, pending },
        })
      );
    }
  };

  const handleCreateOwnLayer = () => {
    const pending = pendingUnlockAction;
    const newId = workspaceCommands.quickCreateOwnLayer();
    clearPendingUnlockAction();
    if (newId && typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('horizon:target-layer-unlocked', {
          detail: { layerId: newId, pending },
        })
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('symbols.targetLayerTitle')}
      className="fixed inset-0 z-[75] flex items-center justify-center p-3 bg-black/45 backdrop-blur-[1px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) {
          clearPendingUnlockAction();
        }
      }}
    >
      <div className="w-full max-w-[380px] max-h-[80vh] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-3 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-4 h-4 text-[var(--status-warning)] shrink-0" />
            <span className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
              {t('symbols.targetLayerTitle')}
            </span>
          </div>
          <button
            type="button"
            onClick={clearPendingUnlockAction}
            aria-label={t('app.closeLabel')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-3 space-y-3 overflow-y-auto">
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {mode === 'drop_symbol'
              ? t('symbols.unlockPromptDrop')
              : t('symbols.unlockPromptDraw')}
          </p>

          {editableLayers.length > 0 ? (
            <div className="space-y-1.5">
              {editableLayers.map(({ layer, objectCount }) => (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => handleSelectLayer(layer.id)}
                  className="w-full min-h-[48px] px-3 py-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                        {layer.name}
                      </div>
                      <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] truncate">
                        {layer.fileName} · {objectCount}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--status-clear)] flex items-center gap-1 shrink-0">
                    <Unlock className="w-3 h-3" />
                    <span>{t('symbols.unlockAndUseBtn')}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-xs text-[var(--text-muted)]">
              {t('symbols.noEditableLayersHint')}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-3 py-2.5 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCreateOwnLayer}
            className="min-h-[44px] md:min-h-[32px] px-3 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t('layers.createOwnLayerBtn')}</span>
          </button>

          <button
            type="button"
            onClick={clearPendingUnlockAction}
            className="min-h-[44px] md:min-h-[32px] px-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {t('drawing.cancelBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
