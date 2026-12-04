'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Check,
  Circle,
  ExternalLink,
  Film,
  Frame,
  Hexagon,
  ImagePlus,
  Lock,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  Pencil,
  PenTool,
  Plus,
  Radio,
  Redo2,
  RotateCcw,
  Spline,
  Square,
  Trash2,
  Tv,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  isNetworkUrl,
  STREAM_PRESETS,
  type StreamPreset,
} from '@/lib/media/streamEmbedHelper';
import {
  DRAWING_COLOR_SWATCHES,
  type DrawingDraftStyle,
  type DrawingToolId,
} from '@/lib/drawing/drawingTypes';
import {
  getLayerEditPermission,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import {
  getAllSymbolPacks,
  getSymbolLabel,
  parseImportedSymbolPackFile,
  type SymbolPack,
} from '@/lib/symbols/symbolRegistry';
import type {
  HorizonScaleMode,
  MapObject,
  OperationManifest,
  OperatorIdentity,
  PhotoAttachmentRef,
  VectorLayer,
  WorkspaceMode,
} from '@/lib/types/domain';
import { putLocalMediaFile } from '@/lib/media/localMediaStore';
import { PanelFrame } from '@/components/panels/PanelFrame';
import { SymbolGlyph } from './SymbolGlyph';

interface DrawingPanelProps {
  layers: VectorLayer[];
  activeLayerId: string;
  editingLayerId: string | null;
  workspaceMode: WorkspaceMode;
  operatorIdentity: OperatorIdentity;
  operationManifest: OperationManifest;
  activeTool: DrawingToolId;
  draftStyle: DrawingDraftStyle;
  customSymbolPacks: SymbolPack[];
  selectedObject: MapObject | null;
  canUndo: boolean;
  canRedo: boolean;
  onChangeTool: (tool: DrawingToolId) => void;
  onChangeDraftStyle: (patch: Partial<DrawingDraftStyle>) => void;
  onImportSymbolPack: (pack: SymbolPack) => void;
  onRemoveSymbolPack: (packId: string) => void;
  onStartEditLayer: (layerId: string) => void;
  onCommitEditLayer: () => void;
  onDiscardEditLayer: () => void;
  onQuickCreateOwnLayer: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateFeature: (
    objectId: string,
    patch: Partial<
      Pick<MapObject, 'name' | 'notesMd' | 'kind' | 'horizonStyle' | 'attachments'>
    >
  ) => void;
  onDeleteFeature: (objectId: string) => void;
}

const TOOL_ITEMS: Array<{
  id: DrawingToolId;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
}> = [
  { id: 'select', icon: MousePointer2, labelKey: 'drawing.tools.select' },
  { id: 'freehand', icon: PenTool, labelKey: 'drawing.tools.freehand' },
  { id: 'line', icon: Minus, labelKey: 'drawing.tools.line' },
  { id: 'arrow', icon: ArrowUpRight, labelKey: 'drawing.tools.arrow' },
  { id: 'curved_arrow', icon: Spline, labelKey: 'drawing.tools.curved_arrow' },
  { id: 'rectangle', icon: Square, labelKey: 'drawing.tools.rectangle' },
  { id: 'circle', icon: Circle, labelKey: 'drawing.tools.circle' },
  { id: 'polygon', icon: Hexagon, labelKey: 'drawing.tools.polygon' },
  { id: 'media_frame', icon: Frame, labelKey: 'drawing.tools.media_frame' },
  { id: 'text', icon: Type, labelKey: 'drawing.tools.text' },
];

export function DrawingPanel({
  layers,
  activeLayerId,
  editingLayerId,
  workspaceMode,
  operatorIdentity,
  operationManifest,
  activeTool,
  draftStyle,
  customSymbolPacks,
  selectedObject,
  canUndo,
  canRedo,
  onChangeTool,
  onChangeDraftStyle,
  onImportSymbolPack,
  onRemoveSymbolPack,
  onStartEditLayer,
  onCommitEditLayer,
  onDiscardEditLayer,
  onQuickCreateOwnLayer,
  onUndo,
  onRedo,
  onUpdateFeature,
  onDeleteFeature,
}: DrawingPanelProps) {
  const { t, locale } = useI18n();
  const packInputRef = useRef<HTMLInputElement | null>(null);
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const [packFeedback, setPackFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [mediaFileNameDraft, setMediaFileNameDraft] = useState('');
  const [mediaTypeDraft, setMediaTypeDraft] = useState<'photo' | 'video' | 'stream'>('photo');
  const [showStreamPresets, setShowStreamPresets] = useState(false);

  const allPacks = useMemo(
    () => getAllSymbolPacks(customSymbolPacks),
    [customSymbolPacks]
  );

  const activeLayer =
    layers.find((l) => l.id === activeLayerId) ?? layers[0] ?? null;
  const activePerm = activeLayer
    ? getLayerEditPermission(activeLayer, operatorIdentity.uid, workspaceMode)
    : null;
  const activeEditable = Boolean(activePerm?.editable);
  const isEditingActive = Boolean(
    activeLayer && activeEditable && activeLayer.id === editingLayerId
  );

  const userOpTeam = useMemo(
    () => resolveOperatorOpTeam(operationManifest, operatorIdentity.opTeamId, workspaceMode),
    [operationManifest, operatorIdentity.opTeamId, workspaceMode]
  );

  const selectedEditable = Boolean(
    selectedObject && selectedObject.layerId === editingLayerId
  );

  const handleImportPackFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const pack = parseImportedSymbolPackFile(raw, file.name);
      onImportSymbolPack(pack);
      setPackFeedback({
        kind: 'success',
        text: `${t('drawing.importPackSuccess')} (${pack.symbols.length})`,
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

  const handleAttachLocalMediaFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !selectedObject || !selectedEditable) return;
    const now = new Date().toISOString();
    const existing = selectedObject.attachments ?? [];
    const added: PhotoAttachmentRef[] = [];

    Array.from(files).forEach((f, idx) => {
      const targetFileName = `${userOpTeam.mediaFolder}/${f.name}`;
      void putLocalMediaFile(targetFileName, f);

      const alreadyLinked = existing.some(
        (att) =>
          att.fileName === targetFileName ||
          att.fileName.split('/').pop() === f.name
      );
      if (alreadyLinked) return;

      const isVideo =
        f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/i.test(f.name);
      added.push({
        id: `att-${Date.now().toString(36)}-${idx}`,
        fileName: targetFileName,
        mediaType: isVideo ? 'video' : 'photo',
        mimeType: f.type || undefined,
        takenAt: now,
        authorUid: operatorIdentity.uid,
        authorName: operatorIdentity.displayName || 'user',
        captureLat: selectedObject.lat,
        captureLon: selectedObject.lon,
        captureAltM: selectedObject.groundElevationM,
        bearingDeg: null,
        bearingSource: null,
      });
    });

    if (added.length > 0) {
      onUpdateFeature(selectedObject.id, {
        attachments: [...existing, ...added],
      });
    }
    e.target.value = '';
  };

  const handleMediaInputDraftChange = (val: string) => {
    setMediaFileNameDraft(val);
    const lower = val.toLowerCase().trim();
    if (isNetworkUrl(lower)) {
      if (
        lower.includes('youtube.com') ||
        lower.includes('youtu.be') ||
        lower.includes('vimeo.com') ||
        lower.includes('.m3u8') ||
        lower.includes('/mjpg') ||
        lower.includes('/mjpeg') ||
        lower.includes('stream') ||
        lower.includes('live')
      ) {
        setMediaTypeDraft('stream');
      } else if (/\.(mp4|webm|ogv|mov)$/i.test(lower)) {
        setMediaTypeDraft('video');
      }
    }
  };

  const handleApplyStreamPreset = (preset: StreamPreset) => {
    setMediaTypeDraft(preset.mediaType);
    setMediaFileNameDraft(preset.url);
    setShowStreamPresets(false);
  };

  const handleAddMediaPathRef = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedObject || !selectedEditable || !mediaFileNameDraft.trim()) return;
    const trimmed = mediaFileNameDraft.trim();
    const isRemote = isNetworkUrl(trimmed);
    const cleaned = trimmed.replace(/^\/+/, '');
    const fullRef = isRemote
      ? trimmed
      : cleaned.includes('/')
      ? cleaned
      : `${userOpTeam.mediaFolder}/${cleaned}`;

    const isStream =
      mediaTypeDraft === 'stream' ||
      trimmed.includes('.m3u8') ||
      trimmed.includes('youtube.com') ||
      trimmed.includes('youtu.be') ||
      trimmed.includes('vimeo.com') ||
      trimmed.includes('mjpg');

    const newRef: PhotoAttachmentRef = {
      id: `att-${Date.now().toString(36)}`,
      fileName: fullRef,
      mediaType: mediaTypeDraft,
      streamUrl: isRemote ? trimmed : undefined,
      streamLive: isStream,
      takenAt: new Date().toISOString(),
      authorUid: operatorIdentity.uid,
      authorName: operatorIdentity.displayName || 'user',
      captureLat: selectedObject.lat,
      captureLon: selectedObject.lon,
      captureAltM: selectedObject.groundElevationM,
      bearingDeg: null,
      bearingSource: null,
    };
    onUpdateFeature(selectedObject.id, {
      attachments: [...(selectedObject.attachments ?? []), newRef],
    });
    setMediaFileNameDraft('');
    setShowStreamPresets(false);
  };

  return (
    <PanelFrame panelId="drawing" title={t('drawing.panelTitle')}>
      <div className="space-y-4">
        {/* Active Layer Status & Draft Edit Session */}
        {activeLayer && (
          <div
            className={`px-3 py-2.5 bg-[var(--canvas-bg)] border rounded-[6px] space-y-2 ${
              isEditingActive
                ? 'border-[var(--status-clear)]'
                : 'border-[var(--border-subtle)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-[var(--text-muted)] shrink-0">
                {t('layers.activeLayerLabel')}:
              </span>
              <span className="text-[var(--text-primary)] truncate flex items-center gap-1">
                {!isEditingActive && (
                  <Lock className="w-3 h-3 text-[var(--status-warning)] shrink-0" />
                )}
                <span className="truncate font-medium">{activeLayer.name}</span>
              </span>
            </div>

            {isEditingActive ? (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onCommitEditLayer}
                  className="flex-1 min-h-[40px] md:min-h-[32px] px-2.5 rounded-[6px] bg-[var(--status-clear)] text-[var(--accent-primary-fg)] text-[11px] font-mono font-medium flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{t('layers.commitEditBtn')}</span>
                </button>
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={onUndo}
                  title={t('drawing.undoBtn')}
                  aria-label={t('drawing.undoBtn')}
                  className="min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={onRedo}
                  title={t('drawing.redoBtn')}
                  aria-label={t('drawing.redoBtn')}
                  className="min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
                >
                  <Redo2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onDiscardEditLayer}
                  title={t('layers.discardEditBtn')}
                  aria-label={t('layers.discardEditBtn')}
                  className="min-w-[40px] min-h-[40px] md:min-w-[32px] md:min-h-[32px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : !activeEditable ? (
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  {activePerm?.reason === 'immutable_hq'
                    ? t('layers.hqImmutableNotice')
                    : t('layers.foreignReadonlyNotice')}
                </p>
                <button
                  type="button"
                  onClick={onQuickCreateOwnLayer}
                  className="min-h-[40px] md:min-h-[32px] px-2.5 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] text-[11px] font-mono shrink-0 cursor-pointer"
                >
                  {t('layers.createOwnLayerBtn')}
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                  {t('layers.lockedNotice')}
                </p>
                <button
                  type="button"
                  onClick={() => onStartEditLayer(activeLayer.id)}
                  className="min-h-[40px] md:min-h-[32px] px-3 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] text-[11px] font-mono flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{t('layers.editLayerBtn')}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Excalidraw-style Vector Tools */}
        <section className="space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
            {t('drawing.vectorToolsTitle')}
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {TOOL_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTool === item.id;
              const label = t(item.labelKey);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeTool(item.id)}
                  title={label}
                  aria-pressed={active}
                  className={`min-h-[44px] md:min-h-[40px] px-1.5 py-1.5 rounded-[6px] border flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-[10px] font-mono truncate max-w-full">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Stroke / Style Strip */}
        <section className="p-3 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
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

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                {t('drawing.strokeWidthLabel')}
              </span>
              <div className="grid grid-cols-4 gap-1">
                {[1.5, 2.5, 4, 6].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => onChangeDraftStyle({ strokeWidth: w })}
                    className={`min-h-[36px] md:min-h-[28px] rounded-[6px] border text-[10px] font-mono tabular-nums cursor-pointer ${
                      draftStyle.strokeWidth === w
                        ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                        : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                {t('drawing.sketchModeLabel')}
              </span>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => onChangeDraftStyle({ roughness: 1 })}
                  className={`min-h-[36px] md:min-h-[28px] rounded-[6px] border text-[10px] font-mono cursor-pointer ${
                    draftStyle.roughness > 0
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {t('drawing.sketchExcalidraw')}
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDraftStyle({ roughness: 0 })}
                  className={`min-h-[36px] md:min-h-[28px] rounded-[6px] border text-[10px] font-mono cursor-pointer ${
                    draftStyle.roughness === 0
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {t('drawing.sketchTechnical')}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                {t('drawing.lineDashLabel')}
              </span>
              <div className="grid grid-cols-3 gap-1">
                {(['solid', 'dashed', 'dotted'] as const).map((dash) => (
                  <button
                    key={dash}
                    type="button"
                    onClick={() => onChangeDraftStyle({ lineDash: dash })}
                    className={`min-h-[36px] md:min-h-[28px] rounded-[6px] border text-[10px] font-mono cursor-pointer ${
                      draftStyle.lineDash === dash
                        ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                        : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {t(`drawing.dash_${dash}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-mono text-[var(--text-muted)]">
                {t('drawing.fillLabel')}
              </span>
              <button
                type="button"
                aria-pressed={draftStyle.fillEnabled}
                onClick={() =>
                  onChangeDraftStyle({ fillEnabled: !draftStyle.fillEnabled })
                }
                className={`w-full min-h-[36px] md:min-h-[28px] px-2 rounded-[6px] border text-[10px] font-mono flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                  draftStyle.fillEnabled
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
              >
                <span className="truncate">
                  {draftStyle.fillEnabled
                    ? t('drawing.fillOn')
                    : t('drawing.fillOff')}
                </span>
              </button>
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
              className="min-h-[36px] md:min-h-[28px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[10px] font-mono text-[var(--text-primary)] flex items-center justify-center gap-1 cursor-pointer"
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
        </section>

        {/* Photoshop-style Symbol Swatch Palette + Pack Importer */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {t('drawing.symbolLibraryTitle')}
            </span>
            <button
              type="button"
              onClick={() => packInputRef.current?.click()}
              className="min-h-[36px] md:min-h-[28px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>{t('drawing.importPackBtn')}</span>
            </button>
            <input
              ref={packInputRef}
              type="file"
              accept=".json,.svg,application/json,image/svg+xml"
              onChange={handleImportPackFile}
              className="hidden"
            />
          </div>

          {packFeedback && (
            <div
              className={`text-[11px] font-mono ${
                packFeedback.kind === 'error'
                  ? 'text-[var(--status-blocked)]'
                  : 'text-[var(--status-clear)]'
              }`}
            >
              {packFeedback.text}
            </div>
          )}

          <div className="space-y-3">
            {allPacks.map((pack) => (
              <div
                key={pack.id}
                className="p-2.5 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-[var(--text-primary)] font-medium truncate">
                    {pack.name} · {pack.symbols.length}
                  </span>
                  {!pack.builtin && (
                    <button
                      type="button"
                      onClick={() => onRemoveSymbolPack(pack.id)}
                      title={t('drawing.removePackBtn')}
                      aria-label={t('drawing.removePackBtn')}
                      className="text-[var(--text-muted)] hover:text-[var(--status-blocked)] p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1.5">
                  {pack.symbols.map((sym) => {
                    const isActiveSwatch =
                      activeTool === 'symbol' &&
                      draftStyle.activeSymbolId === sym.id;
                    const label = getSymbolLabel(sym, locale);
                    return (
                      <button
                        key={sym.id}
                        type="button"
                        title={label}
                        aria-label={label}
                        aria-pressed={isActiveSwatch}
                        onClick={() => {
                          onChangeDraftStyle({ activeSymbolId: sym.id });
                          onChangeTool('symbol');
                        }}
                        className={`min-h-[50px] md:min-h-[44px] rounded-[6px] border flex flex-col items-center justify-center p-1 transition-colors cursor-pointer ${
                          isActiveSwatch
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                            : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                        }`}
                      >
                        <SymbolGlyph
                          symbol={sym}
                          size={22}
                          color={
                            isActiveSwatch
                              ? 'var(--accent-primary-fg)'
                              : draftStyle.color
                          }
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Selected Feature Inspector & Media Frame Attachment Linking */}
        {selectedObject && (
          <section className="p-3 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  {t('drawing.selectedFeatureTitle')}
                </div>
                <div className="text-xs font-medium text-[var(--text-primary)] truncate">
                  {selectedObject.name}
                </div>
              </div>
              {selectedEditable && (
                <button
                  type="button"
                  onClick={() => onDeleteFeature(selectedObject.id)}
                  title={t('objects.delete')}
                  aria-label={t('objects.delete')}
                  className="min-w-[36px] min-h-[36px] md:min-w-[28px] md:min-h-[28px] rounded-[6px] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--status-blocked)] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {selectedEditable ? (
              <div className="space-y-2">
                <input
                  type="text"
                  value={selectedObject.name}
                  onChange={(e) =>
                    onUpdateFeature(selectedObject.id, { name: e.target.value })
                  }
                  placeholder={t('objects.name')}
                  className="w-full min-h-[38px] md:min-h-[30px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
                <textarea
                  rows={2}
                  value={selectedObject.notesMd}
                  onChange={(e) =>
                    onUpdateFeature(selectedObject.id, { notesMd: e.target.value })
                  }
                  placeholder={t('drawing.symbolNotesOptionalPlaceholder')}
                  className="w-full bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />

                {selectedObject.horizonFeatureType &&
                  selectedObject.horizonFeatureType !== 'map_object' && (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        {t('drawing.colorLabel')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {DRAWING_COLOR_SWATCHES.map((sw) => {
                          const currentColor = (
                            selectedObject.horizonStyle?.color ?? '#171717'
                          ).toLowerCase();
                          const active = currentColor === sw.hex.toLowerCase();
                          return (
                            <button
                              key={sw.id}
                              type="button"
                              onClick={() =>
                                onUpdateFeature(selectedObject.id, {
                                  horizonStyle: {
                                    ...selectedObject.horizonStyle,
                                    color: sw.hex,
                                  },
                                })
                              }
                              aria-label={sw.id}
                              aria-pressed={active}
                              className={`w-7 h-7 md:w-5 md:h-5 rounded-[4px] border cursor-pointer transition-transform ${
                                active
                                  ? 'border-[var(--border-strong)] scale-110 ring-1 ring-[var(--accent-cyan)]'
                                  : 'border-[var(--border-subtle)]'
                              }`}
                              style={{ backgroundColor: sw.hex }}
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                {(selectedObject.horizonFeatureType === 'vector_drawing' ||
                  selectedObject.horizonFeatureType === 'media_frame') && (
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      {t('drawing.strokeWidthLabel')}
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {[1.5, 2.5, 4, 6].map((w) => {
                        const currentW =
                          selectedObject.horizonStyle?.strokeWidth ?? 2.5;
                        const active = Math.abs(currentW - w) < 0.05;
                        return (
                          <button
                            key={w}
                            type="button"
                            onClick={() =>
                              onUpdateFeature(selectedObject.id, {
                                horizonStyle: {
                                  ...selectedObject.horizonStyle,
                                  strokeWidth: w,
                                },
                              })
                            }
                            aria-pressed={active}
                            className={`min-w-[36px] min-h-[34px] md:min-w-[32px] md:min-h-[26px] px-1.5 rounded-[6px] border text-[10px] font-mono tabular-nums cursor-pointer ${
                              active
                                ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                                : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {w}px
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {selectedObject.horizonFeatureType === 'vector_drawing' &&
                  selectedObject.geometryType === 'Polygon' && (() => {
                    const isFillEnabled =
                      selectedObject.horizonStyle?.fillEnabled !== false;
                    return (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                          {t('drawing.fillLabel')}
                        </span>
                        <button
                          type="button"
                          aria-pressed={isFillEnabled}
                          onClick={() =>
                            onUpdateFeature(selectedObject.id, {
                              horizonStyle: {
                                ...selectedObject.horizonStyle,
                                fillEnabled: !isFillEnabled,
                                fillOpacity:
                                  selectedObject.horizonStyle?.fillOpacity ??
                                  0.12,
                              },
                            })
                          }
                          className={`min-h-[34px] md:min-h-[26px] px-3 rounded-[6px] border text-[10px] font-mono cursor-pointer transition-colors ${
                            isFillEnabled
                              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                              : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {isFillEnabled
                            ? t('drawing.fillOn')
                            : t('drawing.fillOff')}
                        </button>
                      </div>
                    );
                  })()}

                {selectedObject.horizonFeatureType === 'point_symbol' && (
                  <div className="space-y-1.5 pt-0.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] block">
                      {t('drawing.symbolTypeLabel')}
                    </span>
                    <div className="grid grid-cols-5 gap-1.5 max-h-[156px] overflow-y-auto p-1 bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px]">
                      {allPacks.flatMap((pack) =>
                        pack.symbols.map((sym) => {
                          const active =
                            selectedObject.horizonStyle?.symbolId === sym.id;
                          const label = getSymbolLabel(sym, locale);
                          return (
                            <button
                              key={sym.id}
                              type="button"
                              title={label}
                              aria-label={label}
                              aria-pressed={active}
                              onClick={() =>
                                onUpdateFeature(selectedObject.id, {
                                  kind: sym.defaultMapKind,
                                  horizonStyle: {
                                    ...selectedObject.horizonStyle,
                                    symbolId: sym.id,
                                    packId: sym.packId,
                                  },
                                })
                              }
                              className={`min-h-[40px] md:min-h-[34px] rounded-[6px] border flex items-center justify-center p-1 transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                                  : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                              }`}
                            >
                              <SymbolGlyph
                                symbol={sym}
                                size={18}
                                color={
                                  active
                                    ? 'var(--accent-primary-fg)'
                                    : selectedObject.horizonStyle?.color ?? '#171717'
                                }
                              />
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {(selectedObject.horizonFeatureType === 'point_symbol' ||
                  selectedObject.horizonFeatureType === 'text_annotation') && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextMode: HorizonScaleMode =
                        selectedObject.horizonStyle?.scaleMode === 'map_scaled'
                          ? 'fixed_screen'
                          : 'map_scaled';
                      onUpdateFeature(selectedObject.id, {
                        horizonStyle: {
                          ...selectedObject.horizonStyle,
                          scaleMode: nextMode,
                        },
                      });
                    }}
                    className="w-full min-h-[38px] md:min-h-[30px] px-2.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[11px] font-mono text-[var(--text-primary)] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {selectedObject.horizonStyle?.scaleMode === 'map_scaled' ? (
                      <Maximize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Minimize2 className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {selectedObject.horizonStyle?.scaleMode === 'map_scaled'
                        ? t('drawing.scaleMapZoom')
                        : t('drawing.scaleFixedScreen')}
                    </span>
                  </button>
                )}

                {/* Media Attachment Linker (Photos & Videos in media/<team>) */}
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      {t('drawing.mediaAttachmentsTitle')} ({selectedObject.attachments?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => mediaInputRef.current?.click()}
                      className="min-h-[34px] md:min-h-[26px] px-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[10px] font-mono text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
                    >
                      <ImagePlus className="w-3 h-3" />
                      <span>{t('drawing.pickMediaFilesBtn')}</span>
                    </button>
                    <input
                      ref={mediaInputRef}
                      type="file"
                      multiple
                      accept="image/*,video/*"
                      onChange={handleAttachLocalMediaFiles}
                      className="hidden"
                    />
                  </div>

                  {/* 3-Way Media Kind Selector: Photo | Video | Stream (Live) */}
                  <div className="flex items-center gap-1 p-0.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)]">
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTypeDraft('photo');
                        setShowStreamPresets(false);
                      }}
                      className={`flex-1 min-h-[30px] md:min-h-[24px] rounded-[4px] text-[10px] font-mono flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        mediaTypeDraft === 'photo'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Camera className="w-3 h-3" />
                      <span>{t('drawing.mediaTypePhoto')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMediaTypeDraft('video');
                        setShowStreamPresets(false);
                      }}
                      className={`flex-1 min-h-[30px] md:min-h-[24px] rounded-[4px] text-[10px] font-mono flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        mediaTypeDraft === 'video'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Film className="w-3 h-3" />
                      <span>{t('drawing.mediaTypeVideo')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMediaTypeDraft('stream')}
                      className={`flex-1 min-h-[30px] md:min-h-[24px] rounded-[4px] text-[10px] font-mono flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        mediaTypeDraft === 'stream'
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      <Radio className="w-3 h-3 text-[var(--status-clear)] animate-pulse" />
                      <span>{t('drawing.mediaTypeStream')}</span>
                    </button>
                  </div>

                  {/* Input form for local path or network stream / video URL */}
                  <form onSubmit={handleAddMediaPathRef} className="space-y-1.5">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={mediaFileNameDraft}
                        onChange={(e) => handleMediaInputDraftChange(e.target.value)}
                        placeholder={
                          mediaTypeDraft === 'stream'
                            ? t('drawing.mediaStreamPlaceholder')
                            : mediaTypeDraft === 'video'
                            ? t('drawing.mediaVideoPlaceholder')
                            : t('drawing.mediaFilePlaceholder')
                        }
                        className="flex-1 min-w-0 min-h-[36px] md:min-h-[28px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 text-[11px] font-mono text-[var(--text-primary)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStreamPresets((prev) => !prev)}
                        title={t('drawing.mediaStreamPresetsBtn')}
                        aria-label={t('drawing.mediaStreamPresetsBtn')}
                        className={`min-w-[36px] min-h-[36px] md:min-w-[28px] md:min-h-[28px] rounded-[6px] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0 transition-colors ${
                          showStreamPresets
                            ? 'bg-[var(--surface-hover)] border-[var(--accent-cyan)]'
                            : 'bg-[var(--surface-primary)]'
                        }`}
                      >
                        <Tv className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="submit"
                        disabled={!mediaFileNameDraft.trim()}
                        className="min-w-[36px] min-h-[36px] md:min-w-[28px] md:min-h-[28px] rounded-[6px] bg-[var(--accent-primary)] disabled:opacity-40 text-[var(--accent-primary-fg)] flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Quick Stream Preset Selector */}
                    {showStreamPresets && (
                      <div className="p-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] space-y-1">
                        <div className="text-[9px] font-mono text-[var(--text-muted)] uppercase tracking-wider px-1">
                          {t('drawing.mediaStreamPresetsTitle')}
                        </div>
                        {STREAM_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleApplyStreamPreset(preset)}
                            className="w-full text-left px-2 py-1 rounded-[4px] hover:bg-[var(--surface-hover)] text-[10px] font-mono flex items-center justify-between gap-1.5 text-[var(--text-primary)] cursor-pointer"
                          >
                            <span className="flex items-center gap-1 truncate">
                              {preset.isLive ? (
                                <Radio className="w-2.5 h-2.5 text-[var(--status-clear)] shrink-0 animate-pulse" />
                              ) : (
                                <Film className="w-2.5 h-2.5 text-[var(--accent-cyan)] shrink-0" />
                              )}
                              <span className="truncate">{t(preset.nameKey)}</span>
                            </span>
                            <span className="text-[9px] text-[var(--text-muted)] shrink-0">
                              {preset.isLive ? 'LIVE' : 'MP4'}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </form>

                  {selectedObject.attachments && selectedObject.attachments.length > 0 && (
                    <div className="space-y-1">
                      {selectedObject.attachments.map((att) => {
                        const isStream =
                          att.mediaType === 'stream' ||
                          Boolean(att.streamLive) ||
                          att.fileName.includes('.m3u8') ||
                          att.fileName.includes('youtube.com') ||
                          att.fileName.includes('youtu.be');
                        const isRemote = isNetworkUrl(att.fileName);

                        return (
                          <div
                            key={att.id}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded-[4px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] text-[10px] font-mono"
                          >
                            <span className="flex items-center gap-1.5 min-w-0 text-[var(--text-primary)] truncate">
                              {isStream ? (
                                <span className="flex items-center gap-1 shrink-0">
                                  <Radio className="w-3 h-3 text-[var(--status-clear)] shrink-0 animate-pulse" />
                                  <span className="px-1 py-0.2 rounded-[2px] bg-[var(--status-clear)]/20 border border-[var(--status-clear)]/40 text-[var(--status-clear)] text-[8px] font-mono font-bold leading-none">
                                    LIVE
                                  </span>
                                </span>
                              ) : att.mediaType === 'video' ? (
                                <Film className="w-3 h-3 text-[var(--accent-cyan)] shrink-0" />
                              ) : (
                                <Camera className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
                              )}
                              <span className="truncate">{att.fileName}</span>
                            </span>

                            <div className="flex items-center gap-1 shrink-0">
                              {isRemote && (
                                <a
                                  href={att.fileName}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={t('drawing.openStreamExternal')}
                                  aria-label={t('drawing.openStreamExternal')}
                                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5 cursor-pointer"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateFeature(selectedObject.id, {
                                    attachments: (selectedObject.attachments ?? []).filter(
                                      (a) => a.id !== att.id
                                    ),
                                  })
                                }
                                className="text-[var(--text-muted)] hover:text-[var(--status-blocked)] p-0.5 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-[var(--text-muted)]">
                {t('drawing.selectedReadonlyHint')}
              </p>
            )}
          </section>
        )}
      </div>
    </PanelFrame>
  );
}
