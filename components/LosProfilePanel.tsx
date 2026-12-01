'use client';

import React from 'react';
import { Mountain, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { LosProfileResult } from '@/lib/types/domain';
import { PanelFrame } from './panels/PanelFrame';

interface LosProfilePanelProps {
  profile: LosProfileResult | null;
}

export function LosProfilePanel({ profile }: LosProfilePanelProps) {
  const { t } = useI18n();

  if (!profile) {
    return (
      <PanelFrame
        panelId="los_profile"
        title={t('visibility.profileTitle')}
        scrollable={false}
        bodyClassName="px-4 py-2 flex items-center justify-center"
      >
        <div className="flex items-center gap-3 text-xs font-mono text-[var(--text-muted)] max-w-xl text-center">
          <Mountain className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
          <span>{t('visibility.profileEmpty')}</span>
        </div>
      </PanelFrame>
    );
  }

  const samples = profile.samples;
  const allHeights = samples.flatMap((s) => [s.effectiveTerrainM, s.losHeightM]);
  const minH = Math.floor(Math.min(...allHeights) - 15);
  const maxH = Math.ceil(Math.max(...allHeights) + 15);
  const hSpan = Math.max(20, maxH - minH);

  const svgWidth = 800;
  const svgHeight = 112;
  const padLeft = 44;
  const padRight = 14;
  const padTop = 10;
  const padBottom = 20;
  const plotW = svgWidth - padLeft - padRight;
  const plotH = svgHeight - padTop - padBottom;

  const toX = (dist: number) =>
    padLeft + (dist / Math.max(1, profile.distanceM)) * plotW;
  const toY = (elev: number) =>
    padTop + plotH - ((elev - minH) / hSpan) * plotH;

  const terrainPoints = samples
    .map((s) => `${toX(s.distanceM).toFixed(1)},${toY(s.effectiveTerrainM).toFixed(1)}`)
    .join(' ');

  const terrainAreaPath = [
    `M ${toX(0).toFixed(1)},${(padTop + plotH).toFixed(1)}`,
    ...samples.map(
      (s) => `L ${toX(s.distanceM).toFixed(1)},${toY(s.effectiveTerrainM).toFixed(1)}`
    ),
    `L ${toX(profile.distanceM).toFixed(1)},${(padTop + plotH).toFixed(1)}`,
    'Z',
  ].join(' ');

  const firstSample = samples[0];
  const lastSample = samples[samples.length - 1];

  const obstructionSample =
    profile.firstObstructionDistanceM !== null
      ? samples.find((s) => !s.visible) ?? null
      : null;

  const headerMetrics = (
    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px] text-[var(--text-muted)]">
      {profile.isClear ? (
        <span className="flex items-center gap-1.5 text-[var(--status-clear)] font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{t('visibility.losClear')}</span>
        </span>
      ) : (
        <span className="flex items-center gap-1.5 text-[var(--status-blocked)] font-medium">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{t('visibility.losBlocked')}</span>
        </span>
      )}
      <span className="text-[var(--border-subtle)]" aria-hidden="true">
        ·
      </span>
      <span>
        {t('visibility.distance')}:{' '}
        <strong className="text-[var(--text-primary)] font-medium">
          {(profile.distanceM / 1000).toFixed(2)} km
        </strong>
      </span>
      <span aria-hidden="true">·</span>
      <span>
        {t('visibility.azimuthDeg')}:{' '}
        <strong className="text-[var(--text-primary)] font-medium">
          {profile.azimuthDeg.toFixed(1)}°
        </strong>
      </span>
      {!profile.isClear && profile.firstObstructionDistanceM !== null && (
        <>
          <span aria-hidden="true">·</span>
          <span className="text-[var(--status-blocked)]">
            {t('visibility.obstructionAt')}{' '}
            {(profile.firstObstructionDistanceM / 1000).toFixed(2)} km (+
            {profile.maxClearanceDeficitM.toFixed(1)} m)
          </span>
        </>
      )}
    </div>
  );

  return (
    <PanelFrame
      panelId="los_profile"
      title={t('visibility.profileTitle')}
      headerRight={headerMetrics}
      scrollable={false}
      bodyClassName="px-4 py-2 flex flex-col justify-center"
    >
      {/* SVG Elevation Profile */}
      <div className="w-full h-full min-h-[96px] relative">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="none"
          className="w-full h-full overflow-visible"
        >
          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((frac) => {
            const elev = Math.round(minH + frac * hSpan);
            const y = toY(elev);
            return (
              <g key={frac}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="var(--chart-grid)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="var(--chart-axis)"
                  className="font-mono text-[9px]"
                >
                  {elev}m
                </text>
              </g>
            );
          })}

          {/* Terrain Fill & Ridge Line */}
          <path d={terrainAreaPath} fill="var(--chart-terrain-fill)" />
          <polyline
            points={terrainPoints}
            fill="none"
            stroke="var(--chart-terrain-stroke)"
            strokeWidth="1.5"
          />

          {/* Line of Sight Ray */}
          <line
            x1={toX(firstSample.distanceM)}
            y1={toY(firstSample.losHeightM)}
            x2={toX(lastSample.distanceM)}
            y2={toY(lastSample.losHeightM)}
            stroke={profile.isClear ? 'var(--status-clear)' : 'var(--status-blocked)'}
            strokeWidth="1.8"
            strokeDasharray={profile.isClear ? undefined : '5 3'}
          />

          {/* Observer & Target Points */}
          <circle
            cx={toX(0)}
            cy={toY(firstSample.losHeightM)}
            r="3.5"
            fill="var(--chart-terrain-stroke)"
          />
          <circle
            cx={toX(profile.distanceM)}
            cy={toY(lastSample.losHeightM)}
            r="3.5"
            fill="var(--accent-cyan)"
          />

          {/* First Obstruction Marker */}
          {obstructionSample && (
            <circle
              cx={toX(obstructionSample.distanceM)}
              cy={toY(obstructionSample.effectiveTerrainM)}
              r="4"
              fill="var(--status-blocked)"
              stroke="var(--chart-marker-stroke)"
              strokeWidth="1.5"
            />
          )}

          {/* Distance ticks */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const d = frac * profile.distanceM;
            return (
              <text
                key={frac}
                x={toX(d)}
                y={svgHeight - 3}
                textAnchor={frac === 0 ? 'start' : frac === 1 ? 'end' : 'middle'}
                fill="var(--chart-axis)"
                className="font-mono text-[9px]"
              >
                {(d / 1000).toFixed(2)}km
              </text>
            );
          })}
        </svg>
      </div>
    </PanelFrame>
  );
}
