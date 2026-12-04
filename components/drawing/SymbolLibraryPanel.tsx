'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronRight,
  Crosshair,
  Folder,
  FolderOpen,
  Maximize2,
  Minimize2,
  Trash2,
  Upload,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  DRAWING_COLOR_SWATCHES,
  type DrawingDraftStyle,
} from '@/lib/drawing/drawingTypes';
import {
  BUILTIN_CORE_PACK_ID,
  getAllSymbolPacks,
  getSymbolLabel,
  getSymbolPackName,
  parseImportedSvgFilesAsPack,
  parseImportedSymbolPackFile,
  type SymbolDefinition,
  type SymbolPack,
} from '@/lib/symbols/symbolRegistry';
import { PanelFrame } from '@/components/panels/PanelFrame';
import { SymbolGlyph } from './SymbolGlyph';

interface SymbolLibraryPanelProps {
  draftStyle: DrawingDraftStyle;
  customSymbolPacks: SymbolPack[];
  onChangeDraftStyle: (patch: Partial<DrawingDraftStyle>) => void;
  onImportSymbolPack: (pack: SymbolPack) => void;
  onRemoveSymbolPack: (packId: string) => void;
  onSelectSymbolForPlacement: (symbol: SymbolDefinition) => void;
  onDropSymbolAtScreenPos: (
    symbol: SymbolDefinition,
    screenX: number,
    screenY: number
  ) => void;
}

interface DragGhostState {
  symbol: SymbolDefinition;
  clientX: number;
  clientY: number;
  overMap: boolean;
}

