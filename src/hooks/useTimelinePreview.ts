import { useState, useRef, useEffect, useCallback } from 'react';
import { PlaylistItem } from '../types';

export type PreviewStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

interface UseTimelinePreviewOptions {
  currentVideo: PlaylistItem | null;
  duration: number;
  enabled: boolean;
  updateInterval?: number; // minimum ms between uncached frame extractions
}

interface UseTimelinePreviewResult {
  thumbnailUrl: string | null;
  status: PreviewStatus;
  aspectRatio: number; // width / height, defaults to 16/9
  isUnavailable: boolean;
  requestPreview: (time: number) => void;
  cancelPending: () => void;
}

const MAX_CACHE_ENTRIES = 90;
const MAX_FRAME_WIDTH = 320;
const MAX_FRAME_HEIGHT = 240;
const SEEK_TIMEOUT_MS = 4500;
const DEFAULT_ASPECT_RATIO = 16 / 9;

function getBucketStep(duration: number): number {
  if (!isFinite(duration) || duration <= 0) return 1;
  if (duration <= 60) return 0.5;
  if (duration <= 600) return 1;
  if (duration <= 3600) return 2;
  return 5;
}

function quantizeTime(time: number, duration: number): number {
  const step = getBucketStep(duration);
  const clamped = Math.max(0, Math.min(Math.max(0, duration - 0.1), time));
  return Math.round(clamped / step) * step;
}

function isRemoteHttpUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/**
 * Isolated offscreen frame extraction hook for VLC-style timeline hover previews.
 * Uses a dedicated muted hidden <video> element so the main player is never paused,
 * seeked, or otherwise interrupted.
 */
