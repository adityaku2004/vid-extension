import {
  ConversionBackendInfo,
  ConversionCacheRecord,
  ConversionErrorCode,
  ConversionJobState,
  ConversionQuality,
  MediaInspectionResult,
  ProcessingAction,
  ProcessingDecision
} from '../types/codec';
import { indexedDBManager } from '../browser/indexedDB';

export const DEFAULT_COMPANION_URL = 'http://127.0.0.1:48123';

export function buildConversionCacheKey(
  fingerprint: string,
  sourceSize: number,
  quality: ConversionQuality,
  action: ProcessingAction
): string {
  return `${fingerprint}:${sourceSize}:${quality}:${action}`;
}

export function getErrorRecoveryHint(code: ConversionErrorCode): string {
  switch (code) {
    case 'FFMPEG_UNAVAILABLE':
      return 'Run "npm run companion" in a terminal with FFmpeg installed, or copy the FFmpeg command below and load the resulting MP4.';
    case 'UNSUPPORTED_ENCODER':
      return 'Disable Hardware Acceleration to fall back to universal software libx264 encoding.';
    case 'OUT_OF_MEMORY':
      return 'Close unused browser tabs or convert using the local FFmpeg Companion instead of browser memory.';
    case 'DISK_FULL':
      return 'Free up disk space or clear the conversion cache in Settings, then retry.';
    case 'CANCELLED':
      return 'Incomplete output files were cleaned up automatically. You can restart conversion anytime.';
    case 'CORRUPTED_MEDIA':
      return 'Verify the original file plays in VLC or inspect it with ffprobe before retrying.';
    case 'INVALID_STREAM':
      return 'Try switching to the Convert Video & Audio preset or running the manual FFmpeg command.';
    case 'MISSING_AUDIO':
      return 'The source file contains no audio track; video conversion will still proceed without audio.';
    case 'UNSUPPORTED_PIX_FMT':
      return 'Ensure output pixel format is forced to yuv420p (software libx264 mode).';
    case 'BROWSER_INCOMPATIBLE':
      return 'The converted output failed browser video playback validation. Try Balanced (libx264, yuv420p) quality.';
    case 'TIMEOUT':
      return 'Try the Fast preset or enable Hardware Acceleration for 4K / long high-bitrate videos.';
    default:
      return 'Check the local FFmpeg Companion logs or run the exact FFmpeg command manually.';
  }
}

export async function probeConversionBackend(
  companionUrl: string = DEFAULT_COMPANION_URL
): Promise<ConversionBackendInfo> {
  const cleanUrl = companionUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1400);

  try {
    const res = await fetch(`${cleanUrl}/health`, {
      method: 'GET',
      signal: controller.signal
    });
    if (!res.ok) {
      return {
        type: 'none',
        url: cleanUrl,
        available: false,
        hardwareEncoders: [],
        checkedAt: Date.now(),
        reason: `Companion returned HTTP ${res.status}`
      };
    }
    const data = await res.json();
    if (!data?.ok) {
      return {
        type: 'none',
        url: cleanUrl,
        available: false,
        hardwareEncoders: [],
        checkedAt: Date.now(),
        reason: 'Companion is running, but FFmpeg was not found on PATH.'
      };
    }
    return {
      type: 'companion',
      url: cleanUrl,
      available: true,
      ffmpegVersion: data.ffmpegVersion,
      ffprobeAvailable: Boolean(data.ffprobeAvailable),
      hardwareEncoders: Array.isArray(data.hardwareEncoders) ? data.hardwareEncoders : [],
      platform: data.platform,
      checkedAt: Date.now()
    };
  } catch {
    return {
      type: 'none',
      url: cleanUrl,
      available: false,
      hardwareEncoders: [],
      checkedAt: Date.now(),
      reason: 'Local FFmpeg Companion is not running (run "npm run companion").'
    };
  } finally {
    clearTimeout(timeout);
  }
}

export interface OutputValidationResult {
  valid: boolean;
  width: number;
  height: number;
  duration: number;
  reason?: string;
}

/**
 * Validates that a converted MP4 URL/Blob actually decodes video frames in THIS browser.
 * Never marks a conversion as successful until validated.
 */
