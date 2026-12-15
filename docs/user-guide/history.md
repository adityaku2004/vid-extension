# Watch History, Continue Watching & Bookmarks

Cine Media Player keeps your watch progress and timestamped scene bookmarks saved locally inside your browser profile (`IndexedDB` + `storage.local` / `localStorage`). Nothing is synced to remote servers.

## Automatic Watch History (`CineMediaPlayerDB`)

During playback, `App.tsx` updates your local IndexedDB `history` object store every ~4 seconds and marks entries complete once you reach `95%` of total duration:

- **Toolbar Popup (`Popup.tsx`)**: Displays up to **3 Continue Watching** entries (items between `5s` and `95%`) and **5 Recently Played** videos.
- **History Tab (`HistoryList.tsx`)**: Open **Playlist → History** inside the player to filter by **All**, **Continue**, or **Favorites**, toggle favorites stars, delete single items, or clear history.
- **Resume Playback Banner (`ResumePrompt.tsx`)**: When `Remember Playback Position` is enabled (`true` by default) and saved progress exceeds `10s`, reopening a tracked video offers **Resume from MM:SS** or **Start Over**.

::: info Security Note for Local Files
For privacy and OS sandboxing reasons, browsers forbid extensions and web pages from silently reading arbitrary disk paths across browser restarts. Remote stream URLs resume in one click from history, while local files notify you to re-select the local file (and once opened, Cine Media Player remembers your saved timestamp and offers to resume automatically).
:::

## Color-Coded Timeline Bookmarks (`BookmarksList.tsx`)

1. Press <kbd>B</kbd> during playback (or right-click → **Add Bookmark**) to drop a timestamp pin at your exact current time.
2. Press <kbd>Shift</kbd>+<kbd>M</kbd> (or click the **Bookmark** icon in `TopInfoBar.tsx`) to open the **Bookmarks** tab inside the drawer.
3. From the Bookmarks tab you can:
   - Add custom labels, timestamps (`MM:SS` or `HH:MM:SS`), and color pins (`#00F0FF`, `#FFD700`, `#FF5252`, `#69F0AE`).
   - Edit labels or filter across all bookmarks with the search box.
   - Copy formatted timestamp notes to clipboard.
   - Hover pins directly along `Timeline.tsx` to preview titles and click to seek instantly.
