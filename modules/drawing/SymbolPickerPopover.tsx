'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Maximize2, Minimize2, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { DRAWING_COLOR_SWATCHES } from '@/lib/drawing/drawingTypes';
import { useAppStore } from '@/lib/store/appStore';
import {
  findSymbolById,
  getAllSymbolPacks,
  getSymbolLabel,
  type SymbolPack,
} from '@/lib/symbols/symbolRegistry';
import type { HorizonScaleMode } from '@/lib/types/domain';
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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!popoverRef.current) return;
      if (!popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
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
        <button
          type="button"
          onClick={onClose}
          aria-label={t('app.closeLabel')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 space-y-3 overflow-y-auto">
        {/* Color & Scaling Controls */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              {t('drawing.colorLabel')}
            </span>
            <div className="flex items-center gap-1.5">
              {DRAWING_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => setColor(sw.hex)}
                  aria-label={sw.id}
                  className={`w-7 h-7 md:w-5 md:h-5 rounded-[4px] border cursor-pointer transition-transform ${
                    color.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-[var(--border-strong)] scale-110'
                      : 'border-[var(--border-subtle)]'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setScaleMode('fixed_screen')}
              aria-pressed={scaleMode === 'fixed_screen'}
              className={`min-h-[44px] md:min-h-[32px] px-2 rounded-[6px] border text-[10px] font-mono flex items-center justify-center gap-1 cursor-pointer ${
                scaleMode === 'fixed_screen'
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                  : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Minimize2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{t('drawing.scaleFixedScreen')}</span>
            </button>
            <button
              type="button"
              onClick={() => setScaleMode('map_scaled')}
              aria-pressed={scaleMode === 'map_scaled'}
              className={`min-h-[44px] md:min-h-[32px] px-2 rounded-[6px] border text-[10px] font-mono flex items-center justify-center gap-1 cursor-pointer ${
                scaleMode === 'map_scaled'
                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-medium'
                  : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Maximize2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{t('drawing.scaleMapZoom')}</span>
            </button>
          </div>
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
