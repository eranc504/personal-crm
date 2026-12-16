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

export interface NewContact { name: string; phones: string[]; emails?: string[]; company?: string; title?: string }

function toBody(c: { name: string; phones: string[]; emails?: string[]; company?: string; title?: string; note?: string; birthday?: { month: number; day: number; year?: number } }): Json {
  const body: Json = {
    names: [{ givenName: c.name }],
    phoneNumbers: c.phones.filter(Boolean).map((value) => ({ value })),
    emailAddresses: (c.emails ?? []).filter(Boolean).map((value) => ({ value })),
    organizations: c.company || c.title ? [{ name: c.company ?? '', title: c.title ?? '' }] : [],
  };
  if (c.note !== undefined) body.biographies = c.note ? [{ value: c.note, contentType: 'TEXT_PLAIN' }] : [];
  if (c.birthday) body.birthdays = [{ date: c.birthday }];
  return body;
}

const json = (body: unknown): RequestInit => ({ headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export async function createContact(token: string, input: NewContact): Promise<Contact> {
  const res = await fetchJson(`${API}/people:createContact?personFields=${PERSON_FIELDS}`, { method: 'POST', ...json(toBody(input)) }, token);
  return personToContact(res);
}

export async function updateContact(token: string, c: Contact): Promise<Contact> {
  const fields = 'names,phoneNumbers,emailAddresses,organizations,biographies' + (c.birthday ? ',birthdays' : '');
  const body = { ...toBody({ ...c, note: c.note ?? '' }), etag: c.etag };
  const res = await fetchJson(`${API}/${c.resourceName}:updateContact?updatePersonFields=${fields}&personFields=${PERSON_FIELDS}`, { method: 'PATCH', ...json(body) }, token);
  const updated = personToContact(res);
  return { ...updated, labels: c.labels };
}

export async function deleteContact(token: string, resourceName: string): Promise<void> {
  await fetchJson(`${API}/${resourceName}:deleteContact`, { method: 'DELETE' }, token);
}

export async function createLabel(token: string, name: string): Promise<{ resourceName: string; name: string }> {
  const res = (await fetchJson(`${API}/contactGroups`, { method: 'POST', ...json({ contactGroup: { name } }) }, token)) as Json;
  return { resourceName: res.resourceName, name: res.name };
}

/** Adds/removes the person to match `desired` given the `current` label group names. */
export async function setLabels(token: string, resourceName: string, desired: string[], current: string[]): Promise<void> {
  const add = desired.filter((g) => !current.includes(g));
  const remove = current.filter((g) => !desired.includes(g));
  for (const g of add) await fetchJson(`${API}/${g}/members:modify`, { method: 'POST', ...json({ resourceNamesToAdd: [resourceName] }) }, token);
  for (const g of remove) await fetchJson(`${API}/${g}/members:modify`, { method: 'POST', ...json({ resourceNamesToRemove: [resourceName] }) }, token);
}
