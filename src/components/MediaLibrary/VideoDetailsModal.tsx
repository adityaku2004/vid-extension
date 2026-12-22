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
  HardDrive
} from 'lucide-react';
import { Modal } from '../Common/Modal';
import { MediaPosterImage } from './MediaPosterImage';
import { LibraryVideoRecord, LibraryCollection, LibraryTheme } from '../../types/library';
import { formatTime } from '../../utils/formatTime';
import { formatFileSize } from '../../utils/fileHelpers';
import { formatBitrate } from '../../utils/libraryMetadata';

interface VideoDetailsModalProps {
  video: LibraryVideoRecord | null;
  collections: LibraryCollection[];
  theme: LibraryTheme;
  loadThumbnail: (id: string) => Promise<string | null>;
  subscribeThumbnail: (id: string, cb: (url: string | null) => void) => () => void;
  onClose: () => void;
  onPlay: (video: LibraryVideoRecord, resume?: boolean) => void;
  onToggleFavorite: (id: string) => void;
  onResetProgress: (id: string) => void;
  onUpdate: (id: string, patch: Partial<LibraryVideoRecord>) => void;
  onUploadPoster: (id: string, file: File) => void;
  onRegenerateThumbnail: (id: string) => void;
  onRelinkFile: (id: string) => void;
  onRequestRemove: (video: LibraryVideoRecord) => void;
}

export const VideoDetailsModal: React.FC<VideoDetailsModalProps> = ({
  video,
  collections,
  theme,
  loadThumbnail,
  subscribeThumbnail,
  onClose,
  onPlay,
  onToggleFavorite,
  onResetProgress,
  onUpdate,
  onUploadPoster,
  onRegenerateThumbnail,
  onRelinkFile,
  onRequestRemove
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editVirtualFolder, setEditVirtualFolder] = useState('');
  const posterInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (video) {
      setEditTitle(video.title);
      setEditDescription(video.description || '');
      setEditCategory(video.category || '');
      setEditVirtualFolder(video.virtualFolder || '');
      setIsEditing(false);
    }
  }, [video?.id]);

  if (!video) return null;

  const progress =
    video.duration && video.duration > 0
      ? Math.min(100, Math.round(((video.playbackPosition || 0) / video.duration) * 100))
      : 0;
  const canResume = !video.completed && (video.playbackPosition || 0) > 5 && progress < 95;

  const handleSaveEdit = () => {
    if (!editTitle.trim()) return;
    onUpdate(video.id, {
      title: editTitle.trim(),
      description: editDescription.trim() || undefined,
      category: editCategory.trim() || undefined,
      virtualFolder: editVirtualFolder.trim() || undefined
    });
    setIsEditing(false);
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
    { label: 'Frame Rate', value: video.frameRate ? `${video.frameRate} fps` : 'Unknown' },
    { label: 'Play Count', value: `${video.playCount || 0}` },
    { label: 'Date Added', value: new Date(video.dateAdded).toLocaleDateString() },
    {
      label: 'Last Played',
      value: video.lastPlayed ? new Date(video.lastPlayed).toLocaleString() : 'Never'
    }
  ];

  return (
    <Modal
      isOpen={Boolean(video)}
      onClose={onClose}
      title={isEditing ? 'Edit Video Metadata' : video.title}
      subtitle={video.originalFilename}
      icon={<Info className="w-5 h-5 text-blue-400" />}
      maxWidth="max-w-3xl"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 text-xs">
        {/* Left: Poster & Media Actions */}
        <div className="md:col-span-5 space-y-3">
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

          {/* Primary Play / Resume buttons */}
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
              {(progress > 0 || video.completed) && (
                <button
                  type="button"
                  onClick={() => onResetProgress(video.id)}
                  className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 font-medium flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Progress</span>
                </button>
              )}
            </div>
          </div>

          {/* Poster & File Controls */}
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
            <button
              type="button"
              onClick={() => posterInputRef.current?.click()}
              className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 flex items-center justify-center gap-1.5"
            >
              <ImagePlus className="w-3.5 h-3.5 text-blue-400" />
              <span>Change Poster</span>
            </button>
            <button
              type="button"
              onClick={() => onRegenerateThumbnail(video.id)}
              className="py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
              <span>Regenerate</span>
            </button>
            {video.sourceType === 'local' && (
              <button
                type="button"
                onClick={() => onRelinkFile(video.id)}
                className="col-span-2 py-2 px-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 flex items-center justify-center gap-1.5"
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                <span>{video.isMissing ? 'Locate & Relink Missing File' : 'Locate / Relink Original File'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Metadata, Description, Collections & Edit Form */}
        <div className="md:col-span-7 space-y-4">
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

          {isEditing ? (
            <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-3">
              <div>
                <label className="block text-gray-400 mb-1 font-semibold">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-gray-400 mb-1 font-semibold">Description</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Add notes, plot summary, or episode details..."
                  className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-gray-400 mb-1 font-semibold">Category</label>
                  <input
                    type="text"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    placeholder="e.g. Movies"
                    className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
                  />
                </div>
                <div>
                  <label className="block text-gray-400 mb-1 font-semibold">Virtual Folder</label>
                  <input
                    type="text"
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
                  Save
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-gray-300 leading-relaxed">
                  {video.description || (
                    <span className="text-gray-500 italic">No description added yet.</span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="shrink-0 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-gray-200 flex items-center gap-1 font-medium"
                >
                  <Edit3 className="w-3.5 h-3.5 text-blue-400" />
                  <span>Edit</span>
                </button>
              </div>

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
                {video.category && (
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-blue-300">
                    {video.category}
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

          {/* Collections assignment */}
          {collections.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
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
                      style={active ? { backgroundColor: `${col.color}33`, borderColor: col.color } : undefined}
                    >
                      {col.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Metadata grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {metaItems.map((item) => (
              <div
                key={item.label}
                className="p-2.5 rounded-xl bg-black/35 border border-white/5"
              >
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
          <div className="pt-2 border-t border-white/10 flex items-center justify-between">
            <span className="text-[10px] text-gray-500">
              Removing from library never deletes the original file on disk.
            </span>
            <button
              type="button"
              onClick={() => {
                onRequestRemove(video);
              }}
              className="px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 font-semibold flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove from Library</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