export async function validateConvertedOutput(url: string): Promise<OutputValidationResult> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    let settled = false;

    const cleanup = () => {
      clearTimeout(timer);
      v.removeEventListener('loadeddata', onReady);
      v.removeEventListener('loadedmetadata', onMeta);
      v.removeEventListener('error', onErr);
      try {
        v.pause();
        v.removeAttribute('src');
        v.load();
      } catch {
        // ignore
      }
    };

    const finish = (result: OutputValidationResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const timer = setTimeout(
      () =>
        finish({
          valid: false,
          width: v.videoWidth || 0,
          height: v.videoHeight || 0,
          duration: isFinite(v.duration) ? v.duration : 0,
          reason: 'Timed out while validating converted video output.'
        }),
      8000
    );

    const onMeta = () => {
      if (v.videoWidth > 0 && v.videoHeight > 0 && isFinite(v.duration) && v.duration > 0) {
        finish({
          valid: true,
          width: v.videoWidth,
          height: v.videoHeight,
          duration: v.duration
        });
      }
    };

    const onReady = () => {
      if (v.videoWidth > 0 && v.videoHeight > 0) {
        finish({
          valid: true,
          width: v.videoWidth,
          height: v.videoHeight,
          duration: isFinite(v.duration) ? v.duration : 0
        });
      } else {
        finish({
          valid: false,
          width: 0,
          height: 0,
          duration: isFinite(v.duration) ? v.duration : 0,
          reason: 'Converted file has audio or metadata, but no decodable video frames.'
        });
      }
    };

    const onErr = () => {
      finish({
        valid: false,
        width: 0,
        height: 0,
        duration: 0,
        reason: 'Browser rejected the converted output file.'
      });
    };

    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    v.crossOrigin = 'anonymous';
    v.addEventListener('loadedmetadata', onMeta);
    v.addEventListener('loadeddata', onReady);
    v.addEventListener('error', onErr);
    v.src = url;
    v.load();
  });
}

export async function lookupCachedConversion(
  file: File,
  fingerprint: string,
  quality?: ConversionQuality,
  action?: ProcessingAction
): Promise<{ record: ConversionCacheRecord; url: string } | null> {
  try {
    let rec: ConversionCacheRecord | null = null;
    if (quality && action) {
      const exactKey = buildConversionCacheKey(fingerprint, file.size, quality, action);
      const exact = await indexedDBManager.getConversionCache(exactKey);
      if (
        exact &&
        exact.sourceSize === file.size &&
        Math.abs((exact.sourceLastModified || 0) - file.lastModified) < 2000 &&
        exact.blob
      ) {
        rec = exact;
      }
    }
    if (!rec) {
      rec = await indexedDBManager.findConversionCacheByFingerprint(
        fingerprint,
        file.size,
        file.lastModified
      );
    }
    if (!rec || !rec.blob) return null;

    const url = URL.createObjectURL(rec.blob);
    return { record: rec, url };
  } catch {
    return null;
  }
}

export async function saveConvertedBlobToCache(params: {
  sourceFile: File;
  inspection: MediaInspectionResult;
  quality: ConversionQuality;
  action: ProcessingAction;
  outputBlob: Blob;
  outputFilename: string;
  validation: OutputValidationResult;
  usedEncoder?: string;
  maxCacheMB?: number;
}): Promise<{ cacheKey: string; stored: boolean; error?: string }> {
  const fingerprint = params.inspection.fingerprint || `${params.sourceFile.size}-${params.sourceFile.lastModified}`;
  const cacheKey = buildConversionCacheKey(
    fingerprint,
    params.sourceFile.size,
    params.quality,
    params.action
  );
  const maxMB = params.maxCacheMB ?? 500;
  const maxBytes = Math.max(50, maxMB) * 1024 * 1024;
  const shouldStoreBlob = params.outputBlob.size <= maxBytes;

  const record: ConversionCacheRecord = {
    cacheKey,
    sourceFingerprint: fingerprint,
    sourceFilename: params.sourceFile.name,
    sourceSize: params.sourceFile.size,
    sourceLastModified: params.sourceFile.lastModified,
    quality: params.quality,
    action: params.action,
    outputFilename: params.outputFilename,
    outputMimeType: 'video/mp4',
    outputSize: params.outputBlob.size,
    duration: params.validation.duration,
    width: params.validation.width,
    height: params.validation.height,
    usedEncoder: params.usedEncoder,
    blobStored: shouldStoreBlob,
    blob: shouldStoreBlob ? params.outputBlob : undefined,
    validatedAt: Date.now(),
    lastAccessedAt: Date.now()
  };

  if (!shouldStoreBlob) {
    return {
      cacheKey,
      stored: false,
      error: `Converted file (${(params.outputBlob.size / (1024 * 1024)).toFixed(0)} MB) exceeds cache limit (${maxMB} MB).`
    };
  }

  const res = await indexedDBManager.saveConversionCache(record, maxMB);
  return { cacheKey, stored: res.ok, error: res.error };
}

