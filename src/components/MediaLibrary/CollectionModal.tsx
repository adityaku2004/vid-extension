import React, { useState, useEffect, useRef } from 'react';
import { FolderPlus, Film, Tv, GraduationCap, BookOpen, Video, Heart, Star, Sparkles, Music, Folder, ImagePlus } from 'lucide-react';
import { Modal } from '../Common/Modal';
import { LibraryCollection } from '../../types/library';
import { generateId } from '../../utils/fileHelpers';

interface CollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingCollections: LibraryCollection[];
  editingCollection?: LibraryCollection | null;
  onSave: (collection: LibraryCollection) => void;
  onUploadArtwork?: (key: string, file: File, kind: 'poster' | 'backdrop') => Promise<boolean>;
}

const COLLECTION_COLORS = [
  '#3B82F6', // Deep Blue
  '#10B981', // Green
  '#00F0FF', // Cyan
  '#8B5CF6', // Purple
  '#F59E0B', // Amber
  '#EF4444', // Red
  '#EC4899', // Pink
  '#14B8A6'  // Teal
];

export const COLLECTION_ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  folder: Folder,
  film: Film,
  tv: Tv,
  graduation: GraduationCap,
  book: BookOpen,
  video: Video,
  heart: Heart,
  star: Star,
  sparkles: Sparkles,
  music: Music
};

export const CollectionModal: React.FC<CollectionModalProps> = ({
  isOpen,
  onClose,
  existingCollections,
  editingCollection,
  onSave,
  onUploadArtwork
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLLECTION_COLORS[0]);
  const [icon, setIcon] = useState('folder');
  const [parentId, setParentId] = useState<string | null>(null);
  const [pendingPoster, setPendingPoster] = useState<File | null>(null);
  const [pendingBackdrop, setPendingBackdrop] = useState<File | null>(null);
  const posterRef = useRef<HTMLInputElement | null>(null);
  const backdropRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (editingCollection) {
        setName(editingCollection.name);
        setDescription(editingCollection.description || '');
        setColor(editingCollection.color || COLLECTION_COLORS[0]);
        setIcon(editingCollection.icon || 'folder');
        setParentId(editingCollection.parentId || null);
      } else {
        setName('');
        setDescription('');
        setColor(COLLECTION_COLORS[0]);
        setIcon('film');
        setParentId(null);
      }
      setPendingPoster(null);
      setPendingBackdrop(null);
    }
  }, [isOpen, editingCollection]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const id = editingCollection?.id || generateId();
    let hasPoster = editingCollection?.hasPoster;
    let hasBackdrop = editingCollection?.hasBackdrop;
    let posterUpdatedAt = editingCollection?.posterUpdatedAt;
    let backdropUpdatedAt = editingCollection?.backdropUpdatedAt;

    if (onUploadArtwork && pendingPoster) {
      if (await onUploadArtwork(`collection:${id}`, pendingPoster, 'poster')) {
        hasPoster = true;
        posterUpdatedAt = Date.now();
      }
    }
    if (onUploadArtwork && pendingBackdrop) {
      if (await onUploadArtwork(`backdrop:collection:${id}`, pendingBackdrop, 'backdrop')) {
        hasBackdrop = true;
        backdropUpdatedAt = Date.now();
      }
    }

    onSave({
      id,
      name: trimmed,
      description: description.trim() || undefined,
      color,
      icon,
      parentId: parentId || null,
      itemOrder: editingCollection?.itemOrder,
      hasPoster,
      hasBackdrop,
      posterUpdatedAt,
      backdropUpdatedAt,
      dateCreated: editingCollection?.dateCreated || Date.now()
    });
    onClose();
  };

  const validParents = existingCollections.filter((c) => c.id !== editingCollection?.id);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingCollection ? 'Edit Collection' : 'Create Collection'}
      subtitle="Organize movies & TV shows into curated groups or nested collections"
      icon={<FolderPlus className="w-5 h-5 text-blue-400" />}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div>
          <label className="block text-gray-300 font-semibold mb-1.5">Collection Name</label>
          <input
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Sci-Fi Favorites, Documentaries, Classics..."
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white placeholder-gray-500 outline-none"
          />
        </div>

        <div>
          <label className="block text-gray-300 font-semibold mb-1.5">Description (Optional)</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Short description for this collection..."
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white placeholder-gray-500 outline-none resize-none"
          />
        </div>

        <div>
          <label className="block text-gray-300 font-semibold mb-1.5">Parent Collection (Optional)</label>
          <select
            value={parentId || ''}
            onChange={(e) => setParentId(e.target.value || null)}
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white outline-none"
          >
            <option value="">None (Top Level)</option>
            {validParents.map((col) => (
              <option key={col.id} value={col.id}>
                {col.name}
              </option>
            ))}
          </select>
        </div>

        {onUploadArtwork && (
          <div className="grid grid-cols-2 gap-2">
            <input
              ref={posterRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setPendingPoster(e.target.files?.[0] || null)}
            />
            <input
              ref={backdropRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setPendingBackdrop(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              onClick={() => posterRef.current?.click()}
              className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 flex items-center justify-center gap-1.5 truncate"
            >
              <ImagePlus className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="truncate">{pendingPoster ? pendingPoster.name : 'Custom Poster'}</span>
            </button>
            <button
              type="button"
              onClick={() => backdropRef.current?.click()}
              className="py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-200 flex items-center justify-center gap-1.5 truncate"
            >
              <ImagePlus className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">{pendingBackdrop ? pendingBackdrop.name : 'Custom Backdrop'}</span>
            </button>
          </div>
        )}

        <div>
          <label className="block text-gray-300 font-semibold mb-1.5">Color Accent</label>
          <div className="flex flex-wrap items-center gap-2">
            {COLLECTION_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                className={`w-7 h-7 rounded-full border-2 transition-transform ${
                  color === c ? 'border-white scale-110 shadow-lg' : 'border-transparent opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Select color ${c}`}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="block text-gray-300 font-semibold mb-1.5">Icon</label>
          <div className="grid grid-cols-5 gap-2">
            {Object.entries(COLLECTION_ICON_MAP).map(([key, IconComp]) => (
              <button
                key={key}
                type="button"
                onClick={() => setIcon(key)}
                className={`p-2.5 rounded-xl border flex items-center justify-center transition-all ${
                  icon === key
                    ? 'bg-blue-500/20 border-blue-400 text-white'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:text-white hover:bg-white/10'
                }`}
                title={key}
              >
                <IconComp className="w-4 h-4" style={icon === key ? { color } : undefined} />
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-gray-200 font-medium transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 disabled:opacity-50 text-white font-semibold transition-colors"
          >
            {editingCollection ? 'Save Changes' : 'Create Collection'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

