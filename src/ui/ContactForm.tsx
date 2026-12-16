import { useState } from 'preact/hooks';
import type { Contact } from '../types';

const val = (e: Event) => (e.target as HTMLInputElement).value;
const split = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

export function ContactForm({ contact, allLabels, onSave, onCancel }: {
  contact: Contact; allLabels: string[]; onSave: (c: Contact) => Promise<unknown>; onCancel: () => void;
}) {
  const [name, setName] = useState(contact.name);
  const [phones, setPhones] = useState(contact.phones.join(', '));
  const [emails, setEmails] = useState(contact.emails.join(', '));
  const [company, setCompany] = useState(contact.company ?? '');
  const [title, setTitle] = useState(contact.title ?? '');
  const [note, setNote] = useState(contact.note ?? '');
  const [bday, setBday] = useState(contact.birthday?.year
    ? `${contact.birthday.year}-${String(contact.birthday.month).padStart(2, '0')}-${String(contact.birthday.day).padStart(2, '0')}` : '');
  const [labels, setLabels] = useState<string[]>(contact.labels);
  const [newLabel, setNewLabel] = useState('');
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
    try { await onSave(updated); } catch { setError('השמירה נכשלה, נסה שוב'); } finally { setBusy(false); }
  }

  return (
    <form class="card" onSubmit={submit}>
      <h2>עריכת איש קשר</h2>
      <label>שם<input value={name} onInput={(e) => setName(val(e))} /></label>
      <label>טלפונים (מופרדים בפסיק)<input value={phones} onInput={(e) => setPhones(val(e))} /></label>
      <label>מיילים (מופרדים בפסיק)<input value={emails} onInput={(e) => setEmails(val(e))} /></label>
      <label>חברה<input value={company} onInput={(e) => setCompany(val(e))} /></label>
      <label>תפקיד<input value={title} onInput={(e) => setTitle(val(e))} /></label>
      <label>יום הולדת<input type="date" value={bday} onInput={(e) => setBday(val(e))} /></label>
      <label>הערה<textarea value={note} onInput={(e) => setNote(val(e))} /></label>
      <fieldset>
        <legend>תגיות</legend>
        {options.map((l) => (
          <label key={l} class="chip">
            <input type="checkbox" checked={labels.includes(l)} onChange={() => setLabels(labels.includes(l) ? labels.filter((x) => x !== l) : [...labels, l])} />{l}
          </label>
        ))}
        <input placeholder="תגית חדשה" value={newLabel} onInput={(e) => setNewLabel(val(e))} />
      </fieldset>
      {error && <p class="error">{error}</p>}
      <div class="row">
        <button type="submit" class="primary" disabled={busy}>שמירה</button>
        <button type="button" onClick={onCancel}>ביטול</button>
      </div>
    </form>
  );
}
