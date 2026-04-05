import { useRef, useState, useCallback } from 'react';

interface UndoState<T> {
  data: T;
  onUndo: (data: T) => void | Promise<void>;
  message?: string;
}

export function useUndo<T>() {
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState('');
  const bufferRef = useRef<UndoState<T> | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearUndo = useCallback(() => {
    setVisible(false);
    bufferRef.current = null;
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const showUndo = useCallback((state: UndoState<T>) => {
    // Clear any existing undo
    if (timerRef.current) clearTimeout(timerRef.current);
    bufferRef.current = state;
    setMessage(state.message ?? 'Action performed');
    setVisible(true);
    timerRef.current = setTimeout(() => {
      clearUndo();
    }, 5000);
  }, [clearUndo]);

  const triggerUndo = useCallback(async () => {
    if (!bufferRef.current) return;
    const state = bufferRef.current;
    clearUndo();
    await state.onUndo(state.data);
  }, [clearUndo]);

  return { visible, message, showUndo, triggerUndo, clearUndo };
}
