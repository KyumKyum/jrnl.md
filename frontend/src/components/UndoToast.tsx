import { useEffect, useState } from 'react';
import { cn } from '../lib/utils';

interface UndoToastProps {
  visible: boolean;
  message: string;
  onUndo: () => void;
  onDismiss: () => void;
}

export default function UndoToast({ visible, message, onUndo, onDismiss }: UndoToastProps) {
  const [animateOut, setAnimateOut] = useState(false);

  useEffect(() => {
    if (!visible) {
      setAnimateOut(false);
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      className={cn(
        'fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-foreground text-background px-4 py-2.5 rounded-sm shadow-lg text-sm',
        animateOut ? 'animate-fade-out' : 'animate-slide-up'
      )}
    >
      <span>{message}</span>
      <button
        onClick={onUndo}
        className="font-medium underline underline-offset-2 hover:opacity-80 transition-opacity"
      >
        Undo
      </button>
      <button
        onClick={onDismiss}
        className="opacity-60 hover:opacity-100 transition-opacity ml-1"
        aria-label="Dismiss"
      >
        ×
      </button>
    </div>
  );
}
