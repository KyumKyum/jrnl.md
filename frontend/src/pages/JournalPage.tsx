import { useState, useEffect, useCallback } from 'react';
import { logout } from '../lib/api';
import Sidebar from '../components/Sidebar';
import IndexLog from '../components/IndexLog';
import FutureLog from '../components/FutureLog';
import MonthlyLog from '../components/MonthlyLog';
import DailyLog from '../components/DailyLog';
import SearchBar from '../components/SearchBar';
import HelpButton from '../components/HelpButton';
import ExportDialog from '../components/ExportDialog';
import UndoToast from '../components/UndoToast';
import { useUndo } from '../hooks/useUndo';
import type { Entry } from '../types/entry';

export type TabId = 'index' | 'future' | 'monthly' | 'daily';

interface JournalPageProps {
  username: string;
  onLogout: () => void;
}

export default function JournalPage({ onLogout }: JournalPageProps) {
  const [activeTab, setActiveTab] = useState<TabId>('daily');
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [exportOpen, setExportOpen] = useState(false);

  const { visible: undoVisible, message: undoMessage, showUndo, triggerUndo, clearUndo } = useUndo<Entry>();

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    if (next) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const handleLogout = useCallback(async () => {
    try { await logout(); } catch { /* ignore */ }
    onLogout();
  }, [onLogout]);

  // Global keyboard shortcut: Ctrl+K handled by SearchBar
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && undoVisible) {
        e.preventDefault();
        triggerUndo();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undoVisible, triggerUndo]);

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onLogout={handleLogout}
      />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top bar */}
        <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-background/80 backdrop-blur-sm sticky top-0 z-10">
          <div className="flex-1">
            <SearchBar onNavigate={setActiveTab} />
          </div>
          <HelpButton />
          <button
            onClick={toggleTheme}
            className="p-2 rounded-sm hover:bg-accent transition-colors"
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {isDark ? (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707M17.657 17.657l-.707-.707M6.343 6.343l-.707-.707M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            ) : (
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
              </svg>
            )}
          </button>
          <button
            onClick={() => setExportOpen(true)}
            className="p-2 rounded-sm hover:bg-accent transition-colors"
            title="Settings / Export"
            aria-label="Settings"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </button>
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-auto">
          {activeTab === 'index' && <IndexLog onNavigate={setActiveTab} />}
          {activeTab === 'future' && <FutureLog />}
          {activeTab === 'monthly' && <MonthlyLog />}
          {activeTab === 'daily' && <DailyLog showUndo={showUndo} />}
        </div>
      </div>

      {/* Overlays */}
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
      <UndoToast
        visible={undoVisible}
        message={undoMessage}
        onUndo={triggerUndo}
        onDismiss={clearUndo}
      />
    </div>
  );
}
