import { SubtitleCue, SubtitleTrack } from '../types';
import { generateId } from './fileHelpers';
import { parseASSWithStyles, parseAssHeader, parseMkvAssBlock, AssStyleDefinition } from './assParser';

const LANGUAGE_NAMES: Record<string, string> = {
  eng: 'English', en: 'English', jpn: 'Japanese', ja: 'Japanese',
  spa: 'Spanish', es: 'Spanish', fre: 'French', fra: 'French', fr: 'French',
  ger: 'German', deu: 'German', de: 'German', ita: 'Italian', it: 'Italian',
  por: 'Portuguese', pt: 'Portuguese', rus: 'Russian', ru: 'Russian',
  chi: 'Chinese', zho: 'Chinese', zh: 'Chinese', kor: 'Korean', ko: 'Korean',
  ara: 'Arabic', ar: 'Arabic', hin: 'Hindi', hi: 'Hindi', vie: 'Vietnamese',
  vi: 'Vietnamese', tha: 'Thai', th: 'Thai', pol: 'Polish', pl: 'Polish',
  dut: 'Dutch', nld: 'Dutch', nl: 'Dutch', swe: 'Swedish', sv: 'Swedish',
  nor: 'Norwegian', no: 'Norwegian', dan: 'Danish', da: 'Danish',
  fin: 'Finnish', fi: 'Finnish', tur: 'Turkish', tr: 'Turkish',
  und: 'Undetermined'
};

interface MkvInternalTrack {
  trackNumber: number;
  trackUID?: number;
  trackType: number;
  codecId: string;
  name?: string;
  language?: string;
  isDefault?: boolean;
  isForced?: boolean;
  codecPrivate?: Uint8Array;
  assStyles?: Record<string, AssStyleDefinition>;
  playResX?: number;
  playResY?: number;
  cues: SubtitleCue[];
}

function detectFormat(codecId: string): SubtitleTrack['format'] {
  const c = codecId.toUpperCase();
  if (c.includes('ASS')) return 'ASS';
  if (c.includes('SSA')) return 'SSA';
  if (c.includes('WEBVTT')) return 'WebVTT';
  if (c.includes('PGS')) return 'PGS';
  if (c.includes('VOBSUB')) return 'VobSub';
  if (c.includes('UTF8') || c.includes('SRT')) return 'SRT';
  return 'TEXT';
}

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

