import type * as maplibregl from 'maplibre-gl';
import { sampleWeatherGridAt } from '@/lib/overlays/openMeteoAdapter';
import { DEFAULT_WIND_RENDER_OPTIONS } from '@/lib/overlays/overlayRegistry';
import type {
  OverlayBoundingBox,
  WeatherAreaROI,
  WeatherGridSnapshot,
  WeatherLayerId,
  WindRenderOptions,
} from '@/lib/overlays/types';

export interface WindParticle {
  areaId: string;
  lon: number;
  lat: number;
  age: number;
  maxAge: number;
  trail: Array<{ lon: number; lat: number }>;
}

export function createWindParticles(
  bounds: OverlayBoundingBox,
  areaId: string,
  count = 150
): WindParticle[] {
  const particles: WindParticle[] = [];
  for (let i = 0; i < count; i++) {
    const lon = bounds.west + Math.random() * (bounds.east - bounds.west);
    const lat = bounds.south + Math.random() * (bounds.north - bounds.south);
    const maxAge = 28 + Math.floor(Math.random() * 44);
    particles.push({
      areaId,
      lon,
      lat,
      age: Math.floor(Math.random() * maxAge),
      maxAge,
      trail: [{ lon, lat }],
    });
  }
  return particles;
}

function lerpColor(
  c1: [number, number, number, number],
  c2: [number, number, number, number],
  t: number
): [number, number, number, number] {
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * t),
    Math.round(c1[1] + (c2[1] - c1[1]) * t),
    Math.round(c1[2] + (c2[2] - c1[2]) * t),
    Math.round(c1[3] + (c2[3] - c1[3]) * t),
  ];
}

function sampleColorRamp(
  stops: Array<{ at: number; rgba: [number, number, number, number] }>,
  value: number
): [number, number, number, number] {
  if (value <= stops[0].at) return stops[0].rgba;
  for (let i = 1; i < stops.length; i++) {
    if (value <= stops[i].at) {
      const span = Math.max(1e-6, stops[i].at - stops[i - 1].at);
      const t = (value - stops[i - 1].at) / span;
      return lerpColor(stops[i - 1].rgba, stops[i].rgba, t);
    }
  }
  return stops[stops.length - 1].rgba;
}

const PRECIP_STOPS: Array<{ at: number; rgba: [number, number, number, number] }> = [
  { at: 0, rgba: [56, 189, 248, 0] },
  { at: 0.15, rgba: [56, 189, 248, 0] },
  { at: 0.4, rgba: [56, 189, 248, 65] },
  { at: 1.0, rgba: [14, 165, 233, 115] },
  { at: 2.5, rgba: [34, 197, 94, 155] },
  { at: 6.0, rgba: [234, 179, 8, 180] },
  { at: 12.0, rgba: [239, 68, 68, 210] },
];

const TEMP_STOPS: Array<{ at: number; rgba: [number, number, number, number] }> = [
  { at: -15, rgba: [59, 130, 246, 125] },
  { at: -2, rgba: [6, 182, 212, 115] },
  { at: 8, rgba: [16, 185, 129, 105] },
  { at: 18, rgba: [245, 158, 11, 115] },
  { at: 30, rgba: [239, 68, 68, 135] },
];

