import { useState, useRef, type KeyboardEvent } from 'react';
import type { EntryType, Signifier } from '../types/entry';

interface EntryInputProps {
  onSubmit: (data: {
    content: string;
    type: EntryType;
    signifier: Signifier;
    indent: number;
  }) => void;
  placeholder?: string;
}

const TYPE_CYCLE: EntryType[] = ['task', 'event', 'note'];
const TYPE_SYMBOLS: Record<EntryType, string> = { task: '•', event: '○', note: '−' };
const SIGNIFIER_CYCLE: Signifier[] = ['', 'priority', 'inspiration'];
const SIGNIFIER_SYMBOLS: Record<Signifier, string> = { '': '·', priority: '*', inspiration: '!' };
const SIGNIFIER_LABELS: Record<Signifier, string> = { '': 'No signifier', priority: 'Priority (*)', inspiration: 'Inspiration (!)' };

export default function EntryInput({ onSubmit, placeholder = 'Rapid log...' }: EntryInputProps) {
  const [content, setContent] = useState('');
  const [type, setType] = useState<EntryType>('task');
  const [signifier, setSignifier] = useState<Signifier>('');
  const [indent, setIndent] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const cycleType = () => {
    const idx = TYPE_CYCLE.indexOf(type);
    setType(TYPE_CYCLE[(idx + 1) % TYPE_CYCLE.length]);
  };

  const cycleSignifier = () => {
    const idx = SIGNIFIER_CYCLE.indexOf(signifier);
    setSignifier(SIGNIFIER_CYCLE[(idx + 1) % SIGNIFIER_CYCLE.length]);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Ctrl+Shift+B cycle bullet type (avoids browser's Ctrl+Shift+T "reopen tab")
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'B' || e.key === 'b')) {
      e.preventDefault();
      cycleType();
      return;
    }
    // Ctrl+Shift+P cycle signifier (avoids browser's Ctrl+Shift+S "save as")
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'P' || e.key === 'p')) {
      e.preventDefault();
      cycleSignifier();
      return;
    }
    // Tab to indent
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        setIndent((prev) => Math.max(0, prev - 1));
      } else {
        setIndent((prev) => Math.min(3, prev + 1));
      }
      return;
    }
    // Enter to submit (Shift+Enter for newline)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
      return;
    }
    // Escape to clear
    if (e.key === 'Escape') {
      setContent('');
      setSignifier('');
      setIndent(0);
      setType('task');
      inputRef.current?.blur();
    }
  };

  const handleChange = (val: string) => {
    // Auto-detect signifiers at start
    if (val.startsWith('* ')) {
      setSignifier('priority');
      setContent(val.slice(2));
      return;
    }
    if (val.startsWith('! ')) {
      setSignifier('inspiration');
      setContent(val.slice(2));
      return;
    }
    setContent(val);
  };

  const handleSubmit = () => {
    const trimmed = content.trim();
    if (!trimmed) return;
    onSubmit({ content: trimmed, type, signifier, indent });
    setContent('');
    setSignifier('');
    setIndent(0);
    inputRef.current?.focus();
  };

  return (
    <div className="flex items-start gap-2 p-3 border-t border-border bg-background">
      {/* Type toggle button */}
      <button
        onClick={cycleType}
        title="Cycle type (Ctrl+Shift+B)"
        className="mt-1 w-7 h-7 flex items-center justify-center rounded-sm border border-border hover:bg-accent transition-colors text-sm font-mono shrink-0"
      >
        {TYPE_SYMBOLS[type]}
      </button>

      {/* Signifier toggle button */}
      <button
        onClick={cycleSignifier}
        title={`Signifier: ${SIGNIFIER_LABELS[signifier]} (Ctrl+Shift+P)`}
        className={`mt-1 w-7 h-7 flex items-center justify-center rounded-sm border transition-colors text-sm font-mono shrink-0 ${
          signifier ? 'border-primary text-primary bg-primary/10' : 'border-border text-muted-foreground hover:bg-accent'
        }`}
      >
        {SIGNIFIER_SYMBOLS[signifier]}
      </button>

      {/* Indent indicator */}
      {indent > 0 && (
        <div className="mt-2 flex gap-0.5 shrink-0">
          {Array.from({ length: indent }).map((_, i) => (
            <div key={i} className="w-0.5 h-4 bg-border rounded" />
          ))}
        </div>
      )}

      <textarea
        ref={inputRef}
        value={content}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        rows={1}
        className="flex-1 resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground leading-relaxed min-h-[28px] max-h-32"
        style={{ overflowY: 'auto' }}
      />

      <button
        onClick={handleSubmit}
        className="mt-1 px-3 py-1 text-xs bg-primary text-primary-foreground rounded-sm hover:bg-primary/90 transition-colors shrink-0"
      >
        Add
      </button>
    </div>
  );
}
