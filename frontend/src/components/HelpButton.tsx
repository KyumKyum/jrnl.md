import { useState } from 'react';
import { X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';

export default function HelpButton() {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="p-2 rounded-sm hover:bg-accent transition-colors text-muted-foreground hover:text-foreground text-sm font-medium"
          aria-label="Help"
          title="Help"
        >
          ?
        </button>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" className="w-80 max-h-[70vh] overflow-auto p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold text-sm">jrnl.md Guide</h3>
          <button onClick={() => setOpen(false)}>
            <X className="h-4 w-4 text-muted-foreground" />
          </button>
        </div>

        <Section title="Bullet Types">
          <Row symbol="•" label="Task" desc="An actionable item" />
          <Row symbol="○" label="Event" desc="A date-related experience" />
          <Row symbol="−" label="Note" desc="A fact, idea, or observation" />
        </Section>

        <Section title="Task States">
          <Row symbol="×" label="Complete" desc="Done" />
          <Row symbol="›" label="Migrated" desc="Moved to another collection" />
          <Row symbol="‹" label="Scheduled" desc="Moved to Future Log" />
          <Row symbol="~~" label="Irrelevant" desc="No longer matters" />
        </Section>

        <Section title="Signifiers">
          <Row symbol="*" label="Priority" desc="Important item" />
          <Row symbol="!" label="Inspiration" desc="Creative thought" />
        </Section>

        <Section title="Keyboard Shortcuts">
          <Row symbol="Ctrl+K" label="Search" desc="Focus global search" />
          <Row symbol="Ctrl+Shift+B" label="Cycle type" desc="Task → Event → Note" />
          <Row symbol="Ctrl+Shift+P" label="Cycle signifier" desc="None → * Priority → ! Inspiration" />
          <Row symbol="Tab" label="Indent" desc="Increase indent level" />
          <Row symbol="Shift+Tab" label="Outdent" desc="Decrease indent level" />
          <Row symbol="Enter" label="Submit" desc="Add entry" />
          <Row symbol="Shift+Enter" label="Newline" desc="Multi-line entry" />
          <Row symbol="Escape" label="Cancel" desc="Cancel edit" />
          <Row symbol="Ctrl+Z" label="Undo" desc="Undo last action" />
        </Section>

        <Section title="Modes">
          <div className="text-xs text-muted-foreground space-y-1">
            <p><strong>Rapid Log:</strong> Default capture mode. Add entries quickly.</p>
            <p><strong>Reflection:</strong> Review entries. Click to highlight, use › to migrate tasks.</p>
          </div>
        </Section>

        <Section title="Highlights">
          <Row symbol="🔥" label="Key Moment" desc="Warm — meaningful, impactful, worth remembering" />
          <Row symbol="🧊" label="Follow-up" desc="Cool — needs action, thought, or revisit" />
          <div className="text-xs text-muted-foreground mt-1">
            In Reflection mode, click an entry to cycle: none → warm → cool → none
          </div>
        </Section>
      </PopoverContent>
    </Popover>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">
        {title}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Row({ symbol, label, desc }: { symbol: string; label: string; desc: string }) {
  return (
    <div className="flex items-baseline gap-2 text-xs">
      <span className="font-mono text-primary w-16 shrink-0">{symbol}</span>
      <span className="font-medium w-20 shrink-0">{label}</span>
      <span className="text-muted-foreground">{desc}</span>
    </div>
  );
}