export function buildScalarFieldCanvas(params: {
  snapshot: WeatherGridSnapshot;
  hourIndex: number;
  activeLayers: WeatherLayerId[];
  basemapMode: 'osm' | 'dark';
}): HTMLCanvasElement | null {
  const { snapshot, hourIndex, activeLayers, basemapMode } = params;
  const hasScalar =
    activeLayers.includes('temperature') ||
    activeLayers.includes('clouds') ||
    activeLayers.includes('precipitation');
  if (!hasScalar || !snapshot.hours.length) return null;

  const w = 64;
  const h = 64;
  const offscreen = document.createElement('canvas');
  offscreen.width = w;
  offscreen.height = h;
  const ctx = offscreen.getContext('2d');
  if (!ctx) return null;

  const slice = snapshot.hours[Math.max(0, Math.min(snapshot.hours.length - 1, hourIndex))];
  if (!slice) return null;

  const img = ctx.createImageData(w, h);
  const rows = snapshot.rows;
  const cols = snapshot.cols;

  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const fx = px / (w - 1);
      // In buildUniformAxes, r=0 is South, r=rows-1 is North.
      // py=0 is canvas top (North), so fy must be 1 at py=0.
      const fy = 1 - py / (h - 1);

      const rFloat = fy * (rows - 1);
      const cFloat = fx * (cols - 1);
      const r0 = Math.floor(rFloat);
      const r1 = Math.min(rows - 1, r0 + 1);
      const c0 = Math.floor(cFloat);
      const c1 = Math.min(cols - 1, c0 + 1);
      const ty = rFloat - r0;
      const tx = cFloat - c0;

      const idx00 = r0 * cols + c0;
      const idx10 = r1 * cols + c0;
      const idx01 = r0 * cols + c1;
      const idx11 = r1 * cols + c1;

      const bilinearScalar = (arr: number[]) => {
        const v00 = arr[idx00] ?? 0;
        const v10 = arr[idx10] ?? 0;
        const v01 = arr[idx01] ?? 0;
        const v11 = arr[idx11] ?? 0;
        const top = v00 * (1 - tx) + v01 * tx;
        const bot = v10 * (1 - tx) + v11 * tx;
        return top * (1 - ty) + bot * ty;
      };

      const sample = {
        cloudCoverPct: bilinearScalar(slice.cloudCoverPct),
        temperatureC: bilinearScalar(slice.temperatureC),
        precipitationMm: bilinearScalar(slice.precipitationMm),
      };

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (activeLayers.includes('temperature')) {
        const tc = sampleColorRamp(TEMP_STOPS, sample.temperatureC);
        r = tc[0];
        g = tc[1];
        b = tc[2];
        a = tc[3];
      }

      if (activeLayers.includes('clouds') && sample.cloudCoverPct > 3) {
        const cloudAlpha = Math.round((sample.cloudCoverPct / 100) * 150);
        const cloudRgb = basemapMode === 'dark' ? [226, 232, 240] : [100, 116, 139];
        const blend = cloudAlpha / 255;
        r = Math.round(r * (1 - blend) + cloudRgb[0] * blend);
        g = Math.round(g * (1 - blend) + cloudRgb[1] * blend);
        b = Math.round(b * (1 - blend) + cloudRgb[2] * blend);
        a = Math.min(215, Math.max(a, cloudAlpha));
      }

      if (activeLayers.includes('precipitation') && sample.precipitationMm > 0.14) {
        const pc = sampleColorRamp(PRECIP_STOPS, sample.precipitationMm);
        const blend = pc[3] / 255;
        r = Math.round(r * (1 - blend) + pc[0] * blend);
        g = Math.round(g * (1 - blend) + pc[1] * blend);
        b = Math.round(b * (1 - blend) + pc[2] * blend);
        a = Math.min(220, Math.max(a, pc[3]));
      }

      // Smooth edge feathering across outer 8% to eliminate harsh rectangular clipping boundaries
      if (a > 0) {
        const borderDistX = Math.min(px, w - 1 - px) / (w - 1);
        const borderDistY = Math.min(py, h - 1 - py) / (h - 1);
        const minBorderDist = Math.min(borderDistX, borderDistY);
        const edgeFactor = Math.min(1, Math.max(0, minBorderDist / 0.08));
        a = Math.round(a * edgeFactor);
      }

      const offset = (py * w + px) * 4;
      img.data[offset] = r;
      img.data[offset + 1] = g;
      img.data[offset + 2] = b;
      img.data[offset + 3] = a;
    }
  }

  ctx.putImageData(img, 0, 0);
  return offscreen;
}

function drawPressureIsolines(params: {
  ctx: CanvasRenderingContext2D;
  map: maplibregl.Map;
  snapshot: WeatherGridSnapshot;
  hourIndex: number;
  basemapMode: 'osm' | 'dark';
  targetBounds: OverlayBoundingBox;
}) {
  const { ctx, map, snapshot, hourIndex, basemapMode, targetBounds } = params;
  const slice = snapshot.hours[Math.max(0, Math.min(snapshot.hours.length - 1, hourIndex))];
  if (!slice) return;

  ctx.save();
  ctx.strokeStyle =
    basemapMode === 'dark' ? 'rgba(242, 242, 242, 0.45)' : 'rgba(23, 23, 23, 0.4)';
  ctx.lineWidth = 1;
  ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';
  ctx.fillStyle = basemapMode === 'dark' ? '#f2f2f2' : '#171717';

  const centerLat = (targetBounds.north + targetBounds.south) / 2;
  const centerLon = (targetBounds.east + targetBounds.west) / 2;
  const sample = sampleWeatherGridAt(snapshot, hourIndex, centerLat, centerLon);
  if (sample) {
    const pt = map.project([centerLon, centerLat]);
    const label = `${sample.surfacePressureHpa.toFixed(0)} hPa · ${sample.visibilityKm.toFixed(0)} km`;
    const textW = ctx.measureText(label).width;
    ctx.fillStyle =
      basemapMode === 'dark' ? 'rgba(18, 18, 18, 0.78)' : 'rgba(255, 255, 255, 0.84)';
    ctx.fillRect(pt.x - textW / 2 - 5, pt.y - 20, textW + 10, 18);
    ctx.fillStyle = basemapMode === 'dark' ? '#f2f2f2' : '#171717';
    ctx.fillText(label, pt.x - textW / 2, pt.y - 7);
  }
  ctx.restore();
}

