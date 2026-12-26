export type CompatibilityLevel = 'supported' | 'limited' | 'unsupported' | 'unknown';

export type ProcessingAction =
  | 'play-direct'
  | 'fast-remux'
  | 'audio-transcode'
  | 'video-transcode'
  | 'full-transcode'
  | 'unsupported-audio-only';

export type ProcessingScenario = 'A' | 'B' | 'C' | 'D' | 'E' | 'AUDIO_ONLY';

export type ConversionQuality = 'fast' | 'balanced' | 'high' | 'compact';

export interface VideoStreamInfo {
  trackNumber: number;
  codec: string; // normalized short name e.g. 'H.265 / HEVC', 'H.264 / AVC'
  codecFamily:
    | 'h264'
    | 'hevc'
    | 'av1'
    | 'vp8'
    | 'vp9'
    | 'mpeg4'
    | 'mpeg2'
    | 'mpeg1'
    | 'vc1'
    | 'theora'
    | 'realvideo'
    | 'unknown';
  codecId: string; // raw container ID e.g. 'V_MPEGH/ISO/HEVC' or 'hvc1'
  profile?: string; // e.g. 'Main 10', 'High'
  level?: string; // e.g. '4.1', '5.1'
  width?: number;
  height?: number;
  resolution?: string;
  frameRate?: number;
  bitrate?: number; // bps
  pixelFormat?: string; // e.g. 'yuv420p', 'yuv420p10le'
  bitDepth?: number; // e.g. 8, 10, 12
  aspectRatio?: string;
  language?: string;
  title?: string;
  isDefault?: boolean;
  isForced?: boolean;
  mimeCodecString?: string; // RFC 6381 string for browser probing
  compatibility: CompatibilityLevel;
  compatibilityNote?: string;
}

export interface AudioStreamInfo {
  trackNumber: number;
  codec: string; // normalized name e.g. 'AAC', 'AC-3', 'DTS'
  codecFamily:
    | 'aac'
    | 'mp3'
    | 'ac3'
    | 'eac3'
    | 'dts'
    | 'truehd'
    | 'flac'
    | 'opus'
    | 'vorbis'
    | 'pcm'
    | 'unknown';
  codecId: string;
  language?: string;
  title?: string;
  channels?: number;
  sampleRate?: number;
  bitDepth?: number;
  bitrate?: number; // bps
  isDefault?: boolean;
  isForced?: boolean;
  mimeCodecString?: string;
  compatibility: CompatibilityLevel;
  compatibilityNote?: string;
}

export interface SubtitleStreamInfo {
  trackNumber: number;
  codecId: string;
  format: string; // e.g. 'SRT', 'WebVTT', 'ASS', 'PGS', 'TX3G'
  language?: string;
  title?: string;
  isTextBased: boolean;
  isDefault?: boolean;
  isForced?: boolean;
  canCopyToMp4: boolean;
  preservationNote: string;
}

export interface MediaInspectionResult {
  containerFormat: string; // e.g. 'Matroska (MKV)', 'MP4 (ISOBMFF)', 'WebM', 'MOV', 'AVI'
  containerFamily: 'mkv' | 'webm' | 'mp4' | 'mov' | 'avi' | 'ogg' | 'unknown';
  mimeType: string;
  filename: string;
  fileSize: number;
  duration?: number;
  totalBitrate?: number; // bps
  fingerprint?: string;
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  videoStreams: VideoStreamInfo[];
  audioStreams: AudioStreamInfo[];
  subtitleStreams: SubtitleStreamInfo[];
  isCorrupted?: boolean;
  inspectionWarnings: string[];
  inspectedAt: number;
}

export interface CapabilityCheckResult {
  canPlayType: '' | 'maybe' | 'probably';
  mediaSourceSupported: boolean | null;
  mediaCapabilitiesSupported: boolean | null;
  mediaCapabilitiesSmooth: boolean | null;
  mediaCapabilitiesPowerEfficient: boolean | null;
  probeString: string;
}

