import type { Contact } from '../types';

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{N}'"׳״]+/u).filter(Boolean);

/** Contacts in an event: by attendee email, or by a full name (two words or more) in the title. */
export function matchEvent(event: { title: string; emails: string[] }, contacts: Contact[]): Contact[] {
  const title = words(event.title);
  const inTitle = (name: string) => {
    const n = words(name);
    if (n.length < 2) return false;
    return title.some((_, i) => n.every((w, j) => {
      const t = title[i + j];
      return t === w || (j === 0 && !!t && t.length === w.length + 1 && 'ולבמשהכ'.includes(t[0]) && t.slice(1) === w);
    }));
  };
  return contacts.filter((c) => c.emails.some((e) => event.emails.includes(e.trim().toLowerCase())) || inTitle(c.name));
}