function drawTemperatureLabels(params: {
  ctx: CanvasRenderingContext2D;
  map: maplibregl.Map;
  snapshot: WeatherGridSnapshot;
  hourIndex: number;
  basemapMode: 'osm' | 'dark';
  targetBounds: OverlayBoundingBox;
}) {
  const { ctx, map, snapshot, hourIndex, basemapMode, targetBounds } = params;
  const slice = snapshot.hours[Math.max(0, Math.min(snapshot.hours.length - 1, hourIndex))];
  if (!slice) return;

  ctx.save();
  ctx.font = '600 11px ui-monospace, SFMono-Regular, monospace';

  let renderedNodes = 0;
  const stepR = Math.max(1, Math.floor(snapshot.rows / 4));
  const stepC = Math.max(1, Math.floor(snapshot.cols / 4));

  for (let r = 0; r < snapshot.rows; r += stepR) {
    for (let c = 0; c < snapshot.cols; c += stepC) {
      const lat = snapshot.latitudes[r];
      const lon = snapshot.longitudes[c];
      if (
        lon >= targetBounds.west &&
        lon <= targetBounds.east &&
        lat >= targetBounds.south &&
        lat <= targetBounds.north
      ) {
        const idx = r * snapshot.cols + c;
        const tVal = slice.temperatureC[idx];
        if (tVal !== undefined) {
          const pt = map.project([lon, lat]);
          const text = `${tVal.toFixed(1)}°`;
          ctx.strokeStyle =
            basemapMode === 'dark' ? 'rgba(10, 10, 10, 0.85)' : 'rgba(255, 255, 255, 0.9)';
          ctx.lineWidth = 3;
          ctx.strokeText(text, pt.x - 10, pt.y + 4);
          ctx.fillStyle = basemapMode === 'dark' ? '#ffffff' : '#0f172a';
          ctx.fillText(text, pt.x - 10, pt.y + 4);
          renderedNodes++;
        }
      }
    }
  }

  // If tactical mask is between regional nodes, render temperature at center
  if (renderedNodes === 0) {
    const centerLat = (targetBounds.north + targetBounds.south) / 2;
    const centerLon = (targetBounds.east + targetBounds.west) / 2;
    const sample = sampleWeatherGridAt(snapshot, hourIndex, centerLat, centerLon);
    if (sample) {
      const pt = map.project([centerLon, centerLat]);
      const text = `${sample.temperatureC.toFixed(1)}°`;
      ctx.strokeStyle =
        basemapMode === 'dark' ? 'rgba(10, 10, 10, 0.85)' : 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 3;
      ctx.strokeText(text, pt.x - 10, pt.y + 4);
      ctx.fillStyle = basemapMode === 'dark' ? '#ffffff' : '#0f172a';
      ctx.fillText(text, pt.x - 10, pt.y + 4);
    }
  }

  ctx.restore();
}

