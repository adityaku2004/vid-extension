import {
  MediaInspectionResult,
  VideoStreamInfo,
  AudioStreamInfo,
  SubtitleStreamInfo,
  CompatibilityLevel
} from '../types/codec';
import {
  inspectAndDiagnoseMkv,
  parseAvcCProfileLevel,
  parseHvcCProfileLevel,
  LANGUAGE_NAMES
} from './mkvDiagnostics';
import { computeFileFingerprint } from './libraryMetadata';

// ---------------- FourCC & Codec Normalization ----------------

function mapMkvVideoFamily(codecId: string): {
  family: VideoStreamInfo['codecFamily'];
  codec: string;
} {
  const id = codecId.toUpperCase();
  if (id === 'V_MPEG4/ISO/AVC') return { family: 'h264', codec: 'H.264 / AVC' };
  if (id === 'V_MPEGH/ISO/HEVC') return { family: 'hevc', codec: 'H.265 / HEVC' };
  if (id === 'V_AV1') return { family: 'av1', codec: 'AV1' };
  if (id === 'V_VP8') return { family: 'vp8', codec: 'VP8' };
  if (id === 'V_VP9') return { family: 'vp9', codec: 'VP9' };
  if (id === 'V_MPEG2') return { family: 'mpeg2', codec: 'MPEG-2' };
  if (id === 'V_MPEG1') return { family: 'mpeg1', codec: 'MPEG-1' };
  if (id === 'V_THEORA') return { family: 'theora', codec: 'Theora' };
  if (id.includes('MPEG4/ISO/ASP') || id.includes('MPEG4/ISO/SP') || id === 'V_MS/VFW/FOURCC') {
    return { family: 'mpeg4', codec: 'MPEG-4 / XviD / VC-1' };
  }
  if (id.startsWith('V_REAL')) return { family: 'realvideo', codec: 'RealVideo' };
  return { family: 'unknown', codec: codecId || 'Unknown Video' };
}

function mapMkvAudioFamily(codecId: string): {
  family: AudioStreamInfo['codecFamily'];
  codec: string;
} {
  const id = codecId.toUpperCase();
  if (id.startsWith('A_AAC')) return { family: 'aac', codec: id.includes('SBR') ? 'HE-AAC' : 'AAC' };
  if (id === 'A_MPEG/L3') return { family: 'mp3', codec: 'MP3' };
  if (id === 'A_AC3') return { family: 'ac3', codec: 'AC-3' };
  if (id === 'A_EAC3') return { family: 'eac3', codec: 'E-AC-3' };
  if (id.startsWith('A_DTS')) return { family: 'dts', codec: id.includes('LOSSLESS') ? 'DTS-HD MA' : 'DTS' };
  if (id === 'A_TRUEHD' || id === 'A_MLP') return { family: 'truehd', codec: 'Dolby TrueHD' };
  if (id === 'A_FLAC') return { family: 'flac', codec: 'FLAC' };
  if (id === 'A_OPUS') return { family: 'opus', codec: 'Opus' };
  if (id === 'A_VORBIS') return { family: 'vorbis', codec: 'Vorbis' };
  if (id.startsWith('A_PCM')) return { family: 'pcm', codec: 'PCM' };
  return { family: 'unknown', codec: codecId || 'Unknown Audio' };
}

function mapMp4VideoFamily(fourcc: string): {
  family: VideoStreamInfo['codecFamily'];
  codec: string;
} {
  const f = fourcc.trim();
  if (f === 'avc1' || f === 'avc3') return { family: 'h264', codec: 'H.264 / AVC' };
  if (f === 'hvc1' || f === 'hev1' || f === 'dvh1' || f === 'dvhe') {
    return { family: 'hevc', codec: f.startsWith('dv') ? 'Dolby Vision / HEVC' : 'H.265 / HEVC' };
  }
  if (f === 'av01') return { family: 'av1', codec: 'AV1' };
  if (f === 'vp08') return { family: 'vp8', codec: 'VP8' };
  if (f === 'vp09') return { family: 'vp9', codec: 'VP9' };
  if (f === 'mp4v' || f === 'xvid' || f === 'XVID' || f === 'DIVX' || f === 'FMP4') {
    return { family: 'mpeg4', codec: 'MPEG-4 Part 2' };
  }
  if (f === 'vc-1' || f === 'WVC1') return { family: 'vc1', codec: 'VC-1' };
  if (f === 'm2v1' || f === 'hdv1' || f === 'xdv1') return { family: 'mpeg2', codec: 'MPEG-2' };
  return { family: 'unknown', codec: fourcc || 'Unknown Video' };
}

