import { useMemo, useState } from 'preact/hooks';
import type { Contact, CrmData } from '../types';
import { searchContacts } from '../logic/search';
import { lastContactAt } from '../logic/today';
import { fmtDate } from './labels';
import { Avatar } from './Avatar';

const val = (e: Event) => (e.target as HTMLInputElement).value;

export interface ListView { query: string; label: string; sort: 'name' | 'last' }
export const ALL_CONTACTS: ListView = { query: '', label: '', sort: 'name' };

/** `view` is kept by the app, so coming back from a card shows the same search. */
export function ContactsScreen({ contacts, data, onOpen, onAdd, onQuickLog, hiddenLabels = [], ...p }: {
  contacts: Contact[]; data: CrmData; onOpen: (c: Contact) => void; onAdd: () => void; onQuickLog?: () => void; hiddenLabels?: string[];
  view?: ListView; setView?: (v: ListView) => void;
}) {
  const [own, setOwn] = useState(ALL_CONTACTS);
  const view = p.view ?? own;
  const setView = p.setView ?? setOwn;
  const { query, label, sort } = view;
  const labels = useMemo(() => [...new Set(contacts.flatMap((c) => c.labels))].filter((l) => !hiddenLabels.includes(l)).sort(), [contacts, hiddenLabels]);

  const rows = useMemo(() => {
    let list = searchContacts(contacts, data, query);
    if (label) list = list.filter((c) => c.labels.includes(label));
    const withLast = list.map((c) => ({ c, last: lastContactAt(c.resourceName, data) }));
    withLast.sort((x, y) => {
      if (sort === 'last') {
        if (x.last && y.last) return y.last.getTime() - x.last.getTime();
        if (x.last) return -1;
        if (y.last) return 1;
      }
      return x.c.name.localeCompare(y.c.name, 'he');
    });
    return withLast;
  }, [contacts, data, query, label, sort]);

  return (
    <div>
      <div class="row">
        <input type="search" placeholder="חיפוש" value={query} onInput={(e) => setView({ ...view, query: val(e) })} />
        <button class="primary" onClick={onAdd}>הוספה</button>
        {onQuickLog && <button onClick={onQuickLog}>תיעוד מהיר</button>}
      </div>
      <div class="row">
        <label>תגית
          <select value={label} onChange={(e) => setView({ ...view, label: val(e) })}>
            <option value="">הכול</option>
            {labels.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </label>
        <label>מיון
          <select value={sort} onChange={(e) => setView({ ...view, sort: val(e) as ListView['sort'] })}>
            <option value="name">שם</option>
            <option value="last">קשר אחרון</option>
          </select>
        </label>
      </div>
      {contacts.length === 0 && <p class="muted">אין אנשי קשר להצגה. אפשר לשנות את הסינון בהגדרות</p>}
      <p class="muted">{rows.length} אנשי קשר</p>
      <ul class="list">
        {rows.map(({ c, last }) => (
          <li key={c.resourceName}>
            <button class="item" onClick={() => onOpen(c)}>
              <Avatar name={c.name} />
              <span class="meta">
                <strong>{c.name}</strong>
                <span class="muted">{[c.company, last ? `קשר אחרון ${fmtDate(last.toISOString())}` : ''].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
