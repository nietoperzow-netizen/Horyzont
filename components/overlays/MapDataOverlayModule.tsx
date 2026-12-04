'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type * as maplibregl from 'maplibre-gl';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Cloud,
  CloudRain,
  CloudSun,
  Edit2,
  Eye,
  EyeOff,
  Gauge,
  Move,
  Pencil,
  RefreshCw,
  Settings,
  SlidersHorizontal,
  Square,
  Thermometer,
  Trash2,
  WifiOff,
  Wind,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type {
  MapContextMenuSection,
  MapContextMenuTarget,
  MapContextOverlayProvider,
} from '@/lib/map/contextMenuTypes';
import {
  calculateRegionalBounds,
  DEFAULT_REGIONAL_BUFFER_KM,
  fetchOpenMeteoGrid,
  formatCompassBearing,
  getNearestLocationName,
  isPointInsideBox,
  MIN_WEATHER_ROI_SPAN_DEG,
  normalizeBoundingBox,
  REGIONAL_BUFFER_OPTIONS,
  sampleWeatherGridAt,
} from '@/lib/overlays/openMeteoAdapter';
import {
  clearOverlayCacheSnapshot,
  loadOverlayCache,
  saveOverlayCache,
} from '@/lib/overlays/overlayCache';
import {
  DEFAULT_WIND_RENDER_OPTIONS,
  OPEN_METEO_LAYERS,
} from '@/lib/overlays/overlayRegistry';
import type {
  OverlayBoundingBox,
  WeatherAreaROI,
  WeatherLayerId,
  WeatherPointSample,
  WindRenderOptions,
} from '@/lib/overlays/types';
import {
  buildScalarFieldCanvas,
  createWindParticles,
  renderWeatherOverlayFrame,
  type WindParticle,
} from './weatherCanvasRenderer';
import { WindOptionsModal } from './WindOptionsModal';

export interface MapOverlaySlotContext {
  map: maplibregl.Map | null;
  mapLoaded: boolean;
  basemapMode: 'osm' | 'dark';
  isOffgrid: boolean;
  suppressInteractions: boolean;
  topRightControlHost: HTMLElement | null;
  onRegisterContextProvider?: (provider: MapContextOverlayProvider | null) => void;
}

type HandleKey = 'nw' | 'ne' | 'se' | 'sw' | 'n' | 'e' | 's' | 'w';
type DrawMode =
  | 'idle'
  | 'drawing_ready'
  | 'drawing_drag'
  | 'drawing_second_point'
  | 'drawing_preview';

const MIN_CORNER_SPAN_DEG = MIN_WEATHER_ROI_SPAN_DEG;

function getLayerIcon(layerId: WeatherLayerId) {
  switch (layerId) {
    case 'wind':
      return Wind;
    case 'precipitation':
      return CloudRain;
    case 'clouds':
      return Cloud;
    case 'temperature':
      return Thermometer;
    case 'pressure_visibility':
      return Gauge;
  }
}

