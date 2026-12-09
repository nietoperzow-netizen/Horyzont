'use client';

import React, { useState } from 'react';
import { Check, RotateCcw, SlidersHorizontal, Wind } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { DEFAULT_WIND_RENDER_OPTIONS } from '@/lib/overlays/overlayRegistry';
import type { WindDensityMode, WindRenderOptions } from '@/lib/overlays/types';
import { ModalDialog } from '@/ui/ModalDialog';
import { SegmentedControl } from '@/ui/SegmentedControl';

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
  if (!open) return null;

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

  const speedPreset =
    [0.6, 1.0, 1.4, 2.0].find((v) => Math.abs(draft.speedMultiplier - v) < 0.05) ??
    null;
  const lineWidthPreset =
    [1.25, 1.75, 2.25, 3.0].find((v) => Math.abs(draft.lineWidthPx - v) < 0.05) ??
    null;
  const minAlphaPreset =
    [0.15, 0.24, 0.4, 0.55].find((v) => Math.abs(draft.minAlpha - v) < 0.03) ??
    null;

  return (
    <ModalDialog
      open={true}
      onClose={onClose}
      maxWidthClass="max-w-[540px]"
      icon={<Wind className="w-4 h-4" />}
      title={t('overlays.windOptionsTitle')}
      subtitle={t('overlays.windOptionsSubtitle')}
      closeLabel={t('app.closeLabel')}
      bodyClassName="flex-1 min-h-0 overflow-y-auto p-4 space-y-4"
      footer={
        <>
          <button
            type="button"
            onClick={handleResetDefaults}
            className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('overlays.windResetDefaultsBtn')}</span>
          </button>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] md:min-h-[34px] px-3 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-xs font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {t('app.closeLabel')}
            </button>
            <button
              type="submit"
              form="wind-options-form"
              className="min-h-[44px] md:min-h-[34px] px-4 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t('overlays.windApplyOptionsBtn')}</span>
            </button>
          </div>
        </>
      }
    >
      <form id="wind-options-form" onSubmit={handleSubmit} className="space-y-4">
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
                <SegmentedControl
                  fullWidth
                  size="sm"
                  ariaLabel={t('overlays.windDensityPer100PxLabel')}
                  value={String(draft.particlesPer100PxSq)}
                  onChange={(val) => updateField('particlesPer100PxSq', Number(val))}
                  options={[8, 14, 18, 28].map((val) => ({
                    value: String(val),
                    label: <span className="font-mono tabular-nums">{val}</span>,
                  }))}
                />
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
              <SegmentedControl
                fullWidth
                size="sm"
                ariaLabel={t('overlays.windFixedCountLabel')}
                value={String(draft.fixedParticleCount)}
                onChange={(val) => updateField('fixedParticleCount', Number(val))}
                options={[60, 150, 300, 450].map((val) => ({
                  value: String(val),
                  label: <span className="font-mono tabular-nums">{val}</span>,
                }))}
              />
            </div>
          )}
        </div>

        <div className="p-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] space-y-3">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--text-muted)] uppercase tracking-wider">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{t('overlays.windVisualSectionTitle')}</span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[var(--text-secondary)]">
                {t('overlays.windSpeedScaleLabel')}
              </span>
              <span className="text-[var(--text-primary)] font-medium tabular-nums">
                {draft.speedMultiplier.toFixed(1)}×
              </span>
            </div>
            <SegmentedControl
              fullWidth
              size="sm"
              ariaLabel={t('overlays.windSpeedScaleLabel')}
              value={speedPreset ? String(speedPreset) : ''}
              onChange={(val) => updateField('speedMultiplier', Number(val))}
              options={[0.6, 1.0, 1.4, 2.0].map((val) => ({
                value: String(val),
                label: (
                  <span className="font-mono tabular-nums">{val.toFixed(1)}×</span>
                ),
              }))}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-[var(--text-secondary)]">
                {t('overlays.windTrailLengthLabel')}
              </span>
              <span className="text-[var(--text-primary)] font-medium tabular-nums">
                {draft.trailLength}
              </span>
            </div>
            <SegmentedControl
              fullWidth
              size="sm"
              ariaLabel={t('overlays.windTrailLengthLabel')}
              value={String(draft.trailLength)}
              onChange={(val) => updateField('trailLength', Number(val))}
              options={[6, 12, 18, 24].map((val) => ({
                value: String(val),
                label: <span className="font-mono tabular-nums">{val}</span>,
              }))}
            />
          </div>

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
              <SegmentedControl
                fullWidth
                size="sm"
                ariaLabel={t('overlays.windLineWidthLabel')}
                value={lineWidthPreset ? String(lineWidthPreset) : ''}
                onChange={(val) => updateField('lineWidthPx', Number(val))}
                options={[1.25, 1.75, 2.25, 3.0].map((val) => ({
                  value: String(val),
                  label: <span className="font-mono tabular-nums">{val}</span>,
                }))}
              />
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
              <SegmentedControl
                fullWidth
                size="sm"
                ariaLabel={t('overlays.windMinAlphaLabel')}
                value={minAlphaPreset ? String(minAlphaPreset) : ''}
                onChange={(val) => updateField('minAlpha', Number(val))}
                options={[0.15, 0.24, 0.4, 0.55].map((val) => ({
                  value: String(val),
                  label: (
                    <span className="font-mono tabular-nums">
                      {Math.round(val * 100)}%
                    </span>
                  ),
                }))}
              />
            </div>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
