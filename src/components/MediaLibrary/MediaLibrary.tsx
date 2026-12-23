import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  Home,
  Film,
  Tv,
  Sparkles,
  Play,
  FolderKanban,
  ListVideo,
  Heart,
  History,
  Folder,
  FolderPlus,
  FilePlus,
  Globe,
  Search,
  LayoutGrid,
  List,
  Table2,
  Image as ImageIcon,
  Clock,
  CheckCircle2,
  Info,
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
  HardDrive,
  Edit3,
  ChevronRight,
  ChevronLeft,
  FolderOpen,
  Settings as SettingsIcon,
  Sliders,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  EyeOff,
  ListPlus
} from 'lucide-react';
import {
  LibraryVideoRecord,
  LibraryCollection,
  LibraryFilters,
  LibrarySortField,
  LibraryViewMode,
  LibraryNavSection,
  ResolutionFilter,
  DurationBucketFilter,
  WatchStatusFilter,
  TVShowRecord
} from '../../types/library';
import { LibraryFolder } from '../../browser/types';
import { useLibraryManager } from '../../hooks/useLibraryManager';
import { formatTime } from '../../utils/formatTime';
import { formatFileSize } from '../../utils/fileHelpers';
import { getResolutionTier } from '../../utils/libraryMetadata';
import { MediaPosterImage } from './MediaPosterImage';
import { FeaturedHero, FeaturedItem } from './FeaturedHero';
import { TVShowsView } from './TVShowsView';
import { PlaylistsView } from './PlaylistsView';
import { LibrarySettingsView } from './LibrarySettingsView';
import { CollectionModal, COLLECTION_ICON_MAP } from './CollectionModal';
import {
  AddOnlineVideoModal,
  DuplicateWarningModal,
  ImportExportModal,
  ConfirmDialog
} from './AddMediaModals';
import { VideoDetailsModal } from './VideoDetailsModal';

export type LibraryManagerInstance = ReturnType<typeof useLibraryManager>;

export interface PlaybackQueueOptions {
  type?: 'show' | 'playlist';
  ids?: string[];
  shuffle?: boolean;
  repeat?: 'none' | 'all' | 'one';
  resume?: boolean;
}

interface MediaLibraryProps {
  library: LibraryManagerInstance;
  hasActivePlayer?: boolean;
  onReturnToPlayer?: () => void;
  onOpenSettings?: () => void;
  onPlayLibraryVideo: (
    video: LibraryVideoRecord,
    resume?: boolean,
    queue?: PlaybackQueueOptions
  ) => Promise<void>;
  onShowToast?: (text: string) => void;
}

const INITIAL_FILTERS: LibraryFilters = {
  search: '',
  mediaType: 'all',
  format: 'all',
  genre: 'all',
  releaseYear: 'all',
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

const CollectionBackdropThumb: React.FC<{
  col: LibraryCollection;
  loadThumbnail: (id: string) => Promise<string | null>;
  subscribeThumbnail: (id: string, cb: (url: string | null) => void) => () => void;
  fallbackIcon: React.ReactNode;
}> = ({ col, loadThumbnail, subscribeThumbnail, fallbackIcon }) => {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    const keys = [`backdrop:collection:${col.id}`, `collection:${col.id}`];
    const resolve = async () => {
      for (const k of keys) {
        const u = await loadThumbnail(k);
        if (u && active) {
          setSrc(u);
          return;
        }
      }
      if (active) setSrc(null);
    };
    resolve();
    const unsubs = keys.map((k) => subscribeThumbnail(k, () => resolve()));
    return () => {
      active = false;
      unsubs.forEach((u) => u());
    };
  }, [col.id, col.posterUpdatedAt, col.backdropUpdatedAt, loadThumbnail, subscribeThumbnail]);

  if (!src) {
    return (
      <div
        className="w-full h-full flex items-center justify-center"
        style={{
          background: `linear-gradient(135deg, ${col.color}44 0%, rgba(10,14,22,0.95) 100%)`
        }}
      >
        {fallbackIcon}
      </div>
    );
  }
  return <img src={src} alt={col.name} className="w-full h-full object-cover" loading="lazy" />;
};