function readDataSize(
  data: Uint8Array,
  offset: number
): { size: number; length: number; unknown: boolean } | null {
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

  let allOnes = (firstByte & (mask - 1)) === mask - 1;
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

const utf8Decoder = new TextDecoder('utf-8');

function readUtf8(data: Uint8Array, offset: number, length: number): string {
  if (length <= 0 || offset + length > data.length) return '';
  const slice = data.subarray(offset, Math.min(data.length, offset + length));
  return utf8Decoder.decode(slice).replace(/\0/g, '').trim();
}

export async function isMkvContainer(file: File | Blob): Promise<boolean> {
  if ('name' in file && typeof file.name === 'string' && file.name.toLowerCase().endsWith('.mkv')) {
    return true;
  }
  try {
    const headerSlice = await file.slice(0, 32).arrayBuffer();
    const data = new Uint8Array(headerSlice);
    if (data.length >= 4 && data[0] === 0x1A && data[1] === 0x45 && data[2] === 0xDF && data[3] === 0xA3) {
      return true;
    }
  } catch (e) {
    console.warn('Error testing MKV header:', e);
  }
  return false;
}

function parseSubtitleBlockPayload(
  track: MkvInternalTrack,
  rawText: string
): { text: string; style?: SubtitleCue['style'] } {
  if (track.codecId.includes('ASS') || track.codecId.includes('SSA')) {
    return parseMkvAssBlock(rawText, track.assStyles || {}, track.playResX, track.playResY);
  }
  // SRT / WebVTT / plain text inside Matroska: strip unsafe HTML tags, preserve line breaks
  return {
    text: rawText.replace(/\r\n/g, '\n').replace(/<[^>]*>/g, '').trim()
  };
}

/**
 * Extracts embedded subtitle tracks from an MKV file directly in the browser using
 * bounded memory slices (safe for multi-GB files). Preserves ASS/SSA styling, track
 * format, default/forced flags, and language metadata.
 */
export async function extractMkvSubtitles(
  file: File | Blob,
  options?: { maxScanBytes?: number }
): Promise<SubtitleTrack[]> {
  try {
    // Bounded memory scan window (default 32MB to stay snappy & low-memory in Firefox;
    // full-file extraction for larger MKVs can use the optional FFmpeg companion endpoint).
    const MAX_PARSE_SIZE = Math.min(file.size, options?.maxScanBytes ?? 32 * 1024 * 1024);
    const arrayBuffer = await file.slice(0, MAX_PARSE_SIZE).arrayBuffer();
    const data = new Uint8Array(arrayBuffer);

    let offset = 0;
    let timecodeScale = 1_000_000;
    const subtitleTracksMap = new Map<number, MkvInternalTrack>();

    while (offset < data.length - 8) {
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

      // Segment (descend)
      if (elemId === 0x18538067) {
        continue;
      }

      // Info
      if (elemId === 0x1549A966) {
        let infoOffset = offset;
        while (infoOffset < elemEnd && infoOffset < data.length - 4) {
          const childId = readElementId(data, infoOffset);
          if (!childId) break;
          infoOffset += childId.length;
          const childSize = readDataSize(data, infoOffset);
          if (!childSize) break;
          infoOffset += childSize.length;

          if (childId.id === 0x2AD7B1) {
            const parsedScale = readUint(data, infoOffset, childSize.size);
            if (parsedScale > 0) timecodeScale = parsedScale;
          }
          infoOffset += childSize.size;
        }
        offset = elemEnd;
        continue;
      }

      // Tracks
      if (elemId === 0x1654AE6B) {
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
            let trackNumber = 0;
            let trackUID: number | undefined;
            let trackType = 0;
            let codecId = '';
            let trackName: string | undefined;
            let language: string | undefined;
            let isDefault: boolean = true;
            let isForced: boolean | undefined;
            let codecPrivate: Uint8Array | undefined;

            while (entryOffset < entryEnd && entryOffset < data.length - 2) {
              const fieldId = readElementId(data, entryOffset);
              if (!fieldId) break;
              entryOffset += fieldId.length;
              const fieldSize = readDataSize(data, entryOffset);
              if (!fieldSize) break;
              entryOffset += fieldSize.length;
              const fieldEnd = Math.min(data.length, entryOffset + fieldSize.size);

              if (fieldId.id === 0xD7) trackNumber = readUint(data, entryOffset, fieldSize.size);
              else if (fieldId.id === 0x73C5) trackUID = readUint(data, entryOffset, fieldSize.size);
              else if (fieldId.id === 0x83) trackType = readUint(data, entryOffset, fieldSize.size);
              else if (fieldId.id === 0x86) codecId = readUtf8(data, entryOffset, fieldSize.size);
              else if (fieldId.id === 0x536E) trackName = readUtf8(data, entryOffset, fieldSize.size);
              else if (fieldId.id === 0x22B59C || fieldId.id === 0x22B59D) {
                const lang = readUtf8(data, entryOffset, fieldSize.size).toLowerCase();
                if (lang) language = lang;
              } else if (fieldId.id === 0x88) {
                isDefault = readUint(data, entryOffset, fieldSize.size) === 1;
              } else if (fieldId.id === 0x55AA) {
                isForced = readUint(data, entryOffset, fieldSize.size) === 1;
              } else if (fieldId.id === 0x63A2) {
                codecPrivate = data.slice(entryOffset, fieldEnd);
              }

              entryOffset = fieldEnd;
            }

            if (
              trackType === 17 ||
              codecId.startsWith('S_TEXT') ||
              codecId.startsWith('S_SSA') ||
              codecId.startsWith('S_ASS') ||
              codecId.startsWith('S_HDMV') ||
              codecId.startsWith('S_VOBSUB')
            ) {
              let assStyles: Record<string, AssStyleDefinition> | undefined;
              let playResX: number | undefined;
              let playResY: number | undefined;
              if (codecPrivate && (codecId.includes('ASS') || codecId.includes('SSA'))) {
                try {
                  const headerText = utf8Decoder.decode(codecPrivate);
                  const parsedHeader = parseAssHeader(headerText);
                  assStyles = parsedHeader.styles;
                  playResX = parsedHeader.playResX;
                  playResY = parsedHeader.playResY;
                } catch {
                  // ignore malformed header
                }
              }

              subtitleTracksMap.set(trackNumber, {
                trackNumber,
                trackUID,
                trackType,
                codecId: codecId || 'S_TEXT/UTF8',
                name: trackName,
                language: language || 'und',
                isDefault,
                isForced,
                codecPrivate,
                assStyles,
                playResX,
                playResY,
                cues: []
              });
            }
          }

          tracksOffset = entryEnd;
        }
        offset = elemEnd;
        continue;
      }

      // Cluster
      if (elemId === 0x1F43B675 && subtitleTracksMap.size > 0) {
        let clusterOffset = offset;
        let clusterTimecode = 0;

        while (clusterOffset < elemEnd && clusterOffset < data.length - 4) {
          const clusterChildId = readElementId(data, clusterOffset);
          if (!clusterChildId) break;
          clusterOffset += clusterChildId.length;
          const clusterChildSize = readDataSize(data, clusterOffset);
          if (!clusterChildSize) break;
          clusterOffset += clusterChildSize.length;

          const blockEnd = Math.min(data.length, clusterOffset + clusterChildSize.size);

          if (clusterChildId.id === 0xE7) {
            clusterTimecode = readUint(data, clusterOffset, clusterChildSize.size);
          } else if (clusterChildId.id === 0xA0) {
            let bgOffset = clusterOffset;
            let blockTrackNum = 0;
            let blockRelTimecode = 0;
            let blockDataOffset = 0;
            let blockDataLength = 0;
            let blockDuration: number | undefined;

            while (bgOffset < blockEnd && bgOffset < data.length - 4) {
              const bgChildId = readElementId(data, bgOffset);
              if (!bgChildId) break;
              bgOffset += bgChildId.length;
              const bgChildSize = readDataSize(data, bgOffset);
              if (!bgChildSize) break;
              bgOffset += bgChildSize.length;

              if (bgChildId.id === 0x9B) {
                blockDuration = readUint(data, bgOffset, bgChildSize.size);
              } else if (bgChildId.id === 0xA1) {
                const trackNumVint = readDataSize(data, bgOffset);
                if (trackNumVint && bgOffset + trackNumVint.length + 3 <= data.length) {
                  blockTrackNum = trackNumVint.size;
                  const timecodeOffset = bgOffset + trackNumVint.length;
                  const rawTime = (data[timecodeOffset] << 8) | data[timecodeOffset + 1];
                  blockRelTimecode = rawTime > 0x7fff ? rawTime - 0x10000 : rawTime;
                  const headerLen = trackNumVint.length + 2 + 1;
                  blockDataOffset = bgOffset + headerLen;
                  blockDataLength = bgChildSize.size - headerLen;
                }
              }
              bgOffset += bgChildSize.size;
            }

            const targetTrack = subtitleTracksMap.get(blockTrackNum);
            if (targetTrack && blockDataLength > 0 && !targetTrack.codecId.startsWith('S_HDMV') && !targetTrack.codecId.startsWith('S_VOBSUB')) {
              const rawText = readUtf8(data, blockDataOffset, blockDataLength);
              const startSec = ((clusterTimecode + blockRelTimecode) * timecodeScale) / 1e9;
              const durationSec = blockDuration !== undefined ? (blockDuration * timecodeScale) / 1e9 : 3.5;
              const { text, style } = parseSubtitleBlockPayload(targetTrack, rawText);
              if (text) {
                targetTrack.cues.push({
                  id: targetTrack.cues.length + 1,
                  startTime: Math.max(0, startSec),
                  endTime: Math.max(0, startSec) + Math.max(0.5, durationSec),
                  text,
                  style
                });
              }
            }
          } else if (clusterChildId.id === 0xA3) {
            const trackNumVint = readDataSize(data, clusterOffset);
            if (trackNumVint && clusterOffset + trackNumVint.length + 3 <= data.length) {
              const blockTrackNum = trackNumVint.size;
              const targetTrack = subtitleTracksMap.get(blockTrackNum);
              if (targetTrack && !targetTrack.codecId.startsWith('S_HDMV') && !targetTrack.codecId.startsWith('S_VOBSUB')) {
                const timecodeOffset = clusterOffset + trackNumVint.length;
                const rawTime = (data[timecodeOffset] << 8) | data[timecodeOffset + 1];
                const blockRelTimecode = rawTime > 0x7fff ? rawTime - 0x10000 : rawTime;
                const headerLen = trackNumVint.length + 2 + 1;
                const blockDataOffset = clusterOffset + headerLen;
                const blockDataLength = clusterChildSize.size - headerLen;

                if (blockDataLength > 0) {
                  const rawText = readUtf8(data, blockDataOffset, blockDataLength);
                  const startSec = ((clusterTimecode + blockRelTimecode) * timecodeScale) / 1e9;
                  const { text, style } = parseSubtitleBlockPayload(targetTrack, rawText);
                  if (text) {
                    targetTrack.cues.push({
                      id: targetTrack.cues.length + 1,
                      startTime: Math.max(0, startSec),
                      endTime: Math.max(0, startSec) + 4.0,
                      text,
                      style
                    });
                  }
                }
              }
            }
          }

          clusterOffset = blockEnd;
        }

        offset = elemEnd;
        continue;
      }

      offset = elemEnd;
    }

    const results: SubtitleTrack[] = [];
    let trackIndex = 1;

    for (const [, track] of subtitleTracksMap) {
      // Fallback: if ASS/SSA cues were embedded inside CodecPrivate
      if (track.codecPrivate && (track.codecId.includes('ASS') || track.codecId.includes('SSA')) && track.cues.length === 0) {
        try {
          const headerText = utf8Decoder.decode(track.codecPrivate);
          const parsed = parseASSWithStyles(headerText);
          if (parsed.cues.length > 0) track.cues = parsed.cues;
        } catch {
          // ignore
        }
      }

      const langCode = track.language || 'und';
      const langName = LANGUAGE_NAMES[langCode] || langCode.toUpperCase();
      const format = detectFormat(track.codecId);
      const flags = [
        track.isDefault ? 'Default' : '',
        track.isForced ? 'Forced' : ''
      ].filter(Boolean).join(', ');
      const title = track.name
        ? `${track.name}${flags ? ` (${flags})` : ''} [${format}]`
        : `${langName} (Track ${trackIndex})${flags ? ` (${flags})` : ''} [${format}]`;

      results.push({
        id: `mkv-sub-${track.trackNumber}-${generateId()}`,
        label: title,
        language: langCode,
        format,
        codecId: track.codecId,
        trackNumber: track.trackNumber,
        isDefault: track.isDefault,
        isForced: track.isForced,
        isCustom: false,
        cues: track.cues.sort((a, b) => a.startTime - b.startTime)
      });

      trackIndex++;
    }

    return results;
  } catch (error) {
    console.warn('MKV subtitle extraction error:', error);
    return [];
  }
}
