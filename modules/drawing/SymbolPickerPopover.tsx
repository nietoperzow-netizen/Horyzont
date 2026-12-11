'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { MAP_INTERACTION_RULES, useEscapeAction } from '@/lib/map/mapInteractions';
import { useAppStore } from '@/lib/store/appStore';
import {
  findSymbolById,
  getAllSymbolPacks,
  getSymbolLabel,
  type SymbolPack,
} from '@/lib/symbols/symbolRegistry';
import type { HorizonScaleMode } from '@/lib/types/domain';
import { ColorSwatchPicker } from '@/ui/ColorSwatchPicker';
import { IconCloseButton } from '@/ui/IconCloseButton';
import { ScaleModeToggle } from '@/ui/ScaleModeToggle';
import { SymbolGlyph } from '@/ui/SymbolGlyph';
import { useDrawingStore, type SymbolPickerTarget } from './useDrawingStore';

interface SymbolPlacementPayload {
  symbolId: string;
  packId: string;
  color: string;
  scaleMode: HorizonScaleMode;
  label?: string;
  notesMd?: string;
}

function SymbolPickerPopoverInner({
  target,
  customPacks,
  initialSymbolId,
  initialColor,
  initialScaleMode,
  onPlace,
  onClose,
}: {
  target: SymbolPickerTarget;
  customPacks: SymbolPack[];
  initialSymbolId: string;
  initialColor: string;
  initialScaleMode: HorizonScaleMode;
  onPlace: (target: SymbolPickerTarget, payload: SymbolPlacementPayload) => void;
  onClose: () => void;
}) {
  const { t, locale } = useI18n();
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const allPacks = useMemo(() => getAllSymbolPacks(customPacks), [customPacks]);
  const allSymbols = useMemo(
    () => allPacks.flatMap((pack) => pack.symbols),
    [allPacks]
  );

  const [selectedSymbolId, setSelectedSymbolId] = useState(initialSymbolId);
  const [color, setColor] = useState(initialColor);
  const [scaleMode, setScaleMode] = useState<HorizonScaleMode>(initialScaleMode);
  const [customLabel, setCustomLabel] = useState('');
  const [notesMd, setNotesMd] = useState('');

  useEscapeAction(
    'symbol-picker-popover',
    true,
    MAP_INTERACTION_RULES.escapePriority.drawingPopoverOrDraft,
    onClose,
    { allowInInput: true }
  );

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (!popoverRef.current) return;
      if (!popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, [onClose]);

  const selectedSymbol =
    allSymbols.find((s) => s.id === selectedSymbolId) ?? allSymbols[0];
  const isNarrow = target.containerWidth < 640;
  const popWidth = 312;
  const popHeight = 360;
  const clampedLeft = Math.max(
    12,
    Math.min(target.containerWidth - popWidth - 12, target.screenX)
  );
  const clampedTop = Math.max(
    12,
    Math.min(target.containerHeight - popHeight - 12, target.screenY)
  );

  const submitSymbol = (symbolIdToPlace: string, packIdToPlace: string) => {
    onPlace(target, {
      symbolId: symbolIdToPlace,
      packId: packIdToPlace,
      color,
      scaleMode,
      label: customLabel.trim() || undefined,
      notesMd: notesMd.trim() || undefined,
    });
  };

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label={t('drawing.symbolPickerTitle')}
      style={
        isNarrow
          ? { left: '12px', right: '12px', bottom: '12px' }
          : { left: `${clampedLeft}px`, top: `${clampedTop}px`, width: `${popWidth}px` }
      }
      className="absolute z-40 max-h-[calc(100%-24px)] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden pointer-events-auto"
    >
      {/* Header */}
      <div className="px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
            {t('drawing.symbolPickerTitle')}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
            {target.lat.toFixed(5)}, {target.lon.toFixed(5)}
          </div>
        </div>
        <IconCloseButton onClick={onClose} label={t('app.closeLabel')} size="sm" />
      </div>

      <div className="p-3 space-y-3 overflow-y-auto">
        {/* Color & Scaling Controls */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              {t('drawing.colorLabel')}
            </span>
            <ColorSwatchPicker
              value={color}
              onChange={setColor}
              ariaLabel={t('drawing.colorLabel')}
              size="sm"
            />
          </div>

          <ScaleModeToggle
            value={scaleMode}
            onChange={setScaleMode}
            fullWidth
            size="sm"
          />
        </div>

        {/* Symbol Swatch Grid */}
        <div className="grid grid-cols-5 gap-1.5">
          {allSymbols.map((sym) => {
            const active = sym.id === selectedSymbol.id;
            const label = getSymbolLabel(sym, locale);
            return (
              <button
                key={sym.id}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={active}
                onClick={() => setSelectedSymbolId(sym.id)}
                onDoubleClick={() => submitSymbol(sym.id, sym.packId)}
                className={`min-h-[48px] md:min-h-[42px] rounded-[6px] border flex flex-col items-center justify-center p-1 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--canvas-bg)] border-[var(--border-strong)] ring-1 ring-[var(--border-strong)]'
                    : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] hover:border-[var(--border-hover)]'
                }`}
              >
                <SymbolGlyph symbol={sym} size={22} color={color} />
              </button>
            );
          })}
        </div>

        <div className="text-[11px] font-medium text-[var(--text-primary)] truncate">
          {getSymbolLabel(selectedSymbol, locale)}
        </div>

        {/* Optional Custom Label & Description/Comment */}
        <div className="space-y-1.5">
          <input
            type="text"
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder={t('drawing.symbolLabelOptionalPlaceholder')}
            className="w-full min-h-[40px] md:min-h-[32px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />
          <input
            type="text"
            value={notesMd}
            onChange={(e) => setNotesMd(e.target.value)}
            placeholder={t('drawing.symbolNotesOptionalPlaceholder')}
            className="w-full min-h-[40px] md:min-h-[32px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
          />
        </div>
      </div>

      {/* Confirm Bar */}
      <div className="px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] md:min-h-[32px] px-3 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-xs text-[var(--text-secondary)] cursor-pointer"
        >
          {t('drawing.cancelBtn')}
        </button>
        <button
          type="button"
          onClick={() => submitSymbol(selectedSymbol.id, selectedSymbol.packId)}
          className="min-h-[44px] md:min-h-[32px] px-3.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <Check className="w-3.5 h-3.5" />
          <span>{t('drawing.placeSymbolBtn')}</span>
        </button>
      </div>
    </div>
  );
}

