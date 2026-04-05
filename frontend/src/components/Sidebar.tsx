import { BookOpen, Calendar, CalendarDays, NotebookPen, LogOut } from 'lucide-react';
import type { TabId } from '../pages/JournalPage';
import { cn } from '../lib/utils';

interface SidebarProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  onLogout: () => void;
}

const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'index', label: 'Index', icon: <BookOpen className="h-5 w-5" /> },
  { id: 'future', label: 'Future Log', icon: <Calendar className="h-5 w-5" /> },
  { id: 'monthly', label: 'Monthly Log', icon: <CalendarDays className="h-5 w-5" /> },
  { id: 'daily', label: 'Daily Log', icon: <NotebookPen className="h-5 w-5" /> },
];

export default function Sidebar({ activeTab, onTabChange, onLogout }: SidebarProps) {
  return (
    <>
      {/* Desktop: vertical left sidebar */}
      <aside className="hidden lg:flex flex-col w-52 border-r border-border bg-card shrink-0 h-screen">
        <div className="p-4 border-b border-border">
          <span className="font-semibold text-lg tracking-tight">jrnl.md</span>
        </div>
        <nav className="flex-1 py-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-accent',
                activeTab === tab.id
                  ? 'bg-accent text-foreground font-medium border-l-2 border-primary'
                  : 'text-muted-foreground'
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </nav>
        <div className="p-2 border-t border-border">
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors rounded-sm"
          >
            <LogOut className="h-5 w-5" />
            Logout
          </button>
        </div>
      </aside>

      {/* Tablet: icon-only sidebar */}
      <aside className="hidden md:flex lg:hidden flex-col w-14 border-r border-border bg-card shrink-0 h-screen">
        <div className="p-3 border-b border-border flex items-center justify-center">
          <span className="font-bold text-sm">J</span>
        </div>
        <nav className="flex-1 py-2 flex flex-col items-center gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              title={tab.label}
              className={cn(
                'p-3 rounded-sm transition-colors hover:bg-accent',
                activeTab === tab.id
                  ? 'bg-accent text-foreground'
                  : 'text-muted-foreground'
              )}
            >
              {tab.icon}
            </button>
          ))}
        </nav>
        <div className="p-2 border-t border-border flex justify-center">
          <button
            onClick={onLogout}
            title="Logout"
            className="p-3 rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </aside>

      {/* Mobile: bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-20 flex bg-card border-t border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={cn(
              'flex-1 flex flex-col items-center gap-1 py-2 text-xs transition-colors',
              activeTab === tab.id
                ? 'text-primary'
                : 'text-muted-foreground'
            )}
          >
            {tab.icon}
            <span className="text-[10px]">{tab.label.split(' ')[0]}</span>
          </button>
        ))}
        <button
          onClick={onLogout}
          className="flex-1 flex flex-col items-center gap-1 py-2 text-xs text-muted-foreground"
        >
          <LogOut className="h-5 w-5" />
          <span className="text-[10px]">Logout</span>
        </button>
      </nav>
    </>
  );
}