export function renderWeatherOverlayFrame(params: {
  canvas: HTMLCanvasElement;
  map: maplibregl.Map;
  areas: WeatherAreaROI[];
  activeAreaId: string | null;
  editingAreaId: string | null;
  globalWeatherActive: boolean;
  previewBounds: OverlayBoundingBox | null;
  scalarCanvasMap: Map<string, HTMLCanvasElement | null>;
  particles: WindParticle[];
  reducedMotion: boolean;
  basemapMode: 'osm' | 'dark';
  advanceParticles: boolean;
  windOptions?: WindRenderOptions;
  clipToRoi?: boolean;
}) {
  const {
    canvas,
    map,
    areas,
    activeAreaId,
    editingAreaId,
    globalWeatherActive,
    previewBounds,
    scalarCanvasMap,
    particles,
    reducedMotion,
    basemapMode,
    advanceParticles,
    windOptions = DEFAULT_WIND_RENDER_OPTIONS,
    clipToRoi = true,
  } = params;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const cssW = canvas.clientWidth || rect.width;
  const cssH = canvas.clientHeight || rect.height;
  if (cssW <= 0 || cssH <= 0) return;

  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);

  // 1. Always render previewBounds while drawing or confirming — independent of globalWeatherActive
  if (previewBounds) {
    const tl = map.project([previewBounds.west, previewBounds.north]);
    const br = map.project([previewBounds.east, previewBounds.south]);
    const x = Math.min(tl.x, br.x);
    const y = Math.min(tl.y, br.y);
    const w = Math.abs(br.x - tl.x);
    const h = Math.abs(br.y - tl.y);

    ctx.save();
    ctx.fillStyle =
      basemapMode === 'dark' ? 'rgba(103, 184, 204, 0.2)' : 'rgba(14, 116, 144, 0.16)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = basemapMode === 'dark' ? '#67b8cc' : '#0e7490';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  if (!globalWeatherActive || !areas || areas.length === 0) return;

  // 2. Render each confirmed weather ROI area
  for (const area of areas) {
    const bounds = area.bounds;
    const snapshot = area.snapshot;
    const activeLayers = area.activeLayers;
    const hourIndex = area.hourIndex;
    const isEditing = area.id === editingAreaId;
    const isActive = area.id === activeAreaId;

    const tl = map.project([bounds.west, bounds.north]);
    const br = map.project([bounds.east, bounds.south]);
    const minX = Math.min(tl.x, br.x);
    const minY = Math.min(tl.y, br.y);
    const width = Math.abs(br.x - tl.x);
    const height = Math.abs(br.y - tl.y);

    if (width < 2 || height < 2) continue;

    // Projected regional bounds (from snapshot.bounds)
    let regMinX = minX;
    let regMinY = minY;
    let regWidth = width;
    let regHeight = height;

    if (snapshot) {
      const regTl = map.project([snapshot.bounds.west, snapshot.bounds.north]);
      const regBr = map.project([snapshot.bounds.east, snapshot.bounds.south]);
      regMinX = Math.min(regTl.x, regBr.x);
      regMinY = Math.min(regTl.y, regBr.y);
      regWidth = Math.abs(regBr.x - regTl.x);
      regHeight = Math.abs(regBr.y - regTl.y);
    }

    // Subtle interior tint so the ROI footprint is always visible even while Open-Meteo loads
    ctx.save();
    ctx.fillStyle =
      basemapMode === 'dark'
        ? isEditing
          ? 'rgba(103, 184, 204, 0.12)'
          : 'rgba(255, 255, 255, 0.03)'
        : isEditing
          ? 'rgba(14, 116, 144, 0.1)'
          : 'rgba(14, 116, 144, 0.04)';
    ctx.fillRect(minX, minY, width, height);

    if (!clipToRoi && snapshot) {
      ctx.fillStyle =
        basemapMode === 'dark' ? 'rgba(255, 255, 255, 0.015)' : 'rgba(14, 116, 144, 0.02)';
      ctx.fillRect(regMinX, regMinY, regWidth, regHeight);
    }
    ctx.restore();

    if (snapshot && activeLayers.length > 0 && width > 4 && height > 4) {
      ctx.save();
      ctx.beginPath();
      if (clipToRoi) {
        // Tactical mask: clip rendering strictly to the user's tactical ROI
        ctx.rect(minX, minY, width, height);
      } else {
        // Full regional view: clip to the regional buffer footprint
        ctx.rect(regMinX, regMinY, regWidth, regHeight);
      }
      ctx.clip();

      const scalarCanvas = scalarCanvasMap.get(area.id) ?? null;
      if (scalarCanvas) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Render the regional scalar field at its exact geographic coordinate footprint
        ctx.drawImage(scalarCanvas, regMinX, regMinY, regWidth, regHeight);
      }

      if (activeLayers.includes('pressure_visibility')) {
        drawPressureIsolines({
          ctx,
          map,
          snapshot,
          hourIndex,
          basemapMode,
          targetBounds: clipToRoi ? bounds : snapshot.bounds,
        });
      }

      if (activeLayers.includes('temperature')) {
        drawTemperatureLabels({
          ctx,
          map,
          snapshot,
          hourIndex,
          basemapMode,
          targetBounds: clipToRoi ? bounds : snapshot.bounds,
        });
      }

      if (activeLayers.includes('wind')) {
        if (reducedMotion) {
          ctx.strokeStyle = basemapMode === 'dark' ? '#f2f2f2' : '#171717';
          ctx.lineWidth = windOptions.lineWidthPx;
          const targetMinX = clipToRoi ? minX : regMinX;
          const targetMinY = clipToRoi ? minY : regMinY;
          const targetW = clipToRoi ? width : regWidth;
          const targetH = clipToRoi ? height : regHeight;
          const spacingPx = 52;
          const colsScreen = Math.max(2, Math.floor(targetW / spacingPx));
          const rowsScreen = Math.max(2, Math.floor(targetH / spacingPx));

          for (let r = 0; r < rowsScreen; r++) {
            const sy = targetMinY + ((r + 0.5) / rowsScreen) * targetH;
            for (let c = 0; c < colsScreen; c++) {
              const sx = targetMinX + ((c + 0.5) / colsScreen) * targetW;
              const geo = map.unproject([sx, sy]);
              const sample = sampleWeatherGridAt(snapshot, hourIndex, geo.lat, geo.lng);
              if (!sample) continue;
              const dirRad = (sample.windDirectionDeg * Math.PI) / 180;
              const flowX = -Math.sin(dirRad);
              const flowY = Math.cos(dirRad);
              const len = Math.min(24, Math.max(9, sample.windSpeedKmh * 0.6));
              ctx.beginPath();
              ctx.moveTo(sx - (flowX * len) / 2, sy - (flowY * len) / 2);
              ctx.lineTo(sx + (flowX * len) / 2, sy + (flowY * len) / 2);
              ctx.stroke();
            }
          }
        } else {
          // Simulation bounds: tactical bounds with 25% margin (clamped to regional bounds) so particles flow across boundary
          const padLon = clipToRoi ? Math.max(0.015, (bounds.east - bounds.west) * 0.25) : 0;
          const padLat = clipToRoi ? Math.max(0.015, (bounds.north - bounds.south) * 0.25) : 0;
          const simBounds: OverlayBoundingBox = clipToRoi
            ? {
                west: Math.max(snapshot.bounds.west, bounds.west - padLon),
                east: Math.min(snapshot.bounds.east, bounds.east + padLon),
                south: Math.max(snapshot.bounds.south, bounds.south - padLat),
                north: Math.min(snapshot.bounds.north, bounds.north + padLat),
              }
            : snapshot.bounds;

          const activeAreaW = clipToRoi ? width : regWidth;
          const activeAreaH = clipToRoi ? height : regHeight;
          const simSpanLon = Math.max(1e-6, simBounds.east - simBounds.west);
          const simSpanLat = Math.max(1e-6, simBounds.north - simBounds.south);
          const degPerPxLon = simSpanLon / Math.max(1, activeAreaW * (clipToRoi ? 1.5 : 1.0));
          const degPerPxLat = simSpanLat / Math.max(1, activeAreaH * (clipToRoi ? 1.5 : 1.0));

          const minCap = Math.min(windOptions.minParticles, windOptions.maxParticles);
          const maxCap = Math.max(windOptions.minParticles, windOptions.maxParticles);
          const screenUnits = (activeAreaW * activeAreaH) / 10000;
          const targetCount =
            windOptions.densityMode === 'fixed'
              ? windOptions.fixedParticleCount
              : Math.round(
                  Math.max(
                    minCap,
                    Math.min(maxCap, screenUnits * windOptions.particlesPer100PxSq)
                  )
                );

          let areaParticles = particles.filter((p) => p.areaId === area.id);
          if (areaParticles.length < targetCount) {
            const needed = targetCount - areaParticles.length;
            const spawned = createWindParticles(simBounds, area.id, needed);
            particles.push(...spawned);
            areaParticles = areaParticles.concat(spawned);
          } else if (areaParticles.length > targetCount) {
            let toDrop = areaParticles.length - targetCount;
            for (let idx = particles.length - 1; idx >= 0 && toDrop > 0; idx--) {
              if (particles[idx].areaId === area.id) {
                particles.splice(idx, 1);
                toDrop--;
              }
            }
            areaParticles = areaParticles.slice(0, targetCount);
          }

          for (const p of areaParticles) {
            if (advanceParticles) {
              const sample = sampleWeatherGridAt(snapshot, hourIndex, p.lat, p.lon);
              if (sample && p.age < p.maxAge) {
                const dirRad = (sample.windDirectionDeg * Math.PI) / 180;
                const stepPx =
                  (0.65 + Math.min(80, sample.windSpeedKmh) * 0.055) *
                  windOptions.speedMultiplier;
                const nextLon = p.lon + -Math.sin(dirRad) * stepPx * degPerPxLon;
                const nextLat = p.lat + -Math.cos(dirRad) * stepPx * degPerPxLat;

                if (
                  nextLon < simBounds.west ||
                  nextLon > simBounds.east ||
                  nextLat < simBounds.south ||
                  nextLat > simBounds.north
                ) {
                  p.age = p.maxAge;
                } else {
                  p.lon = nextLon;
                  p.lat = nextLat;
                  p.trail.push({ lon: nextLon, lat: nextLat });
                  while (p.trail.length > windOptions.trailLength) {
                    p.trail.shift();
                  }
                  p.age += 1;
                }
              } else {
                p.lon = simBounds.west + Math.random() * simSpanLon;
                p.lat = simBounds.south + Math.random() * simSpanLat;
                p.age = 0;
                p.trail = [{ lon: p.lon, lat: p.lat }];
              }
            }

            if (p.trail.length < 2) continue;
            const tailFade = Math.sin((p.age / p.maxAge) * Math.PI);
            const alpha = Math.max(
              windOptions.minAlpha,
              Math.min(0.94, tailFade * 0.95)
            );

            ctx.strokeStyle =
              basemapMode === 'dark'
                ? `rgba(242, 242, 242, ${alpha.toFixed(2)})`
                : `rgba(15, 23, 42, ${alpha.toFixed(2)})`;
            ctx.lineWidth = windOptions.lineWidthPx;
            ctx.lineCap = 'round';
            ctx.beginPath();
            for (let k = 0; k < p.trail.length; k++) {
              const pt = map.project([p.trail[k].lon, p.trail[k].lat]);
              if (k === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            }
            ctx.stroke();
          }
        }
      }

      ctx.restore();
    }

    // When full regional view is enabled, draw faint outline for regional buffer
    if (!clipToRoi && snapshot) {
      ctx.save();
      ctx.strokeStyle =
        basemapMode === 'dark' ? 'rgba(237, 237, 237, 0.35)' : 'rgba(23, 23, 23, 0.3)';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(regMinX, regMinY, regWidth, regHeight);
      ctx.restore();
    }

    // Crisp architectural ROI perimeter border
    ctx.save();
    if (isEditing) {
      ctx.strokeStyle = basemapMode === 'dark' ? '#67b8cc' : '#0e7490';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([]);
    } else if (isActive) {
      ctx.strokeStyle = basemapMode === 'dark' ? '#ededed' : '#171717';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
    } else {
      ctx.strokeStyle =
        basemapMode === 'dark' ? 'rgba(237, 237, 237, 0.7)' : 'rgba(23, 23, 23, 0.65)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
    }
    ctx.strokeRect(minX, minY, width, height);

    // Area name label badge above top-left corner
    const badgeY = Math.max(4, minY - 22);
    ctx.font = '600 11px "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
    const textWidth = ctx.measureText(area.name).width;
    const badgeW = Math.min(Math.max(width, 96), textWidth + 20);
    ctx.fillStyle =
      basemapMode === 'dark' ? 'rgba(18, 18, 18, 0.92)' : 'rgba(255, 255, 255, 0.92)';
    ctx.fillRect(minX, badgeY, badgeW, 20);
    ctx.setLineDash([]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = isEditing
      ? basemapMode === 'dark'
        ? '#67b8cc'
        : '#0e7490'
      : basemapMode === 'dark'
        ? '#3a3a3a'
        : '#d4d4d4';
    ctx.strokeRect(minX, badgeY, badgeW, 20);
    ctx.fillStyle = basemapMode === 'dark' ? '#f2f2f2' : '#171717';
    ctx.fillText(area.name, minX + 8, badgeY + 14);
    ctx.restore();
  }
}
