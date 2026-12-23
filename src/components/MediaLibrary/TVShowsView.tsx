import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Tv,
  Play,
  ArrowLeft,
  Star,
  Heart,
  CheckCircle2,
  Circle,
  ImagePlus,
  Edit3,
  Check,
  X,
  Pin,
  Search,
  ListPlus,
  Trash2,
  Info
} from 'lucide-react';
import {
  LibraryVideoRecord,
  TVShowRecord,
  CustomPlaylist,
  LibraryTheme,
  MetadataProvider,
  OnlineMetadataCandidate
} from '../../types/library';
import { formatTime } from '../../utils/formatTime';
import { lookupOnlineMetadata, fetchImageAsDataUrl } from '../../utils/mediaParser';
import { MediaPosterImage } from './MediaPosterImage';

interface TVShowsViewProps {
  shows: TVShowRecord[];
  videos: LibraryVideoRecord[];
  playlists: CustomPlaylist[];
  theme: LibraryTheme;
  selectedShowId: string | null;
  onSelectShow: (showId: string | null) => void;
  onlineMetadataEnabled: boolean;
  metadataProvider: MetadataProvider;
  loadThumbnail: (id: string) => Promise<string | null>;
  subscribeThumbnail: (id: string, cb: (url: string | null) => void) => () => void;
  onPlayEpisode: (episode: LibraryVideoRecord, resume?: boolean, queueIds?: string[]) => void;
  onOpenEpisodeDetails: (episode: LibraryVideoRecord) => void;
  onUpdateVideo: (id: string, patch: Partial<LibraryVideoRecord>) => void;
  onUpdateShow: (showId: string, patch: Partial<TVShowRecord>) => void;
  onDeleteShow: (showId: string) => void;
  onUploadArtwork: (key: string, file: File, kind: 'poster' | 'backdrop') => Promise<boolean>;
  onSaveArtwork: (key: string, dataUrl: string) => Promise<boolean>;
  onToggleFeaturedShow: (showId: string) => void;
  onAddEpisodeToPlaylist: (playlistId: string, videoId: string) => void;
  onShowToast?: (msg: string) => void;
}

