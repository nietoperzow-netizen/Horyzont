'use client';

import React, { useEffect, useRef } from 'react';
import {
  BookmarkPlus,
  CloudSun,
  Copy,
  Crosshair,
  Edit2,
  Eye,
  Frame,
  ImagePlus,
  MapPinPlus,
  Move,
  Pencil,
  PenTool,
  RefreshCw,
  Shapes,
  Star,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type {
  MapContextActionIcon,
  MapContextMenuSection,
  MapContextMenuTarget,
} from '@/lib/map/contextMenuTypes';

interface MapContextMenuProps {
  target: MapContextMenuTarget | null;
  sections: MapContextMenuSection[];
  onClose: () => void;
}

function renderActionIcon(icon?: MapContextActionIcon, tone?: 'default' | 'accent' | 'danger') {
  const colorClass =
    tone === 'danger'
      ? 'text-[var(--status-blocked)]'
      : tone === 'accent'
        ? 'text-[var(--accent-cyan)]'
        : 'text-[var(--text-muted)]';

  switch (icon) {
    case 'observer':
      return <Eye className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'los':
      return <Crosshair className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'add_object':
      return <MapPinPlus className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'symbol':
      return <Shapes className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'text':
      return <Type className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'draw_sketch':
      return <PenTool className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'draw_frame':
      return <Frame className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'media':
      return <ImagePlus className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'delete':
      return <Trash2 className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'edit':
      return <Edit2 className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'move':
      return <Move className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'copy':
      return <Copy className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'weather_draw':
      return <CloudSun className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'weather_modify':
      return <Pencil className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'weather_rename':
      return <Edit2 className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'weather_refresh':
      return <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'weather_delete':
      return <Trash2 className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'poi_add':
      return <BookmarkPlus className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    case 'poi_star':
      return <Star className={`w-3.5 h-3.5 shrink-0 ${colorClass}`} />;
    default:
      return null;
  }
}

export function MapContextMenu({ target, sections, onClose }: MapContextMenuProps) {
  const { t } = useI18n();
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!target) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!menuRef.current) return;
      if (!menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [target, onClose]);

  if (!target || sections.length === 0) return null;

  const estimatedWidth = 264;
  const totalActions = sections.reduce((acc, s) => acc + s.actions.length, 0);
  const estimatedHeight = Math.min(480, 64 + sections.length * 26 + totalActions * 40);

  const maxLeft = Math.max(12, target.containerWidth - estimatedWidth - 12);
  const maxTop = Math.max(12, target.containerHeight - estimatedHeight - 12);
  const left = Math.max(12, Math.min(maxLeft, target.screenX));
  const top = Math.max(12, Math.min(maxTop, target.screenY));

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={t('contextMenu.ariaLabel')}
      style={{ left: `${left}px`, top: `${top}px` }}
      className="absolute z-40 w-[264px] max-w-[calc(100%-24px)] max-h-[calc(100%-24px)] overflow-y-auto bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-[6px] shadow-[var(--shadow-popover)] pointer-events-auto"
    >
      {/* Context Target Header */}
      <div className="px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
            {target.hitObject?.name ??
              target.inspectObject?.name ??
              t('contextMenu.emptyMapTitle')}
          </div>
          <div className="text-[10px] font-mono tabular-nums text-[var(--text-muted)]">
            {target.lat.toFixed(5)}, {target.lon.toFixed(5)} · {target.elevM.toFixed(0)} m
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('app.closeLabel')}
          className="min-w-[36px] min-h-[36px] md:min-w-0 md:min-h-0 md:w-6 md:h-6 rounded-[4px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Contextual Action Sections */}
      <div className="py-1 divide-y divide-[var(--border-subtle)]">
        {sections.map((section) => (
          <div key={section.id} className="py-1">
            <div className="px-3 py-1 text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] truncate">
              {section.title}
            </div>
            {section.actions.map((action) => (
              <button
                key={action.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  action.onSelect();
                  onClose();
                }}
                className={`w-full min-h-[44px] md:min-h-[34px] px-3 py-1.5 text-left text-xs flex items-center gap-2.5 hover:bg-[var(--surface-hover)] transition-colors cursor-pointer ${
                  action.tone === 'danger'
                    ? 'text-[var(--status-blocked)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {renderActionIcon(action.icon, action.tone)}
                <span className="truncate">{action.label}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
