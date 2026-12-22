export type LibrarySourceType = 'local' | 'online';

export type LibraryViewMode = 'grid' | 'compact' | 'detailed' | 'poster';

export type LibrarySortField =
  | 'title'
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

export type LibraryQuickSection =
  | 'all'
  | 'continue'
  | 'recentAdded'
  | 'recentPlayed'
  | 'mostPlayed'
  | 'completed'
  | 'favorites'
  | 'missing';

export interface LibraryVideoRecord {
  id: string;
  title: string;
  originalFilename: string;
  fileExtension: string;
  description?: string;
  sourceType: LibrarySourceType;
  sourceUrl?: string; // Stored for online videos (never auto-downloaded)
  mimeType?: string;

  // Folder & Collection Organization
  folderId?: string;
  folderPath?: string; // Relative folder path from scan e.g. "Movies/Sci-Fi"
  virtualFolder?: string; // User-assigned custom virtual folder e.g. "Watch Later/2026"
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

  // Thumbnail metadata (image stored separately in IndexedDB 'thumbnails' store)
  hasThumbnail: boolean;
  customPoster?: boolean;
  thumbnailUpdatedAt?: number;
  thumbnailFailed?: boolean;

  // File access status
  isMissing?: boolean;
  fileHandle?: any; // FileSystemFileHandle when supported (may expire across restarts)
}

export interface LibraryCollection {
  id: string;
  name: string;
  color: string;
  icon: string;
  parentId?: string | null;
  dateCreated: number;
}

export interface LibraryPreferences {
  viewMode: LibraryViewMode;
  sortBy: LibrarySortField;
  sortDirection: SortDirection;
  theme: LibraryTheme;
  pageSize: number;
}

export interface LibraryFilters {
  search: string;
  format: string; // 'all' or lowercase ext e.g. 'mp4', 'mkv'
  resolution: ResolutionFilter;
  duration: DurationBucketFilter;
  watchStatus: WatchStatusFilter;
  favoritesOnly: boolean;
  collectionId: string | null;
  folderId: string | null;
  folderPath: string | null; // relative folder or virtual folder filter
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
  version: 1;
  exportedAt: number;
  app: 'Cine Media Player';
  includesThumbnails: boolean;
  videos: Omit<LibraryVideoRecord, 'fileHandle'>[];
  collections: LibraryCollection[];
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
