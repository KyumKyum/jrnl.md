import { useState } from 'react';
import type { Entry, EntryType, EntryState, Highlight } from '../types/entry';
import { updateEntry, deleteEntry } from '../lib/api';
import { cn } from '../lib/utils';
import { Trash2, ArrowRight, ArrowLeft, Check } from 'lucide-react';

interface EntryListProps {
  entries: Entry[];
  mode: 'rapid' | 'reflection';
  onUpdate: (entry: Entry) => void;
  onDelete: (id: number) => void;
  onMigrate: (entry: Entry) => void;
}

const TYPE_SYMBOLS: Record<EntryType, string> = { task: '•', event: '○', note: '−' };
const STATE_SYMBOLS: Record<EntryState, string> = {
  open: '',
  complete: '×',
  migrated: '›',
  scheduled: '‹',
  irrelevant: '',
};
const SIGNIFIER_SYMBOLS: Record<string, string> = { priority: '*', inspiration: '!', '': '' };

function EntrySymbol({ entry }: { entry: Entry }) {
  const base = TYPE_SYMBOLS[entry.type];
  if (entry.state === 'complete') return <span className="text-muted-foreground">×</span>;
  if (entry.state === 'migrated') return <span className="text-muted-foreground">›</span>;
  if (entry.state === 'scheduled') return <span className="text-muted-foreground">‹</span>;
  return <span>{base}</span>;
}

interface EntryItemProps {
  entry: Entry;
  mode: 'rapid' | 'reflection';
  onUpdate: (entry: Entry) => void;
  onDelete: (id: number) => void;
  onMigrate: (entry: Entry) => void;
}

function EntryItem({ entry, mode, onUpdate, onDelete, onMigrate }: EntryItemProps) {
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(entry.content);

  const isIrrelevant = entry.state === 'irrelevant';
  const isComplete = entry.state === 'complete';

  const handleHighlightCycle = async () => {
    if (mode !== 'reflection') return;
    const current = entry.highlight ?? null;
    const next = current === null ? 'warm' : current === 'warm' ? 'cool' : null;
    try {
      // Send "" to clear (null can't be distinguished from "not provided" by backend)
      const updated = await updateEntry(entry.id, { highlight: next ?? ('' as Highlight) });
      onUpdate(updated);
    } catch { /* ignore */ }
  };

  const handleStateToggle = async (state: EntryState) => {
    const next = entry.state === state ? 'open' : state;
    try {
      const updated = await updateEntry(entry.id, { state: next });
      onUpdate(updated);
    } catch { /* ignore */ }
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) return;
    try {
      const updated = await updateEntry(entry.id, { content: editContent.trim() });
      onUpdate(updated);
      setEditing(false);
    } catch { /* ignore */ }
  };

  const handleDelete = async () => {
    try {
      await deleteEntry(entry.id);
      onDelete(entry.id);
    } catch { /* ignore */ }
  };

  const indentPx = entry.indent * 20;

  return (
    <div
      className={cn(
        'group flex items-start gap-2 px-3 py-1.5 rounded-sm transition-colors',
        mode === 'reflection' && entry.type === 'task' && 'cursor-pointer',
        entry.highlight === 'warm' && 'highlight-warm',
        entry.highlight === 'cool' && 'highlight-cool',
        !entry.highlight && mode === 'reflection' && 'hover:bg-accent/50',
        mode === 'rapid' && 'hover:bg-accent/30',
      )}
      style={{ paddingLeft: `${indentPx + 12}px` }}
      onClick={mode === 'reflection' ? handleHighlightCycle : undefined}
    >
      {/* Bullet symbol */}
      <span className="text-sm font-mono w-5 shrink-0 mt-0.5 text-muted-foreground">
        <EntrySymbol entry={entry} />
      </span>

      {/* Signifier */}
      {entry.signifier && (
        <span className="text-xs text-muted-foreground shrink-0 mt-0.5">
          {SIGNIFIER_SYMBOLS[entry.signifier]}
        </span>
      )}

      {/* Content */}
      <div className="flex-1 min-w-0">
        {editing ? (
          <input
            autoFocus
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSaveEdit();
              if (e.key === 'Escape') { setEditing(false); setEditContent(entry.content); }
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full text-sm bg-transparent outline-none border-b border-primary"
          />
        ) : (
          <span
            className={cn(
              'text-sm leading-relaxed break-words',
              isIrrelevant && 'line-through text-muted-foreground',
              isComplete && 'text-muted-foreground',
            )}
            onDoubleClick={mode === 'rapid' ? (e) => { e.stopPropagation(); setEditing(true); } : undefined}
          >
            {entry.content}
          </span>
        )}

        {/* Migration link chips */}
        {(entry.migrated_to || entry.migrated_from) && (
          <div className="flex gap-2 mt-0.5">
            {entry.migrated_from && (
              <span className="text-xs text-muted-foreground border border-border rounded px-1">
                ← {entry.migrated_from}
              </span>
            )}
            {entry.migrated_to && (
              <span className="text-xs text-muted-foreground border border-border rounded px-1">
                → {entry.migrated_to}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div
        className={cn(
          'flex items-center gap-1 shrink-0',
          mode === 'rapid' ? 'opacity-0 group-hover:opacity-100 transition-opacity' : ''
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {mode === 'rapid' && !editing && (
          <>
            <button
              onClick={() => handleStateToggle('complete')}
              title="Mark complete"
              className={cn(
                'p-1 rounded text-xs hover:bg-accent transition-colors',
                isComplete ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              ×
            </button>
            <button
              onClick={() => handleStateToggle('irrelevant')}
              title="Mark irrelevant"
              className={cn(
                'p-1 rounded text-xs hover:bg-accent transition-colors',
                isIrrelevant ? 'text-primary' : 'text-muted-foreground'
              )}
            >
              ~~
            </button>
            <button
              onClick={handleDelete}
              title="Delete"
              className="p-1 rounded text-muted-foreground hover:text-destructive hover:bg-accent transition-colors"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </>
        )}
        {mode === 'reflection' && entry.type === 'task' && (
          <>
            <button
              onClick={() => handleStateToggle('complete')}
              title={isComplete ? 'Mark open' : 'Mark complete'}
              className={cn(
                'p-1 rounded hover:bg-accent transition-colors',
                isComplete ? 'text-primary' : 'text-muted-foreground hover:text-primary'
              )}
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            {entry.state === 'open' && (
              <>
                <button
                  onClick={() => onMigrate(entry)}
                  title="Migrate >"
                  className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => handleStateToggle('scheduled')}
                  title="Schedule <"
                  className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function EntryList({ entries, mode, onUpdate, onDelete, onMigrate }: EntryListProps) {
  if (entries.length === 0) {
    return (
      <div className="text-center text-sm text-muted-foreground py-8">
        {mode === 'rapid' ? 'No entries yet. Start logging below.' : 'No entries for this day.'}
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {entries.map((entry) => (
        <EntryItem
          key={entry.id}
          entry={entry}
          mode={mode}
          onUpdate={onUpdate}
          onDelete={onDelete}
          onMigrate={onMigrate}
        />
      ))}
    </div>
  );
}

// Export the STATE_SYMBOLS for any external use
export { STATE_SYMBOLS };
