'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Radio,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import {
  getLocalMediaSnapshotVersion,
  getMediaPreviewUrlSync,
  hydrateLocalMediaKey,
  subscribeLocalMedia,
} from '@/lib/media/localMediaStore';
import { isNetworkUrl, parseMediaSource } from '@/lib/media/streamEmbedHelper';
import type { MapObject } from '@/lib/types/domain';

export interface ProjectedMediaFrameItem {
  obj: MapObject;
  minX: number;
  minY: number;
  width: number;
  height: number;
  clipPolygonCss?: string;
  zIndex?: number;
}

interface MediaFrameCarouselProps {
  frame: ProjectedMediaFrameItem;
  interactive: boolean;
  isEditingLayer: boolean;
  onSelectObject: (obj: MapObject) => void;
  onSwipeLockMap: (locked: boolean) => void;
  onStartDesktopTranslate: (
    obj: MapObject,
    clientX: number,
    clientY: number
  ) => void;
}

export function MediaFrameCarousel({
  frame,
  interactive,
  isEditingLayer,
  onSelectObject,
  onSwipeLockMap,
  onStartDesktopTranslate,
}: MediaFrameCarouselProps) {
  const { t } = useI18n();
  const attachments = frame.obj.attachments ?? [];

  const mediaVersion = useSyncExternalStore(
    subscribeLocalMedia,
    getLocalMediaSnapshotVersion,
    () => 0
  );

  const attachmentKeysString = attachments.map((a) => a.fileName).join('|');
  useEffect(() => {
    if (!attachmentKeysString) return;
    for (const key of attachmentKeysString.split('|')) {
      if (key) {
        void hydrateLocalMediaKey(key);
      }
    }
  }, [attachmentKeysString]);

  const [activeIdxRaw, setActiveIdxRaw] = useState(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);

  const swipeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    isSwiping: boolean;
    moved: boolean;
  } | null>(null);

  if (attachments.length === 0 || frame.width < 44 || frame.height < 44) {
    return null;
  }

  const activeIdx = Math.max(0, Math.min(activeIdxRaw, attachments.length - 1));
  const currentAtt = attachments[activeIdx];
  const shortName =
    currentAtt.fileName.split('/').pop() || currentAtt.fileName;

  // Read mediaVersion so React re-renders once IndexedDB / ObjectURL updates
  void mediaVersion;
  const rawSource = currentAtt.streamUrl || currentAtt.fileName;
  const parsedSource = parseMediaSource(rawSource, currentAtt.mediaType);
  const previewUrl = getMediaPreviewUrlSync(currentAtt.fileName);
  const effectiveMediaUrl =
    previewUrl || (isNetworkUrl(rawSource) ? rawSource : null);
  const isStreamOrLive =
    currentAtt.mediaType === 'stream' ||
    parsedSource.isStream ||
    parsedSource.isLive;

  const goPrev = () => {
    setActiveIdxRaw((prev) => {
      const clamped = Math.max(0, Math.min(prev, attachments.length - 1));
      return (clamped - 1 + attachments.length) % attachments.length;
    });
  };

  const goNext = () => {
    setActiveIdxRaw((prev) => {
      const clamped = Math.max(0, Math.min(prev, attachments.length - 1));
      return (clamped + 1) % attachments.length;
    });
  };

  const showArrows =
    attachments.length > 1 && frame.width >= 78 && frame.height >= 54;
  const showHeaderStrip = frame.width >= 96 && frame.height >= 76;

  return (
    <div
      style={{
        left: `${frame.minX}px`,
        top: `${frame.minY}px`,
        width: `${frame.width}px`,
        height: `${frame.height}px`,
        clipPath: frame.clipPolygonCss,
        ...(frame.zIndex !== undefined ? { zIndex: frame.zIndex } : {}),
      }}
      onPointerDown={(e) => {
        if (!interactive || e.button === 2) return;
        const isLocked = Boolean(frame.obj.locked);
        if (!isLocked) {
          e.stopPropagation();
        }

        // Desktop mouse during active edit mode translates frame on map (unless locked)
        if (isEditingLayer && !isLocked && e.pointerType !== 'touch') {
          onStartDesktopTranslate(frame.obj, e.clientX, e.clientY);
          return;
        }

        if (attachments.length <= 1) {
          if (!isLocked) {
            onSelectObject(frame.obj);
          }
          return;
        }

        e.stopPropagation();

        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore capture failures
        }
        onSwipeLockMap(true);
        swipeRef.current = {
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          isSwiping: false,
          moved: false,
        };
      }}
      onPointerMove={(e) => {
        const s = swipeRef.current;
        if (!s || s.pointerId !== e.pointerId) return;
        const dx = e.clientX - s.startX;
        const dy = e.clientY - s.startY;
        if (Math.hypot(dx, dy) > 6) {
          s.moved = true;
        }
        if (
          !s.isSwiping &&
          Math.abs(dx) > 10 &&
          Math.abs(dx) >= Math.abs(dy)
        ) {
          s.isSwiping = true;
        }
        if (s.isSwiping) {
          setDragOffsetPx(
            Math.max(-frame.width * 0.65, Math.min(frame.width * 0.65, dx))
          );
        }
      }}
      onPointerUp={(e) => {
        const s = swipeRef.current;
        if (!s || s.pointerId !== e.pointerId) return;
        swipeRef.current = null;
        onSwipeLockMap(false);
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        const dx = e.clientX - s.startX;
        setDragOffsetPx(0);
        const threshold = Math.min(48, Math.max(24, frame.width * 0.18));
        if (s.isSwiping && Math.abs(dx) >= threshold) {
          if (dx < 0) {
            goNext();
          } else {
            goPrev();
          }
        } else if (!s.moved && !frame.obj.locked && isEditingLayer) {
          onSelectObject(frame.obj);
        }
      }}
      onPointerCancel={(e) => {
        const s = swipeRef.current;
        if (!s || s.pointerId !== e.pointerId) return;
        swipeRef.current = null;
        onSwipeLockMap(false);
        setDragOffsetPx(0);
      }}
      onMouseDown={(e) => {
        if (interactive) e.stopPropagation();
      }}
      onTouchStart={(e) => {
        if (interactive) e.stopPropagation();
      }}
      className={`absolute overflow-hidden select-none touch-pan-y ${
        interactive ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Slide Media Content */}
      <div
        style={{
          transform:
            dragOffsetPx !== 0 ? `translateX(${dragOffsetPx}px)` : undefined,
        }}
        className="relative w-full h-full transition-transform duration-100 ease-out bg-[var(--surface-primary)]/45"
      >
        {parsedSource.kind === 'youtube_embed' ||
        parsedSource.kind === 'vimeo_embed' ? (
          <div className="relative w-full h-full bg-black flex items-center justify-center">
            <iframe
              key={currentAtt.id}
              src={parsedSource.embedUrl}
              title={shortName}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="no-referrer"
              className="w-full h-full border-0 pointer-events-auto"
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
            />
          </div>
        ) : parsedSource.kind === 'mjpeg' ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            key={currentAtt.id}
            src={parsedSource.streamUrl || effectiveMediaUrl || rawSource}
            alt={shortName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover select-none pointer-events-none"
          />
        ) : isStreamOrLive ||
          currentAtt.mediaType === 'video' ||
          parsedSource.kind === 'network_video' ||
          parsedSource.kind === 'network_stream' ? (
          effectiveMediaUrl ? (
            <video
              key={currentAtt.id}
              src={effectiveMediaUrl}
              controls
              playsInline
              autoPlay={parsedSource.isLive}
              muted={parsedSource.isLive}
              loop={!parsedSource.isLive}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="w-full h-full object-contain bg-[var(--canvas-bg)] pointer-events-auto"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-[var(--surface-elevated)]/85 backdrop-blur-[2px]">
              {isStreamOrLive ? (
                <Radio className="w-6 h-6 text-[var(--status-clear)] mb-1 shrink-0 animate-pulse" />
              ) : (
                <Film className="w-6 h-6 text-[var(--accent-cyan)] mb-1 shrink-0" />
              )}
              <span className="text-[11px] font-mono font-medium text-[var(--text-primary)] truncate max-w-full px-1">
                {shortName}
              </span>
              {frame.height >= 92 && frame.width >= 130 && (
                <span className="mt-0.5 text-[9px] font-mono text-[var(--text-muted)] truncate max-w-full px-1">
                  {isStreamOrLive
                    ? t('drawing.mediaStreamConnectingOrOffline')
                    : t('drawing.mediaLocalPreviewMissing')}
                </span>
              )}
            </div>
          )
        ) : effectiveMediaUrl ? (
          <Image
            key={currentAtt.id}
            loader={({ src }) => src}
            src={effectiveMediaUrl}
            alt={shortName}
            fill
            sizes="600px"
            referrerPolicy="no-referrer"
            draggable={false}
            className="object-cover select-none pointer-events-none"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center bg-[var(--surface-elevated)]/75 backdrop-blur-[2px]">
            <Camera className="w-5 h-5 text-[var(--text-secondary)] mb-1 shrink-0" />
            <span className="text-[11px] font-mono font-medium text-[var(--text-primary)] truncate max-w-full px-1">
              {shortName}
            </span>
            {frame.height >= 92 && frame.width >= 130 && (
              <span className="mt-0.5 text-[9px] font-mono text-[var(--text-muted)] truncate max-w-full px-1">
                {t('drawing.mediaLocalPreviewMissing')}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Top-Left Compact Media File / Stream Caption Strip */}
      {showHeaderStrip && (
        <div className="absolute top-1.5 left-1.5 max-w-[calc(100%-12px)] px-1.5 py-0.5 rounded-[4px] border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/90 backdrop-blur-xs flex items-center gap-1.5 shadow-xs pointer-events-none">
          {isStreamOrLive ? (
            <span className="flex items-center gap-1 shrink-0">
              <Radio className="w-3 h-3 text-[var(--status-clear)] shrink-0 animate-pulse" />
              <span className="px-1 py-0.2 rounded-[2px] bg-[var(--status-clear)]/20 border border-[var(--status-clear)]/40 text-[var(--status-clear)] text-[8px] font-mono font-bold tracking-wider uppercase leading-none">
                {t('drawing.mediaLiveBadge')}
              </span>
            </span>
          ) : currentAtt.mediaType === 'video' ? (
            <Film className="w-3 h-3 text-[var(--accent-cyan)] shrink-0" />
          ) : (
            <Camera className="w-3 h-3 text-[var(--text-muted)] shrink-0" />
          )}
          <span className="text-[10px] font-mono text-[var(--text-primary)] truncate max-w-[120px] md:max-w-[170px]">
            {shortName}
          </span>
          {isNetworkUrl(rawSource) && (
            <a
              href={rawSource}
              target="_blank"
              rel="noopener noreferrer"
              title={t('drawing.openStreamExternal')}
              aria-label={t('drawing.openStreamExternal')}
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] pointer-events-auto p-0.5 ml-0.5 transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
      )}

      {/* Left / Right Navigation Arrows */}
      {showArrows && (
        <>
          <button
            type="button"
            title={t('drawing.prevMediaAria')}
            aria-label={t('drawing.prevMediaAria')}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            className="absolute left-1.5 top-1/2 -translate-y-1/2 z-[4] min-w-[36px] min-h-[36px] md:min-w-[26px] md:min-h-[26px] md:w-6 md:h-6 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)]/88 hover:bg-[var(--surface-elevated)] text-[var(--text-primary)] flex items-center justify-center shadow-sm cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-4 h-4 md:w-3.5 md:h-3.5" />
          </button>

          <button
            type="button"
            title={t('drawing.nextMediaAria')}
            aria-label={t('drawing.nextMediaAria')}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
            onTouchStart={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            className="absolute right-1.5 top-1/2 -translate-y-1/2 z-[4] min-w-[36px] min-h-[36px] md:min-w-[26px] md:min-h-[26px] md:w-6 md:h-6 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)]/88 hover:bg-[var(--surface-elevated)] text-[var(--text-primary)] flex items-center justify-center shadow-sm cursor-pointer transition-colors"
          >
            <ChevronRight className="w-4 h-4 md:w-3.5 md:h-3.5" />
          </button>
        </>
      )}

      {/* Bottom-Edge Numbered Carousel Indicator (1, 2, 3, 4, ...) with Live Stream indicators */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        className="absolute bottom-1.5 left-1/2 -translate-x-1/2 z-[4] max-w-[calc(100%-12px)] overflow-x-auto rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-elevated)]/92 backdrop-blur-sm p-0.5 flex items-center gap-0.5 shadow-sm"
      >
        {attachments.map((att, idx) => {
          const isCurrent = idx === activeIdx;
          const isItemStream =
            att.mediaType === 'stream' ||
            Boolean(att.streamLive) ||
            att.fileName.includes('.m3u8') ||
            att.fileName.includes('youtube.com') ||
            att.fileName.includes('youtu.be') ||
            att.fileName.includes('live');
          return (
            <button
              key={att.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIdxRaw(idx);
              }}
              title={att.fileName.split('/').pop() || att.fileName}
              aria-label={t('drawing.mediaSlideAria')
                .replace('{index}', String(idx + 1))
                .replace('{total}', String(attachments.length))}
              aria-current={isCurrent ? 'true' : undefined}
              className={`min-w-[24px] h-[24px] md:min-w-[20px] md:h-[20px] px-1 rounded-[4px] font-mono text-[10px] tabular-nums flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isCurrent
                  ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-fg)] font-semibold'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {isItemStream ? (
                <span className="flex items-center gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-clear)] inline-block shrink-0 animate-pulse" />
                  <span>{idx + 1}</span>
                </span>
              ) : (
                idx + 1
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
