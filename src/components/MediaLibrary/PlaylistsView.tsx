import React, { useMemo, useState } from 'react';
import {
  ListVideo,
  Plus,
  Play,
  Trash2,
  Shuffle,
  Repeat,
  Repeat1,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Edit3,
  Check,
  X,
  Search
} from 'lucide-react';
import { CustomPlaylist, LibraryVideoRecord, LibraryTheme } from '../../types/library';
import { formatTime } from '../../utils/formatTime';
import { generateId } from '../../utils/fileHelpers';
import { MediaPosterImage } from './MediaPosterImage';

interface PlaylistsViewProps {
  playlists: CustomPlaylist[];
  videos: LibraryVideoRecord[];
  theme: LibraryTheme;
  loadThumbnail: (id: string) => Promise<string | null>;
  subscribeThumbnail: (id: string, cb: (url: string | null) => void) => () => void;
  onSavePlaylist: (playlist: CustomPlaylist) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onRemoveItem: (playlistId: string, videoId: string) => void;
  onReorderItems: (playlistId: string, fromIndex: number, toIndex: number) => void;
  onPlayQueue: (
    video: LibraryVideoRecord,
    queueIds: string[],
    options?: { shuffle?: boolean; repeat?: 'none' | 'all' | 'one'; resume?: boolean }
  ) => void;
}

