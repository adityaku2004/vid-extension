import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  AlertTriangle,
  FolderOpen,
  Sparkles,
  Loader2
} from 'lucide-react';
import {
  PlaylistItem,
  PlayerSettings,
  SubtitleSettings,
  SubtitleTrack,
  AspectRatioMode,
  VideoBookmark,
  ConversionBackendInfo,
  ConversionJobState,
  ConversionQuality
} from '../../types';
import {
  DEFAULT_COMPANION_URL,
  probeConversionBackend,
  runCompanionConversion,
  validateConvertedOutput,
  saveConvertedBlobToCache,
  createIdleConversionState
} from '../../utils/conversionEngine';
import {
  buildProcessingDecision,
  detectBrowserLabel
} from '../../utils/codecCompatibility';
import {
  extractSubtitlesViaCompanion,
  probeWebCodecsSupport
} from '../../utils/playbackEngine';
import { useVideoPlayer } from '../../hooks/useVideoPlayer';
import { useFullscreen } from '../../hooks/useFullscreen';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';
import { TopInfoBar } from '../PlayerControls/TopInfoBar';
import { PlayerControls } from '../PlayerControls/PlayerControls';
import { SubtitleOverlay } from './SubtitleOverlay';
import { GestureOverlay } from './GestureOverlay';
import { AudioOnlyVisualizer } from './AudioOnlyVisualizer';
import { CodecDiagnosticModal } from './CodecDiagnosticModal';
import { PlayerContextMenu } from '../ContextMenu/PlayerContextMenu';
import { ResumePrompt } from '../ResumePrompt/ResumePrompt';
import { ScreenshotNotification, ScreenshotNotificationData } from './ScreenshotNotification';
import { captureVideoScreenshot } from '../../utils/screenshot';
import { extensionStorage } from '../../utils/extensionStorage';

interface VideoPlayerProps {
  currentVideo: PlaylistItem | null;
  playlist: PlaylistItem[];
  settings: PlayerSettings;
  subtitleSettings: SubtitleSettings;
  bookmarks?: VideoBookmark[];
  onBackToLibrary: () => void;
  onSelectVideo: (video: PlaylistItem) => void;
  onNextVideo: () => void;
  onPrevVideo: () => void;
  onAddLocalFiles: (files: FileList) => void;
  onAddSampleVideos: () => void;
  onSelectSubtitleTrack: (trackId: string | null) => void;
  onAddCustomSubtitleTrack: (track: SubtitleTrack) => void;
  onUpdateSubtitleSettings: (newSettings: Partial<SubtitleSettings>) => void;
  onUpdatePlayerSettings: (newSettings: Partial<PlayerSettings>) => void;
  onTogglePlaylist: () => void;
  onToggleBookmarks?: () => void;
  onAddBookmark?: (label?: string, color?: string, time?: number) => void;
  onSelectBookmark?: (bookmark: VideoBookmark) => void;
  onToggleSettings: () => void;
  onToggleEqualizer: () => void;
  onToggleShortcuts: () => void;
  onShowToast: (text: string) => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onRegisterSeek?: (seekFn: (time: number) => void) => void;
  onOpenLibrary?: () => void;
  onAddCurrentToLibrary?: () => void;
  onUpdateCurrentVideo?: (updated: PlaylistItem) => void;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  currentVideo,
  playlist,
  settings,
  subtitleSettings,
  bookmarks = [],
  onBackToLibrary,
  onSelectVideo,
  onNextVideo,
  onPrevVideo,
  onAddLocalFiles,
  onAddSampleVideos,
  onSelectSubtitleTrack,
  onAddCustomSubtitleTrack,
  onUpdateSubtitleSettings,
  onUpdatePlayerSettings,
  onTogglePlaylist,
  onToggleBookmarks,
  onAddBookmark,
  onSelectBookmark,
  onToggleSettings,
  onToggleEqualizer,
  onToggleShortcuts,
  onShowToast,
  onTimeUpdate,
  onRegisterSeek,
  onOpenLibrary,
  onAddCurrentToLibrary,
  onUpdateCurrentVideo
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const conversionAbortRef = useRef<AbortController | null>(null);

