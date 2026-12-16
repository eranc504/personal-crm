import { useState } from 'preact/hooks';
import type { Contact } from '../types';
import type { NewContact } from '../google/people';
import { findDuplicates } from '../logic/duplicates';

interface Props {
  existing: Contact[];
  onSave: (input: NewContact) => Promise<Contact>;
  onDone: (c?: Contact) => void;
}

export function QuickAdd({ existing, onSave, onDone }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [dups, setDups] = useState<Contact[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function save(force: boolean) {
    const n = name.trim();
    const p = phone.trim();
    if (!n || !p) { setError('צריך שם וטלפון'); return; }
    setError('');
    const found = findDuplicates({ name: n, phones: [p] }, existing);
    if (found.length && !force) { setDups(found); return; }
    setBusy(true);
    try { onDone(await onSave({ name: n, phones: [p] })); }
    catch (e) { setError('השמירה נכשלה, נסה שוב'); }
    finally { setBusy(false); }
  }

  return (
    <form class="card" onSubmit={(e) => { e.preventDefault(); void save(false); }}>
      <h2>איש קשר חדש</h2>
      <label>שם<input value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></label>
      <label>טלפון<input type="tel" value={phone} onInput={(e) => setPhone((e.target as HTMLInputElement).value)} /></label>
      {error && <p class="error">{error}</p>}
      {dups.length > 0 && (
        <div class="warn">
          <p>כבר קיים איש קשר דומה</p>
          <ul>{dups.map((d) => <li key={d.resourceName}>{d.name} {d.phones[0]}</li>)}</ul>
          <button type="button" disabled={busy} onClick={() => void save(true)}>שמור בכל זאת</button>
        </div>
      )}
      <div class="row">
        <button type="submit" class="primary" disabled={busy}>שמירה</button>
        <button type="button" onClick={() => onDone()}>ביטול</button>
      </div>
    </form>
  );
}