export const PlaylistsView: React.FC<PlaylistsViewProps> = ({
  playlists,
  videos,
  theme,
  loadThumbnail,
  subscribeThumbnail,
  onSavePlaylist,
  onDeletePlaylist,
  onRemoveItem,
  onReorderItems,
  onPlayQueue
}) => {
  const isLight = theme === 'light';
  const [selectedId, setSelectedId] = useState<string | null>(playlists[0]?.id || null);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const videoMap = useMemo(() => new Map(videos.map((v) => [v.id, v])), [videos]);
  const selected = playlists.find((p) => p.id === selectedId) || playlists[0] || null;
  const subtleText = isLight ? 'text-slate-500' : 'text-gray-400';

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const pl: CustomPlaylist = {
      id: generateId(),
      name: trimmed,
      itemIds: [],
      shuffle: false,
      repeat: 'none',
      dateCreated: Date.now(),
      dateUpdated: Date.now()
    };
    onSavePlaylist(pl);
    setSelectedId(pl.id);
    setNewName('');
  };

  const resolvedItems = useMemo(() => {
    if (!selected) return [];
    return selected.itemIds
      .map((id) => videoMap.get(id))
      .filter((v): v is LibraryVideoRecord => Boolean(v));
  }, [selected, videoMap]);

  const pickerCandidates = useMemo(() => {
    if (!selected) return [];
    const inPl = new Set(selected.itemIds);
    const q = pickerSearch.trim().toLowerCase();
    return videos
      .filter((v) => !inPl.has(v.id))
      .filter((v) => (!q ? true : `${v.title} ${v.showTitle || ''} ${v.originalFilename}`.toLowerCase().includes(q)))
      .slice(0, 40);
  }, [selected, videos, pickerSearch]);

  const cycleRepeat = (pl: CustomPlaylist) => {
    const next: CustomPlaylist['repeat'] =
      pl.repeat === 'all' ? 'one' : pl.repeat === 'one' ? 'none' : 'all';
    onSavePlaylist({ ...pl, repeat: next });
  };

  const playFrom = (pl: CustomPlaylist, video: LibraryVideoRecord) => {
    onPlayQueue(video, pl.itemIds, { shuffle: pl.shuffle, repeat: pl.repeat || 'none' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold">Custom Playlists</h2>
          <p className={`text-xs ${subtleText}`}>
            Combine movies and TV episodes with drag-and-drop ordering, shuffle &amp; repeat
          </p>
        </div>

        <form onSubmit={handleCreate} className="flex items-center gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New playlist name..."
            className={`px-3 py-2 rounded-xl border text-xs outline-none w-52 ${
              isLight
                ? 'bg-white border-slate-300 text-slate-900'
                : 'bg-black/40 border-white/15 text-white focus:border-blue-500'
            }`}
          />
          <button
            type="submit"
            disabled={!newName.trim()}
            className="px-3 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create</span>
          </button>
        </form>
      </div>

      {playlists.length === 0 ? (
        <div
          className={`py-16 text-center rounded-3xl border border-dashed space-y-2 ${
            isLight ? 'border-slate-300' : 'border-white/10'
          }`}
        >
          <ListVideo className="w-10 h-10 text-blue-400/70 mx-auto" />
          <h3 className="text-sm font-bold">No Playlists Yet</h3>
          <p className={`text-xs ${subtleText}`}>
            Create a playlist above to queue movies and episodes together.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Playlist List */}
          <div className="lg:col-span-4 space-y-2">
            {playlists.map((pl) => {
              const active = selected?.id === pl.id;
              const isEditing = editingId === pl.id;
              return (
                <div
                  key={pl.id}
                  onClick={() => setSelectedId(pl.id)}
                  className={`p-3 rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-blue-500/15 border-blue-500/50 text-white'
                      : isLight
                        ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
                        : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-200'
                  }`}
                >
                  {isEditing ? (
                    <div
                      className="flex items-center gap-1.5 flex-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        autoFocus
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 px-2 py-1 rounded-lg bg-black/50 border border-white/20 text-xs text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editName.trim()) {
                            onSavePlaylist({ ...pl, name: editName.trim() });
                          }
                          setEditingId(null);
                        }}
                        className="p-1 text-emerald-400"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="p-1 text-gray-400"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{pl.name}</div>
                        <div className={`text-[10px] font-mono-time ${subtleText}`}>
                          {pl.itemIds.length} item{pl.itemIds.length === 1 ? '' : 's'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(pl.id);
                            setEditName(pl.name);
                          }}
                          className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white"
                          title="Rename playlist"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeletePlaylist(pl.id)}
                          className="p-1.5 rounded-lg hover:bg-red-500/20 text-red-400"
                          title="Delete playlist"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right: Selected Playlist Queue */}
          {selected && (
            <div
              className={`lg:col-span-8 p-4 rounded-2xl border space-y-4 ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#0b0e14]/80 border-white/10'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                <div>
                  <h3 className="text-base font-bold">{selected.name}</h3>
                  <span className={`text-[11px] font-mono-time ${subtleText}`}>
                    {resolvedItems.length} item{resolvedItems.length === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={resolvedItems.length === 0}
                    onClick={() => {
                      const target = selected.shuffle
                        ? resolvedItems[Math.floor(Math.random() * resolvedItems.length)]
                        : resolvedItems[0];
                      if (target) playFrom(selected, target);
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play All</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onSavePlaylist({ ...selected, shuffle: !selected.shuffle })}
                    className={`p-2 rounded-xl border text-xs ${
                      selected.shuffle
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                    title={selected.shuffle ? 'Shuffle ON' : 'Shuffle OFF'}
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleRepeat(selected)}
                    className={`p-2 rounded-xl border text-xs ${
                      selected.repeat && selected.repeat !== 'none'
                        ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                        : 'bg-white/5 border-white/10 text-gray-400 hover:text-white'
                    }`}
                    title={`Repeat: ${selected.repeat || 'none'}`}
                  >
                    {selected.repeat === 'one' ? (
                      <Repeat1 className="w-3.5 h-3.5" />
                    ) : (
                      <Repeat className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPicker((s) => !s)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Add Media</span>
                  </button>
                </div>
              </div>

              {/* Add Media Picker */}
              {showPicker && (
                <div className="p-3 rounded-xl bg-black/35 border border-white/10 space-y-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="Filter movies or episodes to add..."
                      className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {pickerCandidates.length === 0 ? (
                      <div className="text-[11px] text-gray-500 text-center py-4">
                        No matching media available to add.
                      </div>
                    ) : (
                      pickerCandidates.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            onSavePlaylist({
                              ...selected,
                              itemIds: [...selected.itemIds, v.id]
                            })
                          }
                          className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center justify-between gap-2 text-left text-xs"
                        >
                          <span className="truncate text-gray-200">{v.title}</span>
                          <span className="text-[10px] font-mono-time text-blue-300 shrink-0">
                            {v.mediaType === 'episode' ? 'EP' : 'MOVIE'} +
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Reorderable Items */}
              {resolvedItems.length === 0 ? (
                <div className={`py-10 text-center text-xs ${subtleText}`}>
                  Playlist is empty. Click &ldquo;Add Media&rdquo; to add movies or episodes.
                </div>
              ) : (
                <div className="space-y-2">
                  {resolvedItems.map((video, idx) => (
                    <div
                      key={video.id}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null && dragIndex !== idx) {
                          onReorderItems(selected.id, dragIndex, idx);
                        }
                        setDragIndex(null);
                      }}
                      className={`flex items-center gap-2.5 p-2 rounded-xl border transition-colors ${
                        dragIndex === idx
                          ? 'opacity-50 border-blue-400'
                          : isLight
                            ? 'bg-slate-50 border-slate-200'
                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      <GripVertical className="w-4 h-4 text-gray-500 cursor-grab shrink-0" />
                      <div className="w-16 aspect-video rounded-lg overflow-hidden shrink-0">
                        <MediaPosterImage
                          video={video}
                          loadThumbnail={loadThumbnail}
                          subscribeThumbnail={subscribeThumbnail}
                          theme={theme}
                          compact
                          className="w-full h-full"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold truncate">{video.title}</div>
                        <div className={`text-[10px] font-mono-time ${subtleText}`}>
                          {video.mediaType === 'episode' ? 'Episode' : 'Movie'}
                          {video.duration ? ` • ${formatTime(video.duration, video.duration >= 3600)}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => playFrom(selected, video)}
                          className="p-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500 text-blue-300 hover:text-white transition-colors"
                          title="Play from here"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onReorderItems(selected.id, idx, idx - 1)}
                          className="p-1 rounded hover:bg-white/10 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === resolvedItems.length - 1}
                          onClick={() => onReorderItems(selected.id, idx, idx + 1)}
                          className="p-1 rounded hover:bg-white/10 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(selected.id, video.id)}
                          className="p-1 rounded hover:bg-red-500/20 text-red-400"
                          title="Remove from playlist"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
