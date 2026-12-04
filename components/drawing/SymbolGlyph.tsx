'use client';

import React from 'react';
import type { SymbolDefinition } from '@/lib/symbols/symbolRegistry';

interface SymbolGlyphProps {
  symbol: SymbolDefinition;
  size?: number;
  color?: string;
  className?: string;
}

export function SymbolGlyph({
  symbol,
  size = 20,
  color,
  className = '',
}: SymbolGlyphProps) {
  return (
    <svg
      viewBox={symbol.viewBox}
      width={size}
      height={size}
      style={color ? { color } : undefined}
      className={`shrink-0 ${className}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: symbol.svgBody }}
    />
  );
}
