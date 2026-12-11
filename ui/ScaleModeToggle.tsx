'use client';

import React from 'react';
import { Monitor, ZoomIn } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { HorizonScaleMode } from '@/lib/types/domain';
import { SegmentedControl } from './SegmentedControl';

interface ScaleModeToggleProps {
  value: HorizonScaleMode;
  onChange: (mode: HorizonScaleMode) => void;
  compactLabels?: boolean;
  fullWidth?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export function ScaleModeToggle({
  value,
  onChange,
  compactLabels = false,
  fullWidth = false,
  size = 'sm',
  className = '',
}: ScaleModeToggleProps) {
  const { t } = useI18n();
  return (
    <SegmentedControl<HorizonScaleMode>
      value={value}
      onChange={onChange}
      fullWidth={fullWidth}
      size={size}
      className={className}
      ariaLabel={t('drawing.symbolScaleLabel')}
      options={[
        {
          value: 'fixed_screen',
          icon: <Monitor className="w-3 h-3 shrink-0" />,
          label: compactLabels
            ? t('drawing.scaleScreenShort')
            : t('drawing.scaleFixedScreen'),
          title: t('drawing.scaleFixedScreen'),
        },
        {
          value: 'map_scaled',
          icon: <ZoomIn className="w-3 h-3 shrink-0" />,
          label: compactLabels
            ? t('drawing.scaleMapShort')
            : t('drawing.scaleMapZoom'),
          title: t('drawing.scaleMapZoom'),
        },
      ]}
    />
  );
}
