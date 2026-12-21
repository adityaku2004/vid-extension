import React, { useRef, useState, useCallback, useEffect } from 'react';
import { TimeTooltip } from './TimeTooltip';
import {
  PlaylistItem,
  PlayerSettings,
  VideoBookmark
} from '../../types';
import { useTimelinePreview } from '../../hooks/useTimelinePreview';

interface TimelineProps {
  currentVideo?: PlaylistItem | null;
  currentTime: number;
  duration: number;
  bufferedPercent: number;
  onSeek: (time: number) => void;
  accentColor?: string;
  bookmarks?: VideoBookmark[];
  onSelectBookmark?: (bookmark: VideoBookmark) => void;
  skipSeconds?: number;
  settings?: PlayerSettings;
}

export const Timeline: React.FC<TimelineProps> = ({
  currentVideo = null,
  currentTime,
  duration,
  bufferedPercent,
  onSeek,
  accentColor = '#00F0FF',
  bookmarks = [],
  onSelectBookmark,
  skipSeconds = 5,
  settings
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [isHovering, setIsHovering] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isTouchScrubbing, setIsTouchScrubbing] = useState(false);
  const [hoverPercent, setHoverPercent] = useState(0);
  const [dragPercent, setDragPercent] = useState(0);

  const previewEnabled = settings?.timelinePreviewEnabled ?? true;
  const previewSize = settings?.timelinePreviewSize ?? 'medium';
  const previewInterval = settings?.timelinePreviewInterval ?? 150;
  const previewShowTimestamp = settings?.timelinePreviewShowTimestamp ?? true;
  const previewPosition = settings?.timelinePreviewPosition ?? 'auto';

  const {
    thumbnailUrl,
    status: previewStatus,
    aspectRatio: previewAspectRatio,
    requestPreview,
    cancelPending
  } = useTimelinePreview({
    currentVideo,
    duration,
    enabled: previewEnabled,
    updateInterval: previewInterval
  });

  // Track timeline bar width for accurate preview edge clamping
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      setContainerWidth(el.getBoundingClientRect().width);
    };
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          setContainerWidth(entry.contentRect.width);
        }
      });
      ro.observe(el);
      return () => ro.disconnect();
    }

    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  const playedPercent =
    duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const currentPercent = isDragging || isTouchScrubbing ? dragPercent : playedPercent;

  const calculatePercentFromClientX = useCallback((clientX: number) => {
    if (!containerRef.current) return 0;
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const x = clientX - rect.left;
    return Math.min(100, Math.max(0, (x / rect.width) * 100));
  }, []);

  const updatePreviewForPercent = useCallback(
    (percent: number) => {
      setHoverPercent(percent);
      if (duration > 0 && previewEnabled) {
        requestPreview((percent / 100) * duration);
      }
    },
    [duration, previewEnabled, requestPreview]
  );

  const handleMouseEnter = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      setIsHovering(true);
      const el = containerRef.current;
      if (el) {
        setContainerWidth(el.getBoundingClientRect().width);
      }
      const percent = calculatePercentFromClientX(e.clientX);
      updatePreviewForPercent(percent);
    },
    [calculatePercentFromClientX, updatePreviewForPercent]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const percent = calculatePercentFromClientX(e.clientX);
      updatePreviewForPercent(percent);
    },
    [calculatePercentFromClientX, updatePreviewForPercent]
  );

  const handleMouseLeave = useCallback(() => {
    setIsHovering(false);
    if (!isDragging && !isTouchScrubbing) {
      cancelPending();
    }
  }, [isDragging, isTouchScrubbing, cancelPending]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const percent = calculatePercentFromClientX(e.clientX);
      setIsDragging(true);
      setDragPercent(percent);
      updatePreviewForPercent(percent);

      if (duration > 0) {
        onSeek((percent / 100) * duration);
      }
    },
    [calculatePercentFromClientX, updatePreviewForPercent, duration, onSeek]
  );

  // Touch-friendly scrubbing with live preview
  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const touch = e.touches[0];
      if (!touch) return;
      const el = containerRef.current;
      if (el) {
        setContainerWidth(el.getBoundingClientRect().width);
      }
      const percent = calculatePercentFromClientX(touch.clientX);
      setIsTouchScrubbing(true);
      setDragPercent(percent);
      updatePreviewForPercent(percent);

      if (duration > 0) {
        onSeek((percent / 100) * duration);
      }
    },
    [calculatePercentFromClientX, updatePreviewForPercent, duration, onSeek]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const touch = e.touches[0];
      if (!touch) return;
      const percent = calculatePercentFromClientX(touch.clientX);
      setDragPercent(percent);
      updatePreviewForPercent(percent);

      if (duration > 0) {
        onSeek((percent / 100) * duration);
      }
    },
    [calculatePercentFromClientX, updatePreviewForPercent, duration, onSeek]
  );

  const handleTouchEnd = useCallback(() => {
    setIsTouchScrubbing(false);
    cancelPending();
  }, [cancelPending]);

  // Global mouse listeners for smooth dragging even outside the bar
  useEffect(() => {
    if (!isDragging) return;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      const percent = calculatePercentFromClientX(e.clientX);
      setDragPercent(percent);
      updatePreviewForPercent(percent);
      if (duration > 0) {
        onSeek((percent / 100) * duration);
      }
    };

    const handleGlobalMouseUp = (e: MouseEvent) => {
      const percent = calculatePercentFromClientX(e.clientX);
      setIsDragging(false);
      if (duration > 0) {
        onSeek((percent / 100) * duration);
      }
      if (!isHovering) {
        cancelPending();
      }
    };

    window.addEventListener('mousemove', handleGlobalMouseMove);
    window.addEventListener('mouseup', handleGlobalMouseUp);

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [
    isDragging,
    isHovering,
    calculatePercentFromClientX,
    updatePreviewForPercent,
    duration,
    onSeek,
    cancelPending
  ]);

  const activePreviewPercent = isDragging || isTouchScrubbing ? dragPercent : hoverPercent;
  const hoverTime = (activePreviewPercent / 100) * duration;
  const isPreviewVisible = (isHovering || isDragging || isTouchScrubbing) && duration > 0;

  // Find if hover is close to any bookmark (within ±1.8% of timeline or ±2.5s)
  const matchedBookmark =
    duration > 0
      ? bookmarks.find((bm) => {
          const bmPercent = (bm.timestamp / duration) * 100;
          return (
            Math.abs(bmPercent - activePreviewPercent) < 2.0 ||
            Math.abs(bm.timestamp - hoverTime) < 3.0
          );
        })
      : null;

  return (
    <div
      ref={containerRef}
      role="slider"
      aria-label="Video timeline seek bar"
      aria-valuemin={0}
      aria-valuemax={duration}
      aria-valuenow={currentTime}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          onSeek(Math.max(0, currentTime - skipSeconds));
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          onSeek(Math.min(duration, currentTime + skipSeconds));
        }
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onMouseMove={handleMouseMove}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="relative w-full py-2.5 cursor-pointer group flex items-center select-none touch-none"
    >
      {/* VLC-Style Floating Hover Frame Preview */}
      <TimeTooltip
        time={hoverTime}
        positionX={activePreviewPercent}
        containerWidth={containerWidth}
        visible={isPreviewVisible}
        duration={duration}
        matchedBookmark={matchedBookmark}
        previewEnabled={previewEnabled}
        thumbnailUrl={thumbnailUrl}
        fallbackPosterUrl={currentVideo?.posterUrl || null}
        previewStatus={previewStatus}
        previewSize={previewSize}
        previewAspectRatio={previewAspectRatio}
        showTimestamp={previewShowTimestamp}
        previewPosition={previewPosition}
        accentColor={accentColor}
      />

      {/* Background Track */}
      <div className="relative w-full h-1 group-hover:h-2 transition-all duration-150 rounded-full bg-white/20 overflow-visible">
        {/* Buffered Progress */}
        <div
          className="absolute top-0 left-0 bottom-0 bg-white/30 transition-all duration-200 rounded-full"
          style={{ width: `${bufferedPercent}%` }}
        />

        {/* Hover ghost highlight */}
        {isPreviewVisible && (
          <div
            className="absolute top-0 left-0 bottom-0 bg-white/20 transition-all duration-75 pointer-events-none rounded-full"
            style={{ width: `${activePreviewPercent}%` }}
          />
        )}

        {/* Played Progress Bar */}
        <div
          className="absolute top-0 left-0 bottom-0 transition-[width] duration-75 rounded-full"
          style={{
            width: `${currentPercent}%`,
            background: `linear-gradient(90deg, #3B82F6 0%, ${accentColor} 100%)`
          }}
        />

        {/* Hover Vertical Indicator Line */}
        {isPreviewVisible && (
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-0.5 h-3 bg-white/80 rounded-full pointer-events-none z-10 shadow"
            style={{ left: `${activePreviewPercent}%` }}
          />
        )}

        {/* Bookmark Visual Pins on Track */}
        {duration > 0 &&
          bookmarks.map((bm) => {
            const pinPercent = Math.min(100, Math.max(0, (bm.timestamp / duration) * 100));
            const pinColor = bm.color || '#00F0FF';
            return (
              <div
                key={bm.id}
                onClick={(e) => {
                  e.stopPropagation();
                  onSeek(bm.timestamp);
                  onSelectBookmark?.(bm);
                }}
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 z-20 w-2.5 h-2.5 group-hover:w-3.5 group-hover:h-3.5 rounded-full transition-all duration-150 cursor-pointer hover:scale-150 flex items-center justify-center"
                style={{
                  left: `${pinPercent}%`,
                  backgroundColor: pinColor,
                  boxShadow: `0 0 8px ${pinColor}, 0 1px 3px rgba(0,0,0,0.8)`
                }}
                title={`Bookmark: "${bm.label}"`}
              >
                <span className="w-1 h-1 rounded-full bg-black/60" />
              </div>
            );
          })}
      </div>

      {/* Scrubber Thumb */}
      <div
        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-lg pointer-events-none transition-transform duration-100 group-hover:scale-125 z-30"
        style={{
          left: `${currentPercent}%`,
          boxShadow: `0 0 10px ${accentColor}, 0 2px 4px rgba(0,0,0,0.6)`
        }}
      >
        <div
          className="w-1.5 h-1.5 rounded-full mx-auto my-1"
          style={{ backgroundColor: accentColor }}
        />
      </div>
    </div>
  );
};
