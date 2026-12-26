import { SubtitleCue, SubtitleCueStyle } from '../types';

export interface AssStyleDefinition {
  name: string;
  fontName?: string;
  fontSize?: number;
  primaryColor?: string;
  outlineColor?: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  alignment?: number; // 1..9 numpad style
}

export interface AssParseResult {
  cues: SubtitleCue[];
  styles: Record<string, AssStyleDefinition>;
  playResX?: number;
  playResY?: number;
}

/**
 * Converts ASS/SSA timestamp string (e.g., "0:01:23.45" or "00:01:23.450") to seconds
 */
export function assTimeToSeconds(timeStr: string): number {
  if (!timeStr) return 0;
  const match = timeStr.trim().match(/(\d+):(\d{2}):(\d{2})[.:](\d{2,3})/);
  if (!match) return 0;

  const hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const seconds = parseInt(match[3], 10);
  let ms = parseInt(match[4], 10);
  if (match[4].length === 2) {
    ms = ms * 10;
  }

  return hours * 3600 + minutes * 60 + seconds + ms / 1000;
}

/**
 * Converts ASS BGR hex color (&HAABBGGRR& or &HBBGGRR&) into a safe CSS hex string (#RRGGBB).
 */
export function assColorToHex(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^&[Hh]/, '').replace(/&$/, '');
  if (!/^[0-9a-fA-F]{6,8}$/.test(cleaned)) return undefined;
  const bgr = cleaned.length === 8 ? cleaned.slice(2) : cleaned;
  const bb = bgr.slice(0, 2);
  const gg = bgr.slice(2, 4);
  const rr = bgr.slice(4, 6);
  return `#${rr}${gg}${bb}`.toUpperCase();
}

function assAlignmentToCss(num: number | undefined): SubtitleCueStyle['align'] | undefined {
  switch (num) {
    case 1: return 'bottom-left';
    case 2: return 'bottom-center';
    case 3: return 'bottom-right';
    case 4: return 'middle-left';
    case 5: return 'middle-center';
    case 6: return 'middle-right';
    case 7: return 'top-left';
    case 8: return 'top-center';
    case 9: return 'top-right';
    default: return undefined;
  }
}

/**
 * Extracts safe structured style overrides from ASS/SSA dialogue text ({...} tags)
 * without ever emitting raw HTML.
 */
export function extractAssOverrideStyle(
  rawText: string,
  baseStyle?: AssStyleDefinition,
  playResX?: number,
  playResY?: number
): { text: string; style?: SubtitleCueStyle } {
  const style: SubtitleCueStyle = {};
  if (baseStyle) {
    if (baseStyle.primaryColor) style.color = baseStyle.primaryColor;
    if (baseStyle.outlineColor) style.outlineColor = baseStyle.outlineColor;
    if (baseStyle.bold) style.bold = true;
    if (baseStyle.italic) style.italic = true;
    if (baseStyle.underline) style.underline = true;
    if (baseStyle.fontName) style.fontName = baseStyle.fontName;
    if (baseStyle.fontSize) style.fontSize = baseStyle.fontSize;
    const align = assAlignmentToCss(baseStyle.alignment);
    if (align) style.align = align;
  }

  // Parse override blocks {\...}
  const tagRegex = /\{([^}]*)\}/g;
  let match: RegExpExecArray | null;
  while ((match = tagRegex.exec(rawText)) !== null) {
    const block = match[1];

    if (/\\b1\b/.test(block)) style.bold = true;
    if (/\\b0\b/.test(block)) style.bold = false;
    if (/\\i1\b/.test(block)) style.italic = true;
    if (/\\i0\b/.test(block)) style.italic = false;
    if (/\\u1\b/.test(block)) style.underline = true;
    if (/\\u0\b/.test(block)) style.underline = false;

    const colorMatch = block.match(/\\(?:1c|c)(&[Hh][0-9a-fA-F]{6,8}&?)/);
    if (colorMatch) {
      const hex = assColorToHex(colorMatch[1]);
      if (hex) style.color = hex;
    }

    const outlineColorMatch = block.match(/\\3c(&[Hh][0-9a-fA-F]{6,8}&?)/);
    if (outlineColorMatch) {
      const hex = assColorToHex(outlineColorMatch[1]);
      if (hex) style.outlineColor = hex;
    }

    const anMatch = block.match(/\\an([1-9])/);
    if (anMatch) {
      style.align = assAlignmentToCss(parseInt(anMatch[1], 10));
    }

    const posMatch = block.match(/\\pos\(\s*([\d.]+)\s*,\s*([\d.]+)\s*\)/);
    if (posMatch && playResX && playResY && playResX > 0 && playResY > 0) {
      const px = (parseFloat(posMatch[1]) / playResX) * 100;
      const py = (parseFloat(posMatch[2]) / playResY) * 100;
      if (isFinite(px) && isFinite(py) && px >= 0 && px <= 100 && py >= 0 && py <= 100) {
        style.positionPercent = { x: px, y: py };
      }
    }
  }

  const text = cleanAssText(rawText);
  return {
    text,
    style: Object.keys(style).length > 0 ? style : undefined
  };
}

