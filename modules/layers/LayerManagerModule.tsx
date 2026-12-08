'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookmarkPlus,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  Download,
  Eye,
  EyeOff,
  Film,
  Folder,
  FolderOpen,
  FolderPlus,
  Frame,
  GripVertical,
  Hexagon,
  Lock,
  MapPin,
  Minus,
  MoreVertical,
  Pencil,
  PenTool,
  Plus,
  Radio,
  Redo2,
  RotateCcw,
  Shield,
  Spline,
  Square,
  Star,
  Trash2,
  Type,
  Undo2,
  Unlink,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { updateUiLayoutPreferences } from '@/lib/adapters/uiLayoutStorage';
import { resolveFeatureRenderColor } from '@/lib/drawing/drawingTypes';
import { useI18n } from '@/lib/i18n';
import {
  buildDynamicLayerLocation,
  getLayerEditPermission,
  getLayerSyncDirection,
  resolveLayerRelativePath,
  resolveOperatorOpTeam,
} from '@/lib/operation/operationManifest';
import {
  findSymbolById,
  mapObjectKindToDefaultSymbolId,
  type SymbolPack,
} from '@/lib/symbols/symbolRegistry';
import { useTheme } from '@/lib/theme';
import type {
  HorizonObjectGroup,
  MapObject,
  VectorLayer,
} from '@/lib/types/domain';
import { SymbolGlyph } from '@/ui/SymbolGlyph';
import { useLayersModule } from './useLayersStore';

const CUSTOM_LAYER_CAT_VALUE = '__custom__';

type LayerOutlinerEntry =
  | { kind: 'object'; obj: MapObject }
  | { kind: 'group'; group: HorizonObjectGroup; members: MapObject[] };

