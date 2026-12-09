'use client';

import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  ExternalLink,
  Film,
  ImagePlus,
  Lock,
  Pencil,
  Plus,
  Radio,
  Trash2,
  Tv,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  resolveFeatureRenderColor,
  type DrawingToolId,
} from '@/lib/drawing/drawingTypes';
import { putLocalMediaFile } from '@/lib/media/localMediaStore';
import {
  isNetworkUrl,
  STREAM_PRESETS,
  type StreamPreset,
} from '@/lib/media/streamEmbedHelper';
import {
  getLayerEditPermission,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import { useAppStore } from '@/lib/store/appStore';
import {
  findSymbolById,
  getAllSymbolPacks,
  getSymbolLabel,
  getSymbolPackName,
  mapObjectKindToDefaultSymbolId,
} from '@/lib/symbols/symbolRegistry';
import type {
  PhotoAttachmentRef,
  TextSizePreset,
} from '@/lib/types/domain';
import { ColorSwatchPicker } from '@/ui/ColorSwatchPicker';
import { MapInspectorCard } from '@/ui/MapInspectorCard';
import { ScaleModeToggle } from '@/ui/ScaleModeToggle';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { StatusNotice } from '@/ui/StatusNotice';
import { SymbolGlyph } from '@/ui/SymbolGlyph';
import { useDrawingStore } from './useDrawingStore';

const LINE_TOOLS = new Set<DrawingToolId>([
  'freehand',
  'line',
  'arrow',
  'curved_arrow',
]);

const SHAPE_TOOLS = new Set<DrawingToolId>([
  'rectangle',
  'circle',
  'polygon',
  'media_frame',
]);

export function DrawingFloatingDock() {
  const { t, locale } = useI18n();
  const mediaInputRef = useRef<HTMLInputElement | null>(null);
  const [activeSymbolPackId, setActiveSymbolPackId] = useState<string>('');
  const [mediaFileNameDraft, setMediaFileNameDraft] = useState('');
  const [mediaTypeDraft, setMediaTypeDraft] = useState<'photo' | 'video' | 'stream'>('photo');
  const [showStreamPresets, setShowStreamPresets] = useState(false);

  const activeTool = useDrawingStore((s) => s.activeTool);
  const drawingBarOpen = useDrawingStore((s) => s.drawingBarOpen);
  const draftStyle = useDrawingStore((s) => s.draftStyle);
  const customSymbolPacks = useDrawingStore((s) => s.customSymbolPacks);
  const updateDraftStyle = useDrawingStore((s) => s.updateDraftStyle);

  const objects = useAppStore((s) => s.objects);
  const layers = useAppStore((s) => s.layers);
  const selectedObjectId = useAppStore((s) => s.selectedObjectId);
  const editingLayerId = useAppStore((s) => s.editingLayerId);
  const workspaceMode = useAppStore((s) => s.workspaceMode);
  const operatorIdentity = useAppStore((s) => s.operatorIdentity);
  const operationManifest = useAppStore((s) => s.operationManifest);
  const workspaceCommands = useAppStore((s) => s.workspaceCommands);
  const setSelectedObjectId = useAppStore((s) => s.setSelectedObjectId);
  const activeInspectorOwner = useAppStore((s) => s.activeInspectorOwner);
  const basemapMode = useAppStore((s) => s.mapContext.basemapMode);

  const selectedObject = useMemo(
    () => objects.find((o) => o.id === selectedObjectId) ?? null,
    [objects, selectedObjectId]
  );

  const canUnlockSelectedLayer = useMemo(() => {
    if (!selectedObject || editingLayerId !== null) return false;
    const targetLayer = layers.find((l) => l.id === selectedObject.layerId);
    if (!targetLayer) return false;
    return getLayerEditPermission(
      targetLayer,
      operatorIdentity.uid,
      workspaceMode
    ).editable;
  }, [editingLayerId, layers, operatorIdentity.uid, selectedObject, workspaceMode]);

  const allPacks = useMemo(
    () => getAllSymbolPacks(customSymbolPacks),
    [customSymbolPacks]
  );

  const userOpTeam = useMemo(
    () =>
      resolveOperatorOpTeam(
        operationManifest,
        operatorIdentity.opTeamId,
        workspaceMode
      ),
    [operationManifest, operatorIdentity.opTeamId, workspaceMode]
  );

  const selectedFeatureType =
    selectedObject &&
    (!selectedObject.horizonFeatureType ||
      selectedObject.horizonFeatureType === 'map_object')
      ? 'point_symbol'
      : selectedObject?.horizonFeatureType;

  const hiddenByExternalInspector =
    activeInspectorOwner !== null &&
    activeInspectorOwner !== 'layer_object' &&
    activeInspectorOwner !== 'drawing_tool';

  const showInspector = Boolean(
    !hiddenByExternalInspector &&
      activeTool === 'select' &&
      selectedObject &&
      selectedFeatureType &&
      activeInspectorOwner === 'layer_object'
  );
  const showSymbolBar = !hiddenByExternalInspector && activeTool === 'symbol';
  const showLineStyleBar = !hiddenByExternalInspector && LINE_TOOLS.has(activeTool);
  const showShapeStyleBar = !hiddenByExternalInspector && SHAPE_TOOLS.has(activeTool);

  if (!showInspector && !showSymbolBar && !showLineStyleBar && !showShapeStyleBar) {
    return null;
  }

  const resolvedPack =
    allPacks.find((p) => p.id === activeSymbolPackId) ?? allPacks[0];

  const selectedEditable = Boolean(
    selectedObject &&
      selectedObject.layerId === editingLayerId &&
      !selectedObject.locked
  );

  const selectedResolvedColor = selectedObject
    ? resolveFeatureRenderColor(selectedObject, basemapMode)
    : draftStyle.color;

  const selectedHeaderSymbol =
    selectedObject && selectedFeatureType === 'point_symbol'
      ? findSymbolById(
          selectedObject.horizonStyle?.symbolId ??
            mapObjectKindToDefaultSymbolId(selectedObject.kind),
          customSymbolPacks
        )
      : null;

  const isToolbarVisible = drawingBarOpen || activeTool !== 'select';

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
      workspaceCommands.updateDrawingFeature(selectedObject.id, {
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
    workspaceCommands.updateDrawingFeature(selectedObject.id, {
      attachments: [...(selectedObject.attachments ?? []), newRef],
    });
    setMediaFileNameDraft('');
    setShowStreamPresets(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.16 }}
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
      className={`pointer-events-auto absolute ${
        isToolbarVisible ? 'bottom-[106px] md:bottom-[62px]' : 'bottom-14 md:bottom-3'
      } left-1/2 -translate-x-1/2 z-[22] w-[calc(100%-20px)] sm:w-auto sm:min-w-[340px] max-w-[540px]`}
    >
      {/* Mode A: Selected Feature Inspector */}
      {showInspector && selectedObject && (
        <MapInspectorCard
          badge={
            selectedHeaderSymbol ? (
              <span className="w-7 h-7 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] flex items-center justify-center">
                <SymbolGlyph
                  symbol={selectedHeaderSymbol}
                  size={18}
                  color={selectedResolvedColor}
                />
              </span>
            ) : undefined
          }
          title={selectedObject.name}
          subtitle={
            <>
              {t('drawing.selectedFeatureTitle')} ·{' '}
              {selectedObject.lat.toFixed(5)}, {selectedObject.lon.toFixed(5)} ·{' '}
              {Math.round(selectedObject.groundElevationM)} {t('map.elevationUnit')}
            </>
          }
          headerActions={
            <>
              {selectedObject.locked && (
                <span className="text-[10px] font-mono text-[var(--status-warning)] flex items-center gap-1 px-1.5">
                  <Lock className="w-3 h-3" />
                  <span>{t('layers.objectLockedLabel')}</span>
                </span>
              )}
              {selectedEditable && (
                <button
                  type="button"
                  onClick={() => workspaceCommands.deleteFeature(selectedObject.id)}
                  title={t('objects.delete')}
                  aria-label={t('objects.delete')}
                  className="min-w-[44px] min-h-[44px] md:min-w-[28px] md:min-h-[28px] rounded-[6px] border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--status-blocked)] flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </>
          }
          onClose={() => setSelectedObjectId(null)}
          closeLabel={t('app.closeLabel')}
          className="flex flex-col max-h-[44vh]"
          bodyClassName="p-3 space-y-2.5 overflow-y-auto"
        >
          {selectedEditable ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={selectedObject.name}
                  onChange={(e) =>
                    workspaceCommands.updateDrawingFeature(selectedObject.id, {
                      name: e.target.value,
                    })
                  }
                  placeholder={t('objects.name')}
                  className="w-full min-h-[44px] md:min-h-[30px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
                <input
                  type="text"
                  value={selectedObject.notesMd}
                  onChange={(e) =>
                    workspaceCommands.updateDrawingFeature(selectedObject.id, {
                      notesMd: e.target.value,
                    })
                  }
                  placeholder={t('drawing.symbolNotesOptionalPlaceholder')}
                  className="w-full min-h-[44px] md:min-h-[30px] bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1 text-xs text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
                />
              </div>

              {/* Color Swatches */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  {t('drawing.colorLabel')}
                </span>
                <ColorSwatchPicker
                  size="sm"
                  value={selectedObject.horizonStyle?.color ?? selectedResolvedColor}
                  onChange={(hex) =>
                    workspaceCommands.updateDrawingFeature(selectedObject.id, {
                      horizonStyle: {
                        ...selectedObject.horizonStyle,
                        color: hex,
                      },
                    })
                  }
                  ariaLabel={t('drawing.colorLabel')}
                />
              </div>

              {/* Vector Stroke Width */}
              {(selectedObject.horizonFeatureType === 'vector_drawing' ||
                selectedObject.horizonFeatureType === 'media_frame') && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    {t('drawing.strokeWidthLabel')}
                  </span>
                  <SegmentedControl
                    size="sm"
                    value={String(selectedObject.horizonStyle?.strokeWidth ?? 2.5)}
                    onChange={(val) =>
                      workspaceCommands.updateDrawingFeature(selectedObject.id, {
                        horizonStyle: {
                          ...selectedObject.horizonStyle,
                          strokeWidth: Number(val),
                        },
                      })
                    }
                    ariaLabel={t('drawing.strokeWidthLabel')}
                    options={[1.5, 2.5, 4, 6].map((w) => ({
                      value: String(w),
                      label: `${w}px`,
                    }))}
                  />
                </div>
              )}

              {/* Polygon Fill Toggle */}
              {selectedObject.horizonFeatureType === 'vector_drawing' &&
                selectedObject.geometryType === 'Polygon' && (() => {
                  const isFillEnabled =
                    selectedObject.horizonStyle?.fillEnabled !== false;
                  return (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        {t('drawing.fillLabel')}
                      </span>
                      <button
                        type="button"
                        aria-pressed={isFillEnabled}
                        onClick={() =>
                          workspaceCommands.updateDrawingFeature(selectedObject.id, {
                            horizonStyle: {
                              ...selectedObject.horizonStyle,
                              fillEnabled: !isFillEnabled,
                              fillOpacity:
                                selectedObject.horizonStyle?.fillOpacity ?? 0.12,
                            },
                          })
                        }
                        className={`min-h-[44px] md:min-h-[26px] px-3 rounded-[6px] border text-[10px] font-mono cursor-pointer transition-colors ${
                          isFillEnabled
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                            : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {isFillEnabled ? t('drawing.fillOn') : t('drawing.fillOff')}
                      </button>
                    </div>
                  );
                })()}

              {/* Text Size & Halo */}
              {selectedObject.horizonFeatureType === 'text_annotation' && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SegmentedControl<TextSizePreset>
                    size="sm"
                    value={selectedObject.horizonStyle?.textSize ?? 'md'}
                    onChange={(sz) =>
                      workspaceCommands.updateDrawingFeature(selectedObject.id, {
                        horizonStyle: {
                          ...selectedObject.horizonStyle,
                          textSize: sz,
                        },
                      })
                    }
                    options={(['sm', 'md', 'lg'] as TextSizePreset[]).map((sz) => ({
                      value: sz,
                      label: sz.toUpperCase(),
                    }))}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      workspaceCommands.updateDrawingFeature(selectedObject.id, {
                        horizonStyle: {
                          ...selectedObject.horizonStyle,
                          textHalo: !(
                            selectedObject.horizonStyle?.textHalo !== false
                          ),
                        },
                      })
                    }
                    className={`min-h-[44px] md:min-h-[26px] px-2.5 rounded-[6px] border text-[10px] font-mono cursor-pointer ${
                      selectedObject.horizonStyle?.textHalo !== false
                        ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                        : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                    }`}
                  >
                    {t('drawing.textHaloLabel')}
                  </button>
                </div>
              )}

              {/* Symbol Type Switcher */}
              {selectedFeatureType === 'point_symbol' && (
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] block">
                    {t('drawing.symbolTypeLabel')}
                  </span>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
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
                              workspaceCommands.updateDrawingFeature(
                                selectedObject.id,
                                {
                                  kind: sym.defaultMapKind,
                                  horizonStyle: {
                                    ...selectedObject.horizonStyle,
                                    symbolId: sym.id,
                                    packId: sym.packId,
                                  },
                                }
                              )
                            }
                            className={`min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] border flex items-center justify-center p-1 transition-colors cursor-pointer shrink-0 ${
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
                                  : selectedResolvedColor
                              }
                            />
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* Scale Mode for Symbol & Text */}
              {(selectedFeatureType === 'point_symbol' ||
                selectedFeatureType === 'text_annotation') && (
                <ScaleModeToggle
                  value={selectedObject.horizonStyle?.scaleMode ?? 'fixed_screen'}
                  onChange={(nextMode) =>
                    workspaceCommands.updateDrawingFeature(selectedObject.id, {
                      horizonStyle: {
                        ...selectedObject.horizonStyle,
                        scaleMode: nextMode,
                      },
                    })
                  }
                  fullWidth
                  size="sm"
                />
              )}

              {/* Media Attachment & Stream Linker */}
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    {t('drawing.mediaAttachmentsTitle')} (
                    {selectedObject.attachments?.length ?? 0})
                  </span>
                  <button
                    type="button"
                    onClick={() => mediaInputRef.current?.click()}
                    className="min-h-[44px] md:min-h-[26px] px-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[10px] font-mono text-[var(--text-primary)] flex items-center gap-1 cursor-pointer"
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

                {/* 3-Way Media Kind Selector */}
                <SegmentedControl<'photo' | 'video' | 'stream'>
                  size="sm"
                  fullWidth
                  value={mediaTypeDraft}
                  onChange={(val) => {
                    setMediaTypeDraft(val);
                    if (val !== 'stream') setShowStreamPresets(false);
                  }}
                  options={[
                    {
                      value: 'photo',
                      icon: <Camera className="w-3 h-3 shrink-0" />,
                      label: t('drawing.mediaTypePhoto'),
                    },
                    {
                      value: 'video',
                      icon: <Film className="w-3 h-3 shrink-0" />,
                      label: t('drawing.mediaTypeVideo'),
                    },
                    {
                      value: 'stream',
                      icon: <Radio className="w-3 h-3 shrink-0" />,
                      label: t('drawing.mediaTypeStream'),
                    },
                  ]}
                />

                  <form onSubmit={handleAddMediaPathRef} className="space-y-1.5">
                    <div className="flex items-center gap-1.5">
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
                        className="flex-1 min-w-0 min-h-[36px] md:min-h-[28px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] rounded-[6px] px-2 text-[11px] font-mono text-[var(--text-primary)]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowStreamPresets((prev) => !prev)}
                        title={t('drawing.mediaStreamPresetsBtn')}
                        aria-label={t('drawing.mediaStreamPresetsBtn')}
                        className={`min-w-[36px] min-h-[36px] md:min-w-[28px] md:min-h-[28px] rounded-[6px] border border-[var(--border-subtle)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer shrink-0 transition-colors ${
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
                                  <span className="px-1 py-0.5 rounded-[4px] bg-[var(--status-clear)]/20 border border-[var(--status-clear)]/40 text-[var(--status-clear)] text-[8px] font-mono font-bold leading-none">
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
                                  workspaceCommands.updateDrawingFeature(
                                    selectedObject.id,
                                    {
                                      attachments: (
                                        selectedObject.attachments ?? []
                                      ).filter((a) => a.id !== att.id),
                                    }
                                  )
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
            </>
          ) : (
            <div className="space-y-2">
              {selectedObject.notesMd?.trim() && (
                <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap leading-relaxed">
                  {selectedObject.notesMd}
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusNotice
                  tone={selectedObject.locked ? 'warning' : 'info'}
                  icon={selectedObject.locked ? <Lock className="w-3.5 h-3.5" /> : undefined}
                  className="flex-1 min-w-[180px]"
                >
                  {selectedObject.locked
                    ? t('layers.objectLockedNotice')
                    : t('drawing.selectedReadonlyHint')}
                </StatusNotice>
                {canUnlockSelectedLayer && !selectedObject.locked && (
                  <button
                    type="button"
                    onClick={() =>
                      workspaceCommands.startEditLayer(selectedObject.layerId)
                    }
                    className="min-h-[44px] md:min-h-[28px] px-2.5 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] text-[11px] font-mono flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{t('layers.editLayerBtn')}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </MapInspectorCard>
      )}

      {/* Mode B: Horizontal Symbol Tool Dock */}
      {!showInspector && showSymbolBar && resolvedPack && (
        <div className="p-2.5 space-y-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 backdrop-blur-md shadow-[var(--shadow-popover)]">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {/* Pack selector chips */}
            <div className="flex items-center gap-1 overflow-x-auto max-w-full">
              {allPacks.map((pack) => {
                const isActivePack = pack.id === resolvedPack.id;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setActiveSymbolPackId(pack.id)}
                    className={`min-h-[36px] md:min-h-[24px] px-2 rounded-[6px] border text-[10px] font-mono whitespace-nowrap cursor-pointer ${
                      isActivePack
                        ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                        : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {getSymbolPackName(pack, locale)} · {pack.symbols.length}
                  </button>
                );
              })}
            </div>

            {/* Color & Scale */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <ColorSwatchPicker
                size="sm"
                value={draftStyle.color}
                onChange={(hex) => updateDraftStyle({ color: hex })}
                ariaLabel={t('drawing.colorLabel')}
              />
              <ScaleModeToggle
                value={draftStyle.symbolScaleMode}
                onChange={(mode) => updateDraftStyle({ symbolScaleMode: mode })}
                compactLabels
                size="sm"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {resolvedPack.symbols.map((sym) => {
              const active = draftStyle.activeSymbolId === sym.id;
              const label = getSymbolLabel(sym, locale);
              return (
                <button
                  key={sym.id}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={active}
                  onClick={() => updateDraftStyle({ activeSymbolId: sym.id })}
                  className={`min-w-[44px] min-h-[44px] md:min-w-[38px] md:min-h-[38px] rounded-[6px] border flex items-center justify-center p-1.5 transition-colors cursor-pointer shrink-0 ${
                    active
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                  }`}
                >
                  <SymbolGlyph
                    symbol={sym}
                    size={20}
                    color={active ? 'var(--accent-primary-fg)' : draftStyle.color}
                  />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Mode C & D: Line or Shape Tool Style Dock */}
      {!showInspector && (showLineStyleBar || showShapeStyleBar) && (
        <div className="p-2.5 space-y-2 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 backdrop-blur-md shadow-[var(--shadow-popover)]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ColorSwatchPicker
              size="sm"
              value={draftStyle.color}
              onChange={(hex) => updateDraftStyle({ color: hex })}
              ariaLabel={t('drawing.colorLabel')}
            />

            <SegmentedControl
              size="sm"
              value={String(draftStyle.strokeWidth)}
              onChange={(val) => updateDraftStyle({ strokeWidth: Number(val) })}
              ariaLabel={t('drawing.strokeWidthLabel')}
              options={[1.5, 2.5, 4, 6].map((w) => ({
                value: String(w),
                label: String(w),
              }))}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <SegmentedControl<'sketch' | 'technical'>
              size="sm"
              value={draftStyle.roughness > 0 ? 'sketch' : 'technical'}
              onChange={(val) =>
                updateDraftStyle({ roughness: val === 'sketch' ? 1 : 0 })
              }
              options={[
                { value: 'sketch', label: t('drawing.sketchExcalidraw') },
                { value: 'technical', label: t('drawing.sketchTechnical') },
              ]}
            />

            <div className="flex flex-wrap items-center gap-1.5">
              <SegmentedControl<'solid' | 'dashed' | 'dotted'>
                size="sm"
                value={draftStyle.lineDash}
                onChange={(dash) => updateDraftStyle({ lineDash: dash })}
                options={(['solid', 'dashed', 'dotted'] as const).map((dash) => ({
                  value: dash,
                  label: t(`drawing.dash_${dash}`),
                }))}
              />

              {showShapeStyleBar && activeTool !== 'media_frame' && (
                <button
                  type="button"
                  aria-pressed={draftStyle.fillEnabled}
                  onClick={() =>
                    updateDraftStyle({ fillEnabled: !draftStyle.fillEnabled })
                  }
                  className={`min-h-[44px] md:min-h-[28px] px-2.5 rounded-[6px] border text-[10px] font-mono cursor-pointer transition-colors ${
                    draftStyle.fillEnabled
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {draftStyle.fillEnabled
                    ? `${t('drawing.fillLabel')}: ${t('drawing.fillOn')}`
                    : `${t('drawing.fillLabel')}: ${t('drawing.fillOff')}`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
