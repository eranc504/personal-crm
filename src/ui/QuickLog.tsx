import { useMemo, useState } from 'preact/hooks';
import type { Contact, CrmData, Meeting } from '../types';
import { searchContacts } from '../logic/search';
import { lastContactAt } from '../logic/today';
import { Avatar } from './Avatar';
import { DraftNotice } from './DraftNotice';
import { toLocalInput } from './ItemForms';
import { KIND_LABELS } from './labels';
import { useDraft } from './useDraft';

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

export function QuickLog({ contacts, data, preselected, onPick, addMeeting, addFollowUp, onDone, onCancel }: Props) {
  const [own, setPicked] = useState<Contact | undefined>();
  // After a reload the contacts arrive a moment later, and so does `preselected`.
  const picked = preselected ?? own;
  const [query, setQuery] = useState('');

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

  return <LogForm contact={picked} addMeeting={addMeeting} addFollowUp={addFollowUp} onSaved={() => onDone(picked)} onBack={preselected ? onCancel : () => setPicked(undefined)} />;
}

function LogForm({ contact, addMeeting, addFollowUp, onSaved, onBack }: Pick<Props, 'addMeeting' | 'addFollowUp'> & {
  contact: Contact; onSaved: () => void; onBack: () => void;
}) {
  const draft = useDraft(`quicklog:${contact.resourceName}`, {
    kind: 'call' as Meeting['kind'], at: toLocalInput(new Date()), summary: '', decisions: '', task: '', due: '',
  }, { text: ['summary', 'decisions', 'task'], clock: 'at' });
  const { kind, at, summary, decisions, task, due } = draft.value;
  const [error, setError] = useState('');

  function save(e: Event) {
    e.preventDefault();
    if (!summary.trim()) { setError('צריך סיכום'); return; }
    const when = new Date(at);
    addMeeting({
      contactId: contact.resourceName, kind, at: (Number.isNaN(when.getTime()) ? new Date() : when).toISOString(),
      summary: summary.trim(), decisions: decisions.trim() || undefined,
    });
    if (task.trim()) addFollowUp({ contactId: contact.resourceName, text: task.trim(), due: due || undefined });
    draft.clear();
    onSaved();
  }

  return (
    <form onSubmit={save}>
      <div class="hero">
        <Avatar name={contact.name} large />
        <h1>{contact.name}</h1>
      </div>
      <div class="card">
        <DraftNotice draft={draft} at={at} />
        <div class="seg" role="radiogroup" aria-label="סוג">
          {(Object.keys(KIND_LABELS) as Meeting['kind'][]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={kind === k} class={kind === k ? 'on' : ''} onClick={() => draft.set({ kind: k })}>{KIND_LABELS[k]}</button>
          ))}
        </div>
        <label>סיכום<textarea autoFocus value={summary} onInput={(e) => draft.set({ summary: val(e) })} /></label>
        <label>החלטות<textarea value={decisions} onInput={(e) => draft.set({ decisions: val(e) })} /></label>
        <label>משימת המשך<input value={task} onInput={(e) => draft.set({ task: val(e) })} /></label>
        <label>תאריך יעד<input type="date" value={due} onInput={(e) => draft.set({ due: val(e) })} /></label>
        <label>מתי<input type="datetime-local" value={at} onInput={(e) => draft.set({ at: val(e) })} /></label>
        {error && <p class="error">{error}</p>}
        <div class="row">
          <button type="submit" class="primary">שמירה</button>
          <button type="button" onClick={onBack}>חזרה</button>
        </div>
      </div>
    </form>
  );
}