export function MapDataOverlayModule({
  map,
  mapLoaded,
  basemapMode,
  isOffgrid,
  suppressInteractions,
  topRightControlHost,
  onRegisterContextProvider,
}: MapOverlaySlotContext) {
  const { t, locale } = useI18n();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [globalWeatherActive, setGlobalWeatherActive] = useState(true);
  const [drawMode, setDrawMode] = useState<DrawMode>('idle');
  const [areas, setAreas] = useState<WeatherAreaROI[]>([]);
  const [activeAreaId, setActiveAreaId] = useState<string | null>(null);
  const [editingAreaId, setEditingAreaId] = useState<string | null>(null);
  const [renamingAreaId, setRenamingAreaId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [previewBounds, setPreviewBounds] = useState<OverlayBoundingBox | null>(null);
  const [drawingEndScreenPos, setDrawingEndScreenPos] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [activeLayers, setActiveLayers] = useState<WeatherLayerId[]>(['wind']);
  const [windOptions, setWindOptions] = useState<WindRenderOptions>(() => ({
    ...DEFAULT_WIND_RENDER_OPTIONS,
  }));
  const [windOptionsModalOpen, setWindOptionsModalOpen] = useState(false);
  const [hourIndex, setHourIndex] = useState(0);
  const [regionalBufferKm, setRegionalBufferKm] = useState<number>(DEFAULT_REGIONAL_BUFFER_KM);
  const [clipToRoi, setClipToRoi] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [inspectedCoords, setInspectedCoords] = useState<{
    lat: number;
    lon: number;
  } | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [handlePixels, setHandlePixels] = useState<Record<
    HandleKey,
    { x: number; y: number }
  > | null>(null);
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageOverlayRef = useRef<HTMLDivElement | null>(null);
  const particlesRef = useRef<WindParticle[]>([]);
  const fetchAbortRef = useRef<AbortController | null>(null);
  const cacheHydratedRef = useRef(false);
  const drawStartRef = useRef<{
    screenX: number;
    screenY: number;
    lat: number;
    lon: number;
  } | null>(null);
  const firstCornerRef = useRef<{ lat: number; lon: number } | null>(null);
  const draggingHandleRef = useRef<HandleKey | null>(null);
  const originalBoundsBeforeEditRef = useRef<OverlayBoundingBox | null>(null);

  // Refs for frame loop & event handlers
  const areasRef = useRef(areas);
  const activeAreaIdRef = useRef(activeAreaId);
  const editingAreaIdRef = useRef(editingAreaId);
  const previewBoundsRef = useRef(previewBounds);
  const globalWeatherActiveRef = useRef(globalWeatherActive);
  const basemapModeRef = useRef(basemapMode);
  const reducedMotionRef = useRef(reducedMotion);
  const suppressRef = useRef(suppressInteractions);
  const drawModeRef = useRef(drawMode);
  const windOptionsRef = useRef(windOptions);
  const regionalBufferKmRef = useRef(regionalBufferKm);
  const clipToRoiRef = useRef(clipToRoi);

  useEffect(() => {
    areasRef.current = areas;
    activeAreaIdRef.current = activeAreaId;
    editingAreaIdRef.current = editingAreaId;
    previewBoundsRef.current = previewBounds;
    globalWeatherActiveRef.current = globalWeatherActive;
    basemapModeRef.current = basemapMode;
    reducedMotionRef.current = reducedMotion;
    suppressRef.current = suppressInteractions;
    drawModeRef.current = drawMode;
    windOptionsRef.current = windOptions;
    regionalBufferKmRef.current = regionalBufferKm;
    clipToRoiRef.current = clipToRoi;
  }, [
    areas,
    activeAreaId,
    editingAreaId,
    previewBounds,
    globalWeatherActive,
    basemapMode,
    reducedMotion,
    suppressInteractions,
    drawMode,
    windOptions,
    regionalBufferKm,
    clipToRoi,
  ]);

  // Hydrate isolated cache on mount safely without clobbering stored areas
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const cached = loadOverlayCache();
      setGlobalWeatherActive(cached.globalWeatherActive);
      setHourIndex(cached.hourIndex);
      setActiveLayers(cached.activeLayers);
      if (cached.windOptions) {
        setWindOptions(cached.windOptions);
      }
      if (cached.regionalBufferKm) {
        setRegionalBufferKm(cached.regionalBufferKm);
      }
      if (typeof cached.clipToRoi === 'boolean') {
        setClipToRoi(cached.clipToRoi);
      }

      if (cached.areas && cached.areas.length > 0) {
        setAreas(cached.areas);
        setActiveAreaId(cached.activeAreaId ?? cached.areas[0].id);
        const allParticles: WindParticle[] = [];
        for (const area of cached.areas) {
          allParticles.push(...createWindParticles(area.bounds, area.id));
        }
        particlesRef.current = allParticles;
      }
      cacheHydratedRef.current = true;

      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        setReducedMotion(mq.matches);
      }
    });

    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      const listener = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      mq.addEventListener('change', listener);
      return () => {
        active = false;
        mq.removeEventListener('change', listener);
      };
    }
    return () => {
      active = false;
    };
  }, []);

  // Persist cache only after hydration finishes
  useEffect(() => {
    if (!cacheHydratedRef.current) return;
    saveOverlayCache({
      version: 2,
      areas,
      activeAreaId,
      globalWeatherActive,
      hourIndex,
      activeLayers,
      windOptions,
      regionalBufferKm,
      clipToRoi,
    });
  }, [
    areas,
    activeAreaId,
    globalWeatherActive,
    hourIndex,
    activeLayers,
    windOptions,
    regionalBufferKm,
    clipToRoi,
  ]);

  // Close palette / rename / edit / draw on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (renamingAreaId) {
          setRenamingAreaId(null);
        } else if (drawMode !== 'idle') {
          setDrawMode('idle');
          setPreviewBounds(null);
          setDrawingEndScreenPos(null);
          firstCornerRef.current = null;
        } else if (editingAreaId) {
          if (originalBoundsBeforeEditRef.current) {
            const orig = originalBoundsBeforeEditRef.current;
            setAreas((prev) =>
              prev.map((a) => (a.id === editingAreaId ? { ...a, bounds: orig } : a))
            );
          }
          originalBoundsBeforeEditRef.current = null;
          setEditingAreaId(null);
        } else if (paletteOpen) {
          setPaletteOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [drawMode, editingAreaId, paletteOpen, renamingAreaId]);

  const activeArea = useMemo(() => {
    return areas.find((a) => a.id === activeAreaId) ?? areas[0] ?? null;
  }, [areas, activeAreaId]);

  const editingArea = useMemo(() => {
    return editingAreaId ? areas.find((a) => a.id === editingAreaId) ?? null : null;
  }, [areas, editingAreaId]);

  // Fetch Open-Meteo grid for specified ROI with regional buffer
  const loadWeatherForArea = useCallback(
    async (areaId: string, areaBounds: OverlayBoundingBox, bufferOverrideKm?: number) => {
      if (isOffgrid) return;
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      setIsLoading(true);
      setErrorMsg(null);
      try {
        const effBuffer = bufferOverrideKm ?? regionalBufferKmRef.current;
        const regionalBounds = calculateRegionalBounds(areaBounds, effBuffer);
        const nextSnapshot = await fetchOpenMeteoGrid(regionalBounds, controller.signal);
        if (!controller.signal.aborted) {
          setAreas((prev) =>
            prev.map((a) =>
              a.id === areaId
                ? {
                    ...a,
                    snapshot: nextSnapshot,
                    hourIndex: a.hourIndex >= nextSnapshot.hours.length ? 0 : a.hourIndex,
                  }
                : a
            )
          );
          particlesRef.current = [
            ...particlesRef.current.filter((p) => p.areaId !== areaId),
            ...createWindParticles(regionalBounds, areaId),
          ];
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMsg(t('overlays.fetchError'));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [isOffgrid, t]
  );

  const handleSelectRegionalBuffer = useCallback(
    (newKm: number) => {
      setRegionalBufferKm(newKm);
      regionalBufferKmRef.current = newKm;
      if (activeArea) {
        loadWeatherForArea(activeArea.id, activeArea.bounds, newKm);
      }
    },
    [activeArea, loadWeatherForArea]
  );

  // Offscreen scalar bitmaps per area
  const scalarCanvasMap = useMemo(() => {
    const mapOfCanvases = new Map<string, HTMLCanvasElement | null>();
    if (typeof document === 'undefined') return mapOfCanvases;

    for (const area of areas) {
      if (!area.snapshot) {
        mapOfCanvases.set(area.id, null);
        continue;
      }
      const sc = buildScalarFieldCanvas({
        snapshot: area.snapshot,
        hourIndex: area.hourIndex,
        activeLayers: area.activeLayers,
        basemapMode,
      });
      mapOfCanvases.set(area.id, sc);
    }
    return mapOfCanvases;
  }, [areas, basemapMode]);

  const scalarCanvasMapRef = useRef(scalarCanvasMap);
  useEffect(() => {
    scalarCanvasMapRef.current = scalarCanvasMap;
  }, [scalarCanvasMap]);

  // Recompute pixel handles ONLY for the area actively being modified
  const updateHandlePositions = useCallback(() => {
    if (!map || !mapLoaded || !editingArea || !globalWeatherActiveRef.current) {
      setHandlePixels(null);
      return;
    }
    const b = editingArea.bounds;
    const midLon = (b.west + b.east) / 2;
    const midLat = (b.south + b.north) / 2;
    const nw = map.project([b.west, b.north]);
    const ne = map.project([b.east, b.north]);
    const se = map.project([b.east, b.south]);
    const sw = map.project([b.west, b.south]);
    const n = map.project([midLon, b.north]);
    const e = map.project([b.east, midLat]);
    const s = map.project([midLon, b.south]);
    const w = map.project([b.west, midLat]);
    setHandlePixels({
      nw: { x: nw.x, y: nw.y },
      ne: { x: ne.x, y: ne.y },
      se: { x: se.x, y: se.y },
      sw: { x: sw.x, y: sw.y },
      n: { x: n.x, y: n.y },
      e: { x: e.x, y: e.y },
      s: { x: s.x, y: s.y },
      w: { x: w.x, y: w.y },
    });
  }, [map, mapLoaded, editingArea]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) updateHandlePositions();
    });
    return () => {
      active = false;
    };
  }, [editingArea, globalWeatherActive, updateHandlePositions]);

  // Disable map dragPan while drawing
  useEffect(() => {
    if (!map) return;
    if (drawMode !== 'idle' && drawMode !== 'drawing_preview') {
      map.dragPan.disable();
    } else if (!draggingHandleRef.current) {
      map.dragPan.enable();
    }
  }, [drawMode, map]);

  // Keep canvas synced with map camera, resize, preview, and wind animation
  useEffect(() => {
    if (!map || !mapLoaded) return;

    let rafId: number | null = null;
    const drawFrame = (advanceParticles: boolean) => {
      if (!canvasRef.current) return;
      renderWeatherOverlayFrame({
        canvas: canvasRef.current,
        map,
        areas: areasRef.current,
        activeAreaId: activeAreaIdRef.current,
        editingAreaId: editingAreaIdRef.current,
        globalWeatherActive: globalWeatherActiveRef.current,
        previewBounds: previewBoundsRef.current,
        scalarCanvasMap: scalarCanvasMapRef.current,
        particles: particlesRef.current,
        reducedMotion: reducedMotionRef.current,
        basemapMode: basemapModeRef.current,
        advanceParticles,
        windOptions: windOptionsRef.current,
        clipToRoi: clipToRoiRef.current,
      });
    };

    const handleCameraChange = () => {
      updateHandlePositions();
      drawFrame(false);
    };

    map.on('move', handleCameraChange);
    map.on('zoom', handleCameraChange);
    map.on('resize', handleCameraChange);

    let resizeObs: ResizeObserver | null = null;
    if (stageOverlayRef.current && typeof ResizeObserver !== 'undefined') {
      const el = stageOverlayRef.current;
      queueMicrotask(() => {
        if (el) {
          setStageSize({
            width: el.clientWidth || 800,
            height: el.clientHeight || 600,
          });
        }
      });
      resizeObs = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          setStageSize({
            width: Math.round(entry.contentRect.width) || 800,
            height: Math.round(entry.contentRect.height) || 600,
          });
        }
        updateHandlePositions();
        drawFrame(false);
      });
      resizeObs.observe(el);
    }

    // Point readout inspection inside any ROI
    let lastInspectAt = 0;
    const inspectAtLngLat = (lat: number, lon: number, force = false) => {
      if (
        drawModeRef.current !== 'idle' ||
        draggingHandleRef.current ||
        suppressRef.current
      ) {
        return;
      }
      const now = performance.now();
      if (!force && now - lastInspectAt < 85) return;
      lastInspectAt = now;

      const matched = areasRef.current.find((a) => isPointInsideBox(lat, lon, a.bounds));
      if (matched) {
        if (force && matched.id !== activeAreaIdRef.current) {
          setActiveAreaId(matched.id);
        }
        setInspectedCoords({ lat, lon });
      }
    };

    const handleMouseMove = (e: maplibregl.MapMouseEvent) => {
      inspectAtLngLat(e.lngLat.lat, e.lngLat.lng, false);
    };
    const handleClick = (e: maplibregl.MapMouseEvent) => {
      inspectAtLngLat(e.lngLat.lat, e.lngLat.lng, true);
    };

    map.on('mousemove', handleMouseMove);
    map.on('click', handleClick);

    const animateWind = () => {
      const hasAnimatedWind =
        globalWeatherActiveRef.current &&
        areasRef.current.some(
          (a) => a.snapshot && a.activeLayers.includes('wind')
        ) &&
        !reducedMotionRef.current;

      if (hasAnimatedWind && canvasRef.current) {
        drawFrame(true);
        rafId = window.requestAnimationFrame(animateWind);
      } else {
        drawFrame(false);
      }
    };

    animateWind();

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      resizeObs?.disconnect();
      map.off('move', handleCameraChange);
      map.off('zoom', handleCameraChange);
      map.off('resize', handleCameraChange);
      map.off('mousemove', handleMouseMove);
      map.off('click', handleClick);
    };
  }, [
    map,
    mapLoaded,
    areas,
    activeAreaId,
    editingAreaId,
    previewBounds,
    scalarCanvasMap,
    globalWeatherActive,
    basemapMode,
    reducedMotion,
    windOptions,
    clipToRoi,
    updateHandlePositions,
  ]);

  // Inspected point readout
  const inspectedSample = useMemo<WeatherPointSample | null>(() => {
    if (!inspectedCoords || !activeArea || !activeArea.snapshot) return null;
    if (!isPointInsideBox(inspectedCoords.lat, inspectedCoords.lon, activeArea.bounds)) {
      return null;
    }
    return sampleWeatherGridAt(
      activeArea.snapshot,
      activeArea.hourIndex,
      inspectedCoords.lat,
      inspectedCoords.lon
    );
  }, [activeArea, inspectedCoords]);

  // Actions
  const handleStartDrawArea = useCallback(() => {
    setErrorMsg(null);
    setEditingAreaId(null);
    setGlobalWeatherActive(true);
    firstCornerRef.current = null;
    drawStartRef.current = null;
    setPreviewBounds(null);
    setDrawingEndScreenPos(null);
    setDrawMode('drawing_ready');
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setPaletteOpen(false);
    }
  }, []);

  const handleStartModifyArea = useCallback(
    (areaId: string) => {
      const target = areasRef.current.find((a) => a.id === areaId);
      if (!target) return;
      originalBoundsBeforeEditRef.current = { ...target.bounds };
      setGlobalWeatherActive(true);
      setDrawMode('idle');
      setPreviewBounds(null);
      setActiveAreaId(areaId);
      setEditingAreaId(areaId);
    },
    []
  );

  const handleConfirmModifyArea = () => {
    if (!editingArea) return;
    const modifiedId = editingArea.id;
    const modifiedBounds = editingArea.bounds;
    originalBoundsBeforeEditRef.current = null;
    setEditingAreaId(null);
    particlesRef.current = [
      ...particlesRef.current.filter((p) => p.areaId !== modifiedId),
      ...createWindParticles(modifiedBounds, modifiedId),
    ];
    loadWeatherForArea(modifiedId, modifiedBounds);
  };

  const handleCancelModifyArea = () => {
    if (editingAreaId && originalBoundsBeforeEditRef.current) {
      const orig = originalBoundsBeforeEditRef.current;
      setAreas((prev) =>
        prev.map((a) => (a.id === editingAreaId ? { ...a, bounds: orig } : a))
      );
    }
    originalBoundsBeforeEditRef.current = null;
    setEditingAreaId(null);
  };

  const handleDeleteAreaById = useCallback((areaId: string) => {
    setAreas((prev) => {
      const next = prev.filter((a) => a.id !== areaId);
      setActiveAreaId((curActive) =>
        curActive === areaId ? next[0]?.id ?? null : curActive
      );
      return next;
    });
    setEditingAreaId((curEdit) => (curEdit === areaId ? null : curEdit));
    setRenamingAreaId((curRen) => (curRen === areaId ? null : curRen));
    particlesRef.current = particlesRef.current.filter((p) => p.areaId !== areaId);
  }, []);

  const handleOpenRenameArea = useCallback((areaId: string) => {
    const found = areasRef.current.find((a) => a.id === areaId);
    if (!found) return;
    setRenameDraft(found.name);
    setRenamingAreaId(areaId);
  }, []);

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingAreaId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      setAreas((prev) =>
        prev.map((a) => (a.id === renamingAreaId ? { ...a, name: trimmed } : a))
      );
    }
    setRenamingAreaId(null);
  };

  const handleResetAllAreas = () => {
    fetchAbortRef.current?.abort();
    const cleared = clearOverlayCacheSnapshot();
    setAreas(cleared.areas);
    setActiveAreaId(null);
    setEditingAreaId(null);
    setRenamingAreaId(null);
    setPreviewBounds(null);
    setDrawingEndScreenPos(null);
    setInspectedCoords(null);
    setErrorMsg(null);
    setDrawMode('idle');
    firstCornerRef.current = null;
    particlesRef.current = [];
  };

  const handleToggleLayer = (layerId: WeatherLayerId) => {
    if (!activeArea) return;
    setGlobalWeatherActive(true);
    setAreas((prev) =>
      prev.map((a) => {
        if (a.id !== activeArea.id) return a;
        const nextLayers = a.activeLayers.includes(layerId)
          ? a.activeLayers.filter((id) => id !== layerId)
          : [...a.activeLayers, layerId];
        return { ...a, activeLayers: nextLayers };
      })
    );
  };

  // Register weather overlay context provider into the global application MapContextMenu
  useEffect(() => {
    if (!onRegisterContextProvider) return;
    const provider: MapContextOverlayProvider = (
      target: MapContextMenuTarget
    ): MapContextMenuSection[] => {
      const hitArea = areasRef.current.find((a) =>
        isPointInsideBox(target.lat, target.lon, a.bounds)
      );

      if (!hitArea) {
        return [
          {
            id: 'weather-empty',
            title: t('overlays.paletteTitle'),
            actions: [
              {
                id: 'weather-draw-new',
                label: t('overlays.drawAreaBtn'),
                icon: 'weather_draw',
                tone: 'accent',
                onSelect: () => handleStartDrawArea(),
              },
            ],
          },
        ];
      }

      return [
        {
          id: `weather-area-${hitArea.id}`,
          title: `${t('overlays.paletteTitle')} · ${hitArea.name}`,
          actions: [
            {
              id: 'weather-modify',
              label: t('overlays.modifyArea'),
              icon: 'weather_modify',
              tone: 'accent',
              onSelect: () => handleStartModifyArea(hitArea.id),
            },
            {
              id: 'weather-refresh',
              label: t('overlays.refreshBtn'),
              icon: 'weather_refresh',
              onSelect: () => {
                setActiveAreaId(hitArea.id);
                setGlobalWeatherActive(true);
                loadWeatherForArea(hitArea.id, hitArea.bounds);
              },
            },
            {
              id: 'weather-rename',
              label: t('overlays.renameArea'),
              icon: 'weather_rename',
              onSelect: () => handleOpenRenameArea(hitArea.id),
            },
            {
              id: 'weather-delete',
              label: t('overlays.deleteArea'),
              icon: 'weather_delete',
              tone: 'danger',
              onSelect: () => handleDeleteAreaById(hitArea.id),
            },
          ],
        },
      ];
    };

    onRegisterContextProvider(provider);
    return () => onRegisterContextProvider(null);
  }, [
    handleDeleteAreaById,
    handleOpenRenameArea,
    handleStartDrawArea,
    handleStartModifyArea,
    loadWeatherForArea,
    onRegisterContextProvider,
    t,
  ]);

  // Drawing pointer handlers
  const getRelativePointerGeo = (clientX: number, clientY: number) => {
    if (!map || !stageOverlayRef.current) return null;
    const rect = stageOverlayRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const lngLat = map.unproject([x, y]);
    return { x, y, lat: lngLat.lat, lon: lngLat.lng };
  };

  const handleDrawPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawMode === 'idle' || drawMode === 'drawing_preview' || !map) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getRelativePointerGeo(e.clientX, e.clientY);
    if (!pt) return;

    drawStartRef.current = {
      screenX: pt.x,
      screenY: pt.y,
      lat: pt.lat,
      lon: pt.lon,
    };
    if (drawMode === 'drawing_ready') {
      setDrawMode('drawing_drag');
    }
  };

  const handleDrawPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawMode === 'idle' || drawMode === 'drawing_preview' || !map) return;
    const pt = getRelativePointerGeo(e.clientX, e.clientY);
    if (!pt) return;

    if (drawMode === 'drawing_drag' && drawStartRef.current) {
      const dist = Math.hypot(
        pt.x - drawStartRef.current.screenX,
        pt.y - drawStartRef.current.screenY
      );
      if (dist > 8) {
        setPreviewBounds(normalizeBoundingBox(drawStartRef.current, pt));
      }
    } else if (drawMode === 'drawing_second_point' && firstCornerRef.current) {
      setPreviewBounds(normalizeBoundingBox(firstCornerRef.current, pt));
    }
  };

  const handleDrawPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drawMode === 'idle' || drawMode === 'drawing_preview' || !map) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    const pt = getRelativePointerGeo(e.clientX, e.clientY);
    if (!pt) return;

    const start = drawStartRef.current;
    const movedDist = start
      ? Math.hypot(pt.x - start.screenX, pt.y - start.screenY)
      : 0;

    if (movedDist > 12 && start && !firstCornerRef.current) {
      const nb = normalizeBoundingBox(start, pt);
      setPreviewBounds(nb);
      setDrawingEndScreenPos({ x: pt.x, y: pt.y });
      setDrawMode('drawing_preview');
      return;
    }

    if (!firstCornerRef.current) {
      firstCornerRef.current = { lat: pt.lat, lon: pt.lon };
      setDrawMode('drawing_second_point');
      setPreviewBounds(normalizeBoundingBox(firstCornerRef.current, pt));
    } else {
      const nb = normalizeBoundingBox(firstCornerRef.current, pt);
      setPreviewBounds(nb);
      setDrawingEndScreenPos({ x: pt.x, y: pt.y });
      setDrawMode('drawing_preview');
    }
  };

  // Confirm drawn preview bounds -> create new WeatherAreaROI
  const handleConfirmPreview = () => {
    if (!previewBounds) return;
    const centerLat = (previewBounds.north + previewBounds.south) / 2;
    const centerLon = (previewBounds.east + previewBounds.west) / 2;
    const autoName = getNearestLocationName(centerLat, centerLon);
    const newId = `area-${Date.now()}`;

    const newArea: WeatherAreaROI = {
      id: newId,
      name: autoName,
      bounds: previewBounds,
      snapshot: null,
      activeLayers: activeLayers.length > 0 ? [...activeLayers] : ['wind'],
      hourIndex: 0,
    };

    particlesRef.current = [
      ...particlesRef.current,
      ...createWindParticles(previewBounds, newId),
    ];

    setGlobalWeatherActive(true);
    setAreas((prev) => [...prev, newArea]);
    setActiveAreaId(newId);
    setPreviewBounds(null);
    setDrawingEndScreenPos(null);
    setDrawMode('idle');
    firstCornerRef.current = null;
    drawStartRef.current = null;
    setPaletteOpen(true);
    loadWeatherForArea(newId, previewBounds);
  };

  const handleCancelPreview = () => {
    setPreviewBounds(null);
    setDrawingEndScreenPos(null);
    setDrawMode('idle');
    firstCornerRef.current = null;
    drawStartRef.current = null;
  };

  // Draggable corner & edge handles when modifying an area
  const handleResizePointerDown =
    (handle: HandleKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!map || !editingArea) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingHandleRef.current = handle;
      map.dragPan.disable();
    };

  const handleResizePointerMove =
    (handle: HandleKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (draggingHandleRef.current !== handle || !map || !editingArea) return;
      e.preventDefault();
      e.stopPropagation();
      const pt = getRelativePointerGeo(e.clientX, e.clientY);
      if (!pt) return;

      const cur = editingArea.bounds;
      let next: OverlayBoundingBox = { ...cur };

      if (handle === 'nw') {
        next.west = Math.min(pt.lon, cur.east - MIN_CORNER_SPAN_DEG);
        next.north = Math.max(pt.lat, cur.south + MIN_CORNER_SPAN_DEG);
      } else if (handle === 'ne') {
        next.east = Math.max(pt.lon, cur.west + MIN_CORNER_SPAN_DEG);
        next.north = Math.max(pt.lat, cur.south + MIN_CORNER_SPAN_DEG);
      } else if (handle === 'se') {
        next.east = Math.max(pt.lon, cur.west + MIN_CORNER_SPAN_DEG);
        next.south = Math.min(pt.lat, cur.north - MIN_CORNER_SPAN_DEG);
      } else if (handle === 'sw') {
        next.west = Math.min(pt.lon, cur.east - MIN_CORNER_SPAN_DEG);
        next.south = Math.min(pt.lat, cur.north - MIN_CORNER_SPAN_DEG);
      } else if (handle === 'n') {
        next.north = Math.max(pt.lat, cur.south + MIN_CORNER_SPAN_DEG);
      } else if (handle === 's') {
        next.south = Math.min(pt.lat, cur.north - MIN_CORNER_SPAN_DEG);
      } else if (handle === 'e') {
        next.east = Math.max(pt.lon, cur.west + MIN_CORNER_SPAN_DEG);
      } else if (handle === 'w') {
        next.west = Math.min(pt.lon, cur.east - MIN_CORNER_SPAN_DEG);
      }

      const norm = {
        west: Number(next.west.toFixed(5)),
        south: Number(next.south.toFixed(5)),
        east: Number(next.east.toFixed(5)),
        north: Number(next.north.toFixed(5)),
      };

      setAreas((prev) =>
        prev.map((a) => (a.id === editingArea.id ? { ...a, bounds: norm } : a))
      );
    };

  const handleResizePointerUp =
    (handle: HandleKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (draggingHandleRef.current !== handle) return;
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      draggingHandleRef.current = null;
      if (map && drawModeRef.current === 'idle') {
        map.dragPan.enable();
      }
    };

  const [areaMoveState, setAreaMoveState] = useState<{
    startLat: number;
    startLon: number;
    initialBounds: OverlayBoundingBox;
  } | null>(null);

  const handleAreaMovePointerDown =
    (isEditing: boolean) => (e: React.PointerEvent<HTMLElement>) => {
      const stageEl = stageOverlayRef.current;
      if (!map || !stageEl) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      const rect = stageEl.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      const lngLat = map.unproject([x, y]);

      const bounds = isEditing ? editingArea?.bounds : previewBounds;
      if (!bounds) return;

      setAreaMoveState({
        startLat: lngLat.lat,
        startLon: lngLat.lng,
        initialBounds: { ...bounds },
      });
      map.dragPan.disable();
    };

  const handleAreaMovePointerMove =
    (isEditing: boolean) => (e: React.PointerEvent<HTMLElement>) => {
      const stageEl = stageOverlayRef.current;
      const moveStart = areaMoveState;
      if (!map || !stageEl || !moveStart) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = stageEl.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      const lngLat = map.unproject([x, y]);

      const { startLat, startLon, initialBounds } = moveStart;
      const dLat = lngLat.lat - startLat;
      const dLon = lngLat.lng - startLon;

      const next: OverlayBoundingBox = {
        west: Number((initialBounds.west + dLon).toFixed(5)),
        east: Number((initialBounds.east + dLon).toFixed(5)),
        south: Number((initialBounds.south + dLat).toFixed(5)),
        north: Number((initialBounds.north + dLat).toFixed(5)),
      };

      if (isEditing && editingAreaId) {
        setAreas((prev) =>
          prev.map((a) => (a.id === editingAreaId ? { ...a, bounds: next } : a))
        );
      } else {
        setPreviewBounds(next);
      }
    };

  const handleAreaMovePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!areaMoveState) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    setAreaMoveState(null);
    if (map && drawModeRef.current === 'idle') {
      map.dragPan.enable();
    }
  };

  const currentHourSlice = activeArea?.snapshot?.hours[activeArea.hourIndex] ?? null;
  const maxHourIndex = Math.max(0, (activeArea?.snapshot?.hours.length ?? 48) - 1);

  const formattedHourLabel = useMemo(() => {
    if (!activeArea || !currentHourSlice) {
      return (activeArea?.hourIndex ?? 0) === 0
        ? t('overlays.timelineNow')
        : t('overlays.timelineOffsetHours').replace(
            '{hours}',
            String(activeArea?.hourIndex ?? 0)
          );
    }
    try {
      const date = new Date(currentHourSlice.timeIso);
      const timeStr = date.toLocaleString(locale === 'pl' ? 'pl-PL' : 'en-GB', {
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
      return (activeArea.hourIndex ?? 0) === 0
        ? `${t('overlays.timelineNow')} (${timeStr})`
        : `+${activeArea.hourIndex}h (${timeStr})`;
    } catch {
      return `+${activeArea.hourIndex}h`;
    }
  }, [activeArea, currentHourSlice, locale, t]);

  const fetchedTimeLabel = useMemo(() => {
    if (!activeArea?.snapshot?.fetchedAtIso) return null;
    try {
      return new Date(activeArea.snapshot.fetchedAtIso).toLocaleTimeString(
        locale === 'pl' ? 'pl-PL' : 'en-GB',
        { hour: '2-digit', minute: '2-digit' }
      );
    } catch {
      return null;
    }
  }, [activeArea, locale]);

  // Dual behavior trigger buttons beneath zoom/center controls:
  // - Mobile (< md): CloudSun toggles weather ON/OFF (or opens palette if 0 areas); SlidersHorizontal opens layers palette
  // - Tablet/Desktop (>= md): CloudSun opens/closes the layers palette; optional Eye button toggles weather ON/OFF when areas exist
  const triggerButtons = (
    <div className="flex flex-col items-end gap-1">
      {/* Mobile-first primary weather render toggle + secondary palette button */}
      <div className="flex md:hidden items-center gap-1">
        <button
          type="button"
          onClick={() => setPaletteOpen((prev) => !prev)}
          title={t('overlays.selectLayersBtn')}
          aria-label={t('overlays.selectLayersBtn')}
          aria-expanded={paletteOpen}
          className={`min-w-[44px] min-h-[44px] rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)] ${
            paletteOpen
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-elevated)]/95 backdrop-blur-md border-[var(--border-subtle)] text-[var(--text-primary)]'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            if (areas.length === 0) {
              setGlobalWeatherActive(true);
              setPaletteOpen(true);
            } else {
              setGlobalWeatherActive((prev) => !prev);
            }
          }}
          title={
            globalWeatherActive
              ? t('overlays.weatherToggleOn')
              : t('overlays.weatherToggleOff')
          }
          aria-label={t('overlays.triggerTitle')}
          className={`min-w-[44px] min-h-[44px] rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)] ${
            globalWeatherActive && areas.length > 0
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-elevated)]/95 backdrop-blur-md border-[var(--border-subtle)] text-[var(--text-primary)]'
          }`}
        >
          <CloudSun className="w-4 h-4" />
        </button>
      </div>

      {/* Tablet & Desktop: CloudSun opens/closes layers palette + quick ON/OFF eye toggle when areas exist */}
      <div className="hidden md:flex items-center gap-1">
        {areas.length > 0 && (
          <button
            type="button"
            onClick={() => setGlobalWeatherActive((prev) => !prev)}
            title={
              globalWeatherActive
                ? t('overlays.weatherToggleOn')
                : t('overlays.weatherToggleOff')
            }
            aria-label={
              globalWeatherActive
                ? t('overlays.weatherToggleOn')
                : t('overlays.weatherToggleOff')
            }
            className={`w-8 h-8 rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)] ${
              globalWeatherActive
                ? 'bg-[var(--surface-elevated)]/95 border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                : 'bg-[var(--surface-elevated)]/95 border-[var(--border-subtle)] text-[var(--text-muted)]'
            }`}
          >
            {globalWeatherActive ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={() => setPaletteOpen((prev) => !prev)}
          title={t('overlays.triggerTitle')}
          aria-label={t('overlays.triggerTitle')}
          aria-expanded={paletteOpen}
          className={`w-8 h-8 rounded-[6px] border flex items-center justify-center cursor-pointer transition-colors shadow-[var(--ring-card)] ${
            paletteOpen || (globalWeatherActive && areas.length > 0)
              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
              : 'bg-[var(--surface-elevated)]/95 backdrop-blur-md border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
          }`}
        >
          <CloudSun className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const stageW = stageSize.width;
  const stageH = stageSize.height;

  return (
    <div
      ref={stageOverlayRef}
      className="absolute inset-0 pointer-events-none z-[5]"
    >
      {/* Portal trigger button right beneath zoom/center stack */}
      {topRightControlHost && createPortal(triggerButtons, topRightControlHost)}

      {/* Strictly clipped Canvas for preview & weather visualizations */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Active Drawing Interaction Plane */}
      {drawMode !== 'idle' && drawMode !== 'drawing_preview' && (
        <>
          <div
            onPointerDown={handleDrawPointerDown}
            onPointerMove={handleDrawPointerMove}
            onPointerUp={handleDrawPointerUp}
            className="absolute inset-0 z-10 pointer-events-auto cursor-crosshair touch-none"
          />
          <div className="absolute top-14 left-3 z-20 pointer-events-auto flex items-center gap-2 bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] rounded-[6px] px-3 py-1.5 text-xs font-mono shadow-[var(--shadow-popover)] max-w-[calc(100%-24px)]">
            <Square className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {drawMode === 'drawing_second_point'
                ? t('overlays.drawingSecondCornerHint')
                : t('overlays.drawingBannerHint')}
            </span>
            <button
              type="button"
              onClick={handleCancelPreview}
              className="min-h-[32px] px-2 py-0.5 rounded-[4px] bg-[var(--surface-primary)]/15 hover:bg-[var(--surface-primary)]/25 text-[11px] font-mono shrink-0 cursor-pointer"
            >
              {t('overlays.cancelDrawBtn')}
            </button>
          </div>
        </>
      )}

      {/* Confirm & Delete & Move Icon Buttons right at drawing completion point */}
      {drawMode === 'drawing_preview' && drawingEndScreenPos && (
        <div
          style={{
            left: `${Math.min(Math.max(12, stageW - 220), Math.max(12, drawingEndScreenPos.x - 50))}px`,
            top: `${Math.min(Math.max(60, stageH - 64), Math.max(56, drawingEndScreenPos.y + 14))}px`,
          }}
          className="absolute z-30 pointer-events-auto flex items-center gap-1.5 bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] p-1.5 shadow-[var(--shadow-popover)]"
        >
          <button
            type="button"
            onPointerDown={handleAreaMovePointerDown(false)}
            onPointerMove={handleAreaMovePointerMove(false)}
            onPointerUp={handleAreaMovePointerUp}
            onPointerCancel={handleAreaMovePointerUp}
            title={t('overlays.moveAreaAria')}
            aria-label={t('overlays.moveAreaAria')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[32px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[var(--text-primary)] flex items-center justify-center gap-1 px-2.5 text-xs font-medium cursor-move touch-none"
          >
            <Move className="w-4 h-4" />
            <span className="hidden sm:inline">{t('overlays.moveAreaAria')}</span>
          </button>
          <button
            type="button"
            onClick={handleConfirmPreview}
            title={t('overlays.confirmDrawBtn')}
            aria-label={t('overlays.confirmDrawBtn')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[32px] rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] flex items-center justify-center gap-1 px-2.5 text-xs font-medium cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span className="hidden sm:inline">{t('overlays.confirmDrawBtn')}</span>
          </button>
          <button
            type="button"
            onClick={handleCancelPreview}
            title={t('overlays.cancelDrawBtn')}
            aria-label={t('overlays.cancelDrawBtn')}
            className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-[32px] rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[var(--status-blocked)] flex items-center justify-center gap-1 px-2.5 text-xs font-medium cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">{t('overlays.cancelDrawBtn')}</span>
          </button>
        </div>
      )}

      {/* Active Area Resize Mode Banner & 8 Handles & Inline Renaming & Move Button */}
      {editingArea && drawMode === 'idle' && (
        <div className="absolute top-14 left-3 z-20 pointer-events-auto flex flex-wrap items-center gap-2 bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] rounded-[6px] px-3 py-1.5 text-xs font-mono shadow-[var(--shadow-popover)] max-w-[calc(100%-24px)]">
          <Pencil className="w-3.5 h-3.5 text-[var(--accent-cyan)] shrink-0" />
          <input
            type="text"
            value={editingArea.name}
            onChange={(e) => {
              const val = e.target.value;
              setAreas((prev) =>
                prev.map((a) => (a.id === editingAreaId ? { ...a, name: val } : a))
              );
            }}
            placeholder={t('overlays.renameArea')}
            aria-label={t('overlays.renameArea')}
            className="bg-[var(--canvas-bg)] border border-[var(--border-subtle)] focus:border-[var(--accent-cyan)] rounded-[4px] px-2 py-1 text-xs text-[var(--text-primary)] font-mono max-w-[150px]"
          />
          <button
            type="button"
            onPointerDown={handleAreaMovePointerDown(true)}
            onPointerMove={handleAreaMovePointerMove(true)}
            onPointerUp={handleAreaMovePointerUp}
            onPointerCancel={handleAreaMovePointerUp}
            title={t('overlays.moveAreaAria')}
            aria-label={t('overlays.moveAreaAria')}
            className="min-h-[32px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[var(--text-primary)] text-[11px] flex items-center gap-1 cursor-move touch-none"
          >
            <Move className="w-3.5 h-3.5" />
            <span>{t('overlays.moveAreaAria')}</span>
          </button>
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={handleConfirmModifyArea}
              className="min-h-[32px] px-2.5 py-1 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t('overlays.confirmModifyBtn')}</span>
            </button>
            <button
              type="button"
              onClick={handleCancelModifyArea}
              className="min-h-[32px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-[var(--text-muted)] hover:text-[var(--text-primary)] text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t('overlays.cancelModifyBtn')}</span>
            </button>
          </div>
        </div>
      )}

      {handlePixels &&
        editingArea &&
        drawMode === 'idle' &&
        !suppressInteractions && (
          <div
            onPointerDown={handleAreaMovePointerDown(true)}
            onPointerMove={handleAreaMovePointerMove(true)}
            onPointerUp={handleAreaMovePointerUp}
            onPointerCancel={handleAreaMovePointerUp}
            style={{
              left: `${Math.min(handlePixels.nw.x, handlePixels.sw.x)}px`,
              top: `${Math.min(handlePixels.nw.y, handlePixels.ne.y)}px`,
              width: `${Math.max(20, Math.abs(handlePixels.ne.x - handlePixels.nw.x))}px`,
              height: `${Math.max(20, Math.abs(handlePixels.se.y - handlePixels.ne.y))}px`,
            }}
            className="absolute z-[12] pointer-events-auto cursor-move touch-none bg-transparent"
            title={t('overlays.moveAreaAria')}
          />
        )}

      {handlePixels &&
        editingArea &&
        drawMode === 'idle' &&
        !suppressInteractions &&
        (['nw', 'ne', 'se', 'sw', 'n', 'e', 's', 'w'] as HandleKey[]).map((hKey) => {
          const pos = handlePixels[hKey];
          const isCorner =
            hKey === 'nw' || hKey === 'ne' || hKey === 'se' || hKey === 'sw';
          const cursorClass =
            hKey === 'nw' || hKey === 'se'
              ? 'cursor-nwse-resize'
              : hKey === 'ne' || hKey === 'sw'
                ? 'cursor-nesw-resize'
                : hKey === 'n' || hKey === 's'
                  ? 'cursor-ns-resize'
                  : 'cursor-ew-resize';

          return (
            <button
              key={hKey}
              type="button"
              aria-label={
                isCorner ? t('overlays.cornerHandleAria') : t('overlays.edgeHandleAria')
              }
              onPointerDown={handleResizePointerDown(hKey)}
              onPointerMove={handleResizePointerMove(hKey)}
              onPointerUp={handleResizePointerUp(hKey)}
              onPointerCancel={handleResizePointerUp(hKey)}
              style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-[14] w-11 h-11 md:w-7 md:h-7 flex items-center justify-center pointer-events-auto touch-none bg-transparent ${cursorClass} focus:outline-none`}
            >
              {isCorner ? (
                <span className="w-3.5 h-3.5 rounded-[2px] border-2 border-[var(--accent-cyan)] bg-[var(--surface-elevated)] shadow-sm block" />
              ) : (
                <span
                  className={`${
                    hKey === 'n' || hKey === 's' ? 'w-5 h-2' : 'w-2 h-5'
                  } rounded-[2px] border border-[var(--accent-cyan)] bg-[var(--surface-elevated)] shadow-sm block`}
                />
              )}
            </button>
          );
        })}

      {/* Inline Area Rename Modal (replaces window.prompt) */}
      {renamingAreaId && (
        <div className="absolute inset-0 z-40 pointer-events-auto bg-[var(--canvas-bg)]/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveRename}
            className="w-full max-w-[320px] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-[family-name:var(--font-display)] text-sm font-medium text-[var(--text-primary)]">
                {t('overlays.renameArea')}
              </h4>
              <button
                type="button"
                onClick={() => setRenamingAreaId(null)}
                aria-label={t('app.closeLabel')}
                className="w-7 h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              placeholder={t('overlays.renamePrompt')}
              className="w-full min-h-[40px] px-2.5 py-1.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-sm text-[var(--text-primary)] focus:outline-none focus:border-[var(--border-strong)]"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingAreaId(null)}
                className="min-h-[36px] px-3 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                {t('overlays.cancelDrawBtn')}
              </button>
              <button
                type="submit"
                className="min-h-[36px] px-3 py-1 rounded-[6px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] text-xs font-medium cursor-pointer"
              >
                {t('overlays.renameSaveBtn')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Floating Modal Palette ("Pogodowe warstwy mapy") */}
      {paletteOpen && (
        <div
          role="dialog"
          aria-label={t('overlays.paletteTitle')}
          className="pointer-events-auto absolute top-3 right-3 sm:right-[96px] z-30 w-[min(344px,calc(100%-24px))] sm:w-[344px] max-h-[calc(100%-24px)] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden"
        >
          {/* Palette Header */}
          <header className="shrink-0 px-3.5 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <h3 className="font-[family-name:var(--font-display)] text-sm font-medium text-[var(--text-primary)] truncate">
                {t('overlays.paletteTitle')}
              </h3>
              <p className="text-[11px] font-mono text-[var(--text-muted)] flex flex-wrap items-center gap-1.5">
                <span>{t('overlays.providerOpenMeteo')}</span>
                {fetchedTimeLabel && activeArea?.snapshot && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {activeArea.snapshot.fromCache || isOffgrid
                        ? t('overlays.cachedSourceLabel')
                        : `${t('overlays.updatedAtLabel')} ${fetchedTimeLabel}`}
                    </span>
                  </>
                )}
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {areas.length > 0 && (
                <button
                  type="button"
                  onClick={() => setGlobalWeatherActive((prev) => !prev)}
                  title={
                    globalWeatherActive
                      ? t('overlays.weatherToggleOn')
                      : t('overlays.weatherToggleOff')
                  }
                  className={`min-h-[30px] px-2 rounded-[6px] border text-[10px] font-mono flex items-center gap-1 cursor-pointer ${
                    globalWeatherActive
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                      : 'bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                  }`}
                >
                  {globalWeatherActive ? (
                    <Eye className="w-3 h-3" />
                  ) : (
                    <EyeOff className="w-3 h-3" />
                  )}
                  <span>{globalWeatherActive ? 'ON' : 'OFF'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                aria-label={t('app.closeLabel')}
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-[6px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Palette Scrollable Body */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 space-y-3.5">
            {isOffgrid && (
              <div className="px-2.5 py-2 rounded-[6px] border border-[var(--status-warning)]/35 bg-[var(--canvas-bg)] text-[11px] font-mono text-[var(--status-warning)] flex items-center gap-2">
                <WifiOff className="w-3.5 h-3.5 shrink-0" />
                <span className="leading-snug">{t('overlays.offgridCachedBanner')}</span>
              </div>
            )}

            {errorMsg && (
              <div className="px-2.5 py-2 rounded-[6px] border border-[var(--status-blocked)]/35 bg-[var(--canvas-bg)] text-[11px] font-mono text-[var(--status-blocked)]">
                {errorMsg}
              </div>
            )}

            {/* Area Selector & Creation Controls */}
            <div className="space-y-2 pb-3 border-b border-[var(--border-subtle)]">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-medium text-[var(--text-primary)]">
                  {areas.length === 0
                    ? t('overlays.noAreaTitle')
                    : `${t('overlays.areasCountLabel')} (${areas.length})`}
                </div>
                <button
                  type="button"
                  onClick={handleStartDrawArea}
                  className="min-h-[34px] px-2.5 py-1 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{t('overlays.drawAreaBtn')}</span>
                </button>
              </div>

              {areas.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  {t('overlays.noAreaDesc')}
                </p>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-1.5">
                    {areas.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => setActiveAreaId(a.id)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-[6px] border text-xs font-mono flex items-center gap-1.5 cursor-pointer ${
                          a.id === activeArea?.id
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                            : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                        }`}
                      >
                        <span className="truncate">{a.name}</span>
                      </button>
                    ))}
                  </div>

                  {activeArea && (
                    <div className="space-y-1.5 pt-1 text-[11px] font-mono">
                      <div className="flex items-center justify-between text-[var(--text-muted)]">
                        <span>{t('overlays.areaBoundsLabel')}</span>
                        <span className="tabular-nums text-[var(--text-primary)]">
                          {activeArea.bounds.south.toFixed(2)}–{activeArea.bounds.north.toFixed(2)}°N
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleStartModifyArea(activeArea.id)}
                          className="min-h-[36px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3 shrink-0" />
                          <span className="truncate">{t('overlays.modifyArea')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenRenameArea(activeArea.id)}
                          className="min-h-[36px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{t('overlays.renameArea')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setGlobalWeatherActive(true);
                            loadWeatherForArea(activeArea.id, activeArea.bounds);
                          }}
                          disabled={isLoading || isOffgrid}
                          className="min-h-[36px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] disabled:opacity-45 text-[11px] font-mono text-[var(--text-primary)] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <RefreshCw
                            className={`w-3 h-3 shrink-0 ${isLoading ? 'animate-spin' : ''}`}
                          />
                          <span className="truncate">{t('overlays.refreshBtn')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAreaById(activeArea.id)}
                          className="min-h-[36px] px-2 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--status-blocked)] flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">{t('overlays.deleteArea')}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {areas.length > 1 && (
                    <button
                      type="button"
                      onClick={handleResetAllAreas}
                      className="w-full text-center text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] underline pt-1 cursor-pointer"
                    >
                      {t('overlays.resetAreaBtn')}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Weather Layer Toggles (for active area) */}
            {activeArea && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center justify-between">
                  <span>{t('overlays.layersSectionTitle')}</span>
                  <span className="text-[10px] text-[var(--accent-cyan)] font-medium">
                    {activeArea.name}
                  </span>
                </div>
                <div className="space-y-1">
                  {OPEN_METEO_LAYERS.map((layer) => {
                    const Icon = getLayerIcon(layer.id);
                    const active = activeArea.activeLayers.includes(layer.id);
                    if (layer.id === 'wind') {
                      return (
                        <div
                          key={layer.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleToggleLayer(layer.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleToggleLayer(layer.id);
                            }
                          }}
                          aria-pressed={active}
                          className={`w-full min-h-[44px] md:min-h-[38px] px-2.5 py-1.5 rounded-[6px] border text-left transition-colors flex items-center justify-between gap-2.5 cursor-pointer ${
                            active
                              ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                              : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate">
                                {t(layer.labelKey)}
                              </div>
                              <div
                                className={`text-[10px] truncate ${
                                  active
                                    ? 'text-[var(--accent-primary-fg)]/75'
                                    : 'text-[var(--text-muted)]'
                                }`}
                              >
                                {t(layer.descriptionKey)}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setWindOptionsModalOpen(true);
                              }}
                              title={t('overlays.windOptionsTitle')}
                              aria-label={t('overlays.windOptionsTitle')}
                              className={`min-h-[26px] px-2 rounded-[4px] border text-[10px] font-mono flex items-center gap-1 cursor-pointer transition-colors ${
                                active
                                  ? 'bg-[var(--surface-primary)]/20 border-[var(--accent-primary-fg)]/30 text-[var(--accent-primary-fg)] hover:bg-[var(--surface-primary)]/35'
                                  : 'bg-[var(--surface-elevated)] border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                              }`}
                            >
                              <Settings className="w-3 h-3 shrink-0" />
                              <span>{t('overlays.windOptionsBtn')}</span>
                            </button>
                            <span className="text-[10px] font-mono tabular-nums opacity-80">
                              {active ? 'ON' : 'OFF'}
                            </span>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <button
                        key={layer.id}
                        type="button"
                        onClick={() => handleToggleLayer(layer.id)}
                        aria-pressed={active}
                        className={`w-full min-h-[44px] md:min-h-[38px] px-2.5 py-1.5 rounded-[6px] border text-left transition-colors flex items-center justify-between gap-2.5 cursor-pointer ${
                          active
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                            : 'bg-[var(--canvas-bg)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--border-hover)]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-medium truncate">
                              {t(layer.labelKey)}
                            </div>
                            <div
                              className={`text-[10px] truncate ${
                                active
                                  ? 'text-[var(--accent-primary-fg)]/75'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {t(layer.descriptionKey)}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono tabular-nums shrink-0 opacity-80">
                          {active ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 48h Forecast Timeline Slider */}
            {activeArea?.snapshot && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                  <span className="text-[var(--text-muted)]">
                    {t('overlays.timelineLabel')}
                  </span>
                  <span className="text-[var(--text-primary)] font-medium tabular-nums">
                    {formattedHourLabel}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={t('overlays.prevHourBtn')}
                    onClick={() =>
                      setAreas((prev) =>
                        prev.map((a) =>
                          a.id === activeArea.id
                            ? { ...a, hourIndex: Math.max(0, a.hourIndex - 1) }
                            : a
                        )
                      )
                    }
                    disabled={activeArea.hourIndex <= 0}
                    className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] disabled:opacity-40 flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={maxHourIndex}
                    step={1}
                    value={activeArea.hourIndex}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setAreas((prev) =>
                        prev.map((a) =>
                          a.id === activeArea.id ? { ...a, hourIndex: val } : a
                        )
                      );
                    }}
                    aria-label={t('overlays.timelineLabel')}
                    className="flex-1 h-2 accent-[var(--accent-primary)] cursor-pointer"
                  />
                  <button
                    type="button"
                    aria-label={t('overlays.nextHourBtn')}
                    onClick={() =>
                      setAreas((prev) =>
                        prev.map((a) =>
                          a.id === activeArea.id
                            ? { ...a, hourIndex: Math.min(maxHourIndex, a.hourIndex + 1) }
                            : a
                        )
                      )
                    }
                    disabled={activeArea.hourIndex >= maxHourIndex}
                    className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--canvas-bg)] hover:border-[var(--border-hover)] disabled:opacity-40 flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Regional Buffer & Tactical Mask Section */}
            {activeArea?.snapshot && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[var(--text-muted)]">
                    {t('overlays.regionalBufferTitle')}
                  </span>
                  <span className="text-[var(--text-primary)] font-medium tabular-nums">
                    ±{regionalBufferKm} km
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {REGIONAL_BUFFER_OPTIONS.map((opt) => {
                    const isSelected = regionalBufferKm === opt.km;
                    return (
                      <button
                        key={opt.km}
                        type="button"
                        onClick={() => handleSelectRegionalBuffer(opt.km)}
                        title={locale === 'pl' ? opt.descPl : opt.descEn}
                        className={`min-h-[44px] md:min-h-[32px] px-2 py-1.5 rounded-[6px] border text-xs font-mono font-medium transition-colors cursor-pointer flex flex-col items-center justify-center ${
                          isSelected
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-text)] border-[var(--accent-primary)] shadow-xs'
                            : 'bg-[var(--canvas-bg)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-hover)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span>{opt.km} km</span>
                      </button>
                    );
                  })}
                </div>

                <label className="flex items-center gap-2 pt-1 text-[11px] font-mono text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={clipToRoi}
                    onChange={(e) => setClipToRoi(e.target.checked)}
                    className="w-4 h-4 rounded-[4px] border-[var(--border-subtle)] accent-[var(--accent-primary)] cursor-pointer"
                  />
                  <span>{t('overlays.clipToRoiLabel')}</span>
                </label>
              </div>
            )}

            {/* Point Inspection Readout */}
            {activeArea?.snapshot && (
              <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                  <span>{t('overlays.pointReadoutTitle')}</span>
                  {inspectedSample && (
                    <span className="tabular-nums">
                      {inspectedSample.lat.toFixed(3)}, {inspectedSample.lon.toFixed(3)}
                    </span>
                  )}
                </div>

                {!inspectedSample ? (
                  <p className="text-[11px] text-[var(--text-muted)] leading-snug">
                    {t('overlays.pointReadoutEmpty')}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] font-mono tabular-nums bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] p-2">
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">
                        {t('overlays.layerWind')}
                      </span>
                      <span className="text-[var(--text-primary)]">
                        {inspectedSample.windSpeedKmh.toFixed(0)} {t('overlays.unitWind')}{' '}
                        {formatCompassBearing(inspectedSample.windDirectionDeg)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">
                        {t('overlays.layerTemperature')}
                      </span>
                      <span className="text-[var(--text-primary)]">
                        {inspectedSample.temperatureC.toFixed(1)}°C
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">
                        {t('overlays.layerPrecipitation')}
                      </span>
                      <span className="text-[var(--text-primary)]">
                        {inspectedSample.precipitationMm.toFixed(1)}{' '}
                        {t('overlays.unitPrecip')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">
                        {t('overlays.layerClouds')}
                      </span>
                      <span className="text-[var(--text-primary)]">
                        {inspectedSample.cloudCoverPct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">
                        {t('overlays.unitPressure')}
                      </span>
                      <span className="text-[var(--text-primary)]">
                        {inspectedSample.surfacePressureHpa.toFixed(0)}{' '}
                        {t('overlays.unitPressure')}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--text-muted)]">
                        {t('overlays.visibilityShort')}
                      </span>
                      <span className="text-[var(--text-primary)]">
                        {inspectedSample.visibilityKm.toFixed(1)}{' '}
                        {t('overlays.unitVisibility')}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {isLoading && (
              <div className="text-[11px] font-mono text-[var(--text-muted)] flex items-center gap-1.5">
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>{t('overlays.loadingGrid')}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Centered Modal for Wind Render Options */}
      <WindOptionsModal
        open={windOptionsModalOpen}
        windOptions={windOptions}
        onClose={() => setWindOptionsModalOpen(false)}
        onSave={setWindOptions}
      />
    </div>
  );
}
