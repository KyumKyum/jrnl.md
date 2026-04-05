import { useState, useEffect, useCallback } from 'react';
import { format } from 'date-fns';
import { Pencil, BookOpen } from 'lucide-react';
import Calendar from './Calendar';
import EntryList from './EntryList';
import EntryInput from './EntryInput';
import MigrateModal from './MigrateModal';
import { getEntries, createEntry, getCollections } from '../lib/api';
import { useUndo } from '../hooks/useUndo';
import type { Entry, Collection } from '../types/entry';

interface DailyLogProps {
  showUndo: ReturnType<typeof useUndo<Entry>>['showUndo'];
}

export default function DailyLog({ showUndo }: DailyLogProps) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [entries, setEntries] = useState<Entry[]>([]);
  const [mode, setMode] = useState<'rapid' | 'reflection'>('rapid');
  const [migrateEntry, setMigrateEntry] = useState<Entry | null>(null);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(false);

  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  const today = new Date();
  const isFirstWeek = today.getDate() <= 7;
  const isCurrentMonth = today.getMonth() === selectedDate.getMonth() && today.getFullYear() === selectedDate.getFullYear();

  useEffect(() => {
    getCollections().then(setCollections).catch(() => {});
  }, []);

  const loadEntries = useCallback(() => {
    setLoading(true);
    getEntries({ collection: 'daily', date: dateStr })
      .then((data) => setEntries(data ?? []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [dateStr]);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const handleAdd = async (data: {
    content: string;
    type: Entry['type'];
    signifier: Entry['signifier'];
    indent: number;
  }) => {
    try {
      const entry = await createEntry({
        collection: 'daily',
        date: dateStr,
        type: data.type,
        content: data.content,
        signifier: data.signifier,
        indent: data.indent,
        state: 'open',
      });
      setEntries((prev) => [...prev, entry]);
    } catch { /* ignore */ }
  };

  const handleUpdate = (updated: Entry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  };

  const handleDelete = (id: number) => {
    const deleted = entries.find((e) => e.id === id);
    if (deleted) {
      showUndo({
        data: deleted,
        message: 'Entry deleted',
        onUndo: async (e) => {
          const restored = await createEntry({
            collection: 'daily',
            date: dateStr,
            type: e.type,
            content: e.content,
            signifier: e.signifier,
            indent: e.indent,
            state: e.state,
          });
          setEntries((prev) => [...prev, restored]);
        },
      });
    }
    setEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const handleMigrated = (updated: Entry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  };

  return (
    <div className="flex flex-col lg:flex-row h-full pb-16 md:pb-0">
      {/* Left: mini calendar */}
      <div className="lg:w-64 xl:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-border p-4">
        <Calendar selectedDate={selectedDate} onSelectDate={setSelectedDate} />

        {/* Monthly migration banner */}
        {isFirstWeek && isCurrentMonth && (
          <div className="mt-4 p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-sm text-xs text-amber-800 dark:text-amber-200">
            Review last month's open tasks — migrate, schedule, or mark irrelevant?
          </div>
        )}
      </div>

      {/* Right: day log */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border shrink-0">
          <h2 className="text-sm font-medium">
            {format(selectedDate, 'EEEE, MMMM d, yyyy')}
          </h2>
          <button
            onClick={() => setMode((m) => m === 'rapid' ? 'reflection' : 'rapid')}
            className="flex items-center gap-1.5 px-2 py-1 rounded-sm border border-border hover:bg-accent transition-colors text-xs text-muted-foreground"
            title={mode === 'rapid' ? 'Switch to Reflection mode' : 'Switch to Rapid Log mode'}
          >
            {mode === 'rapid' ? <BookOpen className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
            {mode === 'rapid' ? 'Reflect' : 'Log'}
          </button>
        </div>

        {/* Reflection mode bulk actions */}
        {mode === 'reflection' && (
          <div className="px-4 py-2 border-b border-border bg-muted/30 flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground">Reflection mode — click entries to highlight</span>
          </div>
        )}

        {/* Entry list */}
        <div className="flex-1 overflow-auto py-2">
          {loading ? (
            <div className="text-center text-sm text-muted-foreground py-8">Loading...</div>
          ) : (
            <EntryList
              entries={entries}
              mode={mode}
              onUpdate={handleUpdate}
              onDelete={handleDelete}
              onMigrate={setMigrateEntry}
            />
          )}
        </div>

        {/* Entry input — only in rapid mode */}
        {mode === 'rapid' && (
          <div className="shrink-0">
            <EntryInput onSubmit={handleAdd} />
          </div>
        )}
      </div>

      {/* Migrate modal */}
      <MigrateModal
        entry={migrateEntry}
        collections={collections}
        onClose={() => setMigrateEntry(null)}
        onMigrated={handleMigrated}
      />
    </div>
  );
}