export const MediaLibrary: React.FC<MediaLibraryProps> = ({
  library,
  hasActivePlayer = false,
  onReturnToPlayer,
  onOpenSettings,
  onPlayLibraryVideo,
  onShowToast
}) => {
  const {
    videos,
    tvShows,
    collections,
    playlists,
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
    saveArtwork,
    uploadArtwork,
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
    uploadCustomBackdrop,
    removeVideos,
    bulkUpdateVideos,
    bulkRegenerateThumbnails,
    saveCollection,
    deleteCollection,
    ensureShowForEpisode,
    updateTVShow,
    deleteTVShow,
    toggleFeatured,
    savePlaylist,
    deletePlaylist,
    addItemsToPlaylist,
    removeItemFromPlaylist,
    reorderPlaylistItems,
    removeFromContinueWatching,
    clearWatchHistory,
    addRecentSearch,
    clearRecentSearches,
    clearThumbnailCache,
    exportLibrary,
    importLibrary
  } = library;

  const [navSection, setNavSection] = useState<LibraryNavSection>('home');
  const [selectedShowId, setSelectedShowId] = useState<string | null>(null);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);
  const [filters, setFilters] = useState<LibraryFilters>(INITIAL_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showFiltersBar, setShowFiltersBar] = useState(false);
  const [page, setPage] = useState(1);

  // Selection / bulk mode
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkCategoryInput, setBulkCategoryInput] = useState('');
  const [showBulkCategory, setShowBulkCategory] = useState(false);
  const [bulkCollectionId, setBulkCollectionId] = useState('');
  const [bulkPlaylistId, setBulkPlaylistId] = useState('');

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
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const isLight = prefs.theme === 'light';
  const sidebarCollapsed = Boolean(prefs.sidebarCollapsed);

  // Debounce search input (200ms)
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((prev) => (prev.search === searchInput ? prev : { ...prev, search: searchInput }));
      setPage(1);
    }, 200);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Close search dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Keyboard shortcuts inside library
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
        } else if (searchFocused) {
          setSearchFocused(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectMode, searchFocused]);

  const detailsVideo = useMemo(
    () => (detailsVideoId ? videos.find((v) => v.id === detailsVideoId) || null : null),
    [detailsVideoId, videos]
  );

  // Derived lists & statistics (real data only)
  const movies = useMemo(() => videos.filter((v) => (v.mediaType || 'movie') === 'movie'), [videos]);
  const episodes = useMemo(() => videos.filter((v) => v.mediaType === 'episode'), [videos]);

  const stats = useMemo(() => {
    let totalDuration = 0;
    let continueCount = 0;
    let favCount = 0;
    let completedCount = 0;
    let missingCount = 0;
    const formats = new Set<string>();
    const genres = new Set<string>();
    const years = new Set<number>();
    const folderPaths = new Set<string>();

    for (const v of videos) {
      if (v.duration && isFinite(v.duration)) totalDuration += v.duration;
      if (v.isFavorite) favCount += 1;
      if (v.completed) completedCount += 1;
      if (v.isMissing) missingCount += 1;
      if (
        !v.hiddenFromContinue &&
        !v.completed &&
        (v.playbackPosition || 0) > 5 &&
        (!v.duration || v.playbackPosition / v.duration < 0.95)
      ) {
        continueCount += 1;
      }
      if (v.fileExtension) formats.add(v.fileExtension.toLowerCase());
      if (Array.isArray(v.genres)) v.genres.forEach((g) => genres.add(g));
      if (v.releaseYear) years.add(v.releaseYear);
      if (v.folderPath) folderPaths.add(v.folderPath);
      if (v.virtualFolder) folderPaths.add(v.virtualFolder);
    }

    return {
      totalVideos: videos.length,
      movieCount: movies.length,
      showCount: tvShows.length,
      episodeCount: episodes.length,
      totalDuration,
      continueCount,
      favCount,
      completedCount,
      missingCount,
      formats: Array.from(formats).sort(),
      genres: Array.from(genres).sort(),
      years: Array.from(years).sort((a, b) => b - a),
      folderPaths: Array.from(folderPaths).sort()
    };
  }, [videos, movies.length, tvShows.length, episodes.length]);

  // Featured hero items (pinned first, then recently added movies & shows)
  const featuredItems = useMemo<FeaturedItem[]>(() => {
    const pinned: FeaturedItem[] = [];
    for (const v of videos) {
      if (v.isFeatured) pinned.push({ kind: 'video', video: v });
    }
    for (const s of tvShows) {
      if (s.isFeatured) {
        pinned.push({
          kind: 'show',
          show: s,
          episodes: episodes.filter((e) => e.showId === s.id)
        });
      }
    }
    if (pinned.length > 0) return pinned.slice(0, 6);

    const recentMovies: FeaturedItem[] = [...movies]
      .sort((a, b) => (b.hasBackdrop ? 1 : 0) - (a.hasBackdrop ? 1 : 0) || b.dateAdded - a.dateAdded)
      .slice(0, 4)
      .map((video) => ({ kind: 'video', video }));

    const recentShows: FeaturedItem[] = [...tvShows]
      .sort((a, b) => (b.hasBackdrop ? 1 : 0) - (a.hasBackdrop ? 1 : 0) || b.dateAdded - a.dateAdded)
      .slice(0, 2)
      .map((show) => ({
        kind: 'show',
        show,
        episodes: episodes.filter((e) => e.showId === show.id)
      }));

    return [...recentMovies, ...recentShows].slice(0, 6);
  }, [videos, movies, tvShows, episodes]);

  // Home dashboard shelves
  const shelves = useMemo(() => {
    const continueWatching = videos
      .filter(
        (v) =>
          !v.hiddenFromContinue &&
          !v.completed &&
          (v.playbackPosition || 0) > 5 &&
          (!v.duration || v.playbackPosition / v.duration < 0.95)
      )
      .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
      .slice(0, 12);

    const recentMovies = [...movies].sort((a, b) => b.dateAdded - a.dateAdded).slice(0, 12);
    const recentShows = [...tvShows].sort((a, b) => b.dateAdded - a.dateAdded).slice(0, 12);
    const recentPlayed = videos
      .filter((v) => v.lastPlayed)
      .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
      .slice(0, 12);
    const mostWatched = videos
      .filter((v) => (v.playCount || 0) > 0)
      .sort((a, b) => (b.playCount || 0) - (a.playCount || 0))
      .slice(0, 12);
    const favorites = videos.filter((v) => v.isFavorite).slice(0, 12);
    const unwatched = videos
      .filter((v) => !v.completed && (v.playbackPosition || 0) <= 5)
      .sort((a, b) => b.dateAdded - a.dateAdded)
      .slice(0, 12);
    const completed = videos
      .filter((v) => v.completed)
      .sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0))
      .slice(0, 12);

    return {
      continueWatching,
      recentMovies,
      recentShows,
      recentPlayed,
      mostWatched,
      favorites,
      unwatched,
      completed
    };
  }, [videos, movies, tvShows]);

  // Global search suggestions
  const searchSuggestions = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (q.length < 1) return [];
    const results: Array<{
      id: string;
      label: string;
      sub: string;
      kind: 'movie' | 'episode' | 'show' | 'collection';
      action: () => void;
    }> = [];

    for (const s of tvShows) {
      if (s.title.toLowerCase().includes(q) || (s.genres || []).some((g) => g.toLowerCase().includes(q))) {
        results.push({
          id: `s-${s.id}`,
          label: s.title,
          sub: 'TV Show',
          kind: 'show',
          action: () => {
            setNavSection('shows');
            setSelectedShowId(s.id);
            setSearchFocused(false);
            addRecentSearch(searchInput);
          }
        });
      }
      if (results.length >= 6) break;
    }

    for (const v of videos) {
      const hay = `${v.title} ${v.originalFilename} ${v.director || ''} ${(v.cast || []).join(' ')} ${(v.genres || []).join(' ')}`.toLowerCase();
      if (hay.includes(q)) {
        results.push({
          id: `v-${v.id}`,
          label: v.title,
          sub: v.mediaType === 'episode' ? 'Episode' : v.releaseYear ? `Movie • ${v.releaseYear}` : 'Movie',
          kind: v.mediaType === 'episode' ? 'episode' : 'movie',
          action: () => {
            setDetailsVideoId(v.id);
            setSearchFocused(false);
            addRecentSearch(searchInput);
          }
        });
      }
      if (results.length >= 10) break;
    }

    for (const c of collections) {
      if (c.name.toLowerCase().includes(q)) {
        results.push({
          id: `c-${c.id}`,
          label: c.name,
          sub: 'Collection',
          kind: 'collection',
          action: () => {
            setNavSection('collections');
            setActiveCollectionId(c.id);
            setSearchFocused(false);
            addRecentSearch(searchInput);
          }
        });
      }
      if (results.length >= 12) break;
    }

    return results;
  }, [searchInput, videos, tvShows, collections, addRecentSearch]);

  // Filtered & sorted list for Movies / Recent Added / Continue / Favorites / Search results
  const filteredVideos = useMemo(() => {
    const q = filters.search.trim().toLowerCase();

    const matched = videos.filter((v) => {
      // Section scoping
      if (navSection === 'movies' && !q && (v.mediaType || 'movie') !== 'movie') return false;
      if (navSection === 'continue') {
        if (
          v.hiddenFromContinue ||
          v.completed ||
          (v.playbackPosition || 0) <= 5 ||
          (v.duration && v.playbackPosition / v.duration >= 0.95)
        ) {
          return false;
        }
      }
      if (navSection === 'favorites' && !v.isFavorite) return false;
      if (navSection === 'movies' || navSection === 'recentAdded') {
        if (filters.mediaType !== 'all' && (v.mediaType || 'movie') !== filters.mediaType) {
          return false;
        }
      }

      // Quick section filter overrides
      switch (filters.quickSection) {
        case 'continue':
          if (
            v.hiddenFromContinue ||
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
        case 'unwatched':
          if (v.completed || (v.playbackPosition || 0) > 5) return false;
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
      if (filters.genre !== 'all' && !(v.genres || []).includes(filters.genre)) {
        return false;
      }
      if (filters.releaseYear !== 'all' && String(v.releaseYear || '') !== filters.releaseYear) {
        return false;
      }
      if (filters.resolution !== 'all') {
        if (getResolutionTier(v.width, v.height) !== filters.resolution) return false;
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
        const hay = `${v.title} ${v.originalFilename} ${v.showTitle || ''} ${v.fileExtension} ${
          v.folderPath || ''
        } ${v.virtualFolder || ''} ${v.description || ''} ${v.category || ''} ${
          v.director || ''
        } ${(v.cast || []).join(' ')} ${(v.genres || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    const dir = prefs.sortDirection === 'asc' ? 1 : -1;
    matched.sort((a, b) => {
      switch (prefs.sortBy) {
        case 'title':
          return a.title.localeCompare(b.title) * dir;
        case 'releaseYear':
          return ((a.releaseYear || 0) - (b.releaseYear || 0)) * dir;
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
          return ((a.width || 0) * (a.height || 0) - (b.width || 0) * (b.height || 0)) * dir;
        case 'lastModified':
          return ((a.lastModified || 0) - (b.lastModified || 0)) * dir;
        default:
          return 0;
      }
    });

    return matched;
  }, [videos, navSection, filters, prefs.sortBy, prefs.sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredVideos.length / prefs.pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedVideos = useMemo(() => {
    const start = (safePage - 1) * prefs.pageSize;
    return filteredVideos.slice(start, start + prefs.pageSize);
  }, [filteredVideos, safePage, prefs.pageSize]);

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

  const navigateTo = (section: LibraryNavSection, quickPatch?: Partial<LibraryFilters>) => {
    setNavSection(section);
    setSelectedShowId(null);
    setActiveCollectionId(null);
    setFilters({ ...INITIAL_FILTERS, ...quickPatch });
    setPage(1);
  };

  const handleAddFilesInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || list.length === 0) return;
    await addLocalFiles(Array.from(list).map((file) => ({ file })));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Theme helper classes
  const surfaceBg = isLight ? 'bg-slate-50 text-slate-900' : 'bg-[#050505] text-white';
  const panelBg = isLight
    ? 'bg-white border-slate-200'
    : 'bg-[#0b0e14]/95 border-white/10 backdrop-blur-xl';
  const cardBg = isLight
    ? 'bg-white border-slate-200 hover:border-blue-400 hover:shadow-md'
    : 'bg-[#0d1119]/90 border-white/10 hover:border-blue-500/50 hover:shadow-lg hover:shadow-blue-500/10';
  const subtleText = isLight ? 'text-slate-500' : 'text-gray-400';

  const navItems: Array<{
    id: LibraryNavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'movies', label: 'Movies', icon: Film, badge: stats.movieCount },
    { id: 'shows', label: 'TV Shows', icon: Tv, badge: stats.showCount },
    { id: 'recentAdded', label: 'Recently Added', icon: Sparkles },
    { id: 'continue', label: 'Continue Watching', icon: Play, badge: stats.continueCount || undefined },
    { id: 'collections', label: 'Collections', icon: FolderKanban, badge: collections.length || undefined },
    { id: 'playlists', label: 'Playlists', icon: ListVideo, badge: playlists.length || undefined },
    { id: 'favorites', label: 'Favorites', icon: Heart, badge: stats.favCount || undefined },
    { id: 'history', label: 'Watch History', icon: History },
    { id: 'folders', label: 'Folders', icon: Folder, badge: folders.length || undefined },
    { id: 'settings', label: 'Library Settings', icon: Sliders }
  ];

  // Shared Video Card renderer
  const renderCard = (video: LibraryVideoRecord, variant: 'grid' | 'poster' | 'shelf') => {
    const progress =
      video.duration && video.duration > 0
        ? Math.min(100, Math.round(((video.playbackPosition || 0) / video.duration) * 100))
        : 0;
    const isSelected = selectedIds.has(video.id);
    const isPoster = variant === 'poster';
    const remainingSec =
      video.duration && video.playbackPosition ? Math.max(0, video.duration - video.playbackPosition) : 0;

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
        <div className={`relative ${isPoster ? 'aspect-[2/3]' : 'aspect-video'} w-full overflow-hidden`}>
          <MediaPosterImage
            video={video}
            loadThumbnail={loadThumbnail}
            subscribeThumbnail={subscribeThumbnail}
            theme={prefs.theme}
            className="w-full h-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25 pointer-events-none" />

          {/* Checkbox & Badges */}
          <div className="absolute top-2 left-2 flex items-center gap-1.5 z-10">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (!selectMode) setSelectMode(true);
                toggleSelect(video.id);
              }}
              className={`p-1 rounded-lg backdrop-blur-md transition-opacity ${
                selectMode || isSelected
                  ? 'opacity-100 bg-black/70'
                  : 'opacity-0 group-hover:opacity-100 bg-black/60'
              }`}
              aria-label="Select item"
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
            {video.mediaType === 'episode' && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/90 text-white font-mono-time">
                S{String(video.seasonNumber || 1).padStart(2, '0')}E
                {String(video.episodeNumber || 1).padStart(2, '0')}
              </span>
            )}
          </div>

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

          {!selectMode && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPlayLibraryVideo(video, progress > 2 && !video.completed);
              }}
              className="absolute inset-0 m-auto w-11 h-11 rounded-full bg-blue-500/90 hover:bg-blue-400 text-white shadow-xl flex items-center justify-center opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-100 transition-all z-10"
              title={progress > 2 && !video.completed ? 'Resume playback' : 'Play'}
            >
              <Play className="w-5 h-5 fill-current ml-0.5" />
            </button>
          )}

          {video.duration ? (
            <span className="absolute bottom-2.5 right-2 px-1.5 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-mono-time font-semibold">
              {progress > 2 && !video.completed && remainingSec > 0
                ? `${formatTime(remainingSec)} left`
                : formatTime(video.duration, video.duration >= 3600)}
            </span>
          ) : null}

          {isPoster && (
            <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/95 via-black/75 to-transparent">
              <div className="text-xs font-bold text-white truncate">{video.title}</div>
              <div className="flex items-center gap-2 text-[10px] text-gray-300 font-mono-time mt-0.5">
                {video.releaseYear && <span>{video.releaseYear}</span>}
                <span className="uppercase">{video.fileExtension || 'VID'}</span>
              </div>
            </div>
          )}

          {progress > 0 && (
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
              <div
                className={`h-full ${video.completed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>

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
                title="Details"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className={`flex items-center flex-wrap gap-x-2 gap-y-0.5 text-[10px] font-mono-time ${subtleText}`}>
              <span className="uppercase font-bold text-emerald-400">
                {video.fileExtension || (video.sourceType === 'online' ? 'URL' : 'VID')}
              </span>
              {video.releaseYear && <span>{video.releaseYear}</span>}
              {video.resolution && <span>{video.resolution}</span>}
              {video.completed && <span className="text-emerald-400 font-semibold font-sans">Watched</span>}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Horizontal Shelf helper
  const renderShelf = (
    title: string,
    items: LibraryVideoRecord[],
    onViewAll?: () => void,
    emptyHide = true
  ) => {
    if (emptyHide && items.length === 0) return null;
    return (
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-bold tracking-tight">{title}</h3>
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-0.5"
            >
              <span>View All</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <div className="flex gap-3.5 overflow-x-auto pb-2 snap-x">
          {items.map((v) => renderCard(v, 'shelf'))}
        </div>
      </section>
    );
  };

  // TV Show Shelf on Home
  const renderShowsShelf = (showsList: TVShowRecord[]) => {
    if (showsList.length === 0) return null;
    return (
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-bold tracking-tight">Recently Added TV Shows</h3>
          <button
            type="button"
            onClick={() => navigateTo('shows')}
            className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-0.5"
          >
            <span>View All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex gap-3.5 overflow-x-auto pb-2">
          {showsList.map((show) => {
            const eps = episodes.filter((e) => e.showId === show.id);
            const firstEp = eps[0];
            return (
              <div
                key={show.id}
                onClick={() => {
                  setNavSection('shows');
                  setSelectedShowId(show.id);
                }}
                className={`group w-[170px] shrink-0 rounded-2xl border overflow-hidden cursor-pointer transition-all ${cardBg}`}
              >
                <div className="relative aspect-[2/3] w-full bg-[#0a0f18]">
                  <CollectionBackdropThumb
                    col={{
                      id: show.id,
                      name: show.title,
                      color: '#3B82F6',
                      icon: 'tv',
                      dateCreated: show.dateAdded
                    }}
                    loadThumbnail={async () => {
                      return (
                        (await loadThumbnail(`show:${show.id}`)) ||
                        (firstEp ? await loadThumbnail(firstEp.id) : null)
                      );
                    }}
                    subscribeThumbnail={subscribeThumbnail}
                    fallbackIcon={<Tv className="w-9 h-9 text-blue-400/70" />}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-2.5">
                    <div className="text-xs font-bold text-white truncate">{show.title}</div>
                    <div className="text-[10px] text-gray-300 font-mono-time">
                      {eps.length} Episode{eps.length === 1 ? '' : 's'}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  // Show browse controls (Movies / Recent Added / Continue / Favorites / Search)
  const isSearchActive = filters.search.trim().length > 0;
  const showBrowseGrid =
    isSearchActive ||
    navSection === 'movies' ||
    navSection === 'recentAdded' ||
    navSection === 'continue' ||
    navSection === 'favorites';

  const browseHeading = isSearchActive
    ? `Search results for "${filters.search.trim()}"`
    : navSection === 'movies'
      ? 'Movies'
      : navSection === 'recentAdded'
        ? 'Recently Added'
        : navSection === 'continue'
          ? 'Continue Watching'
          : navSection === 'favorites'
            ? 'Favorites'
            : 'Library';

  return (
    <div className={`w-full h-screen flex flex-col overflow-hidden ${surfaceBg}`}>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="video/*,.mkv,.mp4,.webm,.mov,.avi,.m4v,.mpeg,.mpg,.ogv,.ts,.m2ts,.mts,.vob,.flv,.wmv,.3gp,.divx,.asf"
        className="hidden"
        onChange={handleAddFilesInput}
      />

      {/* TOP BAR */}
      <header className={`shrink-0 border-b px-3 sm:px-4 py-2.5 flex items-center gap-2.5 z-30 ${panelBg}`}>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => updatePrefs({ sidebarCollapsed: !sidebarCollapsed })}
            className={`p-2 rounded-xl border transition-colors ${
              isLight
                ? 'border-slate-200 hover:bg-slate-100 text-slate-700'
                : 'border-white/10 hover:bg-white/10 text-gray-300'
            }`}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4 text-blue-400" />
            ) : (
              <PanelLeftClose className="w-4 h-4 text-blue-400" />
            )}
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

          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="hidden md:flex items-center gap-2 text-left"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center shadow">
              <Film className="w-4 h-4 text-white" />
            </div>
            <span className="text-sm font-bold tracking-wide">Cine Library</span>
          </button>
        </div>

        {/* Global Smart Search with Suggestions & Recent Searches */}
        <div ref={searchBoxRef} className="flex-1 max-w-xl relative">
          <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${subtleText}`} />
          <input
            ref={searchInputRef}
            type="text"
            value={searchInput}
            onFocus={() => setSearchFocused(true)}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && searchInput.trim()) {
                addRecentSearch(searchInput);
                setSearchFocused(false);
              }
            }}
            placeholder="Search movies, shows, episodes, genres, cast... (/)"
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

          {searchFocused && (searchSuggestions.length > 0 || (prefs.recentSearches?.length || 0) > 0) && (
            <div
              className={`absolute left-0 right-0 top-full mt-1.5 rounded-2xl border shadow-2xl overflow-hidden z-50 ${
                isLight ? 'bg-white border-slate-200' : 'bg-[#0d1119] border-white/15'
              }`}
            >
              {searchSuggestions.length > 0 ? (
                <div className="p-1.5">
                  <div className={`px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${subtleText}`}>
                    Suggestions
                  </div>
                  {searchSuggestions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={s.action}
                      className={`w-full px-2.5 py-2 rounded-xl flex items-center justify-between gap-2 text-xs text-left transition-colors ${
                        isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                      }`}
                    >
                      <span className="font-semibold truncate">{s.label}</span>
                      <span className={`text-[10px] shrink-0 ${subtleText}`}>{s.sub}</span>
                    </button>
                  ))}
                </div>
              ) : (prefs.recentSearches?.length || 0) > 0 ? (
                <div className="p-1.5">
                  <div className="px-2.5 py-1 flex items-center justify-between">
                    <span className={`text-[10px] font-bold uppercase tracking-wider ${subtleText}`}>
                      Recent Searches
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-[10px] text-blue-400 hover:text-blue-300"
                    >
                      Clear
                    </button>
                  </div>
                  {prefs.recentSearches.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setSearchInput(q);
                        setSearchFocused(false);
                      }}
                      className={`w-full px-2.5 py-1.5 rounded-xl flex items-center gap-2 text-xs text-left ${
                        isLight ? 'hover:bg-slate-100' : 'hover:bg-white/10'
                      }`}
                    >
                      <Clock className="w-3.5 h-3.5 text-gray-500" />
                      <span className="truncate">{q}</span>
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-blue-500/20"
            title="Add video files"
          >
            <FilePlus className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Add Videos</span>
          </button>

          <button
            type="button"
            onClick={addFolder}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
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
            className={`p-2 rounded-xl border ${
              isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
            }`}
            title="Add online video URL"
          >
            <Globe className="w-4 h-4 text-blue-400" />
          </button>

          <button
            type="button"
            onClick={() => setIsBackupModalOpen(true)}
            className={`p-2 rounded-xl border ${
              isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
            }`}
            title="Import / Export Backup"
          >
            <Download className="w-4 h-4 text-emerald-400" />
          </button>

          <button
            type="button"
            onClick={() => updatePrefs({ theme: isLight ? 'dark' : 'light' })}
            className={`p-2 rounded-xl border ${
              isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
            }`}
            title={`Switch to ${isLight ? 'dark' : 'light'} theme`}
          >
            {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-300" />}
          </button>

          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className={`p-2 rounded-xl border ${
                isLight ? 'bg-white border-slate-300 text-slate-700' : 'bg-white/5 border-white/10 text-gray-300 hover:bg-white/10'
              }`}
              title="Player Settings"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Active Folder Scan Banner */}
      {scanProgress?.active && (
        <div className="shrink-0 px-4 py-2 bg-blue-600/20 border-b border-blue-500/30 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <RefreshCw className="w-4 h-4 text-blue-400 animate-spin shrink-0" />
            <span className="font-semibold text-blue-200 truncate">
              Scanning &ldquo;{scanProgress.folderName}&rdquo; — {scanProgress.scannedCount} files checked
            </span>
          </div>
          <button
            type="button"
            onClick={cancelScan}
            className="px-3 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-300 font-semibold"
          >
            Cancel Scan
          </button>
        </div>
      )}

      {/* Storage Error Banner */}
      {storageError && (
        <div className="shrink-0 px-4 py-2 bg-amber-500/15 border-b border-amber-500/30 flex items-center justify-between gap-3 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{storageError}</span>
          </div>
          <div className="flex items-center gap-2">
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
            <button type="button" onClick={() => setStorageError(null)} className="p-1">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* BODY: Persistent Collapsible Sidebar + Main View */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <aside
          className={`shrink-0 border-r flex flex-col overflow-y-auto transition-all duration-200 ${panelBg} ${
            sidebarCollapsed ? 'w-16 p-2' : 'w-56 p-3'
          }`}
        >
          <nav className="space-y-1 flex-1">
            {navItems.map((item) => {
              const IconComp = item.icon;
              const active = navSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => navigateTo(item.id)}
                  className={`w-full flex items-center ${
                    sidebarCollapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-2.5 py-2'
                  } rounded-xl text-xs transition-colors ${
                    active
                      ? isLight
                        ? 'bg-blue-50 text-blue-700 font-bold'
                        : 'bg-blue-500/20 text-blue-300 font-bold'
                      : isLight
                        ? 'text-slate-700 hover:bg-slate-100'
                        : 'text-gray-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <IconComp className={`w-4 h-4 shrink-0 ${active ? 'text-blue-400' : ''}`} />
                    {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!sidebarCollapsed && item.badge !== undefined && item.badge > 0 && (
                    <span className={`text-[10px] font-mono-time ${subtleText}`}>{item.badge}</span>
                  )}
                </button>
              );
            })}
          </nav>

          {!sidebarCollapsed && (
            <div className={`pt-3 mt-3 border-t text-[11px] space-y-1.5 ${isLight ? 'border-slate-200' : 'border-white/10'}`}>
              <div className="flex items-center justify-between">
                <span className={subtleText}>Total Library</span>
                <span className="font-mono-time font-semibold">{formatTotalDuration(stats.totalDuration)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className={subtleText}>Artwork Cache</span>
                <span className="font-mono-time font-semibold">
                  {formatFileSize(storageInfo.thumbnailBytes)}
                </span>
              </div>
            </div>
          )}
        </aside>

        {/* MAIN CONTENT */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl overflow-hidden border animate-pulse ${
                    isLight ? 'bg-slate-200/70 border-slate-200' : 'bg-white/5 border-white/5'
                  }`}
                >
                  <div className="aspect-video w-full bg-white/5" />
                  <div className="p-3 space-y-2">
                    <div className="h-3 bg-white/10 rounded w-3/4" />
                    <div className="h-2 bg-white/10 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : videos.length === 0 && navSection !== 'settings' && navSection !== 'playlists' && navSection !== 'folders' ? (
            <div className="py-20 flex flex-col items-center text-center space-y-4 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-blue-500/20 to-emerald-500/20 border border-white/10 flex items-center justify-center">
                <Film className="w-8 h-8 text-blue-400" />
              </div>
              <h2 className="text-xl font-bold">Your Media Center is Empty</h2>
              <p className={`text-xs leading-relaxed ${subtleText}`}>
                Add local movies, TV show folders, or online video URLs to build your personal Cine Media Player library. Your files stay on your device and are never uploaded.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-blue-500/25"
                >
                  <FilePlus className="w-4 h-4" />
                  <span>Add Videos</span>
                </button>
                <button
                  type="button"
                  onClick={addFolder}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1.5"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Scan Folder</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsOnlineModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold flex items-center gap-1.5"
                >
                  <Globe className="w-4 h-4 text-blue-400" />
                  <span>Add URL</span>
                </button>
              </div>
            </div>
          ) : navSection === 'home' && !isSearchActive ? (
            /* ==================== HOME DASHBOARD ==================== */
            <div className="space-y-7">
              <FeaturedHero
                items={featuredItems}
                theme={prefs.theme}
                loadThumbnail={loadThumbnail}
                subscribeThumbnail={subscribeThumbnail}
                onPlayVideo={(v, resume) => onPlayLibraryVideo(v, resume)}
                onOpenVideoDetails={(v) => setDetailsVideoId(v.id)}
                onOpenShow={(id) => {
                  setNavSection('shows');
                  setSelectedShowId(id);
                }}
                onToggleFavoriteVideo={toggleFavorite}
                onToggleFavoriteShow={(show) => updateTVShow(show.id, { isFavorite: !show.isFavorite })}
              />

              {/* Compact Stats Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'Movies', value: stats.movieCount, accent: 'text-blue-400' },
                  { label: 'TV Shows', value: stats.showCount, accent: 'text-emerald-400' },
                  { label: 'Library Runtime', value: formatTotalDuration(stats.totalDuration), accent: 'text-blue-300' },
                  { label: 'Favorites', value: stats.favCount, accent: 'text-emerald-300' }
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className={`px-4 py-3 rounded-2xl border ${
                      isLight ? 'bg-white border-slate-200' : 'bg-[#0b0e14]/80 border-white/10'
                    }`}
                  >
                    <div className={`text-[10px] uppercase tracking-wider font-bold ${subtleText}`}>
                      {stat.label}
                    </div>
                    <div className={`text-xl font-extrabold font-mono-time mt-0.5 ${stat.accent}`}>
                      {stat.value}
                    </div>
                  </div>
                ))}
              </div>

              {renderShelf('Continue Watching', shelves.continueWatching, () => navigateTo('continue'))}
              {renderShelf('Recently Added Movies', shelves.recentMovies, () => navigateTo('movies'))}
              {renderShowsShelf(shelves.recentShows)}
              {renderShelf('Recently Played', shelves.recentPlayed, () =>
                navigateTo('recentAdded', { quickSection: 'recentPlayed' })
              )}
              {renderShelf('Most Watched', shelves.mostWatched, () =>
                navigateTo('recentAdded', { quickSection: 'mostPlayed' })
              )}
              {renderShelf('Favorites', shelves.favorites, () => navigateTo('favorites'))}
              {renderShelf('Unwatched', shelves.unwatched, () =>
                navigateTo('movies', { quickSection: 'unwatched' })
              )}
              {renderShelf('Recently Completed', shelves.completed, () =>
                navigateTo('recentAdded', { quickSection: 'completed' })
              )}

              {/* Custom Collections Shelf */}
              {collections.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm sm:text-base font-bold tracking-tight">Custom Collections</h3>
                    <button
                      type="button"
                      onClick={() => navigateTo('collections')}
                      className="text-xs font-semibold text-blue-400 hover:text-blue-300 flex items-center gap-0.5"
                    >
                      <span>View All</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex gap-3.5 overflow-x-auto pb-2">
                    {collections.map((col) => {
                      const IconComp = COLLECTION_ICON_MAP[col.icon] || Folder;
                      const count = videos.filter((v) => (v.collectionIds || []).includes(col.id)).length;
                      return (
                        <div
                          key={col.id}
                          onClick={() => {
                            setNavSection('collections');
                            setActiveCollectionId(col.id);
                          }}
                          className={`w-[220px] shrink-0 rounded-2xl border overflow-hidden cursor-pointer transition-all ${cardBg}`}
                        >
                          <div className="relative h-28 w-full">
                            <CollectionBackdropThumb
                              col={col}
                              loadThumbnail={loadThumbnail}
                              subscribeThumbnail={subscribeThumbnail}
                              fallbackIcon={<IconComp className="w-8 h-8" style={{ color: col.color }} />}
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                            <div className="absolute bottom-2.5 left-3 right-3">
                              <div className="text-xs font-bold text-white truncate">{col.name}</div>
                              <div className="text-[10px] text-gray-300 font-mono-time">
                                {count} item{count === 1 ? '' : 's'}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          ) : navSection === 'shows' && !isSearchActive ? (
            /* ==================== TV SHOWS ==================== */
            <TVShowsView
              shows={tvShows}
              videos={videos}
              playlists={playlists}
              theme={prefs.theme}
              selectedShowId={selectedShowId}
              onSelectShow={setSelectedShowId}
              onlineMetadataEnabled={prefs.onlineMetadataEnabled}
              metadataProvider={prefs.metadataProvider}
              loadThumbnail={loadThumbnail}
              subscribeThumbnail={subscribeThumbnail}
              onPlayEpisode={(ep, resume, queueIds) =>
                onPlayLibraryVideo(ep, resume, { type: 'show', ids: queueIds })
              }
              onOpenEpisodeDetails={(ep) => setDetailsVideoId(ep.id)}
              onUpdateVideo={updateVideo}
              onUpdateShow={updateTVShow}
              onDeleteShow={deleteTVShow}
              onUploadArtwork={uploadArtwork}
              onSaveArtwork={saveArtwork}
              onToggleFeaturedShow={(id) => toggleFeatured(id, 'show')}
              onAddEpisodeToPlaylist={(plId, vidId) => addItemsToPlaylist(plId, [vidId])}
              onShowToast={onShowToast}
            />
          ) : navSection === 'collections' && !isSearchActive ? (
            /* ==================== COLLECTIONS ==================== */
            <div className="space-y-5">
              {activeCollectionId ? (() => {
                const col = collections.find((c) => c.id === activeCollectionId);
                if (!col) return null;
                const rawItems = videos.filter((v) => (v.collectionIds || []).includes(col.id));
                const order = col.itemOrder || [];
                const colVideos = [...rawItems].sort((a, b) => {
                  const ai = order.indexOf(a.id);
                  const bi = order.indexOf(b.id);
                  if (ai === -1 && bi === -1) return a.title.localeCompare(b.title);
                  if (ai === -1) return 1;
                  if (bi === -1) return -1;
                  return ai - bi;
                });

                const moveItem = (idx: number, delta: number) => {
                  const target = idx + delta;
                  if (target < 0 || target >= colVideos.length) return;
                  const ids = colVideos.map((v) => v.id);
                  const [moved] = ids.splice(idx, 1);
                  ids.splice(target, 0, moved);
                  saveCollection({ ...col, itemOrder: ids });
                };

                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setActiveCollectionId(null)}
                          className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>
                        <div>
                          <h2 className="text-lg font-bold">{col.name}</h2>
                          {col.description && <p className={`text-xs ${subtleText}`}>{col.description}</p>}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCollection(col);
                            setIsCollectionModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold flex items-center gap-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              title: 'Delete Collection?',
                              message: `Delete "${col.name}"? Videos inside will remain safe in your library.`,
                              confirmLabel: 'Delete Collection',
                              onConfirm: () => {
                                deleteCollection(col.id);
                                setActiveCollectionId(null);
                                setConfirmState(null);
                              }
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold"
                        >
                          Delete
                        </button>
                      </div>
                    </div>

                    {colVideos.length === 0 ? (
                      <div className={`py-14 text-center text-xs rounded-2xl border border-dashed ${isLight ? 'border-slate-300' : 'border-white/10'} ${subtleText}`}>
                        No items in this collection yet. Assign movies or episodes from their details modal or via Bulk Select.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {colVideos.map((v, idx) => (
                          <div key={v.id} className="space-y-1.5">
                            {renderCard(v, 'grid')}
                            <div className="flex items-center justify-between px-1 text-[10px]">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveItem(idx, -1)}
                                  className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === colVideos.length - 1}
                                  onClick={() => moveItem(idx, 1)}
                                  className="px-1.5 py-0.5 rounded bg-white/5 hover:bg-white/10 disabled:opacity-30"
                                >
                                  ↓
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  updateVideo(v.id, {
                                    collectionIds: (v.collectionIds || []).filter((id) => id !== col.id)
                                  })
                                }
                                className="text-red-400 hover:text-red-300"
                              >
                                Remove from collection
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })() : (
                <>
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-lg font-bold">Collections</h2>
                      <p className={`text-xs ${subtleText}`}>Curated groups of movies &amp; TV shows</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCollection(null);
                        setIsCollectionModalOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Collection</span>
                    </button>
                  </div>

                  {collections.length === 0 ? (
                    <div className={`py-16 text-center rounded-3xl border border-dashed space-y-2 ${isLight ? 'border-slate-300' : 'border-white/10'}`}>
                      <FolderKanban className="w-10 h-10 text-blue-400/70 mx-auto" />
                      <h3 className="text-sm font-bold">No Collections Yet</h3>
                      <p className={`text-xs ${subtleText}`}>
                        Create collections like &ldquo;Sci-Fi&rdquo;, &ldquo;Documentaries&rdquo;, or &ldquo;Watchlist&rdquo;.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {collections.map((col) => {
                        const IconComp = COLLECTION_ICON_MAP[col.icon] || Folder;
                        const count = videos.filter((v) => (v.collectionIds || []).includes(col.id)).length;
                        return (
                          <div
                            key={col.id}
                            onClick={() => setActiveCollectionId(col.id)}
                            className={`group rounded-2xl border overflow-hidden cursor-pointer transition-all ${cardBg}`}
                          >
                            <div className="relative h-36 w-full">
                              <CollectionBackdropThumb
                                col={col}
                                loadThumbnail={loadThumbnail}
                                subscribeThumbnail={subscribeThumbnail}
                                fallbackIcon={<IconComp className="w-10 h-10" style={{ color: col.color }} />}
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                              <div className="absolute bottom-3 left-3.5 right-3.5">
                                <h3 className="text-sm font-bold text-white truncate">{col.name}</h3>
                                {col.description && (
                                  <p className="text-[11px] text-gray-300 truncate">{col.description}</p>
                                )}
                                <div className="text-[10px] font-mono-time text-blue-300 mt-1">
                                  {count} item{count === 1 ? '' : 's'}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          ) : navSection === 'playlists' && !isSearchActive ? (
            /* ==================== PLAYLISTS ==================== */
            <PlaylistsView
              playlists={playlists}
              videos={videos}
              theme={prefs.theme}
              loadThumbnail={loadThumbnail}
              subscribeThumbnail={subscribeThumbnail}
              onSavePlaylist={savePlaylist}
              onDeletePlaylist={deletePlaylist}
              onRemoveItem={removeItemFromPlaylist}
              onReorderItems={reorderPlaylistItems}
              onPlayQueue={(video, queueIds, opts) =>
                onPlayLibraryVideo(video, opts?.resume, {
                  type: 'playlist',
                  ids: queueIds,
                  shuffle: opts?.shuffle,
                  repeat: opts?.repeat
                })
              }
            />
          ) : navSection === 'history' && !isSearchActive ? (
            /* ==================== WATCH HISTORY ==================== */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Watch History</h2>
                  <p className={`text-xs ${subtleText}`}>
                    Track playback progress, resume watching, or reset history
                  </p>
                </div>
                {shelves.recentPlayed.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: 'Clear Watch History?',
                        message:
                          'This resets last-played timestamps and playback progress across your library. Your videos and collections will be preserved.',
                        confirmLabel: 'Clear History',
                        onConfirm: () => {
                          clearWatchHistory();
                          setConfirmState(null);
                        }
                      })
                    }
                    className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold"
                  >
                    Clear History
                  </button>
                )}
              </div>

              {shelves.recentPlayed.length === 0 ? (
                <div className={`py-16 text-center text-xs ${subtleText}`}>
                  No watch history yet. Play a movie or episode to track progress here.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {shelves.recentPlayed.map((v) => {
                    const pct =
                      v.duration && v.duration > 0
                        ? Math.min(100, Math.round(((v.playbackPosition || 0) / v.duration) * 100))
                        : 0;
                    const rem =
                      v.duration && v.playbackPosition
                        ? Math.max(0, v.duration - v.playbackPosition)
                        : 0;
                    return (
                      <div
                        key={v.id}
                        className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center gap-3 ${cardBg}`}
                      >
                        <div className="w-full sm:w-36 aspect-video rounded-xl overflow-hidden shrink-0">
                          <MediaPosterImage
                            video={v}
                            loadThumbnail={loadThumbnail}
                            subscribeThumbnail={subscribeThumbnail}
                            theme={prefs.theme}
                            compact
                            className="w-full h-full"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="text-sm font-bold truncate">{v.title}</div>
                          <div className={`text-[11px] font-mono-time ${subtleText}`}>
                            Last played {formatRelativeDate(v.lastPlayed)}
                            {v.completed
                              ? ' • Completed'
                              : rem > 0
                                ? ` • ${formatTime(rem)} remaining`
                                : ''}
                          </div>
                          <div className="w-full max-w-xs h-1.5 rounded-full bg-white/15 overflow-hidden">
                            <div
                              className={`h-full ${v.completed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPlayLibraryVideo(v, !v.completed && pct > 2)}
                            className="px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-[11px] font-bold flex items-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-current" />
                            {!v.completed && pct > 2 ? 'Resume' : 'Play'}
                          </button>
                          <button
                            type="button"
                            onClick={() => resetProgress(v.id)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10"
                            title="Reset progress"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                          {!v.hiddenFromContinue && !v.completed && (
                            <button
                              type="button"
                              onClick={() => removeFromContinueWatching(v.id)}
                              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10"
                              title="Hide from Continue Watching"
                            >
                              <EyeOff className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : navSection === 'folders' && !isSearchActive ? (
            /* ==================== FOLDERS ==================== */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">Indexed Folders</h2>
                  <p className={`text-xs ${subtleText}`}>
                    Rescan folders for new media or relink missing files
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addFolder}
                  className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <FolderPlus className="w-4 h-4" />
                  <span>Add Folder</span>
                </button>
              </div>

              {folders.length === 0 ? (
                <div className={`py-16 text-center rounded-3xl border border-dashed space-y-2 ${isLight ? 'border-slate-300' : 'border-white/10'}`}>
                  <FolderOpen className="w-10 h-10 text-emerald-400/70 mx-auto" />
                  <h3 className="text-sm font-bold">No Folders Indexed</h3>
                  <p className={`text-xs ${subtleText}`}>
                    Click &ldquo;Add Folder&rdquo; to recursively scan local movies and TV series.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {folders.map((folder: LibraryFolder) => {
                    const count = videos.filter((v) => v.folderId === folder.id).length;
                    const missing = videos.filter((v) => v.folderId === folder.id && v.isMissing).length;
                    return (
                      <div key={folder.id} className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${cardBg}`}>
                        <div className="flex items-start gap-3 min-w-0">
                          <HardDrive className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-sm font-bold truncate">{folder.name}</div>
                            <div className={`text-[11px] font-mono-time mt-0.5 ${subtleText}`}>
                              {count} videos
                              {missing > 0 && <span className="text-amber-400"> • {missing} missing</span>}
                            </div>
                            {folder.lastScanned && (
                              <div className={`text-[10px] mt-0.5 ${subtleText}`}>
                                Last scanned {formatRelativeDate(folder.lastScanned)}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => rescanFolder(folder)}
                            className="px-2.5 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 text-xs font-semibold flex items-center gap-1"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Rescan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                title: 'Remove Folder?',
                                message: `Remove "${folder.name}" from the folder list? Your videos and original files stay untouched.`,
                                confirmLabel: 'Remove',
                                onConfirm: () => {
                                  removeFolder(folder.id);
                                  setConfirmState(null);
                                }
                              })
                            }
                            className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Missing Files Quick Relink Section */}
              {stats.missingCount > 0 && (
                <div className="space-y-2.5 pt-2">
                  <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    Missing / Unlinked Files ({stats.missingCount})
                  </h3>
                  <div className="space-y-2">
                    {videos
                      .filter((v) => v.isMissing)
                      .slice(0, 20)
                      .map((v) => (
                        <div
                          key={v.id}
                          className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-amber-100 truncate">{v.title}</div>
                            <div className="text-[10px] text-amber-200/70 truncate">{v.originalFilename}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => relinkVideoFile(v.id)}
                            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold shrink-0"
                          >
                            Relink File
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          ) : navSection === 'settings' && !isSearchActive ? (
            /* ==================== LIBRARY SETTINGS ==================== */
            <LibrarySettingsView
              prefs={prefs}
              folders={folders}
              storageInfo={storageInfo}
              onUpdatePrefs={updatePrefs}
              onAddFolder={addFolder}
              onRescanFolder={rescanFolder}
              onRemoveFolder={removeFolder}
              onClearArtworkCache={() =>
                setConfirmState({
                  title: 'Clear Artwork Cache?',
                  message:
                    'Removes all cached posters and backdrops to free storage. Library metadata, collections, playlists, and progress remain intact.',
                  confirmLabel: 'Clear Cache',
                  onConfirm: () => {
                    clearThumbnailCache();
                    setConfirmState(null);
                  }
                })
              }
            />
          ) : showBrowseGrid ? (
            /* ==================== BROWSE / MOVIES / FILTERED VIEW ==================== */
            <div className="space-y-4">
              {/* Header + Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{browseHeading}</h2>
                  <p className={`text-xs ${subtleText}`}>
                    {filteredVideos.length} item{filteredVideos.length === 1 ? '' : 's'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Sort dropdown */}
                  <select
                    value={prefs.sortBy}
                    onChange={(e) => updatePrefs({ sortBy: e.target.value as LibrarySortField })}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs outline-none ${
                      isLight
                        ? 'bg-white border-slate-200 text-slate-800'
                        : 'bg-black/50 border-white/10 text-gray-200'
                    }`}
                  >
                    <option value="dateAdded">Date Added</option>
                    <option value="title">Title</option>
                    <option value="releaseYear">Release Year</option>
                    <option value="lastPlayed">Last Played</option>
                    <option value="duration">Duration</option>
                    <option value="fileSize">File Size</option>
                    <option value="resolution">Resolution</option>
                    <option value="playCount">Most Played</option>
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      updatePrefs({ sortDirection: prefs.sortDirection === 'asc' ? 'desc' : 'asc' })
                    }
                    className={`p-1.5 rounded-xl border ${
                      isLight ? 'bg-white border-slate-200' : 'bg-white/5 border-white/10'
                    }`}
                    title={`Sort ${prefs.sortDirection === 'asc' ? 'ascending' : 'descending'}`}
                  >
                    {prefs.sortDirection === 'asc' ? (
                      <ArrowUp className="w-4 h-4" />
                    ) : (
                      <ArrowDown className="w-4 h-4" />
                    )}
                  </button>

                  {/* 4 View Modes */}
                  <div
                    className={`flex items-center p-0.5 rounded-xl border ${
                      isLight ? 'bg-slate-100 border-slate-200' : 'bg-white/5 border-white/10'
                    }`}
                  >
                    {(
                      [
                        { id: 'poster', icon: ImageIcon, label: 'Poster Grid' },
                        { id: 'grid', icon: LayoutGrid, label: 'Compact Grid' },
                        { id: 'detailed', icon: List, label: 'Detailed List' },
                        { id: 'compact', icon: Table2, label: 'Table View' }
                      ] as Array<{ id: LibraryViewMode; icon: React.ComponentType<{ className?: string }>; label: string }>
                    ).map((m) => {
                      const IconComp = m.icon;
                      const active = prefs.viewMode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updatePrefs({ viewMode: m.id })}
                          className={`p-1.5 rounded-lg transition-colors ${
                            active
                              ? 'bg-blue-500 text-white shadow'
                              : isLight
                                ? 'text-slate-500 hover:text-slate-900'
                                : 'text-gray-400 hover:text-white'
                          }`}
                          title={m.label}
                        >
                          <IconComp className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowFiltersBar((s) => !s)}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                      showFiltersBar
                        ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                        : isLight
                          ? 'bg-white border-slate-200 text-slate-700'
                          : 'bg-white/5 border-white/10 text-gray-300'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Filters</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectMode((s) => !s);
                      setSelectedIds(new Set());
                    }}
                    className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                      selectMode
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : isLight
                          ? 'bg-white border-slate-200 text-slate-700'
                          : 'bg-white/5 border-white/10 text-gray-300'
                    }`}
                  >
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>Select</span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              {showFiltersBar && (
                <div
                  className={`p-3.5 rounded-2xl border grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs ${
                    isLight ? 'bg-white border-slate-200' : 'bg-[#0b0e14]/90 border-white/10'
                  }`}
                >
                  <select
                    value={filters.watchStatus}
                    onChange={(e) => setFilters((p) => ({ ...p, watchStatus: e.target.value as WatchStatusFilter }))}
                    className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-gray-200 outline-none"
                  >
                    <option value="all">All Status</option>
                    <option value="unwatched">Unwatched</option>
                    <option value="partial">In Progress</option>
                    <option value="completed">Watched</option>
                  </select>
                  <select
                    value={filters.genre}
                    onChange={(e) => setFilters((p) => ({ ...p, genre: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-gray-200 outline-none"
                  >
                    <option value="all">All Genres</option>
                    {stats.genres.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <select
                    value={filters.releaseYear}
                    onChange={(e) => setFilters((p) => ({ ...p, releaseYear: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-gray-200 outline-none"
                  >
                    <option value="all">All Years</option>
                    {stats.years.map((y) => (
                      <option key={y} value={String(y)}>{y}</option>
                    ))}
                  </select>
                  <select
                    value={filters.format}
                    onChange={(e) => setFilters((p) => ({ ...p, format: e.target.value }))}
                    className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-gray-200 outline-none"
                  >
                    <option value="all">All Formats</option>
                    {stats.formats.map((f) => (
                      <option key={f} value={f}>{f.toUpperCase()}</option>
                    ))}
                  </select>
                  <select
                    value={filters.resolution}
                    onChange={(e) => setFilters((p) => ({ ...p, resolution: e.target.value as ResolutionFilter }))}
                    className="px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-gray-200 outline-none"
                  >
                    <option value="all">All Resolutions</option>
                    <option value="4k">4K UHD</option>
                    <option value="1080p">1080p HD</option>
                    <option value="720p">720p</option>
                    <option value="sd">SD</option>
                  </select>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={filters.duration}
                      onChange={(e) => setFilters((p) => ({ ...p, duration: e.target.value as DurationBucketFilter }))}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-black/40 border border-white/15 text-gray-200 outline-none"
                    >
                      <option value="all">Any Length</option>
                      <option value="short">&lt; 5m</option>
                      <option value="medium">5–30m</option>
                      <option value="long">30–90m</option>
                      <option value="feature">&gt; 90m</option>
                    </select>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300"
                      title="Reset filters"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Bulk Selection Toolbar */}
              {selectMode && selectedIds.size > 0 && (
                <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-emerald-300 mr-1">{selectedIds.size} selected</span>
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set(pagedVideos.map((v) => v.id)))}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15"
                  >
                    Select Page
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      bulkUpdateVideos(Array.from(selectedIds), (v) => ({
                        ...v,
                        completed: true,
                        hiddenFromContinue: true
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200"
                  >
                    Mark Watched
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      bulkUpdateVideos(Array.from(selectedIds), (v) => ({
                        ...v,
                        completed: false,
                        playbackPosition: 0
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15"
                  >
                    Mark Unwatched
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      bulkUpdateVideos(Array.from(selectedIds), (v) => ({ ...v, isFavorite: true }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15"
                  >
                    Favorite
                  </button>
                  {collections.length > 0 && (
                    <select
                      value={bulkCollectionId}
                      onChange={(e) => {
                        const cid = e.target.value;
                        if (cid) {
                          bulkUpdateVideos(Array.from(selectedIds), (v) => ({
                            ...v,
                            collectionIds: Array.from(new Set([...(v.collectionIds || []), cid]))
                          }));
                          onShowToast?.('Added selected items to collection');
                        }
                        setBulkCollectionId('');
                      }}
                      className="px-2 py-1 rounded-lg bg-black/50 border border-white/15 text-gray-200"
                    >
                      <option value="">+ Collection...</option>
                      {collections.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  )}
                  {playlists.length > 0 && (
                    <select
                      value={bulkPlaylistId}
                      onChange={(e) => {
                        const pid = e.target.value;
                        if (pid) {
                          addItemsToPlaylist(pid, Array.from(selectedIds));
                        }
                        setBulkPlaylistId('');
                      }}
                      className="px-2 py-1 rounded-lg bg-black/50 border border-white/15 text-gray-200"
                    >
                      <option value="">+ Playlist...</option>
                      {playlists.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowBulkCategory((s) => !s)}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15"
                  >
                    Category
                  </button>
                  <button
                    type="button"
                    onClick={() => bulkRegenerateThumbnails(Array.from(selectedIds))}
                    className="px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-200"
                  >
                    Regen Art
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: `Remove ${selectedIds.size} Items?`,
                        message:
                          'Remove selected items from your Cine Media Library? Original video files on disk are never deleted.',
                        confirmLabel: 'Remove',
                        onConfirm: () => {
                          removeVideos(Array.from(selectedIds));
                          setSelectedIds(new Set());
                          setSelectMode(false);
                          setConfirmState(null);
                        }
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-200 font-semibold ml-auto"
                  >
                    Remove
                  </button>
                  {showBulkCategory && (
                    <div className="w-full flex items-center gap-2 pt-2 border-t border-emerald-500/20">
                      <input
                        value={bulkCategoryInput}
                        onChange={(e) => setBulkCategoryInput(e.target.value)}
                        placeholder="Category name..."
                        className="px-2.5 py-1 rounded-lg bg-black/50 border border-white/15 text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (bulkCategoryInput.trim()) {
                            bulkUpdateVideos(Array.from(selectedIds), (v) => ({
                              ...v,
                              category: bulkCategoryInput.trim()
                            }));
                          }
                          setBulkCategoryInput('');
                          setShowBulkCategory(false);
                        }}
                        className="px-3 py-1 rounded-lg bg-emerald-500 text-black font-bold"
                      >
                        Apply
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Results Grid / List / Table */}
              {pagedVideos.length === 0 ? (
                <div className={`py-16 text-center text-xs ${subtleText}`}>
                  No items match your current filter.
                </div>
              ) : prefs.viewMode === 'compact' ? (
                /* Table View */
                <div className={`rounded-2xl border overflow-x-auto ${panelBg}`}>
                  <table className="w-full text-left text-xs">
                    <thead className={`border-b text-[10px] uppercase tracking-wider ${subtleText} ${isLight ? 'border-slate-200 bg-slate-50' : 'border-white/10 bg-white/5'}`}>
                      <tr>
                        <th className="p-3 w-8" />
                        {(
                          [
                            ['title', 'Title'],
                            ['releaseYear', 'Year'],
                            ['duration', 'Duration'],
                            ['resolution', 'Resolution'],
                            ['fileSize', 'Size'],
                            ['lastPlayed', 'Last Played']
                          ] as Array<[LibrarySortField, string]>
                        ).map(([field, label]) => (
                          <th key={field} className="p-3 cursor-pointer hover:text-blue-400" onClick={() => handleSortHeader(field)}>
                            <span className="inline-flex items-center gap-1">
                              {label}
                              <ArrowUpDown className="w-3 h-3 opacity-60" />
                            </span>
                          </th>
                        ))}
                        <th className="p-3">Format</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {pagedVideos.map((v) => {
                        const selected = selectedIds.has(v.id);
                        return (
                          <tr
                            key={v.id}
                            onClick={() => (selectMode ? toggleSelect(v.id) : setDetailsVideoId(v.id))}
                            className={`cursor-pointer ${
                              selected
                                ? 'bg-emerald-500/10'
                                : isLight
                                  ? 'hover:bg-slate-50'
                                  : 'hover:bg-white/5'
                            }`}
                          >
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={selected}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => {
                                  if (!selectMode) setSelectMode(true);
                                  toggleSelect(v.id);
                                }}
                                className="accent-emerald-500"
                              />
                            </td>
                            <td className="p-3 font-semibold max-w-[260px] truncate">{v.title}</td>
                            <td className="p-3 font-mono-time">{v.releaseYear || '—'}</td>
                            <td className="p-3 font-mono-time">
                              {v.duration ? formatTime(v.duration, v.duration >= 3600) : '—'}
                            </td>
                            <td className="p-3 font-mono-time">{v.resolution || '—'}</td>
                            <td className="p-3 font-mono-time">{v.fileSize ? formatFileSize(v.fileSize) : '—'}</td>
                            <td className="p-3 font-mono-time">{formatRelativeDate(v.lastPlayed)}</td>
                            <td className="p-3 uppercase font-mono-time text-emerald-400 font-bold">
                              {v.fileExtension}
                            </td>
                            <td className="p-3 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPlayLibraryVideo(v, !v.completed && (v.playbackPosition || 0) > 5);
                                }}
                                className="px-2.5 py-1 rounded-lg bg-blue-500 hover:bg-blue-400 text-white text-[11px] font-bold"
                              >
                                Play
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : prefs.viewMode === 'detailed' ? (
                /* Detailed List View */
                <div className="space-y-2.5">
                  {pagedVideos.map((v) => {
                    const pct =
                      v.duration && v.duration > 0
                        ? Math.min(100, Math.round(((v.playbackPosition || 0) / v.duration) * 100))
                        : 0;
                    return (
                      <div
                        key={v.id}
                        onClick={() => (selectMode ? toggleSelect(v.id) : setDetailsVideoId(v.id))}
                        className={`p-3 rounded-2xl border flex flex-col sm:flex-row gap-3 cursor-pointer ${cardBg}`}
                      >
                        <div className="relative w-full sm:w-44 aspect-video rounded-xl overflow-hidden shrink-0">
                          <MediaPosterImage
                            video={v}
                            loadThumbnail={loadThumbnail}
                            subscribeThumbnail={subscribeThumbnail}
                            theme={prefs.theme}
                            className="w-full h-full"
                          />
                          {pct > 0 && (
                            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                              <div
                                className={`h-full ${v.completed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <h4 className="text-sm font-bold truncate">{v.title}</h4>
                            <p className={`text-xs mt-0.5 line-clamp-2 ${subtleText}`}>
                              {v.description || v.originalFilename}
                            </p>
                          </div>
                          <div className={`flex flex-wrap items-center gap-2 text-[11px] font-mono-time mt-2 ${subtleText}`}>
                            <span className="uppercase font-bold text-emerald-400">{v.fileExtension}</span>
                            {v.releaseYear && <span>{v.releaseYear}</span>}
                            {v.resolution && <span>{v.resolution}</span>}
                            {v.duration && <span>{formatTime(v.duration, v.duration >= 3600)}</span>}
                            {v.fileSize && <span>{formatFileSize(v.fileSize)}</span>}
                            {v.completed && <span className="text-emerald-400 font-sans font-semibold">Watched</span>}
                          </div>
                        </div>
                        <div className="flex sm:flex-col items-center justify-end gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlayLibraryVideo(v, !v.completed && pct > 2);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold flex items-center gap-1"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>{!v.completed && pct > 2 ? 'Resume' : 'Play'}</span>
                          </button>
                          {playlists.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                addItemsToPlaylist(playlists[0].id, [v.id]);
                              }}
                              className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10"
                              title={`Add to "${playlists[0].name}"`}
                            >
                              <ListPlus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Poster Grid or Compact Grid */
                <div
                  className={
                    prefs.viewMode === 'poster'
                      ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4'
                      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4'
                  }
                >
                  {pagedVideos.map((v) => renderCard(v, prefs.viewMode === 'poster' ? 'poster' : 'grid'))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="p-2 rounded-xl border border-white/10 hover:bg-white/10 disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-mono-time">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="p-2 rounded-xl border border-white/10 hover:bg-white/10 disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </main>
      </div>

      {/* Modals */}
      <VideoDetailsModal
        video={detailsVideo}
        collections={collections}
        playlists={playlists}
        theme={prefs.theme}
        onlineMetadataEnabled={prefs.onlineMetadataEnabled}
        metadataProvider={prefs.metadataProvider}
        loadThumbnail={loadThumbnail}
        subscribeThumbnail={subscribeThumbnail}
        onClose={() => setDetailsVideoId(null)}
        onPlay={(v, resume) => onPlayLibraryVideo(v, resume)}
        onToggleFavorite={toggleFavorite}
        onResetProgress={resetProgress}
        onUpdate={updateVideo}
        onEnsureShow={ensureShowForEpisode}
        onUploadPoster={uploadCustomPoster}
        onUploadBackdrop={uploadCustomBackdrop}
        onSaveArtwork={saveArtwork}
        onRegenerateThumbnail={regenerateThumbnail}
        onRelinkFile={relinkVideoFile}
        onToggleFeatured={(id) => toggleFeatured(id, 'video')}
        onAddToPlaylist={(plId, vidId) => addItemsToPlaylist(plId, [vidId])}
        onRequestRemove={(video) =>
          setConfirmState({
            title: 'Remove from Library?',
            message: `Remove "${video.title}" from your Media Library? The original file on disk will never be deleted.`,
            confirmLabel: 'Remove',
            onConfirm: () => {
              removeVideos([video.id]);
              setDetailsVideoId(null);
              setConfirmState(null);
            }
          })
        }
        onShowToast={onShowToast}
      />

      <CollectionModal
        isOpen={isCollectionModalOpen}
        onClose={() => {
          setIsCollectionModalOpen(false);
          setEditingCollection(null);
        }}
        existingCollections={collections}
        editingCollection={editingCollection}
        onSave={saveCollection}
        onUploadArtwork={uploadArtwork}
      />

      <AddOnlineVideoModal
        isOpen={isOnlineModalOpen}
        onClose={() => setIsOnlineModalOpen(false)}
        collections={collections}
        onAdd={async (payload) => {
          await addOnlineVideo(payload);
        }}
      />

      <ImportExportModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
        videoCount={videos.length}
        collectionCount={collections.length}
        thumbnailCount={storageInfo.thumbnailCount}
        onExport={exportLibrary}
        onImport={importLibrary}
      />

      <DuplicateWarningModal match={duplicatePrompt} onResolve={resolveDuplicate} />

      <ConfirmDialog
        isOpen={Boolean(confirmState)}
        title={confirmState?.title || ''}
        message={confirmState?.message || ''}
        confirmLabel={confirmState?.confirmLabel}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};
