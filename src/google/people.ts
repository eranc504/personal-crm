import type { Contact } from '../types';
import { fetchJson } from './fetchJson';

const API = 'https://people.googleapis.com/v1';
const PERSON_FIELDS = 'names,phoneNumbers,emailAddresses,organizations,birthdays,biographies,memberships';

type Json = Record<string, any>;

export function personToContact(person: unknown, groups: Map<string, string> = new Map()): Contact {
  const p = person as Json;
  const org = p.organizations?.[0];
  const date = p.birthdays?.find((b: Json) => b.date?.month && b.date?.day)?.date;
  const labels: string[] = [];
  for (const m of p.memberships ?? []) {
    const name = groups.get(m.contactGroupMembership?.contactGroupResourceName);
    if (name) labels.push(name);
  }
  const contact: Contact = {
    resourceName: p.resourceName,
    etag: p.etag ?? '',
    name: p.names?.[0]?.displayName || 'ללא שם',
    phones: (p.phoneNumbers ?? []).map((x: Json) => x.value).filter(Boolean),
    emails: (p.emailAddresses ?? []).map((x: Json) => x.value).filter(Boolean),
    labels,
  };
  if (org?.name) contact.company = org.name;
  if (org?.title) contact.title = org.title;
  if (date) contact.birthday = date.year ? { year: date.year, month: date.month, day: date.day } : { month: date.month, day: date.day };
  const note = p.biographies?.[0]?.value;
  if (note) contact.note = note;
  return contact;
}

export async function listLabels(token: string): Promise<{ resourceName: string; name: string }[]> {
  const out: { resourceName: string; name: string }[] = [];
  let pageToken = '';
  do {
    const res = (await fetchJson(`${API}/contactGroups?pageSize=200${pageToken ? `&pageToken=${pageToken}` : ''}`, {}, token)) as Json;
    for (const g of res.contactGroups ?? []) if (g.groupType === 'USER_CONTACT_GROUP') out.push({ resourceName: g.resourceName, name: g.name });
    pageToken = res.nextPageToken ?? '';
  } while (pageToken);
  return out;
}

export async function listContacts(token: string): Promise<Contact[]> {
  const groups = new Map((await listLabels(token)).map((g) => [g.resourceName, g.name]));
  const out: Contact[] = [];
  let pageToken = '';
  do {
    const url = `${API}/people/me/connections?personFields=${PERSON_FIELDS}&pageSize=1000${pageToken ? `&pageToken=${pageToken}` : ''}`;
    const res = (await fetchJson(url, {}, token)) as Json;
    for (const p of res.connections ?? []) out.push(personToContact(p, groups));
    pageToken = res.nextPageToken ?? '';
  } while (pageToken);
  return out;
}
