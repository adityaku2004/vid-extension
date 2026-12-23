import {
  LibraryVideoRecord,
  LibraryCollection,
  LibraryPreferences,
  LibraryExportBundle,
  DuplicateMatch,
  ThumbnailQuality
} from '../types/library';
import { LibraryFolder } from '../browser/types';
import { isMkvContainer } from './mkvSubtitleParser';
import { inspectAndDiagnoseMkv } from './mkvDiagnostics';
import { getFileExtension, isVideoFile } from './fileHelpers';

const METADATA_TIMEOUT_MS = 6000;
const THUMB_TIMEOUT_MS = 6000;
const FINGERPRINT_SLICE_BYTES = 64 * 1024; // 64 KB head + 64 KB tail

const THUMB_QUALITY_PRESETS: Record<
  ThumbnailQuality,
  { maxW: number; maxH: number; jpegQuality: number }
> = {
  low: { maxW: 320, maxH: 180, jpegQuality: 0.68 },
  medium: { maxW: 480, maxH: 270, jpegQuality: 0.8 },
  high: { maxW: 640, maxH: 360, jpegQuality: 0.88 }
};

/**
 * Formats resolution width x height cleanly (e.g. "1920×1080")
 */
export function formatResolution(width?: number, height?: number): string | undefined {
  if (!width || !height || width <= 0 || height <= 0) return undefined;
  return `${Math.round(width)}×${Math.round(height)}`;
}

/**
 * Returns a short resolution tier label (4K / 1080p / 720p / SD)
 */
export function getResolutionTier(width?: number, height?: number): '4k' | '1080p' | '720p' | 'sd' | null {
  if (!width && !height) return null;
  const maxDim = Math.max(width || 0, height || 0);
  const minDim = Math.min(width || maxDim, height || maxDim);
  if (maxDim >= 3800 || minDim >= 2000) return '4k';
  if (maxDim >= 1900 || minDim >= 1000) return '1080p';
  if (maxDim >= 1200 || minDim >= 700) return '720p';
  return 'sd';
}

/**
 * Formats bitrate in bps into human-readable string (Kbps / Mbps)
 */
export function formatBitrate(bps?: number): string {
  if (!bps || !isFinite(bps) || bps <= 0) return 'Unknown';
  if (bps >= 1_000_000) {
    return `${(bps / 1_000_000).toFixed(1)} Mbps`;
  }
  return `${Math.round(bps / 1000)} Kbps`;
}

/**
 * Fast non-blocking partial file fingerprint using file size + first 64KB + last 64KB.
 * Safe for multi-GB 4K videos — never reads the entire file into memory.
 */
export async function computeFileFingerprint(file: File): Promise<string> {
  try {
    let h1 = 0xdeadbeef ^ file.size;
    let h2 = 0x41c6ce57 ^ file.size;

    const hashChunk = (bytes: Uint8Array) => {
      // Sample every 16 bytes for huge speed while preserving uniqueness
      const step = bytes.length > 8192 ? 4 : 1;
      for (let i = 0; i < bytes.length; i += step) {
        const ch = bytes[i];
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
      }
    };

    const headBlob = file.slice(0, Math.min(FINGERPRINT_SLICE_BYTES, file.size));
    hashChunk(new Uint8Array(await headBlob.arrayBuffer()));

    if (file.size > FINGERPRINT_SLICE_BYTES) {
      const tailStart = Math.max(FINGERPRINT_SLICE_BYTES, file.size - FINGERPRINT_SLICE_BYTES);
      const tailBlob = file.slice(tailStart, file.size);
      hashChunk(new Uint8Array(await tailBlob.arrayBuffer()));
    }

    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);

    return `${file.size.toString(16)}-${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0)
      .toString(16)
      .padStart(8, '0')}`;
  } catch {
    return `${file.size.toString(16)}-${file.lastModified.toString(16)}`;
  }
}