export interface BrowserCompatibilityReport {
  overall: CompatibilityLevel;
  container: CompatibilityLevel;
  video: CompatibilityLevel;
  audio: CompatibilityLevel;
  videoProbe?: CapabilityCheckResult;
  audioProbe?: CapabilityCheckResult;
  browserName: string;
  reason: string;
  runtimeVerifiedUnsupported?: boolean;
}

export interface ProcessingDecision {
  scenario: ProcessingScenario;
  action: ProcessingAction;
  title: string;
  summary: string;
  reason: string;
  shouldOfferRemux: boolean;
  shouldOfferTranscode: boolean;
  preservesVideo: boolean;
  preservesAudio: boolean;
  preservesSubtitles: boolean;
  subtitleStrategy: 'copy' | 'convert-mov_text' | 'retain-sidecar' | 'none';
  outputContainer: 'mp4';
  outputExtension: string;
  outputFilename: string;
  videoArgs: string[];
  audioArgs: string[];
  subtitleArgs: string[];
  recommendedCommand: string;
  remuxCommand: string | null;
  estimatedOutputSizeRatio: number; // relative to source file size
  estimatedMinutesNote: string;
  warnings: string[];
  quality: ConversionQuality;
  hardwareEncoder?: string | null;
}

export type PlaybackBackendType =
  | 'native'
  | 'remux'
  | 'webcodecs'
  | 'software-transcode'
  | 'companion';

export interface WebCodecsProbeReport {
  apiAvailable: boolean;
  videoDecoderSupported: boolean | null;
  audioDecoderSupported: boolean | null;
  hardwareAccelerated: boolean | null;
  note: string;
}

export interface ConversionBackendInfo {
  type: 'companion' | 'native-messaging' | 'none';
  url: string;
  available: boolean;
  ffmpegVersion?: string;
  ffprobeAvailable?: boolean;
  hardwareEncoders: string[]; // e.g. ['h264_nvenc', 'h264_vaapi']
  platform?: string;
  checkedAt: number;
  reason?: string;
}

export type ConversionStatus =
  | 'idle'
  | 'probing'
  | 'converting'
  | 'validating'
  | 'completed'
  | 'error'
  | 'cancelled';

export type ConversionErrorCode =
  | 'FFMPEG_UNAVAILABLE'
  | 'UNSUPPORTED_ENCODER'
  | 'OUT_OF_MEMORY'
  | 'DISK_FULL'
  | 'CANCELLED'
  | 'CORRUPTED_MEDIA'
  | 'INVALID_STREAM'
  | 'MISSING_AUDIO'
  | 'UNSUPPORTED_PIX_FMT'
  | 'BROWSER_INCOMPATIBLE'
  | 'TIMEOUT'
  | 'UNKNOWN';

export interface ConversionJobState {
  jobId: string | null;
  status: ConversionStatus;
  progress: number; // 0..100
  speed: string | null; // e.g. '3.42x'
  fps: number | null;
  elapsedSec: number;
  etaSec: number | null;
  inputFormat: string;
  outputFormat: string;
  usedEncoder: string | null;
  errorCode: ConversionErrorCode | null;
  errorMessage: string | null;
  recoveryHint: string | null;
  outputUrl: string | null;
  outputFilename: string | null;
  outputSize: number | null;
  validated: boolean;
  validationMessage: string | null;
  fromCache?: boolean;
  cacheKey?: string;
}

export interface ConversionCacheRecord {
  cacheKey: string;
  sourceFingerprint: string;
  sourceFilename: string;
  sourceSize: number;
  sourceLastModified: number;
  quality: ConversionQuality;
  action: ProcessingAction;
  outputFilename: string;
  outputMimeType: string;
  outputSize: number;
  duration?: number;
  width?: number;
  height?: number;
  usedEncoder?: string;
  blobStored: boolean;
  blob?: Blob;
  validatedAt: number;
  lastAccessedAt: number;
}