function mapMp4AudioFamily(fourcc: string): {
  family: AudioStreamInfo['codecFamily'];
  codec: string;
} {
  const f = fourcc.trim();
  if (f === 'mp4a') return { family: 'aac', codec: 'AAC' };
  if (f === '.mp3' || f === 'mp3 ') return { family: 'mp3', codec: 'MP3' };
  if (f === 'ac-3') return { family: 'ac3', codec: 'AC-3' };
  if (f === 'ec-3') return { family: 'eac3', codec: 'E-AC-3' };
  if (f === 'dtsc' || f === 'dtsl' || f === 'dtse' || f === 'dtsh') return { family: 'dts', codec: 'DTS' };
  if (f === 'mlpa') return { family: 'truehd', codec: 'Dolby TrueHD' };
  if (f === 'fLaC') return { family: 'flac', codec: 'FLAC' };
  if (f === 'Opus') return { family: 'opus', codec: 'Opus' };
  if (f === 'sowt' || f === 'twos' || f === 'lpcm' || f === 'in24' || f === 'in32') {
    return { family: 'pcm', codec: 'PCM' };
  }
  return { family: 'unknown', codec: fourcc || 'Unknown Audio' };
}

function formatMkvSubtitleInfo(
  codecId: string,
  trackNumber: number,
  language?: string,
  title?: string,
  isDefault?: boolean,
  isForced?: boolean
): SubtitleStreamInfo {
  const id = codecId.toUpperCase();
  if (id.includes('UTF8') || id === 'S_TEXT/SRT') {
    return {
      trackNumber,
      codecId,
      format: 'SRT',
      language,
      title,
      isDefault,
      isForced,
      isTextBased: true,
      canCopyToMp4: true,
      preservationNote: 'Converted to MP4 mov_text & retained for overlay'
    };
  }
  if (id.includes('WEBVTT')) {
    return {
      trackNumber,
      codecId,
      format: 'WebVTT',
      language,
      title,
      isDefault,
      isForced,
      isTextBased: true,
      canCopyToMp4: true,
      preservationNote: 'Converted to MP4 mov_text & retained for overlay'
    };
  }
  if (id.includes('ASS') || id.includes('SSA')) {
    return {
      trackNumber,
      codecId,
      format: id.includes('SSA') ? 'SSA' : 'ASS',
      language,
      title,
      isDefault,
      isForced,
      isTextBased: true,
      canCopyToMp4: true,
      preservationNote: 'Converted to mov_text; styled ASS retained from original source'
    };
  }
  if (id.includes('HDMV') || id.includes('PGS')) {
    return {
      trackNumber,
      codecId,
      format: 'PGS (Bitmap)',
      language,
      title,
      isDefault,
      isForced,
      isTextBased: false,
      canCopyToMp4: false,
      preservationNote: 'Image-based subtitle cannot be embedded in MP4; original MKV kept as source'
    };
  }
  if (id.includes('VOBSUB')) {
    return {
      trackNumber,
      codecId,
      format: 'VobSub (Bitmap)',
      language,
      title,
      isDefault,
      isForced,
      isTextBased: false,
      canCopyToMp4: false,
      preservationNote: 'Image-based subtitle cannot be embedded in MP4; original MKV kept as source'
    };
  }
  return {
    trackNumber,
    codecId,
    format: codecId || 'Subtitle',
    language,
    title,
    isDefault,
    isForced,
    isTextBased: id.startsWith('S_TEXT'),
    canCopyToMp4: id.startsWith('S_TEXT'),
    preservationNote: 'Preserved when technically supported by target container'
  };
}

