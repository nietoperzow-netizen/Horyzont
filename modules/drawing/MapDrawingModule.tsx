'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as maplibregl from 'maplibre-gl';
import {
  ArrowUpRight,
  Check,
  Circle,
  Frame,
  Hexagon,
  Minus,
  MousePointer2,
  PenTool,
  Redo2,
  RotateCcw,
  RotateCw,
  Shapes,
  Spline,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  evaluateCubicBezier,
  fitCubicBezierControlPoints,
  generateGeodeticCircle,
  haversineDistanceM,
  sampleCubicBezierCoordinates,
} from '@/lib/drawing/bezierHelper';
import {
  buildExcalidrawJitterOffset,
  computeGeoAnchor,
  resolveFeatureRenderColor,
  resolveScalePixelMultiplier,
  translateObjectCoordinates,
  type DrawingToolId,
} from '@/lib/drawing/drawingTypes';
import { hitTestDrawingObject } from '@/lib/drawing/hitTestDrawing';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import type {
  MapContextMenuSection,
  MapContextMenuTarget,
} from '@/lib/map/contextMenuTypes';
import {
  canEditOrDragMapObject,
  MAP_INTERACTION_RULES,
  useEscapeAction,
} from '@/lib/map/mapInteractions';
import {
  buildLinkedPoiByObjectId,
  getVisibleScopedPois,
} from '@/lib/poi/poiCatalog';
import { useAppStore } from '@/lib/store/appStore';
import {
  findSymbolById,
  mapObjectKindToDefaultSymbolId,
  type SymbolDefinition,
} from '@/lib/symbols/symbolRegistry';
import type {
  HorizonGeometryType,
  HorizonScaleMode,
  HorizonStyleMetadata,
  MapObject,
  VectorShapeType,
} from '@/lib/types/domain';
import { usePoiStore } from '@/modules/poi/usePoiStore';
import { contextMenuRegistry } from '@/ui/contextMenuRegistry';
import { PoiSymbolCrest } from '@/ui/PoiSymbolCrest';
import { SymbolGlyph } from '@/ui/SymbolGlyph';
import { DrawingFloatingDock } from './DrawingFloatingDock';
import { FloatingTextToolbar } from './FloatingTextToolbar';
import {
  MediaFrameCarousel,
  type ProjectedMediaFrameItem,
} from './MediaFrameCarousel';
import { SymbolPickerPopover } from './SymbolPickerPopover';
import { useDrawingStore } from './useDrawingStore';

interface MapDrawingModuleProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
  suppressInteractions: boolean;
}

interface ProjectedOverlayItem {
  obj: MapObject;
  x: number;
  y: number;
  scaleMult: number;
  color: string;
  zIndex: number;
}

type ResizeCorner = 'nw' | 'ne' | 'se' | 'sw';

interface BboxVertexHandle {
  index: number;
  x: number;
  y: number;
}

interface ActiveBboxOverlayState {
  obj: MapObject;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  boxLeft: number;
  boxRight: number;
  boxTop: number;
  boxBottom: number;
  vertices: BboxVertexHandle[];
  containerWidth: number;
  containerHeight: number;
}

type TargetUnlockedPendingAction =
  | {
      type: 'drop_symbol';
      symbol: SymbolDefinition;
      lat: number;
      lon: number;
      elevM: number;
      color: string;
      scaleMode: HorizonScaleMode;
    }
  | {
      type: 'activate_tool';
      tool: DrawingToolId;
    };

function isPolygonRingClosed(ring: number[][]): boolean {
  if (ring.length < 3) return false;
  const first = ring[0];
  const last = ring[ring.length - 1];
  return (
    Math.abs(first[0] - last[0]) < 1e-7 && Math.abs(first[1] - last[1]) < 1e-7
  );
}

function getEditableVertexIndices(count: number): number[] {
  if (count <= 0) return [];
  if (count <= 24) {
    return Array.from({ length: count }, (_, i) => i);
  }
  const indices: number[] = [0];
  const segments = 11;
  for (let i = 1; i < segments; i++) {
    const idx = Math.round((i / segments) * (count - 1));
    if (idx > indices[indices.length - 1] && idx < count - 1) {
      indices.push(idx);
    }
  }
  indices.push(count - 1);
  return indices;
}

function drawSketchyPolyline(
  ctx: CanvasRenderingContext2D,
  pts: Array<{ x: number; y: number }>,
  seed: string,
  roughness: number,
  closed = false
) {
  if (pts.length < 2) return;
  const passes = roughness > 0 ? 2 : 1;
  for (let pass = 0; pass < passes; pass++) {
    ctx.beginPath();
    pts.forEach((pt, idx) => {
      const jitterX =
        roughness > 0
          ? buildExcalidrawJitterOffset(seed, idx * 2 + pass * 17, roughness * 1.45)
          : 0;
      const jitterY =
        roughness > 0
          ? buildExcalidrawJitterOffset(
              seed,
              idx * 2 + 1 + pass * 31,
              roughness * 1.45
            )
          : 0;
      if (idx === 0) {
        ctx.moveTo(pt.x + jitterX, pt.y + jitterY);
      } else {
        ctx.lineTo(pt.x + jitterX, pt.y + jitterY);
      }
    });
    if (closed) ctx.closePath();
    if (pass === 1) {
      ctx.save();
      ctx.globalAlpha = ctx.globalAlpha * 0.55;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.stroke();
    }
  }
}

