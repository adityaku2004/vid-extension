import React, { useState, useRef, useEffect } from 'react';
import {
  Play,
  RotateCcw,
  Heart,
  FolderOpen,
  ImagePlus,
  RefreshCw,
  Trash2,
  Edit3,
  Check,
  X,
  Info,
  AlertTriangle,
  Globe,
  HardDrive,
  Pin,
  Star,
  ListPlus,
  Search,
  Tv,
  Film,
  CheckCircle2
} from 'lucide-react';
import { Modal } from '../Common/Modal';
import { MediaPosterImage } from './MediaPosterImage';
import {
  LibraryVideoRecord,
  LibraryCollection,
  CustomPlaylist,
  LibraryTheme,
  MediaType,
  MetadataProvider,
  OnlineMetadataCandidate,
  TVShowRecord
} from '../../types/library';
import { formatTime } from '../../utils/formatTime';
import { formatFileSize } from '../../utils/fileHelpers';
import { formatBitrate } from '../../utils/libraryMetadata';
import { lookupOnlineMetadata, fetchImageAsDataUrl } from '../../utils/mediaParser';

interface VideoDetailsModalProps {
  video: LibraryVideoRecord | null;
  collections: LibraryCollection[];
  playlists?: CustomPlaylist[];
  theme: LibraryTheme;
  onlineMetadataEnabled?: boolean;
  metadataProvider?: MetadataProvider;
  loadThumbnail: (id: string) => Promise<string | null>;
  subscribeThumbnail: (id: string, cb: (url: string | null) => void) => () => void;
  onClose: () => void;
  onPlay: (video: LibraryVideoRecord, resume?: boolean) => void;
  onToggleFavorite: (id: string) => void;
  onResetProgress: (id: string) => void;
  onUpdate: (id: string, patch: Partial<LibraryVideoRecord>) => void;
  onEnsureShow?: (showTitle: string, releaseYear?: number) => Promise<TVShowRecord>;
  onUploadPoster: (id: string, file: File) => void;
  onUploadBackdrop?: (id: string, file: File) => void;
  onSaveArtwork?: (key: string, dataUrl: string) => Promise<boolean>;
  onRegenerateThumbnail: (id: string) => void;
  onRelinkFile: (id: string) => void;
  onToggleFeatured?: (id: string) => void;
  onAddToPlaylist?: (playlistId: string, videoId: string) => void;
  onRequestRemove: (video: LibraryVideoRecord) => void;
  onShowToast?: (msg: string) => void;
}

