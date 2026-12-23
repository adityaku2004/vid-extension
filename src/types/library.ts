export type LibrarySourceType = 'local' | 'online';

export type MediaType = 'movie' | 'episode';

export type LibraryViewMode = 'grid' | 'compact' | 'detailed' | 'poster';

export type LibrarySortField =
  | 'title'
  | 'releaseYear'
  | 'dateAdded'
  | 'lastPlayed'
  | 'playCount'
  | 'duration'
  | 'fileSize'
  | 'resolution'
  | 'lastModified';

export type SortDirection = 'asc' | 'desc';

export type LibraryTheme = 'dark' | 'light';

export type WatchStatusFilter = 'all' | 'unwatched' | 'partial' | 'completed';

export type DurationBucketFilter = 'all' | 'short' | 'medium' | 'long' | 'feature';

export type ResolutionFilter = 'all' | '4k' | '1080p' | '720p' | 'sd';

export type LibraryNavSection =
  | 'home'
  | 'movies'
  | 'shows'
  | 'recentAdded'
  | 'continue'
  | 'collections'
  | 'playlists'
  | 'favorites'
  | 'history'
  | 'folders'
  | 'settings';

export type LibraryQuickSection =
  | 'all'
  | 'continue'
  | 'recentAdded'
  | 'recentPlayed'
  | 'mostPlayed'
  | 'unwatched'
  | 'completed'
  | 'favorites'
  | 'missing';

export type ThumbnailQuality = 'low' | 'medium' | 'high';
export type MetadataProvider = 'none' | 'tvmaze';

export interface LibraryVideoRecord {
  id: string;
  title: string;
  originalTitle?: string;
  originalFilename: string;
  fileExtension: string;
  description?: string;
  sourceType: LibrarySourceType;
  sourceUrl?: string; // Stored for online videos (never auto-downloaded)
  mimeType?: string;

  // Classification: Movie or TV Episode
  mediaType: MediaType;
  showId?: string;
  showTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;

  // Rich metadata (only populated when extracted, looked up, or manually entered)
  releaseDate?: string;
  releaseYear?: number;
  genres?: string[];
  rating?: number; // 0..10 when available
  cast?: string[];
  director?: string;
  isFeatured?: boolean;
  hiddenFromContinue?: boolean;

  // Folder & Collection Organization
  folderId?: string;
  folderPath?: string; // Relative folder path from scan e.g. "Movies/Sci-Fi"
  virtualFolder?: string; // User-assigned custom virtual folder
  category?: string;
  collectionIds: string[];
  isFavorite: boolean;

  // Extracted technical metadata (only set when genuinely available)
  duration?: number; // seconds
  width?: number;
  height?: number;
  resolution?: string; // e.g. "1920×1080"
  frameRate?: number;
  videoCodec?: string;
  audioCodec?: string;
  fileSize?: number; // bytes
  bitrate?: number; // bits per second
  creationDate?: number;
  lastModified?: number; // timestamp ms
  hasUnsupportedVideoCodec?: boolean;
  isAudioOnly?: boolean;

  // Duplicate detection fingerprint (fast partial hash)
  fingerprint?: string;

  // Playback tracking (unified with Watch History)
  dateAdded: number;
  lastPlayed?: number;
  playbackPosition: number;
  playCount: number;
  completed: boolean;

  // Artwork metadata (images stored separately in IndexedDB 'thumbnails' store)
  hasThumbnail: boolean;
  customPoster?: boolean;
  hasBackdrop?: boolean;
  backdropUpdatedAt?: number;
  thumbnailUpdatedAt?: number;
  thumbnailFailed?: boolean;

  // File access status
  isMissing?: boolean;
  fileHandle?: any; // FileSystemFileHandle when supported (may expire across restarts)
}

