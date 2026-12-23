import { useState, useEffect, useCallback, useRef } from 'react';
import {
  LibraryVideoRecord,
  LibraryCollection,
  TVShowRecord,
  CustomPlaylist,
  LibraryPreferences,
  LibraryScanProgress,
  DuplicateMatch,
  StorageEstimateInfo,
  LibraryExportBundle
} from '../types/library';
import { LibraryFolder, WatchHistoryItem } from '../browser/types';
import { browserAPI } from '../browser/browserAPI';
import {
  computeFileFingerprint,
  extractVideoMetadata,
  generateVideoThumbnail,
  detectDuplicateVideo,
  scanDirectoryHandle,
  resizeArtworkImageFile,
  buildLibraryExportBundle,
  parseLibraryImportJson,
  ScannedFileEntry
} from '../utils/libraryMetadata';
import { parseMediaFilename, normalizeShowKey } from '../utils/mediaParser';
import { cleanTitleFromFilename, generateId, getFileExtension, isVideoFile } from '../utils/fileHelpers';

const PREFS_KEY = 'cine_library_preferences';

export const DEFAULT_LIBRARY_PREFERENCES: LibraryPreferences = {
  viewMode: 'grid',
  sortBy: 'dateAdded',
  sortDirection: 'desc',
  theme: 'dark',
  pageSize: 48,
  sidebarCollapsed: false,
  recentSearches: [],
  autoScanOnOpen: false,
  missingFileDetection: true,
  autoGeneratePosters: true,
  preferOnlineArtwork: false,
  thumbnailQuality: 'medium',
  maxCacheMb: 100,
  onlineMetadataEnabled: false,
  metadataProvider: 'none',
  autoMarkWatchedThreshold: 90,
  episodeAutoplayNext: true,
  removeCompletedFromContinue: true
};

export interface AddMediaResult {
  added: LibraryVideoRecord[];
  skippedDuplicates: number;
  quotaExceeded?: boolean;
}

export interface DuplicateDecision {
  action: 'skip' | 'keep' | 'skipAll' | 'keepAll';
}

interface PendingThumbTask {
  videoId: string;
  source: File | string;
  durationHint?: number;
  seedOffset?: number;
}

