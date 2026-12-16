import { searchContacts } from './search';
import { contact, crm } from './fixtures';

const contacts = [
  contact('1', { name: 'דנה כהן', company: 'אלפא', labels: ['לקוחות'] }),
  contact('2', { name: 'רון לוי', title: 'מנכ"ל' }),
];
const data = crm({
  meetings: [{ id: 'm', contactId: 'people/2', at: '2026-01-01T00:00:00Z', kind: 'meeting', summary: 'דיברנו על מימון הפרויקט', updatedAt: 'x' },
    { id: 'm2', contactId: 'people/1', at: '2026-01-01T00:00:00Z', kind: 'meeting', summary: 'סודי', updatedAt: 'x', deletedAt: 'y' },
    { id: 'orph', contactId: 'people/gone', at: '2026-01-01T00:00:00Z', kind: 'meeting', summary: 'יתומה', updatedAt: 'x' }],
  points: [{ id: 'p', contactId: 'people/1', category: 'hobbies', text: 'אוהבת גולף', updatedAt: 'x' }],
});
const ids = (q: string) => searchContacts(contacts, data, q).map((c) => c.resourceName);

test('finds by name, company, label, title', () => {
  expect(ids('דנה')).toEqual(['people/1']);
  expect(ids('אלפא')).toEqual(['people/1']);
  expect(ids('לקוחות')).toEqual(['people/1']);
  expect(ids('מנכ')).toEqual(['people/2']);
});
test('finds by meeting summary and personal point', () => {
  expect(ids('מימון')).toEqual(['people/2']);
  expect(ids('גולף')).toEqual(['people/1']);
});
test('ignores tombstones and orphans', () => {
  expect(ids('סודי')).toEqual([]);
  expect(ids('יתומה')).toEqual([]);
});
test('empty query returns all', () => { expect(ids('  ')).toHaveLength(2); });
