import { useState, useEffect } from 'react';
import { getCollections, createCollection, updateCollection, deleteCollection } from '../lib/api';
import type { Collection } from '../types/entry';
import type { TabId } from '../pages/JournalPage';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import CustomCollectionView from './CustomCollectionView';
import { Archive, Trash2, ArrowRight, Plus, X, BookOpen, CalendarDays, NotebookPen } from 'lucide-react';
import { cn } from '../lib/utils';

interface IndexLogProps {
  onNavigate: (tab: TabId) => void;
}

const TYPE_LABELS: Record<string, string> = {
  future: 'Future',
  monthly: 'Monthly',
  custom: 'Collection',
};

const EMOJI_OPTIONS = ['📚', '💡', '🎯', '✅', '🌟', '🏃', '🎨', '🔧', '📝', '🎵', '🌱', '❤️'];

export default function IndexLog({ onNavigate }: IndexLogProps) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [activeCollection, setActiveCollection] = useState<Collection | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newIcon, setNewIcon] = useState('');
  const [loading, setLoading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);

  const loadCollections = () => {
    setLoading(true);
    getCollections()
      .then((data) => setCollections(data ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { loadCollections(); }, []);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    try {
      const c = await createCollection({ title: newTitle.trim(), type: 'custom', icon: newIcon || undefined });
      setCollections((prev) => [...prev, c]);
      setNewTitle('');
      setNewIcon('');
      setShowNewForm(false);
    } catch { /* ignore */ }
  };

  const handleArchive = async (id: number) => {
    try {
      const updated = await updateCollection(id, { archived: true });
      setCollections((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch { /* ignore */ }
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteCollection(id);
      setCollections((prev) => prev.filter((c) => c.id !== id));
      setConfirmDelete(null);
    } catch { /* ignore */ }
  };

  const visibleCollections = collections.filter((c) => !c.archived);

  if (activeCollection) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-4 py-2 border-b border-border flex items-center gap-2">
          <button
            onClick={() => setActiveCollection(null)}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            ← Index
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <CustomCollectionView collection={activeCollection} allCollections={collections} />
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4 pb-16 md:pb-0 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold tracking-tight">Index</h2>
      </div>

      {/* Built-in logs — always shown */}
      <div className="space-y-2">
        {[
          { tab: 'daily' as TabId, label: 'Daily Log', desc: 'Day-to-day rapid logging', Icon: NotebookPen },
          { tab: 'monthly' as TabId, label: 'Monthly Log', desc: 'Month overview & tasks', Icon: CalendarDays },
          { tab: 'future' as TabId, label: 'Future Log', desc: '6-month planning', Icon: BookOpen },
        ].map(({ tab, label, desc, Icon }) => (
          <div
            key={tab}
            className="flex items-center gap-3 p-3 border border-border rounded-sm hover:bg-accent/30 transition-colors group cursor-pointer"
            onClick={() => onNavigate(tab)}
          >
            <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium">{label}</div>
              <div className="text-xs text-muted-foreground">{desc}</div>
            </div>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
          </div>
        ))}
      </div>

      {loading ? (
        <div className="text-sm text-muted-foreground">Loading...</div>
      ) : (
        <div className="space-y-2">
          {visibleCollections.length > 0 && (
            <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide pt-2">Custom Collections</div>
          )}

          {visibleCollections.map((col) => (
            <div
              key={col.id}
              className="flex items-center gap-3 p-3 border border-border rounded-sm hover:bg-accent/30 transition-colors group"
            >
              {/* Icon / title */}
              <div
                className={cn('flex-1 min-w-0', col.type === 'custom' && 'cursor-pointer')}
                onClick={() => col.type === 'custom' && setActiveCollection(col)}
              >
                <div className="flex items-center gap-2">
                  {col.icon && <span>{col.icon}</span>}
                  <span className="text-sm font-medium truncate">{col.title}</span>
                </div>
                {col.ref_month && (
                  <div className="text-xs text-muted-foreground">{col.ref_month}</div>
                )}
              </div>

              {/* Type badge */}
              <Badge variant="outline" className="text-xs shrink-0">
                {TYPE_LABELS[col.type] ?? col.type}
              </Badge>

              {/* Navigate to log */}
              {col.type !== 'custom' && (
                <button
                  onClick={() => onNavigate(col.type === 'future' ? 'future' : 'monthly')}
                  className="opacity-0 group-hover:opacity-100 p-1 rounded-sm hover:bg-accent transition-all text-muted-foreground"
                  title="Open log"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Custom collection actions */}
              {col.type === 'custom' && (
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => handleArchive(col.id)}
                    className="p-1 rounded-sm hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                    title="Archive"
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                  {confirmDelete === col.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleDelete(col.id)}
                        className="text-xs text-destructive hover:underline px-1"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => setConfirmDelete(null)}
                        className="text-xs text-muted-foreground hover:underline px-1"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmDelete(col.id)}
                      className="p-1 rounded-sm hover:bg-accent text-muted-foreground hover:text-destructive transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}

          {/* New collection form */}
          {showNewForm ? (
            <div className="border border-border rounded-sm p-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">New Collection</span>
                <button onClick={() => setShowNewForm(false)}>
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
              <Input
                placeholder="Collection name"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
                autoFocus
              />
              <div>
                <div className="text-xs text-muted-foreground mb-2">Icon (optional)</div>
                <div className="flex flex-wrap gap-1">
                  {EMOJI_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      onClick={() => setNewIcon(emoji === newIcon ? '' : emoji)}
                      className={cn(
                        'w-8 h-8 rounded-sm text-base hover:bg-accent transition-colors',
                        newIcon === emoji && 'bg-accent ring-1 ring-primary'
                      )}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleCreate} disabled={!newTitle.trim()}>Create</Button>
                <Button size="sm" variant="outline" onClick={() => setShowNewForm(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => setShowNewForm(true)}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors py-2"
            >
              <Plus className="h-4 w-4" />
              New Collection
            </button>
          )}
        </div>
      )}
    </div>
  );
}
