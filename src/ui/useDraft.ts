import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';

const PREFIX = 'crm.draft.';
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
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

interface Options<T> {
  /** Marks what the text was based on. A stored draft based on another version is ignored. */
  version?: string;
  /** The fields that make a draft worth keeping. Without any text in them nothing is kept. */
  text?: (keyof T)[];
  /** A field that starts as "now", and starts again from now once restored text has been deleted. */
  clock?: keyof T;
}

/** Form text that is kept on the device until it is saved or cleared, so leaving the screen loses nothing. */
export function useDraft<T extends object>(key: string, initial: T, { version = '', text, clock }: Options<T> = {}) {
  const start = useRef(initial);
  const based = useRef(version);
  const [value, setValue] = useState<T>(() => ({ ...initial, ...read<T>(key, version) }));
  const [restored, setRestored] = useState(() => hasDraft(key, version));
  const latest = useRef(value);

  const hasText = (v: T) => (text ? text.some((k) => String(v[k]).trim() !== '') : !same(v, start.current));
  const show = (next: T) => {
    latest.current = next;
    setValue(next);
    try {
      if (hasText(next)) localStorage.setItem(PREFIX + key, JSON.stringify({ version: based.current, value: next } satisfies Stored<T>));
      else localStorage.removeItem(PREFIX + key);
    } catch { /* No room on the device: the text still stays on screen. */ }
  };

  // The record changed while its form is open: take the new details, and keep only what the user typed.
  useLayoutEffect(() => {
    if (based.current === version) return;
    const next = { ...initial };
    for (const k of Object.keys(initial) as (keyof T)[]) if (!same(latest.current[k], start.current[k])) next[k] = latest.current[k];
    based.current = version;
    start.current = initial;
    show(next);
  }, [version]);

  const set = (patch: Partial<T>) => {
    const next = { ...latest.current, ...patch };
    if (restored && !hasText(next)) {
      if (clock) next[clock] = start.current[clock];
      setRestored(false);
    }
    show(next);
  };

  const clear = useCallback(() => {
    localStorage.removeItem(PREFIX + key);
    latest.current = start.current;
    setValue(start.current);
    setRestored(false);
  }, [key]);

  return { value, set, clear, restored };
}
