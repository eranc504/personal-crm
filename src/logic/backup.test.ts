import { buildBackup, parseBackup, restoreFromBackup } from './backup';
import { contact, crm } from './fixtures';
import type { CrmData, Meeting } from '../types';

const now = new Date('2026-12-26T10:00:00Z');
const old = '2026-01-01T00:00:00.000Z';
const dana = contact('1', { name: 'דנה כהן', phones: ['050-1112222'], emails: ['Dana@x.com'] });
const meeting = (id: string, extra: Partial<Meeting> = {}): Meeting => ({ id, contactId: 'people/1', at: '2026-03-05T10:00:00.000Z', kind: 'call', summary: id, updatedAt: old, ...extra });
const full = (): CrmData => crm({
  meetings: [meeting('m1')],
  followUps: [{ id: 'f1', contactId: 'people/1', text: 'לשלוח', done: false, updatedAt: old }],
  points: [{ id: 'p1', contactId: 'people/1', category: 'family', text: 'שני ילדים', updatedAt: old }],
  settings: [{ contactId: 'people/1', everyDays: 30, updatedAt: old }],
});
const file = (data = full(), contacts = [dana]) => JSON.stringify(buildBackup(contacts, data, now));
const restore = (current: CrmData, contacts = [dana], text = file()) => restoreFromBackup(current, parseBackup(text)!, contacts, now);

test('a backup restores everything into an empty app', () => {
  const r = restore(crm());
  expect(r.data.meetings).toEqual([{ ...meeting('m1'), updatedAt: now.toISOString() }]);
  expect(r.data.followUps[0].text).toBe('לשלוח');
  expect(r.data.points[0].text).toBe('שני ילדים');
  expect(r.data.settings[0].everyDays).toBe(30);
  expect(r.restored).toBe(4);
  expect(r.unmatched).toBe(0);
});
test('a backup has no deleted items, and only the people it needs', () => {
  const b = parseBackup(file(crm({ meetings: [meeting('m1'), meeting('gone', { deletedAt: old })] }), [dana, contact('2')]))!;
  expect(b.data.meetings.map((m) => m.id)).toEqual(['m1']);
  expect(b.people.map((p) => p.id)).toEqual(['people/1']);
});
test('items deleted since the backup come back, and win over the deletion on other devices', () => {
  const deletedAt = '2026-12-20T00:00:00.000Z';
  const r = restore({ ...full(), meetings: [meeting('m1', { deletedAt, updatedAt: deletedAt })] });
  expect(r.data.meetings[0].deletedAt).toBeUndefined();
  expect(r.data.meetings[0].updatedAt > deletedAt).toBe(true);
  expect(r.restored).toBe(1);
});
test('what exists now is never overwritten by an older backup, and new items stay', () => {
  const current = { ...full(), meetings: [meeting('m1', { summary: 'נערך אחרי הגיבוי', updatedAt: '2026-12-01T00:00:00.000Z' }), meeting('new')] };
  const r = restore(current);
  expect(r.data).toEqual(current);
  expect(r.restored).toBe(0);
});
test('someone else with the same phone never gets the items', () => {
  const r = restore(full(), [contact('2', { name: 'רון לוי', phones: ['050-1112222'] })]);
  expect(r.data.meetings[0].contactId).toBe('people/1');
  const empty = restore(crm(), [contact('2', { name: 'רון לוי', phones: ['050-1112222'] })]);
  expect(empty.data.points[0].contactId).toBe('people/1');
  expect(empty.unmatched).toBe(4);
});
test('contacts that got a new Google id are found by name together with phone or email', () => {
  const byPhone = restore(crm(), [contact('new', { name: 'דנה כהן', phones: ['+972 50 111 2222'] })]);
  expect(byPhone.data.meetings[0].contactId).toBe('people/new');
  expect(byPhone.data.settings[0].contactId).toBe('people/new');
  const byEmail = restore(crm(), [contact('new', { name: ' דנה כהן', emails: ['dana@x.com'] })]);
  expect(byEmail.data.points[0].contactId).toBe('people/new');
  // Items still on the device under the old id move too.
  const stranded = restore(full(), [contact('new', { name: 'דנה כהן', phones: ['0501112222'] })]);
  expect(stranded.data.meetings).toEqual([{ ...meeting('m1'), contactId: 'people/new', updatedAt: now.toISOString() }]);
  expect(stranded.data.settings.filter((s) => s.contactId === 'people/new')).toHaveLength(1);
});
test('an unclear match is not guessed; the item is kept and counted', () => {
  const twins = [contact('a', { name: 'דנה כהן', phones: ['0501112222'] }), contact('b', { name: 'דנה כהן', phones: ['0501112222'] })];
  const r = restore(crm(), twins);
  expect(r.data.meetings[0].contactId).toBe('people/1');
  expect(r.unmatched).toBe(4);
});
test('files that are not a backup are refused', () => {
  const broken = (change: (b: any) => void) => { const b = JSON.parse(file()); change(b); return JSON.stringify(b); };
  for (const text of ['', 'שלום', 'null', '[]', '{}', '{"app":"personal-crm"}',
    broken((b) => { b.app = 'other'; }), broken((b) => { b.format = 2; }), broken((b) => { delete b.data.points; }),
    broken((b) => { b.data.meetings[0].at = 'לא תאריך'; }), broken((b) => { b.data.meetings[0].kind = 'x'; }),
    broken((b) => { b.data.followUps[0].text = 5; }), broken((b) => { b.data.points[0].category = 'x'; }),
    broken((b) => { b.data.meetings = [null]; }), broken((b) => { b.people = null; })]) {
    expect(parseBackup(text), text.slice(0, 60)).toBeNull();
  }
});
