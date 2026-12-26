import { SubtitleTrack } from '../types';
import { generateId } from './fileHelpers';

export interface MkvTrackDetails {
  trackNumber: number;
  trackUID?: number;
  trackType: number; // 1 = Video, 2 = Audio, 17 = Subtitle
  codecId: string;
  name?: string;
  language?: string;
  isDefault?: boolean;
  isForced?: boolean;
  // Video-specific
  pixelWidth?: number;
  pixelHeight?: number;
  displayWidth?: number;
  displayHeight?: number;
  bitsPerChannel?: number;
  chromaSubsamplingHorz?: number;
  chromaSubsamplingVert?: number;
  frameRate?: number;
  defaultDurationNs?: number;
  profile?: string;
  level?: string;
  pixelFormat?: string;
  // Audio-specific
  channels?: number;
  samplingFrequency?: number;
  bitDepth?: number;
}

export interface MkvDiagnosis {
  isMkv: boolean;
  isWebm: boolean;
  isCorrupted?: boolean;
  duration?: number; // seconds
  bitrate?: number; // bps
  hasVideoTrack: boolean;
  hasAudioTrack: boolean;
  videoTrack: MkvTrackDetails | null;
  audioTrack: MkvTrackDetails | null;
  videoTracks: MkvTrackDetails[];
  audioTracks: MkvTrackDetails[];
  subtitleRawTracks: MkvTrackDetails[];
  subtitleTracks: SubtitleTrack[];
  videoCodecName: string;
  audioCodecName: string;
  isBrowserCompatibleVideo: boolean;
  isAudioOnlyPlayable: boolean;
  issueDescription: string | null;
  solutionSummary: string | null;
  recommendedFfmpegCommand: string;
  losslessRemuxCommand: string;
}

// Friendly Codec Names (conservative defaults; real browser probing refines these in codecCompatibility.ts)
const VIDEO_CODEC_NAMES: Record<string, { name: string; compatible: boolean; notes: string }> = {
  'V_MPEG4/ISO/AVC': {
    name: 'H.264 / AVC (Advanced Video Coding)',
    compatible: true,
    notes: 'Widely supported in modern browsers (8-bit yuv420p profile).'
  },
  'V_VP8': {
    name: 'VP8',
    compatible: true,
    notes: 'Natively supported in Firefox, Chrome, and Edge.'
  },
  'V_VP9': {
    name: 'VP9',
    compatible: true,
    notes: 'Natively supported in Firefox, Chrome, and Edge.'
  },
  'V_AV1': {
    name: 'AV1 (AOMedia Video 1)',
    compatible: true,
    notes: 'Supported in modern browsers with AV1 decoders.'
  },
  'V_MPEGH/ISO/HEVC': {
    name: 'HEVC / H.265 (High Efficiency Video Coding)',
    compatible: false,
    notes: 'Typically unsupported in Firefox and browsers without OS hardware HEVC decoding.'
  },
  'V_MPEG2': {
    name: 'MPEG-2 Video (DVD/Broadcast standard)',
    compatible: false,
    notes: 'Not supported by browser HTML5 video decoders.'
  },
  'V_MPEG1': {
    name: 'MPEG-1 Video',
    compatible: false,
    notes: 'Not supported in HTML5 browser engines.'
  },
  'V_MPEG4/ISO/ASP': {
    name: 'MPEG-4 Part 2 (ASP / XviD / DivX)',
    compatible: false,
    notes: 'Legacy video codec not decoded by standard browser engines.'
  },
  'V_MPEG4/ISO/SP': {
    name: 'MPEG-4 Part 2 (Simple Profile)',
    compatible: false,
    notes: 'Legacy video codec not decoded by standard browser engines.'
  },
  'V_MS/VFW/FOURCC': {
    name: 'MPEG-4 Part 2 / XviD / DivX / VC-1',
    compatible: false,
    notes: 'Legacy VFW codec not decoded by standard browser engines.'
  },
  'V_THEORA': {
    name: 'Ogg Theora',
    compatible: true,
    notes: 'Supported in Firefox.'
  },
  'V_REAL/RV40': {
    name: 'RealVideo 4.0',
    compatible: false,
    notes: 'Proprietary format not supported by browsers.'
  }
};

