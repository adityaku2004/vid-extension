import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Film,
  FolderPlus,
  FilePlus,
  Globe,
  Search,
  LayoutGrid,
  List,
  Table2,
  Image as ImageIcon,
  Heart,
  Clock,
  CheckCircle2,
  Play,
  Info,
  Star,
  Folder,
  RefreshCw,
  Trash2,
  Plus,
  X,
  ArrowLeft,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Sun,
  Moon,
  Download,
  CheckSquare,
  Square,
  SlidersHorizontal,
  AlertTriangle,
  Sparkles,
  TrendingUp,
  HardDrive,
  Edit3,
  ChevronRight,
  ChevronLeft,
  FolderOpen,
  Settings as SettingsIcon
} from 'lucide-react';
import {
  LibraryVideoRecord,
  LibraryCollection,
  LibraryFilters,
  LibrarySortField,
  LibraryViewMode,
  LibraryQuickSection,
  ResolutionFilter,
  DurationBucketFilter,
  WatchStatusFilter
} from '../../types/library';
import { LibraryFolder } from '../../browser/types';
import { useLibraryManager } from '../../hooks/useLibraryManager';
import { formatTime } from '../../utils/formatTime';
import { formatFileSize } from '../../utils/fileHelpers';
import { getResolutionTier } from '../../utils/libraryMetadata';
import { MediaPosterImage } from './MediaPosterImage';
import { CollectionModal, COLLECTION_ICON_MAP } from './CollectionModal';
import {
  AddOnlineVideoModal,
  DuplicateWarningModal,
  ImportExportModal,
  ConfirmDialog
} from './AddMediaModals';
import { VideoDetailsModal } from './VideoDetailsModal';

export type LibraryManagerInstance = ReturnType<typeof useLibraryManager>;

interface MediaLibraryProps {
  library: LibraryManagerInstance;
  hasActivePlayer?: boolean;
  onReturnToPlayer?: () => void;
  onOpenSettings?: () => void;
  onPlayLibraryVideo: (video: LibraryVideoRecord, resume?: boolean) => Promise<void>;
  onShowToast?: (text: string) => void;
}

const INITIAL_FILTERS: LibraryFilters = {
  search: '',
  format: 'all',
  resolution: 'all',
  duration: 'all',
  watchStatus: 'all',
  favoritesOnly: false,
  collectionId: null,
  folderId: null,
  folderPath: null,
  quickSection: 'all'
};

function formatTotalDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds <= 0) return '0m';
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h`;
  }
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
}

function formatRelativeDate(ts?: number): string {
  if (!ts) return '—';
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export const MediaLibrary: React.FC<MediaLibraryProps> = ({
  library,
  hasActivePlayer = false,
  onReturnToPlayer,
  onOpenSettings,
  onPlayLibraryVideo
}) => {
  const {
    videos,
    collections,
    folders,
    prefs,
    loading,
    storageInfo,
    storageError,
    setStorageError,
    scanProgress,
    duplicatePrompt,
    resolveDuplicate,
    updatePrefs,
    loadThumbnail,
    subscribeThumbnail,
    addLocalFiles,
    addOnlineVideo,
    addFolder,
    cancelScan,
    rescanFolder,
    removeFolder,
    updateVideo,
    toggleFavorite,
    resetProgress,
    relinkVideoFile,
    regenerateThumbnail,
    uploadCustomPoster,
    removeVideos,
    bulkUpdateVideos,
    bulkRegenerateThumbnails,
    saveCollection,
    deleteCollection,
    clearThumbnailCache,
    exportLibrary,
    importLibrary
  } = library;

  const [filters, setFilters] = useState<LibraryFilters>(INITIAL_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [page, setPage] = useState(1);

  // Selection / bulk mode
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategoryInput, setBulkCategoryInput] = useState('');
  const [showBulkCategory, setShowBulkCategory] = useState(false);
  const [bulkCollectionId, setBulkCollectionId] = useState('');

  // Modals
  const [detailsVideoId, setDetailsVideoId] = useState<string | null>(null);
  const [isCollectionModalOpen, setIsCollectionModalOpen] = useState(false);
  const [editingCollection, setEditingCollection] = useState<LibraryCollection | null>(null);
  const [isOnlineModalOpen, setIsOnlineModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const isLight = prefs.theme === 'light';

  // Debounce search input (200ms) for smooth filtering across thousands of videos
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((prev) => (prev.search === searchInput ? prev : { ...prev, search: searchInput }));
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Keyboard navigation shortcuts inside library
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (e.key === '/' && !inInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && !inInput) {
        if (selectMode) {
          setSelectMode(false);
          setSelectedIds(new Set());
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectMode]);

  const detailsVideo = useMemo(
    () => (detailsVideoId ? videos.find((v) => v.id === detailsVideoId) || null : null),
    [detailsVideoId, videos]
  );

  // Dashboard statistics (computed from real library data only)
  const stats = useMemo(() => {
    let totalDuration = 0;
    let continueCount = 0;
    let favCount = 0;
    let completedCount = 0;
    let missingCount = 0;
    const formats = new Set<string>();
    const folderPaths = new Set<string>();

    for (const v of videos) {
      if (v.duration && isFinite(v.duration)) totalDuration += v.duration;
      if (v.isFavorite) favCount += 1;
      if (v.completed) completedCount += 1;
      if (v.isMissing) missingCount += 1;
      if (
        !v.completed &&
        (v.playbackPosition || 0) > 5 &&
        (!v.duration || v.playbackPosition / v.duration < 0.95)
      ) {
        continueCount += 1;
      }
      if (v.fileExtension) formats.add(v.fileExtension.toLowerCase());
      if (v.folderPath) folderPaths.add(v.folderPath);
      if (v.virtualFolder) folderPaths.add(v.virtualFolder);
    }

    return {
      totalVideos: videos.length,
      totalDuration,
      continueCount,
      favCount,
      completedCount,
      missingCount,
      formats: Array.from(formats).sort(),
      folderPaths: Array.from(folderPaths).sort()
    };
  }, [videos]);

  // Dashboard shelves (only real items)
  const shelves = useMemo(() => {
    const continueWatching = videos
      .filter(
        (v) =>
          !v.completed &&
          (v.playbackPosition || 0) > 5 &&
          (!v.duration || v.playbackPosition / v.duration < 0.95)
      )
      .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
      .slice(0, 10);

    const recentAdded = [...videos].sort((a, b) => b.dateAdded - a.dateAdded).slice(0, 10);
    const recentPlayed = videos
      .filter((v) => v.lastPlayed)
      .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
      .slice(0, 10);
    const mostPlayed = videos
      .filter((v) => (v.playCount || 0) > 0)
      .sort((a, b) => (b.playCount || 0) - (a.playCount || 0))
      .slice(0, 10);
    const completed = videos
      .filter((v) => v.completed)
      .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
      .slice(0, 10);
    const favorites = videos.filter((v) => v.isFavorite).slice(0, 10);

    return { continueWatching, recentAdded, recentPlayed, mostPlayed, completed, favorites };
  }, [videos]);

  // Filtered & sorted video list
  const filteredVideos = useMemo(() => {
    const q = filters.search.trim().toLowerCase();

    const matched = videos.filter((v) => {
      // Quick section filter
      switch (filters.quickSection) {
        case 'continue':
          if (
            v.completed ||
            (v.playbackPosition || 0) <= 5 ||
            (v.duration && v.playbackPosition / v.duration >= 0.95)
          ) {
            return false;
          }
          break;
        case 'recentPlayed':
          if (!v.lastPlayed) return false;
          break;
        case 'mostPlayed':
          if ((v.playCount || 0) <= 0) return false;
          break;
        case 'completed':
          if (!v.completed) return false;
          break;
        case 'favorites':
          if (!v.isFavorite) return false;
          break;
        case 'missing':
          if (!v.isMissing) return false;
          break;
        default:
          break;
      }

      if (filters.favoritesOnly && !v.isFavorite) return false;
      if (filters.collectionId && !(v.collectionIds || []).includes(filters.collectionId)) {
        return false;
      }
      if (filters.folderId && v.folderId !== filters.folderId) return false;
      if (
        filters.folderPath &&
        v.folderPath !== filters.folderPath &&
        v.virtualFolder !== filters.folderPath
      ) {
        return false;
      }
      if (filters.format !== 'all' && (v.fileExtension || '').toLowerCase() !== filters.format) {
        return false;
      }
      if (filters.resolution !== 'all') {
        const tier = getResolutionTier(v.width, v.height);
        if (tier !== filters.resolution) return false;
      }
      if (filters.duration !== 'all') {
        const dur = v.duration || 0;
        if (filters.duration === 'short' && (dur <= 0 || dur > 300)) return false;
        if (filters.duration === 'medium' && (dur <= 300 || dur > 1800)) return false;
        if (filters.duration === 'long' && (dur <= 1800 || dur > 5400)) return false;
        if (filters.duration === 'feature' && dur <= 5400) return false;
      }
      if (filters.watchStatus !== 'all') {
        const hasProgress = (v.playbackPosition || 0) > 5;
        if (filters.watchStatus === 'unwatched' && (v.completed || hasProgress)) return false;
        if (filters.watchStatus === 'partial' && (v.completed || !hasProgress)) return false;
        if (filters.watchStatus === 'completed' && !v.completed) return false;
      }

      if (q) {
        const hay = `${v.title} ${v.originalFilename} ${v.fileExtension} ${v.folderPath || ''} ${
          v.virtualFolder || ''
        } ${v.description || ''} ${v.category || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    // Sort
    const dir = prefs.sortDirection === 'asc' ? 1 : -1;
    matched.sort((a, b) => {
      switch (prefs.sortBy) {
        case 'title':
          return a.title.localeCompare(b.title) * dir;
        case 'dateAdded':
          return ((a.dateAdded || 0) - (b.dateAdded || 0)) * dir;
        case 'lastPlayed':
          return ((a.lastPlayed || 0) - (b.lastPlayed || 0)) * dir;
        case 'playCount':
          return ((a.playCount || 0) - (b.playCount || 0)) * dir;
        case 'duration':
          return ((a.duration || 0) - (b.duration || 0)) * dir;
        case 'fileSize':
          return ((a.fileSize || 0) - (b.fileSize || 0)) * dir;
        case 'resolution':
          return (((a.width || 0) * (a.height || 0)) - ((b.width || 0) * (b.height || 0))) * dir;
        case 'lastModified':
          return ((a.lastModified || 0) - (b.lastModified || 0)) * dir;
        default:
          return 0;
      }
    });

    return matched;
  }, [videos, filters, prefs.sortBy, prefs.sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredVideos.length / prefs.pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedVideos = useMemo(() => {
    const start = (safePage - 1) * prefs.pageSize;
    return filteredVideos.slice(start, start + prefs.pageSize);
  }, [filteredVideos, safePage, prefs.pageSize]);

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.format !== 'all' ||
      filters.resolution !== 'all' ||
      filters.duration !== 'all' ||
      filters.watchStatus !== 'all' ||
      filters.favoritesOnly ||
      filters.collectionId ||
      filters.folderId ||
      filters.folderPath ||
      filters.quickSection !== 'all'
  );

  const showDashboardOverview = !hasActiveFilters && videos.length > 0;

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSortHeader = (field: LibrarySortField) => {
    if (prefs.sortBy === field) {
      updatePrefs({ sortDirection: prefs.sortDirection === 'asc' ? 'desc' : 'asc' });
    } else {
      updatePrefs({ sortBy: field, sortDirection: field === 'title' ? 'asc' : 'desc' });
    }
  };

  const resetAllFilters = () => {
    setFilters(INITIAL_FILTERS);
    setSearchInput('');
    setPage(1);
  };

  const handleAddFilesInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    const files = Array.from(list);
    await addLocalFiles(files.map((file) => ({ file })));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Recursive render helper for nested collections
  const renderCollectionTree = (parentId: string | null = null, depth = 0): React.ReactNode => {
    const children = collections.filter((c) => (c.parentId || null) === parentId);
    if (children.length === 0) return null;

    return children.map((col) => {
      const IconComp = COLLECTION_ICON_MAP[col.icon] || Folder;
      const count = videos.filter((v) => (v.collectionIds || []).includes(col.id)).length;
      const active = filters.collectionId === col.id;
      return (
        <div key={col.id}>
          <div
            onClick={() => {
              setFilters({ ...INITIAL_FILTERS, collectionId: col.id });
              setPage(1);
            }}
            style={{ paddingLeft: `${10 + depth * 14}px` }}
            className={`group flex items-center justify-between pr-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
              active
                ? isLight
                  ? 'bg-blue-50 text-blue-700 font-semibold'
                  : 'bg-blue-500/20 text-blue-300 font-semibold'
                : isLight
                  ? 'text-slate-700 hover:bg-slate-100'
                  : 'text-gray-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <IconComp className="w-3.5 h-3.5 shrink-0" style={{ color: col.color }} />
              <span className="truncate">{col.name}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className={`text-[10px] font-mono-time ${isLight ? 'text-slate-400' : 'text-gray-500'}`}>
                {count}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingCollection(col);
                  setIsCollectionModalOpen(true);
                }}
                className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10"
                title="Rename / edit collection"
              >
                <Edit3 className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setConfirmState({
                    title: 'Delete Collection?',
                    message: `Delete "${col.name}"? Videos inside this collection will remain in your library and original files will never be deleted.`,
                    confirmLabel: 'Delete Collection',
                    onConfirm: () => {
                      deleteCollection(col.id);
                      if (filters.collectionId === col.id) {
                        setFilters((prev) => ({ ...prev, collectionId: null }));
                      }
                      setConfirmState(null);
                    }
                  });
                }}
                className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-red-500/20 text-red-400"
                title="Delete collection"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
          {renderCollectionTree(col.id, depth + 1)}
        </div>
      );
    });
  };

  // Theme helper classes
  const surfaceBg = isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#050505] text-white';
  const panelBg = isLight
    ? 'bg-white border-slate-200'
    : 'bg-[#0b0e14]/90 border-white/10 backdrop-blur-xl';
  const cardBg = isLight
    ? 'bg-white border-slate-200 hover:border-blue-400 hover:shadow-md'
    : 'bg-[#0d1119]/90 border-white/8 hover:border-blue-500/50 hover:shadow-lg hover:shadow-blue-500/10';
  const subtleText = isLight ? 'text-slate-500' : 'text-gray-400';

  const quickNavItems: Array<{
    id: LibraryQuickSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count: number;
    accent?: string;
  }> = [
    { id: 'all', label: 'All Videos', icon: Film, count: stats.totalVideos },
    { id: 'continue', label: 'Continue Watching', icon: Play, count: stats.continueCount, accent: 'text-blue-400' },
    { id: 'recentAdded', label: 'Recently Added', icon: Sparkles, count: stats.totalVideos },
    { id: 'recentPlayed', label: 'Recently Played', icon: Clock, count: shelves.recentPlayed.length },
    { id: 'mostPlayed', label: 'Most Played', icon: TrendingUp, count: shelves.mostPlayed.length },
    { id: 'completed', label: 'Completed', icon: CheckCircle2, count: stats.completedCount, accent: 'text-emerald-400' },
    { id: 'favorites', label: 'Favorites', icon: Heart, count: stats.favCount, accent: 'text-emerald-400' },
    ...(stats.missingCount > 0
      ? [{ id: 'missing' as LibraryQuickSection, label: 'Missing Files', icon: AlertTriangle, count: stats.missingCount, accent: 'text-amber-400' }]
      : [])
  ];

  // Video card renderer shared by Grid, Poster, and Dashboard Shelves
  const renderCard = (video: LibraryVideoRecord, variant: 'grid' | 'poster' | 'shelf') => {
    const progress =
      video.duration && video.duration > 0
        ? Math.min(100, Math.round(((video.playbackPosition || 0) / video.duration) * 100))
        : 0;
    const isSelected = selectedIds.has(video.id);
    const isPoster = variant === 'poster';

    return (
      <div
        key={video.id}
        onClick={() => {
          if (selectMode) toggleSelect(video.id);
          else setDetailsVideoId(video.id);
        }}
        className={`group relative rounded-2xl border overflow-hidden cursor-pointer transition-all duration-200 ${cardBg} ${
          variant === 'shelf' ? 'w-[220px] shrink-0' : ''
        } ${isSelected ? 'ring-2 ring-emerald-400 border-emerald-400' : ''}`}
      >
        {/* Thumbnail */}
        <div className={`relative ${isPoster ? 'aspect-[2/3]' : 'aspect-video'} w-full overflow-hidden`}>
          <MediaPosterImage
            video={video}
            loadThumbnail={loadThumbnail}
            subscribeThumbnail={subscribeThumbnail}
            theme={prefs.theme}
            className="w-full h-full"
          />

          {/* Subtle gradient overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/25 pointer-events-none" />

          {/* Top-left: Checkbox (selectMode or hover) + Missing badge */}
          <div className="absolute top-2 left-2 flex items-center gap-1.5 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!selectMode) setSelectMode(true);
                toggleSelect(video.id);
              }}
              className={`p-1 rounded-lg backdrop-blur-md transition-opacity ${
                selectMode || isSelected ? 'opacity-100 bg-black/70' : 'opacity-0 group-hover:opacity-100 bg-black/60'
              }`}
              aria-label="Select video"
            >
              {isSelected ? (
                <CheckSquare className="w-4 h-4 text-emerald-400" />
              ) : (
                <Square className="w-4 h-4 text-white/80" />
              )}
            </button>
            {video.isMissing && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/90 text-black">
                Missing
              </span>
            )}
          </div>

          {/* Top-right: Favorite button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavorite(video.id);
            }}
            className={`absolute top-2 right-2 p-1.5 rounded-full backdrop-blur-md transition-all z-10 ${
              video.isFavorite
                ? 'bg-emerald-500/90 text-black opacity-100'
                : 'bg-black/55 text-white/80 opacity-0 group-hover:opacity-100 hover:bg-black/80'
            }`}
            title={video.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Heart className={`w-3.5 h-3.5 ${video.isFavorite ? 'fill-black' : ''}`} />
          </button>

          {/* Center play hover button */}
          {!selectMode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayLibraryVideo(video, progress > 2 && !video.completed);
              }}
              className="absolute inset-0 m-auto w-11 h-11 rounded-full bg-blue-500/90 hover:bg-blue-400 text-white shadow-xl flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all z-10"
              title={progress > 2 && !video.completed ? 'Resume playback' : 'Play video'}
            >
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </button>
          )}

          {/* Duration pill */}
          {video.duration ? (
            <span className="absolute bottom-2.5 right-2 px-1.5 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-mono-time font-semibold backdrop-blur-sm">
              {formatTime(video.duration, video.duration >= 3600)}
            </span>
          ) : null}

          {/* Format badge on poster view */}
          {isPoster && (
            <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/95 via-black/70 to-transparent">
              <div className="text-xs font-bold text-white truncate">{video.title}</div>
              <div className="flex items-center gap-2 text-[10px] text-gray-300 font-mono-time mt-0.5">
                {video.resolution && <span>{video.resolution}</span>}
                <span className="uppercase">{video.fileExtension || 'VID'}</span>
              </div>
            </div>
          )}

          {/* Progress indicator bar */}
          {progress > 0 && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
              <div
                className={`h-full ${video.completed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>

        {/* Metadata footer (Grid / Shelf views) */}
        {!isPoster && (
          <div className="p-2.5 space-y-1">
            <div className="flex items-start justify-between gap-1.5">
              <h4
                className={`text-xs font-semibold truncate ${
                  isLight ? 'text-slate-900' : 'text-white group-hover:text-blue-300'
                }`}
                title={video.title}
              >
                {video.title}
              </h4>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setDetailsVideoId(video.id);
                }}
                className={`p-0.5 rounded ${subtleText} hover:text-blue-400 shrink-0`}
                title="Video details"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className={`flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono-time ${subtleText}`}>
              <span className="uppercase font-bold text-emerald-400">
                {video.fileExtension || (video.sourceType === 'online' ? 'URL' : 'VID')}
              </span>
              {video.resolution && <span>{video.resolution}</span>}
              {video.lastPlayed && <span>• {formatRelativeDate(video.lastPlayed)}</span>}
              {video.completed && (
                <span className="text-emerald-400 font-semibold font-sans">Watched</span>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`w-full h-screen flex flex-col overflow-hidden ${surfaceBg}`}>
      {/* Hidden input for adding individual video files */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,.mkv,.mp4,.webm,.mov,.avi,.m4v,.mpeg,.mpg,.ogv,.ts,.m2ts,.mts,.vob,.flv,.wmv,.3gp,.divx,.asf"
        className="hidden"
        onChange={handleAddFilesInput}
      />

      {/* TOP NAVIGATION HEADER */}
      <header className={`shrink-0 border-b px-4 py-2.5 flex items-center gap-3 z-20 ${panelBg}`}>
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((s) => !s)}
            className={`p-2 rounded-xl border transition-colors ${
              isLight
                ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                : 'border-white/10 hover:bg-white/10 text-gray-300'
            }`}
            title="Toggle sidebar"
          >
            <Folder className="w-4 h-4 text-blue-400" />
          </button>

          {hasActivePlayer && onReturnToPlayer && (
            <button
              type="button"
              onClick={onReturnToPlayer}
              className="px-2.5 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-blue-400 text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Player</span>
            </button>
          )}

          <div className="hidden md:flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center shadow">
              <Film className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-bold tracking-wide">Media Library</span>
          </div>
        </div>

        {/* Search bar */}
        <div className="flex-1 max-w-xl relative">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${subtleText}`} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search title, filename, format, folder, description... (/)"
            className={`w-full pl-9 pr-8 py-2 rounded-xl border text-xs outline-none transition-colors ${
              isLight
                ? 'bg-slate-100 border-slate-200 focus:border-blue-500 text-slate-900 placeholder-slate-400'
                : 'bg-black/50 border-white/10 focus:border-blue-500 text-white placeholder-gray-500'
            }`}
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded text-gray-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-lg shadow-blue-500/20"
            title="Add video files"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Add Videos</span>
          </button>

          <button
            type="button"
            onClick={addFolder}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              isLight
                ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
                : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-200'
            }`}
            title="Scan folder"
          >
            <FolderPlus className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden lg:inline">Add Folder</span>
          </button>

          <button
            type="button"
            onClick={() => setIsOnlineModalOpen(true)}
            className={`p-2 rounded-xl border transition-colors ${
              isLight
                ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
                : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-300'
            }`}
            title="Add online video URL"
          >
            <Globe className="w-4 h-4 text-blue-400" />
          </button>

          <button
            type="button"
            onClick={() => setIsBackupModalOpen(true)}
            className={`p-2 rounded-xl border transition-colors ${
              isLight
                ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
                : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-300'
            }`}
            title="Import / Export Library Backup"
          >
            <Download className="w-4 h-4 text-emerald-400" />
          </button>

          <button
            type="button"
            onClick={() => updatePrefs({ theme: isLight ? 'dark' : 'light' })}
            className={`p-2 rounded-xl border transition-colors ${
              isLight
                ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
                : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-300'
            }`}
            title={`Switch to ${isLight ? 'dark' : 'light'} theme`}
          >
            {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-300" />}
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className={`p-2 rounded-xl border transition-colors ${
                isLight
                  ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
                  : 'bg-white/5 border-white/10 hover:bg-white/10 text-gray-300'
              }`}
              title="Settings"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Active Folder Scan Progress Banner */}
      {scanProgress?.active && (
        <div className="shrink-0 px-4 py-2 bg-blue-600/20 border-b border-blue-500/30 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <RefreshCw className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
            <span className="font-semibold text-blue-200 truncate">
              Scanning &ldquo;{scanProgress.folderName}&rdquo; — {scanProgress.scannedCount} files checked
            </span>
            <span className="hidden sm:inline text-gray-400 truncate max-w-xs">
              {scanProgress.currentFile}
            </span>
          </div>
          <button
            type="button"
            onClick={cancelScan}
            className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-300 font-semibold shrink-0"
          >
            Cancel Scan
          </button>
        </div>
      )}

      {/* Storage Quota / Error Alert Banner */}
      {storageError && (
        <div className="shrink-0 px-4 py-2 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{storageError}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                clearThumbnailCache();
                setStorageError(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-amber-500 text-black font-bold"
            >
              Clear Cache
            </button>
            <button
              type="button"
              onClick={() => setStorageError(null)}
              className="p-1 hover:bg-white/10 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* MAIN BODY: Sidebar + Content */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT SIDEBAR */}
        {sidebarOpen && (
          <aside className={`w-60 shrink-0 border-r flex flex-col overflow-y-auto p-3 space-y-5 ${panelBg}`}>
            {/* Quick Library Sections */}
            <div className="space-y-1">
              <div className={`px-2 text-[10px] font-bold uppercase tracking-wider mb-1 ${subtleText}`}>
                Library
              </div>
              {quickNavItems.map((item) => {
                const IconComp = item.icon;
                const active =
                  filters.quickSection === item.id &&
                  !filters.collectionId &&
                  !filters.folderId &&
                  !filters.folderPath;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setFilters({ ...INITIAL_FILTERS, quickSection: item.id });
                      setPage(1);
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                      active
                        ? isLight
                          ? 'bg-blue-50 text-blue-700 font-semibold'
                          : 'bg-blue-500/20 text-blue-300 font-semibold'
                        : isLight
                          ? 'text-slate-700 hover:bg-slate-100'
                          : 'text-gray-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate">
                      <IconComp className={`w-3.5 h-3.5 shrink-0 ${item.accent || ''}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className={`text-[10px] font-mono-time ${subtleText}`}>{item.count}</span>
                  </button>
                );
              })}
            </div>

            {/* Custom Collections (Nested) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 mb-1">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${subtleText}`}>
                  Collections
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCollection(null);
                    setIsCollectionModalOpen(true);
                  }}
                  className="p-0.5 rounded hover:bg-blue-500/20 text-blue-400"
                  title="New collection"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              {collections.length === 0 ? (
                <p className={`px-2 text-[11px] ${subtleText}`}>
                  No collections yet. Click + to group videos.
                </p>
              ) : (
                renderCollectionTree(null, 0)
              )}
            </div>

            {/* Folders (Indexed & Virtual) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between px-2 mb-1">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${subtleText}`}>
                  Folders
                </span>
                <button
                  type="button"
                  onClick={addFolder}
                  className="p-0.5 rounded hover:bg-emerald-500/20 text-emerald-400"
                  title="Add folder"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>

              {folders.length === 0 && stats.folderPaths.length === 0 ? (
                <p className={`px-2 text-[11px] ${subtleText}`}>No folders added yet.</p>
              ) : (
                <div className="space-y-0.5">
                  {folders.map((folder: LibraryFolder) => {
                    const count = videos.filter((v) => v.folderId === folder.id).length;
                    const active = filters.folderId === folder.id;
                    return (
                      <div
                        key={folder.id}
                        onClick={() => {
                          setFilters({ ...INITIAL_FILTERS, folderId: folder.id });
                          setPage(1);
                        }}
                        className={`group flex items-center justify-between px-2 py-1.5 rounded-lg text-xs cursor-pointer transition-colors ${
                          active
                            ? isLight
                              ? 'bg-emerald-50 text-emerald-700 font-semibold'
                              : 'bg-emerald-500/15 text-emerald-300 font-semibold'
                            : isLight
                              ? 'text-slate-700 hover:bg-slate-100'
                              : 'text-gray-300 hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <HardDrive className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate">{folder.name}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className={`text-[10px] font-mono-time ${subtleText}`}>{count}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              rescanFolder(folder);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-white/10 text-blue-400"
                            title="Rescan folder"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmState({
                                title: 'Remove Folder?',
                                message: `Remove "${folder.name}" from the folder list? Your videos and original files will not be deleted.`,
                                confirmLabel: 'Remove Folder',
                                onConfirm: () => {
                                  removeFolder(folder.id);
                                  setConfirmState(null);
                                }
                              });
                            }}
                            className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-red-500/20 text-red-400"
                            title="Remove folder"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {/* Nested path groups */}
                  {stats.folderPaths.slice(0, 20).map((fp) => {
                    const active = filters.folderPath === fp;
                    return (
                      <button
                        key={fp}
                        type="button"
                        onClick={() => {
                          setFilters({ ...INITIAL_FILTERS, folderPath: fp });
                          setPage(1);
                        }}
                        className={`w-full flex items-center gap-2 px-2 py-1 rounded-lg text-[11px] truncate text-left transition-colors ${
                          active
                            ? isLight
                              ? 'bg-blue-50 text-blue-700 font-semibold'
                              : 'bg-blue-500/20 text-blue-300 font-semibold'
                            : isLight
                              ? 'text-slate-600 hover:bg-slate-100'
                              : 'text-gray-400 hover:bg-white/5'
                        }`}
                        title={fp}
                      >
                        <FolderOpen className="w-3 h-3 shrink-0" />
                        <span className="truncate">{fp}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Storage & Thumbnail Cache Info */}
            <div className={`mt-auto pt-3 border-t text-[11px] space-y-2 ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
              <div className="flex items-center justify-between">
                <span className={subtleText}>Cached Posters</span>
                <span className="font-mono-time font-semibold">
                  {storageInfo.thumbnailCount} ({formatFileSize(storageInfo.thumbnailBytes)})
                </span>
              </div>
              {storageInfo.usageBytes !== undefined && storageInfo.quotaBytes ? (
                <div className="space-y-1">
                  <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 rounded-full"
                      style={{
                        width: `${Math.min(100, Math.round((storageInfo.usageBytes / storageInfo.quotaBytes) * 100))}%`
                      }}
                    />
                  </div>
                  <div className={`text-[10px] font-mono-time ${subtleText}`}>
                    {formatFileSize(storageInfo.usageBytes)} / {formatFileSize(storageInfo.quotaBytes)}
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() =>
                  setConfirmState({
                    title: 'Clear Thumbnail Cache?',
                    message:
                      'This removes all cached poster thumbnails to free browser storage. Your library entries, collections, and playback history remain untouched.',
                    confirmLabel: 'Clear Cache',
                    onConfirm: () => {
                      clearThumbnailCache();
                      setConfirmState(null);
                    }
                  })
                }
                className={`w-full py-1.5 rounded-lg border text-[11px] font-medium transition-colors ${
                  isLight
                    ? 'border-slate-200 hover:bg-slate-100 text-slate-600'
                    : 'border-white/10 hover:bg-white/10 text-gray-300'
                }`}
              >
                Clear Thumbnail Cache
              </button>
            </div>
          </aside>
        )}

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5 relative">
          {/* Loading Skeleton */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl overflow-hidden border animate-pulse ${
                    isLight ? 'bg-slate-200/70 border-slate-200' : 'bg-white/5 border-white/5'
                  }`}
                >
                  <div className="aspect-video w-full bg-white/5" />
                  <div className="p-3 space-y-2">
                    <div className="h-3 w-3/4 rounded bg-white/10" />
                    <div className="h-2.5 w-1/2 rounded bg-white/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : videos.length === 0 ? (
            /* Empty Library Illustration */
            <div className="h-full min-h-[420px] flex flex-col items-center justify-center text-center max-w-lg mx-auto py-12">
              <div className="relative mb-6">
                <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-blue-500/20 via-emerald-500/15 to-transparent border border-blue-500/30 flex items-center justify-center shadow-2xl">
                  <Film className="w-12 h-12 text-blue-400" />
                </div>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center absolute -bottom-2 -right-2">
                  <Plus className="w-5 h-5 text-emerald-400" />
                </div>
              </div>

              <h2 className="text-2xl font-bold tracking-tight mb-2">Your Media Library is Empty</h2>
              <p className={`text-sm leading-relaxed mb-6 ${subtleText}`}>
                Add local video files, scan a media folder, save online video streams, or import an existing JSON backup to start organizing your collection.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-5 py-3 rounded-2xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-blue-500/25"
                >
                  <FilePlus className="w-4 h-4" />
                  <span>Add Video Files</span>
                </button>
                <button
                  type="button"
                  onClick={addFolder}
                  className="px-5 py-3 rounded-2xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Scan Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsOnlineModalOpen(true)}
                  className={`px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center gap-2 ${
                    isLight
                      ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-100'
                      : 'bg-white/5 border-white/10 text-gray-200 hover:bg-white/10'
                  }`}
                >
                  <Globe className="w-4 h-4 text-blue-400" />
                  <span>Add Online URL</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* DASHBOARD OVERVIEW KPIs + HORIZONTAL SHELVES */}
              {showDashboardOverview && (
                <section className="space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    {[
                      { label: 'Total Videos', value: stats.totalVideos.toString(), color: 'text-blue-400' },
                      { label: 'Library Duration', value: formatTotalDuration(stats.totalDuration), color: 'text-emerald-400' },
                      { label: 'Continue Watching', value: stats.continueCount.toString(), color: 'text-blue-300' },
                      { label: 'Completed', value: stats.completedCount.toString(), color: 'text-emerald-300' },
                      { label: 'Favorites', value: stats.favCount.toString(), color: 'text-emerald-400' },
                      { label: 'Collections', value: collections.length.toString(), color: 'text-blue-400' }
                    ].map((kpi) => (
                      <div key={kpi.label} className={`p-3.5 rounded-2xl border ${cardBg}`}>
                        <div className={`text-[10px] font-bold uppercase tracking-wider ${subtleText}`}>
                          {kpi.label}
                        </div>
                        <div className={`text-xl font-bold font-mono-time mt-1 ${kpi.color}`}>
                          {kpi.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Continue Watching Shelf */}
                  {shelves.continueWatching.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <Play className="w-4 h-4 text-blue-400 fill-blue-400/20" />
                          Continue Watching
                        </h3>
                        <button
                          type="button"
                          onClick={() => setFilters({ ...INITIAL_FILTERS, quickSection: 'continue' })}
                          className="text-[11px] text-blue-400 hover:underline flex items-center gap-0.5 font-medium"
                        >
                          View all <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex gap-3 overflow-x-auto pb-2">
                        {shelves.continueWatching.map((v) => renderCard(v, 'shelf'))}
                      </div>
                    </div>
                  )}

                  {/* Recently Added Shelf */}
                  {shelves.recentAdded.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-emerald-400" />
                          Recently Added
                        </h3>
                      </div>
                      <div className="flex gap-3 overflow-x-auto pb-2">
                        {shelves.recentAdded.map((v) => renderCard(v, 'shelf'))}
                      </div>
                    </div>
                  )}

                  {/* Recently Played Shelf */}
                  {shelves.recentPlayed.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <Clock className="w-4 h-4 text-blue-400" />
                          Recently Played
                        </h3>
                        <button
                          type="button"
                          onClick={() => setFilters({ ...INITIAL_FILTERS, quickSection: 'recentPlayed' })}
                          className="text-[11px] text-blue-400 hover:underline flex items-center gap-0.5 font-medium"
                        >
                          View all <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex gap-3 overflow-x-auto pb-2">
                        {shelves.recentPlayed.map((v) => renderCard(v, 'shelf'))}
                      </div>
                    </div>
                  )}

                  {/* Most Played Shelf */}
                  {shelves.mostPlayed.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-emerald-400" />
                          Most Played
                        </h3>
                        <button
                          type="button"
                          onClick={() => setFilters({ ...INITIAL_FILTERS, quickSection: 'mostPlayed' })}
                          className="text-[11px] text-emerald-400 hover:underline flex items-center gap-0.5 font-medium"
                        >
                          View all <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex gap-3 overflow-x-auto pb-2">
                        {shelves.mostPlayed.map((v) => renderCard(v, 'shelf'))}
                      </div>
                    </div>
                  )}

                  {/* Recently Completed Shelf */}
                  {shelves.completed.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                          Recently Completed
                        </h3>
                        <button
                          type="button"
                          onClick={() => setFilters({ ...INITIAL_FILTERS, quickSection: 'completed' })}
                          className="text-[11px] text-emerald-400 hover:underline flex items-center gap-0.5 font-medium"
                        >
                          View all <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex gap-3 overflow-x-auto pb-2">
                        {shelves.completed.map((v) => renderCard(v, 'shelf'))}
                      </div>
                    </div>
                  )}

                  {/* Favorites Shelf */}
                  {shelves.favorites.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold flex items-center gap-2">
                          <Heart className="w-4 h-4 text-emerald-400 fill-emerald-400/30" />
                          Favorites
                        </h3>
                        <button
                          type="button"
                          onClick={() => setFilters({ ...INITIAL_FILTERS, quickSection: 'favorites' })}
                          className="text-[11px] text-emerald-400 hover:underline flex items-center gap-0.5 font-medium"
                        >
                          View all <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex gap-3 overflow-x-auto pb-2">
                        {shelves.favorites.map((v) => renderCard(v, 'shelf'))}
                      </div>
                    </div>
                  )}
                </section>
              )}

              {/* TOOLBAR: Match Count, Filters, Sort, Multi-Select, 4 View Modes */}
              <div className="space-y-2.5 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold">
                      {filters.collectionId
                        ? collections.find((c) => c.id === filters.collectionId)?.name || 'Collection'
                        : filters.folderId
                          ? folders.find((f) => f.id === filters.folderId)?.name || 'Folder'
                          : filters.folderPath
                            ? filters.folderPath
                            : quickNavItems.find((i) => i.id === filters.quickSection)?.label || 'All Videos'}
                    </h3>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-mono-time font-semibold ${
                      isLight ? 'bg-slate-200 text-slate-700' : 'bg-white/10 text-gray-300'
                    }`}>
                      {filteredVideos.length} matching
                    </span>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={resetAllFilters}
                        className="text-[11px] text-blue-400 hover:underline font-medium"
                      >
                        Reset
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowFiltersBar((s) => !s)}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        showFiltersBar
                          ? 'bg-blue-500/20 border-blue-500/40 text-blue-400'
                          : isLight
                            ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                            : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                      }`}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Filters</span>
                    </button>

                    {/* Sort dropdown + Asc/Desc */}
                    <div className="flex items-center">
                      <select
                        value={prefs.sortBy}
                        onChange={(e) => updatePrefs({ sortBy: e.target.value as LibrarySortField })}
                        aria-label="Sort library"
                        className={`px-2.5 py-1.5 rounded-l-xl border text-xs outline-none ${
                          isLight
                            ? 'bg-white border-slate-300 text-slate-800'
                            : 'bg-black/50 border-white/10 text-gray-200'
                        }`}
                      >
                        <option value="dateAdded">Date Added</option>
                        <option value="title">Title</option>
                        <option value="lastPlayed">Last Played</option>
                        <option value="playCount">Most Played</option>
                        <option value="duration">Duration</option>
                        <option value="fileSize">File Size</option>
                        <option value="resolution">Resolution</option>
                        <option value="lastModified">Last Modified</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          updatePrefs({
                            sortDirection: prefs.sortDirection === 'asc' ? 'desc' : 'asc'
                          })
                        }
                        className={`p-1.5 rounded-r-xl border border-l-0 transition-colors ${
                          isLight
                            ? 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
                            : 'bg-black/50 border-white/10 hover:bg-white/10 text-gray-300'
                        }`}
                        title={`Sort ${prefs.sortDirection === 'asc' ? 'ascending' : 'descending'}`}
                      >
                        {prefs.sortDirection === 'asc' ? (
                          <ArrowUp className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    {/* Multi-select toggle */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectMode((s) => !s);
                        setSelectedIds(new Set());
                      }}
                      className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 transition-colors ${
                        selectMode
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                          : isLight
                            ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                            : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
                      }`}
                      title="Bulk select videos"
                    >
                      <CheckSquare className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Select</span>
                    </button>

                    {/* 4 View Modes */}
                    <div className={`flex items-center p-0.5 rounded-xl border ${
                      isLight ? 'bg-slate-100 border-slate-200' : 'bg-black/50 border-white/10'
                    }`}>
                      {(
                        [
                          { id: 'grid', icon: LayoutGrid, title: 'Grid View' },
                          { id: 'compact', icon: List, title: 'Compact List View' },
                          { id: 'detailed', icon: Table2, title: 'Detailed List View' },
                          { id: 'poster', icon: ImageIcon, title: 'Poster View' }
                        ] as { id: LibraryViewMode; icon: React.ComponentType<{ className?: string }>; title: string }[]
                      ).map((vm) => {
                        const IconComp = vm.icon;
                        const active = prefs.viewMode === vm.id;
                        return (
                          <button
                            key={vm.id}
                            type="button"
                            onClick={() => updatePrefs({ viewMode: vm.id })}
                            className={`p-1.5 rounded-lg transition-colors ${
                              active
                                ? 'bg-blue-500 text-white shadow'
                                : isLight
                                  ? 'text-slate-600 hover:text-slate-900'
                                  : 'text-gray-400 hover:text-white'
                            }`}
                            title={vm.title}
                          >
                            <IconComp className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Expandable Multi-Filter Bar */}
                {showFiltersBar && (
                  <div className={`p-3 rounded-2xl border grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs ${cardBg}`}>
                    <select
                      value={filters.format}
                      onChange={(e) => {
                        setFilters((p) => ({ ...p, format: e.target.value }));
                        setPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300' : 'bg-black/50 border-white/10 text-gray-200'
                      }`}
                    >
                      <option value="all">All Formats</option>
                      {stats.formats.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {fmt.toUpperCase()}
                        </option>
                      ))}
                    </select>

                    <select
                      value={filters.resolution}
                      onChange={(e) => {
                        setFilters((p) => ({ ...p, resolution: e.target.value as ResolutionFilter }));
                        setPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300' : 'bg-black/50 border-white/10 text-gray-200'
                      }`}
                    >
                      <option value="all">All Resolutions</option>
                      <option value="4k">4K / UHD</option>
                      <option value="1080p">1080p Full HD</option>
                      <option value="720p">720p HD</option>
                      <option value="sd">SD</option>
                    </select>

                    <select
                      value={filters.duration}
                      onChange={(e) => {
                        setFilters((p) => ({ ...p, duration: e.target.value as DurationBucketFilter }));
                        setPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300' : 'bg-black/50 border-white/10 text-gray-200'
                      }`}
                    >
                      <option value="all">Any Duration</option>
                      <option value="short">Short (&lt; 5m)</option>
                      <option value="medium">Medium (5–30m)</option>
                      <option value="long">Long (30–90m)</option>
                      <option value="feature">Feature (&gt; 90m)</option>
                    </select>

                    <select
                      value={filters.watchStatus}
                      onChange={(e) => {
                        setFilters((p) => ({ ...p, watchStatus: e.target.value as WatchStatusFilter }));
                        setPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border outline-none ${
                        isLight ? 'bg-slate-50 border-slate-300' : 'bg-black/50 border-white/10 text-gray-200'
                      }`}
                    >
                      <option value="all">All Watch States</option>
                      <option value="unwatched">Unwatched</option>
                      <option value="partial">Partially Watched</option>
                      <option value="completed">Completed</option>
                    </select>

                    <label className="flex items-center gap-2 px-2 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={filters.favoritesOnly}
                        onChange={(e) => {
                          setFilters((p) => ({ ...p, favoritesOnly: e.target.checked }));
                          setPage(1);
                        }}
                        className="w-4 h-4 accent-emerald-500"
                      />
                      <span>Favorites Only</span>
                    </label>
                  </div>
                )}
              </div>

              {/* EMPTY FILTER RESULT */}
              {filteredVideos.length === 0 ? (
                <div className={`rounded-2xl border border-dashed p-12 text-center ${
                  isLight ? 'border-slate-300 bg-white' : 'border-white/10 bg-white/[0.02]'
                }`}>
                  <Search className={`w-8 h-8 mx-auto mb-2 ${subtleText}`} />
                  <h4 className="text-sm font-bold">No matching videos</h4>
                  <p className={`text-xs mt-1 ${subtleText}`}>
                    Try adjusting your search query or clearing active filters.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="mt-4 px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold"
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : prefs.viewMode === 'grid' ? (
                /* VIEW 1: GRID VIEW */
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3.5">
                  {pagedVideos.map((v) => renderCard(v, 'grid'))}
                </div>
              ) : prefs.viewMode === 'poster' ? (
                /* VIEW 4: POSTER VIEW */
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                  {pagedVideos.map((v) => renderCard(v, 'poster'))}
                </div>
              ) : prefs.viewMode === 'compact' ? (
                /* VIEW 2: COMPACT LIST VIEW */
                <div className="space-y-1.5">
                  {pagedVideos.map((v) => {
                    const isSelected = selectedIds.has(v.id);
                    const progress =
                      v.duration && v.duration > 0
                        ? Math.min(100, Math.round(((v.playbackPosition || 0) / v.duration) * 100))
                        : 0;
                    return (
                      <div
                        key={v.id}
                        onClick={() => (selectMode ? toggleSelect(v.id) : setDetailsVideoId(v.id))}
                        className={`group flex items-center gap-3 p-2 rounded-xl border cursor-pointer transition-colors ${cardBg} ${
                          isSelected ? 'ring-2 ring-emerald-400 border-emerald-400' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!selectMode) setSelectMode(true);
                            toggleSelect(v.id);
                          }}
                          className="shrink-0"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <Square className={`w-4 h-4 ${subtleText}`} />
                          )}
                        </button>
                        <MediaPosterImage
                          video={v}
                          loadThumbnail={loadThumbnail}
                          subscribeThumbnail={subscribeThumbnail}
                          theme={prefs.theme}
                          compact
                          className="w-16 h-10 rounded-lg shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold truncate">{v.title}</div>
                          {progress > 0 && (
                            <div className="w-28 h-1 rounded-full bg-white/10 mt-1 overflow-hidden">
                              <div
                                className={`h-full ${v.completed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          )}
                        </div>
                        <span className="hidden sm:inline text-[11px] font-mono-time uppercase font-bold text-emerald-400 w-12 text-center">
                          {v.fileExtension || '—'}
                        </span>
                        <span className={`hidden md:inline text-[11px] font-mono-time w-24 text-right ${subtleText}`}>
                          {v.resolution || '—'}
                        </span>
                        <span className={`text-[11px] font-mono-time w-16 text-right ${subtleText}`}>
                          {v.duration ? formatTime(v.duration, v.duration >= 3600) : '—'}
                        </span>
                        <span className={`hidden lg:inline text-[11px] font-mono-time w-24 text-right ${subtleText}`}>
                          {new Date(v.dateAdded).toLocaleDateString()}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(v.id);
                            }}
                            className="p-1.5 rounded-lg hover:bg-white/10"
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${
                                v.isFavorite ? 'text-emerald-400 fill-emerald-400' : subtleText
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlayLibraryVideo(v, progress > 2 && !v.completed);
                            }}
                            className="p-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500 text-blue-400 hover:text-white transition-colors"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* VIEW 3: DETAILED LIST VIEW (Sortable Columns) */
                <div className={`rounded-2xl border overflow-x-auto ${panelBg}`}>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className={`border-b text-[10px] uppercase tracking-wider ${
                        isLight ? 'bg-slate-100 border-slate-200 text-slate-600' : 'bg-white/5 border-white/10 text-gray-400'
                      }`}>
                        <th className="p-2.5 w-8" />
                        {(
                          [
                            { field: 'title', label: 'Title' },
                            { field: null, label: 'Format' },
                            { field: 'resolution', label: 'Resolution' },
                            { field: 'duration', label: 'Duration' },
                            { field: 'fileSize', label: 'Size' },
                            { field: 'playCount', label: 'Plays' },
                            { field: 'lastPlayed', label: 'Last Played' },
                            { field: 'dateAdded', label: 'Added' }
                          ] as Array<{ field: LibrarySortField | null; label: string }>
                        ).map((col) => (
                          <th
                            key={col.label}
                            onClick={() => col.field && handleSortHeader(col.field)}
                            className={`p-2.5 font-bold whitespace-nowrap ${
                              col.field ? 'cursor-pointer hover:text-blue-400 select-none' : ''
                            }`}
                          >
                            <span className="inline-flex items-center gap-1">
                              {col.label}
                              {col.field && prefs.sortBy === col.field ? (
                                prefs.sortDirection === 'asc' ? (
                                  <ArrowUp className="w-3 h-3 text-blue-400" />
                                ) : (
                                  <ArrowDown className="w-3 h-3 text-blue-400" />
                                )
                              ) : col.field ? (
                                <ArrowUpDown className="w-3 h-3 opacity-30" />
                              ) : null}
                            </span>
                          </th>
                        ))}
                        <th className="p-2.5 font-bold text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedVideos.map((v) => {
                        const isSelected = selectedIds.has(v.id);
                        const progress =
                          v.duration && v.duration > 0
                            ? Math.min(100, Math.round(((v.playbackPosition || 0) / v.duration) * 100))
                            : 0;
                        return (
                          <tr
                            key={v.id}
                            onClick={() => (selectMode ? toggleSelect(v.id) : setDetailsVideoId(v.id))}
                            className={`border-b cursor-pointer transition-colors ${
                              isLight
                                ? 'border-slate-100 hover:bg-blue-50/50'
                                : 'border-white/5 hover:bg-white/5'
                            } ${isSelected ? (isLight ? 'bg-emerald-50' : 'bg-emerald-500/10') : ''}`}
                          >
                            <td className="p-2.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!selectMode) setSelectMode(true);
                                  toggleSelect(v.id);
                                }}
                              >
                                {isSelected ? (
                                  <CheckSquare className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <Square className={`w-4 h-4 ${subtleText}`} />
                                )}
                              </button>
                            </td>
                            <td className="p-2.5 max-w-[260px]">
                              <div className="font-semibold truncate flex items-center gap-1.5">
                                {v.isFavorite && <Star className="w-3 h-3 text-emerald-400 fill-emerald-400 shrink-0" />}
                                <span className="truncate">{v.title}</span>
                                {v.isMissing && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold">
                                    Missing
                                  </span>
                                )}
                              </div>
                              <div className={`text-[10px] truncate ${subtleText}`}>{v.originalFilename}</div>
                            </td>
                            <td className="p-2.5 font-mono-time uppercase font-bold text-emerald-400">
                              {v.fileExtension || '—'}
                            </td>
                            <td className="p-2.5 font-mono-time whitespace-nowrap">{v.resolution || '—'}</td>
                            <td className="p-2.5 font-mono-time whitespace-nowrap">
                              {v.duration ? formatTime(v.duration, v.duration >= 3600) : '—'}
                            </td>
                            <td className="p-2.5 font-mono-time whitespace-nowrap">
                              {v.fileSize ? formatFileSize(v.fileSize) : '—'}
                            </td>
                            <td className="p-2.5 font-mono-time">{v.playCount || 0}</td>
                            <td className={`p-2.5 whitespace-nowrap ${subtleText}`}>
                              {formatRelativeDate(v.lastPlayed)}
                            </td>
                            <td className={`p-2.5 whitespace-nowrap ${subtleText}`}>
                              {new Date(v.dateAdded).toLocaleDateString()}
                            </td>
                            <td className="p-2.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPlayLibraryVideo(v, progress > 2 && !v.completed);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                Play
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* PAGINATION (supports thousands of library entries cleanly) */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-3 pb-16 text-xs">
                  <span className={subtleText}>
                    Showing {(safePage - 1) * prefs.pageSize + 1}–
                    {Math.min(safePage * prefs.pageSize, filteredVideos.length)} of{' '}
                    {filteredVideos.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className={`p-1.5 rounded-lg border disabled:opacity-40 ${
                        isLight ? 'border-slate-300 bg-white' : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="px-3 font-mono-time font-semibold">
                      {safePage} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      className={`p-1.5 rounded-lg border disabled:opacity-40 ${
                        isLight ? 'border-slate-300 bg-white' : 'border-white/10 bg-white/5'
                      }`}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* FLOATING BULK MANAGEMENT BAR */}
      {selectMode && selectedIds.size > 0 && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 max-w-[95vw] px-4 py-2.5 rounded-2xl bg-[#0b101b]/95 border border-blue-500/40 shadow-2xl backdrop-blur-xl flex flex-wrap items-center gap-2 text-xs text-white">
          <span className="font-bold text-emerald-400 mr-1">{selectedIds.size} selected</span>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set(filteredVideos.map((v) => v.id)))}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15"
          >
            All ({filteredVideos.length})
          </button>

          {collections.length > 0 && (
            <div className="flex items-center gap-1">
              <select
                value={bulkCollectionId}
                onChange={(e) => setBulkCollectionId(e.target.value)}
                className="px-2 py-1 rounded-lg bg-black/60 border border-white/15 text-xs outline-none"
              >
                <option value="">Collection...</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {bulkCollectionId && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const ids = Array.from(selectedIds);
                      bulkUpdateVideos(ids, (v) => ({
                        ...v,
                        collectionIds: Array.from(new Set([...(v.collectionIds || []), bulkCollectionId]))
                      }));
                    }}
                    className="px-2 py-1 rounded-lg bg-blue-500 hover:bg-blue-400 font-semibold"
                  >
                    + Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const ids = Array.from(selectedIds);
                      bulkUpdateVideos(ids, (v) => ({
                        ...v,
                        collectionIds: (v.collectionIds || []).filter((id) => id !== bulkCollectionId)
                      }));
                    }}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15"
                  >
                    - Remove
                  </button>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              bulkUpdateVideos(Array.from(selectedIds), (v) => ({ ...v, isFavorite: true }));
            }}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300"
          >
            Favorite
          </button>
          <button
            type="button"
            onClick={() => {
              bulkUpdateVideos(Array.from(selectedIds), (v) => ({ ...v, isFavorite: false }));
            }}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15"
          >
            Unfavorite
          </button>

          {showBulkCategory ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={bulkCategoryInput}
                onChange={(e) => setBulkCategoryInput(e.target.value)}
                placeholder="Category..."
                className="w-24 px-2 py-1 rounded-lg bg-black/60 border border-white/15 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  bulkUpdateVideos(Array.from(selectedIds), (v) => ({
                    ...v,
                    category: bulkCategoryInput.trim() || undefined
                  }));
                  setShowBulkCategory(false);
                  setBulkCategoryInput('');
                }}
                className="px-2 py-1 rounded-lg bg-blue-500 font-semibold"
              >
                Set
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowBulkCategory(true)}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15"
            >
              Category
            </button>
          )}

          <button
            type="button"
            onClick={() => bulkRegenerateThumbnails(Array.from(selectedIds))}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            Thumbs
          </button>

          <button
            type="button"
            onClick={() => {
              const ids = Array.from(selectedIds);
              setConfirmState({
                title: `Remove ${ids.length} Video${ids.length > 1 ? 's' : ''}?`,
                message: `Remove ${ids.length} selected video${ids.length > 1 ? 's' : ''} from your library? Original files on your computer will NOT be deleted.`,
                confirmLabel: 'Remove from Library',
                onConfirm: () => {
                  removeVideos(ids);
                  setSelectedIds(new Set());
                  setSelectMode(false);
                  setConfirmState(null);
                }
              });
            }}
            className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-300 font-semibold"
          >
            Remove
          </button>

          <button
            type="button"
            onClick={() => {
              setSelectMode(false);
              setSelectedIds(new Set());
            }}
            className="p-1 rounded-lg hover:bg-white/10"
            title="Cancel selection"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* MODALS */}
      <VideoDetailsModal
        video={detailsVideo}
        collections={collections}
        theme={prefs.theme}
        loadThumbnail={loadThumbnail}
        subscribeThumbnail={subscribeThumbnail}
        onClose={() => setDetailsVideoId(null)}
        onPlay={(v, resume) => onPlayLibraryVideo(v, resume)}
        onToggleFavorite={toggleFavorite}
        onResetProgress={resetProgress}
        onUpdate={updateVideo}
        onUploadPoster={uploadCustomPoster}
        onRegenerateThumbnail={regenerateThumbnail}
        onRelinkFile={relinkVideoFile}
        onRequestRemove={(v) =>
          setConfirmState({
            title: 'Remove Video from Library?',
            message: `Remove "${v.title}" from your library? Its original file on disk will never be deleted.`,
            confirmLabel: 'Remove',
            onConfirm: () => {
              removeVideos([v.id]);
              setDetailsVideoId(null);
              setConfirmState(null);
            }
          })
        }
      />

      <CollectionModal
        isOpen={isCollectionModalOpen}
        onClose={() => setIsCollectionModalOpen(false)}
        existingCollections={collections}
        editingCollection={editingCollection}
        onSave={saveCollection}
      />

      <AddOnlineVideoModal
        isOpen={isOnlineModalOpen}
        onClose={() => setIsOnlineModalOpen(false)}
        collections={collections}
        onAdd={async (payload) => {
          await addOnlineVideo(payload);
        }}
      />

      <DuplicateWarningModal match={duplicatePrompt} onResolve={resolveDuplicate} />

      <ImportExportModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
        videoCount={videos.length}
        collectionCount={collections.length}
        thumbnailCount={storageInfo.thumbnailCount}
        onExport={exportLibrary}
        onImport={importLibrary}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};
