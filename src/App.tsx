import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  PlaylistItem,
  PlayerSettings,
  SubtitleSettings,
  SubtitleTrack,
  ToastMessage,
  VideoBookmark
} from './types';
import { SAMPLE_VIDEOS } from './utils/sampleMedia';
import { parseSRT } from './utils/srtParser';
import { parseVTT } from './utils/vttParser';
import { parseASSWithStyles } from './utils/assParser';
import { extractMkvSubtitles, isMkvContainer } from './utils/mkvSubtitleParser';
import { inspectMediaFile } from './utils/codecInspector';
import { evaluateBrowserCompatibility, buildProcessingDecision } from './utils/codecCompatibility';
import { probeWebCodecsSupport, selectOptimalPlaybackBackend } from './utils/playbackEngine';
import { lookupCachedConversion, DEFAULT_COMPANION_URL } from './utils/conversionEngine';
import { cleanTitleFromFilename, generateId, isVideoFile, isSubtitleFile } from './utils/fileHelpers';
import { formatTime } from './utils/formatTime';
import { browserAPI } from './browser/browserAPI';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useLibraryManager } from './hooks/useLibraryManager';
import { extensionStorage } from './utils/extensionStorage';
import { LibraryVideoRecord } from './types/library';
import { EmptyState } from './components/EmptyState/EmptyState';
import { VideoPlayer } from './components/VideoPlayer/VideoPlayer';
import { PlaylistPanel } from './components/Playlist/PlaylistPanel';
import { SettingsModal } from './components/Settings/SettingsModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcuts/KeyboardShortcutsModal';
import { AudioEqualizerModal } from './components/AudioEffects/AudioEqualizerModal';
import { MediaLibrary, PlaybackQueueOptions } from './components/MediaLibrary/MediaLibrary';
import { Toast } from './components/Common/Toast';

const DEFAULT_PLAYER_SETTINGS: PlayerSettings = {
  defaultSpeed: 1.0,
  skipSeconds: 10,
  autoPlay: true,
  autoResume: true,
  rememberVolume: true,
  volume: 1.0,
  isMuted: false,
  loop: false,
  audioBoost: true,
  defaultAspectRatio: 'contain',
  themeAccent: '#00F0FF',
  doubleClickAction: 'fullscreen',
  showRemainingTime: false,
  compactControls: false,
  hardwareAcceleration: true,
  timelinePreviewEnabled: true,
  timelinePreviewSize: 'medium',
  timelinePreviewInterval: 150,
  timelinePreviewShowTimestamp: true,
  timelinePreviewPosition: 'auto',
  conversionQuality: 'balanced',
  conversionCompanionUrl: DEFAULT_COMPANION_URL,
  conversionCacheLimitMB: 500,
  conversionAutoUseCache: true,
  conversionPreferHardwareAccel: true
};

const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  enabled: true,
  size: 'medium',
  color: '#FFFFFF',
  backgroundOpacity: 0.6,
  position: 'bottom',
  font: 'sans',
  outline: 'thin',
  preserveAssStyles: true,
  bottomOffset: 24,
  syncOffset: 0
};

// Gather initial bookmarks from sample videos
const INITIAL_BOOKMARKS: VideoBookmark[] = SAMPLE_VIDEOS.flatMap(
  (video) => video.bookmarks || []
);

