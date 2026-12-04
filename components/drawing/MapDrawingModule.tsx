'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as maplibregl from 'maplibre-gl';
import {
  ArrowUpRight,
  Check,
  Frame,
  Hexagon,
  Minus,
  MousePointer2,
  PenTool,
  Redo2,
  Shapes,
  Square,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  buildExcalidrawJitterOffset,
  computeGeoAnchor,
  resolveFeatureRenderColor,
  resolveScalePixelMultiplier,
  translateObjectCoordinates,
  type DrawingDraftStyle,
  type DrawingToolId,
} from '@/lib/drawing/drawingTypes';
import { hitTestDrawingObject } from '@/lib/drawing/hitTestDrawing';
import { sharedElevationProvider } from '@/lib/elevation/elevationProvider';
import {
  findSymbolById,
  type SymbolPack,
} from '@/lib/symbols/symbolRegistry';
import type {
  HorizonFeatureType,
  HorizonGeometryType,
  HorizonStyleMetadata,
  MapObject,
  MapObjectKind,
  VectorShapeType,
} from '@/lib/types/domain';
import type { TextAnchorTarget } from './FloatingTextToolbar';
import { SymbolGlyph } from './SymbolGlyph';

export interface NewDrawingFeaturePayload {
  name: string;
  kind: MapObjectKind;
  lat: number;
  lon: number;
  groundElevationM: number;
  horizonFeatureType: HorizonFeatureType;
  geometryType: HorizonGeometryType;
  coordinates?: number[][] | number[][][];
  horizonStyle: HorizonStyleMetadata;
}

interface MapDrawingModuleProps {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
  suppressInteractions: boolean;
  objects: MapObject[];
  editingLayerId: string | null;
  selectedObjectId: string | null;
  activeTool: DrawingToolId;
  draftStyle: DrawingDraftStyle;
  customSymbolPacks: SymbolPack[];
  drawingBarOpen: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onChangeTool: (tool: DrawingToolId) => void;
  onCloseDrawingBar: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSelectObject: (obj: MapObject) => void;
  onCreateFeature: (payload: NewDrawingFeaturePayload) => void;
  onTranslateObject: (objectId: string, dLat: number, dLon: number) => void;
  onUpdateFeatureGeometry?: (
    objectId: string,
    nextCoords: number[][] | number[][][],
    nextStyle?: HorizonStyleMetadata
  ) => void;
  onRequestTextAnchor: (anchor: TextAnchorTarget) => void;
  onRequestSymbolPicker: (target: TextAnchorTarget) => void;
  onRequestContextMenu?: (target: TextAnchorTarget) => void;
}

