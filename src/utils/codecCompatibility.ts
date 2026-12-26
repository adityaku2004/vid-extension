import {
  AudioStreamInfo,
  BrowserCompatibilityReport,
  CapabilityCheckResult,
  CompatibilityLevel,
  ConversionQuality,
  MediaInspectionResult,
  ProcessingAction,
  ProcessingDecision,
  ProcessingScenario,
  VideoStreamInfo
} from '../types/codec';

const QUALITY_PRESETS: Record<
  ConversionQuality,
  { crf: number; preset: string; label: string; sizeFactor: number; speedNote: string }
> = {
  fast: {
    crf: 26,
    preset: 'ultrafast',
    label: 'Fast (Smallest Wait)',
    sizeFactor: 1.25,
    speedNote: 'Fastest conversion; slightly larger output'
  },
  balanced: {
    crf: 23,
    preset: 'veryfast',
    label: 'Balanced (Recommended)',
    sizeFactor: 1.15,
    speedNote: 'Great quality & speed (CRF 23, veryfast)'
  },
  high: {
    crf: 18,
    preset: 'fast',
    label: 'High Quality',
    sizeFactor: 1.6,
    speedNote: 'Near-lossless visual quality (CRF 18, fast)'
  },
  compact: {
    crf: 28,
    preset: 'fast',
    label: 'Compact Size',
    sizeFactor: 0.75,
    speedNote: 'Smaller file size for limited storage'
  }
};

export function getQualityPresets() {
  return QUALITY_PRESETS;
}