export interface ExtractedVideoMetadata {
  duration?: number;
  width?: number;
  height?: number;
  resolution?: string;
  videoCodec?: string;
  audioCodec?: string;
  bitrate?: number;
  hasUnsupportedVideoCodec?: boolean;
  isAudioOnly?: boolean;
  mimeType?: string;
}

/**
 * Safely probes video metadata via existing MKV inspector + offscreen <video>.
 * Never invents fields that cannot be read.
 */
export async function extractVideoMetadata(
  source: File | string,
  options?: { fileSize?: number; filename?: string }
): Promise<ExtractedVideoMetadata> {
  const result: ExtractedVideoMetadata = {};
  let tempUrl: string | null = null;
  let videoUrl: string;

  if (typeof source === 'string') {
    videoUrl = source;
  } else {
    result.mimeType = source.type || undefined;
    // Reuse existing MKV container inspection for Matroska codec/dimension diagnostics
    try {
      const isMkv = await isMkvContainer(source);
      if (isMkv) {
        const info = await inspectAndDiagnoseMkv(source, source.name);
        result.mimeType = 'video/x-matroska';
        if (info.videoCodecName) result.videoCodec = info.videoCodecName;
        if (info.audioCodecName) result.audioCodec = info.audioCodecName;
        if (info.videoTrack?.pixelWidth && info.videoTrack?.pixelHeight) {
          result.width = info.videoTrack.pixelWidth;
          result.height = info.videoTrack.pixelHeight;
          result.resolution = formatResolution(result.width, result.height);
        }
        result.hasUnsupportedVideoCodec = !info.isBrowserCompatibleVideo;
        result.isAudioOnly = info.isAudioOnlyPlayable || !info.hasVideoTrack;
      }
    } catch {
      // Non-fatal MKV inspection failure
    }

    tempUrl = URL.createObjectURL(source);
    videoUrl = tempUrl;
  }

  // Probe via isolated muted offscreen <video>
  const mediaProbe = await new Promise<{
    duration?: number;
    width?: number;
    height?: number;
  }>((resolve) => {
    const video = document.createElement('video');
    let settled = false;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('error', onErr);
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // Ignore teardown errors
      }
    };

    const finish = (data: { duration?: number; width?: number; height?: number }) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(data);
    };

    const timer = setTimeout(() => finish({}), METADATA_TIMEOUT_MS);

    const onLoaded = () => {
      finish({
        duration:
          isFinite(video.duration) && video.duration > 0 ? video.duration : undefined,
        width: video.videoWidth > 0 ? video.videoWidth : undefined,
        height: video.videoHeight > 0 ? video.videoHeight : undefined
      });
    };

    const onErr = () => finish({});

    video.muted = true;
    video.volume = 0;
    video.playsInline = true;
    video.preload = 'metadata';
    if (/^https?:\/\//i.test(videoUrl)) {
      video.crossOrigin = 'anonymous';
    }
    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('error', onErr);
    video.src = videoUrl;
    video.load();
  });

  if (tempUrl) {
    URL.revokeObjectURL(tempUrl);
  }

  if (mediaProbe.duration) {
    result.duration = mediaProbe.duration;
  }
  if (!result.width && mediaProbe.width) {
    result.width = mediaProbe.width;
  }
  if (!result.height && mediaProbe.height) {
    result.height = mediaProbe.height;
  }
  if (result.width && result.height) {
    result.resolution = formatResolution(result.width, result.height);
  }

  const sizeBytes = typeof source === 'string' ? options?.fileSize : source.size;
  if (sizeBytes && sizeBytes > 0 && result.duration && result.duration > 0) {
    result.bitrate = Math.round((sizeBytes * 8) / result.duration);
  }

  if (!result.mimeType && options?.filename) {
    const ext = getFileExtension(options.filename);
    if (ext) result.mimeType = `video/${ext}`;
  }

  return result;
}

/**
 * Estimates average brightness of a drawn canvas frame (0..255) to avoid black fade-in posters.
 */