interface ProjectedOverlayItem {
  obj: MapObject;
  x: number;
  y: number;
  scaleMult: number;
  color: string;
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
          ? buildExcalidrawJitterOffset(seed, idx * 2 + 1 + pass * 31, roughness * 1.45)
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
  objects,
  editingLayerId,
  selectedObjectId,
  activeTool,
  draftStyle,
  customSymbolPacks,
  drawingBarOpen,
  canUndo,
  canRedo,
  onChangeTool,
  onCloseDrawingBar,
  onUndo,
  onRedo,
  onSelectObject,
  onCreateFeature,
  onTranslateObject,
  onRequestTextAnchor,
  onRequestSymbolPicker,
  onRequestContextMenu,
}: MapDrawingModuleProps) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [projectedItems, setProjectedItems] = useState<ProjectedOverlayItem[]>([]);
  const [polygonDraftPts, setPolygonDraftPts] = useState<Array<[number, number]>>([]);
  const [dragTranslatePreview, setDragTranslatePreview] = useState<{
    id: string;
    dLat: number;
    dLon: number;
  } | null>(null);

  const activeStrokePtsRef = useRef<Array<[number, number]>>([]);
  const activeRectStartRef = useRef<[number, number] | null>(null);
  const activeRectEndRef = useRef<[number, number] | null>(null);
  const isDrawingPointerRef = useRef(false);
  const draggingObjRef = useRef<{
    id: string;
    startLat: number;
    startLon: number;
    moved: boolean;
  } | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);

  const objectsRef = useRef(objects);
  const basemapModeRef = useRef(basemapMode);
  const selectedObjectIdRef = useRef(selectedObjectId);
  const draftStyleRef = useRef(draftStyle);
  const activeToolRef = useRef(activeTool);
  const polygonDraftPtsRef = useRef(polygonDraftPts);
  const dragTranslatePreviewRef = useRef(dragTranslatePreview);

  useEffect(() => {
    objectsRef.current = objects;
    basemapModeRef.current = basemapMode;
    selectedObjectIdRef.current = selectedObjectId;
    draftStyleRef.current = draftStyle;
    activeToolRef.current = activeTool;
    polygonDraftPtsRef.current = polygonDraftPts;
    dragTranslatePreviewRef.current = dragTranslatePreview;
  }, [
    objects,
    basemapMode,
    selectedObjectId,
    draftStyle,
    activeTool,
    polygonDraftPts,
    dragTranslatePreview,
  ]);

  const polygonSessionActiveRef = useRef(false);

  // Track polygon tool activation in ref without calling setState synchronously inside effect
  useEffect(() => {
    if (activeTool !== 'polygon') {
      polygonSessionActiveRef.current = false;
    }
  }, [activeTool]);

  const drawFrame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !map || !mapLoaded) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width <= 0 || height <= 0) return;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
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

    const nextProjected: ProjectedOverlayItem[] = [];

    for (const rawObj of objectsRef.current) {
      const obj =
        previewDelta && previewDelta.id === rawObj.id
          ? {
              ...rawObj,
              ...translateObjectCoordinates(
                rawObj,
                previewDelta.dLat,
                previewDelta.dLon
              ),
            }
          : rawObj;

      const fType = obj.horizonFeatureType;
      if (!fType || fType === 'map_object') continue;

      const color = resolveFeatureRenderColor(obj, curBasemap);
      const style = obj.horizonStyle;

      if (fType === 'point_symbol' || fType === 'text_annotation') {
        const pt = map.project([obj.lon, obj.lat]);
        if (pt.x < -80 || pt.y < -80 || pt.x > width + 80 || pt.y > height + 80) {
          continue;
        }
        nextProjected.push({
          obj,
          x: pt.x,
          y: pt.y,
          scaleMult: resolveScalePixelMultiplier(style?.scaleMode, zoom),
          color,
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

        if (
          obj.geometryType === 'LineString' &&
          projectedPts.length >= 2
        ) {
          drawSketchyPolyline(ctx, projectedPts, obj.id, roughness, false);
          if (style?.shapeType === 'arrow' && projectedPts.length >= 2) {
            ctx.setLineDash([]);
            drawArrowHead(
              ctx,
              projectedPts[projectedPts.length - 2],
              projectedPts[projectedPts.length - 1],
              strokeWidth
            );
          }
        } else if (
          obj.geometryType === 'Polygon' &&
          projectedPts.length >= 3
        ) {
          const pts = projectedPts;
          if (fType === 'media_frame') {
            // DTP Publication-style frame: crisp border + diagonal X lines from corner to corner
            ctx.save();
            ctx.globalAlpha = 0.08;
            ctx.beginPath();
            pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            ctx.beginPath();
            pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
            ctx.closePath();
            ctx.stroke();

            // Draw diagonals if rectangular 4+1 polygon
            if (pts.length >= 4) {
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

            // Compact frame caption badge inside top-left of frame
            const minX = Math.min(...pts.map((p) => p.x));
            const minY = Math.min(...pts.map((p) => p.y));
            const attCount = obj.attachments?.length ?? 0;
            const label = attCount > 0 ? `${obj.name} · ${attCount}` : obj.name;
            ctx.font = '500 10px "JetBrains Mono", monospace';
            const textW = Math.min(180, ctx.measureText(label).width + 10);
            ctx.save();
            ctx.setLineDash([]);
            ctx.fillStyle = curBasemap === 'dark' ? '#121212' : '#ffffff';
            ctx.globalAlpha = 0.9;
            ctx.fillRect(minX, Math.max(4, minY - 18), textW, 16);
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.strokeRect(minX, Math.max(4, minY - 18), textW, 16);
            ctx.fillStyle = curBasemap === 'dark' ? '#f2f2f2' : '#171717';
            ctx.fillText(label, minX + 5, Math.max(4, minY - 18) + 11.5, textW - 8);
            ctx.restore();
          } else {
            // Standard vector polygon / rectangle
            const fillOp = style?.fillOpacity ?? 0.1;
            if (fillOp > 0) {
              ctx.save();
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

        if (isSelected && editingLayerId) {
          const anchorPt = map.project([obj.lon, obj.lat]);
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = curBasemap === 'dark' ? '#67b8cc' : '#0e7490';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(anchorPt.x, anchorPt.y, 10, 0, Math.PI * 2);
          ctx.stroke();

          // Bounding Box with resize & rotation handles for vector drawings and media frames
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
            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.strokeStyle = curBasemap === 'dark' ? '#67b8cc' : '#0e7490';
            ctx.lineWidth = 1.25;
            ctx.strokeRect(minX - 6, minY - 6, maxX - minX + 12, maxY - minY + 12);

            const handleSize = 8;
            ctx.setLineDash([]);
            ctx.fillStyle = curBasemap === 'dark' ? '#ededed' : '#171717';
            ctx.fillRect(
              minX - 6 - handleSize / 2,
              minY - 6 - handleSize / 2,
              handleSize,
              handleSize
            );
            ctx.fillRect(
              maxX + 6 - handleSize / 2,
              minY - 6 - handleSize / 2,
              handleSize,
              handleSize
            );
            ctx.fillRect(
              maxX + 6 - handleSize / 2,
              maxY + 6 - handleSize / 2,
              handleSize,
              handleSize
            );
            ctx.fillRect(
              minX - 6 - handleSize / 2,
              maxY + 6 - handleSize / 2,
              handleSize,
              handleSize
            );

            const centerX = (minX + maxX) / 2;
            const topY = minY - 6;
            ctx.beginPath();
            ctx.moveTo(centerX, topY);
            ctx.lineTo(centerX, topY - 20);
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(centerX, topY - 20, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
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
      drawSketchyPolyline(ctx, pts, 'active-preview', style.roughness, false);
      if (tool === 'arrow') {
        ctx.setLineDash([]);
        drawArrowHead(ctx, pts[pts.length - 2], pts[pts.length - 1], style.strokeWidth);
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
  }, [map, mapLoaded, editingLayerId]);

  // Redraw when data, style, or map camera changes
  useEffect(() => {
    drawFrame();
  }, [drawFrame, objects, basemapMode, selectedObjectId, polygonDraftPts, dragTranslatePreview]);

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

    const handleMapStartDrag = (e: maplibregl.MapMouseEvent | maplibregl.MapTouchEvent) => {
      if (suppressInteractions || activeToolRef.current !== 'select' || !editingLayerId) return;
      if ('originalEvent' in e && 'button' in e.originalEvent && e.originalEvent.button === 2) {
        return;
      }
      const hit = hitTestDrawingObject(map, objectsRef.current, e.point.x, e.point.y);
      if (
        !hit ||
        hit.layerId !== editingLayerId ||
        (hit.horizonFeatureType !== 'vector_drawing' && hit.horizonFeatureType !== 'media_frame')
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
      onSelectObject(hit);

      const onMove = (mv: maplibregl.MapMouseEvent | maplibregl.MapTouchEvent) => {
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
          onTranslateObject(drag.id, prev.dLat, prev.dLon);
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
  }, [map, mapLoaded, suppressInteractions, editingLayerId, onSelectObject, onTranslateObject]);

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

  const finishPolygon = useCallback(async () => {
    const pts = polygonDraftPtsRef.current;
    if (pts.length < 3) {
      setPolygonDraftPts([]);
      return;
    }
    const closedRing = [...pts, pts[0]];
    const anchor = computeGeoAnchor('Polygon', [closedRing]);
    if (!anchor) return;
    const elev = await sharedElevationProvider.getElevation(anchor.lat, anchor.lon);
    const style = draftStyleRef.current;
    onCreateFeature({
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
        fillOpacity: style.fillOpacity,
        scaleMode: 'map_scaled',
        shapeType: 'polygon',
      },
    });
    polygonSessionActiveRef.current = false;
    setPolygonDraftPts([]);
    onChangeTool('select');
  }, [onChangeTool, onCreateFeature, t]);

  const handleOverlayPointerDown = useCallback(
    async (e: React.PointerEvent<HTMLDivElement>) => {
      if (!map || !mapLoaded || suppressInteractions) return;
      if (e.button === 2) return; // Ignore right-click
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const lngLat = map.unproject([x, y]);

      if (activeTool === 'text') {
        const elev = await sharedElevationProvider.getElevation(lngLat.lat, lngLat.lng);
        onRequestTextAnchor({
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
        const elev = await sharedElevationProvider.getElevation(lngLat.lat, lngLat.lng);
        const sym = findSymbolById(draftStyle.activeSymbolId, customSymbolPacks);
        onCreateFeature({
          name: sym.labelPl,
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
          onSelectObject(hit);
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

      // Vector stroke tools (freehand, line, arrow, rectangle, media_frame)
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
      } else {
        activeStrokePtsRef.current = [pt];
        activeRectStartRef.current = null;
        activeRectEndRef.current = null;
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
      map,
      mapLoaded,
      objects,
      onCreateFeature,
      onRequestTextAnchor,
      onSelectObject,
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

      if (activeTool === 'freehand') {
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
          onTranslateObject(drag.id, preview.dLat, preview.dLon);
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
        const elev = await sharedElevationProvider.getElevation(anchorLat, anchorLon);
        const isMedia = activeTool === 'media_frame';
        onCreateFeature({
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
            fillOpacity: isMedia ? 0.06 : style.fillOpacity,
            scaleMode: 'map_scaled',
            shapeType: 'rectangle',
          },
        });
        if (isMedia) onChangeTool('select');
        return;
      }

      const pts = activeStrokePtsRef.current;
      activeStrokePtsRef.current = [];
      drawFrame();
      if (pts.length < 2) return;
      const startPx = map.project(pts[0]);
      const endPx = map.project(pts[pts.length - 1]);
      if (pts.length === 2 && Math.hypot(endPx.x - startPx.x, endPx.y - startPx.y) < 8) {
        return;
      }

      const anchor = computeGeoAnchor('LineString', pts);
      if (!anchor) return;
      const elev = await sharedElevationProvider.getElevation(anchor.lat, anchor.lon);
      const shapeType: VectorShapeType =
        activeTool === 'arrow'
          ? 'arrow'
          : activeTool === 'line'
            ? 'line'
            : 'freehand';
      onCreateFeature({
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
    [activeTool, drawFrame, map, onChangeTool, onCreateFeature, onTranslateObject, t]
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
      { id: 'rectangle', icon: Square, labelKey: 'drawing.tools.rectangle' },
      { id: 'polygon', icon: Hexagon, labelKey: 'drawing.tools.polygon' },
      { id: 'media_frame', icon: Frame, labelKey: 'drawing.tools.media_frame' },
    ],
    []
  );

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none z-[12]">
      {/* Vector & DTP Frame Canvas */}
      <canvas ref={canvasRef} className="w-full h-full block pointer-events-none" />

      {/* Projected SVG Symbols & Text Annotations Layer */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {projectedItems.map(({ obj, x, y, scaleMult, color }) => {
          const isSelected = obj.id === selectedObjectId;
          const isEditable = obj.layerId === editingLayerId;
          const isInactive = obj.status === 'inactive';

          if (obj.horizonFeatureType === 'point_symbol') {
            const sym = findSymbolById(obj.horizonStyle?.symbolId, customSymbolPacks);
            const size = Math.round((obj.horizonStyle?.sizePx ?? 28) * scaleMult);
            return (
              <div
                key={obj.id}
                style={{
                  left: `${x}px`,
                  top: `${y}px`,
                  opacity: isInactive ? 0.35 : 1,
                }}
                onPointerDown={(ev) => {
                  if (suppressInteractions || activeTool !== 'select') return;
                  ev.stopPropagation();
                  onSelectObject(obj);
                  if (!isEditable || !map) return;
                  const rect = containerRef.current?.getBoundingClientRect();
                  if (!rect) return;
                  const lngLat = map.unproject([ev.clientX - rect.left, ev.clientY - rect.top]);
                  map.dragPan.disable();
                  draggingObjRef.current = {
                    id: obj.id,
                    startLat: lngLat.lat,
                    startLon: lngLat.lng,
                    moved: false,
                  };
                  const onWinMove = (mv: PointerEvent) => {
                    if (!draggingObjRef.current || !map) return;
                    const cur = map.unproject([mv.clientX - rect.left, mv.clientY - rect.top]);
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
                      onTranslateObject(obj.id, prev.dLat, prev.dLon);
                    }
                  };
                  window.addEventListener('pointermove', onWinMove);
                  window.addEventListener('pointerup', onWinUp);
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center ${
                  activeTool === 'select' && !suppressInteractions
                    ? isEditable
                      ? 'pointer-events-auto cursor-grab'
                      : 'pointer-events-auto cursor-pointer'
                    : 'pointer-events-none'
                }`}
              >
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
              </div>
            );
          }

          if (obj.horizonFeatureType === 'text_annotation') {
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
                  color,
                  fontSize: `${fontSizePx}px`,
                  opacity: isInactive ? 0.4 : 1,
                }}
                onPointerDown={(ev) => {
                  if (suppressInteractions || activeTool !== 'select') return;
                  ev.stopPropagation();
                  onSelectObject(obj);
                  if (!isEditable || !map) return;
                  const rect = containerRef.current?.getBoundingClientRect();
                  if (!rect) return;
                  const lngLat = map.unproject([ev.clientX - rect.left, ev.clientY - rect.top]);
                  map.dragPan.disable();
                  draggingObjRef.current = {
                    id: obj.id,
                    startLat: lngLat.lat,
                    startLon: lngLat.lng,
                    moved: false,
                  };
                  const onWinMove = (mv: PointerEvent) => {
                    if (!draggingObjRef.current || !map) return;
                    const cur = map.unproject([mv.clientX - rect.left, mv.clientY - rect.top]);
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
                      onTranslateObject(obj.id, prev.dLat, prev.dLon);
                    }
                  };
                  window.addEventListener('pointermove', onWinMove);
                  window.addEventListener('pointerup', onWinUp);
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

      {/* Interactive Capture Plane for Active Drawing Tools */}
      {capturePointerEvents && (
        <div
          onPointerDown={handleOverlayPointerDown}
          onPointerMove={handleOverlayPointerMove}
          onPointerUp={handleOverlayPointerUp}
          onContextMenu={(e) => {
            e.preventDefault();
            if (!map || !mapLoaded || !onRequestContextMenu) return;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            const lngLat = map.unproject([x, y]);
            const sample = sharedElevationProvider.getElevationSync(lngLat.lat, lngLat.lng);
            onRequestContextMenu({
              lat: lngLat.lat,
              lon: lngLat.lng,
              elevM: sample.elevationM,
              screenX: x,
              screenY: y,
              containerWidth: rect.width,
              containerHeight: rect.height,
            });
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
      {!suppressInteractions && (activeTool === 'text' || activeTool === 'symbol') && (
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
                onRequestSymbolPicker({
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
            onClick={() => onChangeTool('select')}
            aria-label={t('drawing.cancelBtn')}
            className="opacity-75 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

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
                onClick={() => onChangeTool(item.id)}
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
                onClick={onUndo}
                title={t('drawing.undoBtn')}
                aria-label={t('drawing.undoBtn')}
                className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 shrink-0 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!canRedo}
                onClick={onRedo}
                title={t('drawing.redoBtn')}
                aria-label={t('drawing.redoBtn')}
                className="min-w-[44px] min-h-[44px] md:min-w-[34px] md:min-h-[34px] rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] disabled:opacity-30 shrink-0 cursor-pointer"
              >
                <Redo2 className="w-4 h-4" />
              </button>
            </>
          )}

          <div className="w-px h-5 bg-[var(--border-subtle)] mx-0.5 shrink-0" />
          <button
            type="button"
            onClick={() => {
              onChangeTool('select');
              onCloseDrawingBar();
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
  );
}
