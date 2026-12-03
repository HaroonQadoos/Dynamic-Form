import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../api/client';

export type SaveStatus = 'saved' | 'unsaved' | 'saving' | 'error';

/**
 * Tracks unsaved changes; saving happens only through `saveNow` (Save / Publish buttons), never automatically. Server validation errors are kept together with the
 * snapshot they belong to, so the UI can tell whether they still describe what is on screen.
 */
export function useAutosave<T>(value: T, save: (value: T) => Promise<string[]>) {
  const serialized = JSON.stringify(value);
  const [savedSnapshot, setSavedSnapshot] = useState(serialized);
  const [saving, setSaving] = useState(false);
  const [server, setServer] = useState<{ snapshot: string; errors: Record<string, string[]>; message?: string } | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const latest = useRef({ value, serialized, save });
  latest.current = { value, serialized, save };

  const saveNow = async (): Promise<boolean> => {
    const { value: v, serialized: snapshot, save: doSave } = latest.current;
    setSaving(true);
    try {
      setWarnings(await doSave(v));
      setSavedSnapshot(snapshot);
      setServer(null);
      return true;
    } catch (e) {
      setServer({ snapshot, errors: e instanceof ApiError ? e.body.errors : {}, message: e instanceof Error ? e.message : 'Save failed' });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const dirty = serialized !== savedSnapshot;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const status: SaveStatus = saving ? 'saving' : server?.snapshot === serialized ? 'error' : dirty ? 'unsaved' : 'saved';
  const serverErrors = server?.snapshot === serialized ? server.errors : null;
  return { status, saveNow, dirty, serverErrors, serverMessage: server?.message, warnings, setWarnings };
}