export function SymbolLibraryPanel({
  draftStyle,
  customSymbolPacks,
  onChangeDraftStyle,
  onImportSymbolPack,
  onRemoveSymbolPack,
  onSelectSymbolForPlacement,
  onDropSymbolAtScreenPos,
}: SymbolLibraryPanelProps) {
  const { t, locale } = useI18n();
  const packInputRef = useRef<HTMLInputElement | null>(null);
  const [expandedPacks, setExpandedPacks] = useState<Record<string, boolean>>({
    [BUILTIN_CORE_PACK_ID]: true,
  });
  const [packFeedback, setPackFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [dragGhost, setDragGhost] = useState<DragGhostState | null>(null);

  const dragSessionRef = useRef<{
    pointerId: number;
    symbol: SymbolDefinition;
    startX: number;
    startY: number;
    active: boolean;
  } | null>(null);

  const allPacks = useMemo(
    () => getAllSymbolPacks(customSymbolPacks),
    [customSymbolPacks]
  );

  const checkPointOverMap = (clientX: number, clientY: number) => {
    const el = document.querySelector('[data-map-drawing-surface="true"]');
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    ) {
      return {
        relX: clientX - rect.left,
        relY: clientY - rect.top,
      };
    }
    return null;
  };

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s || s.pointerId !== e.pointerId) return;
      const dist = Math.hypot(e.clientX - s.startX, e.clientY - s.startY);
      if (!s.active && dist >= 7) {
        s.active = true;
      }
      if (s.active) {
        const hit = checkPointOverMap(e.clientX, e.clientY);
        setDragGhost({
          symbol: s.symbol,
          clientX: e.clientX,
          clientY: e.clientY,
          overMap: Boolean(hit),
        });
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s || s.pointerId !== e.pointerId) return;
      dragSessionRef.current = null;
      setDragGhost(null);

      if (s.active) {
        const hit = checkPointOverMap(e.clientX, e.clientY);
        if (hit) {
          onChangeDraftStyle({ activeSymbolId: s.symbol.id });
          onDropSymbolAtScreenPos(s.symbol, hit.relX, hit.relY);
        }
      } else {
        onChangeDraftStyle({ activeSymbolId: s.symbol.id });
        onSelectSymbolForPlacement(s.symbol);
      }
    };

    const handlePointerCancel = (e: PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s || s.pointerId !== e.pointerId) return;
      dragSessionRef.current = null;
      setDragGhost(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [onChangeDraftStyle, onDropSymbolAtScreenPos, onSelectSymbolForPlacement]);

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const files = Array.from(fileList);
    const svgEntries: Array<{ name: string; raw: string }> = [];
    const jsonEntries: Array<{ name: string; raw: string }> = [];

    try {
      for (const f of files) {
        const raw = await f.text();
        if (
          f.name.toLowerCase().endsWith('.svg') ||
          raw.trim().startsWith('<svg')
        ) {
          svgEntries.push({ name: f.name, raw });
        } else {
          jsonEntries.push({ name: f.name, raw });
        }
      }

      let importedSymbolsCount = 0;
      const newlyExpanded: Record<string, boolean> = {};

      if (svgEntries.length > 0) {
        const svgPack = parseImportedSvgFilesAsPack(svgEntries);
        onImportSymbolPack(svgPack);
        newlyExpanded[svgPack.id] = true;
        importedSymbolsCount += svgPack.symbols.length;
      }

      for (const jf of jsonEntries) {
        const pack = parseImportedSymbolPackFile(jf.raw, jf.name);
        onImportSymbolPack(pack);
        newlyExpanded[pack.id] = true;
        importedSymbolsCount += pack.symbols.length;
      }

      setExpandedPacks((prev) => ({ ...prev, ...newlyExpanded }));
      setPackFeedback({
        kind: 'success',
        text: `${t('drawing.importPackSuccess')} (${importedSymbolsCount})`,
      });
    } catch {
      setPackFeedback({
        kind: 'error',
        text: t('drawing.importPackError'),
      });
    } finally {
      e.target.value = '';
    }
  };

  const togglePack = (packId: string) => {
    setExpandedPacks((prev) => ({
      ...prev,
      [packId]: !(prev[packId] ?? false),
    }));
  };

  return (
    <PanelFrame panelId="symbols" title={t('tabs.symbols')}>
      <div className="space-y-3.5">
        {/* Top Controls: Import + Default Color & Scale */}
        <div className="p-2.5 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
              {t('symbols.defaultsTitle')}
            </span>
            <button
              type="button"
              onClick={() => packInputRef.current?.click()}
              className="min-h-[40px] md:min-h-[30px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{t('drawing.importPackBtn')}</span>
            </button>
            <input
              ref={packInputRef}
              type="file"
              multiple
              accept=".json,.svg,application/json,image/svg+xml"
              onChange={handleImportFiles}
              className="hidden"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              {t('drawing.colorLabel')}
            </span>
            <div className="flex items-center gap-1.5">
              {DRAWING_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => onChangeDraftStyle({ color: sw.hex })}
                  aria-label={sw.id}
                  className={`w-7 h-7 md:w-5 md:h-5 rounded-[4px] border cursor-pointer transition-transform ${
                    draftStyle.color.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-[var(--border-strong)] scale-110'
                      : 'border-[var(--border-subtle)]'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono text-[var(--text-muted)]">
              {t('drawing.symbolScaleLabel')}
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeDraftStyle({
                  symbolScaleMode:
                    draftStyle.symbolScaleMode === 'fixed_screen'
                      ? 'map_scaled'
                      : 'fixed_screen',
                })
              }
              className="min-h-[40px] md:min-h-[28px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[10px] font-mono text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {draftStyle.symbolScaleMode === 'fixed_screen' ? (
                <Minimize2 className="w-3 h-3 shrink-0" />
              ) : (
                <Maximize2 className="w-3 h-3 shrink-0" />
              )}
              <span className="truncate">
                {draftStyle.symbolScaleMode === 'fixed_screen'
                  ? t('drawing.scaleScreenShort')
                  : t('drawing.scaleMapShort')}
              </span>
            </button>
          </div>
        </div>

        <p className="text-[11px] text-[var(--text-muted)] leading-snug px-0.5">
          {t('symbols.dragHint')}
        </p>

        {packFeedback && (
          <div
            className={`text-[11px] font-mono px-1 ${
              packFeedback.kind === 'error'
                ? 'text-[var(--status-blocked)]'
                : 'text-[var(--status-clear)]'
            }`}
          >
            {packFeedback.text}
          </div>
        )}

        {/* Accordion Folder List */}
        <div className="space-y-2">
          {allPacks.map((pack) => {
            const isExpanded = expandedPacks[pack.id] ?? false;
            const packTitle = getSymbolPackName(pack, locale);

            return (
              <section
                key={pack.id}
                className="bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] overflow-hidden"
              >
                <div className="flex items-center justify-between gap-1 px-2 py-1.5 bg-[var(--canvas-bg)]">
                  <button
                    type="button"
                    onClick={() => togglePack(pack.id)}
                    aria-expanded={isExpanded}
                    className="flex-1 min-w-0 min-h-[40px] md:min-h-[30px] flex items-center gap-2 text-left cursor-pointer px-1"
                  >
                    {isExpanded ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    )}
                    {isExpanded ? (
                      <FolderOpen className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
                    ) : (
                      <Folder className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                    )}
                    <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                      {packTitle}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                      · {pack.symbols.length}
                    </span>
                  </button>

                  {!pack.builtin && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveSymbolPack(pack.id);
                      }}
                      title={t('drawing.removePackBtn')}
                      aria-label={t('drawing.removePackBtn')}
                      className="min-w-[36px] min-h-[36px] md:min-w-[28px] md:min-h-[28px] rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {isExpanded && (
                  <div className="p-2 grid grid-cols-4 gap-1.5 border-t border-[var(--border-subtle)]">
                    {pack.symbols.map((sym) => {
                      const isSelected = draftStyle.activeSymbolId === sym.id;
                      const label = getSymbolLabel(sym, locale);

                      return (
                        <button
                          key={sym.id}
                          type="button"
                          title={label}
                          aria-label={label}
                          aria-pressed={isSelected}
                          onPointerDown={(e) => {
                            if (e.button === 2) return;
                            dragSessionRef.current = {
                              pointerId: e.pointerId,
                              symbol: sym,
                              startX: e.clientX,
                              startY: e.clientY,
                              active: false,
                            };
                          }}
                          className={`min-h-[54px] md:min-h-[48px] rounded-[6px] border flex flex-col items-center justify-center gap-1 p-1.5 transition-colors cursor-grab active:cursor-grabbing select-none touch-none ${
                            isSelected
                              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                              : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                          }`}
                        >
                          <SymbolGlyph
                            symbol={sym}
                            size={22}
                            color={
                              isSelected
                                ? 'var(--accent-primary-fg)'
                                : draftStyle.color
                            }
                          />
                          <span
                            className={`text-[9px] font-mono truncate max-w-full leading-none ${
                              isSelected
                                ? 'text-[var(--accent-primary-fg)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {/* Floating Drag Ghost over viewport */}
      {dragGhost &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              left: `${dragGhost.clientX}px`,
              top: `${dragGhost.clientY}px`,
            }}
            className="fixed -translate-x-1/2 -translate-y-1/2 z-[80] pointer-events-none flex flex-col items-center gap-1"
          >
            <div
              className={`w-12 h-12 rounded-[6px] border flex items-center justify-center shadow-[var(--shadow-popover)] backdrop-blur-xs ${
                dragGhost.overMap
                  ? 'bg-[var(--surface-elevated)] border-[var(--status-clear)] ring-1 ring-[var(--status-clear)]'
                  : 'bg-[var(--surface-elevated)]/90 border-[var(--border-strong)] opacity-85'
              }`}
            >
              <SymbolGlyph
                symbol={dragGhost.symbol}
                size={26}
                color={draftStyle.color}
              />
            </div>
            {dragGhost.overMap && (
              <div className="px-1.5 py-0.5 rounded-[4px] bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[10px] font-mono text-[var(--status-clear)] flex items-center gap-1 shadow-xs">
                <Crosshair className="w-2.5 h-2.5" />
                <span>{t('symbols.dropHereHint')}</span>
              </div>
            )}
          </div>,
          document.body
        )}
    </PanelFrame>
  );
}
