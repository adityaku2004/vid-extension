# Watch History & Timeline Bookmarks

Cine Media Player combines **IndexedDB watch progress tracking** (`src/browser/indexedDB.ts`), **per-video position resume prompts** (`ResumePrompt.tsx`), and **color-coded timeline bookmarks** (`BookmarksList.tsx`, `Timeline.tsx`)—all stored locally inside your browser profile.

<ThemeDiagram
  file="06-data-flow.svg"
  alt="Watch History, Bookmarks, and Preferences Data Flow"
  caption="How useVideoPlayer, extensionStorage, and IndexedDB CineMediaPlayerDB keep Popup, History, and ResumePrompt in sync"
/>

## Watch History & Continue Watching

- **IndexedDB Store (`CineMediaPlayerDB`, `history` store)**: Saves playback position (`position`), duration (`duration`), timestamp (`lastPlayed`), favorite flag (`isFavorite`), resolution, and source URL approximately every `4 seconds`, marking entries `completed: true` at `≥95%`.
- **Continue Watching**: Any video between `5s` and `95%` progress shows up in both the extension **Toolbar Popup (`Popup.tsx`)** and **Playlist → History (`HistoryList.tsx`)**.
- **Resume Playback Banner (`ResumePrompt.tsx`)**: Reopening a tracked video with `>10s` saved progress (and `autoResume: true`) displays an interactive **Resume** / **Start Over** card.

## Timeline Bookmarks (`BookmarksList.tsx` & `Timeline.tsx`)

- **One-Key Pinning**: Press <kbd>B</kbd> (or right-click → **Add Bookmark**) to drop a timestamp pin (`cine_video_bookmarks_list`).
- **Four Color Pins**: Assign `#00F0FF` (Cyan), `#FFD700` (Gold), `#FF5252` (Coral), or `#69F0AE` (Mint) markers.
- **Interactive Seekbar Markers**: Bookmarks render directly along the timeline seekbar (`Timeline.tsx`); hovering displays the bookmark label in `TimeTooltip.tsx` and clicking seeks straight to that second.
- **Exportable Notes**: Search bookmarks by label, jump between tracks, edit titles, or copy all bookmarks formatted with timestamps to the clipboard.