export function useTimelinePreview({
  currentVideo,
  duration,
  enabled,
  updateInterval = 150
}: UseTimelinePreviewOptions): UseTimelinePreviewResult {
  const [thumbnailUrl, setThumbnailUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<PreviewStatus>('idle');
  const [aspectRatio, setAspectRatio] = useState<number>(DEFAULT_ASPECT_RATIO);
  const [isUnavailable, setIsUnavailable] = useState<boolean>(false);

  const cacheRef = useRef<Map<number, string>>(new Map());
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cleanupListenersRef = useRef<(() => void) | null>(null);

  const isMetadataReadyRef = useRef<boolean>(false);
  const isSeekingRef = useRef<boolean>(false);
  const isUnavailableRef = useRef<boolean>(false);
  const activeRequestKeyRef = useRef<number | null>(null);
  const pendingTargetRef = useRef<{ time: number; key: number } | null>(null);
  const lastRequestedKeyRef = useRef<number | null>(null);
  const lastDispatchTimeRef = useRef<number>(0);

  const throttleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seekTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const durationRef = useRef<number>(duration);
  const isMountedRef = useRef<boolean>(true);
  const hasThumbnailRef = useRef<boolean>(false);

  durationRef.current = duration;

  const videoUrl = currentVideo?.url ?? null;
  const isKnownUnsupported = Boolean(
    currentVideo?.metadata?.hasUnsupportedVideoCodec ||
      currentVideo?.metadata?.isAudioOnly
  );
  const clampedInterval = Math.max(50, Math.min(1000, updateInterval || 150));

  const clearTimers = useCallback(() => {
    if (throttleTimerRef.current !== null) {
      clearTimeout(throttleTimerRef.current);
      throttleTimerRef.current = null;
    }
    if (seekTimeoutRef.current !== null) {
      clearTimeout(seekTimeoutRef.current);
      seekTimeoutRef.current = null;
    }
  }, []);

  const destroyPreviewElement = useCallback(() => {
    clearTimers();

    if (cleanupListenersRef.current) {
      cleanupListenersRef.current();
      cleanupListenersRef.current = null;
    }

    const pv = previewVideoRef.current;
    if (pv) {
      try {
        pv.pause();
        pv.removeAttribute('src');
        pv.load();
      } catch {
        // Ignore teardown errors on detached media elements
      }
      previewVideoRef.current = null;
    }

    if (canvasRef.current) {
      canvasRef.current.width = 0;
      canvasRef.current.height = 0;
      canvasRef.current = null;
    }

    isMetadataReadyRef.current = false;
    isSeekingRef.current = false;
    activeRequestKeyRef.current = null;
    pendingTargetRef.current = null;
  }, [clearTimers]);

  const markUnavailable = useCallback(() => {
    isUnavailableRef.current = true;
    destroyPreviewElement();
    if (isMountedRef.current) {
      setIsUnavailable(true);
      setStatus('unavailable');
    }
  }, [destroyPreviewElement]);

  const storeInCache = useCallback((key: number, dataUrl: string) => {
    const cache = cacheRef.current;
    // Refresh insertion order for LRU eviction
    if (cache.has(key)) {
      cache.delete(key);
    }
    cache.set(key, dataUrl);
    if (cache.size > MAX_CACHE_ENTRIES) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) {
        cache.delete(oldestKey);
      }
    }
  }, []);

  const getFromCache = useCallback((key: number): string | null => {
    const cache = cacheRef.current;
    const hit = cache.get(key);
    if (hit) {
      // Touch entry to keep it hot in LRU order
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    return null;
  }, []);

  const startNextExtractionRef = useRef<() => void>(() => {});

  const captureCurrentFrame = useCallback(
    (pv: HTMLVideoElement, requestKey: number): boolean => {
      if (pv.readyState < 2 || pv.videoWidth <= 0 || pv.videoHeight <= 0) {
        return false;
      }

      const natRatio = pv.videoWidth / pv.videoHeight;
      if (isFinite(natRatio) && natRatio > 0.2 && natRatio < 5) {
        if (isMountedRef.current) {
          setAspectRatio(natRatio);
        }
      }

      // Compute downscaled dimensions to keep memory minimal (especially for 4K sources)
      let drawWidth = pv.videoWidth;
      let drawHeight = pv.videoHeight;
      const scale = Math.min(1, MAX_FRAME_WIDTH / drawWidth, MAX_FRAME_HEIGHT / drawHeight);
      drawWidth = Math.max(1, Math.round(drawWidth * scale));
      drawHeight = Math.max(1, Math.round(drawHeight * scale));

      let canvas = canvasRef.current;
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvasRef.current = canvas;
      }
      if (canvas.width !== drawWidth || canvas.height !== drawHeight) {
        canvas.width = drawWidth;
        canvas.height = drawHeight;
      }

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return false;

      try {
        ctx.drawImage(pv, 0, 0, drawWidth, drawHeight);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        storeInCache(requestKey, dataUrl);
        hasThumbnailRef.current = true;

        if (isMountedRef.current) {
          setThumbnailUrl(dataUrl);
          if (pendingTargetRef.current === null || pendingTargetRef.current.key === requestKey) {
            setStatus('ready');
          }
        }
        return true;
      } catch {
        // SecurityError on tainted cross-origin canvas or decoding error
        markUnavailable();
        return false;
      }
    },
    [storeInCache, markUnavailable]
  );

  const ensurePreviewVideo = useCallback((): HTMLVideoElement | null => {
    if (previewVideoRef.current) return previewVideoRef.current;
    if (!videoUrl || isUnavailableRef.current) return null;

    const pv = document.createElement('video');
    pv.muted = true;
    pv.volume = 0;
    pv.playsInline = true;
    pv.preload = 'metadata';

    // Set crossOrigin only for remote HTTP(S) streams so blob:/local files never fail CORS
    if (isRemoteHttpUrl(videoUrl)) {
      pv.crossOrigin = 'anonymous';
    }

    const onLoadedMetadata = () => {
      if (pv !== previewVideoRef.current) return;
      if (pv.videoWidth === 0 || pv.videoHeight === 0) {
        // Likely audio-only or unsupported video codec
        markUnavailable();
        return;
      }
      isMetadataReadyRef.current = true;
      const natRatio = pv.videoWidth / pv.videoHeight;
      if (isFinite(natRatio) && natRatio > 0.2 && natRatio < 5 && isMountedRef.current) {
        setAspectRatio(natRatio);
      }
      startNextExtractionRef.current();
    };

    const onSeeked = () => {
      if (pv !== previewVideoRef.current) return;
      if (seekTimeoutRef.current !== null) {
        clearTimeout(seekTimeoutRef.current);
        seekTimeoutRef.current = null;
      }

      const activeKey = activeRequestKeyRef.current;
      isSeekingRef.current = false;
      activeRequestKeyRef.current = null;

      if (activeKey !== null) {
        captureCurrentFrame(pv, activeKey);
      }

      if (pendingTargetRef.current && !isUnavailableRef.current) {
        startNextExtractionRef.current();
      }
    };

    const onError = () => {
      if (pv !== previewVideoRef.current) return;
      markUnavailable();
    };

    pv.addEventListener('loadedmetadata', onLoadedMetadata);
    pv.addEventListener('seeked', onSeeked);
    pv.addEventListener('error', onError);

    cleanupListenersRef.current = () => {
      pv.removeEventListener('loadedmetadata', onLoadedMetadata);
      pv.removeEventListener('seeked', onSeeked);
      pv.removeEventListener('error', onError);
    };

    previewVideoRef.current = pv;
    pv.src = videoUrl;
    pv.load();

    return pv;
  }, [videoUrl, captureCurrentFrame, markUnavailable]);

  const startNextExtraction = useCallback(() => {
    if (isUnavailableRef.current || isSeekingRef.current) return;
    const pending = pendingTargetRef.current;
    if (!pending) return;

    // Fast path: check LRU cache right before touching decoder
    const cached = getFromCache(pending.key);
    if (cached) {
      pendingTargetRef.current = null;
      if (isMountedRef.current) {
        setThumbnailUrl(cached);
        setStatus('ready');
      }
      return;
    }

    const pv = ensurePreviewVideo();
    if (!pv || !isMetadataReadyRef.current) return;

    const totalDur = isFinite(pv.duration) && pv.duration > 0 ? pv.duration : durationRef.current;
    if (!isFinite(totalDur) || totalDur <= 0) return;

    const safeTime = Math.max(0, Math.min(Math.max(0, totalDur - 0.1), pending.time));
    pendingTargetRef.current = null;
    activeRequestKeyRef.current = pending.key;
    isSeekingRef.current = true;
    lastDispatchTimeRef.current = performance.now();

    if (seekTimeoutRef.current !== null) {
      clearTimeout(seekTimeoutRef.current);
    }
    seekTimeoutRef.current = setTimeout(() => {
      if (pv !== previewVideoRef.current) return;
      isSeekingRef.current = false;
      activeRequestKeyRef.current = null;
      if (pendingTargetRef.current) {
        startNextExtractionRef.current();
      } else if (isMountedRef.current && !hasThumbnailRef.current) {
        setStatus('idle');
      }
    }, SEEK_TIMEOUT_MS);

    try {
      // Avoid redundant seek if decoder is already sitting right on the requested frame
      if (Math.abs(pv.currentTime - safeTime) < 0.05 && pv.readyState >= 2) {
        if (seekTimeoutRef.current !== null) {
          clearTimeout(seekTimeoutRef.current);
          seekTimeoutRef.current = null;
        }
        const key = activeRequestKeyRef.current;
        isSeekingRef.current = false;
        activeRequestKeyRef.current = null;
        if (key !== null) {
          captureCurrentFrame(pv, key);
        }
        if (pendingTargetRef.current) {
          startNextExtractionRef.current();
        }
        return;
      }

      pv.currentTime = safeTime;
    } catch {
      if (seekTimeoutRef.current !== null) {
        clearTimeout(seekTimeoutRef.current);
        seekTimeoutRef.current = null;
      }
      isSeekingRef.current = false;
      activeRequestKeyRef.current = null;
    }
  }, [getFromCache, ensurePreviewVideo, captureCurrentFrame]);

  startNextExtractionRef.current = startNextExtraction;

  const requestPreview = useCallback(
    (time: number) => {
      if (!enabled || !videoUrl || !isFinite(duration) || duration <= 0) return;

      if (isUnavailableRef.current) {
        if (isMountedRef.current) {
          setStatus('unavailable');
        }
        return;
      }

      const key = quantizeTime(time, duration);

      // Instant synchronous cache hit (no throttling delay)
      const cached = getFromCache(key);
      if (cached) {
        if (throttleTimerRef.current !== null) {
          clearTimeout(throttleTimerRef.current);
          throttleTimerRef.current = null;
        }
        pendingTargetRef.current = null;
        lastRequestedKeyRef.current = key;
        if (isMountedRef.current) {
          setThumbnailUrl(cached);
          setStatus('ready');
        }
        return;
      }

      // Skip redundant extraction if mouse barely moved within the same bucket
      if (key === lastRequestedKeyRef.current && (isSeekingRef.current || pendingTargetRef.current)) {
        return;
      }

      lastRequestedKeyRef.current = key;
      pendingTargetRef.current = { time: key, key };

      if (isMountedRef.current) {
        setStatus('loading');
      }

      // Ensure decoder begins loading metadata immediately on first hover
      ensurePreviewVideo();

      const elapsed = performance.now() - lastDispatchTimeRef.current;
      if (!isSeekingRef.current && elapsed >= clampedInterval) {
        if (throttleTimerRef.current !== null) {
          clearTimeout(throttleTimerRef.current);
          throttleTimerRef.current = null;
        }
        startNextExtraction();
      } else if (throttleTimerRef.current === null) {
        const waitMs = Math.max(20, clampedInterval - elapsed);
        throttleTimerRef.current = setTimeout(() => {
          throttleTimerRef.current = null;
          startNextExtraction();
        }, waitMs);
      }
    },
    [enabled, videoUrl, duration, getFromCache, ensurePreviewVideo, clampedInterval, startNextExtraction]
  );

  const cancelPending = useCallback(() => {
    if (throttleTimerRef.current !== null) {
      clearTimeout(throttleTimerRef.current);
      throttleTimerRef.current = null;
    }
    pendingTargetRef.current = null;
    lastRequestedKeyRef.current = null;
  }, []);

  // Reset cache and release decoder whenever video source, support flag, or enabled state changes
  useEffect(() => {
    isMountedRef.current = true;

    if (currentUrlRef.current !== videoUrl || !enabled || isKnownUnsupported) {
      destroyPreviewElement();
      cacheRef.current.clear();
      currentUrlRef.current = videoUrl;
      lastRequestedKeyRef.current = null;
      lastDispatchTimeRef.current = 0;

      const unavailable = isKnownUnsupported;
      isUnavailableRef.current = unavailable;
      hasThumbnailRef.current = false;
      setThumbnailUrl(null);
      setAspectRatio(DEFAULT_ASPECT_RATIO);
      setIsUnavailable(unavailable);
      setStatus(unavailable ? 'unavailable' : 'idle');
    }
  }, [videoUrl, enabled, isKnownUnsupported, destroyPreviewElement]);

  // Final cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      destroyPreviewElement();
      cacheRef.current.clear();
    };
  }, [destroyPreviewElement]);

  return {
    thumbnailUrl,
    status,
    aspectRatio,
    isUnavailable,
    requestPreview,
    cancelPending
  };
}
