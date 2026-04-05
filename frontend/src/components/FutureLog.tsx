import { useState, useEffect, useCallback } from 'react';
import { format, addMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getEntries, createEntry, deleteEntry } from '../lib/api';
import type { Entry } from '../types/entry';
import EntryInput from './EntryInput';
import { cn } from '../lib/utils';

const TYPE_SYMBOLS: Record<string, string> = { task: '•', event: '○', note: '−' };
const STATE_SYMBOLS: Record<string, string> = {
  open: '',
  complete: '×',
  migrated: '›',
  scheduled: '‹',
  irrelevant: '',
};

function MonthBlock({ month, entries, onAdd, onDelete }: {
  month: string;
  entries: Entry[];
  onAdd: (month: string, data: { content: string; type: Entry['type']; signifier: Entry['signifier']; indent: number }) => void;
  onDelete: (month: string, id: number) => void;
}) {
  const [showInput, setShowInput] = useState(false);
  const [monthDate] = useState(() => new Date(month + '-01'));

  return (
    <div className="border border-border rounded-sm p-3 flex flex-col gap-2 min-h-[120px]">
      <div className="font-medium text-sm border-b border-border pb-1 mb-1">
        {format(monthDate, 'MMMM')}
      </div>
      <div className="flex-1 space-y-0.5">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className={cn(
              'flex items-start gap-1.5 text-xs group/entry',
              entry.state === 'complete' && 'text-muted-foreground',
              entry.state === 'irrelevant' && 'line-through text-muted-foreground',
            )}
            style={{ paddingLeft: `${entry.indent * 12}px` }}
          >
            <span className="font-mono shrink-0">
              {entry.state !== 'open' ? STATE_SYMBOLS[entry.state] : TYPE_SYMBOLS[entry.type]}
            </span>
            {entry.signifier === 'priority' && <span className="text-muted-foreground shrink-0">*</span>}
            {entry.signifier === 'inspiration' && <span className="text-muted-foreground shrink-0">!</span>}
            <span className="break-words flex-1">{entry.content}</span>
            <button
              onClick={() => onDelete(month, entry.id)}
              className="opacity-0 group-hover/entry:opacity-100 transition-opacity text-muted-foreground hover:text-destructive shrink-0"
              title="Delete"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>
      {showInput ? (
        <EntryInput
          onSubmit={(data) => { onAdd(month, data); setShowInput(false); }}
          placeholder="Add entry..."
        />
      ) : (
        <button
          onClick={() => setShowInput(true)}
          className="text-xs text-muted-foreground hover:text-foreground transition-colors text-left"
        >
          + Add entry
        </button>
      )}
    </div>
  );
}


export default function FutureLog() {
  const [windowStart, setWindowStart] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [entriesByMonth, setEntriesByMonth] = useState<Record<string, Entry[]>>({});

  const months = Array.from({ length: 6 }, (_, i) => {
    const d = addMonths(windowStart, i);
    return format(d, 'yyyy-MM');
  });

  // Year header
  const yearStart = new Date(months[0] + '-01').getFullYear();
  const yearEnd = new Date(months[5] + '-01').getFullYear();
  const yearLabel = yearStart === yearEnd ? String(yearStart) : `${yearStart}–${yearEnd}`;

  const loadMonth = useCallback(async (month: string) => {
    try {
      const data = await getEntries({ collection: 'future', month });
      setEntriesByMonth((prev) => ({ ...prev, [month]: data ?? [] }));
    } catch {
      setEntriesByMonth((prev) => ({ ...prev, [month]: [] }));
    }
  }, []);

  useEffect(() => {
    months.forEach(loadMonth);
  }, [windowStart]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAdd = async (
    month: string,
    data: { content: string; type: Entry['type']; signifier: Entry['signifier']; indent: number }
  ) => {
    try {
      const entry = await createEntry({
        collection: 'future',
        month,
        type: data.type,
        content: data.content,
        signifier: data.signifier,
        indent: data.indent,
        state: 'open',
      });
      setEntriesByMonth((prev) => ({
        ...prev,
        [month]: [...(prev[month] ?? []), entry],
      }));
    } catch { /* ignore */ }
  };

  const handleDelete = async (month: string, id: number) => {
    try {
      await deleteEntry(id);
      setEntriesByMonth((prev) => ({
        ...prev,
        [month]: (prev[month] ?? []).filter((e) => e.id !== id),
      }));
    } catch { /* ignore */ }
  };

  return (
    <div className="p-4 md:p-6 space-y-4 pb-16 md:pb-0">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold tracking-tight">{yearLabel}</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setWindowStart(addMonths(windowStart, -6))}
            className="p-1.5 rounded-sm border border-border hover:bg-accent transition-colors"
            aria-label="Previous 6 months"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setWindowStart(addMonths(windowStart, 6))}
            className="p-1.5 rounded-sm border border-border hover:bg-accent transition-colors"
            aria-label="Next 6 months"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 2x3 grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {months.map((month) => (
          <MonthBlock
            key={month}
            month={month}
            entries={entriesByMonth[month] ?? []}
            onAdd={handleAdd}
            onDelete={handleDelete}
          />
        ))}
      </div>
    </div>
  );
}
