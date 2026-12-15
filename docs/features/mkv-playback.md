# MKV Playback & Codec Diagnostics

Cine Media Player includes a custom client-side **Matroska / EBML** parser (`src/utils/mkvDiagnostics.ts` and `src/utils/mkvSubtitleParser.ts`) that runs completely inside browser memory with zero native binaries required.

<ThemeDiagram
  file="02-media-playback-pipeline.svg"
  alt="MKV Container Inspection and FastSeek Pipeline"
  caption="Pre-play EBML track inspection, embedded subtitle extraction, fastSeek, and AudioOnlyVisualizer fallback"
/>

## How EBML Inspection Works

1. **Magic Header Check (`isMkvContainer`)**: Verifies the `.mkv` extension or inspects the first `32` bytes for the EBML magic signature (`0x1A 0x45 0xDF 0xA3`).
2. **Track & Codec Inspection (`inspectAndDiagnoseMkv`)**: Reads up to the first `16 MB` (`slice(0, 16 * 1024 * 1024)`) to locate Matroska `Tracks` elements (`TrackType`, `CodecID`, resolution, pixel bit depth, audio channels, and sample rate).
3. **Compatibility Evaluation**:
   - **Browser-Compatible Video**: `V_MPEG4/ISO/AVC` (8-bit H.264), `V_VP8`, `V_VP9`, `V_AV1`, `V_THEORA`.
   - **Flagged Video Codecs**: `V_MPEGH/ISO/HEVC` (H.265), `V_MPEG2`, `V_MPEG1`, `V_MS/VFW/FOURCC` (XviD/DivX/VC-1), `V_REAL/RV40`, and 10-bit Hi10P AVC.
   - **Flagged Audio Codecs**: `A_DTS` (whereas `AAC`, `Opus`, `Vorbis`, `MP3`, `FLAC`, `AC-3`/`E-AC-3` are recognized).

## Audio-Only Fallback & FFmpeg Commands

When a Matroska file contains an unsupported video stream (e.g., 10-bit HEVC) alongside a playable audio stream, `VideoPlayer.tsx` automatically renders **`AudioOnlyVisualizer.tsx`** instead of a silent black screen—keeping audio playback responsive while offering one-click diagnostic actions.

Opening **`CodecDiagnosticModal.tsx`** (top-bar Wrench button or context menu) exposes:
- Parsed video and audio stream specifications
- Copy-ready **lossless container remux** command (`ffmpeg -i "<file>" -c copy "output.mp4"`)
- Copy-ready **H.264 hardware-compatible transcode** command (`ffmpeg -i "<file>" -c:v libx264 -preset fast -crf 18 -c:a copy "output.mp4"`)

<ScreenshotSlot
  title="MKV Stream & Codec Diagnostic Modal"
  filename="mkv-diagnostic.png"
  description="CodecDiagnosticModal showing parsed EBML tracks, compatibility flags, and copy-ready FFmpeg commands."
  capture-hint="Open any .mkv file and click the Wrench icon in TopInfoBar to capture the diagnostic modal."
/>