export async function runCompanionConversion(params: {
  backend: ConversionBackendInfo;
  file: File;
  inspection: MediaInspectionResult;
  decision: ProcessingDecision;
  quality: ConversionQuality;
  preferHardwareAccel: boolean;
  preserveSubtitles: boolean;
  audioTrackIndex?: number;
  maxCacheMB: number;
  signal: AbortSignal;
  onStateChange: (state: ConversionJobState) => void;
}): Promise<ConversionJobState> {
  const {
    backend,
    file,
    inspection,
    decision,
    quality,
    preferHardwareAccel,
    preserveSubtitles,
    audioTrackIndex,
    maxCacheMB,
    signal,
    onStateChange
  } = params;

  const inputFormat = `${inspection.containerFormat} (${inspection.videoStreams[0]?.codec || 'Video'})`;
  const outputFormat =
    decision.action === 'fast-remux'
      ? 'MP4 (Stream Copy)'
      : decision.action === 'audio-transcode'
        ? 'MP4 (Video Copy + AAC)'
        : 'MP4 (H.264 yuv420p + AAC)';

  const state: ConversionJobState = {
    jobId: null,
    status: 'probing',
    progress: 0,
    speed: null,
    fps: null,
    elapsedSec: 0,
    etaSec: null,
    inputFormat,
    outputFormat,
    usedEncoder: null,
    errorCode: null,
    errorMessage: null,
    recoveryHint: null,
    outputUrl: null,
    outputFilename: null,
    outputSize: null,
    validated: false,
    validationMessage: null
  };
  onStateChange({ ...state });

  if (!backend.available) {
    state.status = 'error';
    state.errorCode = 'FFMPEG_UNAVAILABLE';
    state.errorMessage = backend.reason || 'Local FFmpeg Companion is not available.';
    state.recoveryHint = getErrorRecoveryHint('FFMPEG_UNAVAILABLE');
    onStateChange({ ...state });
    return state;
  }

  const hwEncoder =
    preferHardwareAccel && backend.hardwareEncoders.length > 0
      ? backend.hardwareEncoders[0]
      : '';

  const startMs = Date.now();
  const cleanUrl = backend.url.replace(/\/+$/, '');

  try {
    const reqHeaders: Record<string, string> = {
      'Content-Type': 'application/octet-stream',
      'X-Filename': encodeURIComponent(file.name),
      'X-Action': decision.action,
      'X-Quality': quality,
      'X-Hw-Encoder': hwEncoder,
      'X-Preserve-Subtitles': String(preserveSubtitles)
    };
    if (typeof audioTrackIndex === 'number' && audioTrackIndex >= 0) {
      reqHeaders['X-Audio-Track'] = String(audioTrackIndex);
    }

    const response = await fetch(`${cleanUrl}/convert`, {
      method: 'POST',
      headers: reqHeaders,
      body: file,
      signal
    });

    const headerJobId = response.headers.get('X-Job-Id');
    if (headerJobId) state.jobId = headerJobId;

    if (!response.ok || !response.body) {
      let errCode: ConversionErrorCode = 'UNKNOWN';
      let errMsg = `Conversion request failed (HTTP ${response.status})`;
      try {
        const json = await response.json();
        if (json?.errorCode) errCode = json.errorCode;
        if (json?.error) errMsg = json.error;
      } catch {
        // ignore
      }
      state.status = 'error';
      state.errorCode = errCode;
      state.errorMessage = errMsg;
      state.recoveryHint = getErrorRecoveryHint(errCode);
      onStateChange({ ...state });
      return state;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let completedUrl: string | null = null;
    let completedFilename: string | null = null;
    let completedSize: number | null = null;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(line);
        } catch {
          continue;
        }

        if (msg.event === 'started') {
          state.jobId = String(msg.jobId || '');
          state.status = 'converting';
          state.outputFilename = String(msg.outputFilename || decision.outputFilename);
          onStateChange({ ...state });
        } else if (msg.event === 'progress') {
          state.status = 'converting';
          state.progress = typeof msg.progress === 'number' ? msg.progress : state.progress;
          state.speed = typeof msg.speed === 'string' ? msg.speed : state.speed;
          state.fps = typeof msg.fps === 'number' ? msg.fps : state.fps;
          state.elapsedSec =
            typeof msg.elapsedSec === 'number'
              ? msg.elapsedSec
              : Math.round((Date.now() - startMs) / 1000);
          state.etaSec = typeof msg.etaSec === 'number' ? msg.etaSec : state.etaSec;
          state.usedEncoder = typeof msg.usedEncoder === 'string' ? msg.usedEncoder : state.usedEncoder;
          onStateChange({ ...state });
        } else if (msg.event === 'error') {
          const code = (msg.errorCode as ConversionErrorCode) || 'UNKNOWN';
          state.status = 'error';
          state.errorCode = code;
          state.errorMessage = String(msg.error || 'Conversion failed.');
          state.recoveryHint = getErrorRecoveryHint(code);
          onStateChange({ ...state });
          return state;
        } else if (msg.event === 'cancelled') {
          state.status = 'cancelled';
          state.errorCode = 'CANCELLED';
          state.errorMessage = 'Conversion cancelled.';
          state.recoveryHint = getErrorRecoveryHint('CANCELLED');
          onStateChange({ ...state });
          return state;
        } else if (msg.event === 'completed') {
          completedUrl = String(msg.outputUrl || '');
          completedFilename = String(msg.outputFilename || decision.outputFilename);
          completedSize = typeof msg.outputSize === 'number' ? msg.outputSize : null;
          state.usedEncoder = typeof msg.usedEncoder === 'string' ? msg.usedEncoder : state.usedEncoder;
        }
      }
    }

    if (!completedUrl) {
      state.status = 'error';
      state.errorCode = 'UNKNOWN';
      state.errorMessage = 'Conversion stream ended before producing an output file.';
      state.recoveryHint = getErrorRecoveryHint('UNKNOWN');
      onStateChange({ ...state });
      return state;
    }

    // Validate actual browser playback BEFORE declaring success
    state.status = 'validating';
    state.progress = 99;
    onStateChange({ ...state });

    const validation = await validateConvertedOutput(completedUrl);
    if (!validation.valid) {
      state.status = 'error';
      state.errorCode = 'BROWSER_INCOMPATIBLE';
      state.errorMessage = validation.reason || 'Converted video could not be decoded by the browser.';
      state.recoveryHint = getErrorRecoveryHint('BROWSER_INCOMPATIBLE');
      onStateChange({ ...state });
      return state;
    }

    // Try caching converted output blob if within configured cache limit
    let finalPlaybackUrl = completedUrl;
    if (completedSize && completedSize <= Math.max(50, maxCacheMB) * 1024 * 1024) {
      try {
        const blobRes = await fetch(completedUrl);
        if (blobRes.ok) {
          const blob = await blobRes.blob();
          const saved = await saveConvertedBlobToCache({
            sourceFile: file,
            inspection,
            quality,
            action: decision.action,
            outputBlob: blob,
            outputFilename: completedFilename || decision.outputFilename,
            validation,
            usedEncoder: state.usedEncoder || undefined,
            maxCacheMB
          });
          if (saved.stored) {
            state.cacheKey = saved.cacheKey;
            finalPlaybackUrl = URL.createObjectURL(blob);
          }
        }
      } catch {
        // Non-fatal: still play directly from companion range-stream URL!
      }
    }

    state.status = 'completed';
    state.progress = 100;
    state.outputUrl = finalPlaybackUrl;
    state.outputFilename = completedFilename;
    state.outputSize = completedSize;
    state.validated = true;
    state.validationMessage = `Verified playable output: ${validation.width}×${validation.height} MP4 (${Math.round(validation.duration)}s)`;
    onStateChange({ ...state });
    return state;
  } catch (err) {
    if (signal.aborted) {
      if (state.jobId) {
        fetch(`${cleanUrl}/jobs/${state.jobId}`, { method: 'DELETE' }).catch(() => {});
      }
      state.status = 'cancelled';
      state.errorCode = 'CANCELLED';
      state.errorMessage = 'Conversion cancelled by user.';
      state.recoveryHint = getErrorRecoveryHint('CANCELLED');
    } else {
      state.status = 'error';
      state.errorCode = 'FFMPEG_UNAVAILABLE';
      state.errorMessage = (err as Error)?.message || 'Lost connection to local FFmpeg Companion.';
      state.recoveryHint = getErrorRecoveryHint('FFMPEG_UNAVAILABLE');
    }
    onStateChange({ ...state });
    return state;
  }
}

export function createIdleConversionState(
  inputFormat = 'Unknown',
  outputFormat = 'MP4 (H.264 / AAC)'
): ConversionJobState {
  return {
    jobId: null,
    status: 'idle',
    progress: 0,
    speed: null,
    fps: null,
    elapsedSec: 0,
    etaSec: null,
    inputFormat,
    outputFormat,
    usedEncoder: null,
    errorCode: null,
    errorMessage: null,
    recoveryHint: null,
    outputUrl: null,
    outputFilename: null,
    outputSize: null,
    validated: false,
    validationMessage: null
  };
}