const AUDIO_CODEC_NAMES: Record<string, { name: string; compatible: boolean }> = {
  'A_AAC': { name: 'AAC (Advanced Audio Coding)', compatible: true },
  'A_AAC/MPEG2/LC': { name: 'AAC-LC', compatible: true },
  'A_AAC/MPEG4/LC': { name: 'AAC-LC', compatible: true },
  'A_AAC/MPEG4/LC/SBR': { name: 'HE-AAC', compatible: true },
  'A_MPEG/L3': { name: 'MP3 (MPEG Layer 3)', compatible: true },
  'A_OPUS': { name: 'Opus Interactive Audio', compatible: true },
  'A_VORBIS': { name: 'Ogg Vorbis', compatible: true },
  'A_FLAC': { name: 'FLAC (Free Lossless Audio Codec)', compatible: true },
  'A_AC3': { name: 'Dolby Digital AC-3', compatible: false },
  'A_EAC3': { name: 'Dolby Digital Plus (E-AC-3)', compatible: false },
  'A_TRUEHD': { name: 'Dolby TrueHD', compatible: false },
  'A_MLP': { name: 'Dolby MLP', compatible: false },
  'A_DTS': { name: 'DTS Digital Surround', compatible: false },
  'A_DTS/EXPRESS': { name: 'DTS Express', compatible: false },
  'A_DTS/LOSSLESS': { name: 'DTS-HD Master Audio', compatible: false },
  'A_PCM/INT/LIT': { name: 'PCM (Little-Endian)', compatible: false },
  'A_PCM/INT/BIG': { name: 'PCM (Big-Endian)', compatible: false },
  'A_PCM/FLOAT/IEEE': { name: 'PCM (Float)', compatible: false }
};

export const LANGUAGE_NAMES: Record<string, string> = {
  eng: 'English', en: 'English', jpn: 'Japanese', ja: 'Japanese',
  spa: 'Spanish', es: 'Spanish', fre: 'French', fra: 'French', fr: 'French',
  ger: 'German', deu: 'German', de: 'German', ita: 'Italian', it: 'Italian',
  por: 'Portuguese', pt: 'Portuguese', rus: 'Russian', ru: 'Russian',
  chi: 'Chinese', zho: 'Chinese', zh: 'Chinese', kor: 'Korean', ko: 'Korean',
  ara: 'Arabic', ar: 'Arabic', hin: 'Hindi', hi: 'Hindi', vie: 'Vietnamese',
  vi: 'Vietnamese', tha: 'Thai', th: 'Thai', pol: 'Polish', pl: 'Polish',
  dut: 'Dutch', nld: 'Dutch', nl: 'Dutch', swe: 'Swedish', sv: 'Swedish',
  und: 'Undetermined'
};

function readElementId(data: Uint8Array, offset: number): { id: number; length: number } | null {
  if (offset >= data.length) return null;
  const firstByte = data[offset];
  if (firstByte === 0) return null;

  let length = 1;
  let mask = 0x80;
  while ((firstByte & mask) === 0 && length <= 4) {
    mask >>= 1;
    length++;
  }

  if (length > 4 || offset + length > data.length) return null;

  let id = 0;
  for (let i = 0; i < length; i++) {
    id = (id << 8) | data[offset + i];
  }

  return { id: id >>> 0, length };
}

function readDataSize(data: Uint8Array, offset: number): { size: number; length: number; unknown: boolean } | null {
  if (offset >= data.length) return null;
  const firstByte = data[offset];
  if (firstByte === 0) return null;

  let length = 1;
  let mask = 0x80;
  while ((firstByte & mask) === 0 && length <= 8) {
    mask >>= 1;
    length++;
  }

  if (length > 8 || offset + length > data.length) return null;

  let allOnes = (firstByte & (mask - 1)) === (mask - 1);
  let size = firstByte & (mask - 1);
  for (let i = 1; i < length; i++) {
    const b = data[offset + i];
    if (b !== 0xff) allOnes = false;
    size = size * 256 + b;
  }

  return { size, length, unknown: allOnes };
}

function readUint(data: Uint8Array, offset: number, length: number): number {
  if (length <= 0 || offset + length > data.length) return 0;
  let val = 0;
  for (let i = 0; i < length; i++) {
    val = val * 256 + data[offset + i];
  }
  return val;
}

function readFloat(data: Uint8Array, offset: number, length: number): number {
  if (offset + length > data.length) return 0;
  if (length === 4) {
    const view = new DataView(data.buffer, data.byteOffset + offset, 4);
    return view.getFloat32(0, false);
  }
  if (length === 8) {
    const view = new DataView(data.buffer, data.byteOffset + offset, 8);
    return view.getFloat64(0, false);
  }
  return 0;
}

