'use client';

import React from 'react';
import { Star } from 'lucide-react';
import type { SymbolDefinition } from '@/lib/symbols/symbolRegistry';
import { SymbolGlyph } from './SymbolGlyph';

interface PoiSymbolCrestProps {
  symbol: SymbolDefinition;
  color: string;
  sizePx?: number;
  isSelected?: boolean;
  isHighPriority?: boolean;
  isFavorite?: boolean;
  isDraft?: boolean;
}

/**
 * Variant B ("Pineska-Pieczęć" / Pinned Crest):
 * Hybrid map marker combining a circular medallion with a bottom coordinate pointer tip,
 * dashed outer POI halo arc, and the embedded cartographic symbol glyph.
 */
export function PoiSymbolCrest({
  symbol,
  color,
  sizePx = 28,
  isSelected = false,
  isHighPriority = false,
  isFavorite = false,
  isDraft = false,
}: PoiSymbolCrestProps) {
  const crestWidth = Math.max(32, Math.round(sizePx * 1.5));
  const crestHeight = Math.round((crestWidth * 41) / 36);
  const glyphSize = Math.max(14, Math.round(crestWidth * 0.46));

  const borderStroke = isSelected || isDraft
    ? 'var(--accent-cyan)'
    : isHighPriority
      ? 'var(--status-blocked)'
      : 'var(--text-primary)';

  const haloStroke = isHighPriority
    ? 'var(--status-blocked)'
    : isSelected || isDraft
      ? 'var(--accent-cyan)'
      : 'var(--text-secondary)';

  return (
    <div
      style={{ width: `${crestWidth}px`, height: `${crestHeight}px` }}
      className={`relative flex items-center justify-center transition-transform ${
        isSelected ? 'scale-110' : ''
      }`}
    >
      <svg
        viewBox="0 0 36 41"
        width={crestWidth}
        height={crestHeight}
        className="block overflow-visible drop-shadow-sm"
        aria-hidden="true"
      >
        {/* Outer dashed POI crest arc clearing the bottom pointer tip */}
        <path
          d="M 11.15 31.68 A 16.2 16.2 0 1 1 24.85 31.68"
          fill="none"
          stroke={haloStroke}
          strokeWidth={isSelected || isDraft ? 1.6 : 1.3}
          strokeDasharray="3.2 2.4"
          strokeLinecap="round"
          opacity={0.95}
        />

        {/* Circular medallion body + sharp downward coordinate tip */}
        <path
          d="M 13.2 29.6 A 13.5 13.5 0 1 1 22.8 29.6 L 18 39.8 Z"
          fill="var(--surface-elevated)"
          stroke={borderStroke}
          strokeWidth={isSelected || isDraft || isHighPriority ? 2.25 : 2}
          strokeLinejoin="round"
        />
      </svg>

      {/* Embedded cartographic symbol centered inside the circular medallion */}
      <span className="absolute top-[41.5%] left-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none">
        <SymbolGlyph symbol={symbol} size={glyphSize} color={color} />
      </span>

      {/* Optional compact personal-favorite star corner marker */}
      {isFavorite && (
        <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-strong)] flex items-center justify-center shadow-xs pointer-events-none">
          <Star className="w-2.5 h-2.5 text-[var(--status-warning)] fill-current" />
        </span>
      )}
    </div>
  );
}
