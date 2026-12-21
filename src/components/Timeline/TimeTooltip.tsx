import React from 'react';
import { Bookmark, Film, Loader2 } from 'lucide-react';
import { formatTime } from '../../utils/formatTime';
import {
  VideoBookmark,
  TimelinePreviewSize,
  TimelinePreviewPosition
} from '../../types';
import { PreviewStatus } from '../../hooks/useTimelinePreview';

interface TimeTooltipProps {
  time: number;
  positionX: number; // percentage 0 to 100
  containerWidth?: number; // px width of timeline bar for exact edge clamping
  visible: boolean;
  duration: number;
  matchedBookmark?: VideoBookmark | null;
  previewEnabled?: boolean;
  thumbnailUrl?: string | null;
  fallbackPosterUrl?: string | null;
  previewStatus?: PreviewStatus;
  previewSize?: TimelinePreviewSize;
  previewAspectRatio?: number;
  showTimestamp?: boolean;
  previewPosition?: TimelinePreviewPosition;
  accentColor?: string;
}

const SIZE_PRESETS: Record<TimelinePreviewSize, { width: number; maxHeight: number }> = {
  small: { width: 164, maxHeight: 96 },
  medium: { width: 224, maxHeight: 130 },
  large: { width: 304, maxHeight: 174 }
};

