import type { Contact, CrmData } from '../types';
import { CATEGORY_LABELS, KIND_LABELS } from '../ui/labels';
import { normalizePhone } from './phone';

/** Enough to find the contact again if Google gives it a new id: the same name, with the same phone or email. */
interface Person { id: string; name: string; phones: string[]; emails: string[] }
export interface Backup { app: 'personal-crm'; format: 1; savedAt: string; data: CrmData; people: Person[] }

export function buildBackup(contacts: Contact[], data: CrmData, now: Date): Backup {
  const kept: CrmData = {
    version: 1,
    meetings: data.meetings.filter((x) => !x.deletedAt),
    followUps: data.followUps.filter((x) => !x.deletedAt),
    points: data.points.filter((x) => !x.deletedAt),
    settings: data.settings,
  };
  const used = new Set([...kept.meetings, ...kept.followUps, ...kept.points, ...kept.settings].map((x) => x.contactId));
  const people = contacts.filter((c) => used.has(c.resourceName))
    .map((c) => ({ id: c.resourceName, name: c.name, phones: c.phones, emails: c.emails }));
  return { app: 'personal-crm', format: 1, savedAt: now.toISOString(), data: kept, people };
}

type Fields = Record<string, unknown>;
const text = (o: Fields, ...keys: string[]) => keys.every((k) => typeof o[k] === 'string');
const maybeText = (o: Fields, ...keys: string[]) => keys.every((k) => o[k] === undefined || typeof o[k] === 'string');
const isDate = (x: unknown) => typeof x === 'string' && !Number.isNaN(new Date(x).getTime());
const listOf = (x: unknown, ok: (o: Fields) => boolean) =>
  Array.isArray(x) && x.every((o) => typeof o === 'object' && o !== null && ok(o as Fields));

/** Returns null for anything that is not a complete, valid backup of this app. */
export function parseBackup(content: string): Backup | null {
  let b: any;
  try { b = JSON.parse(content); } catch { return null; }
  const d = b?.data;
  const valid = b?.app === 'personal-crm' && b.format === 1 && isDate(b.savedAt) && d?.version === 1
    && listOf(d.meetings, (o) => text(o, 'id', 'contactId', 'summary', 'updatedAt') && isDate(o.at) && Object.hasOwn(KIND_LABELS, String(o.kind)) && maybeText(o, 'place', 'decisions'))
    && listOf(d.followUps, (o) => text(o, 'id', 'contactId', 'text', 'updatedAt') && typeof o.done === 'boolean' && maybeText(o, 'due', 'meetingId'))
    && listOf(d.points, (o) => text(o, 'id', 'contactId', 'text', 'updatedAt') && Object.hasOwn(CATEGORY_LABELS, String(o.category)))
    && listOf(d.settings, (o) => text(o, 'contactId', 'updatedAt') && (o.everyDays === undefined || typeof o.everyDays === 'number'))
    && listOf(b.people, (o) => text(o, 'id', 'name') && Array.isArray(o.phones) && Array.isArray(o.emails));
  return valid ? (b as Backup) : null;
}

/**
 * Adds back what is missing or was deleted since the backup. Whatever exists now stays as it is,
 * unless the backup holds a newer version of it.
 */
export function restoreFromBackup(current: CrmData, backup: Backup, contacts: Contact[], now: Date): { data: CrmData; restored: number; unmatched: number } {
  const known = new Set(contacts.map((c) => c.resourceName));
  const people = new Map(backup.people.map((p) => [p.id, p]));
  const ids = new Map<string, string>();
  const contactIdFor = (id: string): string => {
    if (known.has(id)) return id;
    if (!ids.has(id)) {
      const p = people.get(id);
      const phones = new Set((p?.phones ?? []).map(normalizePhone).filter(Boolean));
      const emails = new Set((p?.emails ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean));
      const sameName = (c: Contact) => c.name.trim().toLowerCase() === p?.name.trim().toLowerCase();
      const found = contacts.filter(sameName).filter((c) => c.phones.some((x) => phones.has(normalizePhone(x))) || c.emails.some((x) => emails.has(x.trim().toLowerCase())));
      ids.set(id, found.length === 1 ? found[0].resourceName : id);
    }
    return ids.get(id)!;
  };

  const updatedAt = now.toISOString();
  let restored = 0;
  let unmatched = 0;

  function merge<T extends { contactId: string; updatedAt: string; deletedAt?: string }>(have: T[], saved: T[], key: (x: T) => string): T[] {
    const out = new Map(have.map((x) => [key(x), x]));
    for (const s of saved) {
      const item = { ...s, contactId: contactIdFor(s.contactId) };
      const cur = out.get(key(item));
      let next: T;
      if (!cur || cur.deletedAt) next = { ...item, updatedAt };
      else if (item.updatedAt > cur.updatedAt) next = item;
      else if (!known.has(cur.contactId) && item.contactId !== cur.contactId) next = { ...cur, contactId: item.contactId, updatedAt };
      else continue;
      out.set(key(item), next);
      restored++;
      if (!known.has(next.contactId)) unmatched++;
    }
    return [...out.values()];
  }

  const data: CrmData = {
    version: 1,
    meetings: merge(current.meetings, backup.data.meetings, (x) => x.id),
    followUps: merge(current.followUps, backup.data.followUps, (x) => x.id),
    points: merge(current.points, backup.data.points, (x) => x.id),
    settings: merge(current.settings, backup.data.settings, (x) => x.contactId),
  };
  return { data, restored, unmatched };
}
