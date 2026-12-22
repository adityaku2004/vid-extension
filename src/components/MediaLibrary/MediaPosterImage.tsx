import React, { useEffect, useRef, useState } from 'react';
import { Film, Globe, AlertTriangle } from 'lucide-react';
import { LibraryVideoRecord, LibraryTheme } from '../../types/library';

interface MediaPosterImageProps {
  video: LibraryVideoRecord;
  loadThumbnail: (id: string) => Promise<string | null>;
  subscribeThumbnail: (id: string, cb: (url: string | null) => void) => () => void;
  className?: string;
  theme?: LibraryTheme;
  compact?: boolean;
}

export const MediaPosterImage: React.FC<MediaPosterImageProps> = ({
  video,
  loadThumbnail,
  subscribeThumbnail,
  className = '',
  theme = 'dark',
  compact = false
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  // Lazy-load poster only when card enters the viewport
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setIsVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '160px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let active = true;
    loadThumbnail(video.id).then((url) => {
      if (active) setSrc(url);
    });
    const unsub = subscribeThumbnail(video.id, (url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [isVisible, video.id, video.thumbnailUpdatedAt, loadThumbnail, subscribeThumbnail]);

  const isLight = theme === 'light';
  const extLabel = (video.fileExtension || (video.sourceType === 'online' ? 'WEB' : 'VID')).toUpperCase();

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden flex items-center justify-center ${
        isLight
          ? 'bg-gradient-to-br from-slate-200 via-blue-50 to-slate-100'
          : 'bg-gradient-to-br from-[#0d1220] via-[#090d16] to-[#061214]'
      } ${className}`}
    >
      {src ? (
        <img
          src={src}
          alt={video.title}
          loading="lazy"
          draggable={false}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
      ) : (
        <div className="flex flex-col items-center justify-center gap-1.5 text-center px-2 select-none">
          {video.isMissing ? (
            <AlertTriangle className={`${compact ? 'w-4 h-4' : 'w-7 h-7'} text-amber-400`} />
          ) : video.sourceType === 'online' ? (
            <Globe className={`${compact ? 'w-4 h-4' : 'w-7 h-7'} text-blue-400/80`} />
          ) : (
            <Film
              className={`${compact ? 'w-4 h-4' : 'w-7 h-7'} ${
                isLight ? 'text-blue-500/70' : 'text-blue-400/70'
              }`}
            />
          )}
          {!compact && (
            <span
              className={`text-[10px] font-mono-time font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                isLight
                  ? 'bg-white/70 text-slate-600 border-slate-300'
                  : 'bg-white/5 text-gray-300 border-white/10'
              }`}
            >
              {video.isMissing ? 'Missing' : extLabel}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
