import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '../Common/Modal';
import {
  Wrench,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Copy,
  Check,
  Video,
  Volume2,
  Subtitles,
  Sparkles,
  Layers,
  Cpu,
  RefreshCw,
  FolderOpen,
  HardDrive,
  Trash2,
  Loader2,
  X,
  RotateCcw,
  Zap,
  ShieldCheck
} from 'lucide-react';
import {
  PlaylistItem,
  ConversionBackendInfo,
  ConversionJobState,
  ConversionQuality,
  CompatibilityLevel
} from '../../types';
import { formatFileSize } from '../../utils/fileHelpers';
import { formatBitrate } from '../../utils/libraryMetadata';
import {
  formatDecisionActionLabel,
  getQualityPresets,
  buildProcessingDecision
} from '../../utils/codecCompatibility';
import { indexedDBManager } from '../../browser/indexedDB';

interface CodecDiagnosticModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentVideo: PlaylistItem | null;
  backendInfo: ConversionBackendInfo | null;
  conversionJob: ConversionJobState | null;
  quality: ConversionQuality;
  preferHardwareAccel: boolean;
  cacheLimitMB: number;
  companionUrl: string;
  onChangeQuality: (q: ConversionQuality) => void;
  onToggleHardwareAccel: (enabled: boolean) => void;
  onChangeCompanionUrl: (url: string) => void;
  onRefreshBackend: () => void;
  onStartConversion: (options?: { forceAction?: 'fast-remux' | 'video-transcode' | 'full-transcode' | 'audio-transcode'; preserveSubtitles?: boolean }) => void;
  onCancelConversion: () => void;
  onLoadConvertedFile: (file: File) => void;
  onPlayOriginal?: () => void;
  onShowToast?: (msg: string) => void;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function CompatibilityBadge({ level }: { level: CompatibilityLevel }) {
  if (level === 'supported') {
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1 whitespace-nowrap">
        <CheckCircle2 className="w-3 h-3" />
        Supported
      </span>
    );
  }
  if (level === 'limited') {
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1 whitespace-nowrap">
        <AlertTriangle className="w-3 h-3" />
        Limited
      </span>
    );
  }
  if (level === 'unsupported') {
    return (
      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-500/20 text-red-300 border border-red-500/30 inline-flex items-center gap-1 whitespace-nowrap">
        <XCircle className="w-3 h-3" />
        Unsupported
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-white/10 text-gray-300 border border-white/15 inline-flex items-center gap-1 whitespace-nowrap">
      <HelpCircle className="w-3 h-3" />
      Unknown
    </span>
  );
}

