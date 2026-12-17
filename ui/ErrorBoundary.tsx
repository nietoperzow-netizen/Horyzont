'use client';

import React, { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

interface ErrorBoundaryFallbackProps {
  moduleId: string;
  moduleTitle?: string;
  compact?: boolean;
  errorMessage?: string;
  onRetry: () => void;
}

function ErrorBoundaryFallback({
  moduleId,
  moduleTitle,
  compact = false,
  errorMessage,
  onRetry,
}: ErrorBoundaryFallbackProps) {
  const { t } = useI18n();

  if (compact) {
    return (
      <div
        role="alert"
        data-error-boundary={moduleId}
        className="pointer-events-auto p-2.5 bg-[var(--surface-elevated)] border border-[var(--status-blocked)]/50 rounded-[6px] shadow-[var(--shadow-popover)] flex items-center justify-between gap-2.5 max-w-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <AlertTriangle className="w-4 h-4 text-[var(--status-blocked)] shrink-0" />
          <div className="min-w-0">
            <div className="font-[family-name:var(--font-display)] text-xs font-medium text-[var(--text-primary)] truncate">
              {moduleTitle ? `${t('errorBoundary.title')}: ${moduleTitle}` : t('errorBoundary.title')}
            </div>
            {errorMessage && (
              <div className="font-mono text-[10px] text-[var(--text-muted)] truncate">
                {errorMessage}
              </div>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[36px] px-2.5 py-1 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-primary)] hover:border-[var(--border-hover)] text-[11px] font-mono text-[var(--text-primary)] flex items-center gap-1 shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>{t('errorBoundary.retryBtn')}</span>
        </button>
      </div>
    );
  }

  return (
    <div
      role="alert"
      data-error-boundary={moduleId}
      className="p-4 m-3 bg-[var(--surface-primary)] border border-[var(--status-blocked)]/50 rounded-[6px] space-y-3"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-[var(--status-blocked)] shrink-0 mt-0.5" />
        <div className="min-w-0 space-y-1">
          <div className="font-[family-name:var(--font-display)] text-xs font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
            {moduleTitle ? `${t('errorBoundary.title')} · ${moduleTitle}` : t('errorBoundary.title')}
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
            {t('errorBoundary.description')}
          </p>
          {errorMessage && (
            <div className="p-2 bg-[var(--canvas-bg)] border border-[var(--border-subtle)] rounded-[6px] font-mono text-[11px] text-[var(--text-muted)] break-words">
              {errorMessage}
            </div>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onRetry}
        className="min-h-[44px] md:min-h-[36px] px-3 py-1.5 rounded-[6px] bg-[var(--accent-primary)] hover:bg-[var(--accent-primary-hover)] text-[var(--accent-primary-fg)] text-xs font-mono flex items-center gap-1.5 cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>{t('errorBoundary.retryBtn')}</span>
      </button>
    </div>
  );
}

export interface ErrorBoundaryProps {
  moduleId: string;
  moduleTitle?: string;
  compact?: boolean;
  onReset?: () => void;
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || '',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.moduleId}]`, error, info.componentStack);
    const msg = error?.message || '';
    if (/ChunkLoadError|Loading chunk/i.test(msg)) {
      try {
        const rk = 'horizon_chunk_reload';
        if (sessionStorage.getItem(rk) !== '1') {
          sessionStorage.setItem(rk, '1');
          window.location.reload();
        }
      } catch {
        window.location.reload();
      }
    }
  }

  private handleRetry = (): void => {
    const msg = this.state.errorMessage;
    if (/ChunkLoadError|Loading chunk/i.test(msg)) {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      const isChunk = /ChunkLoadError|Loading chunk/i.test(this.state.errorMessage);
      return (
        <ErrorBoundaryFallback
          moduleId={this.props.moduleId}
          moduleTitle={this.props.moduleTitle}
          compact={this.props.compact}
          errorMessage={isChunk ? 'Wykryto aktualizację plików aplikacji (ChunkLoadError). Kliknij Uruchom ponownie, aby odświeżyć stronę.' : this.state.errorMessage}
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}
