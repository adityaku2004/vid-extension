import React, { useState, useEffect } from 'react';
import { FolderPlus, Film, Tv, GraduationCap, BookOpen, Video, Heart, Star, Sparkles, Music, Folder } from 'lucide-react';
import { Modal } from '../Common/Modal';
import { LibraryCollection } from '../../types/library';
import { generateId } from '../../utils/fileHelpers';

interface CollectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingCollections: LibraryCollection[];
  editingCollection?: LibraryCollection | null;
  onSave: (collection: LibraryCollection) => void;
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
  onSave
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLLECTION_COLORS[0]);
  const [icon, setIcon] = useState('folder');
  const [parentId, setParentId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      if (editingCollection) {
        setName(editingCollection.name);
        setColor(editingCollection.color || COLLECTION_COLORS[0]);
        setIcon(editingCollection.icon || 'folder');
        setParentId(editingCollection.parentId || null);
      } else {
        setName('');
        setColor(COLLECTION_COLORS[0]);
        setIcon('film');
        setParentId(null);
      }
    }
  }, [isOpen, editingCollection]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({
      id: editingCollection?.id || generateId(),
      name: trimmed,
      color,
      icon,
      parentId: parentId || null,
      dateCreated: editingCollection?.dateCreated || Date.now()
    });
    onClose();
  };

  // Prevent selecting self as parent
  const validParents = existingCollections.filter((c) => c.id !== editingCollection?.id);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingCollection ? 'Edit Collection' : 'Create Collection'}
      subtitle="Organize your videos into custom groups or nested collections"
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
            placeholder="e.g. Movies, Tutorials, Documentaries..."
            className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 focus:border-blue-500 text-white placeholder-gray-500 outline-none"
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
