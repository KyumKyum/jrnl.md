import { useState, useEffect } from 'react';
import LoginPage from './pages/LoginPage';
import JournalPage from './pages/JournalPage';
import { checkAuth } from './lib/api';

type AuthState = 'loading' | 'authenticated' | 'unauthenticated';

export default function App() {
  const [authState, setAuthState] = useState<AuthState>('loading');
  const [username, setUsername] = useState('');

  // Theme init
  useEffect(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
    }
  }, []);

  useEffect(() => {
    checkAuth()
      .then((data) => {
        if (data.authenticated) {
          setUsername(data.username ?? '');
          setAuthState('authenticated');
        } else {
          setAuthState('unauthenticated');
        }
      })
      .catch(() => {
        setAuthState('unauthenticated');
      });
  }, []);

  const handleLogin = (user: string) => {
    setUsername(user);
    setAuthState('authenticated');
  };

  const handleLogout = () => {
    setAuthState('unauthenticated');
    setUsername('');
  };

  if (authState === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return <LoginPage onLogin={handleLogin} />;
  }

  return <JournalPage username={username} onLogout={handleLogout} />;
}
