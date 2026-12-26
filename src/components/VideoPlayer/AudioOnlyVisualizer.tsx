import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Music2,
  AlertTriangle,
  Terminal,
  Check,
  Sliders,
  Wrench,
  RefreshCw,
  FolderOpen,
  X,
  Loader2,
  Zap,
  CheckCircle2
} from 'lucide-react';
import { PlaylistItem, ConversionJobState, ConversionBackendInfo } from '../../types';
import { formatDecisionActionLabel } from '../../utils/codecCompatibility';

interface AudioOnlyVisualizerProps {
  currentVideo: PlaylistItem | null;
  isPlaying: boolean;
  conversionJob?: ConversionJobState | null;
  backendInfo?: ConversionBackendInfo | null;
  onStartConversion?: () => void;
  onDecodeSoftware?: () => void;
  onCancelConversion?: () => void;
  onLoadConvertedFile?: (file: File) => void;
  onOpenDiagnostic: () => void;
  onOpenEqualizer?: () => void;
  onShowToast?: (msg: string) => void;
}

function formatDurationShort(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export const AudioOnlyVisualizer: React.FC<AudioOnlyVisualizerProps> = ({
  currentVideo,
  isPlaying,
  conversionJob,
  backendInfo,
  onStartConversion,
  onDecodeSoftware,
  onCancelConversion,
  onLoadConvertedFile,
  onOpenDiagnostic,
  onOpenEqualizer,
  onShowToast
}) => {
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const metadata = currentVideo?.metadata;
  const inspection = metadata?.inspection;
  const decision = metadata?.decision;

  const videoStream = inspection?.videoStreams[0];
  const audioStream = inspection?.audioStreams[0];

  const videoCodec =
    videoStream
      ? `${videoStream.codec}${videoStream.profile ? ` (${videoStream.profile})` : ''}`
      : metadata?.videoCodecDetails || metadata?.codec || 'Unsupported Video';
  const audioCodec =
    audioStream
      ? `${audioStream.codec}${audioStream.channels ? ` ${audioStream.channels}ch` : ''}`
      : metadata?.audioCodecDetails || metadata?.audioCodec || 'Audio Track';

  const isAudioOnlyContainer = decision?.scenario === 'AUDIO_ONLY';
  const isRemux = decision?.action === 'fast-remux';
  const primaryLabel = decision
    ? formatDecisionActionLabel(decision.action)
    : 'Convert to Browser-Compatible Format';

  const ffmpegCommand =
    decision?.recommendedCommand ||
    metadata?.recommendedFfmpegCommand ||
    `ffmpeg -i "${metadata?.filename || 'video.mkv'}" -map 0:v:0 -map 0:a? -c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p -c:a copy -movflags +faststart "${(metadata?.filename || 'video.mkv').replace(/\.[^/.]+$/, '')}_h264.mp4"`;

  const isConverting =
    conversionJob?.status === 'probing' ||
    conversionJob?.status === 'converting' ||
    conversionJob?.status === 'validating';

  const handleCopyCommand = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(ffmpegCommand);
    setCopied(true);
    onShowToast?.(
      isRemux ? 'FFmpeg fast-remux command copied!' : 'FFmpeg conversion command copied!'
    );
    setTimeout(() => setCopied(false), 2500);
  };

  const handlePrimaryClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (backendInfo?.available && onStartConversion) {
      onStartConversion();
    } else {
      onOpenDiagnostic();
    }
  };

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[#0B0C10]/95 via-[#10121A]/95 to-[#0B0C10]/95 backdrop-blur-md select-none">
      {/* Background Ambient Glow */}
      <div className="absolute w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none -top-10 animate-pulse" />
      <div className="absolute w-80 h-80 rounded-full bg-blue-600/10 blur-3xl pointer-events-none -bottom-10" />

      <input
        ref={fileInputRef}
        type="file"
        accept="video/mp4,.mp4,.webm,.mov,.m4v"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && onLoadConvertedFile) {
            onLoadConvertedFile(file);
          }
          e.target.value = '';
        }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.25 }}
        className="relative z-10 max-w-2xl w-full flex flex-col items-center text-center space-y-4"
      >
        {/* Visualizer Badge */}
        <div className="relative flex items-center justify-center">
          <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-cyan-500/20 via-blue-500/20 to-purple-500/20 border border-cyan-500/30 flex items-center justify-center shadow-2xl backdrop-blur-xl">
            <Music2 className={`w-9 h-9 text-cyan-400 ${isPlaying ? 'animate-bounce' : ''}`} />
          </div>
        </div>

        {/* Dynamic Frequency Bars */}
        <div className="flex items-center justify-center gap-1.5 h-10 w-56 px-3 py-1.5 rounded-2xl bg-black/40 border border-white/5 backdrop-blur-sm">
          {[40, 75, 55, 90, 65, 100, 80, 45, 95, 70, 85, 60, 90, 50].map((height, i) => (
            <motion.div
              key={i}
              className="w-1.5 rounded-full bg-gradient-to-t from-cyan-500 to-blue-400"
              animate={
                isPlaying
                  ? {
                      height: [`${Math.max(15, height * 0.3)}%`, `${height}%`, `${Math.max(20, height * 0.5)}%`]
                    }
                  : { height: '20%' }
              }
              transition={{
                duration: 0.6 + (i % 5) * 0.15,
                repeat: Infinity,
                repeatType: 'reverse',
                ease: 'easeInOut',
                delay: i * 0.05
              }}
            />
          ))}
        </div>

        {/* Diagnosis Pill & Summary */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              {isAudioOnlyContainer
                ? 'Audio-Only Container • Spectrum Visualizer Active'
                : `Audio Playing • Video Codec (${videoCodec}) Not Supported in Browser`}
            </span>
          </div>

          <h3 className="text-lg font-bold text-white tracking-tight line-clamp-1 max-w-lg mx-auto">
            {currentVideo?.title || 'Media Stream'}
          </h3>

          <p className="text-xs text-gray-300 max-w-lg mx-auto leading-relaxed">
            {decision?.reason ||
              `Audio (${audioCodec}) is playing normally, but your browser cannot natively decode the video stream (${videoCodec}).`}
          </p>

          {/* Compact Metadata Chips */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono-time">
            <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-gray-300">
              {inspection?.containerFormat || 'Container'}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300">
              Video: {videoCodec}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/25 text-emerald-300">
              Audio: {audioCodec}
            </span>
            {videoStream?.resolution && (
              <span className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-gray-300">
                {videoStream.resolution}
              </span>
            )}
            {(currentVideo?.subtitleTracks?.length || 0) > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-purple-500/10 border border-purple-500/25 text-purple-300">
                Subs: {currentVideo!.subtitleTracks.length}
              </span>
            )}
            <span className="px-2 py-0.5 rounded-md bg-cyan-500/10 border border-cyan-500/25 text-cyan-300">
              Backend: {backendInfo?.available ? 'Local FFmpeg Companion' : 'Browser / Fallback'}
            </span>
          </div>
        </div>

        {/* Live Conversion Progress Inline Card */}
        {isConverting && conversionJob && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg p-4 rounded-2xl bg-black/60 border border-cyan-500/40 backdrop-blur-md space-y-2.5 text-left"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>
                  {conversionJob.status === 'probing'
                    ? 'Inspecting streams...'
                    : conversionJob.status === 'validating'
                      ? 'Validating browser playback...'
                      : `Converting ${conversionJob.inputFormat} → ${conversionJob.outputFormat}`}
                </span>
              </div>
              <span className="font-mono-time text-xs font-bold text-white">
                {conversionJob.progress}%
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 transition-all duration-200"
                style={{ width: `${Math.max(4, conversionJob.progress)}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-400 font-mono-time">
              <div className="flex items-center gap-3">
                {conversionJob.speed && <span>Speed: {conversionJob.speed}</span>}
                <span>Elapsed: {formatDurationShort(conversionJob.elapsedSec)}</span>
                {conversionJob.etaSec !== null && (
                  <span>ETA: {formatDurationShort(conversionJob.etaSec)}</span>
                )}
              </div>
              {onCancelConversion && (
                <button
                  type="button"
                  onClick={onCancelConversion}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 font-sans font-semibold"
                >
                  <X className="w-3 h-3" />
                  <span>Cancel</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Completed & Validated Inline Banner */}
        {conversionJob?.status === 'completed' && conversionJob.validated && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            <span>{conversionJob.validationMessage || 'Converted video validated & ready!'}</span>
          </div>
        )}

        {/* Action Controls */}
        {!isConverting && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {!isAudioOnlyContainer && (
              <button
                type="button"
                onClick={handlePrimaryClick}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-xs shadow-lg shadow-cyan-500/20 transition-all hover:scale-[1.02] active:scale-95"
              >
                {isRemux ? <Zap className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
                <span>{isRemux ? 'Try Compatible Playback (Remux)' : primaryLabel}</span>
              </button>
            )}

            {!isAudioOnlyContainer && !isRemux && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (onDecodeSoftware) {
                    onDecodeSoftware();
                  } else if (backendInfo?.available && onStartConversion) {
                    onStartConversion();
                  } else {
                    onOpenDiagnostic();
                  }
                }}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-200 font-semibold text-xs transition-all active:scale-95"
                title="Probe WebCodecs or run software libx264 decoding via companion"
              >
                <RefreshCw className="w-4 h-4 text-blue-300" />
                <span>Decode Using Software</span>
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDiagnostic();
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-white font-medium text-xs backdrop-blur-md transition-all active:scale-95"
            >
              <Wrench className="w-4 h-4 text-cyan-400" />
              <span>Diagnose Playback</span>
            </button>

            {!isAudioOnlyContainer && onLoadConvertedFile && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 text-gray-200 font-medium text-xs transition-all active:scale-95"
                title="Already converted this video with FFmpeg? Load it here to play & cache it"
              >
                <FolderOpen className="w-4 h-4 text-blue-400" />
                <span>Load Converted MP4</span>
              </button>
            )}

            {!isAudioOnlyContainer && (
              <button
                type="button"
                onClick={handleCopyCommand}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-black/40 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white text-xs transition-colors"
                title={isRemux ? 'Copy FFmpeg Fast-Remux Command' : 'Copy FFmpeg H.264 Conversion Command'}
              >
                {copied ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Terminal className="w-4 h-4 text-cyan-400" />
                )}
                <span>{copied ? 'Copied!' : isRemux ? 'Copy Remux Cmd' : 'Copy Convert Cmd'}</span>
              </button>
            )}

            {onOpenEqualizer && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenEqualizer();
                }}
                className="p-2.5 rounded-xl bg-black/40 hover:bg-white/10 border border-white/10 text-gray-300 hover:text-white transition-colors"
                title="Audio Equalizer & 200% Boost"
              >
                <Sliders className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Honest backend hint */}
        {!isAudioOnlyContainer && !isConverting && (
          <p className="text-[11px] text-gray-400">
            {backendInfo?.available
              ? `Local FFmpeg Companion connected${
                  backendInfo.hardwareEncoders.length > 0
                    ? ` · HW accel: ${backendInfo.hardwareEncoders.join(', ')}`
                    : ' · Software libx264'
                }`
              : 'No local FFmpeg Companion running — click "Diagnose Codec Compatibility" to start it, copy the exact FFmpeg command, or load an already-converted MP4.'}
          </p>
        )}
      </motion.div>
    </div>
  );
};