const LazyArtworkImg: React.FC<{
  keys: string[];
  alt: string;
  loadThumbnail: (id: string) => Promise<string | null>;
  subscribeThumbnail: (id: string, cb: (url: string | null) => void) => () => void;
  className?: string;
  fallback?: React.ReactNode;
}> = ({ keys, alt, loadThumbnail, subscribeThumbnail, className = '', fallback }) => {
  const [src, setSrc] = useState<string | null>(null);
  const keySig = keys.join('|');

  useEffect(() => {
    let active = true;
    const resolve = async () => {
      for (const k of keys) {
        const url = await loadThumbnail(k);
        if (url && active) {
          setSrc(url);
          return;
        }
      }
      if (active) setSrc(null);
    };
    resolve();
    const unsubs = keys.map((k) =>
      subscribeThumbnail(k, () => {
        resolve();
      })
    );
    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [keySig, loadThumbnail, subscribeThumbnail]);

  if (!src) return <>{fallback || null}</>;
  return <img src={src} alt={alt} className={className} loading="lazy" draggable={false} />;
};

export const TVShowsView: React.FC<TVShowsViewProps> = ({
  shows,
  videos,
  playlists,
  theme,
  selectedShowId,
  onSelectShow,
  onlineMetadataEnabled,
  metadataProvider,
  loadThumbnail,
  subscribeThumbnail,
  onPlayEpisode,
  onOpenEpisodeDetails,
  onUpdateVideo,
  onUpdateShow,
  onDeleteShow,
  onUploadArtwork,
  onSaveArtwork,
  onToggleFeaturedShow,
  onAddEpisodeToPlaylist,
  onShowToast
}) => {
  const isLight = theme === 'light';
  const [activeSeason, setActiveSeason] = useState<number>(1);
  const [editingShow, setEditingShow] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editYear, setEditYear] = useState('');
  const [editGenres, setEditGenres] = useState('');
  const [editRating, setEditRating] = useState('');
  const [editCast, setEditCast] = useState('');

  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState<OnlineMetadataCandidate[] | null>(null);
  const [playlistMenuEpId, setPlaylistMenuEpId] = useState<string | null>(null);

  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const backdropInputRef = useRef<HTMLInputElement | null>(null);

  const episodesByShow = useMemo(() => {
    const map = new Map<string, LibraryVideoRecord[]>();
    for (const v of videos) {
      if (v.mediaType === 'episode' && v.showId) {
        const list = map.get(v.showId) || [];
        list.push(v);
        map.set(v.showId, list);
      }
    }
    map.forEach((list) => {
      list.sort((a, b) => {
        const sDiff = (a.seasonNumber || 1) - (b.seasonNumber || 1);
        if (sDiff !== 0) return sDiff;
        return (a.episodeNumber || 0) - (b.episodeNumber || 0);
      });
    });
    return map;
  }, [videos]);

  const selectedShow = selectedShowId ? shows.find((s) => s.id === selectedShowId) || null : null;
  const selectedEpisodes = selectedShow ? episodesByShow.get(selectedShow.id) || [] : [];

  const seasons = useMemo(() => {
    const set = new Set<number>();
    selectedEpisodes.forEach((ep) => set.add(ep.seasonNumber || 1));
    return Array.from(set).sort((a, b) => a - b);
  }, [selectedEpisodes]);

  useEffect(() => {
    if (seasons.length > 0 && !seasons.includes(activeSeason)) {
      setActiveSeason(seasons[0]);
    }
  }, [seasons, activeSeason]);

  useEffect(() => {
    if (selectedShow) {
      setEditTitle(selectedShow.title);
      setEditDesc(selectedShow.description || '');
      setEditYear(selectedShow.releaseYear ? String(selectedShow.releaseYear) : '');
      setEditGenres((selectedShow.genres || []).join(', '));
      setEditRating(typeof selectedShow.rating === 'number' ? String(selectedShow.rating) : '');
      setEditCast((selectedShow.cast || []).join(', '));
      setEditingShow(false);
      setLookupResults(null);
    }
  }, [selectedShow?.id]);

  const subtleText = isLight ? 'text-slate-500' : 'text-gray-400';
  const cardBg = isLight
    ? 'bg-white border-slate-200 hover:border-blue-400'
    : 'bg-[#0d1119]/90 border-white/10 hover:border-blue-500/50';

  // ---- SHOW DETAIL VIEW ----
  if (selectedShow) {
    const seasonEpisodes = selectedEpisodes.filter((e) => (e.seasonNumber || 1) === activeSeason);
    const totalCount = selectedEpisodes.length;
    const watchedCount = selectedEpisodes.filter((e) => e.completed).length;
    const pct = totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0;
    const nextToPlay =
      selectedEpisodes.find((e) => !e.completed && (e.playbackPosition || 0) > 5) ||
      selectedEpisodes.find((e) => !e.completed) ||
      selectedEpisodes[0];
    const allShowQueueIds = selectedEpisodes.map((e) => e.id);
    const firstEp = selectedEpisodes[0];

    const handleSaveShow = async () => {
      if (!editTitle.trim()) return;
      const yearNum = Number(editYear);
      const ratingNum = Number(editRating);
      await onUpdateShow(selectedShow.id, {
        title: editTitle.trim(),
        description: editDesc.trim() || undefined,
        releaseYear: editYear && isFinite(yearNum) && yearNum > 1800 ? yearNum : undefined,
        genres: editGenres
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean),
        rating: editRating && isFinite(ratingNum) ? Math.min(10, Math.max(0, ratingNum)) : undefined,
        cast: editCast
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean)
      });
      setEditingShow(false);
      onShowToast?.('Show details updated');
    };

    const handleLookup = async () => {
      if (!onlineMetadataEnabled || metadataProvider === 'none') {
        onShowToast?.('Enable Online Metadata Lookup in Library Settings first');
        return;
      }
      setLookupLoading(true);
      const results = await lookupOnlineMetadata(selectedShow.title, 'episode', metadataProvider);
      setLookupResults(results);
      setLookupLoading(false);
      if (results.length === 0) {
        onShowToast?.('No online matches found (offline or unavailable)');
      }
    };

    const applyCandidate = async (candidate: OnlineMetadataCandidate) => {
      await onUpdateShow(selectedShow.id, {
        title: candidate.title,
        originalTitle: candidate.originalTitle,
        description: candidate.description || selectedShow.description,
        releaseDate: candidate.releaseDate || selectedShow.releaseDate,
        releaseYear: candidate.releaseYear || selectedShow.releaseYear,
        genres: candidate.genres || selectedShow.genres,
        rating: candidate.rating ?? selectedShow.rating,
        externalId: candidate.externalId,
        metadataProvider: candidate.provider
      });
      if (candidate.posterUrl) {
        const dataUrl = await fetchImageAsDataUrl(candidate.posterUrl, 600, 900);
        if (dataUrl) {
          await onSaveArtwork(`show:${selectedShow.id}`, dataUrl);
          await onUpdateShow(selectedShow.id, { hasPoster: true, posterUpdatedAt: Date.now() });
        }
      }
      setLookupResults(null);
      onShowToast?.(`Matched with "${candidate.title}"`);
    };

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => onSelectShow(null)}
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl border transition-colors ${
            isLight
              ? 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
              : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-200'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All TV Shows</span>
        </button>

        {/* Backdrop Header */}
        <div className="relative rounded-3xl overflow-hidden border border-white/10 bg-[#070a10] min-h-[260px]">
          <LazyArtworkImg
            keys={[
              `backdrop:show:${selectedShow.id}`,
              `show:${selectedShow.id}`,
              ...(firstEp ? [`backdrop:${firstEp.id}`, firstEp.id] : [])
            ]}
            alt={selectedShow.title}
            loadThumbnail={loadThumbnail}
            subscribeThumbnail={subscribeThumbnail}
            className="absolute inset-0 w-full h-full object-cover opacity-50"
            fallback={
              <div className="absolute inset-0 bg-gradient-to-br from-[#0b1630] via-[#070a12] to-[#06201a]" />
            }
          />
          <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/75 to-black/40" />

          <div className="relative z-10 p-6 flex flex-col md:flex-row gap-6">
            {/* Show Poster */}
            <div className="w-32 sm:w-40 aspect-[2/3] rounded-2xl overflow-hidden border border-white/15 bg-black/50 shrink-0 shadow-2xl">
              <LazyArtworkImg
                keys={[`show:${selectedShow.id}`, ...(firstEp ? [firstEp.id] : [])]}
                alt={selectedShow.title}
                loadThumbnail={loadThumbnail}
                subscribeThumbnail={subscribeThumbnail}
                className="w-full h-full object-cover"
                fallback={
                  <div className="w-full h-full flex items-center justify-center">
                    <Tv className="w-10 h-10 text-blue-400/60" />
                  </div>
                }
              />
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0 space-y-3 text-white">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                <span className="px-2 py-0.5 rounded bg-blue-500/25 border border-blue-400/35 text-blue-200 uppercase">
                  TV Series
                </span>
                {selectedShow.releaseYear && (
                  <span className="font-mono-time text-gray-200">{selectedShow.releaseYear}</span>
                )}
                <span className="text-gray-300">
                  {seasons.length} Season{seasons.length === 1 ? '' : 's'} • {totalCount} Episodes
                </span>
                {typeof selectedShow.rating === 'number' && selectedShow.rating > 0 && (
                  <span className="inline-flex items-center gap-1 text-amber-300 font-mono-time">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    {selectedShow.rating.toFixed(1)}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold">{selectedShow.title}</h1>

              {selectedShow.genres && selectedShow.genres.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedShow.genres.map((g) => (
                    <span
                      key={g}
                      className="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-gray-200"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              {selectedShow.description && (
                <p className="text-xs sm:text-sm text-gray-200/90 leading-relaxed max-w-3xl">
                  {selectedShow.description}
                </p>
              )}

              {selectedShow.cast && selectedShow.cast.length > 0 && (
                <p className="text-[11px] text-gray-300">
                  <span className="text-gray-400 font-semibold">Cast:</span>{' '}
                  {selectedShow.cast.join(', ')}
                </p>
              )}

              {/* Progress Bar */}
              <div className="max-w-sm space-y-1">
                <div className="flex items-center justify-between text-[11px] text-gray-300">
                  <span>
                    {watchedCount} / {totalCount} Watched
                  </span>
                  <span className="font-mono-time font-bold text-emerald-300">{pct}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${pct}%` }} />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {nextToPlay && (
                  <button
                    type="button"
                    onClick={() =>
                      onPlayEpisode(
                        nextToPlay,
                        !nextToPlay.completed && (nextToPlay.playbackPosition || 0) > 5,
                        allShowQueueIds
                      )
                    }
                    className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-blue-500/25"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {!nextToPlay.completed && (nextToPlay.playbackPosition || 0) > 5
                        ? 'Resume'
                        : 'Play'}{' '}
                      S{String(nextToPlay.seasonNumber || 1).padStart(2, '0')}E
                      {String(nextToPlay.episodeNumber || 1).padStart(2, '0')}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onUpdateShow(selectedShow.id, { isFavorite: !selectedShow.isFavorite })}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    selectedShow.isFavorite
                      ? 'bg-emerald-500/25 border-emerald-400/40 text-emerald-200'
                      : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${selectedShow.isFavorite ? 'fill-emerald-300' : ''}`} />
                  <span>{selectedShow.isFavorite ? 'Favorited' : 'Favorite'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleFeaturedShow(selectedShow.id)}
                  className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    selectedShow.isFeatured
                      ? 'bg-amber-500/25 border-amber-400/40 text-amber-200'
                      : 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                  <span>{selectedShow.isFeatured ? 'Featured' : 'Feature'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEditingShow((v) => !v)}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Show</span>
                </button>

                <input
                  ref={posterInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f && (await onUploadArtwork(`show:${selectedShow.id}`, f, 'poster'))) {
                      await onUpdateShow(selectedShow.id, { hasPoster: true, posterUpdatedAt: Date.now() });
                      onShowToast?.('Show poster updated');
                    }
                    if (posterInputRef.current) posterInputRef.current.value = '';
                  }}
                />
                <input
                  ref={backdropInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f && (await onUploadArtwork(`backdrop:show:${selectedShow.id}`, f, 'backdrop'))) {
                      await onUpdateShow(selectedShow.id, {
                        hasBackdrop: true,
                        backdropUpdatedAt: Date.now()
                      });
                      onShowToast?.('Show backdrop updated');
                    }
                    if (backdropInputRef.current) backdropInputRef.current.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => posterInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium flex items-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-blue-300" />
                  <span>Poster</span>
                </button>
                <button
                  type="button"
                  onClick={() => backdropInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium flex items-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Backdrop</span>
                </button>

                {onlineMetadataEnabled && metadataProvider !== 'none' && (
                  <button
                    type="button"
                    onClick={handleLookup}
                    disabled={lookupLoading}
                    className="px-3 py-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/30 text-blue-200 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{lookupLoading ? 'Searching...' : 'Match Online'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onDeleteShow(selectedShow.id);
                    onSelectShow(null);
                  }}
                  className="px-3 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-200 text-xs font-semibold flex items-center gap-1.5"
                  title="Remove show entry (videos stay in library)"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Inline Edit Show Form */}
        {editingShow && (
          <div
            className={`p-4 rounded-2xl border space-y-3 text-xs ${
              isLight ? 'bg-white border-slate-200' : 'bg-white/5 border-white/10'
            }`}
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className={`block font-semibold mb-1 ${subtleText}`}>Show Title</label>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className={`block font-semibold mb-1 ${subtleText}`}>Release Year</label>
                <input
                  type="number"
                  value={editYear}
                  onChange={(e) => setEditYear(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div>
              <label className={`block font-semibold mb-1 ${subtleText}`}>Description</label>
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-blue-500 resize-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={`block font-semibold mb-1 ${subtleText}`}>Genres (comma-separated)</label>
                <input
                  value={editGenres}
                  onChange={(e) => setEditGenres(e.target.value)}
                  placeholder="Sci-Fi, Drama"
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className={`block font-semibold mb-1 ${subtleText}`}>Rating (0–10)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="10"
                  value={editRating}
                  onChange={(e) => setEditRating(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className={`block font-semibold mb-1 ${subtleText}`}>Cast (comma-separated)</label>
                <input
                  value={editCast}
                  onChange={(e) => setEditCast(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-white outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingShow(false)}
                className="px-3 py-1.5 rounded-lg bg-white/10 text-gray-300 flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveShow}
                className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                Save Show
              </button>
            </div>
          </div>
        )}

        {/* Online Lookup Candidates */}
        {lookupResults && lookupResults.length > 0 && (
          <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-blue-200">Select an Online Metadata Match</span>
              <button
                type="button"
                onClick={() => setLookupResults(null)}
                className="p-1 hover:bg-white/10 rounded"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {lookupResults.map((cand) => (
                <button
                  key={cand.externalId}
                  type="button"
                  onClick={() => applyCandidate(cand)}
                  className="p-2.5 rounded-xl bg-black/40 hover:bg-black/60 border border-white/10 hover:border-blue-400 text-left flex items-start gap-3 transition-colors"
                >
                  {cand.posterUrl ? (
                    <img
                      src={cand.posterUrl}
                      alt={cand.title}
                      className="w-10 h-14 object-cover rounded shrink-0"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <div className="font-bold text-white truncate">
                      {cand.title} {cand.releaseYear ? `(${cand.releaseYear})` : ''}
                    </div>
                    {cand.genres && (
                      <div className="text-[10px] text-blue-300 truncate">{cand.genres.join(' · ')}</div>
                    )}
                    {cand.description && (
                      <p className="text-[10px] text-gray-400 line-clamp-2 mt-0.5">{cand.description}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Season Selector Tabs */}
        {seasons.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {seasons.map((sn) => {
              const eps = selectedEpisodes.filter((e) => (e.seasonNumber || 1) === sn);
              const done = eps.filter((e) => e.completed).length;
              const active = sn === activeSeason;
              return (
                <button
                  key={sn}
                  type="button"
                  onClick={() => setActiveSeason(sn)}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold shrink-0 border transition-colors ${
                    active
                      ? 'bg-blue-500 border-blue-400 text-white shadow'
                      : isLight
                        ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                  }`}
                >
                  Season {sn} <span className="opacity-70 font-mono-time ml-1">{done}/{eps.length}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Episode List */}
        <div className="space-y-2.5">
          {seasonEpisodes.map((ep) => {
            const epProgress =
              ep.duration && ep.duration > 0
                ? Math.min(100, Math.round(((ep.playbackPosition || 0) / ep.duration) * 100))
                : 0;
            const epCode = `S${String(ep.seasonNumber || 1).padStart(2, '0')}E${String(
              ep.episodeNumber || 1
            ).padStart(2, '0')}`;

            return (
              <div
                key={ep.id}
                className={`group relative flex flex-col sm:flex-row gap-3 p-3 rounded-2xl border transition-all ${cardBg}`}
              >
                <div
                  onClick={() => onPlayEpisode(ep, epProgress > 2 && !ep.completed, allShowQueueIds)}
                  className="relative w-full sm:w-44 aspect-video rounded-xl overflow-hidden shrink-0 cursor-pointer"
                >
                  <MediaPosterImage
                    video={ep}
                    loadThumbnail={loadThumbnail}
                    subscribeThumbnail={subscribeThumbnail}
                    theme={theme}
                    compact
                    className="w-full h-full"
                  />
                  <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                    <div className="w-9 h-9 rounded-full bg-blue-500/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                  {ep.duration ? (
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-mono-time">
                      {formatTime(ep.duration, ep.duration >= 3600)}
                    </span>
                  ) : null}
                  {epProgress > 0 && (
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                      <div
                        className={`h-full ${ep.completed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                        style={{ width: `${epProgress}%` }}
                      />
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-mono-time text-[10px] font-bold">
                            {epCode}
                          </span>
                          <h4
                            onClick={() => onOpenEpisodeDetails(ep)}
                            className={`text-sm font-bold truncate cursor-pointer hover:text-blue-400 ${
                              isLight ? 'text-slate-900' : 'text-white'
                            }`}
                          >
                            {ep.episodeTitle || ep.title}
                          </h4>
                        </div>
                        {ep.description && (
                          <p className={`text-xs mt-1 line-clamp-2 ${subtleText}`}>{ep.description}</p>
                        )}
                      </div>
                    </div>
                    <div className={`flex flex-wrap items-center gap-2 text-[10px] font-mono-time mt-1.5 ${subtleText}`}>
                      <span className="uppercase text-emerald-400 font-bold">{ep.fileExtension}</span>
                      {ep.resolution && <span>{ep.resolution}</span>}
                      {ep.completed && <span className="text-emerald-400 font-sans font-semibold">Watched</span>}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onPlayEpisode(ep, epProgress > 2 && !ep.completed, allShowQueueIds)}
                      className="px-3 py-1 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-[11px] font-bold flex items-center gap-1"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>{epProgress > 2 && !ep.completed ? 'Resume' : 'Play'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onUpdateVideo(ep.id, { completed: !ep.completed, hiddenFromContinue: !ep.completed })}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1 ${
                        ep.completed
                          ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-300'
                          : isLight
                            ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                            : 'border-white/10 text-gray-300 hover:bg-white/10'
                      }`}
                    >
                      {ep.completed ? <CheckCircle2 className="w-3 h-3" /> : <Circle className="w-3 h-3" />}
                      <span>{ep.completed ? 'Watched' : 'Mark Watched'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenEpisodeDetails(ep)}
                      className={`px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1 ${
                        isLight
                          ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                          : 'border-white/10 text-gray-300 hover:bg-white/10'
                      }`}
                    >
                      <Info className="w-3 h-3" />
                      <span>Details</span>
                    </button>

                    {playlists.length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setPlaylistMenuEpId((prev) => (prev === ep.id ? null : ep.id))
                          }
                          className={`px-2.5 py-1 rounded-lg border text-[11px] flex items-center gap-1 ${
                            isLight
                              ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                              : 'border-white/10 text-gray-300 hover:bg-white/10'
                          }`}
                        >
                          <ListPlus className="w-3 h-3" />
                          <span>Playlist</span>
                        </button>
                        {playlistMenuEpId === ep.id && (
                          <div className="absolute left-0 top-full mt-1 z-30 w-44 rounded-xl bg-[#0d1119] border border-white/15 shadow-2xl p-1">
                            {playlists.map((pl) => (
                              <button
                                key={pl.id}
                                type="button"
                                onClick={() => {
                                  onAddEpisodeToPlaylist(pl.id, ep.id);
                                  setPlaylistMenuEpId(null);
                                }}
                                className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] text-gray-200 hover:bg-blue-500/20 truncate"
                              >
                                {pl.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ---- SHOWS GRID VIEW ----
  if (shows.length === 0) {
    return (
      <div className={`py-20 text-center space-y-3 rounded-3xl border border-dashed ${isLight ? 'border-slate-300' : 'border-white/10'}`}>
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center">
          <Tv className="w-7 h-7 text-blue-400" />
        </div>
        <h3 className="text-base font-bold">No TV Shows Detected Yet</h3>
        <p className={`text-xs max-w-md mx-auto ${subtleText}`}>
          Add episodes named like <span className="font-mono-time">Show.Name.S01E02.mkv</span>,{' '}
          <span className="font-mono-time">1x02</span>, or organized inside{' '}
          <span className="font-mono-time">Show / Season 01</span> folders. You can also convert any movie to a TV episode from its details page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">TV Shows</h2>
          <p className={`text-xs ${subtleText}`}>
            {shows.length} series organized into seasons &amp; episodes
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
        {shows.map((show) => {
          const eps = episodesByShow.get(show.id) || [];
          const seasonCount = new Set(eps.map((e) => e.seasonNumber || 1)).size;
          const watched = eps.filter((e) => e.completed).length;
          const unwatched = eps.length - watched;
          const pct = eps.length > 0 ? Math.round((watched / eps.length) * 100) : 0;
          const firstEp = eps[0];

          return (
            <div
              key={show.id}
              onClick={() => onSelectShow(show.id)}
              className={`group rounded-2xl border overflow-hidden cursor-pointer transition-all hover:shadow-xl ${cardBg}`}
            >
              <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#0a0f18]">
                <LazyArtworkImg
                  keys={[`show:${show.id}`, ...(firstEp ? [firstEp.id] : [])]}
                  alt={show.title}
                  loadThumbnail={loadThumbnail}
                  subscribeThumbnail={subscribeThumbnail}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  fallback={
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0e172a] to-[#061816]">
                      <Tv className="w-10 h-10 text-blue-400/60" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                        TV Series
                      </span>
                    </div>
                  }
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/20" />
                {unwatched > 0 && (
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-blue-500 text-white text-[10px] font-bold shadow">
                    {unwatched} new
                  </span>
                )}
                {show.isFavorite && (
                  <Heart className="absolute top-2 left-2 w-4 h-4 fill-emerald-400 text-emerald-400 drop-shadow" />
                )}
                <div className="absolute bottom-0 left-0 right-0 p-3 space-y-1">
                  <h3 className="text-xs font-bold text-white truncate">{show.title}</h3>
                  <div className="flex items-center gap-2 text-[10px] text-gray-300 font-mono-time">
                    {show.releaseYear && <span>{show.releaseYear}</span>}
                    <span>{seasonCount}S • {eps.length}E</span>
                    {typeof show.rating === 'number' && show.rating > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-amber-300">
                        <Star className="w-2.5 h-2.5 fill-amber-400" />
                        {show.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {eps.length > 0 && (
                    <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden mt-1">
                      <div className="h-full bg-emerald-400" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
