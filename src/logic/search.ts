import type { Contact, CrmData } from '../types';
import { normalizePhone } from './phone';

export function searchContacts(contacts: Contact[], data: CrmData, query: string): Contact[] {
  const q = query.trim().toLowerCase();
  if (!q) return contacts;
  const qDigits = normalizePhone(q);
  const extra = new Map<string, string[]>();
  const add = (id: string, t?: string) => { if (t) (extra.get(id) ?? extra.set(id, []).get(id)!).push(t.toLowerCase()); };
  for (const m of data.meetings) if (!m.deletedAt) { add(m.contactId, m.summary); add(m.contactId, m.decisions); add(m.contactId, m.place); }
  for (const p of data.points) if (!p.deletedAt) add(p.contactId, p.text);
  for (const f of data.followUps) if (!f.deletedAt) add(f.contactId, f.text);
  return contacts.filter((c) => {
    const hay = [c.name, c.company, c.title, c.note, ...c.labels, ...c.emails, ...(extra.get(c.resourceName) ?? [])]
      .filter(Boolean).join('\n').toLowerCase();
    if (hay.includes(q)) return true;
    return qDigits.length >= 3 && c.phones.some((p) => normalizePhone(p).includes(qDigits));
  });
}