function estimateCanvasBrightness(ctx: CanvasRenderingContext2D, w: number, h: number): number {
  try {
    const sampleW = Math.min(w, 64);
    const sampleH = Math.min(h, 36);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let total = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 16) {
      total += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
      count += 1;
    }
    return count > 0 ? total / count : 0;
  } catch {
    return 128; // Cannot inspect (assume OK)
  }
}

/**
 * Generates a representative poster thumbnail from a video without interrupting active playback.
 * Probes multiple timestamps (~22%, ~38%, ~12%, ~5%) to avoid black fade-in frames.
 */
export async function generateVideoThumbnail(
  source: File | string,
  durationHint?: number,
  seedOffset = 0,
  quality: ThumbnailQuality = 'medium'
): Promise<{ dataUrl: string; width?: number; height?: number; duration?: number } | null> {
  const preset = THUMB_QUALITY_PRESETS[quality] || THUMB_QUALITY_PRESETS.medium;
  let tempUrl: string | null = null;
  const videoUrl =
    typeof source === 'string' ? source : (tempUrl = URL.createObjectURL(source));

  const video = document.createElement('video');
  video.muted = true;
  video.volume = 0;
  video.playsInline = true;
  video.preload = 'metadata';
  if (/^https?:\/\//i.test(videoUrl)) {
    video.crossOrigin = 'anonymous';
  }

  const cleanup = () => {
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // Ignore teardown errors
    }
    if (tempUrl) {
      URL.revokeObjectURL(tempUrl);
      tempUrl = null;
    }
  };

  try {
    const metaOk = await new Promise<boolean>((resolve) => {
      let done = false;
      const finish = (ok: boolean) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onErr);
        resolve(ok);
      };
      const timer = setTimeout(() => finish(false), THUMB_TIMEOUT_MS);
      const onLoaded = () => finish(video.videoWidth > 0 && video.videoHeight > 0);
      const onErr = () => finish(false);
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onErr);
      video.src = videoUrl;
      video.load();
    });

    if (!metaOk || video.videoWidth <= 0 || video.videoHeight <= 0) {
      return null;
    }

    const totalDuration =
      isFinite(video.duration) && video.duration > 0
        ? video.duration
        : durationHint && durationHint > 0
          ? durationHint
          : 0;

    // Candidate probe percentages rotated by seedOffset so regenerating picks a fresh angle
    const baseRatios = [0.22, 0.38, 0.12, 0.55, 0.05];
    const startIdx = Math.abs(seedOffset) % baseRatios.length;
    const probeRatios = [
      ...baseRatios.slice(startIdx),
      ...baseRatios.slice(0, startIdx)
    ];

    const canvas = document.createElement('canvas');
    const scale = Math.min(1, preset.maxW / video.videoWidth, preset.maxH / video.videoHeight);
    const drawW = Math.max(1, Math.round(video.videoWidth * scale));
    const drawH = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.width = drawW;
    canvas.height = drawH;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return null;

    let bestDataUrl: string | null = null;
    let bestBrightness = -1;

    const attempts = totalDuration > 2 ? probeRatios.slice(0, 3) : [0];
    for (const ratio of attempts) {
      const targetTime =
        totalDuration > 0
          ? Math.max(0, Math.min(Math.max(0, totalDuration - 0.15), totalDuration * ratio))
          : 0;

      const seekOk = await new Promise<boolean>((resolve) => {
        let done = false;
        const finish = (ok: boolean) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          video.removeEventListener('seeked', onSeeked);
          video.removeEventListener('error', onErr);
          resolve(ok);
        };
        const timer = setTimeout(() => finish(false), THUMB_TIMEOUT_MS);
        const onSeeked = () => finish(video.readyState >= 2);
        const onErr = () => finish(false);
        video.addEventListener('seeked', onSeeked);
        video.addEventListener('error', onErr);
        try {
          if (Math.abs(video.currentTime - targetTime) < 0.05 && video.readyState >= 2) {
            finish(true);
          } else {
            video.currentTime = targetTime;
          }
        } catch {
          finish(false);
        }
      });

      if (!seekOk) continue;

      try {
        ctx.drawImage(video, 0, 0, drawW, drawH);
        const brightness = estimateCanvasBrightness(ctx, drawW, drawH);
        const dataUrl = canvas.toDataURL('image/jpeg', preset.jpegQuality);
        if (brightness > bestBrightness) {
          bestBrightness = brightness;
          bestDataUrl = dataUrl;
        }
        // Good exposed frame found — stop probing early
        if (brightness >= 22 && brightness <= 240) {
          break;
        }
      } catch {
        // SecurityError on CORS-tainted canvas
        return null;
      }
    }

    canvas.width = 0;
    canvas.height = 0;

    if (!bestDataUrl) return null;
    return {
      dataUrl: bestDataUrl,
      width: video.videoWidth,
      height: video.videoHeight,
      duration: totalDuration > 0 ? totalDuration : undefined
    };
  } finally {
    cleanup();
  }
}

