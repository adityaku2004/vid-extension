import {
  BrowserCompatibilityReport,
  ConversionBackendInfo,
  ConversionQuality,
  MediaInspectionResult,
  PlaybackBackendType,
  ProcessingDecision,
  WebCodecsProbeReport
} from '../types/codec';
import { SubtitleTrack } from '../types';
import { buildProcessingDecision, evaluateBrowserCompatibility } from './codecCompatibility';
import { inspectMediaFile } from './codecInspector';
import { DEFAULT_COMPANION_URL, probeConversionBackend } from './conversionEngine';
import { parseSRT } from './srtParser';
import { parseASSWithStyles } from './assParser';
import { parseVTT } from './vttParser';
import { generateId } from './fileHelpers';

/**
 * Probes WebCodecs API (VideoDecoder / AudioDecoder) honestly for the exact inspected codec.
 * Never assumes Firefox provides an HEVC decoder via WebCodecs.
 */
export async function probeWebCodecsSupport(
  inspection: MediaInspectionResult
): Promise<WebCodecsProbeReport> {
  const hasVideoDecoder =
    typeof window !== 'undefined' &&
    'VideoDecoder' in window &&
    typeof (window as unknown as { VideoDecoder?: { isConfigSupported?: unknown } }).VideoDecoder
      ?.isConfigSupported === 'function';
  const hasAudioDecoder =
    typeof window !== 'undefined' &&
    'AudioDecoder' in window &&
    typeof (window as unknown as { AudioDecoder?: { isConfigSupported?: unknown } }).AudioDecoder
      ?.isConfigSupported === 'function';

  if (!hasVideoDecoder && !hasAudioDecoder) {
    return {
      apiAvailable: false,
      videoDecoderSupported: null,
      audioDecoderSupported: null,
      hardwareAccelerated: null,
      note: 'WebCodecs API is unavailable in this browser context.'
    };
  }

  let videoSupported: boolean | null = null;
  let audioSupported: boolean | null = null;
  let hwAccel: boolean | null = null;

  const v = inspection.videoStreams[0];
  if (hasVideoDecoder && v?.mimeCodecString) {
    try {
      const res = await (window as unknown as {
        VideoDecoder: {
          isConfigSupported: (cfg: Record<string, unknown>) => Promise<{ supported?: boolean }>;
        };
      }).VideoDecoder.isConfigSupported({
        codec: v.mimeCodecString,
        codedWidth: v.width || 1920,
        codedHeight: v.height || 1080,
        hardwareAcceleration: 'prefer-hardware'
      });
      videoSupported = Boolean(res.supported);
      hwAccel = videoSupported ? true : null;

      if (!videoSupported) {
        const swRes = await (window as unknown as {
          VideoDecoder: {
            isConfigSupported: (cfg: Record<string, unknown>) => Promise<{ supported?: boolean }>;
          };
        }).VideoDecoder.isConfigSupported({
          codec: v.mimeCodecString,
          codedWidth: v.width || 1920,
          codedHeight: v.height || 1080,
          hardwareAcceleration: 'prefer-software'
        });
        videoSupported = Boolean(swRes.supported);
        if (videoSupported) hwAccel = false;
      }
    } catch {
      videoSupported = false;
    }
  }

  const a = inspection.audioStreams[0];
  if (hasAudioDecoder && a?.mimeCodecString) {
    try {
      const res = await (window as unknown as {
        AudioDecoder: {
          isConfigSupported: (cfg: Record<string, unknown>) => Promise<{ supported?: boolean }>;
        };
      }).AudioDecoder.isConfigSupported({
        codec: a.mimeCodecString,
        sampleRate: a.sampleRate || 48000,
        numberOfChannels: a.channels || 2
      });
      audioSupported = Boolean(res.supported);
    } catch {
      audioSupported = false;
    }
  }

  const note =
    videoSupported === true
      ? `WebCodecs reports ${hwAccel ? 'hardware' : 'software'} decode support for ${v?.codec || 'video'}.`
      : v?.codecFamily === 'hevc'
        ? `WebCodecs in this browser cannot decode ${v.codec}. Use the local FFmpeg companion to transcode to H.264.`
        : 'WebCodecs does not provide a decoder for this stream in the current browser.';

  return {
    apiAvailable: true,
    videoDecoderSupported: videoSupported,
    audioDecoderSupported: audioSupported,
    hardwareAccelerated: hwAccel,
    note
  };
}

export interface PlaybackStrategyPlan {
  inspection: MediaInspectionResult;
  compatibility: BrowserCompatibilityReport;
  decision: ProcessingDecision;
  webCodecs: WebCodecsProbeReport;
  backend: PlaybackBackendType;
  backendLabel: string;
  requiresUserAction: boolean;
  canSoftwareDecodeInBrowser: boolean;
}

