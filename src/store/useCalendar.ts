import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { calendarEnabled, connectCalendar, disconnectCalendar, getAccessToken, invalidateToken } from '../google/auth';
import { AuthError } from '../google/errors';
import { HttpError } from '../google/fetchJson';
import { listTodayEvents, type CalendarEvent } from '../google/calendar';

/** Today's calendar, read only. Events stay in memory and are never written to the device or to Drive. */
export function useCalendar(ready: boolean) {
  const [enabled, setEnabled] = useState(calendarEnabled);
  const [events, setEvents] = useState<CalendarEvent[] | null>(null);
  const [error, setError] = useState('');
  // Ignores replies that arrive after a newer load or a disconnect.
  const run = useRef(0);

  const load = useCallback(async () => {
    const id = ++run.current;
    const get = async () => listTodayEvents(await getAccessToken({ interactive: false }));
    try {
      const list = await get().catch((e) => {
        if (!(e instanceof HttpError && e.status === 401)) throw e;
        invalidateToken();
        return get();
      });
      if (id !== run.current) return;
      setEvents(list);
      setError('');
    } catch (e) {
      if (id !== run.current) return;
      setEvents(null);
      setError(e instanceof AuthError ? 'נדרש חיבור מחדש לגוגל כדי להציג את היומן'
        : e instanceof HttpError && e.status === 403 ? 'גוגל חסמה את הגישה ליומן' : 'טעינת היומן נכשלה, בדוק חיבור');
    }
  }, []);

  const clear = useCallback(() => { run.current++; setEnabled(false); setEvents(null); setError(''); }, []);

  useEffect(() => {
    if (!ready || !enabled) return;
    void load();
    const visible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', visible);
    return () => document.removeEventListener('visibilitychange', visible);
  }, [ready, enabled, load]);

  const connect = useCallback(async () => {
    try { await connectCalendar(); } catch (e) { setError('חיבור היומן נכשל: ' + (e as Error).message); return; }
    setEnabled(true);
    await load();
  }, [load]);
  const disconnect = useCallback(() => { disconnectCalendar(); clear(); }, [clear]);

  return { enabled, events, error, connect, disconnect, clear };
}