export const CodecDiagnosticModal: React.FC<CodecDiagnosticModalProps> = ({
  isOpen,
  onClose,
  currentVideo,
  backendInfo,
  conversionJob,
  quality,
  preferHardwareAccel,
  cacheLimitMB,
  companionUrl,
  onChangeQuality,
  onToggleHardwareAccel,
  onChangeCompanionUrl,
  onRefreshBackend,
  onStartConversion,
  onCancelConversion,
  onLoadConvertedFile,
  onPlayOriginal,
  onShowToast
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [preserveSubtitles, setPreserveSubtitles] = useState(true);
  const [cacheStats, setCacheStats] = useState<{ count: number; totalBytes: number }>({
    count: 0,
    totalBytes: 0
  });
  const [urlDraft, setUrlDraft] = useState(companionUrl);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUrlDraft(companionUrl);
  }, [companionUrl]);

  useEffect(() => {
    if (isOpen) {
      indexedDBManager.getConversionCacheStats().then(setCacheStats);
    }
  }, [isOpen, conversionJob?.status]);

  const metadata = currentVideo?.metadata;
  const inspection = metadata?.inspection;
  const compatibility = metadata?.compatibility;
  const hwEncoder =
    preferHardwareAccel && backendInfo?.available && backendInfo.hardwareEncoders.length > 0
      ? backendInfo.hardwareEncoders[0]
      : null;

  const decision =
    inspection && compatibility
      ? buildProcessingDecision(inspection, compatibility, {
          quality,
          hardwareEncoder: hwEncoder,
          preserveSubtitles
        })
      : metadata?.decision || null;

  const videoStream = inspection?.videoStreams[0];
  const audioStreams = inspection?.audioStreams || [];
  const subtitleStreams = inspection?.subtitleStreams || [];
  const qualityPresets = getQualityPresets();

  const isConverting =
    conversionJob?.status === 'probing' ||
    conversionJob?.status === 'converting' ||
    conversionJob?.status === 'validating';

  const copyText = (text: string, key: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    onShowToast?.(`${label} copied to clipboard`);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  const handleClearCache = async () => {
    await indexedDBManager.clearConversionCache();
    setCacheStats({ count: 0, totalBytes: 0 });
    onShowToast?.('Conversion cache cleared');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Codec Compatibility & Conversion Studio"
      subtitle={
        metadata?.filename
          ? `${metadata.filename}${inspection ? ` · ${inspection.containerFormat}` : ''}`
          : 'Inspect streams, browser capabilities, and convert incompatible video codecs'
      }
      icon={<Wrench className="w-5 h-5 text-cyan-400" />}
      maxWidth="max-w-3xl"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,.mp4,.webm,.mov,.m4v"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onLoadConvertedFile(f);
          e.target.value = '';
        }}
      />

      <div className="space-y-5 text-sm">
        {/* Playing Converted Copy Banner */}
        {metadata?.convertedFromOriginal && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-emerald-200">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold text-emerald-300">
                  Playing Browser-Compatible Converted Copy
                </div>
                <div className="text-[11px] text-emerald-200/80">
                  Original file preserved intact{metadata.usedConversionEncoder ? ` · Encoder: ${metadata.usedConversionEncoder}` : ''}
                </div>
              </div>
            </div>
            {onPlayOriginal && (
              <button
                type="button"
                onClick={onPlayOriginal}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Play Original</span>
              </button>
            )}
          </div>
        )}

        {/* Smart Decision Banner */}
        {decision && !metadata?.convertedFromOriginal && (
          <div
            className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
              decision.scenario === 'E'
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : decision.scenario === 'B'
                  ? 'bg-cyan-500/10 border-cyan-500/30'
                  : 'bg-amber-500/10 border-amber-500/30'
            }`}
          >
            <div
              className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                decision.scenario === 'E'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : decision.scenario === 'B'
                    ? 'bg-cyan-500/20 text-cyan-400'
                    : 'bg-amber-500/20 text-amber-400'
              }`}
            >
              {decision.scenario === 'E' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : decision.scenario === 'B' ? (
                <Zap className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div className="space-y-1 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono-time font-bold bg-black/40 text-gray-200 border border-white/10">
                  Scenario {decision.scenario}
                </span>
                <h4 className="font-bold text-white text-sm">{decision.title}</h4>
              </div>
              <p className="text-xs text-gray-200 leading-relaxed">{decision.summary}</p>
              <p className="text-[11px] text-gray-400 leading-relaxed">{decision.reason}</p>
              {decision.warnings.length > 0 && (
                <ul className="pt-1 space-y-0.5 text-[11px] text-amber-200/90 list-disc list-inside">
                  {decision.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Live Conversion Progress / Validation / Error Panel */}
        {conversionJob && conversionJob.status !== 'idle' && (
          <div
            className={`p-4 rounded-2xl border space-y-3 ${
              conversionJob.status === 'error'
                ? 'bg-red-500/10 border-red-500/30'
                : conversionJob.status === 'completed'
                  ? 'bg-emerald-500/10 border-emerald-500/30'
                  : conversionJob.status === 'cancelled'
                    ? 'bg-white/5 border-white/15'
                    : 'bg-cyan-500/10 border-cyan-500/30'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                {isConverting && <Loader2 className="w-4 h-4 text-cyan-400 animate-spin" />}
                {conversionJob.status === 'completed' && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                )}
                {conversionJob.status === 'error' && (
                  <XCircle className="w-4 h-4 text-red-400" />
                )}
                <span>
                  {conversionJob.status === 'probing' && 'Probing input streams...'}
                  {conversionJob.status === 'converting' &&
                    `Converting ${conversionJob.inputFormat} → ${conversionJob.outputFormat}`}
                  {conversionJob.status === 'validating' &&
                    'Validating converted output playback in browser...'}
                  {conversionJob.status === 'completed' &&
                    (conversionJob.fromCache
                      ? 'Loaded Verified Conversion from Cache'
                      : 'Conversion Completed & Verified Playable')}
                  {conversionJob.status === 'cancelled' && 'Conversion Cancelled'}
                  {conversionJob.status === 'error' &&
                    `Conversion Failed (${conversionJob.errorCode || 'ERROR'})`}
                </span>
              </div>
              {isConverting && (
                <button
                  type="button"
                  onClick={onCancelConversion}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 text-xs font-semibold"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
              )}
            </div>

            {(isConverting || conversionJob.status === 'completed') && (
              <>
                <div className="w-full h-2.5 rounded-full bg-black/40 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      conversionJob.status === 'completed'
                        ? 'bg-emerald-400'
                        : 'bg-gradient-to-r from-cyan-400 to-blue-500'
                    }`}
                    style={{ width: `${Math.max(3, conversionJob.progress)}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-time text-gray-300">
                  <span>Progress: {conversionJob.progress}%</span>
                  {conversionJob.speed && <span>Speed: {conversionJob.speed}</span>}
                  {conversionJob.fps !== null && <span>{conversionJob.fps} fps</span>}
                  <span>Elapsed: {formatSec(conversionJob.elapsedSec)}</span>
                  {conversionJob.etaSec !== null && (
                    <span>ETA: {formatSec(conversionJob.etaSec)}</span>
                  )}
                  {conversionJob.usedEncoder && (
                    <span className="text-cyan-300">Encoder: {conversionJob.usedEncoder}</span>
                  )}
                </div>
              </>
            )}

            {conversionJob.validationMessage && (
              <div className="text-xs text-emerald-300">{conversionJob.validationMessage}</div>
            )}

            {conversionJob.errorMessage && (
              <div className="space-y-1 text-xs">
                <div className="text-red-300 font-medium">{conversionJob.errorMessage}</div>
                {conversionJob.recoveryHint && (
                  <div className="text-gray-300 text-[11px]">{conversionJob.recoveryHint}</div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Stream Inspection Breakdown */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h5 className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>Detected Media Streams</span>
            </h5>
            {inspection && (
              <div className="text-[11px] text-gray-400 font-mono-time">
                {inspection.containerFormat}
                {inspection.fileSize ? ` · ${formatFileSize(inspection.fileSize)}` : ''}
                {inspection.duration ? ` · ${formatSec(inspection.duration)}` : ''}
                {inspection.totalBitrate ? ` · ${formatBitrate(inspection.totalBitrate)}` : ''}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Video Stream Card */}
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-white font-semibold text-xs">
                  <Video className="w-4 h-4 text-cyan-400" />
                  <span>Video Stream</span>
                </div>
                <CompatibilityBadge level={compatibility?.video || 'unknown'} />
              </div>
              <div className="text-xs font-mono-time text-gray-200 bg-black/40 p-2 rounded border border-white/5">
                {videoStream
                  ? `${videoStream.codec}${videoStream.profile ? ` · ${videoStream.profile}` : ''}${
                      videoStream.level ? ` L${videoStream.level}` : ''
                    }`
                  : metadata?.codec || 'No video stream detected'}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] text-gray-400">
                <span>Resolution:</span>
                <span className="text-gray-200 text-right">
                  {videoStream?.resolution || metadata?.resolution || 'Unknown'}
                </span>
                <span>Frame Rate:</span>
                <span className="text-gray-200 text-right">
                  {videoStream?.frameRate ? `${videoStream.frameRate} fps` : 'Unknown'}
                </span>
                <span>Pixel Format:</span>
                <span className="text-gray-200 text-right font-mono-time">
                  {videoStream?.pixelFormat || (videoStream?.bitDepth ? `${videoStream.bitDepth}-bit` : 'Unknown')}
                </span>
                <span>Bitrate:</span>
                <span className="text-gray-200 text-right">
                  {formatBitrate(videoStream?.bitrate || inspection?.totalBitrate)}
                </span>
              </div>
            </div>

            {/* Audio Streams Card */}
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-white font-semibold text-xs">
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  <span>Audio Tracks ({audioStreams.length || (metadata?.audioCodec ? 1 : 0)})</span>
                </div>
                <CompatibilityBadge level={compatibility?.audio || 'unknown'} />
              </div>
              {audioStreams.length > 0 ? (
                <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                  {audioStreams.map((a, idx) => (
                    <div
                      key={`${a.trackNumber}-${idx}`}
                      className="bg-black/40 p-2 rounded border border-white/5 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-mono-time text-gray-200 truncate">
                          #{idx + 1} {a.codec}
                          {a.language && a.language !== 'und' ? ` (${a.language.toUpperCase()})` : ''}
                        </div>
                        <div className="text-gray-400 text-[10px]">
                          {a.channels ? `${a.channels}ch` : '?ch'}
                          {a.sampleRate ? ` · ${(a.sampleRate / 1000).toFixed(1)} kHz` : ''}
                          {a.bitrate ? ` · ${formatBitrate(a.bitrate)}` : ''}
                        </div>
                      </div>
                      <CompatibilityBadge level={a.compatibility} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs font-mono-time text-gray-300 bg-black/40 p-2 rounded border border-white/5">
                  {metadata?.audioCodec || 'No audio track detected'}
                </div>
              )}
            </div>
          </div>

          {/* Subtitle Streams Preservation Row */}
          {subtitleStreams.length > 0 && (
            <div className="p-3 rounded-xl bg-white/5 border border-white/10 space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-white">
                  <Subtitles className="w-4 h-4 text-purple-400" />
                  <span>Subtitle Tracks ({subtitleStreams.length})</span>
                </div>
                <label className="flex items-center gap-1.5 text-[11px] text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preserveSubtitles}
                    onChange={(e) => setPreserveSubtitles(e.target.checked)}
                    className="accent-cyan-500"
                  />
                  <span>Preserve subtitles</span>
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {subtitleStreams.map((s, i) => (
                  <span
                    key={`${s.trackNumber}-${i}`}
                    title={s.preservationNote}
                    className="px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/25 text-[11px] text-purple-200 font-mono-time"
                  >
                    {s.format}
                    {s.language && s.language !== 'und' ? ` · ${s.language.toUpperCase()}` : ''}
                    {!s.canCopyToMp4 ? ' (source retained)' : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Browser Capability API Matrix */}
          {compatibility && (compatibility.videoProbe || compatibility.audioProbe) && (
            <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1.5 text-[11px]">
              <div className="font-semibold text-gray-300">
                Live Browser Capability Probe ({compatibility.browserName})
              </div>
              {compatibility.videoProbe && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-time text-gray-400">
                  <span className="text-cyan-300">Video:</span>
                  <span>canPlayType={compatibility.videoProbe.canPlayType || '""'}</span>
                  <span>
                    MSE={compatibility.videoProbe.mediaSourceSupported === null ? 'n/a' : String(compatibility.videoProbe.mediaSourceSupported)}
                  </span>
                  <span>
                    MediaCap={compatibility.videoProbe.mediaCapabilitiesSupported === null ? 'n/a' : String(compatibility.videoProbe.mediaCapabilitiesSupported)}
                  </span>
                  {compatibility.videoProbe.mediaCapabilitiesPowerEfficient === true && (
                    <span className="text-emerald-400">HW-Decode</span>
                  )}
                </div>
              )}
              {compatibility.audioProbe && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-time text-gray-400">
                  <span className="text-emerald-300">Audio:</span>
                  <span>canPlayType={compatibility.audioProbe.canPlayType || '""'}</span>
                  <span>
                    MSE={compatibility.audioProbe.mediaSourceSupported === null ? 'n/a' : String(compatibility.audioProbe.mediaSourceSupported)}
                  </span>
                  <span>
                    MediaCap={compatibility.audioProbe.mediaCapabilitiesSupported === null ? 'n/a' : String(compatibility.audioProbe.mediaCapabilitiesSupported)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Automatic Conversion Options & Backend Connection */}
        <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-950/35 to-blue-950/35 border border-cyan-500/30 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <span>Automatic Conversion Engine</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  backendInfo?.available
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                    : 'bg-white/10 text-gray-300 border-white/15'
                }`}
              >
                {backendInfo?.available ? 'FFmpeg Companion Ready' : 'Companion Offline'}
              </span>
              <button
                type="button"
                onClick={onRefreshBackend}
                className="p-1 rounded bg-white/10 hover:bg-white/20 text-gray-300"
                title="Re-check local FFmpeg companion"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quality & Hardware Accel Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-gray-300">Output Quality Preset</span>
              <select
                value={quality}
                onChange={(e) => onChangeQuality(e.target.value as ConversionQuality)}
                disabled={isConverting}
                className="w-full bg-black/60 border border-white/15 rounded-lg px-2.5 py-1.5 text-cyan-300 text-xs focus:outline-none focus:border-cyan-500"
              >
                {(Object.keys(qualityPresets) as ConversionQuality[]).map((key) => (
                  <option key={key} value={key}>
                    {qualityPresets[key].label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-black/40 border border-white/10 cursor-pointer">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-purple-400" />
                <div>
                  <div className="text-[11px] font-semibold text-white">Hardware Acceleration</div>
                  <div className="text-[10px] text-gray-400">
                    {backendInfo?.hardwareEncoders?.length
                      ? `Detected: ${backendInfo.hardwareEncoders.join(', ')}`
                      : 'Software libx264 fallback'}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={preferHardwareAccel}
                onChange={(e) => onToggleHardwareAccel(e.target.checked)}
                disabled={isConverting}
                className="accent-cyan-500"
              />
            </label>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {decision && decision.scenario !== 'AUDIO_ONLY' && (
              <button
                type="button"
                disabled={
                  isConverting ||
                  !backendInfo?.available ||
                  !(currentVideo?.metadata?.originalFileRef || currentVideo?.originalFile)
                }
                onClick={() => onStartConversion({ preserveSubtitles })}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed text-black font-bold text-xs transition-all"
                title={
                  !(currentVideo?.metadata?.originalFileRef || currentVideo?.originalFile)
                    ? 'Automatic conversion requires a local video file'
                    : undefined
                }
              >
                {decision.action === 'fast-remux' ? (
                  <Zap className="w-4 h-4" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>
                  {decision.action === 'play-direct'
                    ? 'Convert to H.264 Anyway'
                    : formatDecisionActionLabel(decision.action)}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isConverting}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-semibold text-xs transition-colors"
            >
              <FolderOpen className="w-4 h-4 text-blue-400" />
              <span>Load Converted MP4</span>
            </button>

            {decision?.estimatedMinutesNote && decision.scenario !== 'E' && (
              <span className="text-[11px] text-gray-400 ml-auto font-mono-time">
                {decision.estimatedMinutesNote}
              </span>
            )}
          </div>

          {/* Fallback Companion Setup if offline */}
          {!backendInfo?.available && (
            <div className="p-3 rounded-xl bg-black/50 border border-white/10 space-y-2 text-[11px]">
              <div className="text-gray-300">
                To enable one-click in-player conversion (with real FFmpeg progress &amp; hardware acceleration), run the optional local companion bridge on your machine:
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 bg-black/70 px-2.5 py-1.5 rounded border border-white/10 text-cyan-300 font-mono-time">
                  npm run companion
                </code>
                <button
                  type="button"
                  onClick={() => copyText('npm run companion', 'companion', 'Companion command')}
                  className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-white font-semibold"
                >
                  {copiedKey === 'companion' ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={urlDraft}
                  onChange={(e) => setUrlDraft(e.target.value)}
                  onBlur={() => {
                    if (urlDraft.trim()) onChangeCompanionUrl(urlDraft.trim());
                  }}
                  placeholder="http://127.0.0.1:48123"
                  className="flex-1 bg-black/60 border border-white/10 rounded px-2 py-1 text-gray-200 font-mono-time text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (urlDraft.trim()) onChangeCompanionUrl(urlDraft.trim());
                    onRefreshBackend();
                  }}
                  className="px-2.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 font-semibold border border-cyan-500/30"
                >
                  Connect
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Manual FFmpeg CLI Command (Matched Strictly to Decision) */}
        {decision && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-gray-300">
                {decision.shouldOfferRemux && decision.action === 'fast-remux'
                  ? 'Recommended Fast-Remux Command (Lossless)'
                  : 'Recommended FFmpeg Conversion Command'}
              </span>
              <button
                type="button"
                onClick={() =>
                  copyText(decision.recommendedCommand, 'main-cmd', 'FFmpeg command')
                }
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
              >
                {copiedKey === 'main-cmd' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'main-cmd' ? 'Copied' : 'Copy Command'}</span>
              </button>
            </div>
            <div className="bg-black/70 p-2.5 rounded-lg border border-cyan-500/20 font-mono-time text-[11px] text-cyan-300 overflow-x-auto select-all">
              {decision.recommendedCommand}
            </div>
            {decision.remuxCommand && decision.shouldOfferRemux && decision.action !== 'fast-remux' && (
              <div className="space-y-1 pt-1">
                <div className="flex items-center justify-between text-[11px] text-gray-400">
                  <span>Optional Lossless Remux Command (H.264/AAC compatible containers only)</span>
                  <button
                    type="button"
                    onClick={() => copyText(decision.remuxCommand!, 'remux-cmd', 'Remux command')}
                    className="text-cyan-300 hover:underline"
                  >
                    {copiedKey === 'remux-cmd' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="bg-black/50 p-2 rounded border border-white/10 font-mono-time text-[11px] text-gray-300 overflow-x-auto select-all">
                  {decision.remuxCommand}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Conversion Cache Status Row */}
        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-400">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-cyan-400" />
            <span>
              Conversion Cache: <strong className="text-gray-200">{cacheStats.count}</strong> file
              {cacheStats.count === 1 ? '' : 's'} ({formatFileSize(cacheStats.totalBytes)} / {cacheLimitMB} MB max)
            </span>
          </div>
          <div className="flex items-center gap-2">
            {cacheStats.count > 0 && (
              <button
                type="button"
                onClick={handleClearCache}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/25 text-xs font-medium"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Cache</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-xs transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