  const [controlsVisible, setControlsVisible] = useState(true);
  const [contextMenuPos, setContextMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [resumePrompt, setResumePrompt] = useState<{ show: boolean; savedTime: number }>({
    show: false,
    savedTime: 0
  });
  const [screenshotData, setScreenshotData] = useState<ScreenshotNotificationData | null>(null);
  const [isFlashing, setIsFlashing] = useState(false);
  const [isDiagnosticOpen, setIsDiagnosticOpen] = useState(false);
  const [backendInfo, setBackendInfo] = useState<ConversionBackendInfo | null>(null);
  const [conversionJob, setConversionJob] = useState<ConversionJobState | null>(null);
  const [isExtractingSubs, setIsExtractingSubs] = useState(false);

  const conversionQuality: ConversionQuality = settings.conversionQuality || 'balanced';
  const companionUrl = settings.conversionCompanionUrl || DEFAULT_COMPANION_URL;
  const cacheLimitMB = settings.conversionCacheLimitMB ?? 500;
  const preferHardwareAccel = settings.conversionPreferHardwareAccel ?? settings.hardwareAcceleration ?? true;

  const refreshBackend = useCallback(async () => {
    const info = await probeConversionBackend(companionUrl);
    setBackendInfo(info);
    return info;
  }, [companionUrl]);

  // Probe companion lazily only when diagnostic modal opens or video is unsupported
  useEffect(() => {
    if (isDiagnosticOpen || currentVideo?.metadata?.hasUnsupportedVideoCodec) {
      refreshBackend();
    }
  }, [isDiagnosticOpen, currentVideo?.id, currentVideo?.metadata?.hasUnsupportedVideoCodec, refreshBackend]);

  // Reset conversion job state when switching videos
  useEffect(() => {
    setConversionJob(null);
  }, [currentVideo?.id]);

  const { isFullscreen, toggleFullscreen } = useFullscreen(containerRef);

  const {
    videoRef,
    isPlaying,
    currentTime,
    duration,
    bufferedPercent,
    volume,
    isMuted,
    playbackRate,
    isBuffering,
    aspectRatio,
    setAspectRatio,
    error,
    setError,
    activeCue,
    isAudioOnly,
    audioSyncOffset,
    togglePlay,
    play,
    seekTo,
    seekRelative,
    updateVolume,
    updateAudioSyncOffset,
    changePlaybackRate,
    togglePip
  } = useVideoPlayer({
    currentVideo,
    settings,
    subtitleSettings,
    onVideoEnd: onNextVideo,
    onShowToast
  });

  // Keep parent in sync with active playback time & duration
  useEffect(() => {
    onTimeUpdate?.(currentTime, duration);
  }, [currentTime, duration, onTimeUpdate]);

  // Expose active player seekTo function to parent
  useEffect(() => {
    onRegisterSeek?.(seekTo);
  }, [seekTo, onRegisterSeek]);

  // Cycle Aspect Ratio mode
  const cycleAspectRatio = useCallback(() => {
    const modes: AspectRatioMode[] = ['contain', 'cover', '16:9', '4:3', '21:9', 'fill'];
    const currentIndex = modes.indexOf(aspectRatio);
    const nextMode = modes[(currentIndex + 1) % modes.length];
    setAspectRatio(nextMode);
    onShowToast(`Aspect Ratio: ${nextMode.toUpperCase()}`);
  }, [aspectRatio, setAspectRatio, onShowToast]);

  // Check saved playback position when video changes
  useEffect(() => {
    if (!currentVideo || !settings.autoResume) {
      setResumePrompt({ show: false, savedTime: 0 });
      return;
    }

    extensionStorage.getPlaybackPosition(currentVideo.id).then((saved) => {
      if (saved && saved > 10) {
        setResumePrompt({ show: true, savedTime: saved });
      } else {
        setResumePrompt({ show: false, savedTime: 0 });
      }
    });
  }, [currentVideo, settings.autoResume]);

  // Runtime safeguard: if browser played audio with videoWidth===0 despite reporting maybe/limited,
  // mark compatibility as runtime-unsupported and generate the accurate Smart Decision!
  useEffect(() => {
    if (!isAudioOnly || !currentVideo || !onUpdateCurrentVideo) return;
    if (currentVideo.metadata?.convertedFromOriginal) return;
    if (currentVideo.metadata?.compatibility?.runtimeVerifiedUnsupported) return;

    const inspection = currentVideo.metadata?.inspection;
    if (!inspection || !inspection.hasVideoTrack) return;

    const updatedCompat = {
      ...(currentVideo.metadata?.compatibility || {
        overall: 'unsupported' as const,
        container: 'limited' as const,
        video: 'unsupported' as const,
        audio: 'supported' as const,
        browserName: detectBrowserLabel(),
        reason: 'Browser decoded audio only (no video frames rendered).'
      }),
      overall: 'unsupported' as const,
      video: 'unsupported' as const,
      runtimeVerifiedUnsupported: true,
      reason: `${currentVideo.metadata?.codec || 'Video codec'} could not be decoded by ${detectBrowserLabel()} at runtime (audio plays normally).`
    };
    const updatedDecision = buildProcessingDecision(inspection, updatedCompat, {
      quality: conversionQuality,
      hardwareEncoder:
        preferHardwareAccel && backendInfo?.available && backendInfo.hardwareEncoders.length > 0
          ? backendInfo.hardwareEncoders[0]
          : null
    });
    onUpdateCurrentVideo({
      ...currentVideo,
      metadata: {
        ...currentVideo.metadata,
        hasUnsupportedVideoCodec: true,
        isAudioOnly: true,
        compatibility: updatedCompat,
        decision: updatedDecision,
        issueDescription: updatedDecision.reason,
        recommendedFfmpegCommand: updatedDecision.recommendedCommand,
        losslessRemuxCommand: updatedDecision.remuxCommand || undefined
      }
    });
  }, [isAudioOnly, currentVideo, onUpdateCurrentVideo, conversionQuality, preferHardwareAccel, backendInfo]);

  const applyConvertedPlayback = useCallback(
    (
      outputUrl: string,
      outputFilename: string,
      usedEncoder?: string,
      cacheKey?: string
    ) => {
      if (!currentVideo || !onUpdateCurrentVideo) return;
      const prevTime = currentTime;
      const origFile = currentVideo.metadata?.originalFileRef || currentVideo.originalFile;
      const origUrl = currentVideo.metadata?.originalSourceUrl || currentVideo.url;

      const updated: PlaylistItem = {
        ...currentVideo,
        url: outputUrl,
        lastPosition: prevTime > 1 ? prevTime : currentVideo.lastPosition,
        metadata: {
          ...currentVideo.metadata,
          filename: outputFilename,
          videoType: 'video/mp4',
          hasUnsupportedVideoCodec: false,
          isAudioOnly: false,
          convertedFromOriginal: true,
          originalFileRef: origFile,
          originalSourceUrl: origUrl,
          usedConversionEncoder: usedEncoder,
          conversionCacheKey: cacheKey,
          activeBackend: usedEncoder === 'libx264' ? 'software-transcode' : 'companion'
        }
      };

      setError(null);
      onUpdateCurrentVideo(updated);
      setIsDiagnosticOpen(false);
      setTimeout(() => {
        if (prevTime > 2) seekTo(prevTime);
        play();
      }, 250);
    },
    [currentVideo, currentTime, onUpdateCurrentVideo, setError, seekTo, play]
  );

  const handleStartConversion = useCallback(
    async (options?: {
      forceAction?: 'fast-remux' | 'video-transcode' | 'full-transcode' | 'audio-transcode';
      preserveSubtitles?: boolean;
    }) => {
      if (!currentVideo) return;
      const sourceFile = currentVideo.metadata?.originalFileRef || currentVideo.originalFile;
      const inspection = currentVideo.metadata?.inspection;
      const compatibility = currentVideo.metadata?.compatibility;

      if (!sourceFile || !inspection || !compatibility) {
        onShowToast('Open a local media file to run automatic conversion.');
        setIsDiagnosticOpen(true);
        return;
      }

      const info = backendInfo?.available ? backendInfo : await refreshBackend();
      if (!info.available) {
        setConversionJob({
          ...createIdleConversionState(inspection.containerFormat),
          status: 'error',
          errorCode: 'FFMPEG_UNAVAILABLE',
          errorMessage: info.reason || 'Local FFmpeg Companion is not running.',
          recoveryHint: 'Run "npm run companion" in your terminal, or copy the FFmpeg command and load the converted MP4.'
        });
        setIsDiagnosticOpen(true);
        return;
      }

      const hwEncoder =
        preferHardwareAccel && info.hardwareEncoders.length > 0 ? info.hardwareEncoders[0] : null;
      const baseDecision = buildProcessingDecision(inspection, compatibility, {
        quality: conversionQuality,
        hardwareEncoder: hwEncoder,
        preserveSubtitles: options?.preserveSubtitles ?? true
      });
      const decision = options?.forceAction
        ? { ...baseDecision, action: options.forceAction }
        : baseDecision;

      const controller = new AbortController();
      conversionAbortRef.current = controller;

      const result = await runCompanionConversion({
        backend: info,
        file: sourceFile,
        inspection,
        decision,
        quality: conversionQuality,
        preferHardwareAccel,
        preserveSubtitles: options?.preserveSubtitles ?? true,
        audioTrackIndex: currentVideo.selectedAudioTrackIndex,
        maxCacheMB: cacheLimitMB,
        signal: controller.signal,
        onStateChange: setConversionJob
      });

      conversionAbortRef.current = null;
      if (result.status === 'completed' && result.validated && result.outputUrl) {
        onShowToast('Converted video validated — starting playback!');
        applyConvertedPlayback(
          result.outputUrl,
          result.outputFilename || decision.outputFilename,
          result.usedEncoder || undefined,
          result.cacheKey
        );
      } else if (result.status === 'error') {
        onShowToast(result.errorMessage || 'Conversion failed');
      } else if (result.status === 'cancelled') {
        onShowToast('Conversion cancelled');
      }
    },
    [
      currentVideo,
      backendInfo,
      refreshBackend,
      preferHardwareAccel,
      conversionQuality,
      cacheLimitMB,
      onShowToast,
      applyConvertedPlayback
    ]
  );

  const handleCancelConversion = useCallback(() => {
    if (conversionAbortRef.current) {
      conversionAbortRef.current.abort();
      conversionAbortRef.current = null;
    }
  }, []);

  const handleLoadConvertedFile = useCallback(
    async (file: File) => {
      if (!currentVideo) return;
      const tempUrl = URL.createObjectURL(file);
      setConversionJob({
        ...createIdleConversionState(currentVideo.metadata?.inspection?.containerFormat || 'Original', 'MP4'),
        status: 'validating',
        progress: 90,
        outputFilename: file.name
      });

      const validation = await validateConvertedOutput(tempUrl);
      if (!validation.valid) {
        URL.revokeObjectURL(tempUrl);
        setConversionJob({
          ...createIdleConversionState('Original', 'MP4'),
          status: 'error',
          errorCode: 'BROWSER_INCOMPATIBLE',
          errorMessage: validation.reason || 'Selected file cannot decode video in this browser.',
          recoveryHint: 'Verify the file was converted to H.264 (yuv420p) + AAC MP4.'
        });
        onShowToast('Selected MP4 failed browser video playback validation.');
        return;
      }

      const sourceFile = currentVideo.metadata?.originalFileRef || currentVideo.originalFile;
      const inspection = currentVideo.metadata?.inspection;
      let cacheKey: string | undefined;
      if (sourceFile && inspection) {
        const cached = await saveConvertedBlobToCache({
          sourceFile,
          inspection,
          quality: conversionQuality,
          action: currentVideo.metadata?.decision?.action || 'video-transcode',
          outputBlob: file,
          outputFilename: file.name,
          validation,
          usedEncoder: 'external-mp4',
          maxCacheMB: cacheLimitMB
        });
        cacheKey = cached.cacheKey;
      }

      setConversionJob({
        ...createIdleConversionState('Original', 'MP4'),
        status: 'completed',
        progress: 100,
        outputUrl: tempUrl,
        outputFilename: file.name,
        outputSize: file.size,
        validated: true,
        validationMessage: `Verified playable output: ${validation.width}×${validation.height} MP4`
      });
      onShowToast(`Loaded compatible MP4 (${validation.width}×${validation.height})`);
      applyConvertedPlayback(tempUrl, file.name, 'external-mp4', cacheKey);
    },
    [currentVideo, conversionQuality, cacheLimitMB, onShowToast, applyConvertedPlayback]
  );

  const handlePlayOriginal = useCallback(() => {
    if (!currentVideo || !onUpdateCurrentVideo) return;
    const origUrl = currentVideo.metadata?.originalSourceUrl;
    if (!origUrl) return;
    onUpdateCurrentVideo({
      ...currentVideo,
      url: origUrl,
      metadata: {
        ...currentVideo.metadata,
        convertedFromOriginal: false,
        activeBackend: 'native',
        hasUnsupportedVideoCodec: currentVideo.metadata?.compatibility?.video === 'unsupported',
        isAudioOnly: currentVideo.metadata?.compatibility?.video === 'unsupported'
      }
    });
    setIsDiagnosticOpen(false);
    onShowToast('Switched back to original media file');
  }, [currentVideo, onUpdateCurrentVideo, onShowToast]);

  const handleDecodeSoftware = useCallback(async () => {
    if (!currentVideo) return;
    const inspection = currentVideo.metadata?.inspection;
    if (inspection) {
      const wc = await probeWebCodecsSupport(inspection);
      if (!wc.videoDecoderSupported) {
        onShowToast(wc.note);
      }
    }
    const info = backendInfo?.available ? backendInfo : await refreshBackend();
    if (info.available) {
      onShowToast('Starting software libx264 conversion via local companion...');
      await handleStartConversion({ forceAction: 'video-transcode' });
    } else {
      setIsDiagnosticOpen(true);
    }
  }, [currentVideo, backendInfo, refreshBackend, handleStartConversion, onShowToast]);

  const handleSelectVideoTrack = useCallback(
    (index: number) => {
      if (!currentVideo || !onUpdateCurrentVideo) return;
      onUpdateCurrentVideo({ ...currentVideo, selectedVideoTrackIndex: index });
      const vt = currentVideo.metadata?.inspection?.videoStreams[index];
      onShowToast(`Selected video stream #${index + 1}${vt?.codec ? ` (${vt.codec})` : ''}`);
    },
    [currentVideo, onUpdateCurrentVideo, onShowToast]
  );

  const handleSelectAudioTrack = useCallback(
    (index: number) => {
      if (!currentVideo || !onUpdateCurrentVideo) return;
      // Switch live HTMLMediaElement.audioTracks if supported by browser (e.g. Safari/Firefox pref)
      const mediaEl = videoRef.current as (HTMLVideoElement & {
        audioTracks?: ArrayLike<{ enabled: boolean }>;
      }) | null;
      if (mediaEl?.audioTracks && mediaEl.audioTracks.length > index) {
        for (let i = 0; i < mediaEl.audioTracks.length; i++) {
          mediaEl.audioTracks[i].enabled = i === index;
        }
        onUpdateCurrentVideo({ ...currentVideo, selectedAudioTrackIndex: index });
        onShowToast(`Switched to audio track #${index + 1}`);
        return;
      }

      onUpdateCurrentVideo({ ...currentVideo, selectedAudioTrackIndex: index });
      if (backendInfo?.available && (currentVideo.metadata?.originalFileRef || currentVideo.originalFile)) {
        onShowToast(`Audio track #${index + 1} selected — re-convert in Diagnose to remux this track`);
      } else {
        onShowToast(`Audio track #${index + 1} noted (browser lacks native audioTracks switching)`);
      }
    },
    [currentVideo, onUpdateCurrentVideo, videoRef, backendInfo, onShowToast]
  );

  const handleExtractSubtitlesViaCompanion = useCallback(async () => {
    if (!currentVideo || !onUpdateCurrentVideo) return;
    const sourceFile = currentVideo.metadata?.originalFileRef || currentVideo.originalFile;
    if (!sourceFile) return;
    setIsExtractingSubs(true);
    try {
      const extracted = await extractSubtitlesViaCompanion(sourceFile, companionUrl);
      if (extracted.length > 0) {
        const merged = [
          ...extracted,
          ...currentVideo.subtitleTracks.filter((t) => t.isCustom)
        ];
        onUpdateCurrentVideo({
          ...currentVideo,
          subtitleTracks: merged,
          selectedSubtitleTrackId: merged[0].id
        });
        onUpdateSubtitleSettings({ enabled: true });
        onShowToast(`Extracted ${extracted.length} full subtitle track${extracted.length > 1 ? 's' : ''}`);
      } else {
        onShowToast('No extractable text subtitle tracks found.');
      }
    } catch (err) {
      onShowToast((err as Error)?.message || 'Subtitle extraction failed.');
    } finally {
      setIsExtractingSubs(false);
    }
  }, [currentVideo, onUpdateCurrentVideo, companionUrl, onUpdateSubtitleSettings, onShowToast]);

  // Handle Controls Auto-hide on mouse inactivity
  const showControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying && !contextMenuPos) {
        setControlsVisible(false);
      }
    }, 2800);
  }, [isPlaying, contextMenuPos]);

  const handleMouseMove = () => {
    showControlsTemporarily();
  };

  const handleMouseLeave = () => {
    if (isPlaying) {
      setControlsVisible(false);
    }
  };

  // Right-click Context Menu
  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setContextMenuPos({ x: e.clientX, y: e.clientY });
    setControlsVisible(true);
  };

  const handleQuickAddBookmark = useCallback(() => {
    if (onAddBookmark) {
      onAddBookmark(undefined, undefined, currentTime);
    }
  }, [onAddBookmark, currentTime]);

  // Capture pristine high-res screenshot of current frame
  const handleTakeScreenshot = useCallback(async () => {
    if (!videoRef.current) return;

    // Trigger visual camera shutter flash effect
    setIsFlashing(true);
    setTimeout(() => {
      setIsFlashing(false);
    }, 220);

    const result = await captureVideoScreenshot(
      videoRef.current,
      currentVideo?.title || 'Video',
      currentTime,
      {
        includeSubtitleText: subtitleSettings.enabled && activeCue ? activeCue.text : null
      }
    );

    if (result.success && result.dataUrl) {
      setScreenshotData({
        dataUrl: result.dataUrl,
        filename: result.filename,
        width: result.width,
        height: result.height,
        copiedToClipboard: result.copiedToClipboard
      });
      onShowToast(`Screenshot saved (${result.width}×${result.height})`);
    } else {
      onShowToast(result.error || 'Failed to capture screenshot');
    }
  }, [videoRef, currentVideo?.title, currentTime, subtitleSettings.enabled, activeCue, onShowToast]);

  // Keyboard Shortcuts Hook
  useKeyboardShortcuts({
    onTogglePlay: togglePlay,
    onSeek: (secs) => seekRelative(secs),
    skipSeconds: settings.skipSeconds,
    onChangeVolume: (delta) => updateVolume(volume + delta),
    onToggleMute: () => updateVolume(volume, !isMuted),
    onToggleFullscreen: toggleFullscreen,
    onTogglePip: togglePip,
    onToggleSubtitles: () =>
      onUpdateSubtitleSettings({ enabled: !subtitleSettings.enabled }),
    onCyclePlaybackSpeed: () => {
      const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
      const nextSpeed = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length] || 1.0;
      changePlaybackRate(nextSpeed);
    },
    onNextVideo,
    onPrevVideo,
    onCycleAspectRatio: cycleAspectRatio,
    onToggleBoost: () => {
      const next = !settings.audioBoost;
      onUpdatePlayerSettings({ audioBoost: next });
      onShowToast(next ? 'Cine Media Audio Boost ON (200%)' : 'Audio Boost OFF');
    },
    onOpenFilePicker: onBackToLibrary,
    onTogglePlaylist,
    onToggleBookmarks,
    onAddBookmark: handleQuickAddBookmark,
    onTakeScreenshot: handleTakeScreenshot,
    onToggleSettings,
    onToggleHelp: onToggleShortcuts,
    onEscape: () => {
      if (contextMenuPos) setContextMenuPos(null);
    }
  });

  // Aspect ratio styling calculation
  const getVideoStyle = (): React.CSSProperties => {
    switch (aspectRatio) {
      case 'cover':
        return { objectFit: 'cover' };
      case 'fill':
        return { objectFit: 'fill' };
      case '16:9':
        return { objectFit: 'contain', aspectRatio: '16/9' };
      case '4:3':
        return { objectFit: 'contain', aspectRatio: '4/3' };
      case '21:9':
        return { objectFit: 'contain', aspectRatio: '21/9' };
      case 'contain':
      default:
        return { objectFit: 'contain' };
    }
  };

  const currentVideoBookmarks = bookmarks.filter((bm) => currentVideo && bm.videoId === currentVideo.id);

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onContextMenu={handleContextMenu}
      className={`relative w-full h-screen bg-[#050505] overflow-hidden flex items-center justify-center select-none ${
        !controlsVisible && isPlaying ? 'cursor-none' : 'cursor-default'
      }`}
    >
      {/* 1. Main HTML5 Video Surface */}
      <video
        ref={videoRef}
        src={currentVideo?.url}
        style={getVideoStyle()}
        playsInline
        crossOrigin="anonymous"
        preload="auto"
        className="w-full h-full max-h-screen transition-all duration-200"
      />

      {/* Shutter Flash Animation */}
      {isFlashing && (
        <div className="absolute inset-0 z-50 bg-white pointer-events-none transition-opacity duration-200" />
      )}

      {/* Screenshot Saved Notification Floating Card */}
      <ScreenshotNotification
        data={screenshotData}
        onClose={() => setScreenshotData(null)}
      />

      {/* 2. Audio-Only / Unsupported Video Stream Visualizer Overlay */}
      {isAudioOnly && !error && (
        <AudioOnlyVisualizer
          currentVideo={currentVideo}
          isPlaying={isPlaying}
          conversionJob={conversionJob}
          backendInfo={backendInfo}
          onStartConversion={() => handleStartConversion()}
          onDecodeSoftware={handleDecodeSoftware}
          onCancelConversion={handleCancelConversion}
          onLoadConvertedFile={handleLoadConvertedFile}
          onOpenDiagnostic={() => setIsDiagnosticOpen(true)}
          onOpenEqualizer={onToggleEqualizer}
          onShowToast={onShowToast}
        />
      )}

      {/* 3. Subtitle Renderer Layer */}
      <SubtitleOverlay
        cue={activeCue}
        settings={subtitleSettings}
        controlsVisible={controlsVisible}
      />

      {/* 4. Interactive Gesture Overlay (Seek ripples, click play/pause, volume swipe, drag/drop) */}
      <GestureOverlay
        isPlaying={isPlaying}
        volume={volume}
        isMuted={isMuted}
        audioBoost={settings.audioBoost}
        onTogglePlay={togglePlay}
        onSeekRelative={seekRelative}
        onVolumeChange={updateVolume}
        onToggleFullscreen={toggleFullscreen}
        onFileDrop={onAddLocalFiles}
        skipSeconds={settings.skipSeconds}
      />

      {/* 4. Loading Buffering State Animation */}
      {isBuffering && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none bg-black/30 backdrop-blur-xs">
          <div className="p-4 rounded-3xl glass-panel flex flex-col items-center gap-3">
            <Loader2 className="w-10 h-10 text-cyan-400 animate-spin" />
            <span className="text-xs font-mono-time text-cyan-300 font-medium tracking-wide">
              Buffering stream...
            </span>
          </div>
        </div>
      )}

      {/* 5. Error Screen Recovery State */}
      {error && (
        <div className="absolute inset-0 z-35 flex flex-col items-center justify-center p-6 bg-black/90 text-center">
          <div className="w-16 h-16 rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center justify-center mb-4">
            <AlertTriangle className="w-8 h-8 text-red-400" />
          </div>
          <h3 className="text-xl font-bold text-white mb-1.5">Unable to play video</h3>
          <p className="text-xs text-gray-300 max-w-sm mb-6 leading-relaxed">
            {error}. The browser may not support this specific video container or codec.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onBackToLibrary}
              className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs tracking-wide transition-colors flex items-center gap-2"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Choose Another File</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                onAddSampleVideos();
              }}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>Load Sample Movies</span>
            </button>
          </div>
        </div>
      )}

      {/* 6. Resume Playback Banner */}
      <ResumePrompt
        show={resumePrompt.show}
        savedTime={resumePrompt.savedTime}
        videoTitle={currentVideo?.title || 'Current Video'}
        onResume={() => {
          seekTo(resumePrompt.savedTime);
          setResumePrompt({ show: false, savedTime: 0 });
          play();
        }}
        onStartOver={() => {
          seekTo(0);
          if (currentVideo) {
            extensionStorage.clearPlaybackPosition(currentVideo.id);
          }
          setResumePrompt({ show: false, savedTime: 0 });
          play();
        }}
        onDismiss={() => setResumePrompt({ show: false, savedTime: 0 })}
      />

      {/* 7. Top Header Information Bar */}
      <div
        className={`transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <TopInfoBar
          currentVideo={currentVideo}
          duration={duration}
          aspectRatio={aspectRatio}
          onBack={onBackToLibrary}
          onTogglePlaylist={onTogglePlaylist}
          onToggleBookmarks={onToggleBookmarks}
          onToggleSettings={onToggleSettings}
          onToggleEqualizer={onToggleEqualizer}
          onCycleAspectRatio={cycleAspectRatio}
          playlistCount={playlist.length}
          bookmarkCount={currentVideoBookmarks.length}
          onTakeScreenshot={handleTakeScreenshot}
          onOpenDiagnostic={() => setIsDiagnosticOpen(true)}
          onOpenLibrary={onOpenLibrary}
          onAddCurrentToLibrary={onAddCurrentToLibrary}
        />
      </div>

      {/* 8. Bottom Playback Controls Bar */}
      <div
        className={`transition-opacity duration-200 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <PlayerControls
          currentVideo={currentVideo}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          bufferedPercent={bufferedPercent}
          volume={volume}
          isMuted={isMuted}
          playbackRate={playbackRate}
          isFullscreen={isFullscreen}
          isPip={false}
          settings={settings}
          subtitleSettings={subtitleSettings}
          bookmarks={bookmarks}
          onTogglePlay={togglePlay}
          onSeek={seekTo}
          onSeekRelative={seekRelative}
          onVolumeChange={updateVolume}
          onToggleMute={() => updateVolume(volume, !isMuted)}
          onSelectSpeed={changePlaybackRate}
          onToggleFullscreen={toggleFullscreen}
          onTogglePip={togglePip}
          onNextVideo={onNextVideo}
          onPrevVideo={onPrevVideo}
          onSelectSubtitleTrack={onSelectSubtitleTrack}
          onAddCustomSubtitleTrack={onAddCustomSubtitleTrack}
          onUpdateSubtitleSettings={onUpdateSubtitleSettings}
          onUpdatePlayerSettings={onUpdatePlayerSettings}
          onToggleSettings={onToggleSettings}
          onToggleBookmarks={onToggleBookmarks}
          onQuickAddBookmark={handleQuickAddBookmark}
          onTakeScreenshot={handleTakeScreenshot}
          audioSyncOffset={audioSyncOffset}
          companionAvailable={Boolean(backendInfo?.available)}
          isExtractingSubs={isExtractingSubs}
          onSelectVideoTrack={handleSelectVideoTrack}
          onSelectAudioTrack={handleSelectAudioTrack}
          onChangeAudioSyncOffset={updateAudioSyncOffset}
          onExtractSubtitlesViaCompanion={handleExtractSubtitlesViaCompanion}
          onOpenDiagnostic={() => setIsDiagnosticOpen(true)}
          onSelectBookmark={(bm) => {
            seekTo(bm.timestamp);
            onSelectBookmark?.(bm);
          }}
        />
      </div>

      {/* 9. Sleek Right-Click Context Menu */}
      <PlayerContextMenu
        position={contextMenuPos}
        isOpen={Boolean(contextMenuPos)}
        onClose={() => setContextMenuPos(null)}
        isPlaying={isPlaying}
        isFullscreen={isFullscreen}
        subtitlesEnabled={subtitleSettings.enabled}
        playbackRate={playbackRate}
        aspectRatio={aspectRatio}
        audioBoostEnabled={settings.audioBoost}
        onTogglePlay={togglePlay}
        onSeekRelative={seekRelative}
        onToggleFullscreen={toggleFullscreen}
        onTogglePip={togglePip}
        onToggleSubtitles={() =>
          onUpdateSubtitleSettings({ enabled: !subtitleSettings.enabled })
        }
        onCycleSpeed={() => {
          const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
          const nextSpeed = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length] || 1.0;
          changePlaybackRate(nextSpeed);
        }}
        onCycleAspectRatio={cycleAspectRatio}
        onToggleAudioBoost={() => {
          const next = !settings.audioBoost;
          onUpdatePlayerSettings({ audioBoost: next });
          onShowToast(next ? 'Cine Media Audio Boost ON' : 'Audio Boost OFF');
        }}
        onOpenSettings={onToggleSettings}
        onAddBookmark={handleQuickAddBookmark}
        onOpenBookmarks={onToggleBookmarks}
        onTakeScreenshot={handleTakeScreenshot}
        onOpenDiagnostic={() => setIsDiagnosticOpen(true)}
        onShowStats={() => {
          onShowToast(
            `${currentVideo?.metadata?.resolution || '1080p'} • ${
              currentVideo?.metadata?.videoType || 'video/mp4'
            } • Buffer ${Math.round(bufferedPercent)}%`
          );
        }}
      />

      {/* 10. Codec Compatibility & Conversion Studio Modal */}
      <CodecDiagnosticModal
        isOpen={isDiagnosticOpen}
        onClose={() => setIsDiagnosticOpen(false)}
        currentVideo={currentVideo}
        backendInfo={backendInfo}
        conversionJob={conversionJob}
        quality={conversionQuality}
        preferHardwareAccel={preferHardwareAccel}
        cacheLimitMB={cacheLimitMB}
        companionUrl={companionUrl}
        onChangeQuality={(q) => onUpdatePlayerSettings({ conversionQuality: q })}
        onToggleHardwareAccel={(enabled) =>
          onUpdatePlayerSettings({ conversionPreferHardwareAccel: enabled })
        }
        onChangeCompanionUrl={(url) => onUpdatePlayerSettings({ conversionCompanionUrl: url })}
        onRefreshBackend={refreshBackend}
        onStartConversion={handleStartConversion}
        onCancelConversion={handleCancelConversion}
        onLoadConvertedFile={handleLoadConvertedFile}
        onPlayOriginal={currentVideo?.metadata?.originalSourceUrl ? handlePlayOriginal : undefined}
        onShowToast={onShowToast}
      />
    </div>
  );
};
