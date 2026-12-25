import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import { useCallback, useEffect, useRef, useState } from 'react';

const MAX_HISTORY = 50;

export function useEditorHistory(
  initialManifest: StoreProjectManifest,
  onAutoSave: (manifest: StoreProjectManifest) => Promise<void>,
) {
  const [past, setPast] = useState<StoreProjectManifest[]>([]);
  const [present, setPresent] = useState<StoreProjectManifest>(initialManifest);
  const [future, setFuture] = useState<StoreProjectManifest[]>([]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('saved');

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scheduleSave = useCallback(
    (nextManifest: StoreProjectManifest) => {
      setSaveState('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

      saveTimerRef.current = setTimeout(async () => {
        try {
          await onAutoSave(nextManifest);
          setSaveState('saved');
        } catch {
          setSaveState('error');
        }
      }, 800);
    },
    [onAutoSave],
  );

  const commit = useCallback(
    (updater: (current: StoreProjectManifest) => StoreProjectManifest) => {
      setPresent((curr) => {
        const next = updater(curr);
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), curr]);
        setFuture([]);
        scheduleSave(next);
        return next;
      });
    },
    [scheduleSave],
  );

  const undo = useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [present, ...f]);
      setPresent(previous);
      scheduleSave(previous);
      return p.slice(0, -1);
    });
  }, [present, scheduleSave]);

  const redo = useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p, present]);
      setPresent(next);
      scheduleSave(next);
      return f.slice(1);
    });
  }, [present, scheduleSave]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return {
    manifest: present,
    commit,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    saveState,
  };
}
