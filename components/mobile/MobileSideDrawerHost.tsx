'use client';

import React, { useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  resolvePluginTitle,
  useRegisteredPlugins,
} from '@/lib/plugins/pluginRegistry';
import { isExternalPluginId } from '@/lib/store/appStore';
import {
  getMobileDrawerPanelTitleKey,
  type MobileDrawerPanelId,
  type MobileDrawerSide,
} from './mobileShellConfig';

interface MobileSideDrawerHostProps {
  side: MobileDrawerSide | null;
  panelId: MobileDrawerPanelId | null;
  rightAvailablePanels: MobileDrawerPanelId[];
  onSwitchPanel: (panelId: MobileDrawerPanelId) => void;
  onClose: () => void;
  children: React.ReactNode;
}

const SWIPE_CLOSE_THRESHOLD_PX = 48;

/**
 * Overlay drawer host enforcing the single-drawer-at-a-time policy.
 * Never closes on accidental map clicks; requires a deliberate swipe gesture
 * toward the drawer's origin edge or an explicit close handle tap.
 */
export function MobileSideDrawerHost({
  side,
  panelId,
  rightAvailablePanels,
  onSwitchPanel,
  onClose,
  children,
}: MobileSideDrawerHostProps) {
  const { locale, t } = useI18n();
  const registeredPlugins = useRegisteredPlugins();

  const resolveDrawerTitle = (id: MobileDrawerPanelId): string => {
    if (isExternalPluginId(id)) {
      const plugin = registeredPlugins.find((p) => p.id === id);
      if (plugin) return resolvePluginTitle(plugin, locale, t);
      return id;
    }
    return t(getMobileDrawerPanelTitleKey(id));
  };
  const swipeOriginRef = useRef<{
    x: number;
    y: number;
    capturedSide: MobileDrawerSide;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (!side) return;
    // Do not hijack range sliders, text inputs, or select controls
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }
    swipeOriginRef.current = { x: e.clientX, y: e.clientY, capturedSide: side };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const origin = swipeOriginRef.current;
    if (!origin) return;
    const dx = e.clientX - origin.x;
    const dy = e.clientY - origin.y;

    const horizontalDominant = Math.abs(dx) > Math.abs(dy) * 1.25;
    if (!horizontalDominant) return;

    if (origin.capturedSide === 'left' && dx <= -SWIPE_CLOSE_THRESHOLD_PX) {
      swipeOriginRef.current = null;
      onClose();
    } else if (
      origin.capturedSide === 'right' &&
      dx >= SWIPE_CLOSE_THRESHOLD_PX
    ) {
      swipeOriginRef.current = null;
      onClose();
    }
  };

  const handlePointerUp = () => {
    swipeOriginRef.current = null;
  };

  const isOpen = Boolean(side && panelId && children);

  return (
    <AnimatePresence mode="wait">
      {isOpen && side && panelId && (
        <motion.aside
          key={`${side}-${panelId}`}
          data-slot-id={
            side === 'left' ? 'mobile_left_drawer' : 'mobile_right_drawer'
          }
          aria-label={resolveDrawerTitle(panelId)}
          initial={{ x: side === 'left' ? -24 : 24, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: side === 'left' ? -24 : 24, opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`pointer-events-auto absolute inset-y-0 z-[27] w-[min(340px,78vw)] max-w-[380px] bg-[var(--surface-primary)] shadow-[var(--shadow-popover)] flex flex-col min-h-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] ${
            side === 'left'
              ? 'left-0 border-r border-[var(--border-subtle)]'
              : 'right-0 pr-[env(safe-area-inset-right)] border-l border-[var(--border-subtle)]'
          }`}
        >
          {/* Compact Drawer Header with Explicit Directional Close / Swipe Hint */}
          <div className="h-11 shrink-0 px-2.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-center justify-between gap-2">
            {side === 'right' && (
              <button
                type="button"
                onClick={onClose}
                title={t('mobileShell.closeDrawerSwipeHint')}
                aria-label={t('app.closeLabel')}
                className="min-w-[44px] min-h-[44px] -ml-1 flex items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            )}

            <div className="min-w-0 flex-1">
              <div className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
                {resolveDrawerTitle(panelId)}
              </div>
              <div className="text-[10px] font-mono text-[var(--text-muted)] truncate">
                {t('mobileShell.swipeToCloseHint')}
              </div>
            </div>

            {side === 'left' && (
              <button
                type="button"
                onClick={onClose}
                title={t('mobileShell.closeDrawerSwipeHint')}
                aria-label={t('app.closeLabel')}
                className="min-w-[44px] min-h-[44px] -mr-1 flex items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Quick Panel Switcher inside Right Drawer */}
          {side === 'right' && rightAvailablePanels.length > 1 && (
            <div className="shrink-0 px-2 py-1.5 border-b border-[var(--border-subtle)] bg-[var(--surface-inset)] flex items-center gap-1 overflow-x-auto">
              {rightAvailablePanels.map((id) => {
                const selected = panelId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSwitchPanel(id)}
                    className={`min-h-[36px] px-2.5 rounded-[6px] text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                      selected
                        ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)]'
                        : 'bg-[var(--surface-primary)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {resolveDrawerTitle(id)}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Drawer Content */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {children}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
