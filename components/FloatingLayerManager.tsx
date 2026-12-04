'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  Download,
  Eye,
  EyeOff,
  Film,
  Frame,
  Hexagon,
  Lock,
  MapPin,
  Minus,
  Pencil,
  PenTool,
  Plus,
  Radio,
  Redo2,
  RotateCcw,
  Shield,
  Spline,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { resolveFeatureRenderColor } from '@/lib/drawing/drawingTypes';
import {
  buildDynamicLayerLocation,
  getLayerEditPermission,
  getLayerSyncDirection,
  resolveLayerRelativePath,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import { findSymbolById, type SymbolPack } from '@/lib/symbols/symbolRegistry';
import { useTheme } from '@/lib/theme';
import type {
  MapObject,
  OperationManifest,
  OperatorIdentity,
  VectorLayer,
  WorkspaceMode,
} from '@/lib/types/domain';
import { SymbolGlyph } from './drawing/SymbolGlyph';

interface FloatingLayerManagerProps {
  layers: VectorLayer[];
  activeLayerId: string;
  editingLayerId: string | null;
  objects: MapObject[];
  selectedObjectId: string | null;
  hiddenFeatureIds: Set<string>;
  customSymbolPacks?: SymbolPack[];
  canUndo?: boolean;
  canRedo?: boolean;
  workspaceMode: WorkspaceMode;
  operatorIdentity: OperatorIdentity;
  operationManifest: OperationManifest;
  onClose: () => void;
  onSelectActiveLayer: (layerId: string) => void;
  onToggleVisibility: (layerId: string) => void;
  onToggleFeatureVisibility: (objectId: string) => void;
  onSelectAndFocusFeature: (obj: MapObject) => void;
  onStartEditLayer: (layerId: string) => void;
  onCommitEditLayer: () => void;
  onDiscardEditLayer: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onCreateLayer: (name: string, layerCat: string) => void;
  onImportGeoJson: (raw: string, fileName: string) => { ok: boolean };
  onExportLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => { ok: boolean };
  onDeleteFeature?: (objectId: string) => void;
}

const CUSTOM_LAYER_CAT_VALUE = '__custom__';

function renderFeatureOutlinerIcon(
  obj: MapObject,
  customSymbolPacks: SymbolPack[],
  basemapMode: 'osm' | 'dark'
): React.ReactNode {
  const fType = obj.horizonFeatureType;
  const hasExplicitColor = Boolean(obj.horizonStyle?.color);
  const resolvedColor = hasExplicitColor
    ? resolveFeatureRenderColor(obj, basemapMode)
    : undefined;

  if (fType === 'point_symbol') {
    const sym = findSymbolById(obj.horizonStyle?.symbolId, customSymbolPacks);
    return (
      <SymbolGlyph
        symbol={sym}
        size={14}
        color={resolvedColor ?? 'currentColor'}
      />
    );
  }
  if (fType === 'text_annotation') {
    return (
      <Type
        className={`w-3.5 h-3.5 shrink-0 ${resolvedColor ? '' : 'text-[var(--text-secondary)]'}`}
        style={resolvedColor ? { color: resolvedColor } : undefined}
      />
    );
  }
  if (fType === 'media_frame') {
    return (
      <Frame
        className={`w-3.5 h-3.5 shrink-0 ${resolvedColor ? '' : 'text-[var(--accent-cyan)]'}`}
        style={resolvedColor ? { color: resolvedColor } : undefined}
      />
    );
  }
  if (fType === 'vector_drawing') {
    const shape = obj.horizonStyle?.shapeType;
    const iconClass = `w-3.5 h-3.5 shrink-0 ${resolvedColor ? '' : 'text-[var(--text-secondary)]'}`;
    const iconStyle = resolvedColor ? { color: resolvedColor } : undefined;
    if (shape === 'rectangle') {
      return <Square className={iconClass} style={iconStyle} />;
    }
    if (shape === 'circle') {
      return <Circle className={iconClass} style={iconStyle} />;
    }
    if (shape === 'polygon') {
      return <Hexagon className={iconClass} style={iconStyle} />;
    }
    if (shape === 'curved_arrow') {
      return <Spline className={iconClass} style={iconStyle} />;
    }
    if (shape === 'arrow') {
      return <ArrowUpRight className={iconClass} style={iconStyle} />;
    }
    if (shape === 'line') {
      return <Minus className={iconClass} style={iconStyle} />;
    }
    return <PenTool className={iconClass} style={iconStyle} />;
  }
  return <MapPin className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />;
}

export function FloatingLayerManager({
  layers,
  activeLayerId,
  editingLayerId,
  objects,
  selectedObjectId,
  hiddenFeatureIds,
  customSymbolPacks = [],
  canUndo = false,
  canRedo = false,
  workspaceMode,
  operatorIdentity,
  operationManifest,
  onClose,
  onSelectActiveLayer,
  onToggleVisibility,
  onToggleFeatureVisibility,
  onSelectAndFocusFeature,
  onStartEditLayer,
  onCommitEditLayer,
  onDiscardEditLayer,
  onUndo,
  onRedo,
  onCreateLayer,
  onImportGeoJson,
  onExportLayer,
  onDeleteLayer,
  onDeleteFeature,
}: FloatingLayerManagerProps) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const surfaceBasemapMode: 'osm' | 'dark' = theme === 'dark' ? 'dark' : 'osm';
  const userOpTeam = useMemo(
    () => resolveOperatorOpTeam(operationManifest, operatorIdentity.opTeamId, workspaceMode),
    [operationManifest, operatorIdentity.opTeamId, workspaceMode]
  );
  const layerCatOptions = useMemo(
    () =>
      userOpTeam.allowedLayerCats.length > 0
        ? userOpTeam.allowedLayerCats
        : operationManifest.layerCats,
    [operationManifest.layerCats, userOpTeam.allowedLayerCats]
  );

  const [selectedLayerCat, setSelectedLayerCat] = useState(
    layerCatOptions[0] ?? 'obserwacja'
  );
  const [customLayerCat, setCustomLayerCat] = useState('');
  const [newLayerName, setNewLayerName] = useState('');
  const [feedback, setFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [expandedLayerOverrides, setExpandedLayerOverrides] = useState<
    Record<string, boolean>
  >({});
  const [expandedFeatureAttachments, setExpandedFeatureAttachments] = useState<
    Record<string, boolean>
  >({});
  const [readonlySectionOpen, setReadonlySectionOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isCustomCatMode = selectedLayerCat === CUSTOM_LAYER_CAT_VALUE;
  const activeSelectValue =
    isCustomCatMode || layerCatOptions.includes(selectedLayerCat)
      ? selectedLayerCat
      : (layerCatOptions[0] ?? 'obserwacja');
  const effectiveLayerCat = isCustomCatMode
    ? customLayerCat.trim()
    : activeSelectValue;

  const existingPaths = useMemo(
    () =>
      new Set(
        layers.map((l) => resolveLayerRelativePath(l, operationManifest))
      ),
    [layers, operationManifest]
  );

  const previewTarget = useMemo(() => {
    const catForPreview =
      effectiveLayerCat || layerCatOptions[0] || 'obserwacja';
    return buildDynamicLayerLocation({
      manifest: operationManifest,
      identity: operatorIdentity,
      layerCatInput: catForPreview,
      existingRelativePaths: existingPaths,
      workspaceMode,
    });
  }, [
    effectiveLayerCat,
    existingPaths,
    layerCatOptions,
    operationManifest,
    operatorIdentity,
    workspaceMode,
  ]);

  const { editableLayers, readonlyLayers } = useMemo(() => {
    const editable: VectorLayer[] = [];
    const readonly: VectorLayer[] = [];
    for (const layer of layers) {
      const perm = getLayerEditPermission(
        layer,
        operatorIdentity.uid,
        workspaceMode
      );
      if (perm.editable) {
        editable.push(layer);
      } else {
        readonly.push(layer);
      }
    }
    return { editableLayers: editable, readonlyLayers: readonly };
  }, [layers, operatorIdentity.uid, workspaceMode]);

  const objectsByLayer = useMemo(() => {
    const map = new Map<string, MapObject[]>();
    for (const obj of objects) {
      const list = map.get(obj.layerId);
      if (list) {
        list.push(obj);
      } else {
        map.set(obj.layerId, [obj]);
      }
    }
    return map;
  }, [objects]);

  const isLayerExpanded = (layer: VectorLayer, isEditable: boolean) => {
    if (layer.id in expandedLayerOverrides) {
      return expandedLayerOverrides[layer.id];
    }
    return isEditable && (layer.id === activeLayerId || layer.id === editingLayerId);
  };

  const toggleLayerExpand = (layerId: string, current: boolean) => {
    setExpandedLayerOverrides((prev) => ({ ...prev, [layerId]: !current }));
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveLayerCat) return;
    const displayName =
      newLayerName.trim() || `${userOpTeam.name} · ${effectiveLayerCat}`;
    onCreateLayer(displayName, effectiveLayerCat);
    setNewLayerName('');
    if (isCustomCatMode) {
      setCustomLayerCat('');
      setSelectedLayerCat(layerCatOptions[0] ?? 'obserwacja');
    }
    setFeedback(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const res = onImportGeoJson(raw, file.name);
      setFeedback({
        kind: res.ok ? 'success' : 'error',
        text: res.ok ? t('layers.importSuccess') : t('layers.importError'),
      });
    } catch {
      setFeedback({ kind: 'error', text: t('layers.importError') });
    } finally {
      e.target.value = '';
    }
  };

  const actionBtnClass =
    'min-w-[40px] min-h-[40px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] border flex items-center justify-center transition-colors cursor-pointer shrink-0';

  const renderLayerCard = (layer: VectorLayer) => {
    const isActive = layer.id === activeLayerId;
    const isEditingThis = layer.id === editingLayerId;
    const anotherEditing = editingLayerId !== null && !isEditingThis;
    const layerObjs = objectsByLayer.get(layer.id) ?? [];
    const perm = getLayerEditPermission(
      layer,
      operatorIdentity.uid,
      workspaceMode
    );
    const syncDir = getLayerSyncDirection(
      layer,
      operationManifest,
      operatorIdentity,
      workspaceMode
    );
    const relPath = resolveLayerRelativePath(layer, operationManifest);
    const expanded = isLayerExpanded(layer, perm.editable);

    return (
      <div
        key={layer.id}
        className={`p-3 space-y-2 transition-colors ${
          isEditingThis
            ? 'bg-[var(--canvas-bg)] ring-1 ring-inset ring-[var(--status-clear)]'
            : isActive
              ? 'bg-[var(--canvas-bg)]'
              : ''
        }`}
      >
        {/* Collection Header Row (Blender Outliner Style) */}
        <div className="flex items-start gap-1.5">
          <button
            type="button"
            onClick={() => toggleLayerExpand(layer.id, expanded)}
            aria-expanded={expanded}
            aria-label={layer.name}
            className="min-w-[32px] min-h-[32px] md:min-w-0 md:min-h-0 md:w-6 md:h-6 mt-0.5 rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
          >
            {expanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectActiveLayer(layer.id)}
            title={isActive ? t('layers.activeTag') : t('layers.setActiveBtn')}
            className="min-w-0 flex-1 text-left cursor-pointer group"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              {layer.immutable ? (
                <Shield className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
              ) : (
                !isEditingThis &&
                (layer.locked || !perm.editable) && (
                  <Lock className="w-3 h-3 text-[var(--text-subtle)] shrink-0" />
                )
              )}
              <span
                className={`text-[13px] truncate ${
                  isActive || isEditingThis
                    ? 'font-medium text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                }`}
              >
                {layer.name}
              </span>
            </div>
            <div className="text-[11px] font-mono text-[var(--text-muted)] flex flex-wrap items-center gap-1.5 mt-0.5">
              <span className="tabular-nums">
                {layerObjs.length} {t('layers.objectsCount')}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[190px]">{relPath}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate max-w-[120px] text-[var(--text-secondary)]">
                {layer.author.displayName}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t('layers.revisionPrefix')}
                {layer.revision}
              </span>
              {perm.reason === 'immutable_hq' ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--text-muted)]">
                    {t('layers.hqImmutableBadge')}
                  </span>
                </>
              ) : perm.reason === 'not_owner' ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--text-muted)]">
                    {t('layers.foreignReadonlyBadge')}
                  </span>
                </>
              ) : (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      syncDir === 'upload'
                        ? 'text-[var(--status-clear)]'
                        : 'text-[var(--text-muted)]'
                    }
                  >
                    {syncDir === 'upload'
                      ? t('layers.syncUploadBadge')
                      : t('layers.syncDownloadBadge')}
                  </span>
                </>
              )}
              {isEditingThis && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[var(--status-clear)] font-medium">
                    {t('layers.draftShort')}
                  </span>
                </>
              )}
              {!layer.visible && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{t('layers.hiddenShort')}</span>
                </>
              )}
            </div>
          </button>
        </div>

        {/* Layer Action Row */}
        {isEditingThis && perm.editable ? (
          <div className="flex flex-wrap items-center gap-1.5 pl-7">
            <button
              type="button"
              onClick={onCommitEditLayer}
              className="flex-1 min-h-[40px] md:min-h-[30px] px-2.5 py-1 rounded-[6px] bg-[var(--status-clear)] text-[var(--accent-primary-fg)] text-[11px] font-mono font-medium flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{t('layers.commitEditBtn')}</span>
            </button>
            {onUndo && (
              <button
                type="button"
                disabled={!canUndo}
                onClick={onUndo}
                title={t('drawing.undoBtn')}
                aria-label={t('drawing.undoBtn')}
                className="min-w-[40px] min-h-[40px] md:min-w-[30px] md:min-h-[30px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            )}
            {onRedo && (
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title={t('drawing.redoBtn')}
                aria-label={t('drawing.redoBtn')}
                className="min-w-[40px] min-h-[40px] md:min-w-[30px] md:min-h-[30px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onDiscardEditLayer}
              title={t('layers.discardEditBtn')}
              className="min-h-[40px] md:min-h-[30px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{t('layers.discardEditBtn')}</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-1.5 pl-7">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onSelectActiveLayer(layer.id)}
                className={`min-h-[40px] md:min-h-0 px-2.5 py-1 rounded-[6px] border text-[11px] font-mono flex items-center gap-1 transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                }`}
              >
                <Check className="w-3 h-3" />
                <span>
                  {isActive ? t('layers.activeTag') : t('layers.setActiveBtn')}
                </span>
              </button>

              {perm.editable && (
                <button
                  type="button"
                  disabled={anotherEditing}
                  onClick={() => onStartEditLayer(layer.id)}
                  title={
                    anotherEditing
                      ? t('layers.otherLayerEditingNotice')
                      : t('layers.editLayerBtn')
                  }
                  className="min-h-[40px] md:min-h-0 px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>{t('layers.editLayerBtn')}</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onToggleVisibility(layer.id)}
                title={
                  layer.visible ? t('layers.hideLayer') : t('layers.showLayer')
                }
                aria-label={
                  layer.visible ? t('layers.hideLayer') : t('layers.showLayer')
                }
                aria-pressed={layer.visible}
                className={`${actionBtnClass} ${
                  layer.visible
                    ? 'bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                    : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {layer.visible ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onExportLayer(layer.id)}
                title={t('layers.exportLayer')}
                aria-label={t('layers.exportLayer')}
                className={`${actionBtnClass} bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]`}
              >
                <Download className="w-3.5 h-3.5" />
              </button>

              {perm.editable && (
                <button
                  type="button"
                  disabled={anotherEditing}
                  onClick={() => {
                    const res = onDeleteLayer(layer.id);
                    if (!res.ok) {
                      setFeedback({
                        kind: 'error',
                        text: t('layers.cannotDeleteLast'),
                      });
                    } else {
                      setFeedback(null);
                    }
                  }}
                  title={t('layers.deleteLayer')}
                  aria-label={t('layers.deleteLayer')}
                  className={`${actionBtnClass} bg-[var(--surface-primary)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--status-blocked)] hover:border-[var(--status-blocked)]/50 disabled:opacity-40`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Blender Outliner Child Tree: Elements inside this GeoJSON Collection */}
        {expanded && (
          <div className="ml-4 pl-2.5 border-l border-[var(--border-subtle)] space-y-1 pt-1">
            {layerObjs.length === 0 ? (
              <div className="py-1 text-[11px] font-mono text-[var(--text-subtle)]">
                {t('layers.emptyLayerElements')}
              </div>
            ) : (
              layerObjs.map((obj) => {
                const isObjSelected = obj.id === selectedObjectId;
                const isObjHidden = hiddenFeatureIds.has(obj.id);
                const attachments = obj.attachments ?? [];
                const attExpanded =
                  attachments.length > 0 &&
                  Boolean(expandedFeatureAttachments[obj.id]);

                return (
                  <div key={obj.id} className="space-y-1">
                    <div
                      className={`flex items-center gap-1 rounded-[6px] px-1.5 py-0.5 transition-colors ${
                        isObjSelected
                          ? 'bg-[var(--surface-hover)] ring-1 ring-[var(--border-strong)]'
                          : 'hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      {attachments.length > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedFeatureAttachments((prev) => ({
                              ...prev,
                              [obj.id]: !attExpanded,
                            }))
                          }
                          aria-expanded={attExpanded}
                          className="w-6 h-6 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                        >
                          {attExpanded ? (
                            <ChevronDown className="w-3 h-3" />
                          ) : (
                            <ChevronRight className="w-3 h-3" />
                          )}
                        </button>
                      ) : (
                        <span className="w-2 shrink-0" aria-hidden="true" />
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectAndFocusFeature(obj)}
                        title={t('layers.focusFeature')}
                        className={`flex-1 min-w-0 min-h-[36px] md:min-h-[28px] flex items-center gap-1.5 text-left cursor-pointer ${
                          isObjHidden ? 'opacity-45' : ''
                        }`}
                      >
                        <span className="w-4 h-4 flex items-center justify-center shrink-0">
                          {renderFeatureOutlinerIcon(
                            obj,
                            customSymbolPacks,
                            surfaceBasemapMode
                          )}
                        </span>
                        <span className="text-xs text-[var(--text-primary)] truncate">
                          {obj.horizonStyle?.textContent ?? obj.name}
                        </span>
                        {attachments.length > 0 && (
                          <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                            · {attachments.length}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleFeatureVisibility(obj.id)}
                        title={
                          isObjHidden
                            ? t('layers.showFeature')
                            : t('layers.hideFeature')
                        }
                        aria-label={
                          isObjHidden
                            ? t('layers.showFeature')
                            : t('layers.hideFeature')
                        }
                        aria-pressed={!isObjHidden}
                        className="min-w-[36px] min-h-[36px] md:min-w-[26px] md:min-h-[26px] rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                      >
                        {isObjHidden ? (
                          <EyeOff className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isEditingThis && onDeleteFeature && (
                        <button
                          type="button"
                          onClick={() => onDeleteFeature(obj.id)}
                          title={t('layers.deleteFeature')}
                          aria-label={t('layers.deleteFeature')}
                          className="min-w-[36px] min-h-[36px] md:min-w-[26px] md:min-h-[26px] rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {attExpanded && (
                      <div className="ml-6 pl-2 border-l border-[var(--border-subtle)] space-y-0.5">
                        {attachments.map((att) => (
                          <div
                            key={att.id}
                            className="flex items-center gap-1.5 py-0.5 text-[10px] font-mono text-[var(--text-muted)] truncate"
                          >
                            {att.mediaType === 'stream' ? (
                              <Radio className="w-3 h-3 text-[var(--status-clear)] shrink-0 animate-pulse" />
                            ) : att.mediaType === 'video' ? (
                              <Film className="w-3 h-3 text-[var(--accent-cyan)] shrink-0" />
                            ) : (
                              <Camera className="w-3 h-3 shrink-0" />
                            )}
                            <span className="truncate">{att.fileName}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label={t('layers.title')}
      data-panel-id="floating_layer_manager"
      className="absolute top-3 left-3 z-20 w-[385px] max-w-[calc(100%-24px)] max-h-[calc(100%-24px)] bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden"
    >
      {/* Header */}
      <header className="shrink-0 px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-[family-name:var(--font-display)] text-[12px] font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] truncate">
            {t('layers.title')}
          </div>
          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
            {userOpTeam.name} · {editableLayers.length}/{layers.length}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          title={t('app.closeLabel')}
          aria-label={t('app.closeLabel')}
          className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* Create & Import Controls */}
      <div className="shrink-0 p-3 border-b border-[var(--border-subtle)] space-y-2 bg-[var(--surface-primary)]">
        <form onSubmit={handleCreate} className="space-y-2">
          <div className="grid grid-cols-1 gap-1.5">
            <div className="grid grid-cols-[148px_1fr] gap-1.5">
              <select
                value={activeSelectValue}
                onChange={(e) => setSelectedLayerCat(e.target.value)}
                aria-label={t('layers.categoryLabel')}
                className="min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2 py-1.5 text-xs font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
              >
                {layerCatOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={CUSTOM_LAYER_CAT_VALUE}>
                  {t('layers.customLayerCatOption')}
                </option>
              </select>
              <input
                type="text"
                value={newLayerName}
                onChange={(e) => setNewLayerName(e.target.value)}
                placeholder={t('layers.layerNameOptionalPlaceholder')}
                className="min-w-0 min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] px-2.5 py-1.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--border-strong)]"
              />
            </div>

            {isCustomCatMode && (
              <input
                type="text"
                required
                value={customLayerCat}
                onChange={(e) => setCustomLayerCat(e.target.value)}
                placeholder={t('layers.customLayerCatPlaceholder')}
                className="w-full min-h-[40px] md:min-h-0 bg-[var(--canvas-bg)] border border-[var(--border-strong)] rounded-[6px] px-2.5 py-1.5 text-xs font-mono text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--text-primary)]"
              />
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1 text-[10px] font-mono text-[var(--text-muted)] truncate">
              {t('layers.pathPreviewLabel')}:{' '}
              <span className="text-[var(--text-primary)]">
                {previewTarget.relativePath}
              </span>
            </div>
            <button
              type="submit"
              disabled={isCustomCatMode && !customLayerCat.trim()}
              className="min-h-[40px] md:min-h-0 flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-45 text-[var(--accent-primary-fg)] text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('layers.createBtn')}</span>
            </button>
          </div>
        </form>

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[40px] md:min-h-0 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('layers.importBtn')}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".geojson,.json,application/geo+json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {feedback && (
          <div
            className={`text-[11px] font-mono ${
              feedback.kind === 'error'
                ? 'text-[var(--status-blocked)]'
                : 'text-[var(--status-clear)]'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>

      {/* Blender-style Outliner Tree: Editable Collections Top + Read-only Accordion Bottom */}
      <div className="flex-1 min-h-0 overflow-y-auto bg-[var(--surface-primary)]">
        {/* Editable User Layers */}
        <div className="px-3 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
          <span>{t('layers.editableSectionTitle')}</span>
          <span className="tabular-nums">{editableLayers.length}</span>
        </div>

        {editableLayers.length === 0 ? (
          <div className="px-3 py-3 text-xs text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
            {t('layers.hqImmutableNotice')}
          </div>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {editableLayers.map((layer) => renderLayerCard(layer))}
          </div>
        )}

        {/* Read-only / HQ / Foreign Layers Accordion (Collapsed by Default) */}
        {readonlyLayers.length > 0 && (
          <div className="border-t border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setReadonlySectionOpen((prev) => !prev)}
              aria-expanded={readonlySectionOpen}
              className="w-full min-h-[42px] md:min-h-[34px] px-3 py-1.5 bg-[var(--canvas-bg)] hover:bg-[var(--surface-hover)] flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] cursor-pointer transition-colors"
            >
              <span className="flex items-center gap-1.5 truncate">
                {readonlySectionOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate">{t('layers.readonlySectionTitle')}</span>
              </span>
              <span className="tabular-nums shrink-0">{readonlyLayers.length}</span>
            </button>

            {readonlySectionOpen && (
              <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                {readonlyLayers.map((layer) => renderLayerCard(layer))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
