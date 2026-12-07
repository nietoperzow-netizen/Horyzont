'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Maximize2, Minimize2, Sparkles, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { DRAWING_COLOR_SWATCHES } from '@/lib/drawing/drawingTypes';
import { useAppStore } from '@/lib/store/appStore';
import type { HorizonScaleMode, TextSizePreset } from '@/lib/types/domain';
import { useDrawingStore, type TextAnchorTarget } from './useDrawingStore';

interface TextAnnotationPayload {
  text: string;
  textSize: TextSizePreset;
  color: string;
  textHalo: boolean;
  scaleMode: HorizonScaleMode;
}

function FloatingTextToolbarInner({
  anchor,
  initialColor,
  initialSize,
  initialHalo,
  initialScaleMode,
  onConfirm,
  onCancel,
}: {
  anchor: TextAnchorTarget;
  initialColor: string;
  initialSize: TextSizePreset;
  initialHalo: boolean;
  initialScaleMode: HorizonScaleMode;
  onConfirm: (anchor: TextAnchorTarget, payload: TextAnnotationPayload) => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState('');
  const [textSize, setTextSize] = useState<TextSizePreset>(initialSize);
  const [color, setColor] = useState(initialColor);
  const [textHalo, setTextHalo] = useState(initialHalo);
  const [scaleMode, setScaleMode] = useState<HorizonScaleMode>(initialScaleMode);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const barWidth = Math.min(440, Math.max(280, anchor.containerWidth - 24));
  const estimatedHeight = 108;
  const isNarrow = anchor.containerWidth < 640;

  const clampedLeft = Math.max(
    12,
    Math.min(anchor.containerWidth - barWidth - 12, anchor.screenX - barWidth / 2)
  );
  const clampedTop = Math.max(
    12,
    Math.min(anchor.containerHeight - estimatedHeight - 12, anchor.screenY + 18)
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onConfirm(anchor, {
      text: trimmed,
      textSize,
      color,
      textHalo,
      scaleMode,
    });
  };

  return (
    <>
      {/* Live anchor reticle at cursor point */}
      <div
        style={{ left: `${anchor.screenX}px`, top: `${anchor.screenY}px` }}
        className="absolute -translate-x-1/2 -translate-y-1/2 z-40 pointer-events-none"
      >
        <span className="block w-3 h-3 rounded-full border-2 border-[var(--accent-cyan)] bg-[var(--surface-elevated)] shadow-sm" />
      </div>

      <form
        onSubmit={handleSubmit}
        style={
          isNarrow
            ? { left: '12px', right: '12px', bottom: '16px' }
            : { left: `${clampedLeft}px`, top: `${clampedTop}px`, width: `${barWidth}px` }
        }
        className="absolute z-40 bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] p-2 space-y-2 pointer-events-auto"
      >
        {/* Row 1: Text Input + Confirm / Cancel */}
        <div className="flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={t('drawing.textInputPlaceholder')}
            aria-label={t('drawing.textInputPlaceholder')}
            className="flex-1 min-w-0 min-h-[44px] md:min-h-[34px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            title={t('drawing.confirmBtn')}
            aria-label={t('drawing.confirmBtn')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[34px] px-2.5 rounded-[6px] bg-[var(--status-clear)] disabled:opacity-40 text-[var(--accent-primary-fg)] text-xs font-mono flex items-center justify-center gap-1 shrink-0 cursor-pointer"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{t('drawing.confirmBtn')}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            title={t('drawing.cancelBtn')}
            aria-label={t('drawing.cancelBtn')}
            className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Row 2: Compact Horizontal Formatting Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 border-t border-[var(--border-subtle)]">
          {/* Size S / M / L */}
          <div className="flex items-center gap-0.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] p-0.5">
            {(['sm', 'md', 'lg'] as TextSizePreset[]).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setTextSize(sz)}
                className={`min-w-[36px] min-h-[36px] md:min-w-[26px] md:min-h-[26px] rounded-[4px] text-[10px] font-mono uppercase transition-colors cursor-pointer ${
                  textSize === sz
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sz === 'sm' ? 'S' : sz === 'md' ? 'M' : 'L'}
              </button>
            ))}
          </div>

          {/* Color Swatches */}
          <div className="flex items-center gap-1">
            {DRAWING_COLOR_SWATCHES.map((swatch) => (
              <button
                key={swatch.id}
                type="button"
                onClick={() => setColor(swatch.hex)}
                aria-label={swatch.id}
                className={`w-7 h-7 md:w-5 md:h-5 rounded-[4px] border flex items-center justify-center cursor-pointer transition-transform ${
                  color.toLowerCase() === swatch.hex.toLowerCase()
                    ? 'border-[var(--border-strong)] scale-110'
                    : 'border-[var(--border-subtle)]'
                }`}
                style={{ backgroundColor: swatch.hex }}
              />
            ))}
          </div>

          {/* Halo + Scale Mode */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTextHalo((prev) => !prev)}
              aria-pressed={textHalo}
              title={t('drawing.textHaloLabel')}
              className={`min-h-[36px] md:min-h-[26px] px-2 rounded-[4px] border text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                textHalo
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{t('drawing.textHaloShort')}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setScaleMode((prev) =>
                  prev === 'fixed_screen' ? 'map_scaled' : 'fixed_screen'
                )
              }
              title={
                scaleMode === 'fixed_screen'
                  ? t('drawing.scaleFixedScreen')
                  : t('drawing.scaleMapZoom')
              }
              className="min-h-[36px] md:min-h-[26px] px-2 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-[10px] font-mono text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
            >
              {scaleMode === 'fixed_screen' ? (
                <Minimize2 className="w-3 h-3" />
              ) : (
                <Maximize2 className="w-3 h-3" />
              )}
              <span>
                {scaleMode === 'fixed_screen'
                  ? t('drawing.scaleScreenShort')
                  : t('drawing.scaleMapShort')}
              </span>
            </button>
          </div>
        </div>
      </form>
    </>
  );
}

export function FloatingTextToolbar() {
  const anchor = useDrawingStore((s) => s.textAnchorTarget);
  const draftStyle = useDrawingStore((s) => s.draftStyle);
  const resetTransientSession = useDrawingStore((s) => s.resetTransientSession);

  if (!anchor) return null;

  const key = `${anchor.lat}_${anchor.lon}_${anchor.screenX}_${anchor.screenY}`;
  return (
    <FloatingTextToolbarInner
      key={key}
      anchor={anchor}
      initialColor={draftStyle.color}
      initialSize={draftStyle.textSize}
      initialHalo={draftStyle.textHalo}
      initialScaleMode={draftStyle.textScaleMode}
      onConfirm={(targetAnchor, payload) => {
        useAppStore.getState().workspaceCommands.createDrawingFeature({
          name: payload.text,
          kind: 'landmark',
          lat: targetAnchor.lat,
          lon: targetAnchor.lon,
          groundElevationM: targetAnchor.elevM,
          horizonFeatureType: 'text_annotation',
          geometryType: 'Point',
          horizonStyle: {
            textContent: payload.text,
            textSize: payload.textSize,
            textHalo: payload.textHalo,
            color: payload.color,
            scaleMode: payload.scaleMode,
          },
        });
        resetTransientSession();
      }}
      onCancel={resetTransientSession}
    />
  );
}