/**
 * Multi-signal duplicate detector (fingerprint, size+duration, filename+size, online URL).
 * Never relies exclusively on filenames.
 */
export function detectDuplicateVideo(
  candidate: {
    originalFilename: string;
    fileSize?: number;
    duration?: number;
    fingerprint?: string;
    sourceUrl?: string;
    sourceType: 'local' | 'online';
  },
  existingVideos: LibraryVideoRecord[]
): DuplicateMatch | null {
  for (const existing of existingVideos) {
    // 1. Online URL exact match
    if (
      candidate.sourceType === 'online' &&
      existing.sourceType === 'online' &&
      candidate.sourceUrl &&
      existing.sourceUrl &&
      candidate.sourceUrl.trim() === existing.sourceUrl.trim()
    ) {
      return {
        incoming: { ...candidate, title: candidate.originalFilename },
        existing,
        reason: 'Same online video URL'
      };
    }

    // 2. Exact content fingerprint match (works even if renamed!)
    if (candidate.fingerprint && existing.fingerprint && candidate.fingerprint === existing.fingerprint) {
      return {
        incoming: { ...candidate, title: candidate.originalFilename },
        existing,
        reason: 'Identical file fingerprint (same content)'
      };
    }

    // 3. Same file size + close duration (within 1.5s)
    if (
      candidate.fileSize &&
      existing.fileSize &&
      candidate.fileSize === existing.fileSize &&
      candidate.duration &&
      existing.duration &&
      Math.abs(candidate.duration - existing.duration) <= 1.5
    ) {
      return {
        incoming: { ...candidate, title: candidate.originalFilename },
        existing,
        reason: 'Same file size and duration'
      };
    }

    // 4. Same filename + same file size
    if (
      candidate.fileSize &&
      existing.fileSize &&
      candidate.fileSize === existing.fileSize &&
      candidate.originalFilename.toLowerCase() === existing.originalFilename.toLowerCase()
    ) {
      return {
        incoming: { ...candidate, title: candidate.originalFilename },
        existing,
        reason: 'Same filename and file size'
      };
    }
  }

  return null;
}

export interface ScannedFileEntry {
  file: File;
  handle?: any;
  relativePath: string; // e.g. "Movies/Sci-Fi/clip.mp4"
  folderPath: string; // e.g. "Movies/Sci-Fi"
}

/**
 * Recursively scans a FileSystemDirectoryHandle with cancellation and progress reporting.
 */
