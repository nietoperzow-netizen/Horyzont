'use client';

import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Compass,
  Crosshair,
  Eye,
  Layers,
  MapPin,
  PenTool,
  Radio,
  Shapes,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { MapContextMenuTarget } from '@/lib/map/contextMenuTypes';
import { MAP_INTERACTION_RULES, useEscapeAction } from '@/lib/map/mapInteractions';
import type { RadialNodeShape } from '@/modules/devTools/devToolsStore';

export interface RadialOptionNode {
  id: string;
  code: string;
  labelKey: string;
  icon:
    | 'pin'
    | 'eye'
    | 'crosshair'
    | 'pen'
    | 'shapes'
    | 'layers'
    | 'compass'
    | 'radio';
}

export interface RadialCategoryNode {
  id: string;
  code: string;
  labelKey: string;
  colorVar: string;
  icon:
    | 'pin'
    | 'eye'
    | 'crosshair'
    | 'pen'
    | 'shapes'
    | 'layers'
    | 'compass'
    | 'radio';
  options: RadialOptionNode[];
}

export const RADIAL_MOCKUP_CATEGORIES: RadialCategoryNode[] = [
  {
    id: 'cat-1',
    code: '1',
    labelKey: 'mobileShell.radial.cat1',
    colorVar: 'var(--radial-cat-1)',
    icon: 'crosshair',
    options: [
      { id: '1.1', code: '1.1', labelKey: 'mobileShell.radial.opt1_1', icon: 'crosshair' },
      { id: '1.2', code: '1.2', labelKey: 'mobileShell.radial.opt1_2', icon: 'eye' },
      { id: '1.3', code: '1.3', labelKey: 'mobileShell.radial.opt1_3', icon: 'compass' },
      { id: '1.4', code: '1.4', labelKey: 'mobileShell.radial.opt1_4', icon: 'pin' },
    ],
  },
  {
    id: 'cat-2',
    code: '2',
    labelKey: 'mobileShell.radial.cat2',
    colorVar: 'var(--radial-cat-2)',
    icon: 'pen',
    options: [
      { id: '2.1', code: '2.1', labelKey: 'mobileShell.radial.opt2_1', icon: 'pen' },
      { id: '2.2', code: '2.2', labelKey: 'mobileShell.radial.opt2_2', icon: 'shapes' },
      { id: '2.3', code: '2.3', labelKey: 'mobileShell.radial.opt2_3', icon: 'layers' },
      { id: '2.4', code: '2.4', labelKey: 'mobileShell.radial.opt2_4', icon: 'pin' },
    ],
  },
  {
    id: 'cat-3',
    code: '3',
    labelKey: 'mobileShell.radial.cat3',
    colorVar: 'var(--radial-cat-3)',
    icon: 'pin',
    options: [
      { id: '3.1', code: '3.1', labelKey: 'mobileShell.radial.opt3_1', icon: 'pin' },
      { id: '3.2', code: '3.2', labelKey: 'mobileShell.radial.opt3_2', icon: 'eye' },
      { id: '3.3', code: '3.3', labelKey: 'mobileShell.radial.opt3_3', icon: 'compass' },
      { id: '3.4', code: '3.4', labelKey: 'mobileShell.radial.opt3_4', icon: 'layers' },
    ],
  },
  {
    id: 'cat-4',
    code: '4',
    labelKey: 'mobileShell.radial.cat4',
    colorVar: 'var(--radial-cat-4)',
    icon: 'eye',
    options: [
      { id: '4.1', code: '4.1', labelKey: 'mobileShell.radial.opt4_1', icon: 'eye' },
      { id: '4.2', code: '4.2', labelKey: 'mobileShell.radial.opt4_2', icon: 'crosshair' },
      { id: '4.3', code: '4.3', labelKey: 'mobileShell.radial.opt4_3', icon: 'radio' },
      { id: '4.4', code: '4.4', labelKey: 'mobileShell.radial.opt4_4', icon: 'compass' },
    ],
  },
  {
    id: 'cat-5',
    code: '5',
    labelKey: 'mobileShell.radial.cat5',
    colorVar: 'var(--radial-cat-5)',
    icon: 'layers',
    options: [
      { id: '5.1', code: '5.1', labelKey: 'mobileShell.radial.opt5_1', icon: 'layers' },
      { id: '5.2', code: '5.2', labelKey: 'mobileShell.radial.opt5_2', icon: 'shapes' },
      { id: '5.3', code: '5.3', labelKey: 'mobileShell.radial.opt5_3', icon: 'pen' },
      { id: '5.4', code: '5.4', labelKey: 'mobileShell.radial.opt5_4', icon: 'pin' },
    ],
  },
  {
    id: 'cat-6',
    code: '6',
    labelKey: 'mobileShell.radial.cat6',
    colorVar: 'var(--radial-cat-6)',
    icon: 'radio',
    options: [
      { id: '6.1', code: '6.1', labelKey: 'mobileShell.radial.opt6_1', icon: 'radio' },
      { id: '6.2', code: '6.2', labelKey: 'mobileShell.radial.opt6_2', icon: 'compass' },
      { id: '6.3', code: '6.3', labelKey: 'mobileShell.radial.opt6_3', icon: 'crosshair' },
      { id: '6.4', code: '6.4', labelKey: 'mobileShell.radial.opt6_4', icon: 'eye' },
    ],
  },
];

