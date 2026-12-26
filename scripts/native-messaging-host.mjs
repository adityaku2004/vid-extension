#!/usr/bin/env node
/**
 * Cine Media Player — Firefox Native Messaging Host (Optional Advanced Backend)
 *
 * Implements the standard browser Native Messaging stdio protocol:
 *   4-byte little-endian uint32 length prefix + UTF-8 JSON message.
 *
 * Supported actions:
 *   - { id, action: "ping" }
 *   - { id, action: "probe", filePath }
 *   - { id, action: "extract_subtitles", filePath }
 *   - { id, action: "convert", filePath, outputDir, mode, quality, audioTrackIndex, preserveSubtitles }
 *   - { id, action: "cancel", jobId }
 *
 * Install via scripts/com.cine_media_player.companion.json.template in Firefox's
 * native-messaging-hosts directory. Never required for browser-native playback.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, execFile } from 'node:child_process';

const activeJobs = new Map();

function sendMessage(obj) {
  const payload = Buffer.from(JSON.stringify(obj), 'utf8');
  const header = Buffer.alloc(4);
  header.writeUInt32LE(payload.length, 0);
  process.stdout.write(Buffer.concat([header, payload]));
}

function runExec(cmd, args, timeoutMs = 15000) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) resolve({ ok: false, stdout: '', stderr: String(stderr || err.message) });
      else resolve({ ok: true, stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

async function handlePing(id) {
  const [ffVer, fpVer, encOut] = await Promise.all([
    runExec('ffmpeg', ['-version'], 4000),
    runExec('ffprobe', ['-version'], 4000),
    runExec('ffmpeg', ['-hide_banner', '-encoders'], 4000)
  ]);
  const hwCandidates = ['h264_nvenc', 'h264_qsv', 'h264_videotoolbox', 'h264_amf'];
  const hardwareEncoders = encOut.ok
    ? hwCandidates.filter((enc) => new RegExp(`\\b${enc}\\b`).test(encOut.stdout))
    : [];
  sendMessage({
    id,
    event: 'response',
    ok: ffVer.ok,
    ffmpegVersion: ffVer.ok ? ffVer.stdout.split('\n')[0].trim() : null,
    ffprobeAvailable: fpVer.ok,
    hardwareEncoders,
    platform: `${os.platform()}-${os.arch()}`
  });
}

function isReadableFile(filePath) {
  if (typeof filePath !== 'string' || !filePath.trim()) return false;
  try {
    const stat = fs.statSync(filePath);
    return stat.isFile();
  } catch {
    return false;
  }
}

async function handleProbe(id, filePath) {
  if (!isReadableFile(filePath)) {
    return sendMessage({ id, event: 'error', error: 'File not found or not readable.' });
  }
  const res = await runExec('ffprobe', [
    '-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', filePath
  ]);
  if (!res.ok) {
    return sendMessage({ id, event: 'error', error: res.stderr || 'ffprobe failed.' });
  }
  try {
    sendMessage({ id, event: 'response', ok: true, probe: JSON.parse(res.stdout) });
  } catch {
    sendMessage({ id, event: 'error', error: 'Invalid ffprobe JSON output.' });
  }
}

async function handleExtractSubtitles(id, filePath) {
  if (!isReadableFile(filePath)) {
    return sendMessage({ id, event: 'error', error: 'File not found or not readable.' });
  }
  const probeRes = await runExec('ffprobe', [
    '-v', 'error', '-print_format', 'json', '-select_streams', 's', '-show_streams', filePath
  ]);
  if (!probeRes.ok) {
    return sendMessage({ id, event: 'error', error: probeRes.stderr || 'ffprobe failed.' });
  }

  let streams = [];
  try {
    streams = JSON.parse(probeRes.stdout).streams || [];
  } catch {
    streams = [];
  }

  const textCodecs = new Set(['subrip', 'srt', 'ass', 'ssa', 'webvtt', 'mov_text', 'text']);
  const tracks = [];
  for (let i = 0; i < streams.length; i++) {
    const s = streams[i];
    const codec = String(s.codec_name || '').toLowerCase();
    if (!textCodecs.has(codec)) continue;
    const fmt = codec === 'ass' || codec === 'ssa' ? codec : codec === 'webvtt' ? 'webvtt' : 'srt';
    const extract = await runExec('ffmpeg', [
      '-v', 'error', '-i', filePath, '-map', `0:s:${i}`, '-f', fmt, 'pipe:1'
    ], 30000);
    if (extract.ok && extract.stdout.trim()) {
      tracks.push({
        index: i,
        trackNumber: s.index,
        codec,
        format: fmt.toUpperCase(),
        language: s.tags?.language || 'und',
        title: s.tags?.title || '',
        isDefault: Boolean(s.disposition?.default),
        isForced: Boolean(s.disposition?.forced),
        content: extract.stdout
      });
    }
  }
  sendMessage({ id, event: 'response', ok: true, tracks });
}

async function handleConvert(msg) {
  const { id, filePath, mode = 'video-transcode', quality = 'balanced', audioTrackIndex, preserveSubtitles = true } = msg;
  if (!isReadableFile(filePath)) {
    return sendMessage({ id, event: 'error', error: 'File not found or not readable.' });
  }
  const qMap = {
    fast: { crf: '26', preset: 'ultrafast' },
    balanced: { crf: '23', preset: 'veryfast' },
    high: { crf: '18', preset: 'fast' },
    compact: { crf: '28', preset: 'fast' }
  };
  const q = qMap[quality] || qMap.balanced;
  const jobId = crypto.randomBytes(8).toString('hex');
  const outDir = path.join(os.tmpdir(), 'cine-media-player-convert');
  fs.mkdirSync(outDir, { recursive: true });
  const baseName = path.basename(filePath, path.extname(filePath)).replace(/[^\w.\- ()]/g, '_') || 'video';
  const outputPath = path.join(outDir, `${jobId}_${baseName}_h264.mp4`);

  const args = ['-y', '-hide_banner', '-nostats', '-progress', 'pipe:1', '-i', filePath, '-map', '0:v:0'];
  if (typeof audioTrackIndex === 'number' && audioTrackIndex >= 0) {
    args.push('-map', `0:a:${audioTrackIndex}?`);
  } else {
    args.push('-map', '0:a?');
  }
  if (preserveSubtitles) {
    args.push('-map', '0:s?', '-c:s', 'mov_text');
  }

  if (mode === 'fast-remux') {
    args.push('-c:v', 'copy', '-c:a', 'copy');
  } else if (mode === 'audio-transcode') {
    args.push('-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k');
  } else if (mode === 'full-transcode') {
    args.push('-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-preset', q.preset, '-crf', q.crf, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k');
  } else {
    args.push('-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-preset', q.preset, '-crf', q.crf, '-pix_fmt', 'yuv420p', '-c:a', 'copy');
  }
  args.push('-movflags', '+faststart', outputPath);

  const proc = spawn('ffmpeg', args, { stdio: ['ignore', 'pipe', 'pipe'] });
  activeJobs.set(jobId, { proc, outputPath });
  sendMessage({ id, event: 'started', jobId, outputPath });

  let buf = '';
  let latestUs = 0;
  proc.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    const lines = buf.split('\n');
    buf = lines.pop() || '';
    for (const line of lines) {
      const [k, v] = line.trim().split('=');
      if ((k === 'out_time_us' || k === 'out_time_ms') && isFinite(Number(v))) {
        latestUs = Number(v);
      } else if (k === 'progress') {
        sendMessage({ id, event: 'progress', jobId, timeSec: latestUs / 1_000_000, done: v === 'end' });
      }
    }
  });

  let stderrBuf = '';
  proc.stderr.on('data', (c) => {
    stderrBuf = (stderrBuf + c.toString('utf8')).slice(-4000);
  });

  proc.on('close', (code) => {
    activeJobs.delete(jobId);
    if (code === 0 && fs.existsSync(outputPath)) {
      sendMessage({ id, event: 'completed', jobId, outputPath, size: fs.statSync(outputPath).size });
    } else {
      try { if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath); } catch {}
      sendMessage({ id, event: 'error', jobId, error: stderrBuf || `FFmpeg exited with code ${code}` });
    }
  });
}

function handleCancel(id, jobId) {
  const job = activeJobs.get(jobId);
  if (!job) return sendMessage({ id, event: 'response', ok: false, error: 'Job not found' });
  try { job.proc.kill('SIGTERM'); } catch {}
  try { if (fs.existsSync(job.outputPath)) fs.unlinkSync(job.outputPath); } catch {}
  activeJobs.delete(jobId);
  sendMessage({ id, event: 'response', ok: true, cancelled: jobId });
}

async function dispatch(msg) {
  const id = msg?.id ?? null;
  switch (msg?.action) {
    case 'ping': return handlePing(id);
    case 'probe': return handleProbe(id, msg.filePath);
    case 'extract_subtitles': return handleExtractSubtitles(id, msg.filePath);
    case 'convert': return handleConvert(msg);
    case 'cancel': return handleCancel(id, msg.jobId);
    default:
      sendMessage({ id, event: 'error', error: `Unknown action: ${String(msg?.action)}` });
  }
}

// Length-prefixed stdin frame reader
let inputBuffer = Buffer.alloc(0);
process.stdin.on('data', (chunk) => {
  inputBuffer = Buffer.concat([inputBuffer, chunk]);
  while (inputBuffer.length >= 4) {
    const msgLen = inputBuffer.readUInt32LE(0);
    if (msgLen <= 0 || msgLen > 16 * 1024 * 1024) {
      inputBuffer = Buffer.alloc(0);
      break;
    }
    if (inputBuffer.length < 4 + msgLen) break;
    const jsonBytes = inputBuffer.subarray(4, 4 + msgLen);
    inputBuffer = inputBuffer.subarray(4 + msgLen);
    try {
      const msg = JSON.parse(jsonBytes.toString('utf8'));
      dispatch(msg).catch((err) => sendMessage({ id: msg?.id ?? null, event: 'error', error: String(err) }));
    } catch (err) {
      sendMessage({ id: null, event: 'error', error: `Invalid JSON: ${String(err)}` });
    }
  }
});
