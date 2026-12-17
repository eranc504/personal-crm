import { render, screen, fireEvent } from '@testing-library/preact';
import { ContactsScreen } from './ContactsScreen';
import { contact, crm } from '../logic/fixtures';

const contacts = [
  contact('1', { name: 'אבי', labels: ['לקוחות'] }),
  contact('2', { name: 'בני', company: 'בטא' }),
  contact('3', { name: 'גילה', labels: ['לקוחות'] }),
];
const data = crm({
  meetings: [
    { id: 'm1', contactId: 'people/3', at: '2026-05-01T00:00:00Z', kind: 'meeting', summary: 'גולף', updatedAt: 'x' },
    { id: 'm2', contactId: 'people/2', at: '2026-04-01T00:00:00Z', kind: 'meeting', summary: 'x', updatedAt: 'x' },
    { id: 'orphan', contactId: 'people/ghost', at: '2026-06-01T00:00:00Z', kind: 'meeting', summary: 'יתומה', updatedAt: 'x' },
  ],
});
const names = () => screen.getAllByRole('listitem').map((li) => li.textContent!.split('\n')[0]);

test('lists contacts, filters by query and ignores orphan records', () => {
  render(<ContactsScreen contacts={contacts} data={data} onOpen={() => {}} onAdd={() => {}} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(3);
  fireEvent.input(screen.getByPlaceholderText('חיפוש'), { target: { value: 'גולף' } });
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(screen.getByText('גילה')).toBeTruthy();
});
test('filters by label', () => {
  render(<ContactsScreen contacts={contacts} data={data} onOpen={() => {}} onAdd={() => {}} />);
  fireEvent.change(screen.getByLabelText('תגית'), { target: { value: 'לקוחות' } });
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
});
test('sorts by last contact, never-met last', () => {
  render(<ContactsScreen contacts={contacts} data={data} onOpen={() => {}} onAdd={() => {}} />);
  fireEvent.change(screen.getByLabelText('מיון'), { target: { value: 'last' } });
  expect(screen.getAllByRole('listitem').map((li) => li.querySelector('strong')!.textContent)).toEqual(['גילה', 'בני', 'אבי']);
});
test('tapping a contact opens it', () => {
  const onOpen = vi.fn();
  render(<ContactsScreen contacts={contacts} data={data} onOpen={onOpen} onAdd={() => {}} />);
  fireEvent.click(screen.getByText('בני'));
  expect(onOpen).toHaveBeenCalledWith(contacts[1]);
});

test('empty list explains where to change the filter', () => {
  render(<ContactsScreen contacts={[]} data={data} onOpen={() => {}} onAdd={() => {}} />);
  expect(screen.getByText('אין אנשי קשר להצגה. אפשר לשנות את הסינון בהגדרות')).toBeTruthy();
});
test('hidden labels are not offered in the label filter', () => {
  render(<ContactsScreen contacts={contacts} data={data} hiddenLabels={['לקוחות']} onOpen={() => {}} onAdd={() => {}} />);
  expect(screen.queryByRole('option', { name: 'לקוחות' })).toBeNull();
});
