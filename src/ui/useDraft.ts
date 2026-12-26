import { useCallback, useRef, useState } from 'preact/hooks';

const PREFIX = 'crm.draft.';
interface Stored<T> { version: string; value: T }

function read<T>(key: string, version: string): T | null {
  try {
    const d = JSON.parse(localStorage.getItem(PREFIX + key) ?? 'null') as Stored<T> | null;
    return d && d.version === version && d.value ? d.value : null;
  } catch { return null; }
}

export const hasDraft = (key: string, version = '') => read(key, version) !== null;

/** On sign-out: drafts are personal data. */
export function clearDrafts() {
  for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k);
}

/**
 * Form text that is kept on the device until it is saved or cleared, so leaving the screen loses nothing.
 * `version` marks what the text was based on: when that has changed since, the draft is ignored.
 */
export function useDraft<T extends object>(key: string, initial: T, version = '') {
  const start = useRef(initial);
  const [value, setValue] = useState<T>(() => ({ ...initial, ...read<T>(key, version) }));
  const [restored, setRestored] = useState(() => hasDraft(key, version));
  const latest = useRef(value);

  const set = useCallback((patch: Partial<T>) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setValue(next);
    try {
      if (JSON.stringify(next) === JSON.stringify(start.current)) localStorage.removeItem(PREFIX + key);
      else localStorage.setItem(PREFIX + key, JSON.stringify({ version, value: next } satisfies Stored<T>));
    } catch { /* No room on the device: the text still stays on screen. */ }
  }, [key, version]);

  const clear = useCallback(() => {
    localStorage.removeItem(PREFIX + key);
    latest.current = start.current;
    setValue(start.current);
    setRestored(false);
  }, [key]);

  return { value, set, clear, restored };
}
