# Optional FFmpeg Companion & Native Messaging Setup

Cine Media Player works fully in the browser for natively supported containers and codecs without installing anything extra. For **HEVC / H.265**, **AC-3 / E-AC-3**, **DTS**, **MPEG-2**, **VC-1**, **AVI**, or full-file **MKV subtitle extraction**, you can optionally connect a local FFmpeg backend.

## Option 1 — Local HTTP Companion (Easiest)

Requires **Node.js 18+** and **FFmpeg / FFprobe** on your `PATH`.

```bash
npm run companion
```

This binds strictly to `http://127.0.0.1:48123` (never exposed to the network) and provides:

- `GET /health` — FFmpeg/FFprobe version & hardware encoder detection (`h264_nvenc`, `h264_qsv`, `h264_videotoolbox`, `h264_vaapi`, `h264_amf`)
- `POST /probe` — full container/stream inspection via `ffprobe`
- `POST /extract-subtitles` — extract all embedded SRT, ASS/SSA, and WebVTT tracks
- `POST /convert` — streaming disk-backed remux/transcode with NDJSON progress, cancel support, and automatic `libx264` fallback
- `GET /output/:jobId` — HTTP Range streaming (`206 Partial Content`)
- `DELETE /jobs/:jobId` — cancel active FFmpeg job and delete temp files

## Option 2 — Firefox Native Messaging Host (Advanced)

1. Copy `scripts/com.cine_media_player.companion.json.template` to `com.cine_media_player.companion.json`.
2. Replace `/ABSOLUTE/PATH/TO/cine-media-player/scripts/native-messaging-host.mjs` with the real path and run `chmod +x scripts/native-messaging-host.mjs`.
3. Place the JSON manifest in Firefox's native messaging hosts directory:
   - **Linux**: `~/.mozilla/native-messaging-hosts/com.cine_media_player.companion.json`
   - **macOS**: `~/Library/Application Support/Mozilla/NativeMessagingHosts/com.cine_media_player.companion.json`
   - **Windows**: Register the JSON path under `HKCU\Software\Mozilla\NativeMessagingHosts\com.cine_media_player.companion`

## Privacy & Security

- Zero remote servers, telemetry, or analytics.
- Local companion verifies the `Host` header against `127.0.0.1` / `localhost`.
- Original media files are never overwritten.
- Temporary files are written under `os.tmpdir()/cine-media-player-convert` and deleted on completion or cancellation.