export function useLibraryManager(onShowToast?: (msg: string) => void) {
  const [videos, setVideos] = useState<LibraryVideoRecord[]>([]);
  const [tvShows, setTVShows] = useState<TVShowRecord[]>([]);
  const [collections, setCollections] = useState<LibraryCollection[]>([]);
  const [playlists, setPlaylists] = useState<CustomPlaylist[]>([]);
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>([]);
  const [prefs, setPrefs] = useState<LibraryPreferences>(DEFAULT_LIBRARY_PREFERENCES);
  const [loading, setLoading] = useState(true);
  const [storageInfo, setStorageInfo] = useState<StorageEstimateInfo>({
    thumbnailCount: 0,
    thumbnailBytes: 0
  });
  const [storageError, setStorageError] = useState<string | null>(null);
  const [scanProgress, setScanProgress] = useState<LibraryScanProgress | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] = useState<DuplicateMatch | null>(null);

  // In-memory File cache for the active session (lets Firefox play local files instantly)
  const sessionFilesRef = useRef<Map<string, File>>(new Map());
  // In-memory artwork cache (lazy-loaded on demand from IndexedDB 'thumbnails' store)
  const thumbCacheRef = useRef<Map<string, string | null>>(new Map());
  const thumbListenersRef = useRef<Map<string, Set<(url: string | null) => void>>>(new Map());

  // Controlled single-concurrency background thumbnail queue
  const thumbQueueRef = useRef<PendingThumbTask[]>([]);
  const thumbWorkerRunningRef = useRef(false);
  const scanAbortRef = useRef<AbortController | null>(null);
  const duplicateResolverRef = useRef<((decision: DuplicateDecision) => void) | null>(null);
  const videosRef = useRef<LibraryVideoRecord[]>([]);
  videosRef.current = videos;
  const tvShowsRef = useRef<TVShowRecord[]>([]);
  tvShowsRef.current = tvShows;
  const playlistsRef = useRef<CustomPlaylist[]>([]);
  playlistsRef.current = playlists;
  const prefsRef = useRef<LibraryPreferences>(prefs);
  prefsRef.current = prefs;

  // Initial load from IndexedDB & extension storage
  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [
          loadedVideos,
          loadedShows,
          loadedCols,
          loadedPlaylists,
          loadedFolders,
          savedPrefs,
          history,
          est
        ] = await Promise.all([
          browserAPI.indexedDB.getAllLibraryVideos(),
          browserAPI.indexedDB.getTVShows(),
          browserAPI.indexedDB.getCollections(),
          browserAPI.indexedDB.getPlaylists(),
          browserAPI.indexedDB.getFolders(),
          browserAPI.storage.get<Partial<LibraryPreferences>>(PREFS_KEY, {}),
          browserAPI.indexedDB.getHistory(),
          browserAPI.indexedDB.getStorageInfo()
        ]);

        if (!active) return;

        // Reconcile playback progress/favorites from existing watch history store
        const historyMap = new Map(history.map((h) => [h.id, h]));
        const syncedVideos: LibraryVideoRecord[] = loadedVideos.map((v) => {
          const h = historyMap.get(v.id);
          const mediaType = v.mediaType || 'movie';
          if (!h) return { ...v, mediaType };
          return {
            ...v,
            mediaType,
            playbackPosition: Math.max(v.playbackPosition || 0, h.position || 0),
            completed: v.completed || h.completed,
            isFavorite: v.isFavorite || Boolean(h.isFavorite),
            lastPlayed: Math.max(v.lastPlayed || 0, h.lastPlayed || 0) || undefined
          };
        });

        setVideos(syncedVideos);
        setTVShows(loadedShows);
        setCollections(loadedCols);
        setPlaylists(loadedPlaylists);
        setFolders(loadedFolders);
        setWatchHistory(history);
        setPrefs({ ...DEFAULT_LIBRARY_PREFERENCES, ...savedPrefs });
        setStorageInfo(est);
      } catch (e) {
        console.warn('Error loading media library:', e);
        setStorageError('Unable to load library database. Check browser storage permissions.');
      } finally {
        if (active) setLoading(false);
      }
    };
    init();
    return () => {
      active = false;
      scanAbortRef.current?.abort();
    };
  }, []);

  const refreshStorageInfo = useCallback(async () => {
    const est = await browserAPI.indexedDB.getStorageInfo();
    setStorageInfo(est);
  }, []);

  // Persist lightweight library preferences
  const updatePrefs = useCallback((patch: Partial<LibraryPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      browserAPI.storage.set(PREFS_KEY, next);
      return next;
    });
  }, []);

  // Lazy-load and subscribe to a video's cached poster thumbnail
  const notifyThumbListeners = useCallback((id: string, url: string | null) => {
    thumbCacheRef.current.set(id, url);
    const listeners = thumbListenersRef.current.get(id);
    if (listeners) {
      listeners.forEach((cb) => cb(url));
    }
  }, []);

  const loadThumbnail = useCallback(
    async (id: string): Promise<string | null> => {
      if (thumbCacheRef.current.has(id)) {
        return thumbCacheRef.current.get(id) ?? null;
      }
      const dataUrl = await browserAPI.indexedDB.getThumbnail(id);
      thumbCacheRef.current.set(id, dataUrl);
      return dataUrl;
    },
    []
  );

  const subscribeThumbnail = useCallback(
    (id: string, cb: (url: string | null) => void): (() => void) => {
      let set = thumbListenersRef.current.get(id);
      if (!set) {
        set = new Set();
        thumbListenersRef.current.set(id, set);
      }
      set.add(cb);
      return () => {
        set?.delete(cb);
        if (set && set.size === 0) {
          thumbListenersRef.current.delete(id);
        }
      };
    },
    []
  );

  // Controlled background thumbnail generation worker (concurrency = 1, yields to UI)
  const runThumbWorker = useCallback(async () => {
    if (thumbWorkerRunningRef.current) return;
    thumbWorkerRunningRef.current = true;

    try {
      while (thumbQueueRef.current.length > 0) {
        const task = thumbQueueRef.current.shift()!;
        const current = videosRef.current.find((v) => v.id === task.videoId);
        if (!current) continue;
        // Do not overwrite user-uploaded custom poster during background batching
        if (current.customPoster && task.seedOffset === undefined) continue;

        const thumb = await generateVideoThumbnail(
          task.source,
          task.durationHint ?? current.duration,
          task.seedOffset ?? 0,
          prefsRef.current.thumbnailQuality
        );

        if (thumb?.dataUrl) {
          const writeRes = await browserAPI.indexedDB.saveThumbnail(task.videoId, thumb.dataUrl);
          if (!writeRes.ok) {
            if (writeRes.quotaExceeded) {
              setStorageError(
                'Browser storage quota reached. Clear cached thumbnails to free space.'
              );
              onShowToast?.('Storage quota reached while saving thumbnail');
              thumbQueueRef.current = [];
              break;
            }
          } else {
            notifyThumbListeners(task.videoId, thumb.dataUrl);
            const updated: LibraryVideoRecord = {
              ...current,
              hasThumbnail: true,
              customPoster: false,
              thumbnailFailed: false,
              thumbnailUpdatedAt: Date.now(),
              duration: current.duration || thumb.duration,
              width: current.width || thumb.width,
              height: current.height || thumb.height,
              resolution:
                current.resolution ||
                (thumb.width && thumb.height ? `${thumb.width}×${thumb.height}` : undefined)
            };
            await browserAPI.indexedDB.saveLibraryVideo(updated);
            setVideos((prev) => prev.map((v) => (v.id === task.videoId ? updated : v)));
          }
        } else {
          const updated: LibraryVideoRecord = {
            ...current,
            thumbnailFailed: true
          };
          await browserAPI.indexedDB.saveLibraryVideo(updated);
          setVideos((prev) => prev.map((v) => (v.id === task.videoId ? updated : v)));
        }

        // Yield briefly between decodes so playback & scrolling stay smooth
        await new Promise((r) => setTimeout(r, 120));
      }
    } finally {
      thumbWorkerRunningRef.current = false;
      refreshStorageInfo();
    }
  }, [notifyThumbListeners, onShowToast, refreshStorageInfo]);

  const enqueueThumbnail = useCallback(
    (task: PendingThumbTask) => {
      // Avoid duplicate queued tasks for same video
      thumbQueueRef.current = thumbQueueRef.current.filter((t) => t.videoId !== task.videoId);
      thumbQueueRef.current.push(task);
      runThumbWorker();
    },
    [runThumbWorker]
  );

  // Ask user how to handle a detected duplicate
  const askDuplicateDecision = useCallback((match: DuplicateMatch): Promise<DuplicateDecision> => {
    setDuplicatePrompt(match);
    return new Promise((resolve) => {
      duplicateResolverRef.current = resolve;
    });
  }, []);

  const resolveDuplicate = useCallback((decision: DuplicateDecision) => {
    setDuplicatePrompt(null);
    const resolver = duplicateResolverRef.current;
    duplicateResolverRef.current = null;
    resolver?.(decision);
  }, []);

  // Generic artwork storage (video poster, video backdrop, show poster/backdrop, collection poster/backdrop)
  const saveArtwork = useCallback(
    async (key: string, dataUrl: string): Promise<boolean> => {
      const res = await browserAPI.indexedDB.saveThumbnail(key, dataUrl);
      if (!res.ok) {
        if (res.quotaExceeded) {
          setStorageError('Storage quota exceeded. Clear artwork cache first.');
        }
        return false;
      }
      notifyThumbListeners(key, dataUrl);
      await refreshStorageInfo();
      return true;
    },
    [notifyThumbListeners, refreshStorageInfo]
  );

  const uploadArtwork = useCallback(
    async (key: string, imageFile: File, kind: 'poster' | 'backdrop' = 'poster'): Promise<boolean> => {
      try {
        const dataUrl = await resizeArtworkImageFile(imageFile, kind);
        return await saveArtwork(key, dataUrl);
      } catch {
        onShowToast?.('Invalid image file');
        return false;
      }
    },
    [onShowToast, saveArtwork]
  );

  // Ensure a TVShowRecord exists for a given show title (creates one if missing)
  const ensureShowForEpisode = useCallback(
    async (showTitle: string, releaseYear?: number): Promise<TVShowRecord> => {
      const normalized = normalizeShowKey(showTitle);
      const existing = tvShowsRef.current.find(
        (s) => normalizeShowKey(s.title) === normalized || s.id === `show-${normalized}`
      );
      if (existing) return existing;

      const newShow: TVShowRecord = {
        id: `show-${normalized}`,
        title: showTitle.trim(),
        releaseYear,
        dateAdded: Date.now()
      };
      await browserAPI.indexedDB.saveTVShow(newShow);
      tvShowsRef.current = [newShow, ...tvShowsRef.current];
      setTVShows((prev) => [newShow, ...prev.filter((s) => s.id !== newShow.id)]);
      return newShow;
    },
    []
  );

  // Resolve a playable File from session cache or stored FileSystemFileHandle
  const resolvePlayableFile = useCallback(
    async (video: LibraryVideoRecord): Promise<{ file: File | null; permissionDenied?: boolean }> => {
      const cached = sessionFilesRef.current.get(video.id);
      if (cached) return { file: cached };

      if (video.fileHandle && typeof video.fileHandle.getFile === 'function') {
        try {
          if (typeof video.fileHandle.queryPermission === 'function') {
            const state = await video.fileHandle.queryPermission({ mode: 'read' });
            if (state !== 'granted') {
              const reqState = await video.fileHandle.requestPermission({ mode: 'read' });
              if (reqState !== 'granted') {
                return { file: null, permissionDenied: true };
              }
            }
          }
          const file: File = await video.fileHandle.getFile();
          sessionFilesRef.current.set(video.id, file);
          if (video.isMissing) {
            const fixed = { ...video, isMissing: false };
            await browserAPI.indexedDB.saveLibraryVideo(fixed);
            setVideos((prev) => prev.map((v) => (v.id === video.id ? fixed : v)));
          }
          return { file };
        } catch {
          const marked = { ...video, isMissing: true };
          await browserAPI.indexedDB.saveLibraryVideo(marked);
          setVideos((prev) => prev.map((v) => (v.id === video.id ? marked : v)));
          return { file: null };
        }
      }

      return { file: null };
    },
    []
  );

  // Add local files with metadata extraction, duplicate detection, and queued thumbnail generation
  const addLocalFiles = useCallback(
    async (
      entries: Array<{ file: File; handle?: any; folderId?: string; folderPath?: string }>,
      options?: { skipDuplicatesSilently?: boolean }
    ): Promise<AddMediaResult> => {
      const videoEntries = entries.filter((e) => isVideoFile(e.file));
      if (videoEntries.length === 0) {
        onShowToast?.('No supported video files selected');
        return { added: [], skippedDuplicates: 0 };
      }

      const added: LibraryVideoRecord[] = [];
      let skippedDuplicates = 0;
      let bulkDecision: 'skipAll' | 'keepAll' | null = options?.skipDuplicatesSilently
        ? 'skipAll'
        : null;
      let quotaExceeded = false;

      const workingExisting = [...videosRef.current];

      for (const entry of videoEntries) {
        const { file, handle, folderId, folderPath } = entry;
        const fingerprint = await computeFileFingerprint(file);
        const dup = detectDuplicateVideo(
          {
            originalFilename: file.name,
            fileSize: file.size,
            fingerprint,
            sourceType: 'local'
          },
          workingExisting
        );

        if (dup) {
          // If it's a rescan and already linked, refresh handle in place silently
          if (options?.skipDuplicatesSilently) {
            if (handle) {
              sessionFilesRef.current.set(dup.existing.id, file);
              const updated = { ...dup.existing, fileHandle: handle, isMissing: false };
              await browserAPI.indexedDB.saveLibraryVideo(updated);
              setVideos((prev) => prev.map((v) => (v.id === updated.id ? updated : v)));
            }
            skippedDuplicates += 1;
            continue;
          }

          if (bulkDecision === 'skipAll') {
            skippedDuplicates += 1;
            continue;
          }
          if (bulkDecision !== 'keepAll') {
            const decision = await askDuplicateDecision({ ...dup, file });
            if (decision.action === 'skipAll') {
              bulkDecision = 'skipAll';
              skippedDuplicates += 1;
              continue;
            }
            if (decision.action === 'skip') {
              skippedDuplicates += 1;
              continue;
            }
            if (decision.action === 'keepAll') {
              bulkDecision = 'keepAll';
            }
          }
        }

        const meta = await extractVideoMetadata(file, {
          fileSize: file.size,
          filename: file.name
        });

        const parsed = parseMediaFilename(file.name, folderPath);
        let showId: string | undefined;
        if (parsed.mediaType === 'episode' && parsed.showTitle) {
          const show = await ensureShowForEpisode(parsed.showTitle, parsed.releaseYear);
          showId = show.id;
        }

        const id = generateId();
        const record: LibraryVideoRecord = {
          id,
          title: parsed.title || cleanTitleFromFilename(file.name),
          originalFilename: file.name,
          fileExtension: getFileExtension(file.name),
          sourceType: 'local',
          mimeType: meta.mimeType || file.type || undefined,
          mediaType: parsed.mediaType,
          showId,
          showTitle: parsed.showTitle,
          seasonNumber: parsed.seasonNumber,
          episodeNumber: parsed.episodeNumber,
          episodeTitle: parsed.episodeTitle,
          releaseYear: parsed.releaseYear,
          folderId,
          folderPath,
          collectionIds: [],
          isFavorite: false,
          duration: meta.duration,
          width: meta.width,
          height: meta.height,
          resolution: meta.resolution,
          videoCodec: meta.videoCodec,
          audioCodec: meta.audioCodec,
          fileSize: file.size,
          bitrate: meta.bitrate,
          lastModified: file.lastModified,
          hasUnsupportedVideoCodec: meta.hasUnsupportedVideoCodec,
          isAudioOnly: meta.isAudioOnly,
          fingerprint,
          dateAdded: Date.now(),
          playbackPosition: 0,
          playCount: 0,
          completed: false,
          hasThumbnail: false,
          fileHandle: handle,
          isMissing: false
        };

        const res = await browserAPI.indexedDB.saveLibraryVideo(record);
        if (!res.ok) {
          if (res.quotaExceeded) {
            quotaExceeded = true;
            setStorageError('Browser storage quota exceeded while adding videos.');
            break;
          }
          continue;
        }

        sessionFilesRef.current.set(id, file);
        added.push(record);
        workingExisting.push(record);

        // Queue representative thumbnail extraction (unless disabled or known unsupported codec)
        if (
          prefsRef.current.autoGeneratePosters &&
          !record.hasUnsupportedVideoCodec &&
          !record.isAudioOnly
        ) {
          enqueueThumbnail({ videoId: id, source: file, durationHint: record.duration });
        }
      }

      if (added.length > 0) {
        setVideos((prev) => [...added, ...prev]);
        onShowToast?.(
          `Added ${added.length} video${added.length > 1 ? 's' : ''} to Library${
            skippedDuplicates > 0 ? ` (${skippedDuplicates} duplicate${skippedDuplicates > 1 ? 's' : ''} skipped)` : ''
          }`
        );
      } else if (skippedDuplicates > 0) {
        onShowToast?.(
          `Skipped ${skippedDuplicates} duplicate video${skippedDuplicates > 1 ? 's' : ''}`
        );
      }

      return { added, skippedDuplicates, quotaExceeded };
    },
    [askDuplicateDecision, enqueueThumbnail, ensureShowForEpisode, onShowToast]
  );

  // Add an online video source (stores URL + metadata only, never downloads)
  const addOnlineVideo = useCallback(
    async (payload: {
      url: string;
      title: string;
      description?: string;
      category?: string;
      collectionId?: string | null;
      virtualFolder?: string;
    }): Promise<LibraryVideoRecord | null> => {
      const cleanUrl = payload.url.trim();
      if (!cleanUrl) return null;

      const urlPath = cleanUrl.split('?')[0].split('#')[0];
      const inferredFilename = urlPath.split('/').pop() || payload.title || 'stream.mp4';
      const ext = getFileExtension(inferredFilename) || 'mp4';

      const dup = detectDuplicateVideo(
        {
          originalFilename: inferredFilename,
          sourceUrl: cleanUrl,
          sourceType: 'online'
        },
        videosRef.current
      );
      if (dup) {
        const decision = await askDuplicateDecision(dup);
        if (decision.action === 'skip' || decision.action === 'skipAll') {
          onShowToast?.('Skipped duplicate online video');
          return null;
        }
      }

      const meta = await extractVideoMetadata(cleanUrl, { filename: inferredFilename });
      const parsed = parseMediaFilename(payload.title.trim() || inferredFilename);
      let showId: string | undefined;
      if (parsed.mediaType === 'episode' && parsed.showTitle) {
        const show = await ensureShowForEpisode(parsed.showTitle, parsed.releaseYear);
        showId = show.id;
      }
      const id = generateId();
      const record: LibraryVideoRecord = {
        id,
        title: payload.title.trim() || parsed.title || cleanTitleFromFilename(inferredFilename),
        originalFilename: inferredFilename,
        fileExtension: ext,
        description: payload.description?.trim() || undefined,
        sourceType: 'online',
        sourceUrl: cleanUrl,
        mimeType: meta.mimeType,
        mediaType: parsed.mediaType,
        showId,
        showTitle: parsed.showTitle,
        seasonNumber: parsed.seasonNumber,
        episodeNumber: parsed.episodeNumber,
        episodeTitle: parsed.episodeTitle,
        releaseYear: parsed.releaseYear,
        category: payload.category?.trim() || undefined,
        virtualFolder: payload.virtualFolder?.trim() || undefined,
        collectionIds: payload.collectionId ? [payload.collectionId] : [],
        isFavorite: false,
        duration: meta.duration,
        width: meta.width,
        height: meta.height,
        resolution: meta.resolution,
        dateAdded: Date.now(),
        playbackPosition: 0,
        playCount: 0,
        completed: false,
        hasThumbnail: false,
        isMissing: false
      };

      const res = await browserAPI.indexedDB.saveLibraryVideo(record);
      if (!res.ok) {
        if (res.quotaExceeded) {
          setStorageError('Browser storage quota reached.');
        }
        onShowToast?.('Failed to save online video');
        return null;
      }

      setVideos((prev) => [record, ...prev]);
      if (prefsRef.current.autoGeneratePosters) {
        enqueueThumbnail({ videoId: id, source: cleanUrl, durationHint: record.duration });
      }
      onShowToast?.(`Saved "${record.title}" to Library`);
      return record;
    },
    [askDuplicateDecision, enqueueThumbnail, ensureShowForEpisode, onShowToast]
  );

  // Add currently playing video directly to library
  const addCurrentPlayingVideo = useCallback(
    async (item: {
      id: string;
      title: string;
      url: string;
      originalFile?: File;
      duration?: number;
      metadata?: {
        filename?: string;
        fileSize?: number;
        videoType?: string;
        resolution?: string;
        codec?: string;
        audioCodec?: string;
        hasUnsupportedVideoCodec?: boolean;
        isAudioOnly?: boolean;
      };
    }) => {
      if (item.originalFile) {
        await addLocalFiles([{ file: item.originalFile }]);
      } else {
        await addOnlineVideo({ url: item.url, title: item.title });
      }
    },
    [addLocalFiles, addOnlineVideo]
  );

  // Scan a folder (File System Access API with webkitdirectory fallback) with cancellation
  const addFolder = useCallback(async () => {
    const controller = new AbortController();
    scanAbortRef.current = controller;

    try {
      // Modern directory picker (supports persistent handle & rescanning)
      if (typeof (window as any).showDirectoryPicker === 'function') {
        const dirHandle = await (window as any).showDirectoryPicker({ mode: 'read' });
        setScanProgress({
          active: true,
          folderName: dirHandle.name,
          scannedCount: 0,
          addedCount: 0,
          duplicateCount: 0,
          currentFile: 'Scanning directory...'
        });

        const scanned: ScannedFileEntry[] = await scanDirectoryHandle(
          dirHandle,
          ({ scannedCount, currentFile }) => {
            setScanProgress((prev) =>
              prev ? { ...prev, scannedCount, currentFile } : null
            );
          },
          controller.signal
        );

        const folderId = generateId();
        const folder: LibraryFolder = {
          id: folderId,
          name: dirHandle.name,
          path: dirHandle.name,
          dateAdded: Date.now(),
          lastScanned: Date.now(),
          fileCount: scanned.length,
          handle: dirHandle
        };

        await browserAPI.indexedDB.saveFolder(folder);
        setFolders((prev) => [...prev.filter((f) => f.id !== folder.id), folder]);

        const res = await addLocalFiles(
          scanned.map((s) => ({
            file: s.file,
            handle: s.handle,
            folderId,
            folderPath: s.folderPath
          })),
          { skipDuplicatesSilently: true }
        );

        setScanProgress(null);
        if (controller.signal.aborted) {
          onShowToast?.(`Folder scan cancelled (${res.added.length} added before stop)`);
        } else {
          onShowToast?.(`Indexed "${folder.name}": ${res.added.length} new videos`);
        }
        return;
      }

      // Fallback input[webkitdirectory] for Firefox / browsers without showDirectoryPicker
      const files = await new Promise<File[]>((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        (input as any).webkitdirectory = true;
        input.multiple = true;
        input.onchange = (e: any) => resolve(Array.from((e.target?.files || []) as File[]));
        input.oncancel = () => resolve([]);
        input.click();
      });

      if (files.length === 0) return;

      const firstRelPath = (files[0] as any).webkitRelativePath || '';
      const folderName = firstRelPath ? firstRelPath.split('/')[0] : 'Local Folder';
      const folderId = generateId();

      setScanProgress({
        active: true,
        folderName,
        scannedCount: 0,
        addedCount: 0,
        duplicateCount: 0,
        currentFile: 'Indexing files...'
      });

      const entries = files
        .filter((f) => isVideoFile(f))
        .map((file) => {
          const rel: string = (file as any).webkitRelativePath || file.name;
          const parts = rel.split('/');
          parts.pop();
          return {
            file,
            folderId,
            folderPath: parts.join('/') || folderName
          };
        });

      const folder: LibraryFolder = {
        id: folderId,
        name: folderName,
        path: folderName,
        dateAdded: Date.now(),
        lastScanned: Date.now(),
        fileCount: entries.length
      };
      await browserAPI.indexedDB.saveFolder(folder);
      setFolders((prev) => [...prev.filter((f) => f.id !== folder.id), folder]);

      const res = await addLocalFiles(entries, { skipDuplicatesSilently: true });
      setScanProgress(null);
      onShowToast?.(`Scanned "${folderName}": ${res.added.length} new videos`);
    } catch (err: any) {
      setScanProgress(null);
      if (err?.name !== 'AbortError') {
        console.warn('Folder scan error:', err);
        onShowToast?.('Failed to open folder');
      }
    } finally {
      scanAbortRef.current = null;
    }
  }, [addLocalFiles, onShowToast]);

  const cancelScan = useCallback(() => {
    scanAbortRef.current?.abort();
    setScanProgress(null);
  }, []);

  // Rescan an existing folder handle for new or missing videos
  const rescanFolder = useCallback(
    async (folder: LibraryFolder) => {
      if (!folder.handle) {
        onShowToast?.(
          'Re-select this folder to rescan (browser does not keep persistent folder handles after restart).'
        );
        await addFolder();
        return;
      }

      const granted = await browserAPI.fileSystem.verifyPermission(folder.handle, false);
      if (!granted) {
        onShowToast?.('Folder read permission denied');
        return;
      }

      const controller = new AbortController();
      scanAbortRef.current = controller;
      setScanProgress({
        active: true,
        folderName: folder.name,
        scannedCount: 0,
        addedCount: 0,
        duplicateCount: 0,
        currentFile: 'Rescanning...'
      });

      try {
        const scanned = await scanDirectoryHandle(
          folder.handle,
          ({ scannedCount, currentFile }) => {
            setScanProgress((prev) => (prev ? { ...prev, scannedCount, currentFile } : null));
          },
          controller.signal
        );

        const foundNames = new Set(scanned.map((s) => `${s.folderPath}/${s.file.name}`.toLowerCase()));
        // Flag missing files that belong to this folder
        const updatedVideos = videosRef.current.map((v) => {
          if (v.folderId !== folder.id) return v;
          const key = `${v.folderPath || folder.name}/${v.originalFilename}`.toLowerCase();
          const isMissing = !foundNames.has(key);
          return v.isMissing === isMissing ? v : { ...v, isMissing };
        });

        await browserAPI.indexedDB.saveLibraryVideosBatch(
          updatedVideos.filter((v) => v.folderId === folder.id)
        );
        setVideos(updatedVideos);

        const res = await addLocalFiles(
          scanned.map((s) => ({
            file: s.file,
            handle: s.handle,
            folderId: folder.id,
            folderPath: s.folderPath
          })),
          { skipDuplicatesSilently: true }
        );

        const updatedFolder: LibraryFolder = {
          ...folder,
          lastScanned: Date.now(),
          fileCount: scanned.length
        };
        await browserAPI.indexedDB.saveFolder(updatedFolder);
        setFolders((prev) => prev.map((f) => (f.id === folder.id ? updatedFolder : f)));
        onShowToast?.(`Rescanned "${folder.name}": ${res.added.length} new videos found`);
      } finally {
        setScanProgress(null);
        scanAbortRef.current = null;
      }
    },
    [addFolder, addLocalFiles, onShowToast]
  );

  const removeFolder = useCallback(
    async (folderId: string) => {
      await browserAPI.indexedDB.removeFolder(folderId);
      setFolders((prev) => prev.filter((f) => f.id !== folderId));
      // Detach videos from folder without removing the videos
      const affected = videosRef.current
        .filter((v) => v.folderId === folderId)
        .map((v) => ({ ...v, folderId: undefined }));
      if (affected.length > 0) {
        await browserAPI.indexedDB.saveLibraryVideosBatch(affected);
        setVideos((prev) =>
          prev.map((v) => (v.folderId === folderId ? { ...v, folderId: undefined } : v))
        );
      }
      onShowToast?.('Folder removed from library');
    },
    [onShowToast]
  );

  // Update metadata of a single video
  const updateVideo = useCallback(
    async (id: string, patch: Partial<LibraryVideoRecord>) => {
      const existing = videosRef.current.find((v) => v.id === id);
      if (!existing) return;
      const updated: LibraryVideoRecord = { ...existing, ...patch };
      await browserAPI.indexedDB.saveLibraryVideo(updated);
      setVideos((prev) => prev.map((v) => (v.id === id ? updated : v)));

      // Sync favorite/completion/progress with Watch History store
      if (
        patch.isFavorite !== undefined ||
        patch.completed !== undefined ||
        patch.playbackPosition !== undefined
      ) {
        await browserAPI.indexedDB.saveHistoryItem({
          id: updated.id,
          name: updated.title,
          duration: updated.duration || 0,
          position: updated.playbackPosition || 0,
          lastPlayed: updated.lastPlayed || Date.now(),
          completed: updated.completed,
          isFavorite: updated.isFavorite,
          sourceUrl: updated.sourceType === 'online' ? updated.sourceUrl : undefined,
          isLocalFile: updated.sourceType === 'local',
          fileSize: updated.fileSize,
          resolution: updated.resolution,
          videoType: updated.mimeType
        });
      }
    },
    []
  );

  const toggleFavorite = useCallback(
    async (id: string) => {
      const existing = videosRef.current.find((v) => v.id === id);
      if (!existing) return;
      const next = !existing.isFavorite;
      await updateVideo(id, { isFavorite: next });
      onShowToast?.(next ? 'Added to Favorites' : 'Removed from Favorites');
    },
    [updateVideo, onShowToast]
  );

  const resetProgress = useCallback(
    async (id: string) => {
      await updateVideo(id, { playbackPosition: 0, completed: false });
      onShowToast?.('Playback progress reset');
    },
    [updateVideo, onShowToast]
  );

  const recordPlayback = useCallback(
    async (id: string, position: number, duration: number, incrementPlayCount = false) => {
      const existing = videosRef.current.find((v) => v.id === id);
      if (!existing) return;
      const threshold = Math.max(0.5, Math.min(0.99, (prefsRef.current.autoMarkWatchedThreshold || 90) / 100));
      const completed = duration > 0 && position / duration >= threshold;
      const updated: LibraryVideoRecord = {
        ...existing,
        duration: duration > 0 ? duration : existing.duration,
        playbackPosition: Math.max(0, position),
        completed: existing.completed || completed,
        hiddenFromContinue: completed && prefsRef.current.removeCompletedFromContinue ? true : false,
        lastPlayed: Date.now(),
        playCount: incrementPlayCount ? (existing.playCount || 0) + 1 : existing.playCount || 0
      };
      await browserAPI.indexedDB.saveLibraryVideo(updated);
      setVideos((prev) => prev.map((v) => (v.id === id ? updated : v)));
    },
    []
  );

  // Relink a missing or moved local file without losing metadata, collections, or progress
  const relinkVideoFile = useCallback(
    async (id: string) => {
      const entries = await browserAPI.fileSystem.openVideoFilesWithHandles(false);
      if (entries.length === 0) return;
      const { file, handle } = entries[0];
      sessionFilesRef.current.set(id, file);

      const meta = await extractVideoMetadata(file, { fileSize: file.size, filename: file.name });
      const fingerprint = await computeFileFingerprint(file);
      await updateVideo(id, {
        originalFilename: file.name,
        fileExtension: getFileExtension(file.name),
        fileSize: file.size,
        lastModified: file.lastModified,
        fileHandle: handle,
        fingerprint,
        isMissing: false,
        duration: meta.duration,
        width: meta.width,
        height: meta.height,
        resolution: meta.resolution,
        bitrate: meta.bitrate,
        videoCodec: meta.videoCodec,
        audioCodec: meta.audioCodec,
        hasUnsupportedVideoCodec: meta.hasUnsupportedVideoCodec,
        isAudioOnly: meta.isAudioOnly
      });
      enqueueThumbnail({ videoId: id, source: file, durationHint: meta.duration });
      onShowToast?.(`Relinked "${file.name}"`);
    },
    [enqueueThumbnail, onShowToast, updateVideo]
  );

  const regenerateThumbnail = useCallback(
    async (id: string) => {
      const video = videosRef.current.find((v) => v.id === id);
      if (!video) return;
      let source: File | string | null = null;
      if (video.sourceType === 'online' && video.sourceUrl) {
        source = video.sourceUrl;
      } else {
        const res = await resolvePlayableFile(video);
        source = res.file;
      }
      if (!source) {
        onShowToast?.('Locate the file first to regenerate its thumbnail');
        return;
      }
      const nextSeed = Math.floor(Math.random() * 5);
      enqueueThumbnail({
        videoId: id,
        source,
        durationHint: video.duration,
        seedOffset: nextSeed
      });
      onShowToast?.('Regenerating thumbnail...');
    },
    [enqueueThumbnail, onShowToast, resolvePlayableFile]
  );

  const uploadCustomPoster = useCallback(
    async (id: string, imageFile: File) => {
      const ok = await uploadArtwork(id, imageFile, 'poster');
      if (!ok) {
        onShowToast?.('Failed to save custom poster');
        return;
      }
      await updateVideo(id, {
        hasThumbnail: true,
        customPoster: true,
        thumbnailFailed: false,
        thumbnailUpdatedAt: Date.now()
      });
      onShowToast?.('Custom poster updated');
    },
    [onShowToast, updateVideo, uploadArtwork]
  );

  const uploadCustomBackdrop = useCallback(
    async (id: string, imageFile: File) => {
      const ok = await uploadArtwork(`backdrop:${id}`, imageFile, 'backdrop');
      if (!ok) {
        onShowToast?.('Failed to save backdrop image');
        return;
      }
      await updateVideo(id, {
        hasBackdrop: true,
        backdropUpdatedAt: Date.now()
      });
      onShowToast?.('Backdrop artwork updated');
    },
    [onShowToast, updateVideo, uploadArtwork]
  );

  // Remove videos from library (never deletes original files on disk)
  const removeVideos = useCallback(
    async (ids: string[]) => {
      if (ids.length === 0) return;
      await browserAPI.indexedDB.deleteLibraryVideos(ids);
      ids.forEach((id) => {
        sessionFilesRef.current.delete(id);
        thumbCacheRef.current.delete(id);
      });
      setVideos((prev) => prev.filter((v) => !ids.includes(v.id)));
      refreshStorageInfo();
      onShowToast?.(
        `Removed ${ids.length} item${ids.length > 1 ? 's' : ''} from library (original files untouched)`
      );
    },
    [onShowToast, refreshStorageInfo]
  );

  // Bulk mutations
  const bulkUpdateVideos = useCallback(
    async (ids: string[], updater: (v: LibraryVideoRecord) => LibraryVideoRecord) => {
      const idSet = new Set(ids);
      const updatedBatch: LibraryVideoRecord[] = [];
      const nextAll = videosRef.current.map((v) => {
        if (!idSet.has(v.id)) return v;
        const next = updater(v);
        updatedBatch.push(next);
        return next;
      });
      if (updatedBatch.length === 0) return;
      await browserAPI.indexedDB.saveLibraryVideosBatch(updatedBatch);
      setVideos(nextAll);
    },
    []
  );

  const bulkRegenerateThumbnails = useCallback(
    async (ids: string[]) => {
      let queued = 0;
      for (const id of ids) {
        const video = videosRef.current.find((v) => v.id === id);
        if (!video) continue;
        const source =
          video.sourceType === 'online' && video.sourceUrl
            ? video.sourceUrl
            : (await resolvePlayableFile(video)).file;
        if (source) {
          enqueueThumbnail({ videoId: id, source, durationHint: video.duration, seedOffset: 1 });
          queued += 1;
        }
      }
      onShowToast?.(
        queued > 0
          ? `Queued thumbnail regeneration for ${queued} video${queued > 1 ? 's' : ''}`
          : 'No accessible files found to regenerate thumbnails'
      );
    },
    [enqueueThumbnail, onShowToast, resolvePlayableFile]
  );

  // Collections CRUD (supports nested collections)
  const saveCollection = useCallback(
    async (collection: LibraryCollection) => {
      await browserAPI.indexedDB.saveCollection(collection);
      setCollections((prev) => {
        const exists = prev.some((c) => c.id === collection.id);
        return exists
          ? prev.map((c) => (c.id === collection.id ? collection : c))
          : [...prev, collection];
      });
      onShowToast?.(`Saved collection "${collection.name}"`);
    },
    [onShowToast]
  );

  const deleteCollection = useCallback(
    async (collectionId: string) => {
      await browserAPI.indexedDB.deleteCollection(collectionId);
      setCollections((prev) =>
        prev
          .filter((c) => c.id !== collectionId)
          .map((c) => (c.parentId === collectionId ? { ...c, parentId: null } : c))
      );
      setVideos((prev) =>
        prev.map((v) => ({
          ...v,
          collectionIds: (v.collectionIds || []).filter((cid) => cid !== collectionId)
        }))
      );
      onShowToast?.('Collection deleted (videos preserved)');
    },
    [onShowToast]
  );

  // TV Shows CRUD & navigation
  const updateTVShow = useCallback(async (showId: string, patch: Partial<TVShowRecord>) => {
    const existing = tvShowsRef.current.find((s) => s.id === showId);
    if (!existing) return;
    const updated: TVShowRecord = { ...existing, ...patch };
    await browserAPI.indexedDB.saveTVShow(updated);
    setTVShows((prev) => prev.map((s) => (s.id === showId ? updated : s)));
  }, []);

  const deleteTVShow = useCallback(
    async (showId: string) => {
      await browserAPI.indexedDB.deleteTVShow(showId);
      thumbCacheRef.current.delete(`show:${showId}`);
      thumbCacheRef.current.delete(`backdrop:show:${showId}`);
      setTVShows((prev) => prev.filter((s) => s.id !== showId));
      // Detach episodes cleanly back to movies without deleting files or records
      const affected = videosRef.current
        .filter((v) => v.showId === showId)
        .map((v) => ({ ...v, showId: undefined }));
      if (affected.length > 0) {
        await browserAPI.indexedDB.saveLibraryVideosBatch(affected);
        setVideos((prev) =>
          prev.map((v) => (v.showId === showId ? { ...v, showId: undefined } : v))
        );
      }
      onShowToast?.('TV show removed (video files untouched)');
    },
    [onShowToast]
  );

  const getAdjacentEpisode = useCallback(
    (videoId: string, direction: 'next' | 'prev'): LibraryVideoRecord | null => {
      const current = videosRef.current.find((v) => v.id === videoId);
      if (!current || current.mediaType !== 'episode' || !current.showId) return null;
      const episodes = videosRef.current
        .filter((v) => v.showId === current.showId && v.mediaType === 'episode')
        .sort((a, b) => {
          const sDiff = (a.seasonNumber || 0) - (b.seasonNumber || 0);
          if (sDiff !== 0) return sDiff;
          return (a.episodeNumber || 0) - (b.episodeNumber || 0);
        });
      const idx = episodes.findIndex((e) => e.id === videoId);
      if (idx === -1) return null;
      const nextIdx = direction === 'next' ? idx + 1 : idx - 1;
      return nextIdx >= 0 && nextIdx < episodes.length ? episodes[nextIdx] : null;
    },
    []
  );

  // Featured toggle for Hero banner
  const toggleFeatured = useCallback(
    async (id: string, kind: 'video' | 'show') => {
      if (kind === 'show') {
        const show = tvShowsRef.current.find((s) => s.id === id);
        if (!show) return;
        const next = !show.isFeatured;
        await updateTVShow(id, { isFeatured: next });
        onShowToast?.(next ? 'Pinned to Featured Banner' : 'Unpinned from Featured Banner');
      } else {
        const vid = videosRef.current.find((v) => v.id === id);
        if (!vid) return;
        const next = !vid.isFeatured;
        await updateVideo(id, { isFeatured: next });
        onShowToast?.(next ? 'Pinned to Featured Banner' : 'Unpinned from Featured Banner');
      }
    },
    [onShowToast, updateTVShow, updateVideo]
  );

  // Custom Playlists CRUD
  const savePlaylist = useCallback(
    async (playlist: CustomPlaylist) => {
      const updated = { ...playlist, dateUpdated: Date.now() };
      await browserAPI.indexedDB.savePlaylist(updated);
      setPlaylists((prev) => {
        const exists = prev.some((p) => p.id === updated.id);
        return exists ? prev.map((p) => (p.id === updated.id ? updated : p)) : [updated, ...prev];
      });
      onShowToast?.(`Saved playlist "${updated.name}"`);
    },
    [onShowToast]
  );

  const deletePlaylist = useCallback(
    async (playlistId: string) => {
      await browserAPI.indexedDB.deletePlaylist(playlistId);
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      onShowToast?.('Playlist deleted');
    },
    [onShowToast]
  );

  const addItemsToPlaylist = useCallback(
    async (playlistId: string, videoIds: string[]) => {
      const pl = playlistsRef.current.find((p) => p.id === playlistId);
      if (!pl || videoIds.length === 0) return;
      const existingSet = new Set(pl.itemIds);
      const merged = [...pl.itemIds, ...videoIds.filter((id) => !existingSet.has(id))];
      await savePlaylist({ ...pl, itemIds: merged });
    },
    [savePlaylist]
  );

  const removeItemFromPlaylist = useCallback(
    async (playlistId: string, videoId: string) => {
      const pl = playlistsRef.current.find((p) => p.id === playlistId);
      if (!pl) return;
      const updated: CustomPlaylist = {
        ...pl,
        itemIds: pl.itemIds.filter((id) => id !== videoId),
        dateUpdated: Date.now()
      };
      await browserAPI.indexedDB.savePlaylist(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    },
    []
  );

  const reorderPlaylistItems = useCallback(
    async (playlistId: string, fromIndex: number, toIndex: number) => {
      const pl = playlistsRef.current.find((p) => p.id === playlistId);
      if (!pl || fromIndex === toIndex) return;
      const next = [...pl.itemIds];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return;
      next.splice(toIndex, 0, moved);
      const updated: CustomPlaylist = { ...pl, itemIds: next, dateUpdated: Date.now() };
      await browserAPI.indexedDB.savePlaylist(updated);
      setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
    },
    []
  );

  // Watch history helpers
  const refreshHistory = useCallback(async () => {
    const hist = await browserAPI.indexedDB.getHistory();
    setWatchHistory(hist);
  }, []);

  const removeFromContinueWatching = useCallback(
    async (id: string) => {
      await updateVideo(id, { hiddenFromContinue: true });
      onShowToast?.('Removed from Continue Watching');
    },
    [onShowToast, updateVideo]
  );

  const clearWatchHistory = useCallback(async () => {
    await browserAPI.indexedDB.clearHistory();
    setWatchHistory([]);
    const touched = videosRef.current.map((v) => ({
      ...v,
      lastPlayed: undefined,
      playbackPosition: 0,
      completed: false,
      hiddenFromContinue: false
    }));
    if (touched.length > 0) {
      await browserAPI.indexedDB.saveLibraryVideosBatch(touched);
      setVideos(touched);
    }
    onShowToast?.('Watch history cleared');
  }, [onShowToast]);

  // Recent searches helpers
  const addRecentSearch = useCallback(
    (query: string) => {
      const trimmed = query.trim();
      if (trimmed.length < 2) return;
      const current = prefsRef.current.recentSearches || [];
      const next = [trimmed, ...current.filter((q) => q.toLowerCase() !== trimmed.toLowerCase())].slice(0, 8);
      updatePrefs({ recentSearches: next });
    },
    [updatePrefs]
  );

  const clearRecentSearches = useCallback(() => {
    updatePrefs({ recentSearches: [] });
  }, [updatePrefs]);

  // Clear thumbnail cache without removing library entries
  const clearThumbnailCache = useCallback(async () => {
    await browserAPI.indexedDB.clearThumbnails();
    thumbCacheRef.current.clear();
    thumbListenersRef.current.forEach((listeners) => listeners.forEach((cb) => cb(null)));
    setVideos((prev) =>
      prev.map((v) => ({
        ...v,
        hasThumbnail: false,
        customPoster: false,
        thumbnailUpdatedAt: undefined,
        thumbnailFailed: false
      }))
    );
    await refreshStorageInfo();
    onShowToast?.('Thumbnail cache cleared (library entries preserved)');
  }, [onShowToast, refreshStorageInfo]);

  // Export library backup JSON (v2 includes TV shows and custom playlists)
  const exportLibrary = useCallback(
    async (includeThumbnails: boolean) => {
      const thumbs = includeThumbnails ? await browserAPI.indexedDB.getAllThumbnails() : undefined;
      const bundle = buildLibraryExportBundle(
        videosRef.current,
        collections,
        folders,
        prefs,
        thumbs,
        { tvShows: tvShowsRef.current, playlists: playlistsRef.current }
      );
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `cine-media-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onShowToast?.(
        `Exported ${videosRef.current.length} videos, ${tvShowsRef.current.length} shows, ${playlistsRef.current.length} playlists${
          includeThumbnails ? ' with artwork' : ''
        }`
      );
    },
    [collections, folders, onShowToast, prefs]
  );

  // Import library backup JSON with duplicate detection
  const importLibrary = useCallback(
    async (file: File): Promise<{ importedVideos: number; skippedDuplicates: number; importedCollections: number }> => {
      const text = await file.text();
      const bundle: LibraryExportBundle = parseLibraryImportJson(text);

      // Merge collections
      const existingColIds = new Set(collections.map((c) => c.id));
      let importedCollections = 0;
      const newCols: LibraryCollection[] = [];
      for (const col of bundle.collections) {
        if (!existingColIds.has(col.id)) {
          await browserAPI.indexedDB.saveCollection(col);
          newCols.push(col);
          importedCollections += 1;
        }
      }
      if (newCols.length > 0) {
        setCollections((prev) => [...prev, ...newCols]);
      }

      // Restore folders metadata (handles must be re-granted by browser if local)
      const existingFolderIds = new Set(folders.map((f) => f.id));
      const newFolders: LibraryFolder[] = [];
      for (const f of bundle.folders) {
        if (!existingFolderIds.has(f.id)) {
          await browserAPI.indexedDB.saveFolder(f);
          newFolders.push(f);
        }
      }
      if (newFolders.length > 0) {
        setFolders((prev) => [...prev, ...newFolders]);
      }

      // Merge TV shows
      if (Array.isArray(bundle.tvShows) && bundle.tvShows.length > 0) {
        const existingShowIds = new Set(tvShowsRef.current.map((s) => s.id));
        const newShows: TVShowRecord[] = [];
        for (const show of bundle.tvShows) {
          if (!existingShowIds.has(show.id)) {
            await browserAPI.indexedDB.saveTVShow(show);
            newShows.push(show);
          }
        }
        if (newShows.length > 0) {
          setTVShows((prev) => [...prev, ...newShows]);
        }
      }

      // Merge custom playlists
      if (Array.isArray(bundle.playlists) && bundle.playlists.length > 0) {
        const existingPlIds = new Set(playlistsRef.current.map((p) => p.id));
        const newPls: CustomPlaylist[] = [];
        for (const pl of bundle.playlists) {
          if (!existingPlIds.has(pl.id)) {
            await browserAPI.indexedDB.savePlaylist(pl);
            newPls.push(pl);
          }
        }
        if (newPls.length > 0) {
          setPlaylists((prev) => [...prev, ...newPls]);
        }
      }

      // Restore videos skipping duplicates
      const workingExisting = [...videosRef.current];
      const addedVideos: LibraryVideoRecord[] = [];
      let skippedDuplicates = 0;

      for (const raw of bundle.videos) {
        const dup = detectDuplicateVideo(
          {
            originalFilename: raw.originalFilename,
            fileSize: raw.fileSize,
            duration: raw.duration,
            fingerprint: raw.fingerprint,
            sourceUrl: raw.sourceUrl,
            sourceType: raw.sourceType
          },
          workingExisting
        );
        if (dup) {
          skippedDuplicates += 1;
          continue;
        }
        const restored: LibraryVideoRecord = {
          ...raw,
          mediaType: raw.mediaType || 'movie',
          collectionIds: Array.isArray(raw.collectionIds) ? raw.collectionIds : [],
          isMissing: raw.sourceType === 'local' ? true : false
        };
        addedVideos.push(restored);
        workingExisting.push(restored);

        const importedThumb = bundle.thumbnails?.[raw.id];
        if (importedThumb) {
          await browserAPI.indexedDB.saveThumbnail(raw.id, importedThumb);
          notifyThumbListeners(raw.id, importedThumb);
          restored.hasThumbnail = true;
        }
      }

      // Restore non-video artwork entries (backdrops, show posters, collection artwork)
      if (bundle.thumbnails) {
        for (const [key, dataUrl] of Object.entries(bundle.thumbnails)) {
          if (key.includes(':')) {
            await browserAPI.indexedDB.saveThumbnail(key, dataUrl);
            notifyThumbListeners(key, dataUrl);
          }
        }
      }

      if (addedVideos.length > 0) {
        await browserAPI.indexedDB.saveLibraryVideosBatch(addedVideos);
        setVideos((prev) => [...addedVideos, ...prev]);
      }

      if (bundle.preferences) {
        updatePrefs(bundle.preferences);
      }

      await refreshStorageInfo();
      onShowToast?.(
        `Imported ${addedVideos.length} videos, ${importedCollections} collections (${skippedDuplicates} duplicates skipped)`
      );
      return {
        importedVideos: addedVideos.length,
        skippedDuplicates,
        importedCollections
      };
    },
    [collections, folders, notifyThumbListeners, onShowToast, refreshStorageInfo, updatePrefs]
  );

  return {
    videos,
    tvShows,
    collections,
    playlists,
    folders,
    watchHistory,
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
    resolvePlayableFile,
    addLocalFiles,
    addOnlineVideo,
    addCurrentPlayingVideo,
    addFolder,
    cancelScan,
    rescanFolder,
    removeFolder,
    updateVideo,
    toggleFavorite,
    resetProgress,
    recordPlayback,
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
    getAdjacentEpisode,
    toggleFeatured,
    savePlaylist,
    deletePlaylist,
    addItemsToPlaylist,
    removeItemFromPlaylist,
    reorderPlaylistItems,
    refreshHistory,
    removeFromContinueWatching,
    clearWatchHistory,
    addRecentSearch,
    clearRecentSearches,
    clearThumbnailCache,
    exportLibrary,
    importLibrary
  };
}