export function describePlaybackBackend(backend: PlaybackBackendType): string {
  switch (backend) {
    case 'native':
      return 'Native Browser Engine';
    case 'remux':
      return 'Lossless Container Remux (MP4)';
    case 'webcodecs':
      return 'Browser WebCodecs Decoder';
    case 'software-transcode':
      return 'FFmpeg Software Transcode (libx264)';
    case 'companion':
      return 'Local FFmpeg Companion';
  }
}

/**
 * Selects the highest-priority valid playback backend according to:
 *  1. Native browser playback
 *  2. Lossless container remux (only when codecs are already compatible)
 *  3. Browser software decoding (only when WebCodecs genuinely supports the stream)
 *  4. Local FFmpeg companion (hardware or libx264 software transcoding)
 */
export function selectOptimalPlaybackBackend(
  decision: ProcessingDecision,
  webCodecs: WebCodecsProbeReport,
  companionAvailable: boolean
): PlaybackBackendType {
  if (decision.action === 'play-direct') {
    return 'native';
  }
  if (decision.action === 'fast-remux') {
    return 'remux';
  }
  if (
    decision.action === 'video-transcode' &&
    webCodecs.apiAvailable &&
    webCodecs.videoDecoderSupported === true
  ) {
    return 'webcodecs';
  }
  if (companionAvailable) {
    return 'companion';
  }
  return 'software-transcode';
}

/**
 * End-to-end analysis entrypoint for any local media file (MKV, WebM, MP4, MOV, AVI, Ogg).
 */
export async function analyzeMediaPlayback(
  file: File,
  options?: {
    quality?: ConversionQuality;
    companionUrl?: string;
    probeCompanion?: boolean;
  }
): Promise<{ plan: PlaybackStrategyPlan; companionInfo: ConversionBackendInfo | null }> {
  const inspection = await inspectMediaFile(file);
  const compatibility = await evaluateBrowserCompatibility(inspection);
  const webCodecs = await probeWebCodecsSupport(inspection);

  let companionInfo: ConversionBackendInfo | null = null;
  if (options?.probeCompanion || compatibility.overall !== 'supported') {
    companionInfo = await probeConversionBackend(options?.companionUrl || DEFAULT_COMPANION_URL);
  }

  const hwEncoder =
    companionInfo?.available && companionInfo.hardwareEncoders.length > 0
      ? companionInfo.hardwareEncoders[0]
      : null;

  const decision = buildProcessingDecision(inspection, compatibility, {
    quality: options?.quality || 'balanced',
    hardwareEncoder: hwEncoder
  });

  const backend = selectOptimalPlaybackBackend(
    decision,
    webCodecs,
    Boolean(companionInfo?.available)
  );

  return {
    plan: {
      inspection,
      compatibility,
      decision,
      webCodecs,
      backend,
      backendLabel: describePlaybackBackend(backend),
      requiresUserAction: decision.action !== 'play-direct',
      canSoftwareDecodeInBrowser: webCodecs.videoDecoderSupported === true
    },
    companionInfo
  };
}

/**
 * Uses the optional local FFmpeg Companion to extract ALL embedded text subtitle tracks
 * from large MKV files where cues live past the browser's 32MB scan window.
 */
export async function extractSubtitlesViaCompanion(
  file: File,
  companionUrl: string = DEFAULT_COMPANION_URL
): Promise<SubtitleTrack[]> {
  const cleanUrl = companionUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanUrl}/extract-subtitles`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'X-Filename': encodeURIComponent(file.name)
    },
    body: file
  });
  if (!res.ok) {
    throw new Error(`Subtitle extraction failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  if (!Array.isArray(data?.tracks)) return [];

  const results: SubtitleTrack[] = [];
  for (const t of data.tracks) {
    const content = typeof t.content === 'string' ? t.content : '';
    if (!content) continue;
    const fmt = String(t.format || 'SRT').toUpperCase();
    let cues = [];
    if (fmt === 'ASS' || fmt === 'SSA') {
      cues = parseASSWithStyles(content).cues;
    } else if (fmt === 'WEBVTT' || fmt === 'VTT') {
      cues = parseVTT(content);
    } else {
      cues = parseSRT(content);
    }
    if (cues.length === 0) continue;

    const flags = [t.isDefault ? 'Default' : '', t.isForced ? 'Forced' : '']
      .filter(Boolean)
      .join(', ');
    const baseLabel = t.title || `${String(t.language || 'und').toUpperCase()} Track ${t.index + 1}`;
    results.push({
      id: `ff-sub-${t.index}-${generateId()}`,
      label: `${baseLabel}${flags ? ` (${flags})` : ''} [${fmt}]`,
      language: String(t.language || 'und'),
      format: fmt === 'ASS' || fmt === 'SSA' ? fmt : fmt === 'WEBVTT' || fmt === 'VTT' ? 'WebVTT' : 'SRT',
      trackNumber: Number(t.trackNumber ?? t.index),
      isDefault: Boolean(t.isDefault),
      isForced: Boolean(t.isForced),
      isCustom: false,
      cues
    });
  }
  return results;
}
