import { useState, useEffect } from 'react';
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  startOfWeek, endOfWeek, isSameMonth, isSameDay
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getMonthStats } from '../lib/api';
import { cn } from '../lib/utils';

interface CalendarProps {
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
}

export default function Calendar({ selectedDate, onSelectDate }: CalendarProps) {
  const [viewMonth, setViewMonth] = useState(new Date(selectedDate));
  const [datesWithEntries, setDatesWithEntries] = useState<string[]>([]);

  useEffect(() => {
    const monthStr = format(viewMonth, 'yyyy-MM');
    getMonthStats(monthStr)
      .then((data) => setDatesWithEntries(data.dates_with_entries))
      .catch(() => setDatesWithEntries([]));
  }, [viewMonth]);

  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const calStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const calEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });
  const days = eachDayOfInterval({ start: calStart, end: calEnd });

  const today = new Date();

  return (
    <div className="select-none">
      {/* Month header */}
      <div className="flex items-center justify-between mb-2">
        <button
          onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1))}
          className="p-1 rounded-sm hover:bg-accent transition-colors"
          aria-label="Previous month"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="text-sm font-medium">
          {format(viewMonth, 'MMMM yyyy')}
        </span>
        <button
          onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1))}
          className="p-1 rounded-sm hover:bg-accent transition-colors"
          aria-label="Next month"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 mb-1">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <div key={d} className="text-center text-xs text-muted-foreground py-1">
            {d}
          </div>
        ))}
      </div>

      {/* Days grid */}
      <div className="grid grid-cols-7 gap-y-1">
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const isCurrentMonth = isSameMonth(day, viewMonth);
          const isSelected = isSameDay(day, selectedDate);
          const isToday = isSameDay(day, today);
          const hasEntries = datesWithEntries.includes(dateStr);

          return (
            <button
              key={dateStr}
              onClick={() => {
                onSelectDate(day);
                setViewMonth(new Date(day));
              }}
              className={cn(
                'relative flex flex-col items-center justify-center h-8 w-full rounded-sm text-xs transition-colors',
                !isCurrentMonth && 'opacity-30',
                isSelected && 'bg-primary text-primary-foreground',
                !isSelected && isToday && 'border border-primary text-primary',
                !isSelected && !isToday && 'hover:bg-accent',
              )}
            >
              {format(day, 'd')}
              {hasEntries && !isSelected && (
                <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary/60" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