export function SymbolPickerPopover() {
  const { locale } = useI18n();
  const target = useDrawingStore((s) => s.symbolPickerTarget);
  const customPacks = useDrawingStore((s) => s.customSymbolPacks);
  const draftStyle = useDrawingStore((s) => s.draftStyle);
  const updateDraftStyle = useDrawingStore((s) => s.updateDraftStyle);
  const setSymbolPickerTarget = useDrawingStore((s) => s.setSymbolPickerTarget);

  if (!target) return null;

  const key = `${target.lat}_${target.lon}_${target.screenX}_${target.screenY}`;
  return (
    <SymbolPickerPopoverInner
      key={key}
      target={target}
      customPacks={customPacks}
      initialSymbolId={draftStyle.activeSymbolId}
      initialColor={draftStyle.color}
      initialScaleMode={draftStyle.symbolScaleMode}
      onPlace={(pickerTarget, payload) => {
        const { workspaceCommands } = useAppStore.getState();
        const ctx = workspaceCommands.ensureEditableDraftLayer();
        if (!ctx) {
          setSymbolPickerTarget(null);
          return;
        }
        const sym = findSymbolById(payload.symbolId, customPacks);
        const displayName =
          payload.label || (locale === 'en' ? sym.labelEn : sym.labelPl);
        workspaceCommands.createDrawingFeature(
          {
            name: displayName,
            kind: sym.defaultMapKind,
            lat: pickerTarget.lat,
            lon: pickerTarget.lon,
            groundElevationM: pickerTarget.elevM,
            notesMd: payload.notesMd ?? '',
            horizonFeatureType: 'point_symbol',
            geometryType: 'Point',
            horizonStyle: {
              symbolId: payload.symbolId,
              packId: payload.packId,
              color: payload.color,
              scaleMode: payload.scaleMode,
              sizePx: 28,
            },
          },
          {
            targetLayerId: ctx.layerId,
            seedObjects: ctx.seedObjects,
            seedGroups: ctx.seedGroups,
          }
        );
        updateDraftStyle({
          activeSymbolId: payload.symbolId,
          color: payload.color,
          symbolScaleMode: payload.scaleMode,
        });
        setSymbolPickerTarget(null);
      }}
      onClose={() => setSymbolPickerTarget(null)}
    />
  );
}