export default function App() {
  // Persistence for settings & playlist
  const [rawPlayerSettings, setRawPlayerSettings] = useLocalStorage<PlayerSettings>(
    'cine_player_settings',
    DEFAULT_PLAYER_SETTINGS
  );
  const playerSettings: PlayerSettings = {
    ...DEFAULT_PLAYER_SETTINGS,
    ...rawPlayerSettings
  };
  const setPlayerSettings = useCallback(
    (value: PlayerSettings | ((prev: PlayerSettings) => PlayerSettings)) => {
      setRawPlayerSettings((prev) => {
        const merged = { ...DEFAULT_PLAYER_SETTINGS, ...prev };
        return typeof value === 'function' ? value(merged) : value;
      });
    },
    [setRawPlayerSettings]
  );

  const [subtitleSettings, setSubtitleSettings] = useLocalStorage<SubtitleSettings>(
    'cine_subtitle_settings',
    DEFAULT_SUBTITLE_SETTINGS
  );

  // Playlist & Active Media State
  const [playlist, setPlaylist] = useState<PlaylistItem[]>(SAMPLE_VIDEOS);
  const [currentVideo, setCurrentVideo] = useState<PlaylistItem | null>(null);
  const [currentPlaybackTime, setCurrentPlaybackTime] = useState<number>(0);
  const [currentPlaybackDuration, setCurrentPlaybackDuration] = useState<number>(0);
  const seekToVideoRef = useRef<((time: number) => void) | null>(null);
  const lastHistorySyncRef = useRef<number>(0);
  const activeQueueRef = useRef<{
    type: 'show' | 'playlist';
    ids: string[];
    shuffle?: boolean;
    repeat?: 'none' | 'all' | 'one';
  } | null>(null);
  const playLibraryVideoRef = useRef<
    ((record: LibraryVideoRecord, resume?: boolean, queue?: PlaybackQueueOptions) => Promise<void>) | null
  >(null);

  // Bookmarks State & Persistence
  const [bookmarks, setBookmarks] = useLocalStorage<VideoBookmark[]>(
    'cine_video_bookmarks_list',
    INITIAL_BOOKMARKS
  );

  // Modals & Panels State
  const [isPlaylistOpen, setIsPlaylistOpen] = useState(false);
  const [playlistTab, setPlaylistTab] = useState<'playlist' | 'bookmarks' | 'history' | 'library'>('playlist');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isEqualizerOpen, setIsEqualizerOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  // Toast notifications
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((text: string, duration: number = 2000) => {
    const id = generateId();
    setToasts((prev) => [...prev, { id, text, duration }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Unified Media Library Manager (IndexedDB v2 + Thumbnail Worker + History Sync)
  const library = useLibraryManager(showToast);

  // Check URL query parameters for direct stream URL loading (?src=...&title=...)
  useEffect(() => {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const src = urlParams.get('src');
      const title = urlParams.get('title');
      if (src) {
        const newItem: PlaylistItem = {
          id: generateId(),
          title: title ? decodeURIComponent(title) : 'Web Stream Video',
          url: src,
          dateAdded: Date.now(),
          subtitleTracks: []
        };
        setPlaylist((prev) => [newItem, ...prev]);
        setCurrentVideo(newItem);
        showToast(`Playing: ${newItem.title}`);
      }
    } catch (e) {
      console.debug('URL params read note:', e);
    }
  }, [showToast]);

  // Playlist Navigation
  const handleSelectVideo = useCallback((video: PlaylistItem) => {
    setCurrentVideo(video);
  }, []);

  const handleNextVideo = useCallback(() => {
    if (!currentVideo) return;

    // Smart TV Show / Custom Playlist queue navigation
    const q = activeQueueRef.current;
    if (q && q.ids.length > 0) {
      if (q.type === 'show' && !library.prefs.episodeAutoplayNext) {
        return;
      }
      if (q.repeat === 'one') {
        if (seekToVideoRef.current) seekToVideoRef.current(0);
        return;
      }
      const idx = q.ids.indexOf(currentVideo.id);
      if (idx !== -1) {
        let nextId: string | null = null;
        if (q.shuffle && q.ids.length > 1) {
          const candidates = q.ids.filter((id) => id !== currentVideo.id);
          nextId = candidates[Math.floor(Math.random() * candidates.length)];
        } else if (idx < q.ids.length - 1) {
          nextId = q.ids[idx + 1];
        } else if (q.repeat === 'all') {
          nextId = q.ids[0];
        }
        if (nextId) {
          const nextRec = library.videos.find((v) => v.id === nextId);
          if (nextRec && playLibraryVideoRef.current) {
            playLibraryVideoRef.current(nextRec, false, q);
            showToast(
              q.type === 'show' ? `Up Next: ${nextRec.title}` : `Next in Playlist: ${nextRec.title}`
            );
            return;
          }
        }
      }
    }

    if (playlist.length === 0) return;
    const currentIndex = playlist.findIndex((v) => v.id === currentVideo.id);
    if (currentIndex !== -1 && currentIndex < playlist.length - 1) {
      setCurrentVideo(playlist[currentIndex + 1]);
    } else if (playerSettings.loop && playlist.length > 0) {
      setCurrentVideo(playlist[0]);
    }
  }, [currentVideo, playlist, playerSettings.loop, library.prefs.episodeAutoplayNext, library.videos, showToast]);

  const handlePrevVideo = useCallback(() => {
    if (!currentVideo) return;

    const q = activeQueueRef.current;
    if (q && q.ids.length > 0) {
      const idx = q.ids.indexOf(currentVideo.id);
      if (idx > 0) {
        const prevRec = library.videos.find((v) => v.id === q.ids[idx - 1]);
        if (prevRec && playLibraryVideoRef.current) {
          playLibraryVideoRef.current(prevRec, false, q);
          return;
        }
      }
    }

    if (playlist.length === 0) return;
    const currentIndex = playlist.findIndex((v) => v.id === currentVideo.id);
    if (currentIndex > 0) {
      setCurrentVideo(playlist[currentIndex - 1]);
    }
  }, [currentVideo, playlist, library.videos]);

  // Listen to Extension Runtime messages and Global Commands
  useEffect(() => {
    const removeListener = browserAPI.runtime.onMessage((message) => {
      if (!message || !message.type) return;

      if (message.type === 'COMMAND_PLAY_PAUSE') {
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
      } else if (message.type === 'COMMAND_NEXT') {
        handleNextVideo();
      } else if (message.type === 'COMMAND_PREV') {
        handlePrevVideo();
      } else if (message.type === 'OPEN_VIDEO_URL' && message.payload?.videoUrl) {
        const newItem: PlaylistItem = {
          id: generateId(),
          title: message.payload.title || 'Web Stream Video',
          url: message.payload.videoUrl,
          dateAdded: Date.now(),
          subtitleTracks: []
        };
        setPlaylist((prev) => [newItem, ...prev]);
        setCurrentVideo(newItem);
        showToast(`Playing: ${newItem.title}`);
      }
    });

    return () => removeListener();
  }, [handleNextVideo, handlePrevVideo, showToast]);

  // Bookmark Management Handlers
  const handleAddBookmark = useCallback(
    (label?: string, color?: string, time?: number) => {
      if (!currentVideo) return;
      const targetTime = time !== undefined ? Math.max(0, time) : Math.max(0, currentPlaybackTime);
      const formattedTime = formatTime(targetTime, currentPlaybackDuration >= 3600);
      const newBm: VideoBookmark = {
        id: generateId(),
        videoId: currentVideo.id,
        videoTitle: currentVideo.title,
        timestamp: targetTime,
        label: label || `Bookmark at ${formattedTime}`,
        createdAt: Date.now(),
        color: color || '#00F0FF'
      };

      setBookmarks((prev) => {
        const filtered = prev.filter(
          (b) => !(b.videoId === currentVideo.id && Math.abs(b.timestamp - targetTime) < 0.8)
        );
        const updated = [...filtered, newBm];
        return updated;
      });
      showToast(`Saved bookmark: "${newBm.label}"`);
    },
    [currentVideo, currentPlaybackTime, currentPlaybackDuration, setBookmarks, showToast]
  );

  const handleUpdateBookmark = useCallback(
    (id: string, newLabel: string, newColor?: string) => {
      setBookmarks((prev) =>
        prev.map((bm) =>
          bm.id === id ? { ...bm, label: newLabel, color: newColor || bm.color } : bm
        )
      );
      showToast('Bookmark updated');
    },
    [setBookmarks, showToast]
  );

  const handleDeleteBookmark = useCallback(
    (id: string) => {
      setBookmarks((prev) => prev.filter((bm) => bm.id !== id));
    },
    [setBookmarks]
  );

  const handleClearBookmarks = useCallback(
    (videoId: string) => {
      setBookmarks((prev) => prev.filter((bm) => bm.videoId !== videoId));
    },
    [setBookmarks]
  );

  const handleOpenBookmarksPanel = useCallback(() => {
    setPlaylistTab('bookmarks');
    setIsPlaylistOpen(true);
  }, []);

  const handleOpenPlaylistPanel = useCallback(() => {
    setPlaylistTab('playlist');
    setIsPlaylistOpen(true);
  }, []);

  // Process Local Files (Supports MKV, MP4, WebM, and SRT/VTT/ASS subtitles)
  const handleOpenLocalFiles = useCallback(
    async (files: FileList) => {
      const videoFiles: File[] = [];
      const subFiles: File[] = [];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        if (isVideoFile(file)) {
          videoFiles.push(file);
        } else if (isSubtitleFile(file)) {
          subFiles.push(file);
        }
      }

      // Parse dropped subtitles
      const parsedSubs: SubtitleTrack[] = [];
      for (const subFile of subFiles) {
        try {
          const text = await subFile.text();
          const nameLower = subFile.name.toLowerCase();
          let cues = [];

          if (nameLower.endsWith('.ass') || nameLower.endsWith('.ssa')) {
            cues = parseASSWithStyles(text).cues;
          } else if (nameLower.endsWith('.srt') || nameLower.endsWith('.sub') || nameLower.endsWith('.sbv')) {
            cues = parseSRT(text);
          } else {
            cues = parseVTT(text);
          }

          if (cues.length > 0) {
            parsedSubs.push({
              id: generateId(),
              label: subFile.name.replace(/\.[^/.]+$/, ''),
              language: 'custom',
              format: nameLower.endsWith('.ass') ? 'ASS' : nameLower.endsWith('.ssa') ? 'SSA' : nameLower.endsWith('.vtt') ? 'WebVTT' : 'SRT',
              isCustom: true,
              cues
            });
          }
        } catch (e) {
          console.warn('Error reading subtitle file:', e);
        }
      }

      if (videoFiles.length > 0) {
        let totalEmbeddedSubsFound = 0;
        const newItems: PlaylistItem[] = [];

        for (const file of videoFiles) {
          const objectUrl = URL.createObjectURL(file);
          const isMkv = await isMkvContainer(file);
          let embeddedSubs: SubtitleTrack[] = [];
          let inspection: Awaited<ReturnType<typeof inspectMediaFile>> | null = null;
          let compatibility: Awaited<ReturnType<typeof evaluateBrowserCompatibility>> | null = null;
          let decision: ReturnType<typeof buildProcessingDecision> | null = null;

          try {
            inspection = await inspectMediaFile(file);
            compatibility = await evaluateBrowserCompatibility(inspection);
            decision = buildProcessingDecision(inspection, compatibility, {
              quality: playerSettings.conversionQuality || 'balanced'
            });
          } catch (e) {
            console.warn('Error inspecting media file codecs:', e);
          }

          if (isMkv) {
            try {
              embeddedSubs = await extractMkvSubtitles(file);
              totalEmbeddedSubsFound += embeddedSubs.length;
            } catch (e) {
              console.warn('Error extracting MKV embedded subtitles:', e);
            }
          }

          const combinedSubs = [...embeddedSubs, ...parsedSubs];
          const primaryVideo = inspection?.videoStreams[0];
          const primaryAudio = inspection?.audioStreams[0];
          const hasUnsupportedVideo = Boolean(
            compatibility &&
              (compatibility.video === 'unsupported' ||
                !inspection?.hasVideoTrack ||
                decision?.action === 'video-transcode' ||
                decision?.action === 'full-transcode')
          );

          // Automatically check Conversion Cache for previously validated converted copy
          let finalUrl = objectUrl;
          let usedCache = false;
          let cacheKey: string | undefined;
          let usedEncoder: string | undefined;
          if (
            hasUnsupportedVideo &&
            playerSettings.conversionAutoUseCache !== false &&
            inspection?.fingerprint
          ) {
            const cached = await lookupCachedConversion(
              file,
              inspection.fingerprint,
              playerSettings.conversionQuality || 'balanced',
              decision?.action
            );
            if (cached) {
              finalUrl = cached.url;
              usedCache = true;
              cacheKey = cached.record.cacheKey;
              usedEncoder = cached.record.usedEncoder;
            }
          }

          let activeBackend: import('./types/codec').PlaybackBackendType = 'native';
          if (inspection && decision) {
            try {
              const wc = await probeWebCodecsSupport(inspection);
              activeBackend = selectOptimalPlaybackBackend(decision, wc, false);
            } catch {
              activeBackend = decision.action === 'play-direct' ? 'native' : 'software-transcode';
            }
          }

          const defaultSub =
            combinedSubs.find((s) => s.isDefault) ||
            combinedSubs.find((s) => s.isForced) ||
            combinedSubs[0];

          newItems.push({
            id: generateId(),
            title: cleanTitleFromFilename(file.name),
            url: finalUrl,
            originalFile: file,
            dateAdded: Date.now(),
            metadata: {
              filename: file.name,
              fileSize: file.size,
              duration: inspection?.duration,
              videoType: usedCache
                ? 'video/mp4'
                : inspection?.mimeType || (isMkv ? 'video/x-matroska' : file.type || 'video/mp4'),
              codec: primaryVideo?.codec,
              videoCodecDetails: primaryVideo
                ? `${primaryVideo.codec}${primaryVideo.profile ? ` (${primaryVideo.profile})` : ''}`
                : undefined,
              audioCodec: primaryAudio?.codec,
              audioCodecDetails: primaryAudio?.codec,
              resolution: primaryVideo?.resolution,
              framerate: primaryVideo?.frameRate,
              hasUnsupportedVideoCodec: usedCache ? false : hasUnsupportedVideo,
              isAudioOnly: usedCache ? false : Boolean(hasUnsupportedVideo && inspection?.hasAudioTrack),
              issueDescription: usedCache ? null : decision?.reason || null,
              recommendedFfmpegCommand: decision?.recommendedCommand,
              losslessRemuxCommand: decision?.remuxCommand || undefined,
              inspection: inspection || undefined,
              compatibility: compatibility || undefined,
              decision: decision || undefined,
              convertedFromOriginal: usedCache,
              originalSourceUrl: usedCache ? objectUrl : undefined,
              originalFileRef: file,
              usedConversionEncoder: usedEncoder,
              conversionCacheKey: cacheKey,
              activeBackend: usedCache ? 'companion' : activeBackend
            },
            subtitleTracks: combinedSubs,
            selectedSubtitleTrackId: defaultSub ? defaultSub.id : null
          });
        }

        setPlaylist((prev) => [...newItems, ...prev]);
        setCurrentVideo(newItems[0]);

        if (newItems[0]?.metadata?.convertedFromOriginal) {
          showToast('Loaded verified browser-compatible copy from Conversion Cache!');
        } else if (newItems[0]?.metadata?.hasUnsupportedVideoCodec) {
          showToast(
            `Unsupported video codec (${newItems[0].metadata.codec || 'HEVC'}) detected — click Convert to fix.`
          );
        } else if (totalEmbeddedSubsFound > 0) {
          setSubtitleSettings((prev) => ({ ...prev, enabled: true }));
          showToast(
            `Loaded MKV video with ${totalEmbeddedSubsFound} embedded subtitle track${
              totalEmbeddedSubsFound > 1 ? 's' : ''
            }`
          );
        } else {
          showToast(`Loaded ${newItems.length} video${newItems.length > 1 ? 's' : ''}`);
        }
      } else if (parsedSubs.length > 0 && currentVideo) {
        const updatedVideo = {
          ...currentVideo,
          subtitleTracks: [...currentVideo.subtitleTracks, ...parsedSubs],
          selectedSubtitleTrackId: parsedSubs[0].id
        };
        setCurrentVideo(updatedVideo);
        setPlaylist((prev) =>
          prev.map((item) => (item.id === currentVideo.id ? updatedVideo : item))
        );
        setSubtitleSettings((prev) => ({ ...prev, enabled: true }));
        showToast(`Attached subtitle "${parsedSubs[0].label}"`);
      } else {
        showToast('Please select a supported video or subtitle file');
      }
    },
    [currentVideo, setSubtitleSettings, showToast, playerSettings.conversionQuality, playerSettings.conversionAutoUseCache]
  );

  const handlePlayUrl = useCallback(
    (url: string, title: string) => {
      const newItem: PlaylistItem = {
        id: generateId(),
        title: title || 'Web Stream Video',
        url,
        dateAdded: Date.now(),
        subtitleTracks: []
      };
      setPlaylist((prev) => [newItem, ...prev]);
      setCurrentVideo(newItem);
      showToast(`Playing: ${newItem.title}`);
    },
    [showToast]
  );

  const handlePlaySingleFile = useCallback(
    async (file: File) => {
      const dt = new DataTransfer();
      dt.items.add(file);
      await handleOpenLocalFiles(dt.files);
    },
    [handleOpenLocalFiles]
  );

  // Play a video directly from the Media Library (local handle/session file or online URL)
  const handlePlayLibraryVideo = useCallback(
    async (record: LibraryVideoRecord, resume = false, queue?: PlaybackQueueOptions) => {
      if (queue && queue.ids && queue.ids.length > 0 && queue.type) {
        activeQueueRef.current = {
          type: queue.type,
          ids: queue.ids,
          shuffle: queue.shuffle,
          repeat: queue.repeat
        };
      } else if (record.mediaType === 'episode' && record.showId) {
        const showEps = library.videos
          .filter((v) => v.showId === record.showId && v.mediaType === 'episode')
          .sort((a, b) => {
            const sDiff = (a.seasonNumber || 1) - (b.seasonNumber || 1);
            return sDiff !== 0 ? sDiff : (a.episodeNumber || 0) - (b.episodeNumber || 0);
          })
          .map((e) => e.id);
        activeQueueRef.current = showEps.length > 1 ? { type: 'show', ids: showEps } : null;
      } else {
        activeQueueRef.current = null;
      }

      let playbackUrl: string | null = null;
      let originalFile: File | undefined;

      if (record.sourceType === 'online' && record.sourceUrl) {
        playbackUrl = record.sourceUrl;
      } else {
        const resolved = await library.resolvePlayableFile(record);
        if (resolved.file) {
          originalFile = resolved.file;
          playbackUrl = URL.createObjectURL(resolved.file);
        } else {
          showToast(
            resolved.permissionDenied
              ? 'Read permission denied. Please relink the file to play.'
              : `Locate "${record.originalFilename}" to restore playback`
          );
          await library.relinkVideoFile(record.id);
          return;
        }
      }

      if (resume && record.playbackPosition > 5) {
        await extensionStorage.savePlaybackPosition(record.id, record.playbackPosition);
      } else if (!resume) {
        await extensionStorage.clearPlaybackPosition(record.id);
      }

      let embeddedSubs: SubtitleTrack[] = [];
      let inspection: Awaited<ReturnType<typeof inspectMediaFile>> | null = null;
      let compatibility: Awaited<ReturnType<typeof evaluateBrowserCompatibility>> | null = null;
      let decision: ReturnType<typeof buildProcessingDecision> | null = null;
      if (originalFile) {
        try {
          inspection = await inspectMediaFile(originalFile);
          compatibility = await evaluateBrowserCompatibility(inspection);
          decision = buildProcessingDecision(inspection, compatibility, {
            quality: playerSettings.conversionQuality || 'balanced'
          });
        } catch {
          // Non-fatal
        }
        if (await isMkvContainer(originalFile)) {
          try {
            embeddedSubs = await extractMkvSubtitles(originalFile);
          } catch {
            // Non-fatal
          }
        }
      }

      const primaryVideo = inspection?.videoStreams[0];
      const primaryAudio = inspection?.audioStreams[0];
      const hasUnsupportedVideo = Boolean(
        compatibility
          ? compatibility.video === 'unsupported' ||
              !inspection?.hasVideoTrack ||
              decision?.action === 'video-transcode' ||
              decision?.action === 'full-transcode'
          : record.hasUnsupportedVideoCodec
      );

      let finalPlaybackUrl = playbackUrl;
      let usedCache = false;
      let cacheKey: string | undefined;
      let usedEncoder: string | undefined;
      if (
        originalFile &&
        hasUnsupportedVideo &&
        playerSettings.conversionAutoUseCache !== false &&
        inspection?.fingerprint
      ) {
        const cached = await lookupCachedConversion(
          originalFile,
          inspection.fingerprint,
          playerSettings.conversionQuality || 'balanced',
          decision?.action
        );
        if (cached) {
          finalPlaybackUrl = cached.url;
          usedCache = true;
          cacheKey = cached.record.cacheKey;
          usedEncoder = cached.record.usedEncoder;
        }
      }

      const item: PlaylistItem = {
        id: record.id,
        title: record.title,
        url: finalPlaybackUrl,
        originalFile,
        duration: inspection?.duration || record.duration,
        dateAdded: record.dateAdded,
        lastPosition: resume ? record.playbackPosition : 0,
        subtitleTracks: embeddedSubs,
        selectedSubtitleTrackId: embeddedSubs.length > 0 ? embeddedSubs[0].id : null,
        metadata: {
          filename: record.originalFilename,
          fileSize: record.fileSize,
          duration: inspection?.duration || record.duration,
          videoType: usedCache
            ? 'video/mp4'
            : inspection?.mimeType ||
              record.mimeType ||
              (record.fileExtension ? `video/${record.fileExtension}` : undefined),
          resolution: primaryVideo?.resolution || record.resolution,
          framerate: primaryVideo?.frameRate,
          codec: primaryVideo?.codec || record.videoCodec,
          videoCodecDetails: primaryVideo
            ? `${primaryVideo.codec}${primaryVideo.profile ? ` (${primaryVideo.profile})` : ''}`
            : record.videoCodec,
          audioCodec: primaryAudio?.codec || record.audioCodec,
          audioCodecDetails: primaryAudio?.codec || record.audioCodec,
          hasUnsupportedVideoCodec: usedCache ? false : hasUnsupportedVideo,
          isAudioOnly: usedCache ? false : Boolean(hasUnsupportedVideo && inspection?.hasAudioTrack),
          issueDescription: usedCache ? null : decision?.reason || null,
          recommendedFfmpegCommand: decision?.recommendedCommand,
          losslessRemuxCommand: decision?.remuxCommand || undefined,
          inspection: inspection || undefined,
          compatibility: compatibility || undefined,
          decision: decision || undefined,
          convertedFromOriginal: usedCache,
          originalSourceUrl: usedCache ? playbackUrl : undefined,
          originalFileRef: originalFile,
          usedConversionEncoder: usedEncoder,
          conversionCacheKey: cacheKey
        }
      };

      setPlaylist((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
      setCurrentVideo(item);
      setIsLibraryOpen(false);
      if (usedCache) {
        showToast('Loaded verified browser-compatible copy from Conversion Cache!');
      }
      library.recordPlayback(record.id, resume ? record.playbackPosition : 0, record.duration || 0, true);
    },
    [library, showToast, playerSettings.conversionQuality, playerSettings.conversionAutoUseCache]
  );
  playLibraryVideoRef.current = handlePlayLibraryVideo;

  // Time & History tracking (unified between History & Media Library)
  const handleTimeUpdate = useCallback(
    (time: number, duration: number) => {
      setCurrentPlaybackTime(time);
      setCurrentPlaybackDuration(duration);

      if (currentVideo && duration > 0) {
        const now = Date.now();
        if (now - lastHistorySyncRef.current > 4000 || (duration > 0 && time / duration > 0.95)) {
          lastHistorySyncRef.current = now;
          const completed = duration > 0 && time / duration >= 0.95;
          browserAPI.indexedDB.saveHistoryItem({
            id: currentVideo.id,
            name: currentVideo.title,
            sourceUrl: currentVideo.originalFile ? undefined : currentVideo.url,
            isLocalFile: !!currentVideo.originalFile,
            duration: duration,
            position: time,
            lastPlayed: now,
            completed
          });
          library.recordPlayback(currentVideo.id, time, duration, false);
        }
      }
    },
    [currentVideo, library]
  );

  const handleRemoveFromPlaylist = useCallback((id: string) => {
    setPlaylist((prev) => prev.filter((item) => item.id !== id));
    setCurrentVideo((curr) => (curr?.id === id ? null : curr));
  }, []);

  const handleRenamePlaylistItem = useCallback((id: string, newTitle: string) => {
    setPlaylist((prev) =>
      prev.map((item) => (item.id === id ? { ...item, title: newTitle } : item))
    );
    setCurrentVideo((curr) => (curr?.id === id ? { ...curr, title: newTitle } : curr));
  }, []);

  const handleReorderPlaylist = useCallback((fromIndex: number, toIndex: number) => {
    setPlaylist((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleAddSampleVideos = useCallback(() => {
    setPlaylist((prev) => {
      const existingIds = new Set(prev.map((i) => i.id));
      const newSamples = SAMPLE_VIDEOS.filter((s) => !existingIds.has(s.id));
      return [...prev, ...newSamples];
    });
    if (!currentVideo && SAMPLE_VIDEOS.length > 0) {
      setCurrentVideo(SAMPLE_VIDEOS[0]);
    }
    showToast('Loaded 4 open-source sample movies');
  }, [currentVideo, showToast]);

  const handleClearPlaylist = useCallback(() => {
    setPlaylist([]);
    setCurrentVideo(null);
    showToast('Playlist cleared');
  }, [showToast]);

  // Subtitle track selection
  const handleSelectSubtitleTrack = useCallback(
    (trackId: string | null) => {
      if (!currentVideo) return;
      const updated = { ...currentVideo, selectedSubtitleTrackId: trackId };
      setCurrentVideo(updated);
      setPlaylist((prev) =>
        prev.map((item) => (item.id === currentVideo.id ? updated : item))
      );
    },
    [currentVideo]
  );

  const handleAddCustomSubtitleTrack = useCallback(
    (track: SubtitleTrack) => {
      if (!currentVideo) return;
      const updated = {
        ...currentVideo,
        subtitleTracks: [...currentVideo.subtitleTracks, track],
        selectedSubtitleTrackId: track.id
      };
      setCurrentVideo(updated);
      setPlaylist((prev) =>
        prev.map((item) => (item.id === currentVideo.id ? updated : item))
      );
      showToast(`Subtitle loaded: ${track.label}`);
    },
    [currentVideo, showToast]
  );

  return (
    <div className="w-full h-screen bg-[#050505] text-white flex flex-col font-sans overflow-hidden select-none">
      {/* Toast Overlay */}
      <Toast toasts={toasts} onDismiss={dismissToast} />

      {/* Main View: Full Media Library vs Empty State vs Video Player */}
      {isLibraryOpen ? (
        <MediaLibrary
          library={library}
          hasActivePlayer={Boolean(currentVideo)}
          onReturnToPlayer={() => setIsLibraryOpen(false)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onPlayLibraryVideo={handlePlayLibraryVideo}
          onShowToast={showToast}
        />
      ) : !currentVideo ? (
        <EmptyState
          onOpenFiles={handleOpenLocalFiles}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
          onOpenLibrary={() => setIsLibraryOpen(true)}
          libraryCount={library.videos.length}
        />
      ) : (
        <VideoPlayer
          currentVideo={currentVideo}
          playlist={playlist}
          settings={playerSettings}
          subtitleSettings={subtitleSettings}
          bookmarks={bookmarks}
          onBackToLibrary={() => setIsLibraryOpen(true)}
          onSelectVideo={handleSelectVideo}
          onNextVideo={handleNextVideo}
          onPrevVideo={handlePrevVideo}
          onAddLocalFiles={handleOpenLocalFiles}
          onAddSampleVideos={handleAddSampleVideos}
          onSelectSubtitleTrack={handleSelectSubtitleTrack}
          onAddCustomSubtitleTrack={handleAddCustomSubtitleTrack}
          onUpdateSubtitleSettings={(newSubSettings) =>
            setSubtitleSettings((prev) => ({ ...prev, ...newSubSettings }))
          }
          onUpdatePlayerSettings={(newPlayerSettings) =>
            setPlayerSettings((prev) => ({ ...prev, ...newPlayerSettings }))
          }
          onTogglePlaylist={handleOpenPlaylistPanel}
          onToggleBookmarks={handleOpenBookmarksPanel}
          onAddBookmark={handleAddBookmark}
          onSelectBookmark={(bm) => {
            if (currentVideo && bm.videoId !== currentVideo.id) {
              const target = playlist.find((v) => v.id === bm.videoId);
              if (target) setCurrentVideo(target);
            }
            if (seekToVideoRef.current) {
              seekToVideoRef.current(bm.timestamp);
            }
          }}
          onToggleSettings={() => setIsSettingsOpen(!isSettingsOpen)}
          onToggleEqualizer={() => setIsEqualizerOpen(!isEqualizerOpen)}
          onToggleShortcuts={() => setIsShortcutsOpen(!isShortcutsOpen)}
          onShowToast={showToast}
          onTimeUpdate={handleTimeUpdate}
          onRegisterSeek={(seekFn) => {
            seekToVideoRef.current = seekFn;
          }}
          onOpenLibrary={() => setIsLibraryOpen(true)}
          onAddCurrentToLibrary={() => {
            if (currentVideo) {
              library.addCurrentPlayingVideo(currentVideo);
            }
          }}
          onUpdateCurrentVideo={(updated) => {
            setCurrentVideo(updated);
            setPlaylist((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item))
            );
          }}
        />
      )}

      {/* Slide-in Playlist, Bookmarks, History & Library Panel */}
      <PlaylistPanel
        isOpen={isPlaylistOpen}
        onClose={() => setIsPlaylistOpen(false)}
        playlist={playlist}
        currentVideoId={currentVideo?.id}
        currentTime={currentPlaybackTime}
        duration={currentPlaybackDuration}
        bookmarks={bookmarks}
        initialTab={playlistTab}
        onSeek={(time) => {
          if (seekToVideoRef.current) {
            seekToVideoRef.current(time);
          }
        }}
        onSelectVideo={(video) => {
          handleSelectVideo(video);
          setIsPlaylistOpen(false);
        }}
        onRemoveVideo={handleRemoveFromPlaylist}
        onRenameVideo={handleRenamePlaylistItem}
        onReorderPlaylist={handleReorderPlaylist}
        onAddLocalFiles={handleOpenLocalFiles}
        onAddSampleVideos={handleAddSampleVideos}
        onClearPlaylist={handleClearPlaylist}
        onAddBookmark={handleAddBookmark}
        onUpdateBookmark={handleUpdateBookmark}
        onDeleteBookmark={handleDeleteBookmark}
        onClearBookmarks={handleClearBookmarks}
        onShowToast={showToast}
        onPlayUrl={handlePlayUrl}
        onPlayFile={handlePlaySingleFile}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        playerSettings={playerSettings}
        subtitleSettings={subtitleSettings}
        onUpdatePlayerSettings={(newSettings) =>
          setPlayerSettings((prev) => ({ ...prev, ...newSettings }))
        }
        onUpdateSubtitleSettings={(newSettings) =>
          setSubtitleSettings((prev) => ({ ...prev, ...newSettings }))
        }
        onResetDefaults={() => {
          setPlayerSettings(DEFAULT_PLAYER_SETTINGS);
          setSubtitleSettings(DEFAULT_SUBTITLE_SETTINGS);
          showToast('Settings reset to defaults');
        }}
      />

      {/* Keyboard Shortcuts Reference Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
        skipSeconds={playerSettings.skipSeconds}
      />

      {/* Audio Equalizer & Boost Modal */}
      <AudioEqualizerModal
        isOpen={isEqualizerOpen}
        onClose={() => setIsEqualizerOpen(false)}
        audioBoostEnabled={playerSettings.audioBoost}
        onToggleAudioBoost={(enabled) => {
          setPlayerSettings((prev) => ({ ...prev, audioBoost: enabled }));
          showToast(enabled ? 'Cine Media Volume Boost ON (200%)' : 'Volume Boost OFF');
        }}
      />
    </div>
  );
}
