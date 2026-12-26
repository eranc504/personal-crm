import { useState } from 'preact/hooks';
import type { Contact } from '../types';
import { DraftNotice } from './DraftNotice';
import { useDraft } from './useDraft';

const val = (e: Event) => (e.target as HTMLInputElement).value;
const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

export function ContactForm({ contact, allLabels, onSave, onCancel }: {
  contact: Contact; allLabels: string[]; onSave: (c: Contact) => Promise<unknown>; onCancel: () => void;
}) {
  const draft = useDraft(`contact:${contact.resourceName}`, {
    name: contact.name, phones: contact.phones.join(', '), emails: contact.emails.join(', '),
    company: contact.company ?? '', title: contact.title ?? '', note: contact.note ?? '',
    bday: contact.birthday?.year
      ? `${contact.birthday.year}-${String(contact.birthday.month).padStart(2, '0')}-${String(contact.birthday.day).padStart(2, '0')}` : '',
    labels: contact.labels, newLabel: '',
  }, { version: contact.etag });
  const { name, phones, emails, company, title, note, bday, labels, newLabel } = draft.value;
  const set = draft.set;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const options = [...new Set([...allLabels, ...labels])].sort();

  async function submit(e: Event) {
    e.preventDefault();
    if (!name.trim()) { setError('צריך שם'); return; }
    const nl = newLabel.trim();
    const finalLabels = nl && !labels.includes(nl) ? [...labels, nl] : labels;
    const [y, m, d] = bday ? bday.split('-').map(Number) : [];
    const updated: Contact = {
      ...contact, name: name.trim(), phones: split(phones), emails: split(emails),
      company: company.trim() || undefined, title: title.trim() || undefined, note: note.trim() || undefined,
      birthday: bday ? { year: y, month: m, day: d } : contact.birthday && !contact.birthday.year ? contact.birthday : undefined,
      labels: finalLabels,
    };
    setBusy(true);
    try { await onSave(updated); draft.clear(); } catch { setError('השמירה נכשלה, נסה שוב'); } finally { setBusy(false); }
  }

  return (
    <form class="card" onSubmit={submit}>
      <h2>עריכת איש קשר</h2>
      <DraftNotice draft={draft} />
      <label>שם<input value={name} onInput={(e) => set({ name: val(e) })} /></label>
      <label>טלפונים (מופרדים בפסיק)<input value={phones} onInput={(e) => set({ phones: val(e) })} /></label>
      <label>מיילים (מופרדים בפסיק)<input value={emails} onInput={(e) => set({ emails: val(e) })} /></label>
      <label>חברה<input value={company} onInput={(e) => set({ company: val(e) })} /></label>
      <label>תפקיד<input value={title} onInput={(e) => set({ title: val(e) })} /></label>
      <label>יום הולדת<input type="date" value={bday} onInput={(e) => set({ bday: val(e) })} /></label>
      <label>הערה<textarea value={note} onInput={(e) => set({ note: val(e) })} /></label>
      <fieldset>
        <legend>תגיות</legend>
        {options.map((l) => (
          <label key={l} class="chip">
            <input type="checkbox" checked={labels.includes(l)} onChange={() => set({ labels: labels.includes(l) ? labels.filter((x) => x !== l) : [...labels, l] })} />{l}
          </label>
        ))}
        <input placeholder="תגית חדשה" value={newLabel} onInput={(e) => set({ newLabel: val(e) })} />
      </fieldset>
      {error && <p class="error">{error}</p>}
      <div class="row">
        <button type="submit" class="primary" disabled={busy}>שמירה</button>
        <button type="button" onClick={() => { draft.clear(); onCancel(); }}>ביטול</button>
      </div>
    </form>
  );
}