function readUtf8(data: Uint8Array, offset: number, length: number): string {
  if (length <= 0 || offset + length > data.length) return '';
  const slice = data.subarray(offset, offset + length);
  const decoder = new TextDecoder('utf-8');
  return decoder.decode(slice).replace(/\0/g, '').trim();
}

export function parseAvcCProfileLevel(buf: Uint8Array): { profile?: string; level?: string; bitDepth?: number } {
  if (!buf || buf.length < 4) return {};
  const profileIdc = buf[1];
  const levelIdc = buf[3];
  const profileMap: Record<number, string> = {
    66: 'Baseline',
    77: 'Main',
    88: 'Extended',
    100: 'High',
    110: 'High 10 (Hi10P)',
    122: 'High 4:2:2',
    244: 'High 4:4:4 Predictive'
  };
  const bitDepth = profileIdc === 110 || profileIdc === 122 || profileIdc === 244 ? 10 : 8;
  return {
    profile: profileMap[profileIdc] || `Profile ${profileIdc}`,
    level: (levelIdc / 10).toFixed(1),
    bitDepth
  };
}

export function parseHvcCProfileLevel(buf: Uint8Array): {
  profile?: string;
  level?: string;
  bitDepth?: number;
  pixelFormat?: string;
} {
  if (!buf || buf.length < 19) return {};
  const generalProfileIdc = buf[1] & 0x1f;
  const generalLevelIdc = buf[12];
  const chromaFormatIdc = buf[16] & 0x03;
  const bitDepthLuma = (buf[17] & 0x07) + 8;

  const profileMap: Record<number, string> = {
    1: 'Main',
    2: 'Main 10',
    3: 'Main Still Picture',
    4: 'Format Range Extensions'
  };
  const chromaMap: Record<number, string> = {
    0: 'gray',
    1: 'yuv420p',
    2: 'yuv422p',
    3: 'yuv444p'
  };
  const basePix = chromaMap[chromaFormatIdc] || 'yuv420p';
  const pixelFormat = bitDepthLuma > 8 ? `${basePix}${bitDepthLuma}le` : basePix;

  return {
    profile: profileMap[generalProfileIdc] || `Profile ${generalProfileIdc}`,
    level: (generalLevelIdc / 30).toFixed(1),
    bitDepth: bitDepthLuma,
    pixelFormat
  };
}

function inferPixelFormat(track: MkvTrackDetails): string | undefined {
  if (track.pixelFormat) return track.pixelFormat;
  if (track.bitsPerChannel && track.bitsPerChannel > 8) {
    if (track.chromaSubsamplingHorz === 1 && track.chromaSubsamplingVert === 0) {
      return `yuv422p${track.bitsPerChannel}le`;
    }
    if (track.chromaSubsamplingHorz === 0 && track.chromaSubsamplingVert === 0) {
      return `yuv444p${track.bitsPerChannel}le`;
    }
    return `yuv420p${track.bitsPerChannel}le`;
  }
  if (track.chromaSubsamplingHorz === 1 && track.chromaSubsamplingVert === 0) return 'yuv422p';
  if (track.chromaSubsamplingHorz === 0 && track.chromaSubsamplingVert === 0) return 'yuv444p';
  if (track.codecId === 'V_MPEG4/ISO/AVC' || track.codecId === 'V_MPEGH/ISO/HEVC' || track.codecId === 'V_VP9' || track.codecId === 'V_AV1') {
    return 'yuv420p';
  }
  return undefined;
}

/**
 * Parses and diagnoses an MKV / WebM file for video/audio/subtitle codecs, profile, level,
 * duration, bitrate, and pixel format without loading the whole file into memory.
 */
