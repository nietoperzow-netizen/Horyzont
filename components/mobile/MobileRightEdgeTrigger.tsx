'use client';

import React, { useRef } from 'react';
import { ChevronLeft } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

interface MobileRightEdgeTriggerProps {
  visible: boolean;
  onOpenRightDrawer: () => void;
}

/**
 * Unobtrusive right-edge handle + edge-swipe sensor so right-handed users
 * retain full free map space on the right while still opening the right drawer
 * via either a clear left-pointing chevron tap or an inward swipe gesture.
 */
export function MobileRightEdgeTrigger({
  visible,
  onOpenRightDrawer,
}: MobileRightEdgeTriggerProps) {
  const { t } = useI18n();
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  if (!visible) return null;

  const handlePointerDown = (e: React.PointerEvent) => {
    swipeStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const start = swipeStartRef.current;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (dx <= -28 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      swipeStartRef.current = null;
      onOpenRightDrawer();
    }
  };

  const handlePointerUp = () => {
    swipeStartRef.current = null;
  };

  return (
    <>
      {/* Edge-swipe sensor strip below top-right map buttons */}
      <div
        aria-hidden="true"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="pointer-events-auto absolute top-36 bottom-12 right-0 w-5 z-[25] touch-pan-y"
      />

      {/* Explicit left-pointing chevron trigger with generous 44px touch target */}
      <button
        type="button"
        onClick={onOpenRightDrawer}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        title={t('mobileShell.openRightDrawer')}
        aria-label={t('mobileShell.openRightDrawer')}
        className="pointer-events-auto absolute right-0 top-1/2 -translate-y-1/2 z-[26] min-w-[44px] min-h-[56px] flex items-center justify-end pr-[env(safe-area-inset-right)] cursor-pointer group focus-visible:outline-none"
      >
        <span className="w-7 h-12 rounded-l-[6px] border border-r-0 border-[var(--border-strong)] bg-[var(--surface-elevated)]/95 backdrop-blur-md text-[var(--text-primary)] shadow-[var(--shadow-popover)] flex items-center justify-center group-hover:bg-[var(--surface-hover)] group-active:scale-95 transition-all">
          <ChevronLeft className="w-4 h-4 shrink-0" />
        </span>
      </button>
    </>
  );
}
