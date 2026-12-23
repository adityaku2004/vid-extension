import React from 'react';
import {
  FolderPlus,
  RefreshCw,
  Trash2,
  Image as ImageIcon,
  Globe,
  PlayCircle,
  HardDrive,
  ShieldCheck
} from 'lucide-react';
import {
  LibraryPreferences,
  StorageEstimateInfo,
  ThumbnailQuality,
  MetadataProvider
} from '../../types/library';
import { LibraryFolder } from '../../browser/types';
import { formatFileSize } from '../../utils/fileHelpers';

interface LibrarySettingsViewProps {
  prefs: LibraryPreferences;
  folders: LibraryFolder[];
  storageInfo: StorageEstimateInfo;
  onUpdatePrefs: (patch: Partial<LibraryPreferences>) => void;
  onAddFolder: () => void;
  onRescanFolder: (folder: LibraryFolder) => void;
  onRemoveFolder: (folderId: string) => void;
  onClearArtworkCache: () => void;
}

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  isLight: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, description, checked, isLight, onChange }) => (
  <div className="flex items-start justify-between gap-4 py-2">
    <div className="min-w-0">
      <div className={`text-xs font-semibold ${isLight ? 'text-slate-900' : 'text-white'}`}>
        {label}
      </div>
      <p className={`text-[11px] mt-0.5 ${isLight ? 'text-slate-500' : 'text-gray-400'}`}>
        {description}
      </p>
    </div>
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`relative w-10 h-5 rounded-full shrink-0 transition-colors ${
        checked ? 'bg-blue-500' : isLight ? 'bg-slate-300' : 'bg-white/15'
      }`}
      role="switch"
      aria-checked={checked}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export const LibrarySettingsView: React.FC<LibrarySettingsViewProps> = ({
  prefs,
  folders,
  storageInfo,
  onUpdatePrefs,
  onAddFolder,
  onRescanFolder,
  onRemoveFolder,
  onClearArtworkCache
}) => {
  const isLight = prefs.theme === 'light';
  const sectionBg = isLight
    ? 'bg-white border-slate-200'
    : 'bg-[#0b0e14]/90 border-white/10';
  const subtleText = isLight ? 'text-slate-500' : 'text-gray-400';

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h2 className="text-lg font-bold">Library Settings</h2>
        <p className={`text-xs ${subtleText}`}>
          Configure folders, artwork cache, optional online metadata lookup, and playback behavior
        </p>
      </div>

      {/* 1. Library Management */}
      <section className={`p-5 rounded-2xl border space-y-3 ${sectionBg}`}>
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold">Library Management</h3>
          </div>
          <button
            type="button"
            onClick={onAddFolder}
            className="px-3 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Add Folder</span>
          </button>
        </div>

        {folders.length === 0 ? (
          <p className={`text-xs py-2 ${subtleText}`}>No folders added yet.</p>
        ) : (
          <div className="space-y-2">
            {folders.map((folder) => (
              <div
                key={folder.id}
                className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                  isLight ? 'bg-slate-50 border-slate-200' : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{folder.name}</div>
                  <div className={`text-[10px] font-mono-time ${subtleText}`}>
                    {folder.fileCount} files
                    {folder.lastScanned
                      ? ` • Last scanned ${new Date(folder.lastScanned).toLocaleDateString()}`
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onRescanFolder(folder)}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Rescan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFolder(folder.id)}
                    className="p-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-300"
                    title="Remove folder from library"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2 border-t border-white/10 divide-y divide-white/5">
          <ToggleRow
            label="Missing File Detection"
            description="Flag files that are moved or deleted when rescanning folders."
            checked={prefs.missingFileDetection}
            isLight={isLight}
            onChange={(missingFileDetection) => onUpdatePrefs({ missingFileDetection })}
          />
          <ToggleRow
            label="Auto-Scan Reminder on Open"
            description="Remember your preference to prompt folder rescans when opening the library (browser permissions still apply)."
            checked={prefs.autoScanOnOpen}
            isLight={isLight}
            onChange={(autoScanOnOpen) => onUpdatePrefs({ autoScanOnOpen })}
          />
        </div>
      </section>

      {/* 2. Artwork & Cache */}
      <section className={`p-5 rounded-2xl border space-y-3 ${sectionBg}`}>
        <div className="flex items-center gap-2 pb-2 border-b border-white/10">
          <ImageIcon className="w-4 h-4 text-blue-400" />
          <h3 className="text-sm font-bold">Artwork &amp; Cache</h3>
        </div>

        <ToggleRow
          label="Auto-Generate Video Posters"
          description="Automatically extract representative frame thumbnails in the background when adding videos."
          checked={prefs.autoGeneratePosters}
          isLight={isLight}
          onChange={(autoGeneratePosters) => onUpdatePrefs({ autoGeneratePosters })}
        />

        <ToggleRow
          label="Prefer Online Artwork"
          description="When online metadata lookup is enabled, apply remote posters if available."
          checked={prefs.preferOnlineArtwork}
          isLight={isLight}
          onChange={(preferOnlineArtwork) => onUpdatePrefs({ preferOnlineArtwork })}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${subtleText}`}>
              Thumbnail Quality
            </label>
            <select
              value={prefs.thumbnailQuality}
              onChange={(e) => onUpdatePrefs({ thumbnailQuality: e.target.value as ThumbnailQuality })}
              className={`w-full px-3 py-2 rounded-xl border text-xs outline-none ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900'
                  : 'bg-black/40 border-white/15 text-white'
              }`}
            >
              <option value="low">Low (320×180 — smallest cache)</option>
              <option value="medium">Medium (480×270 — balanced)</option>
              <option value="high">High (640×360 — sharp)</option>
            </select>
          </div>
          <div>
            <label className={`block text-xs font-semibold mb-1.5 ${subtleText}`}>
              Target Cache Limit (MB)
            </label>
            <input
              type="number"
              min={20}
              max={500}
              step={10}
              value={prefs.maxCacheMb}
              onChange={(e) => onUpdatePrefs({ maxCacheMb: Math.max(20, Number(e.target.value) || 100) })}
              className={`w-full px-3 py-2 rounded-xl border text-xs outline-none font-mono-time ${
                isLight
                  ? 'bg-slate-50 border-slate-300 text-slate-900'
                  : 'bg-black/40 border-white/15 text-white'
              }`}
            />
          </div>
        </div>

        <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <span className={subtleText}>Current Artwork Cache: </span>
            <span className="font-mono-time font-bold">
              {storageInfo.thumbnailCount} images ({formatFileSize(storageInfo.thumbnailBytes)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClearArtworkCache}
            className="px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold"
          >
            Clear Artwork Cache
          </button>
        </div>
      </section>

      {/* 3. Optional Metadata Lookup (Privacy-First, OFF by default) */}
      <section className={`p-5 rounded-2xl border space-y-3 ${sectionBg}`}>
        <div className="flex items-center gap-2 pb-2 border-b border-white/10">
          <Globe className="w-4 h-4 text-blue-400" />
          <h3 className="text-sm font-bold">Online Metadata Lookup</h3>
        </div>

        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-2.5 text-[11px] text-emerald-200">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
          <p>
            Disabled by default for full offline privacy. When enabled, queries are sent only when
            you explicitly click &ldquo;Match Online&rdquo; on a movie or TV show.
          </p>
        </div>

        <ToggleRow
          label="Enable Online Metadata Lookup"
          description="Allow optional manual lookup of descriptions, release years, genres, and ratings."
          checked={prefs.onlineMetadataEnabled}
          isLight={isLight}
          onChange={(onlineMetadataEnabled) =>
            onUpdatePrefs({
              onlineMetadataEnabled,
              metadataProvider: onlineMetadataEnabled && prefs.metadataProvider === 'none' ? 'tvmaze' : prefs.metadataProvider
            })
          }
        />

        <div>
          <label className={`block text-xs font-semibold mb-1.5 ${subtleText}`}>
            Metadata Provider
          </label>
          <select
            value={prefs.metadataProvider}
            disabled={!prefs.onlineMetadataEnabled}
            onChange={(e) => onUpdatePrefs({ metadataProvider: e.target.value as MetadataProvider })}
            className={`w-full px-3 py-2 rounded-xl border text-xs outline-none disabled:opacity-50 ${
              isLight
                ? 'bg-slate-50 border-slate-300 text-slate-900'
                : 'bg-black/40 border-white/15 text-white'
            }`}
          >
            <option value="none">None (Offline Only)</option>
            <option value="tvmaze">TVmaze Public API (No API key required)</option>
          </select>
        </div>
      </section>

      {/* 4. Playback Preferences */}
      <section className={`p-5 rounded-2xl border space-y-3 ${sectionBg}`}>
        <div className="flex items-center gap-2 pb-2 border-b border-white/10">
          <PlayCircle className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-bold">Playback &amp; Episodes</h3>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Auto-Mark Watched Threshold</span>
            <span className="font-mono-time text-blue-400 font-bold">
              {prefs.autoMarkWatchedThreshold}%
            </span>
          </div>
          <input
            type="range"
            min={75}
            max={99}
            step={1}
            value={prefs.autoMarkWatchedThreshold}
            onChange={(e) => onUpdatePrefs({ autoMarkWatchedThreshold: Number(e.target.value) })}
            className="w-full accent-blue-500"
          />
        </div>

        <ToggleRow
          label="Auto-Play Next TV Episode"
          description="Automatically advance to the next episode in the season when playback finishes."
          checked={prefs.episodeAutoplayNext}
          isLight={isLight}
          onChange={(episodeAutoplayNext) => onUpdatePrefs({ episodeAutoplayNext })}
        />

        <ToggleRow
          label="Remove Completed Items from Continue Watching"
          description="Hide finished movies and episodes from the Continue Watching shelf."
          checked={prefs.removeCompletedFromContinue}
          isLight={isLight}
          onChange={(removeCompletedFromContinue) => onUpdatePrefs({ removeCompletedFromContinue })}
        />
      </section>
    </div>
  );
};