interface DragReorderState {
  layerId: string;
  dragKind: 'object' | 'group';
  dragId: string;
  targetKind: 'object' | 'group' | null;
  targetId: string | null;
  position: 'before' | 'after' | 'into_group' | null;
}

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

  if (!fType || fType === 'map_object' || fType === 'point_symbol') {
    const symbolId =
      obj.horizonStyle?.symbolId ??
      mapObjectKindToDefaultSymbolId(obj.kind);
    const sym = findSymbolById(symbolId, customSymbolPacks);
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

export function LayerManagerModule() {
  const { t } = useI18n();
  const { theme } = useTheme();
  const {
    layers,
    activeLayerId,
    editingLayerId,
    objects,
    selectedObjectId,
    hiddenFeatureIds: hiddenFeatureIdsArr,
    customSymbolPacks,
    canUndo,
    canRedo,
    workspaceMode,
    operatorIdentity,
    operationManifest,
    workspaceCommands,
    toggleFeatureVisibility,
    setMultipleFeaturesVisibility,
  } = useLayersModule();

  const hiddenFeatureIds = useMemo(
    () => new Set(hiddenFeatureIdsArr),
    [hiddenFeatureIdsArr]
  );

  const surfaceBasemapMode: 'osm' | 'dark' = theme === 'dark' ? 'dark' : 'osm';
  const userOpTeam = useMemo(
    () =>
      resolveOperatorOpTeam(
        operationManifest,
        operatorIdentity.opTeamId,
        workspaceMode
      ),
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

  // Multi-selection for object grouping (strictly NO checkboxes: Ctrl/Shift+Click or touch long-press)
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const lastClickedObjIdRef = useRef<string | null>(null);
  const touchLongPressRef = useRef<{
    timer: number | null;
    objId: string;
    startX: number;
    startY: number;
    triggered: boolean;
  } | null>(null);

  // Group UI states (local collapsed state for readonly layers + inline rename)
  const [localCollapsedGroups, setLocalCollapsedGroups] = useState<
    Record<string, boolean>
  >({});
  const [renamingGroupId, setRenamingGroupId] = useState<string | null>(null);
  const [groupNameDraft, setGroupNameDraft] = useState('');

  // Pointer vertical drag-and-drop reordering state
  const [dragReorder, setDragReorder] = useState<DragReorderState | null>(null);
  const [objectContextMenu, setObjectContextMenu] = useState<{
    obj: MapObject;
    layer: VectorLayer;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    if (!objectContextMenu) return;
    const handleWindowClick = () => setObjectContextMenu(null);
    window.addEventListener('click', handleWindowClick);
    return () => window.removeEventListener('click', handleWindowClick);
  }, [objectContextMenu]);
  const dragReorderRef = useRef<DragReorderState | null>(null);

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

  const objectsByLayerRef = useRef(objectsByLayer);
  const layersRef = useRef(layers);
  const onReorderRef = useRef(workspaceCommands.reorderLayerObjects);
  useEffect(() => {
    objectsByLayerRef.current = objectsByLayer;
    layersRef.current = layers;
    onReorderRef.current = workspaceCommands.reorderLayerObjects;
  }, [objectsByLayer, layers, workspaceCommands.reorderLayerObjects]);

  // Global pointer tracking for vertical drag-and-drop reordering
  useEffect(() => {
    const computeReorderCommit = (state: DragReorderState) => {
      const reorderFn = onReorderRef.current;
      if (!reorderFn || !state.targetId || !state.position) return;
      if (
        state.dragKind === state.targetKind &&
        state.dragId === state.targetId
      ) {
        return;
      }

      const layerObjs = objectsByLayerRef.current.get(state.layerId) ?? [];
      if (layerObjs.length === 0) return;
      const targetLayer = layersRef.current.find((l) => l.id === state.layerId);
      const validGroupIds = new Set(
        (targetLayer?.groups ?? []).map((g) => g.id)
      );

      const movingIds =
        state.dragKind === 'group'
          ? layerObjs
              .filter((o) => o.horizonGroupId === state.dragId)
              .map((o) => o.id)
          : [state.dragId];
      if (movingIds.length === 0) return;

      const movingSet = new Set(movingIds);
      const remaining = layerObjs.filter((o) => !movingSet.has(o.id));

      let insertIdx = remaining.length;
      let nextGroupPatch: Record<string, string | undefined> | undefined;

      if (state.targetKind === 'group') {
        const targetMembers = remaining.filter(
          (o) => o.horizonGroupId === state.targetId
        );
        if (state.position === 'into_group' && state.dragKind === 'object') {
          const firstIdx = remaining.findIndex(
            (o) => o.horizonGroupId === state.targetId
          );
          insertIdx = firstIdx >= 0 ? firstIdx : remaining.length;
          nextGroupPatch = { [state.dragId]: state.targetId };
        } else if (targetMembers.length > 0) {
          const firstIdx = remaining.findIndex(
            (o) => o.horizonGroupId === state.targetId
          );
          const lastIdx = firstIdx + targetMembers.length - 1;
          insertIdx = state.position === 'before' ? firstIdx : lastIdx + 1;
          if (state.dragKind === 'object') {
            nextGroupPatch = { [state.dragId]: undefined };
          }
        }
      } else if (state.targetKind === 'object') {
        const targetIdx = remaining.findIndex((o) => o.id === state.targetId);
        if (targetIdx >= 0) {
          const targetObj = remaining[targetIdx];
          insertIdx = state.position === 'before' ? targetIdx : targetIdx + 1;
          if (state.dragKind === 'object') {
            const targetGroupId =
              targetObj.horizonGroupId &&
              validGroupIds.has(targetObj.horizonGroupId)
                ? targetObj.horizonGroupId
                : undefined;
            const draggedObj = layerObjs.find((o) => o.id === state.dragId);
            if ((draggedObj?.horizonGroupId ?? undefined) !== targetGroupId) {
              nextGroupPatch = { [state.dragId]: targetGroupId };
            }
          }
        }
      }

      const nextOrderedIds = [
        ...remaining.slice(0, insertIdx).map((o) => o.id),
        ...movingIds,
        ...remaining.slice(insertIdx).map((o) => o.id),
      ];

      reorderFn(state.layerId, nextOrderedIds, nextGroupPatch);
    };

    const handleWinMove = (e: PointerEvent) => {
      const cur = dragReorderRef.current;
      if (!cur) return;

      const el = document.elementFromPoint(e.clientX, e.clientY);
      const dropEl = el?.closest(
        `[data-layer-drop-layer="${cur.layerId}"]`
      ) as HTMLElement | null;

      if (!dropEl) {
        if (cur.targetId !== null) {
          const updated: DragReorderState = {
            ...cur,
            targetKind: null,
            targetId: null,
            position: null,
          };
          dragReorderRef.current = updated;
          setDragReorder(updated);
        }
        return;
      }

      const targetKind = dropEl.dataset.layerDropKind as
        | 'object'
        | 'group'
        | undefined;
      const targetId = dropEl.dataset.layerDropId;
      if (!targetKind || !targetId) return;
      if (targetKind === cur.dragKind && targetId === cur.dragId) return;

      const rect = dropEl.getBoundingClientRect();
      const relY = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
      let position: 'before' | 'after' | 'into_group';
      if (targetKind === 'group' && cur.dragKind === 'object') {
        position = relY < 0.28 ? 'before' : relY > 0.72 ? 'after' : 'into_group';
      } else {
        position = relY < 0.5 ? 'before' : 'after';
      }

      if (
        cur.targetKind !== targetKind ||
        cur.targetId !== targetId ||
        cur.position !== position
      ) {
        const updated: DragReorderState = {
          ...cur,
          targetKind,
          targetId,
          position,
        };
        dragReorderRef.current = updated;
        setDragReorder(updated);
      }
    };

    const handleWinUp = () => {
      const cur = dragReorderRef.current;
      if (!cur) return;
      dragReorderRef.current = null;
      setDragReorder(null);
      computeReorderCommit(cur);
    };

    window.addEventListener('pointermove', handleWinMove);
    window.addEventListener('pointerup', handleWinUp);
    window.addEventListener('pointercancel', handleWinUp);
    return () => {
      window.removeEventListener('pointermove', handleWinMove);
      window.removeEventListener('pointerup', handleWinUp);
      window.removeEventListener('pointercancel', handleWinUp);
    };
  }, []);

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
    workspaceCommands.createLayer(displayName, effectiveLayerCat);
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
      const res = workspaceCommands.importLayerGeoJson(raw, file.name);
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

  const buildLayerOutlinerEntries = (
    layer: VectorLayer,
    layerObjs: MapObject[]
  ): LayerOutlinerEntry[] => {
    const groups = layer.groups ?? [];
    if (groups.length === 0) {
      return layerObjs.map((obj) => ({ kind: 'object', obj }));
    }
    const groupMap = new Map(groups.map((g) => [g.id, g]));
    const seenGroupIds = new Set<string>();
    const entries: LayerOutlinerEntry[] = [];

    for (const obj of layerObjs) {
      const gid = obj.horizonGroupId;
      if (!gid || !groupMap.has(gid)) {
        entries.push({ kind: 'object', obj });
        continue;
      }
      if (seenGroupIds.has(gid)) continue;
      seenGroupIds.add(gid);
      const members = layerObjs.filter((o) => o.horizonGroupId === gid);
      entries.push({ kind: 'group', group: groupMap.get(gid)!, members });
    }

    for (const g of groups) {
      if (!seenGroupIds.has(g.id)) {
        entries.push({ kind: 'group', group: g, members: [] });
      }
    }

    return entries;
  };

  const renderObjectRow = (
    obj: MapObject,
    layerObjs: MapObject[],
    isEditingThis: boolean,
    nested = false
  ) => {
    const isObjSelected = obj.id === selectedObjectId;
    const isMultiSelected =
      isEditingThis && multiSelectedIds.includes(obj.id);
    const isObjHidden = hiddenFeatureIds.has(obj.id);
    const isObjLocked = Boolean(obj.locked);
    const attachments = obj.attachments ?? [];
    const attExpanded =
      attachments.length > 0 && Boolean(expandedFeatureAttachments[obj.id]);

    const isDropTarget =
      dragReorder?.layerId === obj.layerId &&
      dragReorder?.targetKind === 'object' &&
      dragReorder?.targetId === obj.id;
    const dropBorderClass = isDropTarget
      ? dragReorder.position === 'before'
        ? 'border-t-2 border-[var(--accent-cyan)]'
        : 'border-b-2 border-[var(--accent-cyan)]'
      : '';

    const handleRowClick = (e: React.MouseEvent) => {
      if (touchLongPressRef.current?.triggered) {
        touchLongPressRef.current = null;
        return;
      }

      if (isEditingThis && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        lastClickedObjIdRef.current = obj.id;
        setMultiSelectedIds((prev) =>
          prev.includes(obj.id)
            ? prev.filter((id) => id !== obj.id)
            : [...prev, obj.id]
        );
        return;
      }

      if (isEditingThis && e.shiftKey && lastClickedObjIdRef.current) {
        e.preventDefault();
        const anchorIdx = layerObjs.findIndex(
          (o) => o.id === lastClickedObjIdRef.current
        );
        const curIdx = layerObjs.findIndex((o) => o.id === obj.id);
        if (anchorIdx >= 0 && curIdx >= 0) {
          const lo = Math.min(anchorIdx, curIdx);
          const hi = Math.max(anchorIdx, curIdx);
          const rangeIds = layerObjs.slice(lo, hi + 1).map((o) => o.id);
          setMultiSelectedIds((prev) => Array.from(new Set([...prev, ...rangeIds])));
          return;
        }
      }

      lastClickedObjIdRef.current = obj.id;
      workspaceCommands.focusObject(obj, { flyTo: true });
    };

    const handleTouchPointerDown = (e: React.PointerEvent) => {
      if (!isEditingThis || e.pointerType !== 'touch') return;
      const objId = obj.id;
      const startX = e.clientX;
      const startY = e.clientY;
      const timer = window.setTimeout(() => {
        if (touchLongPressRef.current?.objId !== objId) return;
        touchLongPressRef.current.triggered = true;
        setMultiSelectedIds((prev) =>
          prev.includes(objId) ? prev.filter((id) => id !== objId) : [...prev, objId]
        );
      }, 420);
      touchLongPressRef.current = {
        timer,
        objId,
        startX,
        startY,
        triggered: false,
      };
    };

    const handleTouchPointerMove = (e: React.PointerEvent) => {
      const lp = touchLongPressRef.current;
      if (!lp || lp.objId !== obj.id) return;
      if (Math.hypot(e.clientX - lp.startX, e.clientY - lp.startY) > 8) {
        if (lp.timer !== null) window.clearTimeout(lp.timer);
        touchLongPressRef.current = null;
      }
    };

    const handleTouchPointerEnd = () => {
      const lp = touchLongPressRef.current;
      if (!lp) return;
      if (lp.timer !== null) window.clearTimeout(lp.timer);
      if (!lp.triggered) {
        touchLongPressRef.current = null;
      }
    };

    return (
      <div
        key={obj.id}
        className={`space-y-1 ${nested ? 'ml-3 pl-2 border-l border-[var(--border-subtle)]' : ''}`}
      >
        <div
          data-layer-drop-layer={obj.layerId}
          data-layer-drop-kind="object"
          data-layer-drop-id={obj.id}
          onContextMenu={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const parentLayer =
              layers.find((l) => l.id === obj.layerId) ?? layers[0];
            if (parentLayer) {
              setObjectContextMenu({
                obj,
                layer: parentLayer,
                x: e.clientX,
                y: e.clientY,
              });
            }
          }}
          className={`flex items-center gap-1 rounded-[6px] px-1 py-0.5 transition-colors ${dropBorderClass} ${
            isMultiSelected
              ? 'bg-[var(--accent-cyan)]/15 ring-1 ring-[var(--accent-cyan)]'
              : isObjSelected
                ? 'bg-[var(--surface-hover)] ring-1 ring-[var(--border-strong)]'
                : 'hover:bg-[var(--surface-hover)]'
          }`}
        >
          {isEditingThis && (
            <button
              type="button"
              onPointerDown={(e) => {
                if (e.button === 2) return;
                e.stopPropagation();
                const initial: DragReorderState = {
                  layerId: obj.layerId,
                  dragKind: 'object',
                  dragId: obj.id,
                  targetKind: null,
                  targetId: null,
                  position: null,
                };
                dragReorderRef.current = initial;
                setDragReorder(initial);
              }}
              title={t('layers.dragReorderAria')}
              aria-label={t('layers.dragReorderAria')}
              className="min-w-[32px] min-h-[36px] md:min-w-[20px] md:min-h-[26px] flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing touch-none shrink-0"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </button>
          )}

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
            !isEditingThis && <span className="w-2 shrink-0" aria-hidden="true" />
          )}

          <button
            type="button"
            onClick={handleRowClick}
            onPointerDown={handleTouchPointerDown}
            onPointerMove={handleTouchPointerMove}
            onPointerUp={handleTouchPointerEnd}
            onPointerCancel={handleTouchPointerEnd}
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
            <span
              className={`text-xs truncate ${
                isObjLocked
                  ? 'text-[var(--text-muted)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              {obj.horizonStyle?.textContent ?? obj.name}
            </span>
            {attachments.length > 0 && (
              <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                · {attachments.length}
              </span>
            )}
          </button>

          {/* Per-Object Padlock (Interactive in edit mode, indicator when locked) */}
          {isEditingThis ? (
            <button
              type="button"
              onClick={() => workspaceCommands.toggleObjectLock(obj.id)}
              title={
                isObjLocked
                  ? t('layers.unlockFeatureBtn')
                  : t('layers.lockFeatureBtn')
              }
              aria-label={
                isObjLocked
                  ? t('layers.unlockFeatureBtn')
                  : t('layers.lockFeatureBtn')
              }
              aria-pressed={isObjLocked}
              className={`min-w-[36px] min-h-[36px] md:min-w-[26px] md:min-h-[26px] rounded-[4px] flex items-center justify-center cursor-pointer shrink-0 ${
                isObjLocked
                  ? 'text-[var(--status-warning)] bg-[var(--status-warning)]/10'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {isObjLocked ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Unlock className="w-3.5 h-3.5 opacity-60 hover:opacity-100" />
              )}
            </button>
          ) : (
            isObjLocked && (
              <span
                title={t('layers.objectLockedLabel')}
                className="w-6 h-6 flex items-center justify-center text-[var(--status-warning)] shrink-0"
              >
                <Lock className="w-3 h-3" />
              </span>
            )
          )}

          <button
            type="button"
            onClick={() => toggleFeatureVisibility(obj.id)}
            title={
              isObjHidden ? t('layers.showFeature') : t('layers.hideFeature')
            }
            aria-label={
              isObjHidden ? t('layers.showFeature') : t('layers.hideFeature')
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

          {isEditingThis && !isObjLocked && (
            <button
              type="button"
              onClick={() => workspaceCommands.deleteFeature(obj.id)}
              title={t('layers.deleteFeature')}
              aria-label={t('layers.deleteFeature')}
              className="min-w-[36px] min-h-[36px] md:min-w-[26px] md:min-h-[26px] rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              const parentLayer =
                layers.find((l) => l.id === obj.layerId) ?? layers[0];
              if (parentLayer) {
                setObjectContextMenu({
                  obj,
                  layer: parentLayer,
                  x: rect.right,
                  y: rect.bottom + 4,
                });
              }
            }}
            title={t('layers.objectActionsAria')}
            aria-label={t('layers.objectActionsAria')}
            className="min-w-[44px] min-h-[44px] md:min-w-[26px] md:min-h-[26px] rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
          >
            <MoreVertical className="w-3.5 h-3.5" />
          </button>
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
  };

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

    const layerObjIdsSet = new Set(layerObjs.map((o) => o.id));
    const selectedInThisLayer = isEditingThis
      ? multiSelectedIds.filter((id) => layerObjIdsSet.has(id))
      : [];
    const outlinerEntries = buildLayerOutlinerEntries(layer, layerObjs);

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
            onClick={() => workspaceCommands.selectActiveLayer(layer.id)}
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
              onClick={() => {
                setMultiSelectedIds([]);
                workspaceCommands.commitEditLayer();
              }}
              className="flex-1 min-h-[40px] md:min-h-[30px] px-2.5 py-1 rounded-[6px] bg-[var(--status-clear)] text-[var(--accent-primary-fg)] text-[11px] font-mono font-medium flex items-center justify-center gap-1.5 transition-opacity hover:opacity-90 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{t('layers.commitEditBtn')}</span>
            </button>
            <button
              type="button"
              disabled={!canUndo}
              onClick={() => workspaceCommands.undoDraft()}
              title={t('drawing.undoBtn')}
              aria-label={t('drawing.undoBtn')}
              className="min-w-[40px] min-h-[40px] md:min-w-[30px] md:min-h-[30px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={() => workspaceCommands.redoDraft()}
              title={t('drawing.redoBtn')}
              aria-label={t('drawing.redoBtn')}
              className="min-w-[40px] min-h-[40px] md:min-w-[30px] md:min-h-[30px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[var(--text-primary)] disabled:opacity-35 flex items-center justify-center cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setMultiSelectedIds([]);
                workspaceCommands.discardEditLayer();
              }}
              title={t('layers.discardEditBtn')}
              className="min-h-[40px] md:min-h-[30px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">
                {t('layers.discardEditBtn')}
              </span>
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-1.5 pl-7">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => workspaceCommands.selectActiveLayer(layer.id)}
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
                  onClick={() => {
                    setMultiSelectedIds([]);
                    workspaceCommands.startEditLayer(layer.id);
                  }}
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
                onClick={() => workspaceCommands.toggleLayerVisibility(layer.id)}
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
                onClick={() => workspaceCommands.exportLayerGeoJson(layer.id)}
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
                    const res = workspaceCommands.deleteLayer(layer.id);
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

        {/* Blender Outliner Child Tree: Groups & Elements inside GeoJSON Collection */}
        {expanded && (
          <div className="ml-4 pl-2.5 border-l border-[var(--border-subtle)] space-y-1 pt-1">
            {isEditingThis && layerObjs.length >= 2 && (
              <div className="flex items-center justify-between gap-1.5 px-1.5 py-1 rounded-[6px] bg-[var(--surface-primary)] border border-[var(--border-subtle)] text-[10px] font-mono">
                <span className="text-[var(--text-muted)] truncate">
                  {selectedInThisLayer.length > 0
                    ? `${t('layers.selectedMultiCount').replace(
                        '{count}',
                        String(selectedInThisLayer.length)
                      )}`
                    : t('layers.multiSelectHint')}
                </span>
                {selectedInThisLayer.length > 0 && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={selectedInThisLayer.length < 2}
                      onClick={() => {
                        const nextGroupNumber = (layer.groups?.length ?? 0) + 1;
                        workspaceCommands.createObjectGroup(
                          layer.id,
                          `${t('layers.defaultGroupPrefix')} ${nextGroupNumber}`,
                          selectedInThisLayer
                        );
                        setMultiSelectedIds([]);
                      }}
                      className="min-h-[28px] md:min-h-[22px] px-2 rounded-[4px] bg-[var(--accent-primary)] disabled:opacity-40 text-[var(--accent-primary-fg)] flex items-center gap-1 cursor-pointer"
                    >
                      <FolderPlus className="w-3 h-3" />
                      <span>{t('layers.groupSelectedBtn')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMultiSelectedIds([])}
                      aria-label={t('app.closeLabel')}
                      className="min-w-[24px] min-h-[24px] rounded-[4px] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            )}

            {layerObjs.length === 0 && (layer.groups?.length ?? 0) === 0 ? (
              <div className="py-1 text-[11px] font-mono text-[var(--text-subtle)]">
                {t('layers.emptyLayerElements')}
              </div>
            ) : (
              outlinerEntries.map((entry) => {
                if (entry.kind === 'object') {
                  return renderObjectRow(
                    entry.obj,
                    layerObjs,
                    isEditingThis,
                    false
                  );
                }

                const { group, members } = entry;
                const isCollapsed = isEditingThis
                  ? Boolean(group.collapsed)
                  : (localCollapsedGroups[group.id] ??
                    Boolean(group.collapsed));
                const allMembersHidden =
                  members.length > 0 &&
                  members.every((m) => hiddenFeatureIds.has(m.id));
                const isGroupLocked =
                  Boolean(group.locked) ||
                  (members.length > 0 &&
                    members.every((m) => Boolean(m.locked)));
                const isRenaming =
                  isEditingThis && renamingGroupId === group.id;

                const isGroupDropTarget =
                  dragReorder?.layerId === layer.id &&
                  dragReorder?.targetKind === 'group' &&
                  dragReorder?.targetId === group.id;
                const groupDropClass = isGroupDropTarget
                  ? dragReorder.position === 'before'
                    ? 'border-t-2 border-[var(--accent-cyan)]'
                    : dragReorder.position === 'after'
                      ? 'border-b-2 border-[var(--accent-cyan)]'
                      : 'ring-1 ring-[var(--accent-cyan)] bg-[var(--accent-cyan)]/10'
                  : '';

                return (
                  <div key={group.id} className="space-y-1">
                    <div
                      data-layer-drop-layer={layer.id}
                      data-layer-drop-kind="group"
                      data-layer-drop-id={group.id}
                      className={`flex items-center gap-1 rounded-[6px] px-1 py-0.5 bg-[var(--surface-primary)] border border-[var(--border-subtle)] ${groupDropClass}`}
                    >
                      {isEditingThis && (
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            if (e.button === 2) return;
                            e.stopPropagation();
                            const initial: DragReorderState = {
                              layerId: layer.id,
                              dragKind: 'group',
                              dragId: group.id,
                              targetKind: null,
                              targetId: null,
                              position: null,
                            };
                            dragReorderRef.current = initial;
                            setDragReorder(initial);
                          }}
                          title={t('layers.dragReorderAria')}
                          aria-label={t('layers.dragReorderAria')}
                          className="min-w-[32px] min-h-[36px] md:min-w-[20px] md:min-h-[26px] flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text-primary)] cursor-grab active:cursor-grabbing touch-none shrink-0"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (isEditingThis) {
                            workspaceCommands.updateObjectGroup(
                              layer.id,
                              group.id,
                              {
                                collapsed: !isCollapsed,
                              }
                            );
                          } else {
                            setLocalCollapsedGroups((prev) => ({
                              ...prev,
                              [group.id]: !isCollapsed,
                            }));
                          }
                        }}
                        aria-expanded={!isCollapsed}
                        className="w-6 h-6 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isRenaming ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            if (groupNameDraft.trim()) {
                              workspaceCommands.updateObjectGroup(
                                layer.id,
                                group.id,
                                {
                                  name: groupNameDraft.trim(),
                                }
                              );
                            }
                            setRenamingGroupId(null);
                          }}
                          className="flex-1 min-w-0 flex items-center gap-1"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={groupNameDraft}
                            onChange={(e) => setGroupNameDraft(e.target.value)}
                            onBlur={() => {
                              if (groupNameDraft.trim()) {
                                workspaceCommands.updateObjectGroup(
                                  layer.id,
                                  group.id,
                                  {
                                    name: groupNameDraft.trim(),
                                  }
                                );
                              }
                              setRenamingGroupId(null);
                            }}
                            className="flex-1 min-w-0 min-h-[26px] bg-[var(--canvas-bg)] border border-[var(--border-strong)] rounded-[4px] px-1.5 text-xs text-[var(--text-primary)] focus:outline-none"
                          />
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const firstUnlocked =
                              members.find((m) => !m.locked) ?? members[0];
                            if (firstUnlocked) {
                              workspaceCommands.focusObject(firstUnlocked, {
                                flyTo: true,
                              });
                            }
                          }}
                          onDoubleClick={() => {
                            if (!isEditingThis) return;
                            setRenamingGroupId(group.id);
                            setGroupNameDraft(group.name);
                          }}
                          className={`flex-1 min-w-0 min-h-[34px] md:min-h-[26px] flex items-center gap-1.5 text-left cursor-pointer ${
                            allMembersHidden ? 'opacity-45' : ''
                          }`}
                        >
                          {isCollapsed ? (
                            <Folder className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
                          ) : (
                            <FolderOpen className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
                          )}
                          <span className="text-xs font-medium text-[var(--text-primary)] truncate">
                            {group.name}
                          </span>
                          <span className="text-[10px] font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                            · {members.length}
                          </span>
                        </button>
                      )}

                      {isEditingThis && !isRenaming && (
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingGroupId(group.id);
                            setGroupNameDraft(group.name);
                          }}
                          title={t('layers.renameGroupBtn')}
                          aria-label={t('layers.renameGroupBtn')}
                          className="min-w-[30px] min-h-[30px] md:min-w-[24px] md:min-h-[24px] rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      )}

                      {isEditingThis && (
                        <button
                          type="button"
                          onClick={() =>
                            workspaceCommands.updateObjectGroup(
                              layer.id,
                              group.id,
                              {
                                locked: !isGroupLocked,
                              }
                            )
                          }
                          title={
                            isGroupLocked
                              ? t('layers.unlockGroupBtn')
                              : t('layers.lockGroupBtn')
                          }
                          aria-label={
                            isGroupLocked
                              ? t('layers.unlockGroupBtn')
                              : t('layers.lockGroupBtn')
                          }
                          aria-pressed={isGroupLocked}
                          className={`min-w-[32px] min-h-[32px] md:min-w-[24px] md:min-h-[24px] rounded-[4px] flex items-center justify-center cursor-pointer shrink-0 ${
                            isGroupLocked
                              ? 'text-[var(--status-warning)] bg-[var(--status-warning)]/10'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {isGroupLocked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : (
                            <Unlock className="w-3.5 h-3.5 opacity-60 hover:opacity-100" />
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          const memberIds = members.map((m) => m.id);
                          setMultipleFeaturesVisibility(
                            memberIds,
                            allMembersHidden
                          );
                        }}
                        title={
                          allMembersHidden
                            ? t('layers.showGroupBtn')
                            : t('layers.hideGroupBtn')
                        }
                        aria-label={
                          allMembersHidden
                            ? t('layers.showGroupBtn')
                            : t('layers.hideGroupBtn')
                        }
                        className="min-w-[32px] min-h-[32px] md:min-w-[24px] md:min-h-[24px] rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer shrink-0"
                      >
                        {allMembersHidden ? (
                          <EyeOff className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isEditingThis && (
                        <button
                          type="button"
                          onClick={() =>
                            workspaceCommands.ungroupObjects(layer.id, group.id)
                          }
                          title={t('layers.ungroupBtn')}
                          aria-label={t('layers.ungroupBtn')}
                          className="min-w-[32px] min-h-[32px] md:min-w-[24px] md:min-h-[24px] rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--status-blocked)] cursor-pointer shrink-0"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {!isCollapsed &&
                      members.map((m) =>
                        renderObjectRow(m, layerObjs, isEditingThis, true)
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
          onClick={() =>
            updateUiLayoutPreferences({ layerManagerOpen: false })
          }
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
                <span className="truncate">
                  {t('layers.readonlySectionTitle')}
                </span>
              </span>
              <span className="tabular-nums shrink-0">
                {readonlyLayers.length}
              </span>
            </button>

            {readonlySectionOpen && (
              <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                {readonlyLayers.map((layer) => renderLayerCard(layer))}
              </div>
            )}
          </div>
        )}
      </div>

      {objectContextMenu && (
        <div
          role="menu"
          className="fixed z-[85] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] py-1 min-w-[196px]"
          style={{
            left: `${Math.max(12, Math.min(objectContextMenu.x, window.innerWidth - 210))}px`,
            top: `${Math.max(12, Math.min(objectContextMenu.y, window.innerHeight - 190))}px`,
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {getLayerEditPermission(
            objectContextMenu.layer,
            operatorIdentity.uid,
            workspaceMode
          ).editable && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                workspaceCommands.startEditLayer(objectContextMenu.layer.id);
                workspaceCommands.focusObject(objectContextMenu.obj, {
                  flyTo: true,
                });
                setObjectContextMenu(null);
              }}
              className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>{t('layers.editFeature')}</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              workspaceCommands.focusObject(objectContextMenu.obj, {
                flyTo: true,
              });
              setObjectContextMenu(null);
            }}
            className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5 text-[var(--text-muted)]" />
            <span>{t('layers.focusFeature')}</span>
          </button>
          <div
            className="my-1 border-t border-[var(--border-subtle)]"
            aria-hidden="true"
          />
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('horizon:poi-promote-object', {
                    detail: { obj: objectContextMenu.obj },
                  })
                );
              }
              setObjectContextMenu(null);
            }}
            className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
            <span>{t('layers.addToPoi')}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent('horizon:poi-toggle-favorite-object', {
                    detail: { obj: objectContextMenu.obj },
                  })
                );
              }
              setObjectContextMenu(null);
            }}
            className="w-full min-h-[44px] md:min-h-0 px-3 py-2 text-left text-xs text-[var(--text-primary)] hover:bg-[var(--surface-hover)] flex items-center gap-2 cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 text-[var(--status-warning)]" />
            <span>{t('layers.toggleFavorite')}</span>
          </button>
        </div>
      )}
    </aside>
  );
}