/**
 * Strips ASS/SSA override tags like {\b1}, {\pos(x,y)}, {\fad(100,100)} while preserving line breaks
 */
export function cleanAssText(rawText: string): string {
  if (!rawText) return '';
  return rawText
    .replace(/\\N/g, '\n')
    .replace(/\\n/g, ' ')
    .replace(/\\h/g, ' ')
    .replace(/\{[^}]*\}/g, '')
    .replace(/<[^>]*>/g, '')
    .trim();
}

/**
 * Parses [Script Info] and [V4+ Styles] / [V4 Styles] headers from an ASS/SSA script or MKV CodecPrivate.
 */
export function parseAssHeader(assHeader: string): {
  styles: Record<string, AssStyleDefinition>;
  playResX?: number;
  playResY?: number;
} {
  const styles: Record<string, AssStyleDefinition> = {};
  let playResX: number | undefined;
  let playResY: number | undefined;
  if (!assHeader) return { styles };

  const lines = assHeader.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  let section = '';
  let formatCols: string[] = [];

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith(';')) continue;
    if (line.startsWith('[') && line.endsWith(']')) {
      section = line.toLowerCase();
      formatCols = [];
      continue;
    }

    if (section === '[script info]') {
      const mX = line.match(/^PlayResX:\s*(\d+)/i);
      const mY = line.match(/^PlayResY:\s*(\d+)/i);
      if (mX) playResX = parseInt(mX[1], 10);
      if (mY) playResY = parseInt(mY[1], 10);
    } else if (section === '[v4+ styles]' || section === '[v4 styles]') {
      if (line.startsWith('Format:')) {
        formatCols = line.slice(7).split(',').map((h) => h.trim().toLowerCase());
      } else if (line.startsWith('Style:') && formatCols.length > 0) {
        const vals = line.slice(6).split(',').map((v) => v.trim());
        const get = (key: string) => {
          const idx = formatCols.indexOf(key);
          return idx >= 0 && idx < vals.length ? vals[idx] : undefined;
        };
        const name = get('name');
        if (!name) continue;
        const sizeVal = Number(get('fontsize'));
        const alignVal = Number(get('alignment'));
        styles[name] = {
          name,
          fontName: get('fontname'),
          fontSize: isFinite(sizeVal) && sizeVal > 0 ? sizeVal : undefined,
          primaryColor: assColorToHex(get('primarycolour')),
          outlineColor: assColorToHex(get('outlinecolour')),
          bold: get('bold') === '-1' || get('bold') === '1',
          italic: get('italic') === '-1' || get('italic') === '1',
          underline: get('underline') === '-1' || get('underline') === '1',
          alignment: isFinite(alignVal) ? alignVal : undefined
        };
      }
    }
  }

  return { styles, playResX, playResY };
}

