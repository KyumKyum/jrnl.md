import { useState, useEffect, useCallback } from 'react';
import { format, getDaysInMonth } from 'date-fns';
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp, X } from 'lucide-react';
import { getEntries, createEntry, deleteEntry } from '../lib/api';
import type { Entry } from '../types/entry';
import EntryInput from './EntryInput';
import MigrateModal from './MigrateModal';
import { cn } from '../lib/utils';

const TYPE_SYMBOLS: Record<string, string> = { task: '•', event: '○', note: '−' };

export default function MonthlyLog() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return format(now, 'yyyy-MM');
  });
  const [entries, setEntries] = useState<Entry[]>([]);
  const [highlightsOpen, setHighlightsOpen] = useState(false);
  const [migrateEntry, setMigrateEntry] = useState<Entry | null>(null);
  const [loading, setLoading] = useState(false);

  const monthDate = new Date(month + '-01');

  const loadEntries = useCallback(() => {
    setLoading(true);
    getEntries({ collection: 'monthly', month })
      .then((data) => setEntries(data ?? []))
      .catch(() => setEntries([]))
      .finally(() => setLoading(false));
  }, [month]);

  useEffect(() => { loadEntries(); }, [loadEntries]);

  const handleAdd = async (data: {
    content: string;
    type: Entry['type'];
    signifier: Entry['signifier'];
    indent: number;
  }) => {
    try {
      const entry = await createEntry({
        collection: 'monthly',
        month,
        type: data.type,
        content: data.content,
        signifier: data.signifier,
        indent: data.indent,
        state: 'open',
      });
      setEntries((prev) => [...prev, entry]);
    } catch { /* ignore */ }
  };

  const handleMigrated = (updated: Entry) => {
    setEntries((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
  };

  const handleDelete = async (id: number) => {
    try {
      await deleteEntry(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch { /* ignore */ }
  };

  const daysInMonth = getDaysInMonth(monthDate);
  const dayEntries: Record<number, Entry[]> = {};
  entries.forEach((e) => {
    if (e.date) {
      const day = parseInt(e.date.split('-')[2]);
      if (!dayEntries[day]) dayEntries[day] = [];
      dayEntries[day].push(e);
    }
  });

  const warmHighlights = entries.filter((e) => e.highlight === 'warm');
  const coolHighlights = entries.filter((e) => e.highlight === 'cool');
  const hasHighlights = warmHighlights.length > 0 || coolHighlights.length > 0;

  const taskEntries = entries.filter((e) => !e.date);

  const prevMonth = () => {
    const d = new Date(month + '-01');
    d.setMonth(d.getMonth() - 1);
    setMonth(format(d, 'yyyy-MM'));
  };
  const nextMonth = () => {
    const d = new Date(month + '-01');
    d.setMonth(d.getMonth() + 1);
    setMonth(format(d, 'yyyy-MM'));
  };

  return (
    <div className="flex flex-col lg:flex-row h-full pb-16 md:pb-0">
      {/* Left: calendar list of days */}
      <div className="lg:w-64 xl:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-border overflow-auto">
        {/* Month nav */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-border sticky top-0 bg-background z-10">
          <button onClick={prevMonth} className="p-1 rounded-sm hover:bg-accent transition-colors">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-sm font-medium">{format(monthDate, 'MMMM yyyy')}</span>
          <button onClick={nextMonth} className="p-1 rounded-sm hover:bg-accent transition-colors">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Days */}
        <div className="divide-y divide-border">
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
            const date = new Date(monthDate.getFullYear(), monthDate.getMonth(), day);
            const dayStr = format(date, 'EEE');
            const dayEntryList = dayEntries[day] ?? [];
            return (
              <div key={day} className="px-4 py-1.5 hover:bg-accent/30 transition-colors">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-mono w-6 text-right shrink-0">{day}</span>
                  <span className="text-xs text-muted-foreground w-7 shrink-0">{dayStr}</span>
                  <span className="text-xs text-muted-foreground truncate">
                    {dayEntryList[0]?.content ?? ''}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right: task list */}
      <div className="flex-1 flex flex-col min-h-0">
        <div className="px-4 py-3 border-b border-border shrink-0">
          <h2 className="text-sm font-medium">Tasks — {format(monthDate, 'MMMM yyyy')}</h2>
        </div>

        {loading ? (
          <div className="text-center text-sm text-muted-foreground py-8">Loading...</div>
        ) : (
          <div className="flex-1 overflow-auto">
            <div className="space-y-0.5 py-2">
              {taskEntries.map((entry) => (
                <div
                  key={entry.id}
                  className={cn(
                    'flex items-start gap-2 px-4 py-1.5 hover:bg-accent/30 transition-colors group/entry',
                    entry.state === 'complete' && 'text-muted-foreground',
                    entry.state === 'irrelevant' && 'line-through text-muted-foreground',
                  )}
                  style={{ paddingLeft: `${entry.indent * 16 + 16}px` }}
                >
                  <span className="text-sm font-mono w-5 shrink-0 text-muted-foreground">
                    {TYPE_SYMBOLS[entry.type]}
                  </span>
                  <span className="text-sm flex-1">{entry.content}</span>
                  {entry.type === 'task' && entry.state === 'open' && (
                    <button
                      onClick={() => setMigrateEntry(entry)}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0 opacity-0 group-hover/entry:opacity-100"
                      title="Migrate"
                    >
                      ›
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="opacity-0 group-hover/entry:opacity-100 transition-opacity text-muted-foreground hover:text-destructive shrink-0"
                    title="Delete"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {taskEntries.length === 0 && (
                <div className="text-center text-sm text-muted-foreground py-6">
                  No tasks for this month.
                </div>
              )}
            </div>

            {/* Highlights section */}
            {hasHighlights && (
              <div className="border-t border-border mx-4 mt-4">
                <button
                  onClick={() => setHighlightsOpen((v) => !v)}
                  className="flex items-center gap-2 w-full py-3 text-sm font-medium hover:text-foreground transition-colors"
                >
                  Highlights
                  {highlightsOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
                {highlightsOpen && (
                  <div className="space-y-3 pb-4">
                    {warmHighlights.length > 0 && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Key Moments</div>
                        {warmHighlights.map((e) => (
                          <div key={e.id} className="highlight-warm text-sm px-2 py-1 rounded-sm mb-1">
                            {e.content}
                          </div>
                        ))}
                      </div>
                    )}
                    {coolHighlights.length > 0 && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Follow-ups</div>
                        {coolHighlights.map((e) => (
                          <div key={e.id} className="highlight-cool text-sm px-2 py-1 rounded-sm mb-1">
                            {e.content}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="shrink-0">
          <EntryInput onSubmit={handleAdd} placeholder="Add monthly task..." />
        </div>
      </div>

      <MigrateModal
        entry={migrateEntry}
        collections={[]}
        onClose={() => setMigrateEntry(null)}
        onMigrated={handleMigrated}
      />
    </div>
  );
}
