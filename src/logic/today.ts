import type { Contact, CrmData, FollowUp } from '../types';

const DAY = 86400000;
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayNum = (y: number, m: number, d: number) => Date.UTC(y, m, d) / DAY;

export function calendarDaysSince(date: Date, now: Date): number {
  return dayNum(now.getFullYear(), now.getMonth(), now.getDate()) - dayNum(date.getFullYear(), date.getMonth(), date.getDate());
}

export function lastContactAt(contactId: string, data: CrmData): Date | null {
  let best: Date | null = null;
  for (const m of data.meetings) {
    if (m.contactId !== contactId || m.deletedAt) continue;
    const d = new Date(m.at);
    if (!best || d > best) best = d;
  }
  return best;
}

export function daysUntilBirthday(b: { month: number; day: number }, now: Date): number {
  const today = dayNum(now.getFullYear(), now.getMonth(), now.getDate());
  for (const year of [now.getFullYear(), now.getFullYear() + 1]) {
    let day = b.day;
    const leap = new Date(year, 1, 29).getMonth() === 1;
    if (b.month === 2 && b.day === 29 && !leap) day = 28;
    const n = dayNum(year, b.month - 1, day) - today;
    if (n >= 0) return n;
  }
  return Infinity;
}

export function computeToday(contacts: Contact[], data: CrmData, now: Date): {
  dueFollowUps: FollowUp[];
  undatedFollowUps: FollowUp[];
  upcomingFollowUps: { followUp: FollowUp; inDays: number }[];
  overdueContacts: { contact: Contact; daysSince: number | null }[];
  birthdays: { contact: Contact; inDays: number }[];
} {
  const ids = new Set(contacts.map((c) => c.resourceName));
  const today = ymd(now);
  const open = data.followUps.filter((f) => !f.deletedAt && !f.done && ids.has(f.contactId));
  const dueFollowUps = open.filter((f) => f.due && f.due <= today);
  const undatedFollowUps = open.filter((f) => !f.due);
  const upcomingFollowUps = open
    .filter((f) => f.due && f.due > today)
    .map((followUp) => ({ followUp, inDays: -calendarDaysSince(new Date(followUp.due + 'T00:00'), now) }))
    .filter((x) => x.inDays <= 7)
    .sort((a, b) => a.inDays - b.inDays);

  const overdueContacts: { contact: Contact; daysSince: number | null }[] = [];
  for (const contact of contacts) {
    const s = data.settings.find((x) => x.contactId === contact.resourceName);
    if (!s?.everyDays) continue;
    const last = lastContactAt(contact.resourceName, data);
    if (!last) { overdueContacts.push({ contact, daysSince: null }); continue; }
    const daysSince = calendarDaysSince(last, now);
    if (daysSince >= s.everyDays) overdueContacts.push({ contact, daysSince });
  }

  const birthdays = contacts
    .filter((c) => c.birthday)
    .map((contact) => ({ contact, inDays: daysUntilBirthday(contact.birthday!, now) }))
    .filter((x) => x.inDays <= 7)
    .sort((a, b) => a.inDays - b.inDays);

  return { dueFollowUps, undatedFollowUps, upcomingFollowUps, overdueContacts, birthdays };
}
