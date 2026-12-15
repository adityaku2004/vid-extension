# Local Files & Folder Library

Cine Media Player lets you watch local media files directly inside the browser with **zero server uploads**. Files stay strictly on your machine and play back through local Blob object URLs (`URL.createObjectURL(file)`) or File System handles.

## 1. Drag-and-Drop & Multi-File Queueing (`EmptyState.tsx`, `GestureOverlay.tsx`)

- Drop one or multiple video files (`.mp4`, `.mkv`, `.webm`, `.mov`, `.m4v`, `.ogv`, `.avi`) and subtitle files (`.srt`, `.vtt`, `.ass`, `.ssa`, `.sub`, `.sbv`) simultaneously.
- Dropping onto the active player appends tracks to your live **Queue** (`PlaylistPanel.tsx`) or attaches external subtitle tracks straight to the currently playing video.
- Automatically revokes generated Blob URLs on removal or unmount to prevent memory leaks.

## 2. Local Folder Media Library (`src/browser/fileSystem.ts`, `LibraryFolderView.tsx`)

Open **Playlist Drawer → Library** to scan and browse entire local media folders:

- **Chromium (`showDirectoryPicker`)**: Uses the **File System Access API** to recursively index folders, store `LibraryFolder` and `LibraryItem` metadata (name, size, modified date, file handle) inside IndexedDB `CineMediaPlayerDB`, and play files without re-picking.
- **Firefox Fallback (`<input webkitdirectory>`)**: Automatically falls back when `showDirectoryPicker` is unavailable so Firefox users can still scan and queue nested local directories for the active browser session.

## 3. Built-In Open-Source Sample Movies (`src/utils/sampleMedia.ts`)

For quick testing without local files on hand, `EmptyState.tsx` and `PlaylistPanel.tsx` include 4+ open-source sample entries (**Big Buck Bunny**, **Sintel**, **Tears of Steel**, **Elephants Dream**, plus additional test streams in `sampleMedia.ts` including a Cyberpunk Odyssey HEVC `.mkv` codec diagnostic demo).