function buildVideoMimeCodec(stream: VideoStreamInfo): string | undefined {
  switch (stream.codecFamily) {
    case 'hevc':
      if (stream.bitDepth && stream.bitDepth >= 10) return 'hvc1.2.4.L120.90';
      return 'hvc1.1.6.L93.B0';
    case 'h264':
      if (stream.bitDepth && stream.bitDepth >= 10) return 'avc1.6e0028'; // Hi10P
      if (stream.profile === 'High') return 'avc1.640028';
      if (stream.profile === 'Baseline') return 'avc1.42E01E';
      return 'avc1.4D4028';
    case 'av1':
      return stream.bitDepth && stream.bitDepth >= 10
        ? 'av01.0.08M.10'
        : 'av01.0.08M.08';
    case 'vp9':
      return stream.bitDepth && stream.bitDepth >= 10
        ? 'vp09.02.10.10'
        : 'vp09.00.31.08';
    case 'vp8':
      return 'vp8';
    case 'theora':
      return 'theora';
    case 'mpeg4':
      return 'mp4v.20.9';
    default:
      return undefined;
  }
}

function buildAudioMimeCodec(stream: AudioStreamInfo): string | undefined {
  switch (stream.codecFamily) {
    case 'aac':
      return stream.codec === 'HE-AAC' ? 'mp4a.40.5' : 'mp4a.40.2';
    case 'mp3':
      return 'mp3';
    case 'opus':
      return 'opus';
    case 'vorbis':
      return 'vorbis';
    case 'flac':
      return 'flac';
    case 'ac3':
      return 'ac-3';
    case 'eac3':
      return 'ec-3';
    default:
      return undefined;
  }
}

// ---------------- ISOBMFF / MP4 / MOV Binary Box Parser ----------------

