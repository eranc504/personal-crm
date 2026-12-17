import { render, screen, fireEvent } from '@testing-library/preact';
import { QuickLog } from './QuickLog';
import { contact, crm } from '../logic/fixtures';

const contacts = [contact('1', { name: 'דנה כהן' }), contact('2', { name: 'רון לוי' }), contact('3', { name: 'שרה מזרחי' })];
const data = crm({
  meetings: [{ id: 'm', contactId: 'people/2', at: '2026-05-01T00:00:00Z', kind: 'meeting', summary: 'x', updatedAt: 'x' }],
});
const setup = (extra = {}) => {
  const p = { contacts, data, addMeeting: vi.fn(), addFollowUp: vi.fn(), onDone: vi.fn(), onCancel: vi.fn(), ...extra };
  render(<QuickLog {...p} />);
  return p;
};

test('first step lists recent contacts, most recently contacted first', () => {
  setup();
  const names = screen.getAllByRole('listitem').map((li) => li.querySelector('strong')!.textContent);
  expect(names[0]).toBe('רון לוי');
});
test('typing filters the contact list', () => {
  setup();
  fireEvent.input(screen.getByLabelText('חיפוש איש קשר'), { target: { value: 'שרה' } });
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});
test('picking a contact opens the form; saving logs a call by default', () => {
  const p = setup();
  fireEvent.click(screen.getByText('דנה כהן'));
  expect(screen.getByRole('heading', { name: 'דנה כהן' })).toBeTruthy();
  fireEvent.input(screen.getByLabelText('סיכום'), { target: { value: 'ביקשה הצעה עד סוף החודש' } });
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  expect(p.addMeeting).toHaveBeenCalledTimes(1);
  expect(p.addMeeting.mock.calls[0][0]).toMatchObject({ contactId: 'people/1', kind: 'call', summary: 'ביקשה הצעה עד סוף החודש' });
  expect(p.addFollowUp).not.toHaveBeenCalled();
  expect(p.onDone).toHaveBeenCalledWith(contacts[0]);
});
test('a follow-up task is saved together with the log', () => {
  const p = setup();
  fireEvent.click(screen.getByText('דנה כהן'));
  fireEvent.input(screen.getByLabelText('סיכום'), { target: { value: 'x' } });
  fireEvent.input(screen.getByLabelText('משימת המשך'), { target: { value: 'לשלוח הצעה' } });
  fireEvent.input(screen.getByLabelText('תאריך יעד'), { target: { value: '2026-12-31' } });
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  expect(p.addFollowUp).toHaveBeenCalledWith({ contactId: 'people/1', text: 'לשלוח הצעה', due: '2026-12-31' });
});
test('summary is required', () => {
  const p = setup();
  fireEvent.click(screen.getByText('דנה כהן'));
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  expect(screen.getByText('צריך סיכום')).toBeTruthy();
  expect(p.addMeeting).not.toHaveBeenCalled();
});
test('a preselected contact skips the picker', () => {
  setup({ preselected: contacts[1] });
  expect(screen.getByRole('heading', { name: 'רון לוי' })).toBeTruthy();
  expect(screen.queryByLabelText('חיפוש איש קשר')).toBeNull();
});
test('an empty date falls back to now instead of crashing', () => {
  const p = setup({ preselected: contacts[0] });
  fireEvent.input(screen.getByLabelText('מתי'), { target: { value: '' } });
  fireEvent.input(screen.getByLabelText('סיכום'), { target: { value: 'x' } });
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  expect(Number.isNaN(new Date(p.addMeeting.mock.calls[0][0].at).getTime())).toBe(false);
});
