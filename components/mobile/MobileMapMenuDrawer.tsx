'use client';

import React, { useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, Map as MapIcon } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { MAP_INTERACTION_RULES, useEscapeAction } from '@/lib/map/mapInteractions';
import { renderPluginIcon } from '@/lib/plugins/pluginIcons';

export interface MobileMapMenuEntry {
  id: string;
  title: string;
  iconName?: string;
  badge?: string;
}

interface MobileMapMenuDrawerProps {
  open: boolean;
  entries: MobileMapMenuEntry[];
  activeId: string | null;
  onSelect: (id: string) => void;
  portalMode: boolean;
  panelHostRef?: (el: HTMLDivElement | null) => void;
  onClose: () => void;
  children?: React.ReactNode;
}

const SWIPE_CLOSE_THRESHOLD_PX = 48;

/**
 * Mobile-only 2-column sliding Map drawer anchored next to MobileLeftRail.
 * Mirrors the Options drawer: plugin names in the first column, the active
 * plugin panel in the second column. Panels that render into their own React
 * root (weather) are portaled into the host container via the SDK/host bridge.
 */
export function MobileMapMenuDrawer({
  open,
  entries,
  activeId,
  onSelect,
  portalMode,
  panelHostRef,
  onClose,
  children,
}: MobileMapMenuDrawerProps) {
  const { t } = useI18n();
  const swipeOriginRef = useRef<{ x: number; y: number } | null>(null);

  useEscapeAction(
    'mobile-map-menu-drawer',
    open,
    MAP_INTERACTION_RULES.escapePriority.modal,
    onClose,
    { allowInInput: true }
  );

  const handlePointerDown = (e: React.PointerEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }
    swipeOriginRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const origin = swipeOriginRef.current;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;
    if (Math.abs(dx) > Math.abs(dy) * 1.25 && dx <= -SWIPE_CLOSE_THRESHOLD_PX) {
      swipeOriginRef.current = null;
      onClose();
    }
  };

  const handlePointerUp = () => {
    swipeOriginRef.current = null;
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          data-slot-id="mobile_map_menu_root"
          className="pointer-events-auto absolute inset-0 z-[36] flex"
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/55"
          />

          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={t('mobileShell.mapMenuTitle')}
            initial={{ x: -24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -24, opacity: 0 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative z-[1] h-full w-[min(560px,94%)] bg-[var(--surface-primary)] border-r border-[var(--border-subtle)] shadow-[var(--shadow-popover)] flex flex-col min-h-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          >
            {/* Compact drawer header */}
            <div className="h-11 shrink-0 px-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MapIcon className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-[family-name:var(--font-display)] text-xs font-semibold uppercase tracking-[0.05em] text-[var(--text-primary)] truncate">
                    {t('mobileShell.mapMenuTitle')}
                  </h2>
                  <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                    {t('mobileShell.mapMenuSubtitle')}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                title={t('mobileShell.closeDrawerSwipeHint')}
                aria-label={t('app.closeLabel')}
                className="min-w-[44px] min-h-[44px] -mr-1.5 flex items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            {/* 2-column body: plugin names rail + active plugin panel */}
            <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
              <nav
                aria-label={t('mobileShell.mapMenuTitle')}
                className="w-[122px] sm:w-[144px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)] p-1.5 flex flex-col gap-1 overflow-y-auto"
              >
                {entries.length === 0 ? (
                  <p className="px-1.5 py-2 text-[10px] font-mono text-[var(--text-muted)] leading-snug">
                    {t('mobileShell.mapMenuEmpty')}
                  </p>
                ) : (
                  entries.map((entry) => {
                    const selected = activeId === entry.id;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        data-map-menu-item={entry.id}
                        aria-pressed={selected}
                        onClick={() => onSelect(entry.id)}
                        className={`relative min-h-[44px] w-full px-2 py-2 rounded-[6px] flex items-center gap-2 text-left text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
                          selected
                            ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        {renderPluginIcon(entry.iconName, 'w-4 h-4 shrink-0')}
                        <span className="min-w-0 flex-1 leading-snug break-words">
                          {entry.title}
                        </span>
                        {entry.badge && (
                          <span
                            className={`shrink-0 px-1 py-0.5 rounded-[3px] border font-mono text-[8px] uppercase tracking-[0.04em] ${
                              selected
                                ? 'border-[var(--accent-primary-fg)]/30 text-[var(--accent-primary-fg)]/80'
                                : 'border-[var(--border-subtle)] text-[var(--text-muted)]'
                            }`}
                          >
                            {entry.badge}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </nav>

              <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[var(--surface-primary)]">
                {portalMode ? (
                  <div
                    ref={panelHostRef}
                    key={`mobile-map-panel-host-${activeId ?? 'none'}`}
                    data-map-menu-panel-host={activeId ?? undefined}
                    className="h-full min-h-0 flex flex-col overflow-hidden"
                  />
                ) : (
                  <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
                    {children}
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