function readFourCC(view: DataView, offset: number): string {
  if (offset + 4 > view.byteLength) return '';
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

function readUint64(view: DataView, offset: number): number {
  const high = view.getUint32(offset, false);
  const low = view.getUint32(offset + 4, false);
  return high * 0x100000000 + low;
}

function decodeIso639Lang(packed: number): string {
  const c1 = ((packed >> 10) & 0x1f) + 0x60;
  const c2 = ((packed >> 5) & 0x1f) + 0x60;
  const c3 = (packed & 0x1f) + 0x60;
  const code = String.fromCharCode(c1, c2, c3).toLowerCase();
  if (!/^[a-z]{3}$/.test(code) || code === '```') return 'und';
  return LANGUAGE_NAMES[code] ? code : code;
}

interface IsoBox {
  type: string;
  start: number;
  headerSize: number;
  size: number;
  end: number;
}

function iterBoxes(view: DataView, start: number, end: number): IsoBox[] {
  const boxes: IsoBox[] = [];
  let pos = start;
  while (pos + 8 <= end && pos + 8 <= view.byteLength) {
    let size = view.getUint32(pos, false);
    const type = readFourCC(view, pos + 4);
    let headerSize = 8;
    if (size === 1) {
      if (pos + 16 > view.byteLength) break;
      size = readUint64(view, pos + 8);
      headerSize = 16;
    } else if (size === 0) {
      size = end - pos;
    }
    if (size < headerSize) break;
    const boxEnd = Math.min(end, pos + size);
    boxes.push({ type, start: pos, headerSize, size, end: boxEnd });
    pos = boxEnd;
    if (boxes.length > 5000) break;
  }
  return boxes;
}

async function readMoovBuffer(file: File | Blob): Promise<{
  ftypBrand: string;
  moov: Uint8Array | null;
  isIsoContainer: boolean;
}> {
  const probeLen = Math.min(file.size, 64 * 1024);
  const head = new DataView(await file.slice(0, probeLen).arrayBuffer());
  if (head.byteLength < 12) return { ftypBrand: '', moov: null, isIsoContainer: false };

  const firstType = readFourCC(head, 4);
  if (firstType !== 'ftyp' && firstType !== 'moov' && firstType !== 'wide' && firstType !== 'mdat' && firstType !== 'free') {
    return { ftypBrand: '', moov: null, isIsoContainer: false };
  }

  let ftypBrand = '';
  if (firstType === 'ftyp') {
    ftypBrand = readFourCC(head, 8);
  }

  // Walk top-level boxes via tiny header slices — works even on 10GB MP4 files where `moov` is at the end!
  const MAX_MOOV_BYTES = 16 * 1024 * 1024;
  let offset = 0;
  let steps = 0;
  while (offset + 8 <= file.size && steps < 64) {
    steps++;
    const hdrBuf = await file.slice(offset, Math.min(file.size, offset + 16)).arrayBuffer();
    if (hdrBuf.byteLength < 8) break;
    const hv = new DataView(hdrBuf);
    let boxSize = hv.getUint32(0, false);
    const boxType = readFourCC(hv, 4);
    let hdrSize = 8;
    if (boxSize === 1 && hdrBuf.byteLength >= 16) {
      boxSize = readUint64(hv, 8);
      hdrSize = 16;
    } else if (boxSize === 0) {
      boxSize = file.size - offset;
    }
    if (boxSize < hdrSize || offset + boxSize > file.size + 4) break;

    if (boxType === 'ftyp' && !ftypBrand && boxSize >= 12) {
      const ftypBuf = new DataView(await file.slice(offset, offset + 16).arrayBuffer());
      ftypBrand = readFourCC(ftypBuf, 8);
    }

    if (boxType === 'moov') {
      const len = Math.min(boxSize, MAX_MOOV_BYTES, file.size - offset);
      const moovBytes = new Uint8Array(await file.slice(offset, offset + len).arrayBuffer());
      return { ftypBrand, moov: moovBytes, isIsoContainer: true };
    }

    offset += boxSize;
  }

  return { ftypBrand, moov: null, isIsoContainer: firstType === 'ftyp' };
}

function parseIsoMoov(
  moov: Uint8Array,
  ftypBrand: string,
  file: File | Blob,
  filename: string
): Omit<MediaInspectionResult, 'inspectedAt'> {
  const view = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);
  const top = iterBoxes(view, 8, view.byteLength);

  let movieDuration: number | undefined;
  const videoStreams: VideoStreamInfo[] = [];
  const audioStreams: AudioStreamInfo[] = [];
  const subtitleStreams: SubtitleStreamInfo[] = [];
  const warnings: string[] = [];

  for (const box of top) {
    if (box.type === 'mvhd') {
      const p = box.start + box.headerSize;
      const version = view.getUint8(p);
      if (version === 1 && p + 32 <= box.end) {
        const timescale = view.getUint32(p + 20, false);
        const dur = readUint64(view, p + 24);
        if (timescale > 0 && dur > 0) movieDuration = dur / timescale;
      } else if (p + 20 <= box.end) {
        const timescale = view.getUint32(p + 12, false);
        const dur = view.getUint32(p + 16, false);
        if (timescale > 0 && dur > 0) movieDuration = dur / timescale;
      }
    }
  }

  let trackIndex = 0;
  for (const box of top) {
    if (box.type !== 'trak') continue;
    trackIndex++;
    const trakChildren = iterBoxes(view, box.start + box.headerSize, box.end);

    let trackId = trackIndex;
    let width = 0;
    let height = 0;
    let handlerType = '';
    let language = 'und';
    let trackDuration: number | undefined;
    let frameRate: number | undefined;
    let bitrate: number | undefined;
    let stsdBox: IsoBox | null = null;

    for (const tb of trakChildren) {
      if (tb.type === 'tkhd') {
        const p = tb.start + tb.headerSize;
        const version = view.getUint8(p);
        if (version === 1 && p + 96 <= tb.end) {
          trackId = view.getUint32(p + 20, false) || trackId;
          width = Math.round(view.getUint32(p + 88, false) / 65536);
          height = Math.round(view.getUint32(p + 92, false) / 65536);
        } else if (p + 84 <= tb.end) {
          trackId = view.getUint32(p + 12, false) || trackId;
          width = Math.round(view.getUint32(p + 76, false) / 65536);
          height = Math.round(view.getUint32(p + 80, false) / 65536);
        }
      } else if (tb.type === 'mdia') {
        for (const mb of iterBoxes(view, tb.start + tb.headerSize, tb.end)) {
          if (mb.type === 'mdhd') {
            const p = mb.start + mb.headerSize;
            const version = view.getUint8(p);
            if (version === 1 && p + 32 <= mb.end) {
              const ts = view.getUint32(p + 20, false);
              const dur = readUint64(view, p + 24);
              if (ts > 0 && dur > 0) trackDuration = dur / ts;
              language = decodeIso639Lang(view.getUint16(p + 32, false));
            } else if (p + 22 <= mb.end) {
              const ts = view.getUint32(p + 12, false);
              const dur = view.getUint32(p + 16, false);
              if (ts > 0 && dur > 0) trackDuration = dur / ts;
              language = decodeIso639Lang(view.getUint16(p + 20, false));
            }
          } else if (mb.type === 'hdlr') {
            const p = mb.start + mb.headerSize;
            if (p + 12 <= mb.end) {
              handlerType = readFourCC(view, p + 8);
            }
          } else if (mb.type === 'minf') {
            for (const minfb of iterBoxes(view, mb.start + mb.headerSize, mb.end)) {
              if (minfb.type === 'stbl') {
                for (const sb of iterBoxes(view, minfb.start + minfb.headerSize, minfb.end)) {
                  if (sb.type === 'stsd') stsdBox = sb;
                  else if (sb.type === 'stts' && trackDuration && trackDuration > 0) {
                    const p = sb.start + sb.headerSize;
                    if (p + 8 <= sb.end) {
                      const entryCount = view.getUint32(p + 4, false);
                      let totalSamples = 0;
                      let ep = p + 8;
                      for (let i = 0; i < Math.min(entryCount, 4096) && ep + 8 <= sb.end; i++) {
                        totalSamples += view.getUint32(ep, false);
                        ep += 8;
                      }
                      if (totalSamples > 1) {
                        const fps = totalSamples / trackDuration;
                        if (fps >= 1 && fps <= 240) frameRate = Math.round(fps * 1000) / 1000;
                      }
                    }
                  } else if (sb.type === 'stsz' && trackDuration && trackDuration > 0) {
                    const p = sb.start + sb.headerSize;
                    if (p + 12 <= sb.end) {
                      const sampleSize = view.getUint32(p + 4, false);
                      const sampleCount = view.getUint32(p + 8, false);
                      if (sampleSize > 0) {
                        bitrate = Math.round((sampleSize * sampleCount * 8) / trackDuration);
                      } else if (sampleCount > 0) {
                        let bytes = 0;
                        let ep = p + 12;
                        const cap = Math.min(sampleCount, 20000);
                        for (let i = 0; i < cap && ep + 4 <= sb.end; i++) {
                          bytes += view.getUint32(ep, false);
                          ep += 4;
                        }
                        if (cap > 0 && bytes > 0) {
                          const estTotal = (bytes / cap) * sampleCount;
                          bitrate = Math.round((estTotal * 8) / trackDuration);
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }

    if (!stsdBox || stsdBox.start + stsdBox.headerSize + 8 > stsdBox.end) continue;
    const entryStart = stsdBox.start + stsdBox.headerSize + 8;
    const entries = iterBoxes(view, entryStart, stsdBox.end);
    if (entries.length === 0) continue;
    const sampleEntry = entries[0];
    const fourcc = sampleEntry.type;

    if (handlerType === 'vide') {
      const mapped = mapMp4VideoFamily(fourcc);
      const entryP = sampleEntry.start + sampleEntry.headerSize;
      // VisualSampleEntry fixed fields end at offset +78 from payload start
      const codedW = entryP + 26 <= sampleEntry.end ? view.getUint16(entryP + 24, false) : 0;
      const codedH = entryP + 28 <= sampleEntry.end ? view.getUint16(entryP + 26, false) : 0;
      const finalW = width || codedW || undefined;
      const finalH = height || codedH || undefined;

      let profile: string | undefined;
      let level: string | undefined;
      let bitDepth = 8;
      let pixelFormat: string | undefined = 'yuv420p';

      if (entryP + 78 < sampleEntry.end) {
        const subBoxes = iterBoxes(view, entryP + 78, sampleEntry.end);
        for (const sub of subBoxes) {
          if (sub.type === 'avcC') {
            const payload = moov.subarray(sub.start + sub.headerSize, sub.end);
            const avc = parseAvcCProfileLevel(payload);
            profile = avc.profile;
            level = avc.level;
            if (avc.bitDepth) {
              bitDepth = avc.bitDepth;
              pixelFormat = bitDepth > 8 ? `yuv420p${bitDepth}le` : 'yuv420p';
            }
          } else if (sub.type === 'hvcC') {
            const payload = moov.subarray(sub.start + sub.headerSize, sub.end);
            const hevc = parseHvcCProfileLevel(payload);
            profile = hevc.profile;
            level = hevc.level;
            if (hevc.bitDepth) bitDepth = hevc.bitDepth;
            if (hevc.pixelFormat) pixelFormat = hevc.pixelFormat;
          } else if (sub.type === 'av1C') {
            const payload = moov.subarray(sub.start + sub.headerSize, sub.end);
            if (payload.length >= 3) {
              const highBitDepth = (payload[2] >> 6) & 1;
              const twelveBit = (payload[2] >> 5) & 1;
              bitDepth = twelveBit ? 12 : highBitDepth ? 10 : 8;
              pixelFormat = bitDepth > 8 ? `yuv420p${bitDepth}le` : 'yuv420p';
            }
          } else if (sub.type === 'vpcC') {
            const payload = moov.subarray(sub.start + sub.headerSize, sub.end);
            if (payload.length >= 8) {
              const prof = payload[4];
              const lvl = payload[5];
              const bd = (payload[6] >> 4) & 0x0f;
              profile = `Profile ${prof}`;
              level = (lvl / 10).toFixed(1);
              if (bd >= 8) {
                bitDepth = bd;
                pixelFormat = bitDepth > 8 ? `yuv420p${bitDepth}le` : 'yuv420p';
              }
            }
          } else if (sub.type === 'btrt' && !bitrate && sub.end - (sub.start + sub.headerSize) >= 12) {
            const avgBr = view.getUint32(sub.start + sub.headerSize + 8, false);
            if (avgBr > 0) bitrate = avgBr;
          }
        }
      }

      const stream: VideoStreamInfo = {
        trackNumber: trackId,
        codec: mapped.codec,
        codecFamily: mapped.family,
        codecId: fourcc,
        profile,
        level,
        width: finalW,
        height: finalH,
        resolution: finalW && finalH ? `${finalW}×${finalH}` : undefined,
        frameRate,
        bitrate,
        pixelFormat,
        bitDepth,
        aspectRatio: finalW && finalH ? (finalW / finalH).toFixed(2) + ':1' : undefined,
        language,
        compatibility: 'unknown'
      };
      stream.mimeCodecString = buildVideoMimeCodec(stream);
      videoStreams.push(stream);
    } else if (handlerType === 'soun') {
      const mapped = mapMp4AudioFamily(fourcc);
      const entryP = sampleEntry.start + sampleEntry.headerSize;
      // AudioSampleEntry: channels at +16 (uint16), sampleSize at +18, sampleRate at +24 (16.16 fixed)
      const channels = entryP + 18 <= sampleEntry.end ? view.getUint16(entryP + 16, false) : undefined;
      const bitDepth = entryP + 20 <= sampleEntry.end ? view.getUint16(entryP + 18, false) : undefined;
      const sampleRate = entryP + 28 <= sampleEntry.end ? Math.round(view.getUint32(entryP + 24, false) / 65536) : undefined;

      const stream: AudioStreamInfo = {
        trackNumber: trackId,
        codec: mapped.codec,
        codecFamily: mapped.family,
        codecId: fourcc,
        language,
        channels: channels || undefined,
        sampleRate: sampleRate || undefined,
        bitDepth: bitDepth || undefined,
        bitrate,
        compatibility: 'unknown'
      };
      stream.mimeCodecString = buildAudioMimeCodec(stream);
      audioStreams.push(stream);
    } else if (handlerType === 'sbtl' || handlerType === 'subt' || handlerType === 'text') {
      const fmt =
        fourcc === 'tx3g'
          ? 'MOV Text (TX3G)'
          : fourcc === 'wvtt'
            ? 'WebVTT'
            : fourcc === 'c608'
              ? 'CEA-608'
              : fourcc.toUpperCase();
      const isText = fourcc === 'tx3g' || fourcc === 'wvtt' || fourcc === 'text' || fourcc === 'c608';
      subtitleStreams.push({
        trackNumber: trackId,
        codecId: fourcc,
        format: fmt,
        language,
        isTextBased: isText,
        canCopyToMp4: isText,
        preservationNote: isText
          ? 'Copied directly into output MP4'
          : 'Retained using original file as subtitle source'
      });
    }
  }

  const isMov = ftypBrand === 'qt  ' || filename.toLowerCase().endsWith('.mov');
  const totalBitrate =
    movieDuration && movieDuration > 0 ? Math.round((file.size * 8) / movieDuration) : undefined;

  return {
    containerFormat: isMov ? 'QuickTime (MOV)' : 'MP4 (ISOBMFF)',
    containerFamily: isMov ? 'mov' : 'mp4',
    mimeType: isMov ? 'video/quicktime' : 'video/mp4',
    filename,
    fileSize: file.size,
    duration: movieDuration,
    totalBitrate,
    hasVideoTrack: videoStreams.length > 0,
    hasAudioTrack: audioStreams.length > 0,
    videoStreams,
    audioStreams,
    subtitleStreams,
    isCorrupted: false,
    inspectionWarnings: warnings
  };
}

// ---------------- Unified Public Inspector ----------------

export async function inspectMediaFile(file: File): Promise<MediaInspectionResult> {
  const filename = file.name || 'media';
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const fingerprint = await computeFileFingerprint(file);

  // 1. Check EBML / MKV / WebM magic bytes
  const head = new Uint8Array(await file.slice(0, Math.min(file.size, 16)).arrayBuffer());
  const isEbml =
    head.length >= 4 &&
    head[0] === 0x1a &&
    head[1] === 0x45 &&
    head[2] === 0xdf &&
    head[3] === 0xa3;

  if (isEbml) {
    const mkv = await inspectAndDiagnoseMkv(file, filename);
    const videoStreams: VideoStreamInfo[] = mkv.videoTracks.map((vt) => {
      const mapped = mapMkvVideoFamily(vt.codecId);
      const stream: VideoStreamInfo = {
        trackNumber: vt.trackNumber,
        codec: mapped.codec,
        codecFamily: mapped.family,
        codecId: vt.codecId,
        profile: vt.profile,
        level: vt.level,
        width: vt.pixelWidth,
        height: vt.pixelHeight,
        resolution: vt.pixelWidth && vt.pixelHeight ? `${vt.pixelWidth}×${vt.pixelHeight}` : undefined,
        frameRate: vt.frameRate,
        pixelFormat: vt.pixelFormat,
        bitDepth: vt.bitsPerChannel,
        aspectRatio:
          vt.displayWidth && vt.displayHeight
            ? `${(vt.displayWidth / vt.displayHeight).toFixed(2)}:1`
            : vt.pixelWidth && vt.pixelHeight
              ? `${(vt.pixelWidth / vt.pixelHeight).toFixed(2)}:1`
              : undefined,
        language: vt.language,
        title: vt.name,
        isDefault: vt.isDefault,
        isForced: vt.isForced,
        compatibility: 'unknown'
      };
      stream.mimeCodecString = buildVideoMimeCodec(stream);
      return stream;
    });

    const audioStreams: AudioStreamInfo[] = mkv.audioTracks.map((at) => {
      const mapped = mapMkvAudioFamily(at.codecId);
      const stream: AudioStreamInfo = {
        trackNumber: at.trackNumber,
        codec: mapped.codec,
        codecFamily: mapped.family,
        codecId: at.codecId,
        language: at.language,
        title: at.name,
        channels: at.channels,
        sampleRate: at.samplingFrequency ? Math.round(at.samplingFrequency) : undefined,
        bitDepth: at.bitDepth,
        isDefault: at.isDefault,
        isForced: at.isForced,
        compatibility: 'unknown'
      };
      stream.mimeCodecString = buildAudioMimeCodec(stream);
      return stream;
    });

    const subtitleStreams: SubtitleStreamInfo[] = mkv.subtitleRawTracks.map((st, idx) =>
      formatMkvSubtitleInfo(
        st.codecId,
        st.trackNumber || idx + 1,
        st.language,
        st.name,
        st.isDefault,
        st.isForced
      )
    );

    const isWebm = mkv.isWebm || ext === 'webm';
    return {
      containerFormat: isWebm ? 'WebM (EBML)' : 'Matroska (MKV)',
      containerFamily: isWebm ? 'webm' : 'mkv',
      mimeType: isWebm ? 'video/webm' : 'video/x-matroska',
      filename,
      fileSize: file.size,
      duration: mkv.duration,
      totalBitrate: mkv.bitrate,
      fingerprint,
      hasVideoTrack: videoStreams.length > 0,
      hasAudioTrack: audioStreams.length > 0,
      videoStreams,
      audioStreams,
      subtitleStreams,
      isCorrupted: mkv.isCorrupted,
      inspectionWarnings: mkv.isCorrupted
        ? ['Matroska container header appears truncated or unreadable.']
        : [],
      inspectedAt: Date.now()
    };
  }

  // 2. Check ISOBMFF / MP4 / MOV / M4V
  const iso = await readMoovBuffer(file);
  if (iso.isIsoContainer) {
    if (!iso.moov) {
      return {
        containerFormat: 'MP4 (ISOBMFF)',
        containerFamily: 'mp4',
        mimeType: file.type || 'video/mp4',
        filename,
        fileSize: file.size,
        fingerprint,
        hasVideoTrack: true,
        hasAudioTrack: true,
        videoStreams: [],
        audioStreams: [],
        subtitleStreams: [],
        isCorrupted: true,
        inspectionWarnings: ['MP4 moov atom could not be located — file may be truncated or incomplete.'],
        inspectedAt: Date.now()
      };
    }

    const parsed = parseIsoMoov(iso.moov, iso.ftypBrand, file, filename);
    return {
      ...parsed,
      fingerprint,
      inspectedAt: Date.now()
    };
  }

  // 3. AVI / RIFF detection
  const isAvi =
    head.length >= 12 &&
    head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46 &&
    head[8] === 0x41 && head[9] === 0x56 && head[10] === 0x49 && head[11] === 0x20;
  if (isAvi) {
    return {
      containerFormat: 'AVI (RIFF)',
      containerFamily: 'avi',
      mimeType: 'video/x-msvideo',
      filename,
      fileSize: file.size,
      fingerprint,
      hasVideoTrack: true,
      hasAudioTrack: true,
      videoStreams: [
        {
          trackNumber: 1,
          codec: 'AVI Legacy Video',
          codecFamily: 'mpeg4',
          codecId: 'AVI',
          compatibility: 'unsupported' as CompatibilityLevel,
          compatibilityNote: 'AVI containers are not natively supported in Firefox or Chromium.'
        }
      ],
      audioStreams: [],
      subtitleStreams: [],
      inspectionWarnings: ['AVI container requires conversion to H.264/AAC MP4 for browser playback.'],
      inspectedAt: Date.now()
    };
  }

  // 4. Ogg detection
  const isOgg =
    head.length >= 4 &&
    head[0] === 0x4f && head[1] === 0x67 && head[2] === 0x67 && head[3] === 0x53;
  if (isOgg) {
    return {
      containerFormat: 'Ogg',
      containerFamily: 'ogg',
      mimeType: 'video/ogg',
      filename,
      fileSize: file.size,
      fingerprint,
      hasVideoTrack: true,
      hasAudioTrack: true,
      videoStreams: [
        {
          trackNumber: 1,
          codec: 'Theora',
          codecFamily: 'theora',
          codecId: 'theora',
          mimeCodecString: 'theora',
          compatibility: 'unknown'
        }
      ],
      audioStreams: [
        {
          trackNumber: 2,
          codec: 'Vorbis / Opus',
          codecFamily: 'vorbis',
          codecId: 'vorbis',
          mimeCodecString: 'vorbis',
          compatibility: 'unknown'
        }
      ],
      subtitleStreams: [],
      inspectionWarnings: [],
      inspectedAt: Date.now()
    };
  }

  // 5. Fallback / Unknown or Corrupted
  const isVerySmall = file.size < 1024;
  return {
    containerFormat: ext ? ext.toUpperCase() : 'Unknown',
    containerFamily: 'unknown',
    mimeType: file.type || 'application/octet-stream',
    filename,
    fileSize: file.size,
    fingerprint,
    hasVideoTrack: !isVerySmall,
    hasAudioTrack: !isVerySmall,
    videoStreams: [],
    audioStreams: [],
    subtitleStreams: [],
    isCorrupted: isVerySmall,
    inspectionWarnings: isVerySmall
      ? ['File is too small to be a valid media file (possibly corrupted or empty).']
      : ['Container signature not recognized by header parser; relying on browser playback check.'],
    inspectedAt: Date.now()
  };
}
