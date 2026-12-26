#!/usr/bin/env node
/**
 * Cine Media Player — Local FFmpeg Companion Bridge (Zero Dependencies)
 *
 * Binds strictly to 127.0.0.1 so browser extensions (Firefox MV2 / Chrome MV3)
 * and the local web app can execute real hardware-accelerated HEVC->H.264
 * transcoding, audio-only AAC conversion, and lossless MKV->MP4 fast-remuxing
 * without loading large videos into browser RAM or bundling WASM into the XPI.
 *
 * Usage:
 *   npm run companion
 *   PORT=48123 node scripts/ffmpeg-companion.mjs
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT || 48123);
const TEMP_ROOT = path.join(os.tmpdir(), 'cine-media-player-convert');
const JOB_TIMEOUT_MS = 1000 * 60 * 60 * 2; // 2 hours max for 4K movies

fs.mkdirSync(TEMP_ROOT, { recursive: true });

/** @type {Map<string, { proc?: import('node:child_process').ChildProcess; inputPath: string; outputPath: string; status: string; createdAt: number; outputFilename: string; }>} */
const jobs = new Map();

let cachedHealth = null;

function runExec(cmd, args, timeoutMs = 4000) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs }, (err, stdout, stderr) => {
      if (err) resolve({ ok: false, stdout: '', stderr: String(stderr || err.message) });
      else resolve({ ok: true, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

async function detectCapabilities() {
  if (cachedHealth && Date.now() - cachedHealth.checkedAt < 60_000) {
    return cachedHealth;
  }

  const [ffVer, fpVer, encOut] = await Promise.all([
    runExec('ffmpeg', ['-version']),
    runExec('ffprobe', ['-version']),
    runExec('ffmpeg', ['-hide_banner', '-encoders'])
  ]);

  const ffmpegVersionLine = ffVer.ok ? ffVer.stdout.split('\n')[0].trim() : null;
  const hwCandidates = ['h264_nvenc', 'h264_qsv', 'h264_videotoolbox', 'h264_vaapi', 'h264_amf'];
  const hardwareEncoders = [];
  if (encOut.ok) {
    for (const enc of hwCandidates) {
      if (enc === 'h264_vaapi' && !fs.existsSync('/dev/dri/renderD128')) {
        continue;
      }
      if (new RegExp(`\\b${enc}\\b`).test(encOut.stdout)) {
        hardwareEncoders.push(enc);
      }
    }
  }

  cachedHealth = {
    ok: ffVer.ok,
    ffmpegVersion: ffmpegVersionLine,
    ffprobeAvailable: fpVer.ok,
    hardwareEncoders,
    platform: `${os.platform()}-${os.arch()}`,
    checkedAt: Date.now()
  };
  return cachedHealth;
}

function setCorsHeaders(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin === 'null' ? '*' : origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Filename, X-Action, X-Quality, X-Hw-Encoder, X-Preserve-Subtitles, X-Audio-Track, Range');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges, X-Job-Id, X-Used-Encoder');
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function safeCleanup(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Ignore cleanup errors
  }
}

function classifyFfmpegError(stderr) {
  const s = stderr.toLowerCase();
  if (/no space left on device|enospc/.test(s)) {
    return { code: 'DISK_FULL', message: 'Not enough free disk space to write the converted video.' };
  }
  if (/out of memory|cannot allocate memory|enomem/.test(s)) {
    return { code: 'OUT_OF_MEMORY', message: 'Insufficient system memory during video conversion.' };
  }
  if (/unknown encoder|encoder .* not found|no capable devices found|cannot load libcuda|vaapi|qsv/.test(s)) {
    return { code: 'UNSUPPORTED_ENCODER', message: 'Requested hardware encoder is unavailable on this system.' };
  }
  if (/unsupported pixel format|incompatible pixel format/.test(s)) {
    return { code: 'UNSUPPORTED_PIX_FMT', message: 'Input video pixel format could not be converted cleanly.' };
  }
  if (/invalid data found|moov atom not found|corrupt|ebml header parsing failed|error while decoding/.test(s)) {
    return { code: 'CORRUPTED_MEDIA', message: 'The input file appears corrupted or has an invalid container header.' };
  }
  if (/stream map .* matches no streams|does not contain any stream/.test(s)) {
    return { code: 'INVALID_STREAM', message: 'Requested media stream was not found in the input file.' };
  }
  return {
    code: 'UNKNOWN',
    message: stderr.split('\n').filter(Boolean).slice(-3).join(' | ') || 'FFmpeg exited with an error.'
  };
}

async function probeFile(inputPath) {
  const res = await runExec(
    'ffprobe',
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', inputPath],
    15000
  );
  if (!res.ok) return null;
  try {
    return JSON.parse(res.stdout);
  } catch {
    return null;
  }
}

function buildFfmpegArgs({ inputPath, outputPath, action, quality, hwEncoder, preserveSubtitles, audioTrackIndex, probe }) {
  const qMap = {
    fast: { crf: '26', preset: 'ultrafast' },
    balanced: { crf: '23', preset: 'veryfast' },
    high: { crf: '18', preset: 'fast' },
    compact: { crf: '28', preset: 'fast' }
  };
  const q = qMap[quality] || qMap.balanced;

  const streams = Array.isArray(probe?.streams) ? probe.streams : [];
  const videoStreams = streams.filter((s) => s.codec_type === 'video');
  const audioStreams = streams.filter((s) => s.codec_type === 'audio');
  const subStreams = streams.filter((s) => s.codec_type === 'subtitle');

  const compatibleAudioCodecs = new Set(['aac', 'mp3', 'opus', 'flac', 'vorbis']);
  const anyIncompatibleAudio = audioStreams.some(
    (s) => !compatibleAudioCodecs.has(String(s.codec_name || '').toLowerCase())
  );

  const textSubCodecs = new Set(['subrip', 'srt', 'webvtt', 'ass', 'ssa', 'mov_text', 'text']);
  const allSubsText = subStreams.length > 0 && subStreams.every((s) => textSubCodecs.has(String(s.codec_name || '').toLowerCase()));

  const args = ['-y', '-hide_banner', '-nostats', '-progress', 'pipe:1', '-i', inputPath];

  if (videoStreams.length > 0) {
    args.push('-map', '0:v:0');
  }
  if (audioStreams.length > 0) {
    if (typeof audioTrackIndex === 'number' && audioTrackIndex >= 0 && audioTrackIndex < audioStreams.length) {
      args.push('-map', `0:a:${audioTrackIndex}`);
    } else {
      args.push('-map', '0:a?');
    }
  }
  if (preserveSubtitles && allSubsText) {
    args.push('-map', '0:s?');
  }

  let usedEncoder = 'copy';

  if (action === 'fast-remux') {
    args.push('-c:v', 'copy', '-c:a', 'copy');
    if (preserveSubtitles && allSubsText) args.push('-c:s', 'mov_text');
  } else if (action === 'audio-transcode') {
    args.push('-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k');
    if (preserveSubtitles && allSubsText) args.push('-c:s', 'mov_text');
    usedEncoder = 'copy+aac';
  } else {
    // video-transcode or full-transcode
    const primaryVideo = videoStreams[0];
    const hasOddDims =
      (Number(primaryVideo?.width) > 0 && Number(primaryVideo.width) % 2 !== 0) ||
      (Number(primaryVideo?.height) > 0 && Number(primaryVideo.height) % 2 !== 0);
    if (hasOddDims) {
      args.push('-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2');
    }

    if (hwEncoder === 'h264_nvenc') {
      args.push('-c:v', 'h264_nvenc', '-preset', 'p4', '-cq', q.crf, '-pix_fmt', 'yuv420p');
      usedEncoder = 'h264_nvenc';
    } else if (hwEncoder === 'h264_qsv') {
      args.push('-c:v', 'h264_qsv', '-global_quality', q.crf, '-pix_fmt', 'nv12');
      usedEncoder = 'h264_qsv';
    } else if (hwEncoder === 'h264_videotoolbox') {
      args.push('-c:v', 'h264_videotoolbox', '-q:v', String(Math.max(40, 100 - Number(q.crf) * 2)), '-pix_fmt', 'yuv420p');
      usedEncoder = 'h264_videotoolbox';
    } else if (hwEncoder === 'h264_amf') {
      args.push('-c:v', 'h264_amf', '-quality', 'speed', '-qp_i', q.crf, '-qp_p', q.crf);
      usedEncoder = 'h264_amf';
    } else {
      args.push('-c:v', 'libx264', '-preset', q.preset, '-crf', q.crf, '-pix_fmt', 'yuv420p');
      usedEncoder = 'libx264';
    }

    if (audioStreams.length > 0) {
      if (action === 'full-transcode' || anyIncompatibleAudio) {
        args.push('-c:a', 'aac', '-b:a', '192k');
      } else {
        args.push('-c:a', 'copy');
      }
    }

    if (preserveSubtitles && allSubsText) {
      args.push('-c:s', 'mov_text');
    }
  }

  args.push('-movflags', '+faststart', outputPath);
  return { args, usedEncoder };
}

function writeNdjson(res, obj) {
  if (!res.writableEnded) {
    res.write(JSON.stringify(obj) + '\n');
  }
}

async function handleConvert(req, res) {
  const health = await detectCapabilities();
  if (!health.ok) {
    return sendJson(res, 503, {
      errorCode: 'FFMPEG_UNAVAILABLE',
      error: 'FFmpeg executable not found on PATH.'
    });
  }

  const jobId = crypto.randomBytes(12).toString('hex');
  let rawName = 'video.mkv';
  try {
    rawName = decodeURIComponent(String(req.headers['x-filename'] || 'video.mkv'));
  } catch {
    rawName = 'video.mkv';
  }
  const parsedExt = path.extname(rawName);
  const ext = /^\.[a-zA-Z0-9]{1,8}$/.test(parsedExt) ? parsedExt.toLowerCase() : '.mkv';
  const baseName = path.basename(rawName, parsedExt).replace(/[^\w.\- ()]/g, '_') || 'video';
  const action = String(req.headers['x-action'] || 'video-transcode');
  const quality = String(req.headers['x-quality'] || 'balanced');
  const requestedHw = String(req.headers['x-hw-encoder'] || '');
  const preserveSubtitles = String(req.headers['x-preserve-subtitles'] || 'true') !== 'false';
  const rawAudioIdx = req.headers['x-audio-track'];
  const audioTrackIndex =
    rawAudioIdx !== undefined && rawAudioIdx !== '' && Number.isInteger(Number(rawAudioIdx))
      ? Number(rawAudioIdx)
      : undefined;

  const inputPath = path.join(TEMP_ROOT, `${jobId}_in${ext}`);
  const suffix = action === 'fast-remux' ? 'remuxed' : action === 'audio-transcode' ? 'aac' : 'h264';
  const outputFilename = `${baseName}_${suffix}.mp4`;
  const outputPath = path.join(TEMP_ROOT, `${jobId}_out.mp4`);

  const job = { inputPath, outputPath, status: 'uploading', createdAt: Date.now(), outputFilename, proc: undefined };
  jobs.set(jobId, job);

  // Stream uploaded file straight to disk (never buffers full video in RAM)
  const writeStream = fs.createWriteStream(inputPath);
  let uploadFinished = false;
  req.on('close', () => {
    if (!uploadFinished && !req.complete) {
      writeStream.destroy();
      safeCleanup(inputPath);
      jobs.delete(jobId);
    }
  });
  req.pipe(writeStream);

  try {
    await new Promise((resolve, reject) => {
      writeStream.on('finish', () => {
        uploadFinished = true;
        resolve();
      });
      writeStream.on('error', reject);
      req.on('error', reject);
    });
  } catch (err) {
    safeCleanup(inputPath);
    jobs.delete(jobId);
    const code = /ENOSPC/i.test(String(err)) ? 'DISK_FULL' : 'UNKNOWN';
    return sendJson(res, 500, { errorCode: code, error: String(err.message || err) });
  }

  // Stream NDJSON progress events
  res.writeHead(200, {
    'Content-Type': 'application/x-ndjson',
    'Cache-Control': 'no-cache',
    'X-Job-Id': jobId
  });

  writeNdjson(res, { event: 'started', jobId, outputFilename });

  const probe = await probeFile(inputPath);
  const durationSec = Number(probe?.format?.duration || 0);

  if (!probe || !Array.isArray(probe.streams) || probe.streams.length === 0) {
    safeCleanup(inputPath);
    jobs.delete(jobId);
    writeNdjson(res, {
      event: 'error',
      errorCode: 'CORRUPTED_MEDIA',
      error: 'Unable to probe input media streams. File may be corrupted or incomplete.'
    });
    return res.end();
  }

  const hwToUse =
    requestedHw && health.hardwareEncoders.includes(requestedHw) ? requestedHw : null;

  const runConversionPass = async (hwEncoder) => {
    const { args, usedEncoder } = buildFfmpegArgs({
      inputPath,
      outputPath,
      action,
      quality,
      hwEncoder,
      preserveSubtitles,
      audioTrackIndex,
      probe
    });

    job.status = 'converting';
    const startTime = Date.now();
    let stderrBuf = '';
    let progressBuf = '';
    let latestFps = null;
    let latestSpeed = null;
    let latestOutTimeUs = null;
    let timedOut = false;

    return await new Promise((resolve) => {
      const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
      job.proc = proc;

      const timer = setTimeout(() => {
        timedOut = true;
        try {
          proc.kill('SIGKILL');
        } catch {
          // ignore
        }
      }, JOB_TIMEOUT_MS);

      proc.stdout.on('data', (chunk) => {
        progressBuf += chunk.toString('utf8');
        const lines = progressBuf.split('\n');
        progressBuf = lines.pop() || '';
        for (const rawLine of lines) {
          const [k, v] = rawLine.trim().split('=');
          if (k === 'out_time_us' || k === 'out_time_ms') {
            const num = Number(v);
            if (isFinite(num) && num >= 0) latestOutTimeUs = num;
          } else if (k === 'fps') {
            const f = Number(v);
            if (isFinite(f) && f >= 0) latestFps = Math.round(f * 10) / 10;
          } else if (k === 'speed') {
            if (v && v !== 'N/A') latestSpeed = v.trim();
          } else if (k === 'progress' && (v === 'continue' || v === 'end')) {
            const elapsedSec = Math.round((Date.now() - startTime) / 1000);
            const curSec = latestOutTimeUs !== null ? latestOutTimeUs / 1_000_000 : 0;
            const pct =
              v === 'end'
                ? 99
                : durationSec > 0
                  ? Math.min(99, Math.max(1, Math.round((curSec / durationSec) * 100)))
                  : 0;
            let etaSec = null;
            if (durationSec > 0 && curSec > 1 && elapsedSec > 0) {
              const rate = curSec / elapsedSec;
              if (rate > 0) etaSec = Math.max(0, Math.round((durationSec - curSec) / rate));
            }
            writeNdjson(res, {
              event: 'progress',
              jobId,
              progress: pct,
              speed: latestSpeed,
              fps: latestFps,
              elapsedSec,
              etaSec,
              usedEncoder
            });
          }
        }
      });

      proc.stderr.on('data', (chunk) => {
        stderrBuf = (stderrBuf + chunk.toString('utf8')).slice(-8000);
      });

      proc.on('close', (code) => {
        clearTimeout(timer);
        resolve({ code, stderrBuf, usedEncoder, timedOut });
      });

      proc.on('error', (err) => {
        clearTimeout(timer);
        resolve({ code: -1, stderrBuf: String(err.message || err), usedEncoder, timedOut });
      });
    });
  };

  let result = await runConversionPass(hwToUse);

  // Automatic software fallback if hardware encoder fails
  if (result.code !== 0 && hwToUse && job.status !== 'cancelled' && !result.timedOut) {
    safeCleanup(outputPath);
    writeNdjson(res, {
      event: 'progress',
      jobId,
      progress: 0,
      speed: null,
      fps: null,
      elapsedSec: 0,
      etaSec: null,
      usedEncoder: 'libx264',
      note: `${hwToUse} unavailable; falling back to software libx264.`
    });
    result = await runConversionPass(null);
  }

  safeCleanup(inputPath);

  if (job.status === 'cancelled') {
    safeCleanup(outputPath);
    jobs.delete(jobId);
    writeNdjson(res, { event: 'cancelled', jobId });
    return res.end();
  }

  if (result.timedOut) {
    safeCleanup(outputPath);
    jobs.delete(jobId);
    writeNdjson(res, {
      event: 'error',
      errorCode: 'TIMEOUT',
      error: 'Conversion exceeded the maximum allowed duration.'
    });
    return res.end();
  }

  if (result.code !== 0 || !fs.existsSync(outputPath)) {
    const classified = classifyFfmpegError(result.stderrBuf);
    safeCleanup(outputPath);
    jobs.delete(jobId);
    writeNdjson(res, {
      event: 'error',
      errorCode: classified.code,
      error: classified.message
    });
    return res.end();
  }

  const stat = fs.statSync(outputPath);
  if (stat.size < 1024) {
    safeCleanup(outputPath);
    jobs.delete(jobId);
    writeNdjson(res, {
      event: 'error',
      errorCode: 'INVALID_STREAM',
      error: 'FFmpeg produced an empty or invalid output file.'
    });
    return res.end();
  }

  job.status = 'completed';
  writeNdjson(res, {
    event: 'completed',
    jobId,
    outputFilename,
    outputSize: stat.size,
    outputUrl: `http://${HOST}:${PORT}/output/${jobId}`,
    usedEncoder: result.usedEncoder
  });
  res.end();
}

function handleOutputStream(req, res, jobId) {
  const job = jobs.get(jobId);
  if (!job || !fs.existsSync(job.outputPath)) {
    return sendJson(res, 404, { error: 'Output file not found or expired.' });
  }
  const stat = fs.statSync(job.outputPath);
  const total = stat.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Accept-Ranges', 'bytes');

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const rawEnd = parts[1] ? parseInt(parts[1], 10) : total - 1;
    const end = isNaN(rawEnd) ? total - 1 : Math.min(rawEnd, total - 1);
    if (isNaN(start) || start < 0 || start >= total || end < start) {
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      return res.end();
    }
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Content-Length': end - start + 1
    });
    fs.createReadStream(job.outputPath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { 'Content-Length': total });
    fs.createReadStream(job.outputPath).pipe(res);
  }
}

