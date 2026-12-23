import { MediaType, MetadataProvider, OnlineMetadataCandidate } from '../types/library';

export interface ParsedMediaInfo {
  mediaType: MediaType;
  title: string;
  releaseYear?: number;
  showTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
}

const RELEASE_NOISE_REGEX =
  /\b(2160p|1080p|1080i|720p|480p|576p|4k|uhd|hdr10\+?|hdr|dv|dolby\.?vision|bluray|blu-ray|bdrip|brrip|web-?dl|webrip|web|hdrip|dvdrip|hdtv|remux|repack|proper|extended|unrated|directors?\.?cut|theatrical|imax|x264|x265|h\.?264|h\.?265|hevc|av1|xvid|divx|10bit|8bit|aac\d*\.?\d*|ac3|eac3|ddp?\d*\.?\d*|dts(?:-?hd)?|truehd|atmos|flac|mp3|opus|yify|yts|rarbg|eztv|ettv|nf|amzn|dsnp|atvp|hmax|internal|multi|subbed|dubbed)\b/gi;

function cleanupSegment(input: string): string {
  return input
    .replace(/\.[a-z0-9]{2,4}$/i, '')
    .replace(/[._]+/g, ' ')
    .replace(/\[[^\]]*]/g, ' ')
    .replace(RELEASE_NOISE_REGEX, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+-\s*$/g, '')
    .replace(/^\s*-\s+/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function titleCase(str: string): string {
  const cleaned = str.trim();
  if (!cleaned) return '';
  return cleaned
    .split(/\s+/)
    .map((word) => {
      if (word.length <= 2 && /^[A-Z0-9]+$/.test(word)) return word;
      if (/[a-z]/.test(word) && /[A-Z]/.test(word)) return word; // Preserve camel/mixed casing like "iOS", "McFly"
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function extractYear(raw: string): { year?: number; stripped: string } {
  const currentMax = new Date().getFullYear() + 1;
  // Prefer parenthesized or bracketed year e.g. "(2022)" or "[2019]"
  const bracketMatch = raw.match(/[\[(]((?:19|20)\d{2})[\])]/);
  if (bracketMatch) {
    const y = Number(bracketMatch[1]);
    if (y >= 1900 && y <= currentMax) {
      return {
        year: y,
        stripped: raw.replace(bracketMatch[0], ' ')
      };
    }
  }
  // Fallback: standalone year surrounded by delimiters (avoid matching "2001" inside a title starting with it)
  const sepMatch = raw.match(/(?:^|[\s._-])((?:19|20)\d{2})(?=$|[\s._-])/);
  if (sepMatch && sepMatch.index !== undefined && sepMatch.index > 0) {
    const y = Number(sepMatch[1]);
    if (y >= 1900 && y <= currentMax) {
      const before = raw.slice(0, sepMatch.index);
      return {
        year: y,
        stripped: before
      };
    }
  }
  return { stripped: raw };
}

function inferShowFromFolder(folderPath?: string): { showTitle?: string; seasonNumber?: number } {
  if (!folderPath) return {};
  const parts = folderPath
    .split(/[\\/]/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return {};

  let seasonNumber: number | undefined;
  let showCandidate: string | undefined;

  for (let i = parts.length - 1; i >= 0; i--) {
    const part = parts[i];
    const sMatch = part.match(/^(?:season|s)\s*0*(\d{1,2})$/i);
    if (sMatch && seasonNumber === undefined) {
      seasonNumber = Number(sMatch[1]);
      continue;
    }
    if (/^(tv|tv\s*shows?|series|shows?|anime|videos?|media|movies?|downloads?)$/i.test(part)) {
      continue;
    }
    if (!showCandidate) {
      const cleaned = titleCase(cleanupSegment(extractYear(part).stripped));
      if (cleaned) {
        showCandidate = cleaned;
        break;
      }
    }
  }

  return { showTitle: showCandidate, seasonNumber };
}

/**
 * Generates a canonical normalized key for grouping episodes into the same TV Show record.
 */
export function normalizeShowKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'untitled-show';
}

/**
 * Parses a video filename (and optional parent folder path) to identify Movies vs TV Episodes,
 * extract show title, season/episode numbers, episode title, and release year.
 * Only populates fields genuinely detected from the filename/path.
 */
export function parseMediaFilename(filename: string, folderPath?: string): ParsedMediaInfo {
  const base = filename.replace(/\.[^/.]+$/, '');
  const folderHints = inferShowFromFolder(folderPath);

  // Pattern 1: S01E02 or S1E02 (optionally with trailing episode title)
  const sxeMatch = base.match(/^(.*?)[.\s_-]*\bS(\d{1,2})[\s._-]*E(\d{1,3})\b[.\s_-]*(.*)$/i);
  if (sxeMatch) {
    const rawShow = cleanupSegment(sxeMatch[1]);
    const seasonNumber = Number(sxeMatch[2]);
    const episodeNumber = Number(sxeMatch[3]);
    const rawEpTitle = cleanupSegment(sxeMatch[4]);
    const showYear = extractYear(rawShow);
    const showTitle =
      titleCase(cleanupSegment(showYear.stripped)) ||
      folderHints.showTitle ||
      'Unknown Show';
    const epTitleClean = rawEpTitle ? titleCase(rawEpTitle) : undefined;
    const epCode = `S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`;
    return {
      mediaType: 'episode',
      showTitle,
      seasonNumber,
      episodeNumber,
      episodeTitle: epTitleClean,
      releaseYear: showYear.year,
      title: epTitleClean ? `${showTitle} - ${epCode} - ${epTitleClean}` : `${showTitle} - ${epCode}`
    };
  }

  // Pattern 2: 1x02 format
  const altMatch = base.match(/^(.*?)[.\s_-]*\b(\d{1,2})x(\d{1,3})\b[.\s_-]*(.*)$/i);
  if (altMatch && altMatch[1].trim().length > 0) {
    const seasonNumber = Number(altMatch[2]);
    const episodeNumber = Number(altMatch[3]);
    // Ignore obvious resolutions or aspect labels like "16x9" or "4x3"
    if (seasonNumber >= 1 && seasonNumber <= 30 && episodeNumber >= 1 && episodeNumber <= 200) {
      const showYear = extractYear(cleanupSegment(altMatch[1]));
      const showTitle =
        titleCase(cleanupSegment(showYear.stripped)) ||
        folderHints.showTitle ||
        'Unknown Show';
      const epTitleClean = cleanupSegment(altMatch[4]);
      const epCode = `S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`;
      return {
        mediaType: 'episode',
        showTitle,
        seasonNumber,
        episodeNumber,
        episodeTitle: epTitleClean ? titleCase(epTitleClean) : undefined,
        releaseYear: showYear.year,
        title: epTitleClean ? `${showTitle} - ${epCode} - ${titleCase(epTitleClean)}` : `${showTitle} - ${epCode}`
      };
    }
  }

  // Pattern 3: "Season 1 Episode 2"
  const verboseMatch = base.match(
    /^(.*?)[.\s_-]*\bSeason[\s._-]*(\d{1,2})[\s._-]*(?:Episode|Ep)[\s._-]*(\d{1,3})\b[.\s_-]*(.*)$/i
  );
  if (verboseMatch) {
    const seasonNumber = Number(verboseMatch[2]);
    const episodeNumber = Number(verboseMatch[3]);
    const showYear = extractYear(cleanupSegment(verboseMatch[1]));
    const showTitle =
      titleCase(cleanupSegment(showYear.stripped)) ||
      folderHints.showTitle ||
      'Unknown Show';
    const epTitleClean = cleanupSegment(verboseMatch[4]);
    const epCode = `S${String(seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`;
    return {
      mediaType: 'episode',
      showTitle,
      seasonNumber,
      episodeNumber,
      episodeTitle: epTitleClean ? titleCase(epTitleClean) : undefined,
      releaseYear: showYear.year,
      title: epTitleClean ? `${showTitle} - ${epCode} - ${titleCase(epTitleClean)}` : `${showTitle} - ${epCode}`
    };
  }

  // Pattern 4: Inside a "Season XX" folder with "Episode 02" / "Ep 02" / "02 - Title"
  if (folderHints.seasonNumber !== undefined) {
    const epOnly = base.match(/^(?:(?:episode|ep|e)[\s._-]*)?(\d{1,3})\b[.\s_-]*(.*)$/i);
    if (epOnly) {
      const episodeNumber = Number(epOnly[1]);
      if (episodeNumber >= 1 && episodeNumber <= 500) {
        const showTitle = folderHints.showTitle || 'Unknown Show';
        const epTitleClean = cleanupSegment(epOnly[2]);
        const epCode = `S${String(folderHints.seasonNumber).padStart(2, '0')}E${String(episodeNumber).padStart(2, '0')}`;
        return {
          mediaType: 'episode',
          showTitle,
          seasonNumber: folderHints.seasonNumber,
          episodeNumber,
          episodeTitle: epTitleClean ? titleCase(epTitleClean) : undefined,
          title: epTitleClean ? `${showTitle} - ${epCode} - ${titleCase(epTitleClean)}` : `${showTitle} - ${epCode}`
        };
      }
    }
  }

  // Default: treat as movie (with optional release year extraction)
  const { year, stripped } = extractYear(base);
  const movieTitle = titleCase(cleanupSegment(stripped)) || titleCase(cleanupSegment(base)) || base;
  return {
    mediaType: 'movie',
    title: movieTitle,
    releaseYear: year
  };
}

function stripHtmlTags(html?: string | null): string | undefined {
  if (!html) return undefined;
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim();
  return text || undefined;
}

/**
 * Optional opt-in online metadata lookup using the public TVmaze API (no API key required).
 * Returns [] gracefully when disabled, offline, or on any network error.
 */
export async function lookupOnlineMetadata(
  query: string,
  _mediaType: MediaType,
  provider: MetadataProvider
): Promise<OnlineMetadataCandidate[]> {
  if (provider !== 'tvmaze') return [];
  const trimmed = query.trim();
  if (!trimmed) return [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      `https://api.tvmaze.com/search/shows?q=${encodeURIComponent(trimmed)}`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return data.slice(0, 8).map((entry: any) => {
      const show = entry?.show || {};
      const premiered: string | undefined = show.premiered || undefined;
      const year = premiered ? Number(premiered.slice(0, 4)) : undefined;
      return {
        externalId: String(show.id || ''),
        provider: 'tvmaze' as MetadataProvider,
        title: String(show.name || trimmed),
        originalTitle: show.name || undefined,
        description: stripHtmlTags(show.summary),
        releaseDate: premiered,
        releaseYear: year && isFinite(year) ? year : undefined,
        genres: Array.isArray(show.genres) && show.genres.length > 0 ? show.genres : undefined,
        rating:
          typeof show.rating?.average === 'number' && isFinite(show.rating.average)
            ? show.rating.average
            : undefined,
        posterUrl: show.image?.original || show.image?.medium || undefined
      };
    });
  } catch {
    return [];
  }
}

/**
 * Fetches an external artwork URL (CORS-permitting) and resizes it to a local JPEG data URL.
 * Returns null gracefully if blocked or offline.
 */
export async function fetchImageAsDataUrl(
  url: string,
  maxW = 600,
  maxH = 900
): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Image load failed'));
        el.src = objUrl;
      });
      const scale = Math.min(1, maxW / img.width, maxH / img.height);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, w, h);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
      canvas.width = 0;
      canvas.height = 0;
      return dataUrl;
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  } catch {
    return null;
  }
}
