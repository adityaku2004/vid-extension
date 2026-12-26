import React, { useRef, useEffect } from 'react';
import {
  Layers,
  Video,
  Volume2,
  Subtitles,
  Check,
  Clock,
  Minus,
  Plus,
  RefreshCw,
  Loader2,
  Cpu
} from 'lucide-react';
import { PlaylistItem } from '../../types';
import { describePlaybackBackend } from '../../utils/playbackEngine';

interface StreamManagerMenuProps {
  isOpen: boolean;
  onClose: () => void;
  currentVideo: PlaylistItem | null;
  audioSyncOffset: number;
  companionAvailable?: boolean;
  isExtractingSubs?: boolean;
  onSelectVideoTrack?: (index: number) => void;
  onSelectAudioTrack?: (index: number) => void;
  onSelectSubtitleTrack: (trackId: string | null) => void;
  onChangeAudioSyncOffset: (seconds: number) => void;
  onExtractSubtitlesViaCompanion?: () => void;
  onOpenDiagnostic: () => void;
}

export const StreamManagerMenu: React.FC<StreamManagerMenuProps> = ({
  isOpen,
  onClose,
  currentVideo,
  audioSyncOffset,
  companionAvailable = false,
  isExtractingSubs = false,
  onSelectVideoTrack,
  onSelectAudioTrack,
  onSelectSubtitleTrack,
  onChangeAudioSyncOffset,
  onExtractSubtitlesViaCompanion,
  onOpenDiagnostic
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    if (isOpen) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const inspection = currentVideo?.metadata?.inspection;
  const videoStreams = inspection?.videoStreams || [];
  const audioStreams = inspection?.audioStreams || [];
  const subtitleTracks = currentVideo?.subtitleTracks || [];
  const selectedVideoIdx = currentVideo?.selectedVideoTrackIndex ?? 0;
  const selectedAudioIdx = currentVideo?.selectedAudioTrackIndex ?? 0;
  const backend = currentVideo?.metadata?.activeBackend || 'native';

  return (
    <div
      ref={menuRef}
      className="absolute bottom-16 right-0 z-50 w-80 p-3 rounded-2xl glass-panel bg-[#101114]/95 border border-white/10 shadow-2xl backdrop-blur-xl max-h-[78vh] overflow-y-auto space-y-3.5 text-xs"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-400" />
          <span className="font-semibold text-white uppercase tracking-wider text-[11px]">
            Streams & Tracks
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenDiagnostic();
          }}
          className="text-[10px] text-cyan-400 hover:text-cyan-300 font-semibold"
        >
          Diagnose
        </button>
      </div>

      {/* Active Playback Backend */}
      <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[11px]">
        <span className="flex items-center gap-1.5 text-gray-400">
          <Cpu className="w-3.5 h-3.5 text-cyan-400" />
          <span>Backend</span>
        </span>
        <span className="text-cyan-300 font-semibold truncate max-w-[165px]">
          {describePlaybackBackend(backend)}
        </span>
      </div>

      {/* Video Streams */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
          <Video className="w-3.5 h-3.5 text-cyan-400" />
          <span>Video Streams ({videoStreams.length || 1})</span>
        </div>
        {videoStreams.length > 0 ? (
          videoStreams.map((v, idx) => (
            <button
              key={`${v.trackNumber}-${idx}`}
              type="button"
              onClick={() => onSelectVideoTrack?.(idx)}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                selectedVideoIdx === idx
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/30'
                  : 'bg-white/5 text-gray-300 hover:bg-white/10'
              }`}
            >
              <div className="min-w-0">
                <div className="font-medium truncate">
                  #{idx + 1} {v.codec}
                  {v.profile ? ` (${v.profile})` : ''}
                </div>
                <div className="text-[10px] text-gray-400 font-mono-time">
                  {v.resolution || 'Unknown'}
                  {v.frameRate ? ` · ${v.frameRate} fps` : ''}
                  {v.pixelFormat ? ` · ${v.pixelFormat}` : ''}
                </div>
              </div>
              {selectedVideoIdx === idx && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
            </button>
          ))
        ) : (
          <div className="px-2.5 py-1.5 rounded-lg bg-white/5 text-gray-300 text-[11px]">
            {currentVideo?.metadata?.codec || 'Default video stream'}
          </div>
        )}
      </div>

      {/* Audio Tracks */}
      <div className="space-y-1.5 pt-2 border-t border-white/10">
        <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
          <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Audio Tracks ({audioStreams.length || 1})</span>
        </div>
        {audioStreams.length > 0 ? (
          <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
            {audioStreams.map((a, idx) => (
              <button
                key={`${a.trackNumber}-${idx}`}
                type="button"
                onClick={() => onSelectAudioTrack?.(idx)}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                  selectedAudioIdx === idx
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/30'
                    : 'bg-white/5 text-gray-300 hover:bg-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">
                    #{idx + 1} {a.title || a.codec}
                    {a.language && a.language !== 'und' ? ` · ${a.language.toUpperCase()}` : ''}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-400 font-mono-time">
                    <span>{a.codec}</span>
                    {a.channels && <span>{a.channels}ch</span>}
                    {a.sampleRate && <span>{(a.sampleRate / 1000).toFixed(1)}kHz</span>}
                    {a.isDefault && <span className="text-emerald-300">Default</span>}
                  </div>
                </div>
                {selectedAudioIdx === idx && <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
              </button>
            ))}
          </div>
        ) : (
          <div className="px-2.5 py-1.5 rounded-lg bg-white/5 text-gray-300 text-[11px]">
            {currentVideo?.metadata?.audioCodec || 'Default audio track'}
          </div>
        )}

        {/* Audio Sync Delay Control (Web Audio DelayNode) */}
        <div className="pt-1.5">
          <div className="flex items-center justify-between text-[10px] font-semibold text-gray-400 uppercase tracking-wider mb-1">
            <span className="flex items-center gap-1">
              <Clock className="w-3 h-3 text-emerald-400" />
              Audio Sync Delay
            </span>
            <span className="font-mono-time text-emerald-300">
              {audioSyncOffset > 0 ? `+${audioSyncOffset.toFixed(2)}s` : `${audioSyncOffset.toFixed(2)}s`}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeAudioSyncOffset(Math.max(0, parseFloat((audioSyncOffset - 0.1).toFixed(2))))}
              className="flex-1 py-1 rounded bg-white/5 hover:bg-white/10 text-gray-300 flex items-center justify-center gap-1 text-[11px]"
            >
              <Minus className="w-3 h-3" /> 0.1s
            </button>
            <button
              type="button"
              onClick={() => onChangeAudioSyncOffset(0)}
              className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-gray-400 hover:text-white text-[11px]"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => onChangeAudioSyncOffset(Math.min(3.0, parseFloat((audioSyncOffset + 0.1).toFixed(2))))}
              className="flex-1 py-1 rounded bg-white/5 hover:bg-white/10 text-gray-300 flex items-center justify-center gap-1 text-[11px]"
            >
              <Plus className="w-3 h-3" /> 0.1s
            </button>
          </div>
        </div>
      </div>

      {/* Embedded Subtitle Tracks */}
      <div className="space-y-1.5 pt-2 border-t border-white/10">
        <div className="flex items-center justify-between text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
          <span className="flex items-center gap-1.5">
            <Subtitles className="w-3.5 h-3.5 text-purple-400" />
            <span>Subtitles ({subtitleTracks.length})</span>
          </span>
          {companionAvailable && onExtractSubtitlesViaCompanion && currentVideo?.originalFile && (
            <button
              type="button"
              disabled={isExtractingSubs}
              onClick={onExtractSubtitlesViaCompanion}
              className="text-cyan-400 hover:text-cyan-300 flex items-center gap-1 normal-case font-medium disabled:opacity-50"
            >
              {isExtractingSubs ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3" />
              )}
              <span>Extract Full</span>
            </button>
          )}
        </div>
        {subtitleTracks.length > 0 ? (
          <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
            {subtitleTracks.map((t) => {
              const isSelected = currentVideo?.selectedSubtitleTrackId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectSubtitleTrack(isSelected ? null : t.id)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-left transition-colors ${
                    isSelected
                      ? 'bg-purple-500/20 text-purple-200 border border-purple-500/30'
                      : 'bg-white/5 text-gray-300 hover:bg-white/10'
                  }`}
                >
                  <span className="truncate pr-2">{t.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-purple-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="px-2.5 py-1.5 rounded-lg bg-white/5 text-gray-400 text-[11px]">
            No embedded or loaded subtitles
          </div>
        )}
      </div>
    </div>
  );
};
