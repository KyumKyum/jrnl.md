import { useState, useEffect, useRef, useCallback } from 'react';
import { Search, X, ChevronDown } from 'lucide-react';
import { search } from '../lib/api';
import type { SearchResult } from '../lib/api';
import type { TabId } from '../pages/JournalPage';
import { cn } from '../lib/utils';

interface SearchBarProps {
  onNavigate: (tab: TabId) => void;
}

const COLLECTION_TAB: Record<string, TabId> = {
  daily: 'daily',
  monthly: 'monthly',
  future: 'future',
  custom: 'index',
};

const COLLECTION_LABEL: Record<string, string> = {
  daily: 'Daily Log',
  monthly: 'Monthly Log',
  future: 'Future Log',
  custom: 'Collections',
};

const TYPE_SYMBOLS: Record<string, string> = { task: '•', event: '○', note: '−' };

export default function SearchBar({ onNavigate }: SearchBarProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [filterType, setFilterType] = useState('');
  const [filterHighlight, setFilterHighlight] = useState('');
  const [filterState, setFilterState] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Global Ctrl+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 0);
      }
      if (e.key === 'Escape' && open) {
        setOpen(false);
        setQuery('');
        setResults([]);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);

  // Click outside to close
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return; }
    setLoading(true);
    try {
      const data = await search({
        q,
        type: filterType || undefined,
        highlight: filterHighlight || undefined,
        state: filterState || undefined,
      });
      setResults(data ?? []);
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [filterType, filterHighlight, filterState]);

  useEffect(() => {
    const timer = setTimeout(() => doSearch(query), 300);
    return () => clearTimeout(timer);
  }, [query, doSearch]);

  // Group results by collection
  const grouped: Record<string, SearchResult[]> = {};
  results.forEach((r) => {
    const key = r.collection;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(r);
  });

  const handleSelect = (result: SearchResult) => {
    onNavigate(COLLECTION_TAB[result.collection] ?? 'daily');
    setOpen(false);
    setQuery('');
    setResults([]);
  };

  const toggleFilter = (setter: React.Dispatch<React.SetStateAction<string>>, val: string) => {
    setter((prev) => prev === val ? '' : val);
  };

  const activeFiltersCount = [filterType, filterHighlight, filterState].filter(Boolean).length;

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Search input */}
      <div
        className={cn(
          'flex items-center gap-2 px-3 h-8 rounded-sm border transition-colors cursor-text',
          open ? 'border-primary bg-background shadow-sm' : 'border-border bg-muted/30 hover:bg-muted/50'
        )}
        onClick={() => {
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 0);
        }}
      >
        <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search... (Ctrl+K)"
          className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          onFocus={() => setOpen(true)}
        />
        {query && (
          <button
            onClick={(e) => { e.stopPropagation(); setQuery(''); setResults([]); }}
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        {activeFiltersCount > 0 && (
          <span className="bg-primary text-primary-foreground rounded-full text-xs w-4 h-4 flex items-center justify-center shrink-0">
            {activeFiltersCount}
          </span>
        )}
      </div>

      {/* Dropdown */}
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-popover border border-border rounded-sm shadow-lg z-50 overflow-hidden">
          {/* Filters */}
          <div className="border-b border-border">
            <button
              onClick={() => setShowFilters((v) => !v)}
              className="flex items-center gap-1 px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground w-full transition-colors"
            >
              Filters {activeFiltersCount > 0 && `(${activeFiltersCount})`}
              <ChevronDown className={cn('h-3 w-3 ml-auto transition-transform', showFilters && 'rotate-180')} />
            </button>

            {showFilters && (
              <div className="px-3 pb-2 space-y-2">
                <div className="flex flex-wrap gap-1">
                  <span className="text-xs text-muted-foreground mr-1">Type:</span>
                  {['task', 'event', 'note'].map((t) => (
                    <button
                      key={t}
                      onClick={() => toggleFilter(setFilterType, t)}
                      className={cn(
                        'px-2 py-0.5 text-xs rounded-sm border transition-colors',
                        filterType === t ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-accent'
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  <span className="text-xs text-muted-foreground mr-1">Highlight:</span>
                  {['warm', 'cool'].map((h) => (
                    <button
                      key={h}
                      onClick={() => toggleFilter(setFilterHighlight, h)}
                      className={cn(
                        'px-2 py-0.5 text-xs rounded-sm border transition-colors',
                        filterHighlight === h ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-accent'
                      )}
                    >
                      {h === 'warm' ? 'Key Moment' : 'Follow-up'}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  <span className="text-xs text-muted-foreground mr-1">State:</span>
                  {['open', 'complete', 'migrated', 'scheduled', 'irrelevant'].map((s) => (
                    <button
                      key={s}
                      onClick={() => toggleFilter(setFilterState, s)}
                      className={cn(
                        'px-2 py-0.5 text-xs rounded-sm border transition-colors',
                        filterState === s ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:bg-accent'
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Results */}
          <div className="max-h-80 overflow-auto">
            {loading && (
              <div className="text-center text-sm text-muted-foreground py-4">Searching...</div>
            )}
            {!loading && query && results.length === 0 && (
              <div className="text-center text-sm text-muted-foreground py-4">No results found</div>
            )}
            {!loading && !query && (
              <div className="text-center text-sm text-muted-foreground py-4">Start typing to search...</div>
            )}
            {Object.entries(grouped).map(([collection, items]) => (
              <div key={collection}>
                <div className="px-3 py-1.5 text-xs font-medium text-muted-foreground bg-muted/30 sticky top-0">
                  {COLLECTION_LABEL[collection] ?? collection}
                </div>
                {items.map((result) => (
                  <button
                    key={result.id}
                    onClick={() => handleSelect(result)}
                    className="w-full flex items-start gap-2 px-3 py-2 hover:bg-accent transition-colors text-left"
                  >
                    <span className="text-sm font-mono text-muted-foreground shrink-0 mt-0.5">
                      {TYPE_SYMBOLS[result.type]}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">{result.content}</div>
                      <div className="text-xs text-muted-foreground">
                        {result.date ?? result.month ?? result.collection_title}
                      </div>
                    </div>
                    {result.highlight && (
                      <span className="text-xs shrink-0">
                        {result.highlight === 'warm' ? '' : ''}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
