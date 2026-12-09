'use client';

import React from 'react';
import { DRAWING_COLOR_SWATCHES } from '@/lib/drawing/drawingTypes';

interface ColorSwatchPickerProps {
  value: string;
  onChange: (hex: string) => void;
  ariaLabel?: string;
  className?: string;
  size?: 'sm' | 'md';
}

export function ColorSwatchPicker({
  value,
  onChange,
  ariaLabel,
  className = '',
  size = 'md',
}: ColorSwatchPickerProps) {
  const normalized = value.toLowerCase();
  const btnSize =
    size === 'sm'
      ? 'min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-6 md:h-6'
      : 'min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7';
  const dotSize = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5 md:w-4 md:h-4';

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`flex flex-wrap items-center gap-1 ${className}`}
    >
      {DRAWING_COLOR_SWATCHES.map((sw) => {
        const active = normalized === sw.hex.toLowerCase();
        return (
          <button
            key={sw.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={sw.id}
            title={sw.id}
            onClick={() => onChange(sw.hex)}
            className={`inline-flex items-center justify-center ${btnSize} rounded-[6px] transition-colors ${
              active
                ? 'bg-[var(--surface-hover)] ring-1 ring-[var(--border-strong)]'
                : 'hover:bg-[var(--surface-hover)]'
            }`}
          >
            <span
              className={`${dotSize} rounded-[4px] border border-[var(--border-hover)] shrink-0`}
              style={{ backgroundColor: sw.hex }}
            />
          </button>
        );
      })}
    </div>
  );
}