export async function scanDirectoryHandle(
  dirHandle: any,
  onProgress: (info: { scannedCount: number; currentFile: string }) => void,
  signal: AbortSignal,
  maxDepth = 5
): Promise<ScannedFileEntry[]> {
  const results: ScannedFileEntry[] = [];
  let scannedCount = 0;

  const walk = async (handle: any, currentPath: string, depth: number) => {
    if (signal.aborted || depth > maxDepth) return;
    try {
      for await (const entry of handle.values()) {
        if (signal.aborted) return;
        if (entry.kind === 'file') {
          scannedCount += 1;
          onProgress({ scannedCount, currentFile: entry.name });
          try {
            const file: File = await entry.getFile();
            if (isVideoFile(file)) {
              results.push({
                file,
                handle: entry,
                relativePath: currentPath ? `${currentPath}/${entry.name}` : entry.name,
                folderPath: currentPath
              });
            }
          } catch {
            // Skip unreadable file without crashing the scan
          }
          // Yield periodically to keep UI responsive
          if (scannedCount % 12 === 0) {
            await new Promise((r) => setTimeout(r, 0));
          }
        } else if (entry.kind === 'directory' && depth < maxDepth) {
          const nextPath = currentPath ? `${currentPath}/${entry.name}` : entry.name;
          await walk(entry, nextPath, depth + 1);
        }
      }
    } catch {
      // Permission or unreadable subdirectory — skip gracefully
    }
  };

  await walk(dirHandle, dirHandle.name || 'Folder', 0);
  return results;
}

/**
 * Reads an image File uploaded by the user and resizes it cleanly into a poster or backdrop JPEG data URL.
 */
export async function resizeArtworkImageFile(
  file: File,
  kind: 'poster' | 'backdrop' = 'poster'
): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Invalid image file'));
      el.src = objectUrl;
    });

    const maxW = kind === 'backdrop' ? 1280 : 600;
    const maxH = kind === 'backdrop' ? 720 : 900;
    const scale = Math.min(1, maxW / img.width, maxH / img.height);
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, w, h);
    const dataUrl = canvas.toDataURL('image/jpeg', kind === 'backdrop' ? 0.82 : 0.84);
    canvas.width = 0;
    canvas.height = 0;
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function resizePosterImageFile(file: File): Promise<string> {
  return resizeArtworkImageFile(file, 'poster');
}

/**
 * Builds a portable JSON backup bundle (never includes original video files).
 */
export function buildLibraryExportBundle(
  videos: LibraryVideoRecord[],
  collections: LibraryCollection[],
  folders: LibraryFolder[],
  preferences: LibraryPreferences,
  thumbnails?: Record<string, string>,
  extras?: {
    tvShows?: LibraryExportBundle['tvShows'];
    playlists?: LibraryExportBundle['playlists'];
  }
): LibraryExportBundle {
  return {
    version: 2,
    exportedAt: Date.now(),
    app: 'Cine Media Player',
    includesThumbnails: Boolean(thumbnails && Object.keys(thumbnails).length > 0),
    videos: videos.map(({ fileHandle: _handle, ...rest }) => rest),
    tvShows: extras?.tvShows || [],
    collections,
    playlists: extras?.playlists || [],
    folders: folders.map(({ handle: _handle, ...rest }) => ({
      id: rest.id,
      name: rest.name,
      path: rest.path,
      parentId: rest.parentId,
      dateAdded: rest.dateAdded,
      lastScanned: rest.lastScanned,
      fileCount: rest.fileCount
    })),
    preferences,
    ...(thumbnails ? { thumbnails } : {})
  };
}

/**
 * Parses and validates an imported library JSON backup file (supports v1 and v2 backups).
 */
export function parseLibraryImportJson(text: string): LibraryExportBundle {
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON backup file');
  }
  if (!Array.isArray(parsed.videos)) {
    throw new Error('Backup file is missing a videos list');
  }
  return {
    version: 2,
    exportedAt: Number(parsed.exportedAt) || Date.now(),
    app: 'Cine Media Player',
    includesThumbnails: Boolean(parsed.includesThumbnails && parsed.thumbnails),
    videos: parsed.videos,
    tvShows: Array.isArray(parsed.tvShows) ? parsed.tvShows : [],
    collections: Array.isArray(parsed.collections) ? parsed.collections : [],
    playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
    folders: Array.isArray(parsed.folders) ? parsed.folders : [],
    preferences: parsed.preferences,
    thumbnails: parsed.thumbnails && typeof parsed.thumbnails === 'object' ? parsed.thumbnails : undefined
  };
}