export interface TVShowRecord {
  id: string;
  title: string;
  originalTitle?: string;
  description?: string;
  releaseYear?: number;
  releaseDate?: string;
  genres?: string[];
  rating?: number;
  cast?: string[];
  director?: string;
  hasPoster?: boolean;
  hasBackdrop?: boolean;
  posterUpdatedAt?: number;
  backdropUpdatedAt?: number;
  isFavorite?: boolean;
  isFeatured?: boolean;
  collectionIds?: string[];
  dateAdded: number;
  externalId?: string;
  metadataProvider?: MetadataProvider;
}

export interface LibraryCollection {
  id: string;
  name: string;
  description?: string;
  color: string;
  icon: string;
  parentId?: string | null;
  itemOrder?: string[]; // Ordered list of video/show IDs
  hasPoster?: boolean;
  hasBackdrop?: boolean;
  posterUpdatedAt?: number;
  backdropUpdatedAt?: number;
  dateCreated: number;
}

export interface CustomPlaylist {
  id: string;
  name: string;
  description?: string;
  itemIds: string[]; // Ordered LibraryVideoRecord IDs (movies & episodes)
  shuffle?: boolean;
  repeat?: 'none' | 'all' | 'one';
  dateCreated: number;
  dateUpdated: number;
}

export interface LibraryPreferences {
  viewMode: LibraryViewMode;
  sortBy: LibrarySortField;
  sortDirection: SortDirection;
  theme: LibraryTheme;
  pageSize: number;
  sidebarCollapsed: boolean;
  recentSearches: string[];

  // Library Management
  autoScanOnOpen: boolean;
  missingFileDetection: boolean;

  // Artwork
  autoGeneratePosters: boolean;
  preferOnlineArtwork: boolean;
  thumbnailQuality: ThumbnailQuality;
  maxCacheMb: number;

  // Metadata
  onlineMetadataEnabled: boolean;
  metadataProvider: MetadataProvider;

  // Playback
  autoMarkWatchedThreshold: number; // 75..99 (%)
  episodeAutoplayNext: boolean;
  removeCompletedFromContinue: boolean;
}

export interface LibraryFilters {
  search: string;
  mediaType: 'all' | MediaType;
  format: string; // 'all' or lowercase ext e.g. 'mp4', 'mkv'
  genre: string; // 'all' or genre string
  releaseYear: string; // 'all' or year string
  resolution: ResolutionFilter;
  duration: DurationBucketFilter;
  watchStatus: WatchStatusFilter;
  favoritesOnly: boolean;
  collectionId: string | null;
  folderId: string | null;
  folderPath: string | null;
  quickSection: LibraryQuickSection;
}

export interface ThumbnailRecord {
  id: string;
  dataUrl: string;
  updatedAt: number;
  sizeBytes: number;
}

export interface LibraryScanProgress {
  active: boolean;
  folderName: string;
  scannedCount: number;
  addedCount: number;
  duplicateCount: number;
  currentFile: string;
  cancelled?: boolean;
}

export interface DuplicateMatch {
  incoming: Partial<LibraryVideoRecord> & { title: string; originalFilename: string };
  existing: LibraryVideoRecord;
  reason: string;
  file?: File;
}

export interface LibraryExportBundle {
  version: 2;
  exportedAt: number;
  app: 'Cine Media Player';
  includesThumbnails: boolean;
  videos: Omit<LibraryVideoRecord, 'fileHandle'>[];
  tvShows?: TVShowRecord[];
  collections: LibraryCollection[];
  playlists?: CustomPlaylist[];
  folders: Array<{
    id: string;
    name: string;
    path?: string;
    parentId?: string | null;
    dateAdded: number;
    lastScanned?: number;
    fileCount: number;
  }>;
  preferences?: LibraryPreferences;
  thumbnails?: Record<string, string>;
}

export interface StorageEstimateInfo {
  usageBytes?: number;
  quotaBytes?: number;
  thumbnailCount: number;
  thumbnailBytes: number;
}

export interface OnlineMetadataCandidate {
  externalId: string;
  provider: MetadataProvider;
  title: string;
  originalTitle?: string;
  description?: string;
  releaseDate?: string;
  releaseYear?: number;
  genres?: string[];
  rating?: number;
  posterUrl?: string;
  backdropUrl?: string;
}