export const TimeTooltip: React.FC<TimeTooltipProps> = ({
  time,
  positionX,
  containerWidth = 0,
  visible,
  duration,
  matchedBookmark,
  previewEnabled = true,
  thumbnailUrl = null,
  fallbackPosterUrl = null,
  previewStatus = 'idle',
  previewSize = 'medium',
  previewAspectRatio = 16 / 9,
  showTimestamp = true,
  previewPosition = 'auto',
  accentColor = '#3B82F6'
}) => {
  const formattedTime = formatTime(time, previewEnabled || duration >= 3600);
  const effectiveImage =
    thumbnailUrl || (previewStatus === 'unavailable' ? fallbackPosterUrl : null);

  // Determine preview frame dimensions respecting video aspect ratio and viewport height
  const preset = SIZE_PRESETS[previewSize] || SIZE_PRESETS.medium;
  const isShortViewport =
    previewPosition === 'auto' &&
    typeof window !== 'undefined' &&
    window.innerHeight > 0 &&
    window.innerHeight < 320;

  const targetWidth = containerWidth > 0
    ? Math.min(preset.width, Math.max(128, containerWidth - 16))
    : preset.width;

  const safeRatio =
    isFinite(previewAspectRatio) && previewAspectRatio > 0.3 && previewAspectRatio < 4
      ? previewAspectRatio
      : 16 / 9;

  const maxAllowedHeight = isShortViewport ? Math.min(preset.maxHeight, 84) : preset.maxHeight;
  const frameHeight = Math.max(64, Math.min(maxAllowedHeight, Math.round(targetWidth / safeRatio)));
  const cardWidth = previewEnabled ? targetWidth : 92;

  // Clamp horizontal position precisely within the timeline / player bounds
  const hasWidth = containerWidth > 0;
  const clampedPct = Math.max(0, Math.min(100, positionX));
  let wrapperStyle: React.CSSProperties;
  let arrowStyle: React.CSSProperties | undefined;

  if (hasWidth) {
    const anchorX = (clampedPct / 100) * containerWidth;
    const edgePad = 2;
    const leftPx = Math.max(
      edgePad,
      Math.min(containerWidth - cardWidth - edgePad, anchorX - cardWidth / 2)
    );
    const arrowLeftPx = Math.max(12, Math.min(cardWidth - 12, anchorX - leftPx));
    wrapperStyle = {
      left: `${Math.round(leftPx)}px`,
      width: previewEnabled ? `${Math.round(cardWidth)}px` : undefined
    };
    arrowStyle = {
      left: `${Math.round(arrowLeftPx)}px`
    };
  } else {
    wrapperStyle = {
      left: `${Math.max(8, Math.min(92, clampedPct))}%`,
      transform: 'translateX(-50%)',
      width: previewEnabled ? `${Math.round(cardWidth)}px` : undefined
    };
    arrowStyle = {
      left: '50%'
    };
  }

  const bottomOffsetClass = isShortViewport ? 'bottom-7' : 'bottom-9';
  const showFooter = showTimestamp || Boolean(matchedBookmark);

  // If thumbnails disabled AND timestamp hidden AND no bookmark, don't render empty box
  if (!previewEnabled && !showFooter) {
    return null;
  }

  return (
    <div
      aria-hidden={!visible}
      className={`absolute ${bottomOffsetClass} pointer-events-none z-40 transition-all duration-150 ease-out origin-bottom ${
        visible
          ? 'opacity-100 translate-y-0 scale-100'
          : 'opacity-0 translate-y-2 scale-95 invisible'
      }`}
      style={wrapperStyle}
    >
      {/* Compact timestamp-only pill when thumbnail preview is disabled */}
      {!previewEnabled ? (
        <div className="flex flex-col items-center">
          <div
            className="px-2.5 py-1 rounded-xl bg-[#090c11]/95 text-white font-mono-time text-xs font-semibold shadow-2xl backdrop-blur-md flex flex-col items-center justify-center gap-0.5 whitespace-nowrap border"
            style={{
              borderColor: `${accentColor}55`,
              boxShadow: `0 8px 24px rgba(0,0,0,0.65), 0 0 12px ${accentColor}28`
            }}
          >
            <div className="flex items-center gap-1.5">
              {matchedBookmark && (
                <Bookmark
                  className="w-3 h-3 flex-shrink-0"
                  style={{
                    color: matchedBookmark.color || accentColor,
                    fill: matchedBookmark.color || accentColor
                  }}
                />
              )}
              {showTimestamp && <span>{formattedTime}</span>}
            </div>
            {matchedBookmark && (
              <span className="text-[10px] text-cyan-300 font-sans font-medium max-w-[160px] truncate">
                {matchedBookmark.label}
              </span>
            )}
          </div>
          <div
            className="w-2 h-2 bg-[#090c11] rotate-45 -mt-1 border-r border-b"
            style={{ borderColor: `${accentColor}55` }}
          />
        </div>
      ) : (
        /* Full VLC-style Floating Preview Card */
        <div className="relative">
          <div
            className="rounded-xl overflow-hidden bg-[#070a0f]/95 backdrop-blur-xl border transition-shadow duration-150"
            style={{
              borderColor: `${accentColor}66`,
              boxShadow: `0 14px 36px rgba(0,0,0,0.82), 0 0 18px ${accentColor}30, inset 0 1px 0 rgba(255,255,255,0.08)`
            }}
          >
            {/* Frame Canvas / Image Area */}
            <div
              className="relative w-full bg-black flex items-center justify-center overflow-hidden"
              style={{ height: `${frameHeight}px` }}
            >
              {effectiveImage ? (
                <img
                  src={effectiveImage}
                  alt={`Preview at ${formattedTime}`}
                  draggable={false}
                  className={`w-full h-full object-contain transition-opacity duration-150 ${
                    previewStatus === 'loading' ? 'opacity-75' : 'opacity-100'
                  }`}
                />
              ) : previewStatus === 'unavailable' ? (
                <div className="flex flex-col items-center justify-center gap-1.5 px-3 text-center text-gray-400">
                  <div className="w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
                    <Film className="w-4 h-4 text-blue-400/80" />
                  </div>
                  <span className="text-[10px] font-medium text-gray-300/80 leading-tight">
                    Preview unavailable
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-1.5 text-gray-400">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
                  <span className="text-[10px] font-medium tracking-wide text-gray-400">
                    Loading frame...
                  </span>
                </div>
              )}

              {/* Subtle corner loading badge when updating an already-displayed frame */}
              {previewStatus === 'loading' && effectiveImage && (
                <div className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/70 border border-white/15 backdrop-blur-sm">
                  <Loader2 className="w-3 h-3 animate-spin text-blue-400" />
                </div>
              )}

              {/* Subtle inner vignette for crisp contrast */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
            </div>

            {/* Timestamp & Bookmark Footer */}
            {showFooter && (
              <div className="px-2.5 py-1.5 flex flex-col items-center justify-center gap-0.5 bg-[#090d14]/95 border-t border-white/8">
                <div className="flex items-center justify-center gap-1.5 max-w-full">
                  {matchedBookmark && (
                    <Bookmark
                      className="w-3 h-3 flex-shrink-0"
                      style={{
                        color: matchedBookmark.color || accentColor,
                        fill: matchedBookmark.color || accentColor
                      }}
                    />
                  )}
                  {showTimestamp && (
                    <span className="font-mono-time text-xs font-bold tracking-wider text-white">
                      {formattedTime}
                    </span>
                  )}
                </div>
                {matchedBookmark && (
                  <span className="text-[10px] text-blue-300 font-sans font-medium max-w-full truncate">
                    {matchedBookmark.label}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Caret Arrow aligned to exact hovered timeline X coordinate */}
          <div
            className="absolute -bottom-1 -translate-x-1/2 w-2.5 h-2.5 bg-[#090d14] rotate-45 border-r border-b"
            style={{
              ...arrowStyle,
              borderColor: `${accentColor}66`
            }}
          />
        </div>
      )}
    </div>
  );
};