function renderNodeIcon(
  icon: RadialOptionNode['icon'],
  className = 'w-4 h-4 shrink-0'
) {
  switch (icon) {
    case 'pin':
      return <MapPin className={className} />;
    case 'eye':
      return <Eye className={className} />;
    case 'crosshair':
      return <Crosshair className={className} />;
    case 'pen':
      return <PenTool className={className} />;
    case 'shapes':
      return <Shapes className={className} />;
    case 'layers':
      return <Layers className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'radio':
      return <Radio className={className} />;
  }
}

function buildSectorPath(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startRad: number,
  endRad: number
): string {
  const x1 = cx + outerR * Math.cos(startRad);
  const y1 = cy + outerR * Math.sin(startRad);
  const x2 = cx + outerR * Math.cos(endRad);
  const y2 = cy + outerR * Math.sin(endRad);
  const x3 = cx + innerR * Math.cos(endRad);
  const y3 = cy + innerR * Math.sin(endRad);
  const x4 = cx + innerR * Math.cos(startRad);
  const y4 = cy + innerR * Math.sin(startRad);
  const largeArc = endRad - startRad > Math.PI ? 1 : 0;

  return [
    `M ${x1.toFixed(1)} ${y1.toFixed(1)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`,
    `L ${x3.toFixed(1)} ${y3.toFixed(1)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${x4.toFixed(1)} ${y4.toFixed(1)}`,
    'Z',
  ].join(' ');
}

