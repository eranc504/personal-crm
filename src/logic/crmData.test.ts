import { emptyCrmData, mergeCrm, softDelete, purgeDeleted, updateItem, upsertSetting } from './crmData';
import type { CrmData, Meeting } from '../types';

const m = (id: string, updatedAt: string, extra: Partial<Meeting> = {}): Meeting => ({
  id, contactId: 'people/c1', at: '2026-01-01T10:00:00Z', kind: 'meeting', summary: id, updatedAt, ...extra,
});
const withMeetings = (...meetings: Meeting[]): CrmData => ({ ...emptyCrmData(), meetings });

test('merge keeps newer updatedAt per id and unions distinct ids', () => {
  const a = withMeetings(m('1', '2026-01-02T00:00:00Z', { summary: 'new' }), m('2', '2026-01-01T00:00:00Z'));
  const b = withMeetings(m('1', '2026-01-01T00:00:00Z', { summary: 'old' }), m('3', '2026-01-01T00:00:00Z'));
  const r = mergeCrm(a, b);
  expect(r.meetings.map((x) => x.id).sort()).toEqual(['1', '2', '3']);
  expect(r.meetings.find((x) => x.id === '1')!.summary).toBe('new');
});

test('newer tombstone beats older live record and vice versa', () => {
  const live = withMeetings(m('1', '2026-01-01T00:00:00Z'));
  const dead = withMeetings(m('1', '2026-01-02T00:00:00Z', { deletedAt: '2026-01-02T00:00:00Z' }));
  expect(mergeCrm(live, dead).meetings[0].deletedAt).toBeDefined();
  const liveNewer = withMeetings(m('1', '2026-01-03T00:00:00Z'));
  expect(mergeCrm(liveNewer, dead).meetings[0].deletedAt).toBeUndefined();
});

test('softDelete sets deletedAt and updatedAt', () => {
  const now = new Date('2026-02-01T00:00:00Z');
  const r = softDelete(m('1', '2026-01-01T00:00:00Z'), now);
  expect(r.deletedAt).toBe(now.toISOString());
  expect(r.updatedAt).toBe(now.toISOString());
});

test('purgeDeleted drops tombstones older than 30 days only', () => {
  const now = new Date('2026-03-01T00:00:00Z');
  const old = new Date(now.getTime() - 31 * 86400000).toISOString();
  const recent = new Date(now.getTime() - 29 * 86400000).toISOString();
  const d = withMeetings(m('old', old, { deletedAt: old }), m('recent', recent, { deletedAt: recent }), m('live', old));
  expect(purgeDeleted(d, now).meetings.map((x) => x.id).sort()).toEqual(['live', 'recent']);
});

test('settings merge by contactId, newest wins', () => {
  const a = upsertSetting(emptyCrmData(), { contactId: 'c', everyDays: 30, updatedAt: '2026-01-01T00:00:00Z' });
  const b = upsertSetting(emptyCrmData(), { contactId: 'c', everyDays: 60, updatedAt: '2026-01-02T00:00:00Z' });
  const r = mergeCrm(a, b);
  expect(r.settings).toHaveLength(1);
  expect(r.settings[0].everyDays).toBe(60);
});

test('updateItem changes only the chosen item and marks it as newer', () => {
  const at = new Date('2026-06-15T09:00:00Z');
  const f = (id: string) => ({ id, contactId: 'people/1', text: id, due: '2026-07-01', done: false, updatedAt: '2026-01-01T00:00:00Z' });
  const data = { ...emptyCrmData(), followUps: [f('a'), f('b')] };
  const next = updateItem(data, 'followUp', 'a', { text: 'חדש', due: undefined }, at);
  expect(next.followUps[0]).toEqual({ ...f('a'), text: 'חדש', due: undefined, updatedAt: at.toISOString() });
  expect(next.followUps[1]).toBe(data.followUps[1]);
  // An older copy of the same task on another device must not win.
  expect(mergeCrm(data, next).followUps.find((x) => x.id === 'a')!.text).toBe('חדש');
});
