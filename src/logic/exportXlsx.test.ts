import { buildExportRows, exportToXlsx } from './exportXlsx';
import { contact, crm } from './fixtures';

const contacts = [contact('1', { name: 'דנה', company: 'אלפא', phones: ['050'], emails: ['d@x.com'], labels: ['לקוחות', 'VIP'] })];
const data = crm({
  meetings: [
    { id: 'a', contactId: 'people/1', at: '2026-03-01T10:00:00Z', kind: 'call', summary: 'שיחה', updatedAt: 'x' },
    { id: 'b', contactId: 'people/1', at: '2026-03-02T10:00:00Z', kind: 'meeting', summary: 'נמחקה', updatedAt: 'x', deletedAt: 'y' },
  ],
  followUps: [{ id: 'f', contactId: 'people/1', text: 'משימה', done: true, updatedAt: 'x', due: '2026-04-01' }],
  points: [{ id: 'p', contactId: 'people/ghost', category: 'family', text: 'נקודה', updatedAt: 'x' }],
});

test('one row per live record under a Hebrew header; tombstones omitted', () => {
  const r = buildExportRows(contacts, data);
  expect(r.contacts[0]).toEqual(['שם', 'חברה', 'תפקיד', 'טלפון', 'מייל', 'תגיות', 'קשר אחרון']);
  expect(r.contacts).toHaveLength(2);
  expect(r.contacts[1].slice(0, 6)).toEqual(['דנה', 'אלפא', '', '050', 'd@x.com', 'לקוחות, VIP']);
  expect(r.meetings).toHaveLength(2);
  expect(r.meetings[1][0]).toBe('דנה');
  expect(r.followUps[1]).toEqual(['דנה', 'משימה', '2026-04-01', 'כן']);
  expect(r.points[1][0]).toBe('איש קשר לא קיים');
});
test('xlsx blob is produced', async () => {
  const blob = await exportToXlsx(buildExportRows(contacts, data));
  expect(blob.size).toBeGreaterThan(100);
});
