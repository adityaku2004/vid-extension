import React, { useEffect, useMemo, useState } from 'react';
import { Play, Info, Heart, ChevronLeft, ChevronRight, Star, Tv, Film } from 'lucide-react';
import { LibraryVideoRecord, TVShowRecord, LibraryTheme } from '../../types/library';
import { formatTime } from '../../utils/formatTime';

export type FeaturedItem =
  | { kind: 'video'; video: LibraryVideoRecord }
  | { kind: 'show'; show: TVShowRecord; episodes: LibraryVideoRecord[] };

interface FeaturedHeroProps {
  items: FeaturedItem[];
  theme: LibraryTheme;
  loadThumbnail: (id: string) => Promise<string | null>;
  subscribeThumbnail: (id: string, cb: (url: string | null) => void) => () => void;
  onPlayVideo: (video: LibraryVideoRecord, resume?: boolean) => void;
  onOpenVideoDetails: (video: LibraryVideoRecord) => void;
  onOpenShow: (showId: string) => void;
  onToggleFavoriteVideo: (id: string) => void;
  onToggleFavoriteShow: (show: TVShowRecord) => void;
}

export const FeaturedHero: React.FC<FeaturedHeroProps> = ({
  items,
  theme,
  loadThumbnail,
  subscribeThumbnail,
  onPlayVideo,
  onOpenVideoDetails,
  onOpenShow,
  onToggleFavoriteVideo,
  onToggleFavoriteShow
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [backdropUrl, setBackdropUrl] = useState<string | null>(null);

  const safeIndex = items.length > 0 ? activeIndex % items.length : 0;
  const active = items[safeIndex];

  // Auto-rotate featured banner gently every 9s when not hovered
  useEffect(() => {
    if (items.length <= 1 || paused) return;
    const t = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 9000);
    return () => clearInterval(t);
  }, [items.length, paused]);

  const artworkKeys = useMemo(() => {
    if (!active) return [];
    if (active.kind === 'video') {
      return [`backdrop:${active.video.id}`, active.video.id];
    }
    const firstEp = active.episodes[0];
    return [
      `backdrop:show:${active.show.id}`,
      `show:${active.show.id}`,
      ...(firstEp ? [`backdrop:${firstEp.id}`, firstEp.id] : [])
    ];
  }, [active]);

  useEffect(() => {
    if (artworkKeys.length === 0) {
      setBackdropUrl(null);
      return;
    }
    let mounted = true;
    const resolveBest = async () => {
      for (const key of artworkKeys) {
        const url = await loadThumbnail(key);
        if (url && mounted) {
          setBackdropUrl(url);
          return;
        }
      }
      if (mounted) setBackdropUrl(null);
    };
    resolveBest();

    const unsubs = artworkKeys.map((key) =>
      subscribeThumbnail(key, (url) => {
        if (url && mounted) {
          setBackdropUrl(url);
        } else if (mounted) {
          resolveBest();
        }
      })
    );
    return () => {
      mounted = false;
      unsubs.forEach((u) => u());
    };
  }, [artworkKeys, loadThumbnail, subscribeThumbnail]);

  if (!active) return null;

  const isLight = theme === 'light';
  const isVideo = active.kind === 'video';
  const title = isVideo ? active.video.title : active.show.title;
  const description = isVideo ? active.video.description : active.show.description;
  const releaseYear = isVideo ? active.video.releaseYear : active.show.releaseYear;
  const rating = isVideo ? active.video.rating : active.show.rating;
  const genres = isVideo ? active.video.genres : active.show.genres;
  const isFavorite = isVideo ? active.video.isFavorite : Boolean(active.show.isFavorite);
  const isPinned = isVideo ? Boolean(active.video.isFeatured) : Boolean(active.show.isFeatured);

  let nextEpisode: LibraryVideoRecord | undefined;
  let seasonCount = 0;
  let canResume = false;
  let resumePos = 0;
  let duration = 0;
  let resolution: string | undefined;
  let fileExtension: string | undefined;

  if (isVideo) {
    duration = active.video.duration || 0;
    resumePos = active.video.playbackPosition || 0;
    canResume = !active.video.completed && resumePos > 5 && (!duration || resumePos / duration < 0.95);
    resolution = active.video.resolution;
    fileExtension = active.video.fileExtension;
  } else {
    const sorted = [...active.episodes].sort((a, b) => {
      const sDiff = (a.seasonNumber || 0) - (b.seasonNumber || 0);
      if (sDiff !== 0) return sDiff;
      return (a.episodeNumber || 0) - (b.episodeNumber || 0);
    });
    seasonCount = new Set(sorted.map((e) => e.seasonNumber || 1)).size;
    nextEpisode =
      sorted.find((e) => !e.completed && (e.playbackPosition || 0) > 5) ||
      sorted.find((e) => !e.completed) ||
      sorted[0];
    if (nextEpisode) {
      duration = nextEpisode.duration || 0;
      resumePos = nextEpisode.playbackPosition || 0;
      canResume = !nextEpisode.completed && resumePos > 5;
      resolution = nextEpisode.resolution;
      fileExtension = nextEpisode.fileExtension;
    }
  }

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`relative w-full min-h-[270px] sm:min-h-[340px] rounded-3xl overflow-hidden border shadow-2xl ${
        isLight ? 'border-slate-200 bg-slate-900' : 'border-white/10 bg-[#070a10]'
      }`}
    >
      {/* Backdrop Image */}
      {backdropUrl ? (
        <img
          src={backdropUrl}
          alt={title}
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.02] transition-all duration-700"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#0b1630] via-[#070a12] to-[#06201a]" />
      )}

      {/* Cinematic Scrim Overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/70 to-black/20" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/30" />

      {/* Content */}
      <div className="relative z-10 h-full min-h-[270px] sm:min-h-[340px] flex flex-col justify-end p-6 sm:p-8 max-w-2xl space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/25 border border-blue-400/40 text-blue-200 uppercase tracking-wider">
            {isVideo ? <Film className="w-3 h-3" /> : <Tv className="w-3 h-3" />}
            {isPinned ? 'Featured' : isVideo ? 'Movie' : 'TV Series'}
          </span>
          {releaseYear && <span className="text-gray-200 font-mono-time">{releaseYear}</span>}
          {!isVideo && (
            <span className="text-gray-300">
              {seasonCount} Season{seasonCount === 1 ? '' : 's'} • {active.episodes.length} Ep
            </span>
          )}
          {isVideo && duration > 0 && (
            <span className="text-gray-200 font-mono-time">
              {formatTime(duration, duration >= 3600)}
            </span>
          )}
          {resolution && (
            <span className="px-1.5 py-0.5 rounded bg-white/10 border border-white/15 text-gray-100 font-mono-time text-[10px]">
              {resolution}
            </span>
          )}
          {fileExtension && (
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 font-mono-time text-[10px] uppercase">
              {fileExtension}
            </span>
          )}
          {typeof rating === 'number' && rating > 0 && (
            <span className="inline-flex items-center gap-1 text-amber-300 font-mono-time">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {rating.toFixed(1)}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight line-clamp-2 drop-shadow-lg">
          {title}
        </h1>

        {genres && genres.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-300">
            {genres.slice(0, 4).map((g) => (
              <span key={g} className="px-2 py-0.5 rounded-full bg-white/10 backdrop-blur-sm">
                {g}
              </span>
            ))}
          </div>
        )}

        {description ? (
          <p className="text-xs sm:text-sm text-gray-200/90 leading-relaxed line-clamp-2 sm:line-clamp-3">
            {description}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          {isVideo ? (
            <button
              type="button"
              onClick={() => onPlayVideo(active.video, canResume)}
              className="px-5 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-500/30"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{canResume ? `Resume ${formatTime(resumePos)}` : 'Play'}</span>
            </button>
          ) : nextEpisode ? (
            <button
              type="button"
              onClick={() => onPlayVideo(nextEpisode!, canResume)}
              className="px-5 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-lg shadow-blue-500/30"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {canResume ? 'Resume' : 'Play'} S{String(nextEpisode.seasonNumber || 1).padStart(2, '0')}E
                {String(nextEpisode.episodeNumber || 1).padStart(2, '0')}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() =>
              isVideo ? onOpenVideoDetails(active.video) : onOpenShow(active.show.id)
            }
            className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 transition-colors"
          >
            <Info className="w-4 h-4" />
            <span>View Details</span>
          </button>

          <button
            type="button"
            onClick={() =>
              isVideo ? onToggleFavoriteVideo(active.video.id) : onToggleFavoriteShow(active.show)
            }
            className={`p-2.5 rounded-xl border backdrop-blur-md transition-colors ${
              isFavorite
                ? 'bg-emerald-500/30 border-emerald-400/50 text-emerald-200'
                : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
            }`}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-emerald-300 text-emerald-300' : ''}`} />
          </button>
        </div>
      </div>

      {/* Rotation Controls */}
      {items.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev - 1 + items.length) % items.length)}
            className="absolute right-14 bottom-6 z-20 p-2 rounded-full bg-black/50 hover:bg-black/80 border border-white/15 text-white transition-colors"
            aria-label="Previous featured item"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveIndex((prev) => (prev + 1) % items.length)}
            className="absolute right-5 bottom-6 z-20 p-2 rounded-full bg-black/50 hover:bg-black/80 border border-white/15 text-white transition-colors"
            aria-label="Next featured item"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <div className="absolute right-5 top-5 z-20 flex items-center gap-1.5">
            {items.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === safeIndex ? 'w-6 bg-blue-400' : 'w-1.5 bg-white/35 hover:bg-white/60'
                }`}
                aria-label={`Show featured item ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};