export const VideoDetailsModal: React.FC<VideoDetailsModalProps> = ({
  video,
  collections,
  playlists = [],
  theme,
  onlineMetadataEnabled = false,
  metadataProvider: rawMetadataProvider,
  loadThumbnail,
  subscribeThumbnail,
  onClose,
  onPlay,
  onToggleFavorite,
  onResetProgress,
  onUpdate,
  onEnsureShow,
  onUploadPoster,
  onUploadBackdrop,
  onSaveArtwork,
  onRegenerateThumbnail,
  onRelinkFile,
  onToggleFeatured,
  onAddToPlaylist,
  onRequestRemove,
  onShowToast
}) => {
  const metadataProvider: MetadataProvider = rawMetadataProvider || 'none';
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editOriginalTitle, setEditOriginalTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editReleaseYear, setEditReleaseYear] = useState('');
  const [editGenres, setEditGenres] = useState('');
  const [editRating, setEditRating] = useState('');
  const [editCast, setEditCast] = useState('');
  const [editDirector, setEditDirector] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editVirtualFolder, setEditVirtualFolder] = useState('');
  const [editMediaType, setEditMediaType] = useState<MediaType>('movie');
  const [editShowTitle, setEditShowTitle] = useState('');
  const [editSeasonNumber, setEditSeasonNumber] = useState('1');
  const [editEpisodeNumber, setEditEpisodeNumber] = useState('1');
  const [editEpisodeTitle, setEditEpisodeTitle] = useState('');

  const [backdropSrc, setBackdropSrc] = useState<string | null>(null);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResults, setLookupResults] = useState<OnlineMetadataCandidate[] | null>(null);

  const posterInputRef = useRef<HTMLInputElement | null>(null);
  const backdropInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (video) {
      setEditTitle(video.title);
      setEditOriginalTitle(video.originalTitle || '');
      setEditDescription(video.description || '');
      setEditReleaseYear(video.releaseYear ? String(video.releaseYear) : '');
      setEditGenres((video.genres || []).join(', '));
      setEditRating(typeof video.rating === 'number' ? String(video.rating) : '');
      setEditCast((video.cast || []).join(', '));
      setEditDirector(video.director || '');
      setEditCategory(video.category || '');
      setEditVirtualFolder(video.virtualFolder || '');
      setEditMediaType(video.mediaType || 'movie');
      setEditShowTitle(video.showTitle || '');
      setEditSeasonNumber(video.seasonNumber ? String(video.seasonNumber) : '1');
      setEditEpisodeNumber(video.episodeNumber ? String(video.episodeNumber) : '1');
      setEditEpisodeTitle(video.episodeTitle || '');
      setIsEditing(false);
      setLookupResults(null);
    }
  }, [video?.id]);

  useEffect(() => {
    if (!video) {
      setBackdropSrc(null);
      return;
    }
    let active = true;
    const key = `backdrop:${video.id}`;
    loadThumbnail(key).then((url) => {
      if (active) setBackdropSrc(url);
    });
    const unsub = subscribeThumbnail(key, (url) => {
      if (active) setBackdropSrc(url);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [video?.id, video?.backdropUpdatedAt, loadThumbnail, subscribeThumbnail]);

  if (!video) return null;

  const progress =
    video.duration && video.duration > 0
      ? Math.min(100, Math.round(((video.playbackPosition || 0) / video.duration) * 100))
      : 0;
  const canResume = !video.completed && (video.playbackPosition || 0) > 5 && progress < 95;

  const handleSaveEdit = async () => {
    if (!editTitle.trim()) return;
    const yearNum = Number(editReleaseYear);
    const ratingNum = Number(editRating);
    const cleanYear = editReleaseYear && isFinite(yearNum) && yearNum > 1800 ? yearNum : undefined;

    let showId: string | undefined = video.showId;
    if (editMediaType === 'episode' && editShowTitle.trim() && onEnsureShow) {
      const show = await onEnsureShow(editShowTitle.trim(), cleanYear);
      showId = show.id;
    } else if (editMediaType === 'movie') {
      showId = undefined;
    }

    onUpdate(video.id, {
      title: editTitle.trim(),
      originalTitle: editOriginalTitle.trim() || undefined,
      description: editDescription.trim() || undefined,
      releaseYear: cleanYear,
      genres: editGenres
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean),
      rating: editRating && isFinite(ratingNum) ? Math.min(10, Math.max(0, ratingNum)) : undefined,
      cast: editCast
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      director: editDirector.trim() || undefined,
      category: editCategory.trim() || undefined,
      virtualFolder: editVirtualFolder.trim() || undefined,
      mediaType: editMediaType,
      showId,
      showTitle: editMediaType === 'episode' ? editShowTitle.trim() || undefined : undefined,
      seasonNumber:
        editMediaType === 'episode' ? Math.max(1, Number(editSeasonNumber) || 1) : undefined,
      episodeNumber:
        editMediaType === 'episode' ? Math.max(1, Number(editEpisodeNumber) || 1) : undefined,
      episodeTitle: editMediaType === 'episode' ? editEpisodeTitle.trim() || undefined : undefined
    });
    setIsEditing(false);
    onShowToast?.('Metadata saved');
  };

  const handleOnlineLookup = async () => {
    if (!onlineMetadataEnabled || metadataProvider === 'none') {
      onShowToast?.('Enable Online Metadata Lookup in Library Settings first');
      return;
    }
    setLookupLoading(true);
    const query = video.mediaType === 'episode' && video.showTitle ? video.showTitle : video.title;
    const results = await lookupOnlineMetadata(query, video.mediaType || 'movie', metadataProvider);
    setLookupResults(results);
    setLookupLoading(false);
    if (results.length === 0) {
      onShowToast?.('No online matches found (offline or unavailable)');
    }
  };

  const applyOnlineMatch = async (cand: OnlineMetadataCandidate) => {
    onUpdate(video.id, {
      originalTitle: cand.originalTitle || video.originalTitle,
      description: cand.description || video.description,
      releaseDate: cand.releaseDate || video.releaseDate,
      releaseYear: cand.releaseYear || video.releaseYear,
      genres: cand.genres || video.genres,
      rating: cand.rating ?? video.rating
    });
    if (cand.posterUrl && onSaveArtwork) {
      const dataUrl = await fetchImageAsDataUrl(cand.posterUrl, 600, 900);
      if (dataUrl) {
        await onSaveArtwork(video.id, dataUrl);
        onUpdate(video.id, { hasThumbnail: true, customPoster: true, thumbnailUpdatedAt: Date.now() });
      }
    }
    setLookupResults(null);
    onShowToast?.(`Applied metadata from "${cand.title}"`);
  };

  const toggleCollection = (colId: string) => {
    const current = video.collectionIds || [];
    const next = current.includes(colId)
      ? current.filter((id) => id !== colId)
      : [...current, colId];
    onUpdate(video.id, { collectionIds: next });
  };

  const metaItems: Array<{ label: string; value: string }> = [
    { label: 'Format', value: (video.fileExtension || 'Unknown').toUpperCase() },
    { label: 'Duration', value: video.duration ? formatTime(video.duration, video.duration >= 3600) : 'Unknown' },
    { label: 'Resolution', value: video.resolution || 'Unknown' },
    {
      label: 'Dimensions',
      value: video.width && video.height ? `${video.width} × ${video.height}` : 'Unknown'
    },
    { label: 'File Size', value: video.fileSize ? formatFileSize(video.fileSize) : 'Unknown' },
    { label: 'Bitrate', value: formatBitrate(video.bitrate) },
    { label: 'Video Codec', value: video.videoCodec || 'Unknown' },
    { label: 'Audio Codec', value: video.audioCodec || 'Unknown' },
    { label: 'Play Count', value: `${video.playCount || 0}` },
    { label: 'Date Added', value: new Date(video.dateAdded).toLocaleDateString() },
    {
      label: 'Last Played',
      value: video.lastPlayed ? new Date(video.lastPlayed).toLocaleString() : 'Never'
    },
    {
      label: 'Type',
      value:
        video.mediaType === 'episode'
          ? `TV S${String(video.seasonNumber || 1).padStart(2, '0')}E${String(video.episodeNumber || 1).padStart(2, '0')}`
          : 'Movie'
    }
  ];

  return (
    <Modal
      isOpen={Boolean(video)}
      onClose={onClose}
      title={isEditing ? 'Edit Media Metadata' : video.title}
      subtitle={video.originalFilename}
      icon={<Info className="w-5 h-5 text-blue-400" />}
      maxWidth="max-w-4xl"
    >
      <div className="space-y-4 text-xs">
        {/* Optional Cinematic Backdrop Banner */}
        {backdropSrc && (
          <div className="relative w-full h-36 rounded-2xl overflow-hidden border border-white/10">
            <img src={backdropSrc} alt="" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b0e14] via-black/30 to-transparent" />
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
          {/* Left: Poster & Media Actions */}
          <div className="md:col-span-4 space-y-3">
            <div className="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
              <MediaPosterImage
                video={video}
                loadThumbnail={loadThumbnail}
                subscribeThumbnail={subscribeThumbnail}
                theme={theme}
                className="w-full aspect-video"
              />
              {progress > 0 && (
                <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-black/70">
                  <div
                    className={`h-full ${video.completed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2">
              {canResume ? (
                <button
                  type="button"
                  onClick={() => {
                    onPlay(video, true);
                    onClose();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-blue-500/20"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Resume at {formatTime(video.playbackPosition)}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onPlay(video, false);
                    onClose();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-bold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-blue-500/20"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Play Video</span>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                {canResume && (
                  <button
                    type="button"
                    onClick={() => {
                      onPlay(video, false);
                      onClose();
                    }}
                    className="py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-gray-200 font-medium flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Start Over</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleFavorite(video.id)}
                  className={`py-2 px-3 rounded-xl border font-medium flex items-center justify-center gap-1.5 transition-colors ${
                    video.isFavorite
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${video.isFavorite ? 'fill-emerald-400' : ''}`} />
                  <span>{video.isFavorite ? 'Favorited' : 'Favorite'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onUpdate(video.id, {
                      completed: !video.completed,
                      hiddenFromContinue: !video.completed
                    })
                  }
                  className={`py-2 px-3 rounded-xl border font-medium flex items-center justify-center gap-1.5 ${
                    video.completed
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{video.completed ? 'Watched' : 'Mark Watched'}</span>
                </button>

                {onToggleFeatured && (
                  <button
                    type="button"
                    onClick={() => onToggleFeatured(video.id)}
                    className={`py-2 px-3 rounded-xl border font-medium flex items-center justify-center gap-1.5 ${
                      video.isFeatured
                        ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                        : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>{video.isFeatured ? 'Featured' : 'Feature'}</span>
                  </button>
                )}

                {(progress > 0 || video.completed) && (
                  <button
                    type="button"
                    onClick={() => onResetProgress(video.id)}
                    className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 font-medium flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Artwork & File Controls */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
              <input
                ref={posterInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onUploadPoster(video.id, file);
                  if (posterInputRef.current) posterInputRef.current.value = '';
                }}
              />
              <input
                ref={backdropInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && onUploadBackdrop) onUploadBackdrop(video.id, file);
                  if (backdropInputRef.current) backdropInputRef.current.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => posterInputRef.current?.click()}
                className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 flex items-center justify-center gap-1.5"
              >
                <ImagePlus className="w-3.5 h-3.5 text-blue-400" />
                <span>Poster</span>
              </button>
              {onUploadBackdrop && (
                <button
                  type="button"
                  onClick={() => backdropInputRef.current?.click()}
                  className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 flex items-center justify-center gap-1.5"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Backdrop</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onRegenerateThumbnail(video.id)}
                className="col-span-2 py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                <span>Regenerate Thumbnail</span>
              </button>
              {onlineMetadataEnabled && metadataProvider !== 'none' && (
                <button
                  type="button"
                  onClick={handleOnlineLookup}
                  disabled={lookupLoading}
                  className="col-span-2 py-2 px-2.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-200 font-semibold flex items-center justify-center gap-1.5"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{lookupLoading ? 'Searching...' : 'Match Metadata Online'}</span>
                </button>
              )}
              {video.sourceType === 'local' && (
                <button
                  type="button"
                  onClick={() => onRelinkFile(video.id)}
                  className="col-span-2 py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 flex items-center justify-center gap-1.5"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>{video.isMissing ? 'Locate & Relink Missing File' : 'Locate / Relink File'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Right: Metadata, Description, Collections, Playlists & Edit Form */}
          <div className="md:col-span-8 space-y-4">
            {video.isMissing && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <div className="font-semibold">File Needs Relinking</div>
                  <p className="text-[11px] text-amber-200/80 mt-0.5">
                    Browser access expired after restart or the file was moved. Click &ldquo;Locate &amp; Relink&rdquo; to reconnect playback without losing progress or collections.
                  </p>
                </div>
              </div>
            )}

            {lookupResults && lookupResults.length > 0 && (
              <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/30 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-blue-200">Select Online Match</span>
                  <button type="button" onClick={() => setLookupResults(null)} className="p-1">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                  {lookupResults.map((cand) => (
                    <button
                      key={cand.externalId}
                      type="button"
                      onClick={() => applyOnlineMatch(cand)}
                      className="p-2 rounded-xl bg-black/40 hover:bg-black/60 border border-white/10 hover:border-blue-400 text-left flex items-start gap-2"
                    >
                      {cand.posterUrl && (
                        <img src={cand.posterUrl} alt="" className="w-8 h-12 rounded object-cover shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {cand.title} {cand.releaseYear ? `(${cand.releaseYear})` : ''}
                        </div>
                        {cand.genres && (
                          <div className="text-[10px] text-blue-300 truncate">{cand.genres.join(', ')}</div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isEditing ? (
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                {/* Media Type Switcher */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditMediaType('movie')}
                    className={`flex-1 py-1.5 rounded-lg border font-semibold flex items-center justify-center gap-1.5 ${
                      editMediaType === 'movie'
                        ? 'bg-blue-500 border-blue-400 text-white'
                        : 'bg-black/30 border-white/10 text-gray-400'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    Movie
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditMediaType('episode')}
                    className={`flex-1 py-1.5 rounded-lg border font-semibold flex items-center justify-center gap-1.5 ${
                      editMediaType === 'episode'
                        ? 'bg-blue-500 border-blue-400 text-white'
                        : 'bg-black/30 border-white/10 text-gray-400'
                    }`}
                  >
                    <Tv className="w-3.5 h-3.5" />
                    TV Episode
                  </button>
                </div>

                {editMediaType === 'episode' && (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20">
                    <div className="sm:col-span-2">
                      <label className="block text-blue-200 mb-1 font-semibold">Show Title</label>
                      <input
                        value={editShowTitle}
                        onChange={(e) => setEditShowTitle(e.target.value)}
                        placeholder="e.g. Planet Earth"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-blue-200 mb-1 font-semibold">Season</label>
                      <input
                        type="number"
                        min={1}
                        value={editSeasonNumber}
                        onChange={(e) => setEditSeasonNumber(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-blue-200 mb-1 font-semibold">Episode</label>
                      <input
                        type="number"
                        min={1}
                        value={editEpisodeNumber}
                        onChange={(e) => setEditEpisodeNumber(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white outline-none"
                      />
                    </div>
                    <div className="sm:col-span-4">
                      <label className="block text-blue-200 mb-1 font-semibold">Episode Title</label>
                      <input
                        value={editEpisodeTitle}
                        onChange={(e) => setEditEpisodeTitle(e.target.value)}
                        placeholder="Optional episode title"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-white outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Title</label>
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Original Title</label>
                    <input
                      value={editOriginalTitle}
                      onChange={(e) => setEditOriginalTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-400 mb-1 font-semibold">Description</label>
                  <textarea
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Add plot summary, synopsis, or notes..."
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none resize-none"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Release Year</label>
                    <input
                      type="number"
                      value={editReleaseYear}
                      onChange={(e) => setEditReleaseYear(e.target.value)}
                      placeholder="2024"
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Rating (0–10)</label>
                    <input
                      type="number"
                      step="0.1"
                      min={0}
                      max={10}
                      value={editRating}
                      onChange={(e) => setEditRating(e.target.value)}
                      placeholder="8.4"
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Director</label>
                    <input
                      value={editDirector}
                      onChange={(e) => setEditDirector(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Genres (comma-separated)</label>
                    <input
                      value={editGenres}
                      onChange={(e) => setEditGenres(e.target.value)}
                      placeholder="Sci-Fi, Thriller"
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Cast (comma-separated)</label>
                    <input
                      value={editCast}
                      onChange={(e) => setEditCast(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Category</label>
                    <input
                      value={editCategory}
                      onChange={(e) => setEditCategory(e.target.value)}
                      placeholder="e.g. Movies"
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-400 mb-1 font-semibold">Virtual Folder</label>
                    <input
                      value={editVirtualFolder}
                      onChange={(e) => setEditVirtualFolder(e.target.value)}
                      placeholder="e.g. Sci-Fi/Classics"
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="px-3 py-1.5 rounded-lg bg-white/10 text-gray-300 flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" />
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-bold flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Save Changes
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-500/30 text-blue-300 font-semibold">
                        {video.mediaType === 'episode' ? <Tv className="w-3 h-3" /> : <Film className="w-3 h-3" />}
                        {video.mediaType === 'episode'
                          ? `${video.showTitle || 'TV'} S${String(video.seasonNumber || 1).padStart(2, '0')}E${String(video.episodeNumber || 1).padStart(2, '0')}`
                          : 'Movie'}
                      </span>
                      {video.releaseYear && (
                        <span className="font-mono-time text-gray-300 font-semibold">{video.releaseYear}</span>
                      )}
                      {typeof video.rating === 'number' && video.rating > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-300 font-mono-time font-bold">
                          <Star className="w-3.5 h-3.5 fill-amber-400" />
                          {video.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    <p className="text-gray-300 leading-relaxed">
                      {video.description || (
                        <span className="text-gray-500 italic">No description added yet.</span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-gray-200 flex items-center gap-1 font-medium"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                    <span>Edit</span>
                  </button>
                </div>

                {video.genres && video.genres.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {video.genres.map((g) => (
                      <span key={g} className="px-2 py-0.5 rounded-full bg-white/10 text-gray-200 text-[10px]">
                        {g}
                      </span>
                    ))}
                  </div>
                )}

                {(video.director || (video.cast && video.cast.length > 0)) && (
                  <div className="text-[11px] text-gray-400 space-y-0.5">
                    {video.director && (
                      <div>
                        <span className="text-gray-500 font-semibold">Director:</span> {video.director}
                      </div>
                    )}
                    {video.cast && video.cast.length > 0 && (
                      <div>
                        <span className="text-gray-500 font-semibold">Cast:</span> {video.cast.join(', ')}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
                    {video.sourceType === 'online' ? (
                      <Globe className="w-3 h-3 text-blue-400" />
                    ) : (
                      <HardDrive className="w-3 h-3 text-emerald-400" />
                    )}
                    {video.sourceType === 'online' ? 'Online Stream' : 'Local File'}
                  </span>
                  {(video.folderPath || video.virtualFolder) && (
                    <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 truncate max-w-[260px]">
                      {video.folderPath || video.virtualFolder}
                    </span>
                  )}
                  {video.completed && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-semibold">
                      Completed
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Progress summary */}
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-gray-400 font-medium">Playback Progress</span>
                <span className="font-mono-time text-blue-300 font-bold">
                  {formatTime(video.playbackPosition || 0, (video.duration || 0) >= 3600)}
                  {video.duration ? ` / ${formatTime(video.duration, video.duration >= 3600)}` : ''}
                  {progress > 0 ? ` (${progress}%)` : ''}
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full ${video.completed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Collections & Playlists assignment */}
            {(collections.length > 0 || (playlists.length > 0 && onAddToPlaylist)) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {collections.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
                      Collections
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {collections.map((col) => {
                        const active = (video.collectionIds || []).includes(col.id);
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => toggleCollection(col.id)}
                            className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-all ${
                              active
                                ? 'text-white border-white/40 shadow'
                                : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                            }`}
                            style={
                              active
                                ? { backgroundColor: `${col.color}33`, borderColor: col.color }
                                : undefined
                            }
                          >
                            {col.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {playlists.length > 0 && onAddToPlaylist && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400 flex items-center gap-1">
                      <ListPlus className="w-3 h-3" />
                      Add to Playlist
                    </div>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          onAddToPlaylist(e.target.value, video.id);
                          e.target.value = '';
                        }
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-gray-200 text-[11px] outline-none"
                    >
                      <option value="">Choose playlist...</option>
                      {playlists.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.name} {pl.itemIds.includes(video.id) ? '(Added)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            {/* Metadata grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {metaItems.map((item) => (
                <div key={item.label} className="p-2.5 rounded-xl bg-black/35 border border-white/5">
                  <div className="text-[10px] uppercase tracking-wider text-gray-500 font-semibold">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-gray-200 font-mono-time mt-0.5 truncate" title={item.value}>
                    {item.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Destructive remove action */}
            <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] text-gray-500">
                Removing from library never deletes the original file on disk.
              </span>
              <button
                type="button"
                onClick={() => onRequestRemove(video)}
                className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 font-semibold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove from Library</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