export async function inspectAndDiagnoseMkv(file: File | Blob, filename: string = 'media.mkv'): Promise<MkvDiagnosis> {
  const safeBaseName = filename.replace(/\.[^/.]+$/, '');
  const defaultDiagnosis: MkvDiagnosis = {
    isMkv: false,
    isWebm: false,
    hasVideoTrack: true,
    hasAudioTrack: true,
    videoTrack: null,
    audioTrack: null,
    videoTracks: [],
    audioTracks: [],
    subtitleRawTracks: [],
    subtitleTracks: [],
    videoCodecName: 'Unknown Video',
    audioCodecName: 'Unknown Audio',
    isBrowserCompatibleVideo: true,
    isAudioOnlyPlayable: false,
    issueDescription: null,
    solutionSummary: null,
    recommendedFfmpegCommand: `ffmpeg -i "${filename}" -map 0:v:0 -map 0:a? -c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p -c:a copy -movflags +faststart "${safeBaseName}_h264.mp4"`,
    losslessRemuxCommand: `ffmpeg -i "${filename}" -map 0:v:0 -map 0:a? -c copy -movflags +faststart "${safeBaseName}_remuxed.mp4"`
  };

  try {
    const MAX_HEADER_SIZE = Math.min(file.size, 16 * 1024 * 1024); // 16MB header slice only
    const arrayBuffer = await file.slice(0, MAX_HEADER_SIZE).arrayBuffer();
    const data = new Uint8Array(arrayBuffer);

    // Check EBML signature 0x1A45DFA3
    if (data.length < 4 || data[0] !== 0x1A || data[1] !== 0x45 || data[2] !== 0xDF || data[3] !== 0xA3) {
      return defaultDiagnosis;
    }

    let offset = 0;
    let isWebm = false;
    let timecodeScale = 1_000_000; // default 1ms in ns
    let rawDuration = 0;
    let foundTracks = false;
    const tracks: MkvTrackDetails[] = [];
    const subtitleTracksMap = new Map<number, { track: MkvTrackDetails; codecPrivate?: Uint8Array }>();

    while (offset < data.length - 4) {
      const elemIdInfo = readElementId(data, offset);
      if (!elemIdInfo) {
        offset++;
        continue;
      }
      offset += elemIdInfo.length;

      const sizeInfo = readDataSize(data, offset);
      if (!sizeInfo) {
        offset++;
        continue;
      }
      offset += sizeInfo.length;

      const elemId = elemIdInfo.id;
      const elemSize = sizeInfo.size;
      const elemEnd = sizeInfo.unknown ? data.length : Math.min(data.length, offset + elemSize);

      // EBML Header (0x1A45DFA3) — inspect DocType to distinguish WebM vs Matroska
      if (elemId === 0x1A45DFA3) {
        let hOffset = offset;
        while (hOffset < elemEnd - 2) {
          const hId = readElementId(data, hOffset);
          if (!hId) break;
          hOffset += hId.length;
          const hSz = readDataSize(data, hOffset);
          if (!hSz) break;
          hOffset += hSz.length;
          if (hId.id === 0x4282) {
            const docType = readUtf8(data, hOffset, hSz.size).toLowerCase();
            if (docType === 'webm') isWebm = true;
          }
          hOffset += hSz.size;
        }
        offset = elemEnd;
        continue;
      }

      // Segment (0x18538067) — descend into children
      if (elemId === 0x18538067) {
        continue;
      }

      // Info (0x1549A966) — TimecodeScale & Duration
      if (elemId === 0x1549A966) {
        let iOffset = offset;
        while (iOffset < elemEnd - 2) {
          const fId = readElementId(data, iOffset);
          if (!fId) break;
          iOffset += fId.length;
          const fSz = readDataSize(data, iOffset);
          if (!fSz) break;
          iOffset += fSz.length;
          if (fId.id === 0x2AD7B1) {
            const parsedScale = readUint(data, iOffset, fSz.size);
            if (parsedScale > 0) timecodeScale = parsedScale;
          } else if (fId.id === 0x4489) {
            const parsedDur = readFloat(data, iOffset, fSz.size);
            if (parsedDur > 0 && isFinite(parsedDur)) rawDuration = parsedDur;
          }
          iOffset += fSz.size;
        }
        offset = elemEnd;
        continue;
      }

      // Tracks (0x1654AE6B)
      if (elemId === 0x1654AE6B) {
        foundTracks = true;
        let tracksOffset = offset;
        while (tracksOffset < elemEnd && tracksOffset < data.length - 4) {
          const trackEntryId = readElementId(data, tracksOffset);
          if (!trackEntryId) break;
          tracksOffset += trackEntryId.length;
          const trackEntrySize = readDataSize(data, tracksOffset);
          if (!trackEntrySize) break;
          tracksOffset += trackEntrySize.length;

          const entryEnd = trackEntrySize.unknown
            ? elemEnd
            : Math.min(data.length, tracksOffset + trackEntrySize.size);

          if (trackEntryId.id === 0xAE) {
            let entryOffset = tracksOffset;
            const currentTrack: MkvTrackDetails = {
              trackNumber: 0,
              trackType: 0,
              codecId: '',
              isDefault: true
            };
            let codecPrivate: Uint8Array | undefined;

            while (entryOffset < entryEnd && entryOffset < data.length - 2) {
              const fieldId = readElementId(data, entryOffset);
              if (!fieldId) break;
              entryOffset += fieldId.length;
              const fieldSize = readDataSize(data, entryOffset);
              if (!fieldSize) break;
              entryOffset += fieldSize.length;
              const fieldEnd = Math.min(data.length, entryOffset + fieldSize.size);

              if (fieldId.id === 0xD7) {
                currentTrack.trackNumber = readUint(data, entryOffset, fieldSize.size);
              } else if (fieldId.id === 0x73C5) {
                currentTrack.trackUID = readUint(data, entryOffset, fieldSize.size);
              } else if (fieldId.id === 0x83) {
                currentTrack.trackType = readUint(data, entryOffset, fieldSize.size);
              } else if (fieldId.id === 0x86) {
                currentTrack.codecId = readUtf8(data, entryOffset, fieldSize.size);
              } else if (fieldId.id === 0x536E) {
                currentTrack.name = readUtf8(data, entryOffset, fieldSize.size);
              } else if (fieldId.id === 0x22B59C || fieldId.id === 0x22B59D) {
                currentTrack.language = readUtf8(data, entryOffset, fieldSize.size).toLowerCase();
              } else if (fieldId.id === 0x88) {
                currentTrack.isDefault = readUint(data, entryOffset, fieldSize.size) === 1;
              } else if (fieldId.id === 0x55AA) {
                currentTrack.isForced = readUint(data, entryOffset, fieldSize.size) === 1;
              } else if (fieldId.id === 0x23E383) {
                currentTrack.defaultDurationNs = readUint(data, entryOffset, fieldSize.size);
                if (currentTrack.defaultDurationNs > 0) {
                  const fps = 1_000_000_000 / currentTrack.defaultDurationNs;
                  if (fps > 1 && fps < 240) currentTrack.frameRate = Math.round(fps * 1000) / 1000;
                }
              } else if (fieldId.id === 0x63A2) {
                codecPrivate = data.slice(entryOffset, fieldEnd);
              } else if (fieldId.id === 0xE0) {
                let vOffset = entryOffset;
                while (vOffset < fieldEnd && vOffset < data.length - 2) {
                  const vField = readElementId(data, vOffset);
                  if (!vField) break;
                  vOffset += vField.length;
                  const vSize = readDataSize(data, vOffset);
                  if (!vSize) break;
                  vOffset += vSize.length;
                  const vEnd = Math.min(data.length, vOffset + vSize.size);

                  if (vField.id === 0xB0) currentTrack.pixelWidth = readUint(data, vOffset, vSize.size);
                  else if (vField.id === 0xBA) currentTrack.pixelHeight = readUint(data, vOffset, vSize.size);
                  else if (vField.id === 0x54B0) currentTrack.displayWidth = readUint(data, vOffset, vSize.size);
                  else if (vField.id === 0x54BA) currentTrack.displayHeight = readUint(data, vOffset, vSize.size);
                  else if (vField.id === 0x2383E3) {
                    const fr = readFloat(data, vOffset, vSize.size);
                    if (fr > 0 && fr < 240) currentTrack.frameRate = Math.round(fr * 1000) / 1000;
                  } else if (vField.id === 0x55B0) {
                    let cOffset = vOffset;
                    while (cOffset < vEnd && cOffset < data.length - 2) {
                      const cField = readElementId(data, cOffset);
                      if (!cField) break;
                      cOffset += cField.length;
                      const cSize = readDataSize(data, cOffset);
                      if (!cSize) break;
                      cOffset += cSize.length;
                      if (cField.id === 0x55B7) currentTrack.bitsPerChannel = readUint(data, cOffset, cSize.size);
                      else if (cField.id === 0x55B5) currentTrack.chromaSubsamplingHorz = readUint(data, cOffset, cSize.size);
                      else if (cField.id === 0x55B6) currentTrack.chromaSubsamplingVert = readUint(data, cOffset, cSize.size);
                      cOffset += cSize.size;
                    }
                  }
                  vOffset = vEnd;
                }
              } else if (fieldId.id === 0xE1) {
                let aOffset = entryOffset;
                while (aOffset < fieldEnd && aOffset < data.length - 2) {
                  const aField = readElementId(data, aOffset);
                  if (!aField) break;
                  aOffset += aField.length;
                  const aSize = readDataSize(data, aOffset);
                  if (!aSize) break;
                  aOffset += aSize.length;

                  if (aField.id === 0x9F) currentTrack.channels = readUint(data, aOffset, aSize.size);
                  else if (aField.id === 0xB5) currentTrack.samplingFrequency = readFloat(data, aOffset, aSize.size);
                  else if (aField.id === 0x6264) currentTrack.bitDepth = readUint(data, aOffset, aSize.size);
                  aOffset += aSize.size;
                }
              }

              entryOffset = fieldEnd;
            }

            // Enrich H.264 / HEVC tracks from CodecPrivate (avcC / hvcC)
            if (codecPrivate) {
              if (currentTrack.codecId === 'V_MPEG4/ISO/AVC') {
                const avc = parseAvcCProfileLevel(codecPrivate);
                if (avc.profile) currentTrack.profile = avc.profile;
                if (avc.level) currentTrack.level = avc.level;
                if (avc.bitDepth && !currentTrack.bitsPerChannel) currentTrack.bitsPerChannel = avc.bitDepth;
              } else if (currentTrack.codecId === 'V_MPEGH/ISO/HEVC') {
                const hevc = parseHvcCProfileLevel(codecPrivate);
                if (hevc.profile) currentTrack.profile = hevc.profile;
                if (hevc.level) currentTrack.level = hevc.level;
                if (hevc.bitDepth && !currentTrack.bitsPerChannel) currentTrack.bitsPerChannel = hevc.bitDepth;
                if (hevc.pixelFormat) currentTrack.pixelFormat = hevc.pixelFormat;
              }
            }

            if (currentTrack.trackType === 1 || currentTrack.codecId.startsWith('V_')) {
              currentTrack.pixelFormat = inferPixelFormat(currentTrack);
            }

            tracks.push(currentTrack);

            if (
              currentTrack.trackType === 17 ||
              currentTrack.codecId.startsWith('S_TEXT') ||
              currentTrack.codecId.startsWith('S_SSA') ||
              currentTrack.codecId.startsWith('S_ASS') ||
              currentTrack.codecId.startsWith('S_HDMV') ||
              currentTrack.codecId.startsWith('S_VOBSUB')
            ) {
              subtitleTracksMap.set(currentTrack.trackNumber || tracks.length, {
                track: currentTrack,
                codecPrivate
              });
            }
          }

          tracksOffset = entryEnd;
        }

        // Stop once we have both Info and Tracks
        if (rawDuration > 0 || tracksOffset >= data.length - 8) break;
        offset = elemEnd;
        continue;
      }

      // Stop scanning once we hit Cluster (0x1F43B675)
      if (elemId === 0x1F43B675) {
        break;
      }

      offset = elemEnd;
    }

    const duration = rawDuration > 0 ? (rawDuration * timecodeScale) / 1_000_000_000 : undefined;
    const bitrate = duration && duration > 0 ? Math.round((file.size * 8) / duration) : undefined;

    const videoTracks = tracks.filter((t) => t.trackType === 1 || t.codecId.startsWith('V_'));
    const audioTracks = tracks.filter((t) => t.trackType === 2 || t.codecId.startsWith('A_'));
    const subtitleRawTracks = Array.from(subtitleTracksMap.values()).map((s) => s.track);

    const videoTrack = videoTracks[0] || null;
    const audioTrack = audioTracks[0] || null;

    const vCodecEntry = videoTrack ? VIDEO_CODEC_NAMES[videoTrack.codecId] : null;
    const aCodecEntry = audioTrack ? AUDIO_CODEC_NAMES[audioTrack.codecId] : null;

    const videoCodecName = vCodecEntry?.name || videoTrack?.codecId || 'Unknown Video Codec';
    const audioCodecName = aCodecEntry?.name || audioTrack?.codecId || 'No Audio Track';

    let isBrowserCompatibleVideo = true;
    let issueDescription: string | null = null;
    let solutionSummary: string | null = null;

    if (!videoTrack) {
      isBrowserCompatibleVideo = false;
      issueDescription = foundTracks
        ? 'This Matroska file contains no video stream (audio-only container).'
        : 'Matroska container header appears truncated or corrupted.';
      solutionSummary = foundTracks
        ? 'Playing in Audio Mode with real-time visualizer.'
        : 'Try opening another copy or verify the file with FFmpeg.';
    } else if (vCodecEntry && !vCodecEntry.compatible) {
      isBrowserCompatibleVideo = false;
      issueDescription = `Video is encoded in ${videoCodecName}${videoTrack.profile ? ` (${videoTrack.profile})` : ''}. The browser cannot decode this video codec natively.`;
      solutionSummary = 'Transcode the video stream to H.264 (libx264, yuv420p) while preserving compatible audio streams.';
    } else if (videoTrack.bitsPerChannel && videoTrack.bitsPerChannel > 8 && videoTrack.codecId.includes('AVC')) {
      isBrowserCompatibleVideo = false;
      issueDescription = `Video is encoded in ${videoTrack.bitsPerChannel}-bit H.264 (Hi10P), which standard browser decoders cannot render directly.`;
      solutionSummary = 'Transcode video to 8-bit H.264 (yuv420p) while copying compatible audio streams.';
    }

    const isAudioOnlyPlayable =
      !isBrowserCompatibleVideo && (audioTrack !== null || aCodecEntry?.compatible === true);

    const subtitleTracks: SubtitleTrack[] = [];
    let subIdx = 1;
    for (const [, item] of subtitleTracksMap) {
      const lang = item.track.language || 'und';
      const langLabel = LANGUAGE_NAMES[lang] || lang.toUpperCase();
      const trackName = item.track.name
        ? `${item.track.name} [MKV Embedded]`
        : `${langLabel} (Track ${subIdx}) [MKV Embedded]`;
      const formatBadge = item.track.codecId.includes('ASS')
        ? 'ASS'
        : item.track.codecId.includes('SSA')
          ? 'SSA'
          : item.track.codecId.includes('WEBVTT')
            ? 'WebVTT'
            : item.track.codecId.includes('PGS')
              ? 'PGS'
              : item.track.codecId.includes('VOBSUB')
                ? 'VobSub'
                : 'SRT';
      subtitleTracks.push({
        id: `mkv-sub-${item.track.trackNumber}-${generateId()}`,
        label: trackName,
        language: lang,
        format: formatBadge,
        codecId: item.track.codecId,
        trackNumber: item.track.trackNumber,
        isDefault: item.track.isDefault,
        isForced: item.track.isForced,
        isCustom: false,
        cues: []
      });
      subIdx++;
    }

    const audioCompatible = aCodecEntry ? aCodecEntry.compatible : false;
    const audioArgs = !audioTrack
      ? ''
      : audioCompatible
        ? '-c:a copy'
        : '-c:a aac -b:a 192k';

    const recommendedFfmpegCommand = isBrowserCompatibleVideo && !audioCompatible && audioTrack
      ? `ffmpeg -i "${filename}" -map 0:v:0 -map 0:a? -c:v copy -c:a aac -b:a 192k -movflags +faststart "${safeBaseName}_aac.mp4"`
      : isBrowserCompatibleVideo
        ? `ffmpeg -i "${filename}" -map 0:v:0 -map 0:a? -c copy -movflags +faststart "${safeBaseName}_remuxed.mp4"`
        : `ffmpeg -i "${filename}" -map 0:v:0 -map 0:a? -c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p ${audioArgs} -movflags +faststart "${safeBaseName}_h264.mp4"`.replace(/\s+/g, ' ');

    const losslessRemuxCommand = `ffmpeg -i "${filename}" -map 0:v:0 -map 0:a? -c copy -movflags +faststart "${safeBaseName}_remuxed.mp4"`;

    return {
      isMkv: true,
      isWebm,
      isCorrupted: !foundTracks,
      duration,
      bitrate,
      hasVideoTrack: videoTrack !== null,
      hasAudioTrack: audioTrack !== null,
      videoTrack,
      audioTrack,
      videoTracks,
      audioTracks,
      subtitleRawTracks,
      subtitleTracks,
      videoCodecName,
      audioCodecName,
      isBrowserCompatibleVideo,
      isAudioOnlyPlayable,
      issueDescription,
      solutionSummary,
      recommendedFfmpegCommand,
      losslessRemuxCommand
    };
  } catch (err) {
    console.warn('Error inspecting MKV container:', err);
    return { ...defaultDiagnosis, isCorrupted: true };
  }
}