function drawArrowHead(
  ctx: CanvasRenderingContext2D,
  from: { x: number; y: number },
  to: { x: number; y: number },
  strokeWidth: number
) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const headLen = Math.max(11, strokeWidth * 4.2);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle - Math.PI / 6),
    to.y - headLen * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(
    to.x - headLen * Math.cos(angle + Math.PI / 6),
    to.y - headLen * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

export function MapDrawingModule({
  map,
  mapLoaded,
  basemapMode,
  suppressInteractions,
}: MapDrawingModuleProps) {
  const { t, locale } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const allObjects = useAppStore((s) => s.objects);
  const layers = useAppStore((s) => s.layers);
  const hiddenFeatureIds = useAppStore((s) => s.hiddenFeatureIds);
  const editingLayerId = useAppStore((s) => s.editingLayerId);
  const selectedObjectId = useAppStore((s) => s.selectedObjectId);
  const canUndo = useAppStore((s) => s.canUndo);
  const canRedo = useAppStore((s) => s.canRedo);
  const workspaceCommands = useAppStore((s) => s.workspaceCommands);
  const poiCatalogs = useAppStore((s) => s.poiCatalogs);
  const workspaceMode = useAppStore((s) => s.workspaceMode);
  const operatorIdentity = useAppStore((s) => s.operatorIdentity);

  const selectedPoiKey = usePoiStore((s) => s.selectedPoiKey);
  const poiEditorDraft = usePoiStore((s) => s.editorDraft);
  const poiFavorites = usePoiStore((s) => s.favorites);

  const linkedPoiByObjectId = useMemo(() => {
    const scoped = getVisibleScopedPois(
      poiCatalogs,
      workspaceMode,
      operatorIdentity.opTeamId
    );
    const byObject = buildLinkedPoiByObjectId(scoped);
    if (poiEditorDraft?.linkMode === 'object' && poiEditorDraft.linkedObjectId) {
      const existing = byObject.get(poiEditorDraft.linkedObjectId);
      byObject.set(poiEditorDraft.linkedObjectId, {
        id: poiEditorDraft.id ?? existing?.id ?? '__draft_linked_poi__',
        scope: poiEditorDraft.scope,
        opTeamId: poiEditorDraft.opTeamId,
        title:
          poiEditorDraft.title.trim() ||
          poiEditorDraft.fallbackName ||
          existing?.title ||
          '',
        role: poiEditorDraft.role,
        priority: poiEditorDraft.priority,
        notesMd: poiEditorDraft.notesMd,
        linkMode: 'object',
        linkedObjectId: poiEditorDraft.linkedObjectId,
        linkedLayerId: poiEditorDraft.linkedLayerId,
        lat: poiEditorDraft.lat,
        lon: poiEditorDraft.lon,
        createdAt: existing?.createdAt ?? '',
        updatedAt: existing?.updatedAt ?? '',
        authorUid: existing?.authorUid ?? operatorIdentity.uid,
        authorName:
          existing?.authorName ??
          (operatorIdentity.displayName || operatorIdentity.uid),
      });
    }
    return byObject;
  }, [
    operatorIdentity.displayName,
    operatorIdentity.opTeamId,
    operatorIdentity.uid,
    poiCatalogs,
    poiEditorDraft,
    workspaceMode,
  ]);

  const favoritedObjectIds = useMemo(
    () =>
      new Set(
        poiFavorites
          .filter((f) => f.targetType === 'object')
          .map((f) => f.targetId)
      ),
    [poiFavorites]
  );

  const favoritedPoiIds = useMemo(
    () =>
      new Set(
        poiFavorites
          .filter((f) => f.targetType === 'poi')
          .map((f) => f.targetId)
      ),
    [poiFavorites]
  );

  const objects = useMemo(() => {
    const visibleLayerIds = new Set(
      layers.filter((l) => l.visible).map((l) => l.id)
    );
    const hiddenSet = new Set(hiddenFeatureIds);
    return allObjects.filter(
      (o) =>
        visibleLayerIds.has(o.layerId) &&
        !hiddenSet.has(o.id) &&
        o.status !== 'inactive'
    );
  }, [allObjects, hiddenFeatureIds, layers]);

  const editingLayerName = useMemo(() => {
    if (!editingLayerId) return null;
    return layers.find((l) => l.id === editingLayerId)?.name ?? null;
  }, [editingLayerId, layers]);

  const activeTool = useDrawingStore((s) => s.activeTool);
  const draftStyle = useDrawingStore((s) => s.draftStyle);
  const customSymbolPacks = useDrawingStore((s) => s.customSymbolPacks);
  const drawingBarOpen = useDrawingStore((s) => s.drawingBarOpen);
  const hydrateCustomSymbolPacks = useDrawingStore(
    (s) => s.hydrateCustomSymbolPacks
  );
  const requestDrawingTool = useDrawingStore((s) => s.requestDrawingTool);
  const setDrawingBarOpen = useDrawingStore((s) => s.setDrawingBarOpen);
  const setActiveTool = useDrawingStore((s) => s.setActiveTool);
  const updateDraftStyle = useDrawingStore((s) => s.updateDraftStyle);
  const setTextAnchorTarget = useDrawingStore((s) => s.setTextAnchorTarget);
  const setSymbolPickerTarget = useDrawingStore((s) => s.setSymbolPickerTarget);
  const setMapUnproject = useDrawingStore((s) => s.setMapUnproject);
  const resetTransientSession = useDrawingStore((s) => s.resetTransientSession);

  // Hydrate custom symbol packs safely on client mount
  useEffect(() => {
    hydrateCustomSymbolPacks();
  }, [hydrateCustomSymbolPacks]);

  // Listen to workspace lifecycle events (layer unlock completion, session reset, inspector open)
  useEffect(() => {
    const handleTargetLayerUnlocked = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          layerId?: string;
          pending?: TargetUnlockedPendingAction | null;
        }>
      ).detail;
      const pending = detail?.pending;
      if (!pending) return;

      if (pending.type === 'drop_symbol') {
        const displayName =
          locale === 'en' ? pending.symbol.labelEn : pending.symbol.labelPl;
        useAppStore.getState().workspaceCommands.createDrawingFeature(
          {
            name: displayName,
            kind: pending.symbol.defaultMapKind,
            lat: pending.lat,
            lon: pending.lon,
            groundElevationM: pending.elevM,
            horizonFeatureType: 'point_symbol',
            geometryType: 'Point',
            horizonStyle: {
              symbolId: pending.symbol.id,
              packId: pending.symbol.packId,
              color: pending.color,
              scaleMode: pending.scaleMode,
              sizePx: 28,
            },
          },
          detail?.layerId ? { targetLayerId: detail.layerId } : undefined
        );
        updateDraftStyle({
          activeSymbolId: pending.symbol.id,
          color: pending.color,
          symbolScaleMode: pending.scaleMode,
        });
        setDrawingBarOpen(true);
        setActiveTool('select');
      } else if (pending.type === 'activate_tool') {
        setDrawingBarOpen(true);
        setActiveTool(pending.tool);
      }
    };

    const handleResetSession = () => {
      resetTransientSession();
    };

    const handleOpenInspector = () => {
      setActiveTool('select');
      setDrawingBarOpen(true);
    };

    window.addEventListener(
      'horizon:target-layer-unlocked',
      handleTargetLayerUnlocked
    );
    window.addEventListener('horizon:drawing-reset-session', handleResetSession);
    window.addEventListener(
      'horizon:drawing-open-inspector',
      handleOpenInspector
    );
    return () => {
      window.removeEventListener(
        'horizon:target-layer-unlocked',
        handleTargetLayerUnlocked
      );
      window.removeEventListener(
        'horizon:drawing-reset-session',
        handleResetSession
      );
      window.removeEventListener(
        'horizon:drawing-open-inspector',
        handleOpenInspector
      );
    };
  }, [
    locale,
    resetTransientSession,
    setActiveTool,
    setDrawingBarOpen,
    updateDraftStyle,
  ]);

  // Global Delete / Backspace shortcut for deleting selected feature in active edit session
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const activeEl = document.activeElement;
        const tagName = activeEl?.tagName?.toLowerCase();
        if (
          tagName === 'input' ||
          tagName === 'textarea' ||
          tagName === 'select' ||
          activeEl?.hasAttribute('contenteditable')
        ) {
          return;
        }
        const state = useAppStore.getState();
        if (state.selectedObjectId) {
          const selObj = state.objects.find((o) => o.id === state.selectedObjectId);
          if (
            canEditOrDragMapObject({
              obj: selObj,
              editingLayerId: state.editingLayerId,
            })
          ) {
            e.preventDefault();
            state.workspaceCommands.deleteFeature(state.selectedObjectId);
          }
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Register drawing & object-hit sections in contextMenuRegistry
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  useEffect(() => {
    const unregisterDrawing = contextMenuRegistry.register(
      'drawing-baseline',
      (target): MapContextMenuSection[] => {
        const tr = tRef.current;
        return [
          {
            id: 'drawing-actions',
            title: tr('contextMenu.drawingSectionTitle'),
            actions: [
              {
                id: 'ctx-add-symbol',
                label: tr('contextMenu.addSymbolHere'),
                icon: 'symbol',
                tone: 'accent',
                onSelect: () => {
                  const { workspaceCommands: cmds } = useAppStore.getState();
                  if (!cmds.ensureEditableDraftLayer()) return;
                  useDrawingStore.getState().setSymbolPickerTarget({
                    lat: target.lat,
                    lon: target.lon,
                    elevM: target.elevM,
                    screenX: target.screenX,
                    screenY: target.screenY,
                    containerWidth: target.containerWidth,
                    containerHeight: target.containerHeight,
                  });
                },
              },
              {
                id: 'ctx-add-text',
                label: tr('contextMenu.addTextHere'),
                icon: 'text',
                onSelect: () => {
                  const { workspaceCommands: cmds } = useAppStore.getState();
                  if (!cmds.ensureEditableDraftLayer()) return;
                  useDrawingStore.getState().setDrawingBarOpen(true);
                  useDrawingStore.getState().setActiveTool('text');
                },
              },
              {
                id: 'ctx-draw-sketch',
                label: tr('contextMenu.drawSketchHere'),
                icon: 'draw_sketch',
                onSelect: () => {
                  const { workspaceCommands: cmds } = useAppStore.getState();
                  if (!cmds.ensureEditableDraftLayer()) return;
                  useDrawingStore.getState().setDrawingBarOpen(true);
                  useDrawingStore.getState().setActiveTool('freehand');
                },
              },
              {
                id: 'ctx-draw-media-frame',
                label: tr('contextMenu.drawMediaFrameHere'),
                icon: 'draw_frame',
                onSelect: () => {
                  const { workspaceCommands: cmds } = useAppStore.getState();
                  if (!cmds.ensureEditableDraftLayer()) return;
                  useDrawingStore.getState().setDrawingBarOpen(true);
                  useDrawingStore.getState().setActiveTool('media_frame');
                },
              },
            ],
          },
        ];
      },
      { scope: 'overlay', order: 10 }
    );

    const unregisterObjectHit = contextMenuRegistry.register(
      'object-hit',
      (target): MapContextMenuSection[] => {
        const obj = target.hitObject ?? target.inspectObject;
        if (!obj) return [];
        const tr = tRef.current;
        const { editingLayerId: activeEditId, workspaceCommands: cmds } =
          useAppStore.getState();
        const isDrawingEl =
          Boolean(obj.horizonFeatureType) &&
          obj.horizonFeatureType !== 'map_object';
        const isEditableObj = activeEditId === obj.layerId && !obj.locked;

        const objectActions: MapContextMenuSection['actions'] = [
          {
            id: 'obj-edit',
            label: isEditableObj
              ? isDrawingEl
                ? tr('contextMenu.editDrawingInPanel')
                : tr('contextMenu.editObjectInPanel')
              : tr('contextMenu.inspectObjectInPanel'),
            icon: 'edit',
            onSelect: () => {
              cmds.focusObject(obj);
            },
          },
        ];

        if (activeEditId === obj.layerId && !obj.locked) {
          if (!isDrawingEl || !obj.geometryType || obj.geometryType === 'Point') {
            objectActions.push({
              id: 'obj-move',
              label: tr('contextMenu.moveObjectOnMap'),
              icon: 'move',
              onSelect: () => {
                cmds.startMoveObject(obj.id);
              },
            });
          }
          objectActions.push({
            id: 'obj-delete',
            label: tr('contextMenu.deleteFeature'),
            icon: 'delete',
            tone: 'danger',
            onSelect: () => {
              cmds.deleteFeature(obj.id);
            },
          });
        }

        return [
          {
            id: `object-${obj.id}`,
            title: tr('contextMenu.objectSectionTitle').replace('{name}', obj.name),
            actions: objectActions,
          },
        ];
      },
      { scope: 'overlay', order: 30 }
    );

    return () => {
      unregisterDrawing();
      unregisterObjectHit();
    };
  }, []);

  const [projectedItems, setProjectedItems] = useState<ProjectedOverlayItem[]>([]);
  const [projectedMediaFrames, setProjectedMediaFrames] = useState<
    ProjectedMediaFrameItem[]
  >([]);
  const [polygonDraftPts, setPolygonDraftPts] = useState<Array<[number, number]>>(
    []
  );
  const polygonSessionActiveRef = useRef(false);

  useEscapeAction(
    'drawing-polygon-draft',
    activeTool === 'polygon' && polygonDraftPts.length > 0,
    MAP_INTERACTION_RULES.escapePriority.drawingPopoverOrDraft,
    () => {
      polygonSessionActiveRef.current = false;
      setPolygonDraftPts([]);
    }
  );

  useEscapeAction(
    'drawing-active-tool',
    activeTool !== 'select',
    MAP_INTERACTION_RULES.escapePriority.activeDrawingTool,
    () => {
      setTextAnchorTarget(null);
      setSymbolPickerTarget(null);
      requestDrawingTool('select');
    }
  );
  const [dragTranslatePreview, setDragTranslatePreview] = useState<{
    id: string;
    dLat: number;
    dLon: number;
  } | null>(null);
  const [geometryPreview, setGeometryPreview] = useState<{
    id: string;
    coordinates: number[][] | number[][][];
    controlPoints?: number[][];
  } | null>(null);
  const [activeBboxOverlay, setActiveBboxOverlay] =
    useState<ActiveBboxOverlayState | null>(null);

  const activeStrokePtsRef = useRef<Array<[number, number]>>([]);
  const activeRectStartRef = useRef<[number, number] | null>(null);
  const activeRectEndRef = useRef<[number, number] | null>(null);
  const activeCircleCenterRef = useRef<[number, number] | null>(null);
  const activeCircleRadiusRef = useRef<[number, number] | null>(null);
  const isDrawingPointerRef = useRef(false);
  const draggingObjRef = useRef<{
    id: string;
    startLat: number;
    startLon: number;
    moved: boolean;
  } | null>(null);
  const activeTransformRef = useRef<
    | {
        mode: 'resize';
        objectId: string;
        geometryType: HorizonGeometryType;
        isBezier: boolean;
        origStyle?: HorizonStyleMetadata;
        corner: ResizeCorner;
        origProjectedPts: Array<{ x: number; y: number }>;
        isClosedPolygon: boolean;
        anchorX: number;
        anchorY: number;
        origSpanX: number;
        origSpanY: number;
        startPointerX: number;
        startPointerY: number;
        moved: boolean;
      }
    | {
        mode: 'rotate';
        objectId: string;
        geometryType: HorizonGeometryType;
        isBezier: boolean;
        origStyle?: HorizonStyleMetadata;
        origProjectedPts: Array<{ x: number; y: number }>;
        isClosedPolygon: boolean;
        centerX: number;
        centerY: number;
        startAngle: number;
        moved: boolean;
      }
    | {
        mode: 'vertex';
        objectId: string;
        geometryType: HorizonGeometryType;
        isBezier: boolean;
        origStyle?: HorizonStyleMetadata;
        origProjectedPts: Array<{ x: number; y: number }>;
        isClosedPolygon: boolean;
        vertexIndex: number;
        controlIndices: number[];
        startPointerX: number;
        startPointerY: number;
        moved: boolean;
      }
    | null
  >(null);
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);

  const objectsRef = useRef(objects);
  const basemapModeRef = useRef(basemapMode);
  const selectedObjectIdRef = useRef(selectedObjectId);
  const draftStyleRef = useRef(draftStyle);
  const activeToolRef = useRef(activeTool);
  const suppressInteractionsRef = useRef(suppressInteractions);
  const polygonDraftPtsRef = useRef(polygonDraftPts);
  const dragTranslatePreviewRef = useRef(dragTranslatePreview);
  const geometryPreviewRef = useRef(geometryPreview);

  useEffect(() => {
    objectsRef.current = objects;
    basemapModeRef.current = basemapMode;
    selectedObjectIdRef.current = selectedObjectId;
    draftStyleRef.current = draftStyle;
    activeToolRef.current = activeTool;
    suppressInteractionsRef.current = suppressInteractions;
    polygonDraftPtsRef.current = polygonDraftPts;
    dragTranslatePreviewRef.current = dragTranslatePreview;
    geometryPreviewRef.current = geometryPreview;
  }, [
    objects,
    basemapMode,
    selectedObjectId,
    draftStyle,
    activeTool,
    suppressInteractions,
    polygonDraftPts,
    dragTranslatePreview,
    geometryPreview,
  ]);

  // Track polygon tool activation in ref without calling setState synchronously inside effect
  useEffect(() => {
    if (activeTool !== 'polygon') {
      polygonSessionActiveRef.current = false;
    }
  }, [activeTool]);

  // Expose map screen->lat/lon projection helper for SymbolLibraryPanel Drag & Drop
  useEffect(() => {
    if (!map || !mapLoaded) {
      setMapUnproject(null);
      return;
    }
    setMapUnproject((screenX, screenY) => {
      const ll = map.unproject([screenX, screenY]);
      return { lat: ll.lat, lon: ll.lng };
    });
    return () => {
      setMapUnproject(null);
    };
  }, [map, mapLoaded, setMapUnproject]);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !map || !mapLoaded) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width <= 0 || height <= 0) return;

    if (
      canvas.width !== Math.round(width * dpr) ||
      canvas.height !== Math.round(height * dpr)
    ) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const zoom = map.getZoom();
    const curBasemap = basemapModeRef.current;
    const curSelectedId = selectedObjectIdRef.current;
    const previewDelta = dragTranslatePreviewRef.current;
    const geomPreview = geometryPreviewRef.current;

    const nextProjected: ProjectedOverlayItem[] = [];
    const nextMediaFrames: ProjectedMediaFrameItem[] = [];
    let nextBbox: ActiveBboxOverlayState | null = null;

    // Draw back-to-front so index 0 (top of Layer Manager list) renders on top
    const allObjs = objectsRef.current;
    for (let idx = allObjs.length - 1; idx >= 0; idx--) {
      const rawObj = allObjs[idx];
      const itemZIndex = allObjs.length - idx;
      let obj =
        geomPreview && geomPreview.id === rawObj.id
          ? (() => {
              const anchor = rawObj.geometryType
                ? computeGeoAnchor(
                    rawObj.geometryType,
                    geomPreview.coordinates
                  )
                : null;
              return {
                ...rawObj,
                coordinates: geomPreview.coordinates,
                ...(geomPreview.controlPoints
                  ? {
                      horizonStyle: {
                        ...rawObj.horizonStyle,
                        controlPoints: geomPreview.controlPoints,
                      },
                    }
                  : {}),
                ...(anchor ? { lat: anchor.lat, lon: anchor.lon } : {}),
              };
            })()
          : rawObj;

      if (previewDelta && previewDelta.id === obj.id) {
        obj = {
          ...obj,
          ...translateObjectCoordinates(obj, previewDelta.dLat, previewDelta.dLon),
        };
      }

      const rawType = obj.horizonFeatureType;
      const fType = !rawType || rawType === 'map_object' ? 'point_symbol' : rawType;

      const color = resolveFeatureRenderColor(obj, curBasemap);
      const style = obj.horizonStyle;

      if (fType === 'point_symbol' || fType === 'text_annotation') {
        const pt = map.project([obj.lon, obj.lat]);
        if (
          pt.x < -80 ||
          pt.y < -80 ||
          pt.x > width + 80 ||
          pt.y > height + 80
        ) {
          continue;
        }
        nextProjected.push({
          obj,
          x: pt.x,
          y: pt.y,
          scaleMult: resolveScalePixelMultiplier(style?.scaleMode, zoom),
          color,
          zIndex: itemZIndex,
        });
        continue;
      }

      if (fType === 'vector_drawing' || fType === 'media_frame') {
        const isSelected = obj.id === curSelectedId;
        const strokeWidth = (style?.strokeWidth ?? 2.5) + (isSelected ? 1 : 0);
        const roughness = style?.roughness ?? (fType === 'media_frame' ? 0 : 1);
        const lineDash = style?.lineDash ?? 'solid';

        let projectedPts: Array<{ x: number; y: number }> = [];
        if (obj.geometryType === 'LineString' && Array.isArray(obj.coordinates)) {
          projectedPts = (obj.coordinates as number[][]).map(([lon, lat]) => {
            const p = map.project([lon, lat]);
            return { x: p.x, y: p.y };
          });
        } else if (
          obj.geometryType === 'Polygon' &&
          Array.isArray(obj.coordinates)
        ) {
          const ring = (obj.coordinates as number[][][])[0];
          if (ring) {
            projectedPts = ring.map(([lon, lat]) => {
              const p = map.project([lon, lat]);
              return { x: p.x, y: p.y };
            });
          }
        }

        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = strokeWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.globalAlpha = obj.status === 'inactive' ? 0.35 : 0.92;
        if (lineDash === 'dashed') ctx.setLineDash([8, 6]);
        else if (lineDash === 'dotted') ctx.setLineDash([2.5, 4.5]);
        else ctx.setLineDash([]);

        if (obj.geometryType === 'LineString' && projectedPts.length >= 2) {
          drawSketchyPolyline(ctx, projectedPts, obj.id, roughness, false);
          if (
            (style?.shapeType === 'arrow' ||
              style?.shapeType === 'curved_arrow') &&
            projectedPts.length >= 2
          ) {
            ctx.setLineDash([]);
            drawArrowHead(
              ctx,
              projectedPts[projectedPts.length - 2],
              projectedPts[projectedPts.length - 1],
              strokeWidth
            );
          }
        } else if (obj.geometryType === 'Polygon' && projectedPts.length >= 3) {
          const pts = projectedPts;
          if (fType === 'media_frame') {
            const fMinX = Math.min(...pts.map((p) => p.x));
            const fMaxX = Math.max(...pts.map((p) => p.x));
            const fMinY = Math.min(...pts.map((p) => p.y));
            const fMaxY = Math.max(...pts.map((p) => p.y));
            const fWidth = fMaxX - fMinX;
            const fHeight = fMaxY - fMinY;
            const attCount = obj.attachments?.length ?? 0;
            const hasVisibleMediaCarousel =
              attCount > 0 &&
              fWidth >= 44 &&
              fHeight >= 44 &&
              obj.status !== 'inactive';

            if (!hasVisibleMediaCarousel) {
              // DTP Publication-style frame: light fill + diagonal X lines when empty or tiny
              ctx.save();
              ctx.globalAlpha = 0.08;
              ctx.beginPath();
              pts.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
              );
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }

            ctx.beginPath();
            pts.forEach((p, idx) =>
              idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
            );
            ctx.closePath();
            ctx.stroke();

            if (!hasVisibleMediaCarousel && pts.length >= 4) {
              ctx.save();
              ctx.lineWidth = Math.max(1, strokeWidth * 0.65);
              ctx.globalAlpha = 0.65;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.moveTo(pts[0].x, pts[0].y);
              ctx.lineTo(pts[2].x, pts[2].y);
              ctx.moveTo(pts[1].x, pts[1].y);
              ctx.lineTo(pts[3].x, pts[3].y);
              ctx.stroke();
              ctx.restore();
            }

            if (hasVisibleMediaCarousel) {
              const clipPts =
                pts.length > 3 &&
                Math.hypot(
                  pts[0].x - pts[pts.length - 1].x,
                  pts[0].y - pts[pts.length - 1].y
                ) < 0.5
                  ? pts.slice(0, pts.length - 1)
                  : pts;
              const clipPolygonCss =
                clipPts.length >= 3
                  ? `polygon(${clipPts
                      .map(
                        (p) =>
                          `${(p.x - fMinX).toFixed(1)}px ${(p.y - fMinY).toFixed(1)}px`
                      )
                      .join(', ')})`
                  : undefined;
              nextMediaFrames.push({
                obj,
                minX: fMinX,
                minY: fMinY,
                width: fWidth,
                height: fHeight,
                clipPolygonCss,
                zIndex: itemZIndex,
              });
            }

            // Compact frame caption badge above top-left of frame (hidden when bbox badge is active)
            if (
              !(
                isSelected &&
                editingLayerId === obj.layerId &&
                activeToolRef.current === 'select'
              )
            ) {
              const label = attCount > 0 ? `${obj.name} · ${attCount}` : obj.name;
              ctx.font = '500 10px "JetBrains Mono", monospace';
              const textW = Math.min(180, ctx.measureText(label).width + 10);
              ctx.save();
              ctx.setLineDash([]);
              ctx.fillStyle = curBasemap === 'dark' ? '#121212' : '#ffffff';
              ctx.globalAlpha = 0.9;
              ctx.fillRect(fMinX, Math.max(4, fMinY - 18), textW, 16);
              ctx.strokeStyle = color;
              ctx.lineWidth = 1;
              ctx.strokeRect(fMinX, Math.max(4, fMinY - 18), textW, 16);
              ctx.fillStyle = curBasemap === 'dark' ? '#f2f2f2' : '#171717';
              ctx.fillText(
                label,
                fMinX + 5,
                Math.max(4, fMinY - 18) + 11.5,
                textW - 8
              );
              ctx.restore();
            }
          } else {
            // Standard vector polygon / rectangle / circle
            const isFillActive = style?.fillEnabled !== false;
            const fillOp = isFillActive ? (style?.fillOpacity ?? 0.12) : 0;
            if (fillOp > 0) {
              ctx.save();
              ctx.fillStyle = style?.fillColor || color;
              ctx.globalAlpha = fillOp;
              ctx.beginPath();
              pts.forEach((p, idx) =>
                idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)
              );
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
            drawSketchyPolyline(ctx, pts, obj.id, roughness, true);
          }
        }

        if (
          isSelected &&
          !obj.locked &&
          editingLayerId &&
          obj.layerId === editingLayerId &&
          activeToolRef.current === 'select' &&
          !suppressInteractionsRef.current
        ) {
          let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity,
            maxY = -Infinity;
          for (const p of projectedPts) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
            if (p.y > maxY) maxY = p.y;
          }
          if (minX !== Infinity) {
            const pad = 10;
            const boxLeft = minX - pad;
            const boxRight = maxX + pad;
            const boxTop = minY - pad;
            const boxBottom = maxY + pad;
            const centerX = (boxLeft + boxRight) / 2;

            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = curBasemap === 'dark' ? '#67b8cc' : '#0e7490';
            ctx.lineWidth = 1.25;
            ctx.strokeRect(
              boxLeft,
              boxTop,
              boxRight - boxLeft,
              boxBottom - boxTop
            );
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(centerX, boxTop);
            ctx.lineTo(centerX, boxTop - 22);
            ctx.stroke();
            ctx.restore();

            let vertices: BboxVertexHandle[] = [];
            if (
              style?.shapeType === 'curved_arrow' &&
              Array.isArray(style.controlPoints) &&
              style.controlPoints.length === 4
            ) {
              const cpPx = style.controlPoints.map(([lon, lat]) => {
                const p = map.project([lon, lat]);
                return { x: p.x, y: p.y };
              });
              ctx.save();
              ctx.setLineDash([3, 3]);
              ctx.strokeStyle = curBasemap === 'dark' ? '#67b8cc' : '#0e7490';
              ctx.lineWidth = 1.25;
              ctx.beginPath();
              ctx.moveTo(cpPx[0].x, cpPx[0].y);
              ctx.lineTo(cpPx[1].x, cpPx[1].y);
              ctx.moveTo(cpPx[3].x, cpPx[3].y);
              ctx.lineTo(cpPx[2].x, cpPx[2].y);
              ctx.stroke();
              ctx.restore();
              vertices = cpPx.map((p, idx) => ({
                index: idx,
                x: p.x,
                y: p.y,
              }));
            } else {
              let vertexCount = projectedPts.length;
              if (
                obj.geometryType === 'Polygon' &&
                Array.isArray(obj.coordinates)
              ) {
                const ring = (obj.coordinates as number[][][])[0];
                if (ring && isPolygonRingClosed(ring)) {
                  vertexCount = Math.max(0, ring.length - 1);
                }
              }
              const editableIndices = getEditableVertexIndices(vertexCount);
              vertices = editableIndices
                .filter((idx) => idx < projectedPts.length)
                .map((idx) => ({
                  index: idx,
                  x: projectedPts[idx].x,
                  y: projectedPts[idx].y,
                }));
            }

            nextBbox = {
              obj,
              minX,
              maxX,
              minY,
              maxY,
              boxLeft,
              boxRight,
              boxTop,
              boxBottom,
              vertices,
              containerWidth: width,
              containerHeight: height,
            };
          }
        }
        ctx.restore();
      }
    }

    // Draw live active stroke preview
    const style = draftStyleRef.current;
    const tool = activeToolRef.current;
    ctx.save();
    ctx.strokeStyle =
      curBasemap === 'dark' && style.color.toLowerCase() === '#171717'
        ? '#ededed'
        : style.color;
    ctx.fillStyle = ctx.strokeStyle;
    ctx.lineWidth = style.strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (style.lineDash === 'dashed') ctx.setLineDash([8, 6]);
    else if (style.lineDash === 'dotted') ctx.setLineDash([2.5, 4.5]);

    if (activeStrokePtsRef.current.length >= 2) {
      const pts = activeStrokePtsRef.current.map(([lon, lat]) => {
        const p = map.project([lon, lat]);
        return { x: p.x, y: p.y };
      });
      if (tool === 'curved_arrow') {
        const [cp0, cp1, cp2, cp3] = fitCubicBezierControlPoints(pts);
        const bezierPts: Array<{ x: number; y: number }> = [];
        for (let s = 0; s <= 28; s++) {
          bezierPts.push(evaluateCubicBezier(cp0, cp1, cp2, cp3, s / 28));
        }
        drawSketchyPolyline(
          ctx,
          bezierPts,
          'active-preview',
          style.roughness,
          false
        );
        ctx.setLineDash([]);
        drawArrowHead(
          ctx,
          bezierPts[bezierPts.length - 2],
          bezierPts[bezierPts.length - 1],
          style.strokeWidth
        );
      } else {
        drawSketchyPolyline(ctx, pts, 'active-preview', style.roughness, false);
        if (tool === 'arrow') {
          ctx.setLineDash([]);
          drawArrowHead(
            ctx,
            pts[pts.length - 2],
            pts[pts.length - 1],
            style.strokeWidth
          );
        }
      }
    }

    if (activeCircleCenterRef.current && activeCircleRadiusRef.current) {
      const [lonC, latC] = activeCircleCenterRef.current;
      const [lonR, latR] = activeCircleRadiusRef.current;
      const pC = map.project([lonC, latC]);
      const pR = map.project([lonR, latR]);
      const radPx = Math.hypot(pR.x - pC.x, pR.y - pC.y);
      if (radPx > 2) {
        const isFill = style.fillEnabled !== false;
        const fillOp = isFill ? (style.fillOpacity ?? 0.12) : 0;
        if (fillOp > 0) {
          ctx.save();
          ctx.fillStyle = ctx.strokeStyle;
          ctx.globalAlpha = fillOp;
          ctx.beginPath();
          ctx.arc(pC.x, pC.y, radPx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(pC.x, pC.y, radPx, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (activeRectStartRef.current && activeRectEndRef.current) {
      const [lon1, lat1] = activeRectStartRef.current;
      const [lon2, lat2] = activeRectEndRef.current;
      const p1 = map.project([lon1, lat1]);
      const p2 = map.project([lon2, lat2]);
      const left = Math.min(p1.x, p2.x);
      const right = Math.max(p1.x, p2.x);
      const top = Math.min(p1.y, p2.y);
      const bottom = Math.max(p1.y, p2.y);
      const rectPts = [
        { x: left, y: top },
        { x: right, y: top },
        { x: right, y: bottom },
        { x: left, y: bottom },
      ];
      drawSketchyPolyline(
        ctx,
        rectPts,
        'active-rect',
        tool === 'media_frame' ? 0 : style.roughness,
        true
      );
      if (tool === 'media_frame') {
        ctx.save();
        ctx.lineWidth = Math.max(1, style.strokeWidth * 0.65);
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(left, top);
        ctx.lineTo(right, bottom);
        ctx.moveTo(right, top);
        ctx.lineTo(left, bottom);
        ctx.stroke();
        ctx.restore();
      }
    }

    if (polygonDraftPtsRef.current.length > 0) {
      const pts = polygonDraftPtsRef.current.map(([lon, lat]) => {
        const p = map.project([lon, lat]);
        return { x: p.x, y: p.y };
      });
      if (pointerPosRef.current) {
        pts.push(pointerPosRef.current);
      }
      if (pts.length >= 2) {
        drawSketchyPolyline(ctx, pts, 'poly-preview', style.roughness, false);
      }
      for (const p of pts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    setProjectedItems(nextProjected);
    setProjectedMediaFrames(nextMediaFrames);
    setActiveBboxOverlay(nextBbox);
  }, [map, mapLoaded, editingLayerId]);

  // Redraw when data, style, or map camera changes
  useEffect(() => {
    drawFrame();
  }, [
    drawFrame,
    objects,
    basemapMode,
    selectedObjectId,
    activeTool,
    suppressInteractions,
    polygonDraftPts,
    dragTranslatePreview,
    geometryPreview,
  ]);

  useEffect(() => {
    if (!map || !mapLoaded) return;
    const onRender = () => drawFrame();
    map.on('move', onRender);
    map.on('zoom', onRender);
    map.on('resize', onRender);
    return () => {
      map.off('move', onRender);
      map.off('zoom', onRender);
      map.off('resize', onRender);
    };
  }, [map, mapLoaded, drawFrame]);

  // Drag-to-move support for canvas-rendered vector drawings & media frames during active edit session
  useEffect(() => {
    if (!map || !mapLoaded) return;

    const handleMapStartDrag = (
      e: maplibregl.MapMouseEvent | maplibregl.MapTouchEvent
    ) => {
      if (
        suppressInteractions ||
        activeToolRef.current !== 'select' ||
        !editingLayerId
      )
        return;
      if (
        'originalEvent' in e &&
        'button' in e.originalEvent &&
        e.originalEvent.button === 2
      ) {
        return;
      }
      const hit = hitTestDrawingObject(
        map,
        objectsRef.current,
        e.point.x,
        e.point.y
      );
      if (
        !hit ||
        !canEditOrDragMapObject({ obj: hit, editingLayerId }) ||
        (hit.horizonFeatureType !== 'vector_drawing' &&
          hit.horizonFeatureType !== 'media_frame')
      ) {
        return;
      }
      e.preventDefault();
      map.dragPan.disable();
      draggingObjRef.current = {
        id: hit.id,
        startLat: e.lngLat.lat,
        startLon: e.lngLat.lng,
        moved: false,
      };
      useAppStore.getState().workspaceCommands.focusObject(hit);

      const onMove = (
        mv: maplibregl.MapMouseEvent | maplibregl.MapTouchEvent
      ) => {
        if (!draggingObjRef.current) return;
        const dLat = mv.lngLat.lat - draggingObjRef.current.startLat;
        const dLon = mv.lngLat.lng - draggingObjRef.current.startLon;
        if (Math.abs(dLat) > 1e-6 || Math.abs(dLon) > 1e-6) {
          draggingObjRef.current.moved = true;
          setDragTranslatePreview({ id: draggingObjRef.current.id, dLat, dLon });
        }
      };

      const onEnd = () => {
        map.off('mousemove', onMove);
        map.off('touchmove', onMove);
        map.off('mouseup', onEnd);
        map.off('touchend', onEnd);
        map.dragPan.enable();
        const drag = draggingObjRef.current;
        draggingObjRef.current = null;
        const prev = dragTranslatePreviewRef.current;
        setDragTranslatePreview(null);
        if (drag?.moved && prev && prev.id === drag.id) {
          useAppStore
            .getState()
            .workspaceCommands.translateDrawingObject(drag.id, prev.dLat, prev.dLon);
        }
      };

      map.on('mousemove', onMove);
      map.on('touchmove', onMove);
      map.on('mouseup', onEnd);
      map.on('touchend', onEnd);
    };

    map.on('mousedown', handleMapStartDrag);
    map.on('touchstart', handleMapStartDrag);
    return () => {
      map.off('mousedown', handleMapStartDrag);
      map.off('touchstart', handleMapStartDrag);
    };
  }, [map, mapLoaded, suppressInteractions, editingLayerId]);

  // Disable map dragPan when actively drawing on map
  useEffect(() => {
    if (!map) return;
    if (
      !suppressInteractions &&
      activeTool !== 'select' &&
      activeTool !== 'text' &&
      activeTool !== 'symbol' &&
      activeTool !== 'polygon'
    ) {
      map.dragPan.disable();
    } else {
      map.dragPan.enable();
    }
    return () => {
      map.dragPan.enable();
    };
  }, [map, activeTool, suppressInteractions]);

  const beginTransformSession = useCallback(
    (
      obj: MapObject,
      buildSession: (
        origProjectedPts: Array<{ x: number; y: number }>,
        isClosedPolygon: boolean,
        resolvedGeometryType: 'LineString' | 'Polygon',
        rect: DOMRect,
        isBezier: boolean
      ) => NonNullable<typeof activeTransformRef.current> | null,
      clientX: number,
      clientY: number
    ) => {
      if (!map || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      let rawRing: number[][] = [];
      let isClosedPolygon = false;
      let resolvedGeometryType: 'LineString' | 'Polygon';
      const isBezier = Boolean(
        obj.horizonStyle?.shapeType === 'curved_arrow' &&
          Array.isArray(obj.horizonStyle.controlPoints) &&
          obj.horizonStyle.controlPoints.length === 4
      );

      if (isBezier && obj.horizonStyle?.controlPoints) {
        rawRing = obj.horizonStyle.controlPoints;
        resolvedGeometryType = 'LineString';
      } else if (
        obj.geometryType === 'LineString' &&
        Array.isArray(obj.coordinates)
      ) {
        rawRing = obj.coordinates as number[][];
        resolvedGeometryType = 'LineString';
      } else if (
        obj.geometryType === 'Polygon' &&
        Array.isArray(obj.coordinates)
      ) {
        const ring = (obj.coordinates as number[][][])[0];
        if (!ring || ring.length < 3) return;
        isClosedPolygon = isPolygonRingClosed(ring);
        rawRing = isClosedPolygon ? ring.slice(0, ring.length - 1) : ring;
        resolvedGeometryType = 'Polygon';
      } else {
        return;
      }

      const origProjectedPts = rawRing.map(([lon, lat]) => {
        const p = map.project([lon, lat]);
        return { x: p.x, y: p.y };
      });
      const session = buildSession(
        origProjectedPts,
        isClosedPolygon,
        resolvedGeometryType,
        rect,
        isBezier
      );
      if (!session) return;

      activeTransformRef.current = session;
      map.dragPan.disable();

      const unprojectPts = (
        pts: Array<{ x: number; y: number }>,
        gType: HorizonGeometryType,
        closed: boolean
      ): number[][] | number[][][] => {
        const geoPts = pts.map((p) => {
          const ll = map.unproject([p.x, p.y]);
          return [Number(ll.lng.toFixed(6)), Number(ll.lat.toFixed(6))];
        });
        if (gType === 'Polygon') {
          const ring =
            closed && geoPts.length > 0 ? [...geoPts, [...geoPts[0]]] : geoPts;
          return [ring];
        }
        return geoPts;
      };

      const onWinMove = (mv: PointerEvent) => {
        const active = activeTransformRef.current;
        if (!active) return;
        const curX = mv.clientX - rect.left;
        const curY = mv.clientY - rect.top;
        let nextPts: Array<{ x: number; y: number }> = active.origProjectedPts;

        if (active.mode === 'resize') {
          const dx = curX - active.startPointerX;
          const dy = curY - active.startPointerY;
          let scaleX = 1;
          let scaleY = 1;

          if (Math.abs(active.origSpanX) >= 2) {
            const signX = active.origSpanX >= 0 ? 1 : -1;
            const targetSpanX = active.origSpanX + dx;
            const clampedSpanX =
              signX * targetSpanX >= 6 ? targetSpanX : signX * 6;
            scaleX = clampedSpanX / active.origSpanX;
          }
          if (Math.abs(active.origSpanY) >= 2) {
            const signY = active.origSpanY >= 0 ? 1 : -1;
            const targetSpanY = active.origSpanY + dy;
            const clampedSpanY =
              signY * targetSpanY >= 6 ? targetSpanY : signY * 6;
            scaleY = clampedSpanY / active.origSpanY;
          }
          if (
            mv.shiftKey &&
            Math.abs(active.origSpanX) >= 2 &&
            Math.abs(active.origSpanY) >= 2
          ) {
            const uniform = Math.max(Math.abs(scaleX), Math.abs(scaleY));
            scaleX = (scaleX >= 0 ? 1 : -1) * uniform;
            scaleY = (scaleY >= 0 ? 1 : -1) * uniform;
          }

          nextPts = active.origProjectedPts.map((p) => ({
            x:
              Math.abs(active.origSpanX) < 2
                ? p.x
                : active.anchorX + (p.x - active.anchorX) * scaleX,
            y:
              Math.abs(active.origSpanY) < 2
                ? p.y
                : active.anchorY + (p.y - active.anchorY) * scaleY,
          }));
        } else if (active.mode === 'rotate') {
          const curAngle = Math.atan2(
            curY - active.centerY,
            curX - active.centerX
          );
          let delta = curAngle - active.startAngle;
          if (mv.shiftKey) {
            const step = Math.PI / 12; // 15-deg snap
            delta = Math.round(delta / step) * step;
          }
          const cos = Math.cos(delta);
          const sin = Math.sin(delta);
          nextPts = active.origProjectedPts.map((p) => {
            const rx = p.x - active.centerX;
            const ry = p.y - active.centerY;
            return {
              x: active.centerX + rx * cos - ry * sin,
              y: active.centerY + rx * sin + ry * cos,
            };
          });
        } else if (active.mode === 'vertex') {
          const dx = curX - active.startPointerX;
          const dy = curY - active.startPointerY;
          const idx = active.vertexIndex;
          const ctrl = active.controlIndices;
          const posInCtrl = ctrl.indexOf(idx);
          const prevCtrl = posInCtrl > 0 ? ctrl[posInCtrl - 1] : idx;
          const nextCtrl =
            posInCtrl >= 0 && posInCtrl < ctrl.length - 1
              ? ctrl[posInCtrl + 1]
              : idx;

          nextPts = active.origProjectedPts.map((p, i) => {
            if (i === idx) {
              return { x: p.x + dx, y: p.y + dy };
            }
            if (!active.isBezier && active.origProjectedPts.length > 24) {
              if (i > prevCtrl && i < idx && idx > prevCtrl) {
                const w = (i - prevCtrl) / (idx - prevCtrl);
                return { x: p.x + dx * w, y: p.y + dy * w };
              }
              if (i > idx && i < nextCtrl && nextCtrl > idx) {
                const w = (nextCtrl - i) / (nextCtrl - idx);
                return { x: p.x + dx * w, y: p.y + dy * w };
              }
            }
            return p;
          });
        }

        if (
          Math.hypot(curX - clientX + rect.left, curY - clientY + rect.top) >= 1.5
        ) {
          active.moved = true;
        }

        if (active.isBezier && nextPts.length === 4) {
          const nextControlPoints = nextPts.map((p) => {
            const ll = map.unproject([p.x, p.y]);
            return [Number(ll.lng.toFixed(6)), Number(ll.lat.toFixed(6))] as [
              number,
              number,
            ];
          });
          const nextCoords = sampleCubicBezierCoordinates(
            nextControlPoints[0],
            nextControlPoints[1],
            nextControlPoints[2],
            nextControlPoints[3],
            28
          );
          const previewObj = {
            id: active.objectId,
            coordinates: nextCoords,
            controlPoints: nextControlPoints,
          };
          geometryPreviewRef.current = previewObj;
          setGeometryPreview(previewObj);
        } else {
          const nextCoords = unprojectPts(
            nextPts,
            active.geometryType,
            active.isClosedPolygon
          );
          const previewObj = { id: active.objectId, coordinates: nextCoords };
          geometryPreviewRef.current = previewObj;
          setGeometryPreview(previewObj);
        }
      };

      const onWinUp = () => {
        window.removeEventListener('pointermove', onWinMove);
        window.removeEventListener('pointerup', onWinUp);
        window.removeEventListener('pointercancel', onWinUp);
        map.dragPan.enable();
        const active = activeTransformRef.current;
        activeTransformRef.current = null;
        const finalPrev = geometryPreviewRef.current;
        geometryPreviewRef.current = null;
        setGeometryPreview(null);
        if (active?.moved && finalPrev && finalPrev.id === active.objectId) {
          useAppStore.getState().workspaceCommands.updateFeatureGeometry(
            active.objectId,
            finalPrev.coordinates,
            finalPrev.controlPoints
              ? { ...active.origStyle, controlPoints: finalPrev.controlPoints }
              : undefined
          );
        }
      };

      window.addEventListener('pointermove', onWinMove);
      window.addEventListener('pointerup', onWinUp);
      window.addEventListener('pointercancel', onWinUp);
    },
    [map]
  );

  const handleResizeHandlePointerDown = useCallback(
    (corner: ResizeCorner) => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!activeBboxOverlay || e.button === 2) return;
      e.preventDefault();
      e.stopPropagation();
      const bbox = activeBboxOverlay;
      beginTransformSession(
        bbox.obj,
        (
          origProjectedPts,
          isClosedPolygon,
          resolvedGeometryType,
          rect,
          isBezier
        ) => {
          const anchorX =
            corner === 'nw' || corner === 'sw' ? bbox.maxX : bbox.minX;
          const anchorY =
            corner === 'nw' || corner === 'ne' ? bbox.maxY : bbox.minY;
          const movingX =
            corner === 'nw' || corner === 'sw' ? bbox.minX : bbox.maxX;
          const movingY =
            corner === 'nw' || corner === 'ne' ? bbox.minY : bbox.maxY;
          return {
            mode: 'resize',
            objectId: bbox.obj.id,
            geometryType: resolvedGeometryType,
            isBezier,
            origStyle: bbox.obj.horizonStyle,
            corner,
            origProjectedPts,
            isClosedPolygon,
            anchorX,
            anchorY,
            origSpanX: movingX - anchorX,
            origSpanY: movingY - anchorY,
            startPointerX: e.clientX - rect.left,
            startPointerY: e.clientY - rect.top,
            moved: false,
          };
        },
        e.clientX,
        e.clientY
      );
    },
    [activeBboxOverlay, beginTransformSession]
  );

  const handleRotateHandlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!activeBboxOverlay || e.button === 2) return;
      e.preventDefault();
      e.stopPropagation();
      const bbox = activeBboxOverlay;
      beginTransformSession(
        bbox.obj,
        (
          origProjectedPts,
          isClosedPolygon,
          resolvedGeometryType,
          rect,
          isBezier
        ) => {
          const centerX = (bbox.minX + bbox.maxX) / 2;
          const centerY = (bbox.minY + bbox.maxY) / 2;
          const px = e.clientX - rect.left;
          const py = e.clientY - rect.top;
          return {
            mode: 'rotate',
            objectId: bbox.obj.id,
            geometryType: resolvedGeometryType,
            isBezier,
            origStyle: bbox.obj.horizonStyle,
            origProjectedPts,
            isClosedPolygon,
            centerX,
            centerY,
            startAngle: Math.atan2(py - centerY, px - centerX),
            moved: false,
          };
        },
        e.clientX,
        e.clientY
      );
    },
    [activeBboxOverlay, beginTransformSession]
  );

  const handleVertexPointerDown = useCallback(
    (vertexIndex: number) => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!activeBboxOverlay || e.button === 2) return;
      e.preventDefault();
      e.stopPropagation();
      const bbox = activeBboxOverlay;
      const controlIndices = bbox.vertices.map((v) => v.index);
      beginTransformSession(
        bbox.obj,
        (
          origProjectedPts,
          isClosedPolygon,
          resolvedGeometryType,
          rect,
          isBezier
        ) => ({
          mode: 'vertex',
          objectId: bbox.obj.id,
          geometryType: resolvedGeometryType,
          isBezier,
          origStyle: bbox.obj.horizonStyle,
          origProjectedPts,
          isClosedPolygon,
          vertexIndex,
          controlIndices,
          startPointerX: e.clientX - rect.left,
          startPointerY: e.clientY - rect.top,
          moved: false,
        }),
        e.clientX,
        e.clientY
      );
    },
    [activeBboxOverlay, beginTransformSession]
  );

  const handleSwipeLockMap = useCallback(
    (locked: boolean) => {
      if (!map) return;
      if (locked) {
        map.dragPan.disable();
      } else {
        map.dragPan.enable();
      }
    },
    [map]
  );

  const handleStartMediaFrameDesktopTranslate = useCallback(
    (obj: MapObject, clientX: number, clientY: number) => {
      if (!map || !containerRef.current) return;
      useAppStore.getState().workspaceCommands.focusObject(obj);
      const rect = containerRef.current.getBoundingClientRect();
      const startLngLat = map.unproject([
        clientX - rect.left,
        clientY - rect.top,
      ]);
      map.dragPan.disable();
      draggingObjRef.current = {
        id: obj.id,
        startLat: startLngLat.lat,
        startLon: startLngLat.lng,
        moved: false,
      };
      const onWinMove = (mv: PointerEvent) => {
        if (!draggingObjRef.current || !map) return;
        const cur = map.unproject([
          mv.clientX - rect.left,
          mv.clientY - rect.top,
        ]);
        const dLat = cur.lat - draggingObjRef.current.startLat;
        const dLon = cur.lng - draggingObjRef.current.startLon;
        if (Math.abs(dLat) > 1e-6 || Math.abs(dLon) > 1e-6) {
          draggingObjRef.current.moved = true;
          setDragTranslatePreview({ id: obj.id, dLat, dLon });
        }
      };
      const onWinUp = () => {
        window.removeEventListener('pointermove', onWinMove);
        window.removeEventListener('pointerup', onWinUp);
        window.removeEventListener('pointercancel', onWinUp);
        map.dragPan.enable();
        const drag = draggingObjRef.current;
        draggingObjRef.current = null;
        const prev = dragTranslatePreviewRef.current;
        setDragTranslatePreview(null);
        if (drag?.moved && prev && prev.id === obj.id) {
          useAppStore
            .getState()
            .workspaceCommands.translateDrawingObject(obj.id, prev.dLat, prev.dLon);
        }
      };
      window.addEventListener('pointermove', onWinMove);
      window.addEventListener('pointerup', onWinUp);
      window.addEventListener('pointercancel', onWinUp);
    },
    [map]
  );

  const finishPolygon = useCallback(async () => {
    const pts = polygonDraftPtsRef.current;
    if (pts.length < 3) {
      setPolygonDraftPts([]);
      return;
    }
    const closedRing = [...pts, pts[0]];
    const anchor = computeGeoAnchor('Polygon', [closedRing]);
    if (!anchor) return;
    const elev = await sharedElevationProvider.getElevation(
      anchor.lat,
      anchor.lon
    );
    const style = draftStyleRef.current;
    useAppStore.getState().workspaceCommands.createDrawingFeature({
      name: t('drawing.defaultNames.polygon'),
      kind: 'landmark',
      lat: anchor.lat,
      lon: anchor.lon,
      groundElevationM: elev.elevationM,
      horizonFeatureType: 'vector_drawing',
      geometryType: 'Polygon',
      coordinates: [closedRing],
      horizonStyle: {
        color: style.color,
        strokeWidth: style.strokeWidth,
        lineDash: style.lineDash,
        roughness: style.roughness,
        fillEnabled: style.fillEnabled,
        fillOpacity: style.fillOpacity,
        scaleMode: 'map_scaled',
        shapeType: 'polygon',
      },
    });
    polygonSessionActiveRef.current = false;
    setPolygonDraftPts([]);
    requestDrawingTool('select');
  }, [requestDrawingTool, t]);

  const handleOverlayPointerDown = useCallback(
    async (e: React.PointerEvent<HTMLDivElement>) => {
      if (!map || !mapLoaded || suppressInteractions) return;
      if (e.button === 2) return; // Ignore right-click
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const lngLat = map.unproject([x, y]);

      if (activeTool === 'text') {
        const elev = await sharedElevationProvider.getElevation(
          lngLat.lat,
          lngLat.lng
        );
        setTextAnchorTarget({
          lat: lngLat.lat,
          lon: lngLat.lng,
          elevM: elev.elevationM,
          screenX: x,
          screenY: y,
          containerWidth: rect.width,
          containerHeight: rect.height,
        });
        return;
      }

      if (activeTool === 'symbol') {
        const elev = await sharedElevationProvider.getElevation(
          lngLat.lat,
          lngLat.lng
        );
        const sym = findSymbolById(draftStyle.activeSymbolId, customSymbolPacks);
        useAppStore.getState().workspaceCommands.createDrawingFeature({
          name: locale === 'en' ? sym.labelEn : sym.labelPl,
          kind: sym.defaultMapKind,
          lat: lngLat.lat,
          lon: lngLat.lng,
          groundElevationM: elev.elevationM,
          horizonFeatureType: 'point_symbol',
          geometryType: 'Point',
          horizonStyle: {
            symbolId: sym.id,
            packId: sym.packId,
            color: draftStyle.color,
            scaleMode: draftStyle.symbolScaleMode,
            sizePx: 28,
          },
        });
        return;
      }

      if (activeTool === 'polygon') {
        const pt: [number, number] = [
          Number(lngLat.lng.toFixed(6)),
          Number(lngLat.lat.toFixed(6)),
        ];
        if (!polygonSessionActiveRef.current) {
          polygonSessionActiveRef.current = true;
          setPolygonDraftPts([pt]);
        } else {
          setPolygonDraftPts((prev) => [...prev, pt]);
        }
        return;
      }

      if (activeTool === 'select') {
        if (!editingLayerId) return;
        const hit = hitTestDrawingObject(map, objects, x, y);
        if (hit) {
          useAppStore.getState().workspaceCommands.focusObject(hit);
          if (hit.layerId === editingLayerId) {
            e.currentTarget.setPointerCapture(e.pointerId);
            map.dragPan.disable();
            draggingObjRef.current = {
              id: hit.id,
              startLat: lngLat.lat,
              startLon: lngLat.lng,
              moved: false,
            };
          }
        }
        return;
      }

      // Vector stroke tools (freehand, line, arrow, curved_arrow, rectangle, circle, media_frame)
      e.currentTarget.setPointerCapture(e.pointerId);
      isDrawingPointerRef.current = true;
      const pt: [number, number] = [
        Number(lngLat.lng.toFixed(6)),
        Number(lngLat.lat.toFixed(6)),
      ];
      if (activeTool === 'rectangle' || activeTool === 'media_frame') {
        activeRectStartRef.current = pt;
        activeRectEndRef.current = pt;
        activeStrokePtsRef.current = [];
        activeCircleCenterRef.current = null;
        activeCircleRadiusRef.current = null;
      } else if (activeTool === 'circle') {
        activeCircleCenterRef.current = pt;
        activeCircleRadiusRef.current = pt;
        activeStrokePtsRef.current = [];
        activeRectStartRef.current = null;
        activeRectEndRef.current = null;
      } else {
        activeStrokePtsRef.current = [pt];
        activeRectStartRef.current = null;
        activeRectEndRef.current = null;
        activeCircleCenterRef.current = null;
        activeCircleRadiusRef.current = null;
      }
      drawFrame();
    },
    [
      activeTool,
      customSymbolPacks,
      draftStyle.activeSymbolId,
      draftStyle.color,
      draftStyle.symbolScaleMode,
      drawFrame,
      editingLayerId,
      locale,
      map,
      mapLoaded,
      objects,
      setTextAnchorTarget,
      suppressInteractions,
    ]
  );

  const handleOverlayPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!map || !mapLoaded) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      pointerPosRef.current = { x, y };
      const lngLat = map.unproject([x, y]);

      if (draggingObjRef.current) {
        const dLat = lngLat.lat - draggingObjRef.current.startLat;
        const dLon = lngLat.lng - draggingObjRef.current.startLon;
        if (Math.abs(dLat) > 1e-6 || Math.abs(dLon) > 1e-6) {
          draggingObjRef.current.moved = true;
          setDragTranslatePreview({
            id: draggingObjRef.current.id,
            dLat,
            dLon,
          });
        }
        return;
      }

      if (activeTool === 'polygon' && polygonDraftPtsRef.current.length > 0) {
        drawFrame();
        return;
      }

      if (!isDrawingPointerRef.current) return;
      const pt: [number, number] = [
        Number(lngLat.lng.toFixed(6)),
        Number(lngLat.lat.toFixed(6)),
      ];

      if (activeTool === 'freehand' || activeTool === 'curved_arrow') {
        const prev = activeStrokePtsRef.current;
        const last = prev[prev.length - 1];
        if (!last) {
          activeStrokePtsRef.current = [pt];
        } else {
          const pLast = map.project(last);
          if (Math.hypot(x - pLast.x, y - pLast.y) >= 4) {
            activeStrokePtsRef.current = [...prev, pt];
          }
        }
      } else if (activeTool === 'line' || activeTool === 'arrow') {
        const first = activeStrokePtsRef.current[0] ?? pt;
        activeStrokePtsRef.current = [first, pt];
      } else if (activeTool === 'rectangle' || activeTool === 'media_frame') {
        activeRectEndRef.current = pt;
      } else if (activeTool === 'circle') {
        activeCircleRadiusRef.current = pt;
      }
      drawFrame();
    },
    [activeTool, drawFrame, map, mapLoaded]
  );

  const handleOverlayPointerUp = useCallback(
    async (e: React.PointerEvent<HTMLDivElement>) => {
      if (draggingObjRef.current) {
        const drag = draggingObjRef.current;
        draggingObjRef.current = null;
        if (map) map.dragPan.enable();
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        const preview = dragTranslatePreviewRef.current;
        setDragTranslatePreview(null);
        if (drag.moved && preview && preview.id === drag.id) {
          useAppStore
            .getState()
            .workspaceCommands.translateDrawingObject(
              drag.id,
              preview.dLat,
              preview.dLon
            );
        }
        return;
      }

      if (!isDrawingPointerRef.current || !map) return;
      isDrawingPointerRef.current = false;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      const style = draftStyleRef.current;
      const { createDrawingFeature } = useAppStore.getState().workspaceCommands;

      if (activeTool === 'circle') {
        const center = activeCircleCenterRef.current;
        const edge = activeCircleRadiusRef.current;
        activeCircleCenterRef.current = null;
        activeCircleRadiusRef.current = null;
        drawFrame();
        if (!center || !edge) return;
        const pC = map.project(center);
        const pE = map.project(edge);
        if (Math.hypot(pE.x - pC.x, pE.y - pC.y) < 10) return;
        const radiusM = Math.max(
          5,
          haversineDistanceM(center[1], center[0], edge[1], edge[0])
        );
        const ring = generateGeodeticCircle(center[0], center[1], radiusM, 36);
        const elev = await sharedElevationProvider.getElevation(
          center[1],
          center[0]
        );
        createDrawingFeature({
          name: t('drawing.defaultNames.circle'),
          kind: 'landmark',
          lat: center[1],
          lon: center[0],
          groundElevationM: elev.elevationM,
          horizonFeatureType: 'vector_drawing',
          geometryType: 'Polygon',
          coordinates: [ring],
          horizonStyle: {
            color: style.color,
            strokeWidth: style.strokeWidth,
            lineDash: style.lineDash,
            roughness: style.roughness,
            fillEnabled: style.fillEnabled,
            fillOpacity: style.fillOpacity,
            scaleMode: 'map_scaled',
            shapeType: 'circle',
          },
        });
        return;
      }

      if (activeTool === 'rectangle' || activeTool === 'media_frame') {
        const p1 = activeRectStartRef.current;
        const p2 = activeRectEndRef.current;
        activeRectStartRef.current = null;
        activeRectEndRef.current = null;
        drawFrame();
        if (!p1 || !p2) return;
        const px1 = map.project(p1);
        const px2 = map.project(p2);
        if (Math.hypot(px2.x - px1.x, px2.y - px1.y) < 10) return;

        const minLon = Math.min(p1[0], p2[0]);
        const maxLon = Math.max(p1[0], p2[0]);
        const minLat = Math.min(p1[1], p2[1]);
        const maxLat = Math.max(p1[1], p2[1]);
        const ring = [
          [minLon, maxLat],
          [maxLon, maxLat],
          [maxLon, minLat],
          [minLon, minLat],
          [minLon, maxLat],
        ];
        const anchorLat = (minLat + maxLat) / 2;
        const anchorLon = (minLon + maxLon) / 2;
        const elev = await sharedElevationProvider.getElevation(
          anchorLat,
          anchorLon
        );
        const isMedia = activeTool === 'media_frame';
        createDrawingFeature({
          name: isMedia
            ? t('drawing.defaultNames.media_frame')
            : t('drawing.defaultNames.rectangle'),
          kind: 'landmark',
          lat: anchorLat,
          lon: anchorLon,
          groundElevationM: elev.elevationM,
          horizonFeatureType: isMedia ? 'media_frame' : 'vector_drawing',
          geometryType: 'Polygon',
          coordinates: [ring],
          horizonStyle: {
            color: style.color,
            strokeWidth: style.strokeWidth,
            lineDash: style.lineDash,
            roughness: isMedia ? 0 : style.roughness,
            fillEnabled: isMedia ? true : style.fillEnabled,
            fillOpacity: isMedia ? 0.06 : style.fillOpacity,
            scaleMode: 'map_scaled',
            shapeType: 'rectangle',
          },
        });
        if (isMedia) requestDrawingTool('select');
        return;
      }

      const pts = activeStrokePtsRef.current;
      activeStrokePtsRef.current = [];
      drawFrame();
      if (pts.length < 2) return;
      const startPx = map.project(pts[0]);
      const endPx = map.project(pts[pts.length - 1]);
      if (
        pts.length === 2 &&
        Math.hypot(endPx.x - startPx.x, endPx.y - startPx.y) < 8
      ) {
        return;
      }

      if (activeTool === 'curved_arrow') {
        const pxPts = pts.map(([lon, lat]) => {
          const p = map.project([lon, lat]);
          return { x: p.x, y: p.y };
        });
        const [cp0, cp1, cp2, cp3] = fitCubicBezierControlPoints(pxPts);
        const geoControlPoints = [cp0, cp1, cp2, cp3].map((p) => {
          const ll = map.unproject([p.x, p.y]);
          return [Number(ll.lng.toFixed(6)), Number(ll.lat.toFixed(6))] as [
            number,
            number,
          ];
        });
        const bezierCoords = sampleCubicBezierCoordinates(
          geoControlPoints[0],
          geoControlPoints[1],
          geoControlPoints[2],
          geoControlPoints[3],
          28
        );
        const anchor = computeGeoAnchor('LineString', bezierCoords) ?? {
          lat: geoControlPoints[0][1],
          lon: geoControlPoints[0][0],
        };
        const elev = await sharedElevationProvider.getElevation(
          anchor.lat,
          anchor.lon
        );
        createDrawingFeature({
          name: t('drawing.defaultNames.curved_arrow'),
          kind: 'landmark',
          lat: anchor.lat,
          lon: anchor.lon,
          groundElevationM: elev.elevationM,
          horizonFeatureType: 'vector_drawing',
          geometryType: 'LineString',
          coordinates: bezierCoords,
          horizonStyle: {
            color: style.color,
            strokeWidth: style.strokeWidth,
            lineDash: style.lineDash,
            roughness: style.roughness,
            scaleMode: 'map_scaled',
            shapeType: 'curved_arrow',
            controlPoints: geoControlPoints,
          },
        });
        return;
      }

      const anchor = computeGeoAnchor('LineString', pts);
      if (!anchor) return;
      const elev = await sharedElevationProvider.getElevation(
        anchor.lat,
        anchor.lon
      );
      const shapeType: VectorShapeType =
        activeTool === 'arrow'
          ? 'arrow'
          : activeTool === 'line'
            ? 'line'
            : 'freehand';
      createDrawingFeature({
        name: t(`drawing.defaultNames.${shapeType}`),
        kind: 'landmark',
        lat: anchor.lat,
        lon: anchor.lon,
        groundElevationM: elev.elevationM,
        horizonFeatureType: 'vector_drawing',
        geometryType: 'LineString',
        coordinates: pts,
        horizonStyle: {
          color: style.color,
          strokeWidth: style.strokeWidth,
          lineDash: style.lineDash,
          roughness: style.roughness,
          scaleMode: 'map_scaled',
          shapeType,
        },
      });
    },
    [activeTool, drawFrame, map, requestDrawingTool, t]
  );

  // Interactive pointer overlay captures events when an active drawing tool is selected
  const capturePointerEvents = !suppressInteractions && activeTool !== 'select';

  const toolbarItems: Array<{
    id: DrawingToolId;
    icon: React.ComponentType<{ className?: string }>;
    labelKey: string;
  }> = useMemo(
    () => [
      { id: 'select', icon: MousePointer2, labelKey: 'drawing.tools.select' },
      { id: 'symbol', icon: Shapes, labelKey: 'drawing.tools.symbol' },
      { id: 'text', icon: Type, labelKey: 'drawing.tools.text' },
      { id: 'freehand', icon: PenTool, labelKey: 'drawing.tools.freehand' },
      { id: 'line', icon: Minus, labelKey: 'drawing.tools.line' },
      { id: 'arrow', icon: ArrowUpRight, labelKey: 'drawing.tools.arrow' },
      {
        id: 'curved_arrow',
        icon: Spline,
        labelKey: 'drawing.tools.curved_arrow',
      },
      { id: 'rectangle', icon: Square, labelKey: 'drawing.tools.rectangle' },
      { id: 'circle', icon: Circle, labelKey: 'drawing.tools.circle' },
      { id: 'polygon', icon: Hexagon, labelKey: 'drawing.tools.polygon' },
      { id: 'media_frame', icon: Frame, labelKey: 'drawing.tools.media_frame' },
    ],
    []
  );

  return (
    <>
      <div
        ref={containerRef}
        data-map-drawing-surface="true"
        className="absolute inset-0 pointer-events-none z-[12]"
      >
        {/* Embedded Media Frame Carousels (rendered beneath canvas stroke borders & bbox) */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-[1]">
          {projectedMediaFrames.map((frame) => (
            <MediaFrameCarousel
              key={frame.obj.id}
              frame={frame}
              interactive={!suppressInteractions && activeTool === 'select'}
              isEditingLayer={Boolean(
                editingLayerId && frame.obj.layerId === editingLayerId
              )}
              onSelectObject={(obj) => workspaceCommands.focusObject(obj)}
              onSwipeLockMap={handleSwipeLockMap}
              onStartDesktopTranslate={handleStartMediaFrameDesktopTranslate}
            />
          ))}
        </div>

        {/* Vector & DTP Frame Canvas */}
        <canvas
          ref={canvasRef}
          className="relative z-[2] w-full h-full block pointer-events-none"
        />

        {/* Projected SVG Symbols & Text Annotations Layer */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none z-[3]">
          {projectedItems.map(({ obj, x, y, scaleMult, color, zIndex }) => {
            const isSelected = obj.id === selectedObjectId;
            const isLockedObj = Boolean(obj.locked);
            const isEditable = obj.layerId === editingLayerId && !isLockedObj;
            const isInactive = obj.status === 'inactive';

            const itemType =
              !obj.horizonFeatureType || obj.horizonFeatureType === 'map_object'
                ? 'point_symbol'
                : obj.horizonFeatureType;

            if (itemType === 'point_symbol') {
              const sym = findSymbolById(
                obj.horizonStyle?.symbolId ??
                  mapObjectKindToDefaultSymbolId(obj.kind),
                customSymbolPacks
              );
              const size = Math.round((obj.horizonStyle?.sizePx ?? 28) * scaleMult);
              const linkedPoi = linkedPoiByObjectId.get(obj.id) ?? null;
              const isDraftLinkedPoi = Boolean(
                poiEditorDraft?.linkMode === 'object' &&
                  poiEditorDraft.linkedObjectId === obj.id
              );
              const isPoiSelected = Boolean(
                linkedPoi && selectedPoiKey === `poi:${linkedPoi.id}`
              );
              const isFavLinked = Boolean(
                linkedPoi &&
                  (favoritedObjectIds.has(obj.id) ||
                    favoritedPoiIds.has(linkedPoi.id) ||
                    (isDraftLinkedPoi &&
                      !poiEditorDraft?.id &&
                      poiEditorDraft?.isFavorite))
              );
              const displayLabel = linkedPoi
                ? linkedPoi.title || obj.name
                : obj.name;

              return (
                <div
                  key={obj.id}
                  style={{
                    left: `${x}px`,
                    top: `${y}px`,
                    zIndex:
                      isSelected || isPoiSelected || isDraftLinkedPoi
                        ? zIndex + 500
                        : linkedPoi
                          ? zIndex + 100
                          : zIndex,
                    opacity: isInactive ? 0.35 : 1,
                  }}
                  onContextMenu={(ev) => {
                    if (suppressInteractions || activeTool !== 'select' || !map) return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const sx = ev.clientX - rect.left;
                    const sy = ev.clientY - rect.top;
                    const ll = map.unproject([sx, sy]);
                    const elev = sharedElevationProvider.getElevationSync(ll.lat, ll.lng);
                    window.dispatchEvent(
                      new CustomEvent<MapContextMenuTarget>(
                        'horizon:open-context-menu',
                        {
                          detail: {
                            lat: ll.lat,
                            lon: ll.lng,
                            elevM: elev.elevationM,
                            screenX: sx,
                            screenY: sy,
                            containerWidth: rect.width,
                            containerHeight: rect.height,
                            hitObject: isLockedObj ? null : obj,
                            inspectObject: obj,
                          },
                        }
                      )
                    );
                  }}
                  onPointerDown={(ev) => {
                    if (
                      ev.button !== 0 ||
                      suppressInteractions ||
                      activeTool !== 'select'
                    )
                      return;
                    ev.stopPropagation();
                    if (!isEditable && linkedPoi && !isDraftLinkedPoi) {
                      usePoiStore
                        .getState()
                        .setSelectedPoiKey(`poi:${linkedPoi.id}`);
                      return;
                    }
                    workspaceCommands.focusObject(obj);
                    if (!canEditOrDragMapObject({ obj, editingLayerId }) || !map) return;
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const lngLat = map.unproject([
                      ev.clientX - rect.left,
                      ev.clientY - rect.top,
                    ]);
                    map.dragPan.disable();
                    draggingObjRef.current = {
                      id: obj.id,
                      startLat: lngLat.lat,
                      startLon: lngLat.lng,
                      moved: false,
                    };
                    const onWinMove = (mv: PointerEvent) => {
                      if (!draggingObjRef.current || !map) return;
                      const cur = map.unproject([
                        mv.clientX - rect.left,
                        mv.clientY - rect.top,
                      ]);
                      const dLat = cur.lat - draggingObjRef.current.startLat;
                      const dLon = cur.lng - draggingObjRef.current.startLon;
                      if (Math.abs(dLat) > 1e-6 || Math.abs(dLon) > 1e-6) {
                        draggingObjRef.current.moved = true;
                        setDragTranslatePreview({ id: obj.id, dLat, dLon });
                      }
                    };
                    const onWinUp = () => {
                      window.removeEventListener('pointermove', onWinMove);
                      window.removeEventListener('pointerup', onWinUp);
                      map.dragPan.enable();
                      const drag = draggingObjRef.current;
                      draggingObjRef.current = null;
                      const prev = dragTranslatePreviewRef.current;
                      setDragTranslatePreview(null);
                      if (drag?.moved && prev && prev.id === obj.id) {
                        useAppStore
                          .getState()
                          .workspaceCommands.translateDrawingObject(
                            obj.id,
                            prev.dLat,
                            prev.dLon
                          );
                      }
                    };
                    window.addEventListener('pointermove', onWinMove);
                    window.addEventListener('pointerup', onWinUp);
                  }}
                  onClick={(ev) => {
                    if (!suppressInteractions && activeTool === 'select') {
                      ev.stopPropagation();
                    }
                  }}
                  className={`absolute -translate-x-1/2 ${
                    linkedPoi
                      ? '-translate-y-full min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 justify-end'
                      : '-translate-y-1/2'
                  } flex flex-col items-center ${
                    activeTool === 'select' && !suppressInteractions
                      ? isEditable
                        ? 'pointer-events-auto cursor-grab'
                        : 'pointer-events-auto cursor-pointer'
                      : 'pointer-events-none'
                  }`}
                >
                  {linkedPoi ? (
                    <>
                      <PoiSymbolCrest
                        symbol={sym}
                        color={color}
                        sizePx={size}
                        isSelected={isSelected || isPoiSelected}
                        isHighPriority={linkedPoi.priority === 'high'}
                        isFavorite={isFavLinked}
                        isDraft={isDraftLinkedPoi}
                      />
                      {displayLabel && (
                        <span
                          className={`absolute top-full left-1/2 -translate-x-1/2 mt-1 px-1.5 py-0.5 rounded-[6px] font-mono text-[10px] leading-tight font-medium whitespace-nowrap shadow-[var(--ring-card)] pointer-events-none ${
                            isSelected || isPoiSelected
                              ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] border border-[var(--accent-primary)]'
                              : isDraftLinkedPoi
                                ? 'bg-[var(--surface-elevated)] text-[var(--text-primary)] border border-[var(--accent-cyan)]'
                                : 'bg-[var(--surface-elevated)]/95 text-[var(--text-primary)] border border-[var(--border-subtle)]'
                          }`}
                        >
                          {displayLabel}
                        </span>
                      )}
                    </>
                  ) : (
                    <>
                      <div
                        className={`rounded-[6px] p-0.5 transition-shadow ${
                          isSelected
                            ? 'ring-2 ring-[var(--accent-cyan)] bg-[var(--surface-elevated)]/75'
                            : ''
                        }`}
                      >
                        <SymbolGlyph symbol={sym} size={size} color={color} />
                      </div>
                      {obj.name && (isSelected || size >= 24) && (
                        <span className="mt-0.5 px-1 rounded-[4px] bg-[var(--surface-elevated)]/85 text-[10px] font-mono text-[var(--text-primary)] whitespace-nowrap shadow-xs">
                          {obj.name}
                        </span>
                      )}
                    </>
                  )}
                </div>
              );
            }

            if (itemType === 'text_annotation') {
              const textSize = obj.horizonStyle?.textSize ?? 'md';
              const basePx = textSize === 'sm' ? 12 : textSize === 'lg' ? 19 : 15;
              const fontSizePx = Math.max(9, Math.round(basePx * scaleMult));
              const useHalo = obj.horizonStyle?.textHalo !== false;
              const content = obj.horizonStyle?.textContent ?? obj.name;

              return (
                <div
                  key={obj.id}
                  style={{
                    left: `${x}px`,
                    top: `${y}px`,
                    zIndex: isSelected ? zIndex + 500 : zIndex,
                    color,
                    fontSize: `${fontSizePx}px`,
                    opacity: isInactive ? 0.4 : 1,
                  }}
                  onContextMenu={(ev) => {
                    if (suppressInteractions || activeTool !== 'select' || !map) return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const sx = ev.clientX - rect.left;
                    const sy = ev.clientY - rect.top;
                    const ll = map.unproject([sx, sy]);
                    const elev = sharedElevationProvider.getElevationSync(ll.lat, ll.lng);
                    window.dispatchEvent(
                      new CustomEvent<MapContextMenuTarget>(
                        'horizon:open-context-menu',
                        {
                          detail: {
                            lat: ll.lat,
                            lon: ll.lng,
                            elevM: elev.elevationM,
                            screenX: sx,
                            screenY: sy,
                            containerWidth: rect.width,
                            containerHeight: rect.height,
                            hitObject: isLockedObj ? null : obj,
                            inspectObject: obj,
                          },
                        }
                      )
                    );
                  }}
                  onPointerDown={(ev) => {
                    if (
                      ev.button !== 0 ||
                      suppressInteractions ||
                      activeTool !== 'select'
                    )
                      return;
                    ev.stopPropagation();
                    workspaceCommands.focusObject(obj);
                    if (!canEditOrDragMapObject({ obj, editingLayerId }) || !map) return;
                    const rect = containerRef.current?.getBoundingClientRect();
                    if (!rect) return;
                    const lngLat = map.unproject([
                      ev.clientX - rect.left,
                      ev.clientY - rect.top,
                    ]);
                    map.dragPan.disable();
                    draggingObjRef.current = {
                      id: obj.id,
                      startLat: lngLat.lat,
                      startLon: lngLat.lng,
                      moved: false,
                    };
                    const onWinMove = (mv: PointerEvent) => {
                      if (!draggingObjRef.current || !map) return;
                      const cur = map.unproject([
                        mv.clientX - rect.left,
                        mv.clientY - rect.top,
                      ]);
                      const dLat = cur.lat - draggingObjRef.current.startLat;
                      const dLon = cur.lng - draggingObjRef.current.startLon;
                      if (Math.abs(dLat) > 1e-6 || Math.abs(dLon) > 1e-6) {
                        draggingObjRef.current.moved = true;
                        setDragTranslatePreview({ id: obj.id, dLat, dLon });
                      }
                    };
                    const onWinUp = () => {
                      window.removeEventListener('pointermove', onWinMove);
                      window.removeEventListener('pointerup', onWinUp);
                      map.dragPan.enable();
                      const drag = draggingObjRef.current;
                      draggingObjRef.current = null;
                      const prev = dragTranslatePreviewRef.current;
                      setDragTranslatePreview(null);
                      if (drag?.moved && prev && prev.id === obj.id) {
                        useAppStore
                          .getState()
                          .workspaceCommands.translateDrawingObject(
                            obj.id,
                            prev.dLat,
                            prev.dLon
                          );
                      }
                    };
                    window.addEventListener('pointermove', onWinMove);
                    window.addEventListener('pointerup', onWinUp);
                  }}
                  onClick={(ev) => {
                    if (!suppressInteractions && activeTool === 'select') {
                      ev.stopPropagation();
                    }
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 font-[family-name:var(--font-display)] font-semibold leading-tight whitespace-nowrap px-1.5 py-0.5 rounded-[4px] ${
                    useHalo
                      ? 'bg-[var(--surface-elevated)]/85 border border-[var(--border-subtle)] shadow-xs'
                      : ''
                  } ${isSelected ? 'ring-2 ring-[var(--accent-cyan)]' : ''} ${
                    activeTool === 'select' && !suppressInteractions
                      ? isEditable
                        ? 'pointer-events-auto cursor-grab'
                        : 'pointer-events-auto cursor-pointer'
                      : 'pointer-events-none'
                  }`}
                >
                  {content}
                </div>
              );
            }

            return null;
          })}
        </div>

        {/* Interactive Bounding Box Handles, Vertex Control Points & Attached Name/Delete Badge */}
        {activeBboxOverlay &&
          !activeBboxOverlay.obj.locked &&
          editingLayerId === activeBboxOverlay.obj.layerId &&
          activeTool === 'select' &&
          !suppressInteractions && (
            <div className="absolute inset-0 pointer-events-none z-[14]">
              {/* Editable Vertex Control Points */}
              {activeBboxOverlay.vertices.map((vertex) => (
                <button
                  key={`v-${vertex.index}`}
                  type="button"
                  title={t('drawing.vertexHandleAria')}
                  aria-label={t('drawing.vertexHandleAria')}
                  onPointerDown={handleVertexPointerDown(vertex.index)}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  style={{ left: `${vertex.x}px`, top: `${vertex.y}px` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 md:w-6 md:h-6 flex items-center justify-center pointer-events-auto cursor-grab active:cursor-grabbing touch-none bg-transparent focus:outline-none"
                >
                  <span className="w-2.5 h-2.5 rounded-full border-2 border-[var(--accent-cyan)] bg-[var(--surface-elevated)] shadow-xs block transition-transform hover:scale-125" />
                </button>
              ))}

              {/* 4 Corner Resize Handles */}
              {(
                [
                  {
                    corner: 'nw' as ResizeCorner,
                    x: activeBboxOverlay.boxLeft,
                    y: activeBboxOverlay.boxTop,
                    cursor: 'cursor-nwse-resize',
                  },
                  {
                    corner: 'ne' as ResizeCorner,
                    x: activeBboxOverlay.boxRight,
                    y: activeBboxOverlay.boxTop,
                    cursor: 'cursor-nesw-resize',
                  },
                  {
                    corner: 'se' as ResizeCorner,
                    x: activeBboxOverlay.boxRight,
                    y: activeBboxOverlay.boxBottom,
                    cursor: 'cursor-nwse-resize',
                  },
                  {
                    corner: 'sw' as ResizeCorner,
                    x: activeBboxOverlay.boxLeft,
                    y: activeBboxOverlay.boxBottom,
                    cursor: 'cursor-nesw-resize',
                  },
                ] as const
              ).map((h) => (
                <button
                  key={h.corner}
                  type="button"
                  title={t('drawing.resizeHandleAria')}
                  aria-label={t('drawing.resizeHandleAria')}
                  onPointerDown={handleResizeHandlePointerDown(h.corner)}
                  onMouseDown={(e) => e.stopPropagation()}
                  onTouchStart={(e) => e.stopPropagation()}
                  style={{ left: `${h.x}px`, top: `${h.y}px` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 md:w-7 md:h-7 flex items-center justify-center pointer-events-auto touch-none bg-transparent ${h.cursor} focus:outline-none`}
                >
                  <span className="w-3 h-3 rounded-[2px] border-2 border-[var(--accent-cyan)] bg-[var(--surface-elevated)] shadow-sm block" />
                </button>
              ))}

              {/* Top-Center Rotation Handle */}
              <button
                type="button"
                title={t('drawing.rotateHandleAria')}
                aria-label={t('drawing.rotateHandleAria')}
                onPointerDown={handleRotateHandlePointerDown}
                onMouseDown={(e) => e.stopPropagation()}
                onTouchStart={(e) => e.stopPropagation()}
                style={{
                  left: `${(activeBboxOverlay.boxLeft + activeBboxOverlay.boxRight) / 2}px`,
                  top: `${activeBboxOverlay.boxTop - 22}px`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 md:w-7 md:h-7 flex items-center justify-center pointer-events-auto touch-none cursor-grab active:cursor-grabbing bg-transparent focus:outline-none"
              >
                <span className="w-5 h-5 rounded-full border border-[var(--accent-cyan)] bg-[var(--surface-elevated)] text-[var(--accent-cyan)] flex items-center justify-center shadow-sm">
                  <RotateCw className="w-3 h-3" />
                </span>
              </button>

              {/* Top-Right Attached Name Badge (5px offset) + Delete Trash Button */}
              {(() => {
                const obj = activeBboxOverlay.obj;
                const attCount = obj.attachments?.length ?? 0;
                const displayLabel =
                  obj.horizonFeatureType === 'media_frame' && attCount > 0
                    ? `${obj.name || t('drawing.selectedFeatureTitle')} · ${attCount}`
                    : obj.name || t('drawing.selectedFeatureTitle');
                const clampedLeft = Math.max(
                  8,
                  Math.min(
                    activeBboxOverlay.boxRight + 5,
                    Math.max(8, activeBboxOverlay.containerWidth - 190)
                  )
                );
                const clampedTop = Math.max(
                  8,
                  Math.min(
                    activeBboxOverlay.boxTop - 2,
                    Math.max(8, activeBboxOverlay.containerHeight - 40)
                  )
                );
                return (
                  <div
                    style={{ left: `${clampedLeft}px`, top: `${clampedTop}px` }}
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className="absolute z-[15] flex items-center gap-1 pointer-events-auto"
                  >
                    <span className="h-[24px] md:h-[22px] px-2 rounded-[6px] border border-[var(--accent-cyan)] bg-[var(--surface-elevated)]/95 text-[var(--text-primary)] font-[family-name:var(--font-display)] font-semibold text-[11px] leading-none flex items-center shadow-sm max-w-[140px] truncate select-none">
                      {displayLabel}
                    </span>
                    <button
                      type="button"
                      title={t('contextMenu.deleteFeature')}
                      aria-label={t('contextMenu.deleteFeature')}
                      onClick={(e) => {
                        e.stopPropagation();
                        workspaceCommands.deleteFeature(obj.id);
                      }}
                      className="min-w-[44px] min-h-[44px] md:min-w-[26px] md:min-h-[26px] md:w-[26px] md:h-[26px] rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)]/95 hover:border-[var(--status-blocked)] hover:text-[var(--status-blocked)] text-[var(--text-muted)] flex items-center justify-center shadow-sm cursor-pointer transition-colors shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })()}
            </div>
          )}

        {/* Interactive Capture Plane for Active Drawing Tools */}
        {capturePointerEvents && (
          <div
            onPointerDown={handleOverlayPointerDown}
            onPointerMove={handleOverlayPointerMove}
            onPointerUp={handleOverlayPointerUp}
            onContextMenu={(e) => {
              e.preventDefault();
              if (!map || !mapLoaded) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const y = e.clientY - rect.top;
              const lngLat = map.unproject([x, y]);
              const sample = sharedElevationProvider.getElevationSync(
                lngLat.lat,
                lngLat.lng
              );
              if (typeof window !== 'undefined') {
                window.dispatchEvent(
                  new CustomEvent<MapContextMenuTarget>(
                    'horizon:open-context-menu',
                    {
                      detail: {
                        lat: lngLat.lat,
                        lon: lngLat.lng,
                        elevM: sample.elevationM,
                        screenX: x,
                        screenY: y,
                        containerWidth: rect.width,
                        containerHeight: rect.height,
                        hitObject: null,
                      },
                    }
                  )
                );
              }
            }}
            onDoubleClick={() => {
              if (activeTool === 'polygon') void finishPolygon();
            }}
            className={`absolute inset-0 pointer-events-auto ${
              activeTool === 'text' ? 'cursor-text' : 'cursor-crosshair'
            }`}
          />
        )}

        {/* Polygon Finish / Cancel Bar (touch & desktop friendly) */}
        {activeTool === 'polygon' && polygonDraftPts.length > 0 && (
          <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] px-3 py-1.5 shadow-[var(--shadow-popover)] pointer-events-auto">
            <span className="text-xs font-mono tabular-nums text-[var(--text-primary)]">
              {t('drawing.polygonPointsCount').replace(
                '{count}',
                String(polygonDraftPts.length)
              )}
            </span>
            <button
              type="button"
              disabled={polygonDraftPts.length < 3}
              onClick={() => void finishPolygon()}
              className="min-h-[38px] md:min-h-[28px] px-2.5 rounded-[6px] bg-[var(--status-clear)] disabled:opacity-40 text-[var(--accent-primary-fg)] text-xs font-mono flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t('drawing.finishPolygonBtn')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                polygonSessionActiveRef.current = false;
                setPolygonDraftPts([]);
              }}
              className="min-h-[38px] md:min-h-[28px] px-2 rounded-[6px] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-muted)] cursor-pointer"
            >
              {t('drawing.cancelBtn')}
            </button>
          </div>
        )}

        {/* Active Text / Symbol Hint Banner */}
        {!suppressInteractions &&
          (activeTool === 'text' || activeTool === 'symbol') && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] rounded-[6px] px-3 py-1.5 text-xs font-mono shadow-[var(--ring-card)] pointer-events-auto max-w-[calc(100%-24px)]">
              <span className="truncate">
                {activeTool === 'text'
                  ? t('drawing.textPlacementHint')
                  : t('drawing.symbolPlacementHint')}
              </span>
              {activeTool === 'symbol' && (
                <button
                  type="button"
                  onClick={() => {
                    if (!map || !containerRef.current) return;
                    const c = map.getCenter();
                    const rect = containerRef.current.getBoundingClientRect();
                    setSymbolPickerTarget({
                      lat: c.lat,
                      lon: c.lng,
                      elevM: 0,
                      screenX: rect.width / 2,
                      screenY: rect.height / 2,
                      containerWidth: rect.width,
                      containerHeight: rect.height,
                    });
                  }}
                  className="px-2 py-0.5 rounded-[4px] bg-[var(--surface-primary)] text-[var(--text-primary)] text-[10px] font-mono shrink-0 cursor-pointer"
                >
                  {t('drawing.chooseSymbolBtn')}
                </button>
              )}
              <button
                type="button"
                onClick={() => requestDrawingTool('select')}
                aria-label={t('drawing.cancelBtn')}
                className="opacity-75 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

        {/* Contextual Floating Dock (Style or Selected Feature Inspector) above Bottom Toolbar */}
        <DrawingFloatingDock />

        {/* Excalidraw-inspired Floating Map Drawing Toolbar */}
        {(drawingBarOpen || activeTool !== 'select') && (
          <div
            role="toolbar"
            aria-label={t('drawing.toolbarAriaLabel')}
            className="absolute bottom-14 md:bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100%-24px)] overflow-x-auto bg-[var(--surface-elevated)]/95 backdrop-blur-md border border-[var(--border-subtle)] rounded-[6px] p-1 shadow-[var(--shadow-popover)] flex items-center gap-1 pointer-events-auto"
          >
            {toolbarItems.map((item) => {
              const Icon = item.icon;
              const active = activeTool === item.id;
              const label = t(item.labelKey);
              return (
                <button
                  key={item.id}
                  type="button"
                  title={label}
                  aria-label={label}
                  aria-pressed={active}
                  onClick={() => requestDrawingTool(item.id)}
                  className={`min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-transparent border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}

            {editingLayerId && (
              <>
                <div className="w-px h-5 bg-[var(--border-subtle)] mx-0.5 shrink-0" />
                <button
                  type="button"
                  disabled={!canUndo}
                  onClick={() => workspaceCommands.undoDraft()}
                  title={t('drawing.undoBtn')}
                  aria-label={t('drawing.undoBtn')}
                  className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 shrink-0 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!canRedo}
                  onClick={() => workspaceCommands.redoDraft()}
                  title={t('drawing.redoBtn')}
                  aria-label={t('drawing.redoBtn')}
                  className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 shrink-0 cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" />
                </button>

                <div className="w-px h-5 bg-[var(--border-subtle)] mx-0.5 shrink-0" />
                {editingLayerName && (
                  <span className="hidden sm:inline-block px-1.5 text-[10px] font-mono text-[var(--text-muted)] max-w-[90px] truncate select-none">
                    {editingLayerName}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => workspaceCommands.commitEditLayer()}
                  title={t('layers.commitEditBtn')}
                  aria-label={t('layers.commitEditBtn')}
                  className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[34px] md:px-2 rounded-[6px] bg-[var(--status-clear)] text-[var(--accent-primary-fg)] text-[11px] font-mono font-medium flex items-center justify-center gap-1 shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">
                    {t('layers.commitEditBtn')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => workspaceCommands.discardEditLayer()}
                  title={t('layers.discardEditBtn')}
                  aria-label={t('layers.discardEditBtn')}
                  className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <div className="w-px h-5 bg-[var(--border-subtle)] mx-0.5 shrink-0" />
            <button
              type="button"
              onClick={() => {
                setActiveTool('select');
                setDrawingBarOpen(false);
              }}
              title={t('app.closeLabel')}
              aria-label={t('app.closeLabel')}
              className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <FloatingTextToolbar />
      <SymbolPickerPopover />
    </>
  );
}