/**
 * Parses a Matroska embedded ASS/SSA block payload:
 * "ReadOrder,Layer,Style,Name,MarginL,MarginR,MarginV,Effect,Text"
 */
export function parseMkvAssBlock(
  payload: string,
  styles: Record<string, AssStyleDefinition>,
  playResX?: number,
  playResY?: number
): { text: string; style?: SubtitleCueStyle } {
  const parts = splitAssFields(payload, 8);
  if (parts.length >= 9) {
    const styleName = parts[2];
    const rawText = parts[8];
    return extractAssOverrideStyle(rawText, styles[styleName] || styles['Default'], playResX, playResY);
  }
  return extractAssOverrideStyle(payload, styles['Default'], playResX, playResY);
}

/**
 * Parses full ASS/SSA text content into SubtitleCue[] preserving safe style attributes.
 */
export function parseASSWithStyles(assContent: string): AssParseResult {
  if (!assContent) return { cues: [], styles: {} };

  const header = parseAssHeader(assContent);
  const lines = assContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const cues: SubtitleCue[] = [];
  let inEvents = false;
  let formatHeaders: string[] = [];

  let startIndex = 1;
  let endIndex = 2;
  let styleIndex = 3;
  let textIndex = 9;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith(';')) continue;

    if (line.toLowerCase() === '[events]') {
      inEvents = true;
      continue;
    }

    if (line.startsWith('[') && line.endsWith(']') && line.toLowerCase() !== '[events]') {
      inEvents = false;
      continue;
    }

    if (inEvents) {
      if (line.startsWith('Format:')) {
        const headerStr = line.substring(7).trim();
        formatHeaders = headerStr.split(',').map((h) => h.trim().toLowerCase());
        startIndex = formatHeaders.indexOf('start');
        endIndex = formatHeaders.indexOf('end');
        styleIndex = formatHeaders.indexOf('style');
        textIndex = formatHeaders.indexOf('text');

        if (startIndex === -1) startIndex = 1;
        if (endIndex === -1) endIndex = 2;
        if (styleIndex === -1) styleIndex = 3;
        if (textIndex === -1) textIndex = formatHeaders.length - 1;
        continue;
      }

      if (line.startsWith('Dialogue:')) {
        const colonPos = line.indexOf(':');
        const content = line.substring(colonPos + 1).trim();
        const parts = splitAssFields(content, textIndex);
        if (parts.length <= Math.max(startIndex, endIndex)) continue;

        const startTime = assTimeToSeconds(parts[startIndex]);
        const endTime = assTimeToSeconds(parts[endIndex]);
        const styleName = parts[styleIndex] || 'Default';
        const rawText = parts[textIndex] || '';

        const { text, style } = extractAssOverrideStyle(
          rawText,
          header.styles[styleName] || header.styles['Default'],
          header.playResX,
          header.playResY
        );

        if (text && endTime > startTime) {
          cues.push({
            id: cues.length + 1,
            startTime,
            endTime,
            text,
            style
          });
        }
      }
    }
  }

  return {
    cues: cues.sort((a, b) => a.startTime - b.startTime),
    styles: header.styles,
    playResX: header.playResX,
    playResY: header.playResY
  };
}

/**
 * Parses raw ASS/SSA text content into SubtitleCue[] (preserves safe style metadata on cues)
 */
export function parseASS(assContent: string): SubtitleCue[] {
  return parseASSWithStyles(assContent).cues;
}

/**
 * Splits comma-separated ASS field values, allowing the last field (Text) to contain commas
 */
function splitAssFields(line: string, textFieldIndex: number): string[] {
  const parts: string[] = [];
  let current = '';
  let inBrackets = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '{') inBrackets = true;
    if (char === '}') inBrackets = false;

    if (char === ',' && !inBrackets && parts.length < textFieldIndex) {
      parts.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  parts.push(current.trim());
  return parts;
}
