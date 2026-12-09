'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { MAP_INTERACTION_RULES, useEscapeAction } from '@/lib/map/mapInteractions';
import { useAppStore } from '@/lib/store/appStore';
import type { HorizonScaleMode, TextSizePreset } from '@/lib/types/domain';
import { ColorSwatchPicker } from '@/ui/ColorSwatchPicker';
import { IconCloseButton } from '@/ui/IconCloseButton';
import { ScaleModeToggle } from '@/ui/ScaleModeToggle';
import { SegmentedControl } from '@/ui/SegmentedControl';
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

  useEscapeAction(
    'floating-text-toolbar',
    true,
    MAP_INTERACTION_RULES.escapePriority.drawingPopoverOrDraft,
    onCancel,
    { allowInInput: true }
  );

  const barWidth = Math.min(460, Math.max(280, anchor.containerWidth - 24));
  const estimatedHeight = 112;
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
          <IconCloseButton
            onClick={onCancel}
            label={t('drawing.cancelBtn')}
            size="md"
          />
        </div>

        {/* Row 2: Compact Horizontal Formatting Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
          <SegmentedControl<TextSizePreset>
            value={textSize}
            onChange={setTextSize}
            size="sm"
            options={[
              { value: 'sm', label: 'S' },
              { value: 'md', label: 'M' },
              { value: 'lg', label: 'L' },
            ]}
          />

          <ColorSwatchPicker
            value={color}
            onChange={setColor}
            ariaLabel={t('drawing.colorLabel')}
            size="sm"
          />

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTextHalo((prev) => !prev)}
              aria-pressed={textHalo}
              title={t('drawing.textHaloLabel')}
              className={`min-h-[44px] md:min-h-[28px] px-2 rounded-[6px] border text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                textHalo
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                  : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>{t('drawing.textHaloShort')}</span>
            </button>

            <ScaleModeToggle
              value={scaleMode}
              onChange={setScaleMode}
              compactLabels
              size="sm"
            />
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
