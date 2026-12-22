import React, { useState, useRef } from 'react';
import {
  Globe,
  AlertTriangle,
  Download,
  Upload,
  Trash2,
  CheckCircle2,
  Info
} from 'lucide-react';
import { Modal } from '../Common/Modal';
import { LibraryCollection, DuplicateMatch } from '../../types/library';
import { formatFileSize } from '../../utils/fileHelpers';
import { formatTime } from '../../utils/formatTime';
import { DuplicateDecision } from '../../hooks/useLibraryManager';

/* ==================== 1. ADD ONLINE VIDEO MODAL ==================== */

interface AddOnlineVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  collections: LibraryCollection[];
  onAdd: (payload: {
    url: string;
    title: string;
    description?: string;
    category?: string;
    collectionId?: string | null;
    virtualFolder?: string;
  }) => Promise<void>;
}

export const AddOnlineVideoModal: React.FC<AddOnlineVideoModalProps> = ({
  isOpen,
  onClose,
  collections,
  onAdd
}) => {
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [virtualFolder, setVirtualFolder] = useState('');
  const [collectionId, setCollectionId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setSubmitting(true);
    try {
      await onAdd({
        url: url.trim(),
        title: title.trim(),
        description: description.trim() || undefined,
        category: category.trim() || undefined,
        virtualFolder: virtualFolder.trim() || undefined,
        collectionId: collectionId || null
      });
      setUrl('');
      setTitle('');
      setDescription('');
      setCategory('');
      setVirtualFolder('');
      setCollectionId('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Online Video Source"
      subtitle="Saves only the stream URL and metadata — never downloads videos automatically"
      icon={<Globe className="w-5 h-5 text-blue-400" />}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
        <div>
          <label className="block text-gray-300 font-semibold mb-1">Video Stream URL *</label>
          <input
            type="url"
            required
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com/video.mp4"
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white placeholder-gray-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-gray-300 font-semibold mb-1">Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Optional custom title"
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white placeholder-gray-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-gray-300 font-semibold mb-1">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes or synopsis"
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white placeholder-gray-500 outline-none resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-gray-300 font-semibold mb-1">Category</label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Tutorials"
              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white placeholder-gray-500 outline-none"
            />
          </div>
          <div>
            <label className="block text-gray-300 font-semibold mb-1">Virtual Folder</label>
            <input
              type="text"
              value={virtualFolder}
              onChange={(e) => setVirtualFolder(e.target.value)}
              placeholder="e.g. Courses/Web"
              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white placeholder-gray-500 outline-none"
            />
          </div>
        </div>

        {collections.length > 0 && (
          <div>
            <label className="block text-gray-300 font-semibold mb-1">Collection</label>
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
            >
              <option value="">None</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-gray-200 font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !url.trim()}
            className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white font-semibold"
          >
            {submitting ? 'Probing Stream...' : 'Save to Library'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

/* ==================== 2. DUPLICATE WARNING MODAL ==================== */

interface DuplicateWarningModalProps {
  match: DuplicateMatch | null;
  onResolve: (decision: DuplicateDecision) => void;
}

export const DuplicateWarningModal: React.FC<DuplicateWarningModalProps> = ({
  match,
  onResolve
}) => {
  if (!match) return null;

  return (
    <Modal
      isOpen={Boolean(match)}
      onClose={() => onResolve({ action: 'skip' })}
      title="Possible Duplicate Detected"
      subtitle={match.reason}
      icon={<AlertTriangle className="w-5 h-5 text-amber-400" />}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-white/5 border border-white/10">
            <div className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold mb-1">
              Already in Library
            </div>
            <div className="font-semibold text-white truncate">{match.existing.title}</div>
            <div className="text-gray-400 truncate mt-0.5">{match.existing.originalFilename}</div>
            <div className="text-gray-400 font-mono-time mt-1 flex items-center gap-2">
              {match.existing.fileSize ? <span>{formatFileSize(match.existing.fileSize)}</span> : null}
              {match.existing.duration ? <span>{formatTime(match.existing.duration)}</span> : null}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/30">
            <div className="text-[10px] uppercase tracking-wider text-blue-300 font-semibold mb-1">
              Incoming File
            </div>
            <div className="font-semibold text-white truncate">{match.incoming.title}</div>
            <div className="text-gray-300 truncate mt-0.5">{match.incoming.originalFilename}</div>
            <div className="text-gray-300 font-mono-time mt-1 flex items-center gap-2">
              {match.incoming.fileSize ? <span>{formatFileSize(match.incoming.fileSize)}</span> : null}
              {match.incoming.duration ? <span>{formatTime(match.incoming.duration)}</span> : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={() => onResolve({ action: 'skipAll' })}
            className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-gray-300 font-medium"
          >
            Skip All
          </button>
          <button
            type="button"
            onClick={() => onResolve({ action: 'skip' })}
            className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={() => onResolve({ action: 'keepAll' })}
            className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 font-medium"
          >
            Keep All
          </button>
          <button
            type="button"
            onClick={() => onResolve({ action: 'keep' })}
            className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-semibold"
          >
            Keep Both
          </button>
        </div>
      </div>
    </Modal>
  );
};

/* ==================== 3. IMPORT / EXPORT BACKUP MODAL ==================== */

interface ImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  videoCount: number;
  collectionCount: number;
  thumbnailCount: number;
  onExport: (includeThumbnails: boolean) => Promise<void>;
  onImport: (file: File) => Promise<{
    importedVideos: number;
    skippedDuplicates: number;
    importedCollections: number;
  }>;
}

export const ImportExportModal: React.FC<ImportExportModalProps> = ({
  isOpen,
  onClose,
  videoCount,
  collectionCount,
  thumbnailCount,
  onExport,
  onImport
}) => {
  const [includeThumbnails, setIncludeThumbnails] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleExport = async () => {
    setBusy(true);
    setError(null);
    try {
      await onExport(includeThumbnails);
      setResult('Backup exported successfully.');
    } catch (e) {
      setError((e as Error).message || 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const summary = await onImport(file);
      setResult(
        `Restored ${summary.importedVideos} videos and ${summary.importedCollections} collections (${summary.skippedDuplicates} duplicates skipped).`
      );
    } catch (err) {
      setError((err as Error).message || 'Invalid backup file');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Library Backup & Restore"
      subtitle="Export or import metadata, collections, favorites, and playback progress as JSON"
      icon={<Download className="w-5 h-5 text-emerald-400" />}
      maxWidth="max-w-lg"
    >
      <div className="space-y-4 text-xs">
        <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h4 className="font-bold text-white text-sm">Export Library</h4>
              <p className="text-gray-400 text-[11px] mt-0.5">
                {videoCount} videos • {collectionCount} collections • {thumbnailCount} cached posters.
                Original video files are never included.
              </p>
            </div>
          </div>

          <label className="flex items-center gap-2 text-gray-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeThumbnails}
              onChange={(e) => setIncludeThumbnails(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
            <span>Include generated posters/thumbnails in backup (larger file)</span>
          </label>

          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="w-full py-2.5 rounded-xl bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON Backup</span>
          </button>
        </div>

        <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
          <div>
            <h4 className="font-bold text-white text-sm">Import Library</h4>
            <p className="text-gray-400 text-[11px] mt-0.5">
              Restores metadata, collections, and preferences while detecting duplicates.
              Local files can be relinked afterward if moved.
            </p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="w-full py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>Select Backup JSON File</span>
          </button>
        </div>

        {result && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{result}</span>
          </div>
        )}
        {error && (
          <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </Modal>
  );
};

/* ==================== 4. CONFIRM DIALOG ==================== */

interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = true,
  onConfirm,
  onCancel
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onCancel}
    title={title}
    icon={<Trash2 className={`w-5 h-5 ${destructive ? 'text-red-400' : 'text-blue-400'}`} />}
    maxWidth="max-w-md"
  >
    <div className="space-y-4 text-xs">
      <p className="text-gray-300 leading-relaxed">{message}</p>
      <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-gray-200 font-medium"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`px-4 py-2 rounded-xl font-semibold ${
            destructive
              ? 'bg-red-500 hover:bg-red-400 text-white'
              : 'bg-blue-500 hover:bg-blue-400 text-white'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </div>
  </Modal>
);
