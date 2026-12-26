import { computeToday, lastContactAt } from './today';
import { contact, crm } from './fixtures';
import type { FollowUp, Meeting } from '../types';

const now = new Date(2026, 5, 15, 9, 0, 0); // 15 Jun 2026 local
const daysAgo = (n: number) => new Date(2026, 5, 15 - n, 12).toISOString();
const meet = (cid: string, at: string): Meeting => ({ id: cid + at, contactId: `people/${cid}`, at, kind: 'meeting', summary: 's', updatedAt: at });
const fu = (id: string, cid: string, due: string | undefined, extra: Partial<FollowUp> = {}): FollowUp =>
  ({ id, contactId: `people/${cid}`, text: id, due, done: false, updatedAt: 'x', ...extra });

test('follow-ups: due today or earlier, not done, not deleted, contact must exist', () => {
  const data = crm({ followUps: [fu('a', '1', '2026-06-15'), fu('b', '1', '2026-06-01'), fu('c', '1', '2026-06-16'),
    fu('d', '1', '2026-06-01', { done: true }), fu('e', '1', '2026-06-01', { deletedAt: 'x' }), fu('f', 'gone', '2026-06-01'), fu('g', '1', undefined)] });
  const r = computeToday([contact('1')], data, now);
  expect(r.dueFollowUps.map((x) => x.id).sort()).toEqual(['a', 'b']);
});
test('contacts past everyDays appear; 61 days yes, 59 no, never met yes', () => {
  const data = crm({
    meetings: [meet('1', daysAgo(61)), meet('2', daysAgo(59))],
    settings: ['1', '2', '3'].map((c) => ({ contactId: `people/${c}`, everyDays: 60, updatedAt: 'x' })),
  });
  const r = computeToday([contact('1'), contact('2'), contact('3')], data, now);
  expect(r.overdueContacts.map((x) => [x.contact.resourceName, x.daysSince])).toEqual([['people/1', 61], ['people/3', null]]);
});
test('birthdays within 7 days; year optional; leap day safe', () => {
  const cs = [contact('in3', { birthday: { month: 6, day: 18 } }), contact('in8', { birthday: { month: 6, day: 23, year: 1980 } }),
    contact('today', { birthday: { month: 6, day: 15 } }), contact('leap', { birthday: { month: 2, day: 29 } })];
  const r = computeToday(cs, crm(), now);
  expect(r.birthdays.map((b) => [b.contact.resourceName, b.inDays])).toEqual([['people/today', 0], ['people/in3', 3]]);
});
test('leap day birthday shows in non-leap year week of Feb 28', () => {
  const r = computeToday([contact('leap', { birthday: { month: 2, day: 29 } })], crm(), new Date(2027, 1, 26));
  expect(r.birthdays[0].inDays).toBe(2);
});
test('lastContactAt ignores deleted meetings', () => {
  const data = crm({ meetings: [meet('1', daysAgo(10)), { ...meet('1', daysAgo(1)), deletedAt: 'x' }] });
  expect(lastContactAt('people/1', data)!.toISOString()).toBe(daysAgo(10));
  expect(lastContactAt('people/9', data)).toBeNull();
});
test('undated follow-ups: open, not deleted, contact exists; kept apart from due ones', () => {
  const data = crm({ followUps: [fu('a', '1', undefined), fu('blank', '1', ''), fu('dated', '1', '2026-06-01'), fu('future', '1', '2026-07-01'),
    fu('done', '1', undefined, { done: true }), fu('del', '1', undefined, { deletedAt: 'x' }), fu('gone', 'gone', undefined)] });
  const r = computeToday([contact('1')], data, now);
  expect(r.undatedFollowUps.map((x) => x.id)).toEqual(['a', 'blank']);
  expect(r.dueFollowUps.map((x) => x.id)).toEqual(['dated']);
});
test('upcoming follow-ups: the next 7 days, nearest first, apart from the due ones', () => {
  const data = crm({ followUps: [fu('in7', '1', '2026-06-22'), fu('tomorrow', '1', '2026-06-16'), fu('today', '1', '2026-06-15'), fu('in8', '1', '2026-06-23'),
    fu('done', '1', '2026-06-16', { done: true }), fu('deleted', '1', '2026-06-16', { deletedAt: 'x' }), fu('ghost', 'gone', '2026-06-16')] });
  const r = computeToday([contact('1')], data, now);
  expect(r.upcomingFollowUps.map((x) => [x.followUp.id, x.inDays])).toEqual([['tomorrow', 1], ['in7', 7]]);
  expect(r.dueFollowUps.map((x) => x.id)).toEqual(['today']);
});
test('upcoming follow-ups across the end of a month', () => {
  const data = crm({ followUps: [fu('a', '1', '2026-07-02')] });
  expect(computeToday([contact('1')], data, new Date(2026, 5, 29, 23, 30)).upcomingFollowUps[0].inDays).toBe(3);
});
