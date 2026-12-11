'use client';

import React, { useId, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { MAP_INTERACTION_RULES, useEscapeAction } from '@/lib/map/mapInteractions';
import { IconCloseButton } from './IconCloseButton';

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  headerExtra?: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  placement?: 'center' | 'top-right';
  closeLabel: string;
  disableBackdropClose?: boolean;
  bodyClassName?: string;
  children: React.ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  icon,
  headerExtra,
  footer,
  maxWidthClass = 'max-w-lg',
  placement = 'center',
  closeLabel,
  disableBackdropClose = false,
  bodyClassName = 'px-5 py-4 space-y-4 overflow-y-auto flex-1 min-h-0',
  children,
}: ModalDialogProps) {
  const modalId = useId();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    getClientSnapshot,
    getServerSnapshot
  );

  useEscapeAction(
    `modal-${modalId}`,
    open,
    MAP_INTERACTION_RULES.escapePriority.modal,
    onClose,
    { allowInInput: true }
  );

  if (!open || !mounted) return null;

  const containerPositionClass =
    placement === 'top-right'
      ? 'items-start justify-end p-3 pt-14 sm:p-4 sm:pt-14'
      : 'items-center justify-center p-3 sm:p-4';

  const cardSizeClass =
    placement === 'top-right'
      ? `w-full ${maxWidthClass} max-h-[85vh]`
      : `w-full ${maxWidthClass} max-h-[90vh]`;

  return createPortal(
    <div
      className={`fixed inset-0 z-[100] bg-black/55 backdrop-blur-[2px] flex ${containerPositionClass}`}
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!disableBackdropClose) onClose();
      }}
    >
      <div
        className={`${cardSizeClass} rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-popover)] flex flex-col overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-5 py-3.5 border-b border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            {icon && <div className="shrink-0 mt-0.5 text-[var(--text-primary)]">{icon}</div>}
            <div className="min-w-0">
              <h2 className="font-[family-name:var(--font-display)] text-[13px] font-semibold uppercase tracking-[0.05em] text-[var(--text-primary)] truncate">
                {title}
              </h2>
              {subtitle && (
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {headerExtra}
            <IconCloseButton onClick={onClose} label={closeLabel} size="md" />
          </div>
        </div>

        <div className={bodyClassName}>{children}</div>

        {footer && (
          <div className="shrink-0 px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--canvas-bg)] flex flex-wrap items-center justify-between gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