export function detectBrowserLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser';
  const ua = navigator.userAgent;
  if (/Firefox\//i.test(ua)) {
    const m = ua.match(/Firefox\/([\d.]+)/);
    return `Firefox${m ? ` ${m[1]}` : ''}`;
  }
  if (/Edg\//i.test(ua)) return 'Microsoft Edge';
  if (/Chrome\//i.test(ua)) return 'Chromium / Chrome';
  if (/Safari\//i.test(ua)) return 'Safari';
  return 'Browser';
}

function getProbeMime(containerFamily: MediaInspectionResult['containerFamily']): string {
  switch (containerFamily) {
    case 'webm':
      return 'video/webm';
    case 'ogg':
      return 'video/ogg';
    case 'mov':
      return 'video/quicktime';
    case 'avi':
      return 'video/x-msvideo';
    case 'mkv':
      return 'video/x-matroska';
    case 'mp4':
    default:
      return 'video/mp4';
  }
}

async function probeCodecWithBrowserApis(
  mimeBase: string,
  codecString: string | undefined,
  kind: 'video' | 'audio',
  videoStream?: VideoStreamInfo,
  audioStream?: AudioStreamInfo
): Promise<CapabilityCheckResult> {
  const probeString = codecString ? `${mimeBase}; codecs="${codecString}"` : mimeBase;
  let canPlay: '' | 'maybe' | 'probably' = '';
  let mseSupported: boolean | null = null;
  let mcSupported: boolean | null = null;
  let mcSmooth: boolean | null = null;
  let mcPowerEfficient: boolean | null = null;

  if (typeof document !== 'undefined') {
    const testEl = document.createElement('video');
    canPlay = testEl.canPlayType(probeString);
  }

  if (typeof window !== 'undefined' && 'MediaSource' in window && typeof MediaSource.isTypeSupported === 'function') {
    try {
      mseSupported = MediaSource.isTypeSupported(probeString);
    } catch {
      mseSupported = null;
    }
  }

  if (typeof navigator !== 'undefined' && navigator.mediaCapabilities?.decodingInfo && codecString) {
    try {
      if (kind === 'video') {
        const res = await navigator.mediaCapabilities.decodingInfo({
          type: 'file',
          video: {
            contentType: probeString,
            width: videoStream?.width || 1920,
            height: videoStream?.height || 1080,
            bitrate: videoStream?.bitrate || 4_000_000,
            framerate: videoStream?.frameRate || 30
          }
        });
        mcSupported = res.supported;
        mcSmooth = res.smooth;
        mcPowerEfficient = res.powerEfficient;
      } else {
        const res = await navigator.mediaCapabilities.decodingInfo({
          type: 'file',
          audio: {
            contentType: probeString,
            channels: String(audioStream?.channels || 2),
            bitrate: audioStream?.bitrate || 192_000,
            samplerate: audioStream?.sampleRate || 48_000
          }
        });
        mcSupported = res.supported;
        mcSmooth = res.smooth;
        mcPowerEfficient = res.powerEfficient;
      }
    } catch {
      // Unsupported MIME/config string — keep null
    }
  }

  return {
    canPlayType: canPlay,
    mediaSourceSupported: mseSupported,
    mediaCapabilitiesSupported: mcSupported,
    mediaCapabilitiesSmooth: mcSmooth,
    mediaCapabilitiesPowerEfficient: mcPowerEfficient,
    probeString
  };
}

function classifyVideoCompatibility(
  video: VideoStreamInfo | undefined,
  containerFamily: MediaInspectionResult['containerFamily'],
  probe: CapabilityCheckResult | undefined,
  browserName: string
): { level: CompatibilityLevel; note: string } {
  if (!video) {
    return { level: 'unknown', note: 'No video stream detected in container header.' };
  }

  // Known universally unsupported legacy codecs in Firefox/Chromium
  if (video.codecFamily === 'mpeg2' || video.codecFamily === 'mpeg1' || video.codecFamily === 'vc1' || video.codecFamily === 'realvideo' || video.codecFamily === 'mpeg4') {
    return {
      level: 'unsupported',
      note: `${video.codec} is not supported by standard HTML5 browser decoders.`
    };
  }

  // 10-bit H.264 Hi10P is almost universally unsupported in browser decoders
  if (video.codecFamily === 'h264' && video.bitDepth && video.bitDepth > 8) {
    return {
      level: 'unsupported',
      note: `${video.bitDepth}-bit H.264 (Hi10P) cannot be decoded by standard browser video pipelines.`
    };
  }

  // Check real MediaCapabilities & MSE & canPlayType results
  const isFirefox = browserName.toLowerCase().includes('firefox');

  if (video.codecFamily === 'hevc') {
    // Firefox generally reports false/'' or lacks HEVC decoding without OS hardware decode support
    if (probe?.mediaCapabilitiesSupported === true && !isFirefox) {
      return {
        level: probe.mediaCapabilitiesSmooth === false ? 'limited' : 'supported',
        note: probe.mediaCapabilitiesPowerEfficient
          ? 'HEVC hardware decoding reported by browser.'
          : 'HEVC software/limited decoding reported; playback may still fail depending on profile.'
      };
    }
    if (probe?.mediaCapabilitiesSupported === true && isFirefox) {
      return {
        level: 'limited',
        note: 'Firefox reports conditional HEVC capability; transcoding to H.264 ensures reliable playback.'
      };
    }
    if (probe?.canPlayType === 'probably' && probe.mediaSourceSupported === true) {
      return {
        level: 'limited',
        note: 'Browser claims HEVC support, which may vary by OS codec extensions.'
      };
    }
    return {
      level: 'unsupported',
      note: `HEVC / H.265${video.profile ? ` (${video.profile})` : ''} is not natively decodable in ${browserName}.`
    };
  }

  if (probe) {
    if (probe.mediaCapabilitiesSupported === true) {
      if (containerFamily === 'mkv') {
        return {
          level: 'limited',
          note: `${video.codec} is supported, though MKV container handling varies across browsers.`
        };
      }
      return {
        level: probe.mediaCapabilitiesSmooth === false ? 'limited' : 'supported',
        note: probe.mediaCapabilitiesPowerEfficient
          ? `${video.codec} fully supported (hardware accelerated).`
          : `${video.codec} fully supported.`
      };
    }
    if (probe.mediaCapabilitiesSupported === false) {
      return {
        level: 'unsupported',
        note: `${browserName} MediaCapabilities reports ${video.codec} is unsupported.`
      };
    }
    if (probe.canPlayType === 'probably' || probe.mediaSourceSupported === true) {
      return {
        level: containerFamily === 'mkv' ? 'limited' : 'supported',
        note: `${video.codec} supported by browser.`
      };
    }
    if (probe.canPlayType === 'maybe') {
      return {
        level: 'limited',
        note: `${browserName} reports uncertain support ("maybe") for ${video.codec}.`
      };
    }
  }

  if (video.codecFamily === 'h264' || video.codecFamily === 'vp8' || video.codecFamily === 'vp9') {
    return {
      level: containerFamily === 'mkv' ? 'limited' : 'supported',
      note: `${video.codec} is compatible with modern browsers.`
    };
  }

  return { level: 'unknown', note: `Compatibility for ${video.codec} could not be determined.` };
}

function classifyAudioCompatibility(
  audio: AudioStreamInfo | undefined,
  probe: CapabilityCheckResult | undefined,
  browserName: string
): { level: CompatibilityLevel; note: string } {
  if (!audio) {
    return { level: 'supported', note: 'No audio track present.' };
  }

  if (audio.codecFamily === 'dts' || audio.codecFamily === 'truehd') {
    return {
      level: 'unsupported',
      note: `${audio.codec} is not decoded natively by ${browserName}; convert audio to AAC.`
    };
  }

  if (audio.codecFamily === 'ac3' || audio.codecFamily === 'eac3') {
    if (probe?.mediaCapabilitiesSupported === true || probe?.canPlayType === 'probably') {
      return { level: 'supported', note: `${audio.codec} supported by browser.` };
    }
    return {
      level: 'unsupported',
      note: `${audio.codec} is generally unsupported in ${browserName}; re-encode audio to AAC.`
    };
  }

  if (audio.codecFamily === 'pcm') {
    return {
      level: 'limited',
      note: 'Raw PCM has limited MP4/browser support; re-encoding to AAC is recommended.'
    };
  }

  if (probe?.mediaCapabilitiesSupported === true || probe?.canPlayType === 'probably' || probe?.mediaSourceSupported === true) {
    return { level: 'supported', note: `${audio.codec} natively supported.` };
  }

  if (audio.codecFamily === 'aac' || audio.codecFamily === 'mp3' || audio.codecFamily === 'opus' || audio.codecFamily === 'flac' || audio.codecFamily === 'vorbis') {
    return { level: 'supported', note: `${audio.codec} compatible with modern browsers.` };
  }

  return { level: 'unknown', note: `Audio codec ${audio.codec} compatibility unknown.` };
}

/**
 * Evaluates full container + video + audio compatibility using actual browser APIs:
 * HTMLMediaElement.canPlayType(), MediaSource.isTypeSupported(), and MediaCapabilities.decodingInfo().
 */
export async function evaluateBrowserCompatibility(
  inspection: MediaInspectionResult
): Promise<BrowserCompatibilityReport> {
  const browserName = detectBrowserLabel();
  const baseMime = getProbeMime(inspection.containerFamily);

  // Container compatibility check
  let containerLevel: CompatibilityLevel = 'unknown';
  if (typeof document !== 'undefined') {
    const v = document.createElement('video');
    const cPlay = v.canPlayType(baseMime);
    if (inspection.containerFamily === 'avi') containerLevel = 'unsupported';
    else if (inspection.containerFamily === 'mkv' || inspection.containerFamily === 'mov') {
      containerLevel = cPlay === 'probably' ? 'supported' : 'limited';
    } else if (cPlay === 'probably') containerLevel = 'supported';
    else if (cPlay === 'maybe') containerLevel = 'limited';
    else containerLevel = 'unsupported';
  }

  const primaryVideo = inspection.videoStreams[0];
  const primaryAudio = inspection.audioStreams[0];

  // Probe video against MP4/WebM MIME for accurate codec decoding capability
  const videoProbeMime =
    inspection.containerFamily === 'webm'
      ? 'video/webm'
      : inspection.containerFamily === 'ogg'
        ? 'video/ogg'
        : 'video/mp4';

  const videoProbe = primaryVideo
    ? await probeCodecWithBrowserApis(
        videoProbeMime,
        primaryVideo.mimeCodecString,
        'video',
        primaryVideo
      )
    : undefined;

  const audioProbeMime =
    inspection.containerFamily === 'webm' ? 'audio/webm' : 'audio/mp4';
  const audioProbe = primaryAudio
    ? await probeCodecWithBrowserApis(
        audioProbeMime,
        primaryAudio.mimeCodecString,
        'audio',
        undefined,
        primaryAudio
      )
    : undefined;

  // Classify each stream and annotate in place
  const vClass = classifyVideoCompatibility(
    primaryVideo,
    inspection.containerFamily,
    videoProbe,
    browserName
  );
  if (primaryVideo) {
    primaryVideo.compatibility = vClass.level;
    primaryVideo.compatibilityNote = vClass.note;
  }

  let worstAudio: CompatibilityLevel = 'supported';
  for (let i = 0; i < inspection.audioStreams.length; i++) {
    const a = inspection.audioStreams[i];
    const p = i === 0 ? audioProbe : await probeCodecWithBrowserApis(audioProbeMime, a.mimeCodecString, 'audio', undefined, a);
    const aClass = classifyAudioCompatibility(a, p, browserName);
    a.compatibility = aClass.level;
    a.compatibilityNote = aClass.note;
    if (i === 0) worstAudio = aClass.level;
  }

  let overall: CompatibilityLevel = 'supported';
  let reason = 'All streams are compatible with native browser playback.';

  if (!inspection.hasVideoTrack) {
    overall = inspection.hasAudioTrack ? 'limited' : 'unsupported';
    reason = inspection.hasAudioTrack
      ? 'Audio-only media file (no video track found).'
      : 'No playable video or audio streams detected.';
  } else if (inspection.isCorrupted) {
    overall = 'unsupported';
    reason = inspection.inspectionWarnings[0] || 'Media file appears corrupted or truncated.';
  } else if (vClass.level === 'unsupported') {
    overall = 'unsupported';
    reason = vClass.note;
  } else if (worstAudio === 'unsupported' && inspection.hasAudioTrack) {
    overall = 'unsupported';
    reason = primaryAudio?.compatibilityNote || 'Primary audio codec is not supported by the browser.';
  } else if (containerLevel === 'unsupported') {
    overall = 'unsupported';
    reason = `${inspection.containerFormat} container is not supported directly by ${browserName}.`;
  } else if (vClass.level === 'limited' || worstAudio === 'limited' || containerLevel === 'limited') {
    overall = 'limited';
    reason = vClass.level === 'limited' ? vClass.note : 'Container or codec may play with browser limitations.';
  } else if (vClass.level === 'unknown') {
    overall = 'unknown';
    reason = vClass.note;
  }

  return {
    overall,
    container: containerLevel,
    video: vClass.level,
    audio: worstAudio,
    videoProbe,
    audioProbe,
    browserName,
    reason
  };
}

// ---------------- Smart Remux vs Transcode Decision Engine ----------------

function quoteArg(val: string): string {
  return `"${val.replace(/"/g, '\\"')}"`;
}

export function buildProcessingDecision(
  inspection: MediaInspectionResult,
  compatibility: BrowserCompatibilityReport,
  options?: {
    quality?: ConversionQuality;
    hardwareEncoder?: string | null;
    preserveSubtitles?: boolean;
  }
): ProcessingDecision {
  const quality: ConversionQuality = options?.quality || 'balanced';
  const preset = QUALITY_PRESETS[quality] || QUALITY_PRESETS.balanced;
  const preserveSubtitles = options?.preserveSubtitles !== false;
  const hwEncoder = options?.hardwareEncoder || null;

  const baseName = inspection.filename.replace(/\.[^/.]+$/, '');
  const primaryVideo = inspection.videoStreams[0];
  const primaryAudio = inspection.audioStreams[0];

  const hasTextSubs = inspection.subtitleStreams.some((s) => s.isTextBased);
  const hasBitmapSubs = inspection.subtitleStreams.some((s) => !s.isTextBased);
  const hasAnySubs = inspection.subtitleStreams.length > 0;

  // Subtitle preservation strategy (never silently discard)
  let subtitleStrategy: ProcessingDecision['subtitleStrategy'] = 'none';
  let subtitleArgs: string[] = [];
  const warnings: string[] = [];

  if (hasAnySubs && preserveSubtitles) {
    if (hasTextSubs && !hasBitmapSubs) {
      subtitleStrategy = 'convert-mov_text';
      subtitleArgs = ['-map', '0:s?', '-c:s', 'mov_text'];
    } else if (hasTextSubs && hasBitmapSubs) {
      subtitleStrategy = 'retain-sidecar';
      subtitleArgs = [];
      warnings.push(
        'Bitmap subtitle tracks (PGS/VobSub) cannot be muxed into MP4; original file is retained as subtitle source.'
      );
    } else {
      subtitleStrategy = 'retain-sidecar';
      subtitleArgs = [];
      warnings.push(
        'Image-based subtitles detected; original file is kept so you never lose subtitle access.'
      );
    }
  }

  // Multi-audio handling
  if (inspection.audioStreams.length > 1) {
    warnings.push(
      `All ${inspection.audioStreams.length} audio tracks will be mapped (-map 0:a?) with language metadata preserved.`
    );
  }

  // Audio compatibility: check ALL audio tracks; if any primary/common track is incompatible, transcode audio to AAC
  const hasIncompatibleAudio = inspection.audioStreams.some(
    (a) => a.compatibility === 'unsupported' || a.codecFamily === 'ac3' || a.codecFamily === 'eac3' || a.codecFamily === 'dts' || a.codecFamily === 'truehd' || a.codecFamily === 'pcm'
  );
  const canCopyAudio =
    !inspection.hasAudioTrack ||
    (!hasIncompatibleAudio &&
      (primaryAudio?.codecFamily === 'aac' ||
        primaryAudio?.codecFamily === 'mp3' ||
        primaryAudio?.codecFamily === 'opus' ||
        primaryAudio?.codecFamily === 'flac'));

  // Helper to assemble encoder args (with optional hardware acceleration fallback)
  const buildH264VideoArgs = (useHw: string | null): string[] => {
    if (useHw === 'h264_nvenc') {
      return ['-c:v', 'h264_nvenc', '-preset', 'p4', '-cq', String(preset.crf), '-pix_fmt', 'yuv420p'];
    }
    if (useHw === 'h264_qsv') {
      return ['-c:v', 'h264_qsv', '-global_quality', String(preset.crf), '-pix_fmt', 'nv12'];
    }
    if (useHw === 'h264_videotoolbox') {
      return ['-c:v', 'h264_videotoolbox', '-q:v', String(Math.max(40, 100 - preset.crf * 2)), '-pix_fmt', 'yuv420p'];
    }
    if (useHw === 'h264_vaapi') {
      return ['-c:v', 'h264_vaapi', '-qp', String(preset.crf)];
    }
    if (useHw === 'h264_amf') {
      return ['-c:v', 'h264_amf', '-quality', 'speed', '-qp_i', String(preset.crf), '-qp_p', String(preset.crf)];
    }
    return [
      '-c:v',
      'libx264',
      '-preset',
      preset.preset,
      '-crf',
      String(preset.crf),
      '-pix_fmt',
      'yuv420p'
    ];
  };

  const remuxArgs = ['-map', '0:v:0', '-map', '0:a?', ...subtitleArgs, '-c', 'copy', '-movflags', '+faststart'];
  const remuxFilename = `${baseName}_remuxed.mp4`;
  const remuxCommand = `ffmpeg -i ${quoteArg(inspection.filename)} ${remuxArgs.join(' ')} ${quoteArg(remuxFilename)}`;

  // Audio-only file
  if (!inspection.hasVideoTrack) {
    return {
      scenario: 'AUDIO_ONLY',
      action: 'unsupported-audio-only',
      title: 'Audio-Only Container',
      summary: 'No video stream found; playing in audio visualizer mode.',
      reason: compatibility.reason,
      shouldOfferRemux: false,
      shouldOfferTranscode: false,
      preservesVideo: false,
      preservesAudio: true,
      preservesSubtitles: hasAnySubs,
      subtitleStrategy,
      outputContainer: 'mp4',
      outputExtension: 'mp4',
      outputFilename: `${baseName}.mp4`,
      videoArgs: [],
      audioArgs: canCopyAudio ? ['-c:a', 'copy'] : ['-c:a', 'aac', '-b:a', '192k'],
      subtitleArgs,
      recommendedCommand: remuxCommand,
      remuxCommand: null,
      estimatedOutputSizeRatio: 1,
      estimatedMinutesNote: 'N/A',
      warnings,
      quality,
      hardwareEncoder: null
    };
  }

  const videoUnsupported =
    compatibility.video === 'unsupported' ||
    Boolean(compatibility.runtimeVerifiedUnsupported) ||
    primaryVideo?.codecFamily === 'hevc' && compatibility.video !== 'supported';

  const needsContainerRemux =
    inspection.containerFamily === 'mkv' ||
    inspection.containerFamily === 'mov' ||
    inspection.containerFamily === 'avi';

  // ---- SCENARIO A: Unsupported Video (e.g. HEVC) + Compatible Audio (e.g. AAC) ----
  if (videoUnsupported && canCopyAudio) {
    const outputFilename = `${baseName}_h264.mp4`;
    const videoArgs = buildH264VideoArgs(hwEncoder);
    const audioArgs = inspection.hasAudioTrack ? ['-c:a', 'copy'] : [];
    const cmdParts = [
      'ffmpeg',
      '-i',
      quoteArg(inspection.filename),
      '-map',
      '0:v:0',
      '-map',
      '0:a?',
      ...subtitleArgs,
      ...videoArgs,
      ...audioArgs,
      '-movflags',
      '+faststart',
      quoteArg(outputFilename)
    ];

    if (primaryVideo?.width && primaryVideo.width >= 3800) {
      warnings.push('4K HEVC transcoding is CPU-intensive and may take longer without hardware acceleration.');
    }

    return {
      scenario: 'A',
      action: 'video-transcode',
      title: 'Transcode Video to H.264 (Copy Audio)',
      summary: `Converts ${primaryVideo?.codec || 'HEVC / H.265'} to browser-compatible H.264 (yuv420p) while copying ${primaryAudio?.codec || 'compatible'} audio losslessly.`,
      reason: `Remuxing alone cannot fix an unsupported video codec (${primaryVideo?.codec || 'HEVC'}). Only video transcoding makes it playable in ${compatibility.browserName}.`,
      shouldOfferRemux: false, // Explicitly DO NOT offer remux-only as a codec fix!
      shouldOfferTranscode: true,
      preservesVideo: false,
      preservesAudio: true,
      preservesSubtitles: hasAnySubs && preserveSubtitles,
      subtitleStrategy,
      outputContainer: 'mp4',
      outputExtension: 'mp4',
      outputFilename,
      videoArgs,
      audioArgs,
      subtitleArgs,
      recommendedCommand: cmdParts.join(' '),
      remuxCommand: null,
      estimatedOutputSizeRatio: preset.sizeFactor,
      estimatedMinutesNote: estimateConversionNote(inspection, preset.preset, Boolean(hwEncoder)),
      warnings,
      quality,
      hardwareEncoder: hwEncoder
    };
  }

  // ---- SCENARIO D: Unsupported Video + Unsupported Audio (e.g. HEVC + DTS / AC-3) ----
  if (videoUnsupported && !canCopyAudio) {
    const outputFilename = `${baseName}_compatible.mp4`;
    const videoArgs = buildH264VideoArgs(hwEncoder);
    const audioArgs = ['-c:a', 'aac', '-b:a', '192k'];
    const cmdParts = [
      'ffmpeg',
      '-i',
      quoteArg(inspection.filename),
      '-map',
      '0:v:0',
      '-map',
      '0:a?',
      ...subtitleArgs,
      ...videoArgs,
      ...audioArgs,
      '-movflags',
      '+faststart',
      quoteArg(outputFilename)
    ];

    return {
      scenario: 'D',
      action: 'full-transcode',
      title: 'Convert Video & Audio to H.264 / AAC',
      summary: `Transcodes ${primaryVideo?.codec || 'unsupported video'} to H.264 and ${primaryAudio?.codec || 'unsupported audio'} to AAC inside a fast-start MP4 container.`,
      reason: `Both the video codec (${primaryVideo?.codec || 'unknown'}) and audio codec (${primaryAudio?.codec || 'unknown'}) require conversion for ${compatibility.browserName}.`,
      shouldOfferRemux: false,
      shouldOfferTranscode: true,
      preservesVideo: false,
      preservesAudio: false,
      preservesSubtitles: hasAnySubs && preserveSubtitles,
      subtitleStrategy,
      outputContainer: 'mp4',
      outputExtension: 'mp4',
      outputFilename,
      videoArgs,
      audioArgs,
      subtitleArgs,
      recommendedCommand: cmdParts.join(' '),
      remuxCommand: null,
      estimatedOutputSizeRatio: preset.sizeFactor,
      estimatedMinutesNote: estimateConversionNote(inspection, preset.preset, Boolean(hwEncoder)),
      warnings,
      quality,
      hardwareEncoder: hwEncoder
    };
  }

  // ---- SCENARIO C: Compatible Video (H.264) + Incompatible Audio (AC-3 / E-AC-3 / DTS) ----
  if (!videoUnsupported && !canCopyAudio) {
    const outputFilename = `${baseName}_aac.mp4`;
    const videoArgs = ['-c:v', 'copy'];
    const audioArgs = ['-c:a', 'aac', '-b:a', '192k'];
    const cmdParts = [
      'ffmpeg',
      '-i',
      quoteArg(inspection.filename),
      '-map',
      '0:v:0',
      '-map',
      '0:a?',
      ...subtitleArgs,
      ...videoArgs,
      ...audioArgs,
      '-movflags',
      '+faststart',
      quoteArg(outputFilename)
    ];

    return {
      scenario: 'C',
      action: 'audio-transcode',
      title: 'Fix Audio Stream (Preserve Video)',
      summary: `Copies ${primaryVideo?.codec || 'H.264'} video losslessly (no re-encoding) and converts ${primaryAudio?.codec || 'audio'} to AAC.`,
      reason: `Your video stream is already browser-compatible, but ${primaryAudio?.codec || 'the audio codec'} is not natively supported in ${compatibility.browserName}.`,
      shouldOfferRemux: false,
      shouldOfferTranscode: true,
      preservesVideo: true,
      preservesAudio: false,
      preservesSubtitles: hasAnySubs && preserveSubtitles,
      subtitleStrategy,
      outputContainer: 'mp4',
      outputExtension: 'mp4',
      outputFilename,
      videoArgs,
      audioArgs,
      subtitleArgs,
      recommendedCommand: cmdParts.join(' '),
      remuxCommand: null,
      estimatedOutputSizeRatio: 1.0,
      estimatedMinutesNote: 'Usually under 15–30 seconds',
      warnings,
      quality,
      hardwareEncoder: null
    };
  }

  // ---- SCENARIO B: Compatible Video + Compatible Audio in MKV/MOV/AVI ----
  if (needsContainerRemux && compatibility.overall !== 'supported') {
    return {
      scenario: 'B',
      action: 'fast-remux',
      title: 'Fast Remux to MP4 (Lossless)',
      summary: `Rewraps ${primaryVideo?.codec || 'H.264'} and ${primaryAudio?.codec || 'AAC'} into an MP4 container in seconds with zero quality loss.`,
      reason: `${inspection.containerFormat} has limited browser support, even though both internal codecs are already browser-compatible.`,
      shouldOfferRemux: true,
      shouldOfferTranscode: false,
      preservesVideo: true,
      preservesAudio: true,
      preservesSubtitles: hasAnySubs && preserveSubtitles,
      subtitleStrategy,
      outputContainer: 'mp4',
      outputExtension: 'mp4',
      outputFilename: remuxFilename,
      videoArgs: ['-c:v', 'copy'],
      audioArgs: ['-c:a', 'copy'],
      subtitleArgs,
      recommendedCommand: remuxCommand,
      remuxCommand,
      estimatedOutputSizeRatio: 1.0,
      estimatedMinutesNote: 'Typically 2–10 seconds (disk speed)',
      warnings,
      quality,
      hardwareEncoder: null
    };
  }

  // ---- SCENARIO E: Fully Compatible Direct Playback ----
  return {
    scenario: 'E',
    action: 'play-direct',
    title: 'Play Original Directly',
    summary: 'No conversion required — all streams are compatible with your browser.',
    reason: compatibility.reason,
    shouldOfferRemux: needsContainerRemux,
    shouldOfferTranscode: false,
    preservesVideo: true,
    preservesAudio: true,
    preservesSubtitles: true,
    subtitleStrategy,
    outputContainer: 'mp4',
    outputExtension: 'mp4',
    outputFilename: remuxFilename,
    videoArgs: ['-c:v', 'copy'],
    audioArgs: ['-c:a', 'copy'],
    subtitleArgs,
    recommendedCommand: remuxCommand,
    remuxCommand: needsContainerRemux ? remuxCommand : null,
    estimatedOutputSizeRatio: 1.0,
    estimatedMinutesNote: 'No conversion needed',
    warnings,
    quality,
    hardwareEncoder: null
  };
}

function estimateConversionNote(
  inspection: MediaInspectionResult,
  preset: string,
  hasHw: boolean
): string {
  const durSec = inspection.duration || 0;
  const w = inspection.videoStreams[0]?.width || 1920;
  if (durSec <= 0) return hasHw ? 'Hardware-accelerated conversion available' : 'Depends on video length & CPU';
  // Realistic rough speed multiplier (x realtime)
  const baseSpeed = w >= 3800 ? 0.45 : w >= 1900 ? 1.8 : 4.0;
  const presetMult = preset === 'ultrafast' ? 1.8 : preset === 'veryfast' ? 1.25 : 0.85;
  const hwMult = hasHw ? 3.5 : 1.0;
  const estSec = Math.max(5, Math.round(durSec / (baseSpeed * presetMult * hwMult)));
  if (estSec < 60) return `Est. ~${estSec}s`;
  const mins = Math.ceil(estSec / 60);
  return `Est. ~${mins} min`;
}

export function formatDecisionActionLabel(action: ProcessingAction): string {
  switch (action) {
    case 'video-transcode':
      return 'Convert to Browser-Compatible Format';
    case 'full-transcode':
      return 'Convert Video & Audio to MP4';
    case 'audio-transcode':
      return 'Convert Audio to AAC (Keep Video)';
    case 'fast-remux':
      return 'Fast Remux to MP4';
    case 'play-direct':
      return 'Play Original';
    case 'unsupported-audio-only':
      return 'Audio-Only Playback';
  }
}
