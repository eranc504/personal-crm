import { useMemo, useState } from 'preact/hooks';
import type { Contact, CrmData, Meeting } from '../types';
import { searchContacts } from '../logic/search';
import { lastContactAt } from '../logic/today';
import { Avatar } from './Avatar';
import { KIND_LABELS } from './labels';

interface Props {
  contacts: Contact[];
  data: CrmData;
  preselected?: Contact;
  /** Lets the app show the form as its own screen. Without it, the choice stays inside this one. */
  onPick?: (c: Contact) => void;
  addMeeting: (m: Omit<Meeting, 'id' | 'updatedAt'>) => void;
  addFollowUp: (f: { contactId: string; text: string; due?: string }) => void;
  onDone: (c?: Contact) => void;
  onCancel: () => void;
}

const val = (e: Event) => (e.target as HTMLInputElement).value;
const nowLocal = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export function QuickLog({ contacts, data, preselected, onPick, addMeeting, addFollowUp, onDone, onCancel }: Props) {
  const [picked, setPicked] = useState<Contact | undefined>(preselected);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Meeting['kind']>('call');
  const [at, setAt] = useState(nowLocal());
  const [summary, setSummary] = useState('');
  const [decisions, setDecisions] = useState('');
  const [task, setTask] = useState('');
  const [due, setDue] = useState('');
  const [error, setError] = useState('');

  const list = useMemo(() => {
    if (query.trim()) return searchContacts(contacts, data, query).slice(0, 20);
    return [...contacts]
      .map((c) => ({ c, last: lastContactAt(c.resourceName, data)?.getTime() ?? 0 }))
      .sort((a, b) => b.last - a.last || a.c.name.localeCompare(b.c.name, 'he'))
      .slice(0, 8).map((x) => x.c);
  }, [contacts, data, query]);

  if (!picked) {
    return (
      <div>
        <h1>תיעוד מהיר</h1>
        <label>חיפוש איש קשר
          <input type="search" value={query} onInput={(e) => setQuery(val(e))} />
        </label>
        <p class="muted">{query.trim() ? 'תוצאות' : 'אחרונים'}</p>
        <ul class="list">
          {list.map((c) => (
            <li key={c.resourceName}>
              <button class="item" onClick={() => (onPick ?? setPicked)(c)}>
                <Avatar name={c.name} />
                <span class="meta"><strong>{c.name}</strong><span class="muted">{c.company ?? ''}</span></span>
              </button>
            </li>
          ))}
        </ul>
        <button onClick={onCancel}>ביטול</button>
      </div>
    );
  }

  function save(e: Event) {
    e.preventDefault();
    if (!summary.trim()) { setError('צריך סיכום'); return; }
    const when = new Date(at);
    addMeeting({
      contactId: picked!.resourceName, kind, at: (Number.isNaN(when.getTime()) ? new Date() : when).toISOString(),
      summary: summary.trim(), decisions: decisions.trim() || undefined,
    });
    if (task.trim()) addFollowUp({ contactId: picked!.resourceName, text: task.trim(), due: due || undefined });
    onDone(picked);
  }

  return (
    <form onSubmit={save}>
      <div class="hero">
        <Avatar name={picked.name} large />
        <h1>{picked.name}</h1>
      </div>
      <div class="card">
        <div class="seg" role="radiogroup" aria-label="סוג">
          {(Object.keys(KIND_LABELS) as Meeting['kind'][]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={kind === k} class={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{KIND_LABELS[k]}</button>
          ))}
        </div>
        <label>סיכום<textarea autoFocus value={summary} onInput={(e) => setSummary(val(e))} /></label>
        <label>החלטות<textarea value={decisions} onInput={(e) => setDecisions(val(e))} /></label>
        <label>משימת המשך<input value={task} onInput={(e) => setTask(val(e))} /></label>
        <label>תאריך יעד<input type="date" value={due} onInput={(e) => setDue(val(e))} /></label>
        <label>מתי<input type="datetime-local" value={at} onInput={(e) => setAt(val(e))} /></label>
        {error && <p class="error">{error}</p>}
        <div class="row">
          <button type="submit" class="primary">שמירה</button>
          <button type="button" onClick={preselected ? onCancel : () => setPicked(undefined)}>חזרה</button>
        </div>
      </div>
    </form>
  );
}