function handleCancelJob(res, jobId) {
  const job = jobs.get(jobId);
  if (!job) {
    return sendJson(res, 404, { error: 'Job not found' });
  }
  job.status = 'cancelled';
  if (job.proc) {
    try {
      job.proc.kill('SIGTERM');
    } catch {
      // ignore
    }
    setTimeout(() => {
      try {
        if (job.proc && !job.proc.killed) job.proc.kill('SIGKILL');
      } catch {
        // ignore
      }
    }, 1500);
  }
  safeCleanup(job.inputPath);
  safeCleanup(job.outputPath);
  jobs.delete(jobId);
  return sendJson(res, 200, { ok: true, cancelled: jobId });
}

async function handleExtractSubtitles(req, res) {
  const health = await detectCapabilities();
  if (!health.ok || !health.ffprobeAvailable) {
    return sendJson(res, 503, { errorCode: 'FFMPEG_UNAVAILABLE', error: 'FFmpeg/ffprobe unavailable on PATH.' });
  }
  const jobId = crypto.randomBytes(10).toString('hex');
  let rawName = 'video.mkv';
  try {
    rawName = decodeURIComponent(String(req.headers['x-filename'] || 'video.mkv'));
  } catch {
    rawName = 'video.mkv';
  }
  const parsedExt = path.extname(rawName);
  const ext = /^\.[a-zA-Z0-9]{1,8}$/.test(parsedExt) ? parsedExt.toLowerCase() : '.mkv';
  const inputPath = path.join(TEMP_ROOT, `${jobId}_sub${ext}`);

  const writeStream = fs.createWriteStream(inputPath);
  req.pipe(writeStream);
  try {
    await new Promise((resolve, reject) => {
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
      req.on('error', reject);
    });
    const probe = await probeFile(inputPath);
    const subStreams = (probe?.streams || []).filter((s) => s.codec_type === 'subtitle');
    const textCodecs = new Set(['subrip', 'srt', 'ass', 'ssa', 'webvtt', 'mov_text', 'text']);
    const tracks = [];
    for (let i = 0; i < subStreams.length; i++) {
      const s = subStreams[i];
      const codec = String(s.codec_name || '').toLowerCase();
      if (!textCodecs.has(codec)) continue;
      const fmt = codec === 'ass' || codec === 'ssa' ? codec : codec === 'webvtt' ? 'webvtt' : 'srt';
      const extracted = await runExec(
        'ffmpeg',
        ['-v', 'error', '-i', inputPath, '-map', `0:s:${i}`, '-f', fmt, 'pipe:1'],
        30000
      );
      if (extracted.ok && extracted.stdout.trim()) {
        tracks.push({
          index: i,
          trackNumber: s.index,
          codec,
          format: fmt.toUpperCase(),
          language: s.tags?.language || 'und',
          title: s.tags?.title || '',
          isDefault: Boolean(s.disposition?.default),
          isForced: Boolean(s.disposition?.forced),
          content: extracted.stdout
        });
      }
    }
    return sendJson(res, 200, { ok: true, tracks });
  } catch (err) {
    return sendJson(res, 500, { error: String(err?.message || err) });
  } finally {
    safeCleanup(inputPath);
  }
}