function buildHexagonPoints(cx: number, cy: number, radius: number): string {
  const points: string[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i;
    const x = cx + radius * Math.cos(angle);
    const y = cy + radius * Math.sin(angle);
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return points.join(' ');
}

interface PositionedNode {
  x: number;
  y: number;
  angle: number;
}

interface MobileRadialContextMenuProps {
  target: MapContextMenuTarget | null;
  categories?: RadialCategoryNode[];
  shape?: RadialNodeShape;
  showDevIndices?: boolean;
  onSelectShape?: (shape: RadialNodeShape) => void;
  onSelectMockOption?: (payload: {
    category: RadialCategoryNode;
    option: RadialOptionNode;
    target: MapContextMenuTarget;
  }) => void;
  onClose: () => void;
}

/**
 * 2-ring animated radial ("flower") context menu mockup for landscape touchscreens.
 * Supports simultaneous step-by-step tapping AND press-drag-release selection,
 * arbitrary node counts/shapes (circle, hexagon, sector), color-coded categories,
 * progressive path glow across active rays, viewport clamping, and Dev Mode indices.
 */
export function MobileRadialContextMenu(props: MobileRadialContextMenuProps) {
  if (!props.target) return null;
  const targetKey = `${props.target.screenX}-${props.target.screenY}`;
  return (
    <MobileRadialContextMenuInner
      key={targetKey}
      {...props}
      target={props.target}
    />
  );
}

interface MobileRadialContextMenuInnerProps
  extends Omit<MobileRadialContextMenuProps, 'target'> {
  target: MapContextMenuTarget;
}

function MobileRadialContextMenuInner({
  target,
  categories = RADIAL_MOCKUP_CATEGORIES,
  shape = 'circle',
  showDevIndices = false,
  onSelectShape,
  onSelectMockOption,
  onClose,
}: MobileRadialContextMenuInnerProps) {
  const { t } = useI18n();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [activeCatId, setActiveCatId] = useState<string | null>(null);
  const [activeOptId, setActiveOptId] = useState<string | null>(null);

  const dragSessionRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    draggedAcrossRings: boolean;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    draggedAcrossRings: false,
  });

  useEscapeAction(
    'mobile-radial-context-menu',
    true,
    MAP_INTERACTION_RULES.escapePriority.contextMenu,
    onClose
  );

  const layout = useMemo(() => {

    const w = Math.max(320, target.containerWidth || 800);
    const h = Math.max(260, target.containerHeight || 360);

    // Compact geometry calibrated for 360px+ landscape height (e.g. Moto G24)
    const compact = h < 420;
    const ring1Radius = compact ? 66 : 78;
    const ring2Radius = compact ? 122 : 142;

    const padX = Math.min(ring2Radius + 28, w * 0.42);
    const padTop = Math.min(ring2Radius + 44, h * 0.46);
    const padBottom = Math.min(ring2Radius + 28, h * 0.46);

    const cx = Math.max(padX, Math.min(w - padX, target.screenX));
    const cy = Math.max(padTop, Math.min(h - padBottom, target.screenY));

    const ring1Positions = new Map<string, PositionedNode>();
    const count = Math.max(1, categories.length);
    const step = (Math.PI * 2) / count;
    const startAngle = -Math.PI / 2;

    categories.forEach((cat, idx) => {
      const angle = startAngle + idx * step;
      ring1Positions.set(cat.id, {
        x: cx + ring1Radius * Math.cos(angle),
        y: cy + ring1Radius * Math.sin(angle),
        angle,
      });
    });

    const ring2Positions = new Map<string, PositionedNode>();
    const selectedCat = categories.find((c) => c.id === activeCatId) ?? null;
    if (selectedCat) {
      const parentPos = ring1Positions.get(selectedCat.id);
      const baseAngle = parentPos ? parentPos.angle : -Math.PI / 2;
      const optCount = selectedCat.options.length;
      const fanSpread = Math.min(Math.PI * 0.72, Math.max(0.7, optCount * 0.36));

      selectedCat.options.forEach((opt, idx) => {
        const offsetRatio =
          optCount === 1 ? 0 : idx / (optCount - 1) - 0.5;
        const angle = baseAngle + offsetRatio * fanSpread;
        const rawX = cx + ring2Radius * Math.cos(angle);
        const rawY = cy + ring2Radius * Math.sin(angle);
        ring2Positions.set(opt.id, {
          x: Math.max(26, Math.min(w - 26, rawX)),
          y: Math.max(48, Math.min(h - 26, rawY)),
          angle,
        });
      });
    }

    return {
      w,
      h,
      cx,
      cy,
      ring1Radius,
      ring2Radius,
      ring1Positions,
      ring2Positions,
      selectedCat,
    };
  }, [target, categories, activeCatId]);

  if (!target || !layout) return null;

  const {
    cx,
    cy,
    ring1Radius,
    ring2Radius,
    ring1Positions,
    ring2Positions,
    selectedCat,
  } = layout;

  const activeOpt =
    selectedCat?.options.find((o) => o.id === activeOptId) ?? null;

  const triggerSelection = (cat: RadialCategoryNode, opt: RadialOptionNode) => {
    onSelectMockOption?.({ category: cat, option: opt, target });
    onClose();
  };

  const resolveHitAtClientPoint = (clientX: number, clientY: number) => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const dist = Math.hypot(px - cx, py - cy);

    if (dist < 26) {
      setActiveOptId(null);
      return;
    }

    // Check Ring 2 first if expanded and pointer is in outer band
    if (selectedCat && dist >= (ring1Radius + ring2Radius) / 2 - 6) {
      let bestOpt: RadialOptionNode | null = null;
      let bestDist = Infinity;
      for (const opt of selectedCat.options) {
        const pos = ring2Positions.get(opt.id);
        if (!pos) continue;
        const d = Math.hypot(px - pos.x, py - pos.y);
        if (d < bestDist) {
          bestDist = d;
          bestOpt = opt;
        }
      }
      if (bestOpt && bestDist <= 42) {
        setActiveOptId(bestOpt.id);
        return;
      }
    }

    // Otherwise resolve closest Ring 1 node inside Ring 1 band
    if (dist >= 26 && dist <= ring1Radius + 34) {
      let bestCat: RadialCategoryNode | null = null;
      let bestDist = Infinity;
      for (const cat of categories) {
        const pos = ring1Positions.get(cat.id);
        if (!pos) continue;
        const d = Math.hypot(px - pos.x, py - pos.y);
        if (d < bestDist) {
          bestDist = d;
          bestCat = cat;
        }
      }
      if (bestCat && bestDist <= 42) {
        if (activeCatId !== bestCat.id) {
          setActiveCatId(bestCat.id);
        }
        setActiveOptId(null);
        return;
      }
    }

    setActiveOptId(null);
  };

  const handleRootPointerDown = (e: React.PointerEvent) => {
    dragSessionRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      draggedAcrossRings: false,
    };
  };

  const handleRootPointerMove = (e: React.PointerEvent) => {
    const sess = dragSessionRef.current;
    if (sess.pointerId !== e.pointerId) return;
    const moved = Math.hypot(
      e.clientX - sess.startX,
      e.clientY - sess.startY
    );
    if (moved > 12) {
      sess.draggedAcrossRings = true;
    }
    if (sess.draggedAcrossRings) {
      resolveHitAtClientPoint(e.clientX, e.clientY);
    }
  };

  const handleRootPointerUp = (e: React.PointerEvent) => {
    const sess = dragSessionRef.current;
    if (sess.pointerId !== e.pointerId) return;
    const wasDrag = sess.draggedAcrossRings;
    dragSessionRef.current.pointerId = null;
    dragSessionRef.current.draggedAcrossRings = false;

    if (wasDrag && selectedCat && activeOpt) {
      triggerSelection(selectedCat, activeOpt);
    }
  };

  const getNodeShapeStyle = (
    nodeShape: RadialNodeShape,
    isActive: boolean,
    accentColor: string
  ): React.CSSProperties => {
    // Sector wedges and hexagons are drawn and highlighted cleanly in the SVG layer
    // so the interactive 44x44px hit-target buttons never show square box shadows or clipped borders.
    if (nodeShape !== 'circle') {
      return {};
    }
    return {
      borderColor: isActive ? accentColor : undefined,
      boxShadow: isActive
        ? `0 0 18px 2px ${accentColor}, 0 0 0 1.5px ${accentColor}`
        : undefined,
    };
  };

  const ring1StepAngle = (Math.PI * 2) / Math.max(1, categories.length);
  const ring2OptionCount = selectedCat ? selectedCat.options.length : 0;
  const ring2FanSpread = Math.min(
    Math.PI * 0.72,
    Math.max(0.7, ring2OptionCount * 0.36)
  );
  const ring2SectorHalfStep =
    ring2OptionCount > 1
      ? Math.min(0.24, (ring2FanSpread / (ring2OptionCount - 1)) * 0.43)
      : 0.24;
  const activeRing1Pos = selectedCat ? ring1Positions.get(selectedCat.id) : null;
  const activeRing2Pos = activeOpt ? ring2Positions.get(activeOpt.id) : null;

  return (
    <div
      ref={rootRef}
      role="menu"
      aria-label={t('contextMenu.ariaLabel')}
      onPointerDown={handleRootPointerDown}
      onPointerMove={handleRootPointerMove}
      onPointerUp={handleRootPointerUp}
      onPointerCancel={handleRootPointerUp}
      className="absolute inset-0 z-40 pointer-events-auto select-none touch-none"
    >
      {/* Translucent Tap-Away Scrim */}
      <div
        aria-hidden="true"
        onClick={(e) => {
          if (e.target === e.currentTarget && !dragSessionRef.current.draggedAcrossRings) {
            onClose();
          }
        }}
        className="absolute inset-0 bg-[var(--canvas-bg)]/20"
      />

      {/* Top-of-Map Hover / Active Selection Path Hint Bar */}
      <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-[46] max-w-[calc(100%-96px)] flex flex-col items-center gap-1.5">
        <div className="pointer-events-auto px-3 py-1.5 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)] shadow-[var(--shadow-popover)] flex items-center gap-2 text-xs">
          {selectedCat ? (
            <>
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: selectedCat.colorVar }}
              />
              {renderNodeIcon(selectedCat.icon, 'w-3.5 h-3.5 text-[var(--text-primary)] shrink-0')}
              <span className="font-mono font-semibold text-[var(--text-primary)]">
                {selectedCat.code}
              </span>
              <span className="text-[var(--text-secondary)] truncate">
                {t(selectedCat.labelKey)}
              </span>
              {activeOpt && (
                <>
                  <span className="text-[var(--text-subtle)] font-mono">→</span>
                  <span className="font-mono font-semibold text-[var(--text-primary)]">
                    {activeOpt.code}
                  </span>
                  <span className="text-[var(--text-primary)] font-medium truncate">
                    {t(activeOpt.labelKey)}
                  </span>
                </>
              )}
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              <span className="text-[var(--text-secondary)] font-mono text-[11px] truncate">
                {t('mobileShell.radial.idleHint')} · {target.lat.toFixed(4)},{' '}
                {target.lon.toFixed(4)}
              </span>
            </>
          )}
        </div>

        {/* Optional Dev Shape Switcher Bar */}
        {showDevIndices && onSelectShape && (
          <div className="pointer-events-auto flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/95 text-[10px] font-mono">
            <span className="text-[var(--text-muted)] px-1">
              {t('devTools.radialShapeLabel')}:
            </span>
            {(['circle', 'hexagon', 'sector'] as RadialNodeShape[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onSelectShape(s)}
                className={`px-1.5 py-0.5 rounded-[4px] cursor-pointer transition-colors ${
                  shape === s
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* SVG Radial Rays, Sector Arcs & Layered Path Highlight */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full overflow-visible z-[41]"
        aria-hidden="true"
      >

        {/* Subtle Base Concentric Guides (circle & hexagon modes only) */}
        {shape !== 'sector' && (
          <>
            <circle
              cx={cx}
              cy={cy}
              r={ring1Radius}
              fill="none"
              stroke="var(--border-subtle)"
              strokeDasharray="3 4"
              strokeWidth={1}
            />
            {selectedCat && (
              <circle
                cx={cx}
                cy={cy}
                r={ring2Radius}
                fill="none"
                stroke={selectedCat.colorVar}
                strokeOpacity={0.32}
                strokeDasharray="3 4"
                strokeWidth={1}
              />
            )}
          </>
        )}

        {/* Sector Wedges when shape === 'sector' */}
        {shape === 'sector' &&
          categories.map((cat) => {
            const pos = ring1Positions.get(cat.id);
            if (!pos) return null;
            const active = selectedCat?.id === cat.id;
            const dimmed = Boolean(selectedCat && !active);
            const halfStep = ring1StepAngle * 0.44;
            const d = buildSectorPath(
              cx,
              cy,
              ring1Radius - 21,
              ring1Radius + 21,
              pos.angle - halfStep,
              pos.angle + halfStep
            );
            return (
              <g key={`sec-${cat.id}`} opacity={dimmed ? 0.56 : 1}>
                {active && (
                  <path
                    d={d}
                    fill="none"
                    stroke={cat.colorVar}
                    strokeWidth={8}
                    strokeOpacity={0.22}
                    strokeLinejoin="round"
                  />
                )}
                <path
                  d={d}
                  fill="var(--surface-elevated)"
                  fillOpacity={0.94}
                  stroke="none"
                />
                <path
                  d={d}
                  fill={active ? cat.colorVar : 'none'}
                  fillOpacity={active ? 0.2 : 0}
                  stroke={active ? cat.colorVar : 'var(--border-subtle)'}
                  strokeWidth={active ? 2 : 1.25}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

        {shape === 'sector' &&
          selectedCat &&
          selectedCat.options.map((opt) => {
            const pos = ring2Positions.get(opt.id);
            if (!pos) return null;
            const active = activeOptId === opt.id;
            const optAngle = Math.atan2(pos.y - cy, pos.x - cx);
            const optDist = Math.hypot(pos.x - cx, pos.y - cy);
            const d = buildSectorPath(
              cx,
              cy,
              Math.max(ring1Radius + 24, optDist - 21),
              optDist + 21,
              optAngle - ring2SectorHalfStep,
              optAngle + ring2SectorHalfStep
            );
            return (
              <g key={`sec2-${opt.id}`}>
                {active && (
                  <path
                    d={d}
                    fill="none"
                    stroke={selectedCat.colorVar}
                    strokeWidth={8}
                    strokeOpacity={0.24}
                    strokeLinejoin="round"
                  />
                )}
                <path
                  d={d}
                  fill="var(--surface-elevated)"
                  fillOpacity={0.95}
                  stroke="none"
                />
                <path
                  d={d}
                  fill={active ? selectedCat.colorVar : 'none'}
                  fillOpacity={active ? 0.22 : 0}
                  stroke={active ? selectedCat.colorVar : 'var(--border-subtle)'}
                  strokeWidth={active ? 2 : 1.25}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

        {/* Hexagon Nodes when shape === 'hexagon' (SVG polygons avoid CSS clip-path border & shadow clipping) */}
        {shape === 'hexagon' &&
          categories.map((cat) => {
            const pos = ring1Positions.get(cat.id);
            if (!pos) return null;
            const active = selectedCat?.id === cat.id;
            const dimmed = Boolean(selectedCat && !active);
            const points = buildHexagonPoints(pos.x, pos.y, active ? 25 : 23);
            return (
              <g key={`hex-${cat.id}`} opacity={dimmed ? 0.52 : 1}>
                {active && (
                  <polygon
                    points={points}
                    fill="none"
                    stroke={cat.colorVar}
                    strokeWidth={7}
                    strokeOpacity={0.24}
                    strokeLinejoin="round"
                  />
                )}
                <polygon
                  points={points}
                  fill="var(--surface-elevated)"
                  fillOpacity={0.96}
                  stroke={active ? cat.colorVar : 'var(--border-subtle)'}
                  strokeWidth={active ? 2 : 1.5}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

        {shape === 'hexagon' &&
          selectedCat &&
          selectedCat.options.map((opt) => {
            const pos = ring2Positions.get(opt.id);
            if (!pos) return null;
            const active = activeOptId === opt.id;
            const points = buildHexagonPoints(pos.x, pos.y, active ? 25 : 23);
            return (
              <g key={`hex2-${opt.id}`}>
                {active && (
                  <polygon
                    points={points}
                    fill="none"
                    stroke={selectedCat.colorVar}
                    strokeWidth={7}
                    strokeOpacity={0.26}
                    strokeLinejoin="round"
                  />
                )}
                <polygon
                  points={points}
                  fill="var(--surface-elevated)"
                  fillOpacity={0.96}
                  stroke={active ? selectedCat.colorVar : 'var(--border-subtle)'}
                  strokeWidth={active ? 2 : 1.5}
                  strokeLinejoin="round"
                />
              </g>
            );
          })}

        {/* Spokes from Center -> Ring 1 (circle & hexagon modes only) */}
        {shape !== 'sector' &&
          categories.map((cat) => {
            const pos = ring1Positions.get(cat.id);
            if (!pos) return null;
            const active = selectedCat?.id === cat.id;
            return (
              <React.Fragment key={`ray1-${cat.id}`}>
                {active && (
                  <line
                    x1={cx}
                    y1={cy}
                    x2={pos.x}
                    y2={pos.y}
                    stroke={cat.colorVar}
                    strokeWidth={7}
                    strokeOpacity={0.24}
                    strokeLinecap="round"
                  />
                )}
                <line
                  x1={cx}
                  y1={cy}
                  x2={pos.x}
                  y2={pos.y}
                  stroke={active ? cat.colorVar : 'var(--border-hover)'}
                  strokeWidth={active ? 2.5 : 1.5}
                  strokeOpacity={active ? 1 : 0.82}
                  strokeLinecap="round"
                />
              </React.Fragment>
            );
          })}

        {/* Spokes from Active Ring 1 -> Ring 2 (circle & hexagon modes only) */}
        {shape !== 'sector' &&
          selectedCat &&
          activeRing1Pos &&
          selectedCat.options.map((opt) => {
            const pos2 = ring2Positions.get(opt.id);
            if (!pos2) return null;
            const active = activeOptId === opt.id;
            return (
              <React.Fragment key={`ray2-${opt.id}`}>
                {active && (
                  <line
                    x1={activeRing1Pos.x}
                    y1={activeRing1Pos.y}
                    x2={pos2.x}
                    y2={pos2.y}
                    stroke={selectedCat.colorVar}
                    strokeWidth={7}
                    strokeOpacity={0.26}
                    strokeLinecap="round"
                  />
                )}
                <line
                  x1={activeRing1Pos.x}
                  y1={activeRing1Pos.y}
                  x2={pos2.x}
                  y2={pos2.y}
                  stroke={selectedCat.colorVar}
                  strokeWidth={active ? 2.5 : 1.5}
                  strokeOpacity={active ? 1 : 0.6}
                  strokeLinecap="round"
                />
              </React.Fragment>
            );
          })}

        {/* Active Highlight Node Anchor Halo (circle mode only; sector/hexagon highlight in their own geometry) */}
        {shape === 'circle' && activeRing2Pos && selectedCat && (
          <circle
            cx={activeRing2Pos.x}
            cy={activeRing2Pos.y}
            r={25}
            fill="none"
            stroke={selectedCat.colorVar}
            strokeWidth={2}
            strokeOpacity={0.55}
          />
        )}
      </svg>

      {/* Center Origin Close / Anchor Core */}
      <motion.button
        type="button"
        onClick={onClose}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.7, opacity: 0 }}
        transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
        style={{
          left: `${cx}px`,
          top: `${cy}px`,
          boxShadow: selectedCat
            ? `0 0 14px 1px ${selectedCat.colorVar}`
            : '0 0 0 3px var(--border-ring), var(--shadow-popover)',
          borderColor: selectedCat ? selectedCat.colorVar : undefined,
        }}
        title={t('app.closeLabel')}
        aria-label={t('app.closeLabel')}
        className="absolute -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-[var(--surface-elevated)] border-2 border-[var(--border-strong)] text-[var(--text-primary)] flex items-center justify-center cursor-pointer shadow-[var(--shadow-popover)] z-[43] focus-visible:outline-none"
      >
        <X className="w-4 h-4" />
      </motion.button>

      {/* Ring 1 Category Nodes */}
      <AnimatePresence>
        {categories.map((cat, idx) => {
          const pos = ring1Positions.get(cat.id);
          if (!pos) return null;
          const isSelected = activeCatId === cat.id;
          const isDimmed = Boolean(activeCatId && !isSelected);

          return (
            <motion.button
              key={cat.id}
              type="button"
              role="menuitem"
              aria-expanded={isSelected}
              aria-label={`${cat.code} · ${t(cat.labelKey)}`}
              initial={{ x: cx - pos.x, y: cy - pos.y, scale: 0.4, opacity: 0 }}
              animate={{
                x: 0,
                y: 0,
                scale: shape === 'circle' ? (isSelected ? 1.08 : 1) : 1,
                opacity: shape === 'circle' ? (isDimmed ? 0.52 : 1) : isDimmed ? 0.58 : 1,
              }}
              exit={{ x: cx - pos.x, y: cy - pos.y, scale: 0.4, opacity: 0 }}
              transition={{
                duration: 0.16,
                delay: idx * 0.015,
                ease: [0.16, 1, 0.3, 1],
              }}
              onMouseEnter={() => {
                setActiveCatId(cat.id);
                setActiveOptId(null);
              }}
              onFocus={() => {
                setActiveCatId(cat.id);
                setActiveOptId(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (dragSessionRef.current.draggedAcrossRings) return;
                setActiveCatId((prev) => (prev === cat.id ? null : cat.id));
                setActiveOptId(null);
              }}
              style={{
                left: `${pos.x}px`,
                top: `${pos.y}px`,
                ...getNodeShapeStyle(shape, isSelected, cat.colorVar),
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] w-11 h-11 ${
                shape === 'circle'
                  ? 'rounded-full bg-[var(--surface-elevated)] border-2 border-[var(--border-subtle)] shadow-[var(--shadow-popover)]'
                  : 'bg-transparent border-0 shadow-none'
              } flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors focus-visible:outline-none z-[44]`}
            >
              <span
                className="flex items-center justify-center"
                style={{ color: isSelected ? cat.colorVar : 'var(--text-primary)' }}
              >
                {renderNodeIcon(cat.icon, 'w-4 h-4')}
              </span>
              <span
                className={`font-mono tabular-nums text-[9px] font-semibold leading-none ${
                  isSelected
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {cat.code}
              </span>

              {showDevIndices && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 -right-2 px-1 py-0.2 rounded-[4px] bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-mono text-[8px] leading-tight tabular-nums shadow-sm"
                >
                  W1·{cat.code}
                </span>
              )}
            </motion.button>
          );
        })}
      </AnimatePresence>

      {/* Ring 2 Branching Option Nodes */}
      <AnimatePresence>
        {selectedCat &&
          selectedCat.options.map((opt, idx) => {
            const pos2 = ring2Positions.get(opt.id);
            const pos1 = ring1Positions.get(selectedCat.id);
            if (!pos2 || !pos1) return null;
            const isOptActive = activeOptId === opt.id;

            return (
              <motion.button
                key={opt.id}
                type="button"
                role="menuitem"
                aria-label={`${opt.code} · ${t(opt.labelKey)}`}
                initial={{
                  x: pos1.x - pos2.x,
                  y: pos1.y - pos2.y,
                  scale: 0.35,
                  opacity: 0,
                }}
                animate={{
                  x: 0,
                  y: 0,
                  scale: shape === 'circle' ? (isOptActive ? 1.1 : 1) : 1,
                  opacity: 1,
                }}
                exit={{
                  x: pos1.x - pos2.x,
                  y: pos1.y - pos2.y,
                  scale: 0.35,
                  opacity: 0,
                }}
                transition={{
                  duration: 0.15,
                  delay: idx * 0.02,
                  ease: [0.16, 1, 0.3, 1],
                }}
                onMouseEnter={() => setActiveOptId(opt.id)}
                onFocus={() => setActiveOptId(opt.id)}
                onClick={(e) => {
                  e.stopPropagation();
                  if (dragSessionRef.current.draggedAcrossRings) return;
                  triggerSelection(selectedCat, opt);
                }}
                style={{
                  left: `${pos2.x}px`,
                  top: `${pos2.y}px`,
                  ...getNodeShapeStyle(shape, isOptActive, selectedCat.colorVar),
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] w-11 h-11 ${
                  shape === 'circle'
                    ? 'rounded-full bg-[var(--surface-elevated)] border-2 border-[var(--border-subtle)] shadow-[var(--shadow-popover)]'
                    : 'bg-transparent border-0 shadow-none'
                } flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors focus-visible:outline-none z-[45]`}
              >
                <span
                  className="flex items-center justify-center"
                  style={{
                    color: isOptActive
                      ? selectedCat.colorVar
                      : 'var(--text-primary)',
                  }}
                >
                  {renderNodeIcon(opt.icon, 'w-3.5 h-3.5')}
                </span>
                <span className="font-mono tabular-nums text-[9px] font-semibold leading-none text-[var(--text-primary)]">
                  {opt.code}
                </span>

                {showDevIndices && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-2 -right-2 px-1 py-0.2 rounded-[4px] bg-[var(--surface-primary)] text-[var(--text-primary)] border border-[var(--border-strong)] font-mono text-[8px] leading-tight tabular-nums shadow-sm"
                  >
                    W2·{opt.code}
                  </span>
                )}
              </motion.button>
            );
          })}
      </AnimatePresence>
    </div>
  );
}
