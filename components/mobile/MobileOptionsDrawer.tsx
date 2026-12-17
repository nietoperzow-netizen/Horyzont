'use client';

import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ChevronLeft,
  Map as MapIcon,
  Puzzle,
  Settings,
  SlidersHorizontal,
} from 'lucide-react';
import { AppColophonFooter } from '@/components/AppColophonFooter';
import {
  OPTIONS_TABS,
  OptionsCategoryContent,
  type OptionsTabId,
} from '@/components/OptionsCategoryContent';
import { useI18n } from '@/lib/i18n';
import { MAP_INTERACTION_RULES, useEscapeAction } from '@/lib/map/mapInteractions';

interface MobileOptionsDrawerProps {
  open: boolean;
  onClose: () => void;
}

const SWIPE_CLOSE_THRESHOLD_PX = 48;

function renderCategoryIcon(id: OptionsTabId) {
  switch (id) {
    case 'plugins':
      return <Puzzle className="w-4 h-4 shrink-0" />;
    case 'map':
      return <MapIcon className="w-4 h-4 shrink-0" />;
    case 'interface':
      return <SlidersHorizontal className="w-4 h-4 shrink-0" />;
  }
}

/**
 * Mobile-only 2-column sliding Options drawer anchored next to MobileLeftRail.
 * Uses a plain translucent scrim without backdrop-blur for low GPU overhead on phones.
 */
export function MobileOptionsDrawer({
  open,
  onClose,
}: MobileOptionsDrawerProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<OptionsTabId>('plugins');
  const swipeOriginRef = useRef<{ x: number; y: number } | null>(null);

  useEscapeAction(
    'mobile-options-drawer',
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
          data-slot-id="mobile_options_drawer_root"
          className="pointer-events-auto absolute inset-0 z-[36] flex"
        >
          {/* Dimmed Scrim without backdrop-blur for mobile GPU performance */}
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
            aria-label={t('options.title')}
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
            {/* Compact Drawer Header */}
            <div className="h-11 shrink-0 px-3 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Settings className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                <div className="min-w-0">
                  <h2 className="font-[family-name:var(--font-display)] text-xs font-semibold uppercase tracking-[0.05em] text-[var(--text-primary)] truncate">
                    {t('options.title')}
                  </h2>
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

            {/* 2-Column Body: Vertical Category Rail + Active Options */}
            <div className="flex-1 min-h-0 flex flex-row overflow-hidden">
              <nav
                role="tablist"
                aria-orientation="vertical"
                aria-label={t('options.title')}
                className="w-[122px] sm:w-[144px] shrink-0 border-r border-[var(--border-subtle)] bg-[var(--canvas-bg)] p-1.5 flex flex-col gap-1 overflow-y-auto"
              >
                {OPTIONS_TABS.map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => setActiveTab(tab.id)}
                      className={`min-h-[44px] w-full px-2 py-2 rounded-[6px] flex items-center gap-2 text-left text-[11px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--border-strong)] ${
                        selected
                          ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
                      }`}
                    >
                      {renderCategoryIcon(tab.id)}
                      <span className="truncate">{t(tab.labelKey)}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="flex-1 min-w-0 overflow-y-auto p-2.5 sm:p-3 space-y-3 bg-[var(--surface-primary)]">
                <OptionsCategoryContent activeTab={activeTab} touchMode />
                <AppColophonFooter />
              </div>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