async function handleProbe(req, res) {
  const health = await detectCapabilities();
  if (!health.ok || !health.ffprobeAvailable) {
    return sendJson(res, 503, { errorCode: 'FFMPEG_UNAVAILABLE', error: 'FFmpeg/ffprobe unavailable on PATH.' });
  }
  const jobId = crypto.randomBytes(10).toString('hex');
  const inputPath = path.join(TEMP_ROOT, `${jobId}_probe.mkv`);
  const writeStream = fs.createWriteStream(inputPath);
  req.pipe(writeStream);
  try {
    await new Promise((resolve, reject) => {
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
      req.on('error', reject);
    });
    const probe = await probeFile(inputPath);
    if (!probe) return sendJson(res, 422, { error: 'Failed to probe media container.' });
    return sendJson(res, 200, { ok: true, probe });
  } catch (err) {
    return sendJson(res, 500, { error: String(err?.message || err) });
  } finally {
    safeCleanup(inputPath);
  }
}

const server = http.createServer(async (req, res) => {
  const hostHeader = String(req.headers.host || '').split(':')[0].toLowerCase();
  if (hostHeader && hostHeader !== '127.0.0.1' && hostHeader !== 'localhost') {
    return sendJson(res, 403, { error: 'Forbidden host header' });
  }
  setCorsHeaders(req, res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    const health = await detectCapabilities();
    return sendJson(res, 200, health);
  }

  if (req.method === 'POST' && url.pathname === '/probe') {
    return handleProbe(req, res);
  }

  if (req.method === 'POST' && url.pathname === '/extract-subtitles') {
    return handleExtractSubtitles(req, res);
  }

  if (req.method === 'POST' && url.pathname === '/convert') {
    return handleConvert(req, res);
  }

  if (req.method === 'GET' && url.pathname.startsWith('/output/')) {
    const jobId = url.pathname.slice('/output/'.length).replace(/[^a-f0-9]/g, '');
    return handleOutputStream(req, res, jobId);
  }

  if (req.method === 'DELETE' && url.pathname.startsWith('/jobs/')) {
    const jobId = url.pathname.slice('/jobs/'.length).replace(/[^a-f0-9]/g, '');
    return handleCancelJob(res, jobId);
  }

  return sendJson(res, 404, { error: 'Not found' });
});

// Cleanup stale temp jobs older than 6 hours
setInterval(() => {
  const cutoff = Date.now() - 6 * 60 * 60 * 1000;
  for (const [id, job] of jobs.entries()) {
    if (job.createdAt < cutoff && job.status !== 'converting') {
      safeCleanup(job.inputPath);
      safeCleanup(job.outputPath);
      jobs.delete(id);
    }
  }
}, 30 * 60 * 1000).unref();

server.listen(PORT, HOST, async () => {
  const h = await detectCapabilities();
  console.log(`\nCine Media Player FFmpeg Companion listening on http://${HOST}:${PORT}`);
  console.log(`FFmpeg: ${h.ffmpegVersion || 'NOT FOUND'}`);
  console.log(`FFprobe: ${h.ffprobeAvailable ? 'Available' : 'NOT FOUND'}`);
  console.log(`Hardware H.264 encoders: ${h.hardwareEncoders.length ? h.hardwareEncoders.join(', ') : 'None (software libx264)'}\n`);
});
