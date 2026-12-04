'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, RotateCcw, SlidersHorizontal, Wind, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { DEFAULT_WIND_RENDER_OPTIONS } from '@/lib/overlays/overlayRegistry';
import type { WindDensityMode, WindRenderOptions } from '@/lib/overlays/types';

interface WindOptionsModalProps {
  open: boolean;
  windOptions: WindRenderOptions;
  onClose: () => void;
  onSave: (next: WindRenderOptions) => void;
}

export function WindOptionsModal({
  open,
  windOptions,
  onClose,
  onSave,
}: WindOptionsModalProps) {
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
    <WindOptionsModalContent
      windOptions={windOptions}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function WindOptionsModalContent({
  windOptions,
  onClose,
  onSave,
}: Omit<WindOptionsModalProps, 'open'>) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<WindRenderOptions>(() => ({ ...windOptions }));

  const updateField = <K extends keyof WindRenderOptions>(
    key: K,
    value: WindRenderOptions[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetDefaults = () => {
    setDraft({ ...DEFAULT_WIND_RENDER_OPTIONS });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      minParticles: Math.min(draft.minParticles, draft.maxParticles),
      maxParticles: Math.max(draft.minParticles, draft.maxParticles),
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
        aria-label={t('overlays.windOptionsTitle')}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[540px] max-h-[90vh] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden"
      >
        <header className="shrink-0 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2">
              <Wind className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
              <h2 className="font-[family-name:var(--font-display)] text-[15px] font-medium text-[var(--text-primary)] truncate">
                {t('overlays.windOptionsTitle')}
              </h2>
            </div>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug">
              {t('overlays.windOptionsSubtitle')}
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
            {/* Density Mode Radio Cards */}
            <div className="space-y-2">
              <div className="text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
                {t('overlays.windDensityModeLabel')}
              </div>

              {(
                [
                  {
                    id: 'screen_auto' as WindDensityMode,
                    titleKey: 'overlays.windDensityAutoTitle',
                    descKey: 'overlays.windDensityAutoDesc',
                  },
                  {
                    id: 'fixed' as WindDensityMode,
                    titleKey: 'overlays.windDensityFixedTitle',
                    descKey: 'overlays.windDensityFixedDesc',
                  },
                ] as const
              ).map((mode) => {
                const selected = draft.densityMode === mode.id;
                return (
                  <label
                    key={mode.id}
                    className={`flex items-start gap-3 p-3 rounded-[6px] border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[var(--surface-primary)] border-[var(--border-strong)]'
                        : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="windDensityMode"
                      value={mode.id}
                      checked={selected}
                      onChange={() => updateField('densityMode', mode.id)}
                      className="mt-1 accent-[var(--accent-primary)] cursor-pointer"
                    />
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <span className="text-sm font-medium text-[var(--text-primary)] block">
                        {t(mode.titleKey)}
                      </span>
                      <p className="text-xs text-[var(--text-muted)] leading-snug">
                        {t(mode.descKey)}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Density Controls */}
            <div className="p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-3">
              {draft.densityMode === 'screen_auto' ? (
                <>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-[var(--text-secondary)]">
                        {t('overlays.windDensityPer100PxLabel')}
                      </span>
                      <span className="text-[var(--text-primary)] font-medium tabular-nums">
                        {draft.particlesPer100PxSq}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={45}
                      step={1}
                      value={draft.particlesPer100PxSq}
                      onChange={(e) =>
                        updateField('particlesPer100PxSq', Number(e.target.value))
                      }
                      className="w-full h-2 accent-[var(--accent-primary)] cursor-pointer"
                    />
                    <div className="grid grid-cols-4 gap-1.5">
                      {[8, 14, 18, 28].map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => updateField('particlesPer100PxSq', val)}
                          className={`min-h-[36px] md:min-h-[30px] rounded-[6px] border text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                            draft.particlesPer100PxSq === val
                              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                              : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                          }`}
                        >
                          {val}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1 border-t border-[var(--border-subtle)]">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[var(--text-muted)]">
                          {t('overlays.windMinParticlesLabel')}
                        </span>
                        <span className="text-[var(--text-primary)] tabular-nums">
                          {draft.minParticles}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={200}
                        step={5}
                        value={draft.minParticles}
                        onChange={(e) => updateField('minParticles', Number(e.target.value))}
                        className="w-full h-2 accent-[var(--accent-primary)] cursor-pointer"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono">
                        <span className="text-[var(--text-muted)]">
                          {t('overlays.windMaxParticlesLabel')}
                        </span>
                        <span className="text-[var(--text-primary)] tabular-nums">
                          {draft.maxParticles}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={100}
                        max={800}
                        step={25}
                        value={draft.maxParticles}
                        onChange={(e) => updateField('maxParticles', Number(e.target.value))}
                        className="w-full h-2 accent-[var(--accent-primary)] cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[var(--text-secondary)]">
                      {t('overlays.windFixedCountLabel')}
                    </span>
                    <span className="text-[var(--text-primary)] font-medium tabular-nums">
                      {draft.fixedParticleCount}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={30}
                    max={600}
                    step={10}
                    value={draft.fixedParticleCount}
                    onChange={(e) =>
                      updateField('fixedParticleCount', Number(e.target.value))
                    }
                    className="w-full h-2 accent-[var(--accent-primary)] cursor-pointer"
                  />
                  <div className="grid grid-cols-4 gap-1.5">
                    {[60, 150, 300, 450].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateField('fixedParticleCount', val)}
                        className={`min-h-[36px] md:min-h-[30px] rounded-[6px] border text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                          draft.fixedParticleCount === val
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                            : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Motion & Stroke Parameters */}
            <div className="p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-3">
              <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{t('overlays.windVisualSectionTitle')}</span>
              </div>

              {/* Speed Multiplier */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--text-secondary)]">
                    {t('overlays.windSpeedScaleLabel')}
                  </span>
                  <span className="text-[var(--text-primary)] font-medium tabular-nums">
                    {draft.speedMultiplier.toFixed(1)}×
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0.6, 1.0, 1.4, 2.0].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateField('speedMultiplier', val)}
                      className={`min-h-[36px] md:min-h-[30px] rounded-[6px] border text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                        Math.abs(draft.speedMultiplier - val) < 0.05
                          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                          : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                      }`}
                    >
                      {val.toFixed(1)}×
                    </button>
                  ))}
                </div>
              </div>

              {/* Trail Length */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--text-secondary)]">
                    {t('overlays.windTrailLengthLabel')}
                  </span>
                  <span className="text-[var(--text-primary)] font-medium tabular-nums">
                    {draft.trailLength}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[6, 12, 18, 24].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => updateField('trailLength', val)}
                      className={`min-h-[36px] md:min-h-[30px] rounded-[6px] border text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                        draft.trailLength === val
                          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                          : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                      }`}
                    >
                      {val}
                    </button>
                  ))}
                </div>
              </div>

              {/* Line Width & Min Alpha */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[var(--border-subtle)]">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[var(--text-secondary)]">
                      {t('overlays.windLineWidthLabel')}
                    </span>
                    <span className="text-[var(--text-primary)] tabular-nums">
                      {draft.lineWidthPx.toFixed(2)} px
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[1.25, 1.75, 2.25, 3.0].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateField('lineWidthPx', val)}
                        className={`min-h-[34px] md:min-h-[28px] rounded-[6px] border text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                          Math.abs(draft.lineWidthPx - val) < 0.05
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                            : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                        }`}
                      >
                        {val}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-[var(--text-secondary)]">
                      {t('overlays.windMinAlphaLabel')}
                    </span>
                    <span className="text-[var(--text-primary)] tabular-nums">
                      {Math.round(draft.minAlpha * 100)}%
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[0.15, 0.24, 0.4, 0.55].map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => updateField('minAlpha', val)}
                        className={`min-h-[34px] md:min-h-[28px] rounded-[6px] border text-[11px] font-mono tabular-nums cursor-pointer transition-colors ${
                          Math.abs(draft.minAlpha - val) < 0.03
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                            : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-hover)]'
                        }`}
                      >
                        {Math.round(val * 100)}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <footer className="shrink-0 px-4 py-3 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleResetDefaults}
              className="min-h-[40px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('overlays.windResetDefaultsBtn')}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t('objects.cancel')}
              </button>
              <button
                type="submit"
                className="min-h-[40px] md:min-h-[34px] px-4 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{t('overlays.windApplyOptionsBtn')}</span>
              </button>
            </div>
          </footer>
        </form>
      </div>
    </div>,
    document.body
  );
}
