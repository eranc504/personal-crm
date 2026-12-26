import { render, screen, fireEvent, cleanup, within } from '@testing-library/preact';
import { ContactCard } from './ContactCard';
import { contact, crm } from '../logic/fixtures';

const dana = contact('1', { name: 'דנה כהן' });
const data = crm({
  meetings: [{ id: 'm1', contactId: 'people/1', at: '2026-03-05T10:20:30.000Z', kind: 'call', place: 'זום', summary: 'שיחה על התקציב', decisions: 'לאשר', updatedAt: 'x' }],
  followUps: [{ id: 'f1', contactId: 'people/1', text: 'לשלוח הצעה', due: '2026-04-01', done: false, updatedAt: 'x' }],
  points: [{ id: 'p1', contactId: 'people/1', category: 'hobbies', text: 'אוהבת גולף', updatedAt: 'x' }],
});
const card = (d = data) => {
  const a = {
    addMeeting: vi.fn(), addFollowUp: vi.fn(), toggleFollowUp: vi.fn(), addPoint: vi.fn(), removeItem: vi.fn(), updateItem: vi.fn(),
    setEveryDays: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onBack: vi.fn(),
  };
  render(<ContactCard contact={dana} data={d} {...a} />);
  return a;
};
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const form = (name: string) => within(screen.getByRole('form', { name }));
beforeEach(() => localStorage.clear());

test('a meeting opens for editing with its details and is saved in place', () => {
  const a = card();
  press('עריכת פגישה');
  const f = form('עריכת פגישה');
  expect((f.getByLabelText('סיכום') as HTMLTextAreaElement).value).toBe('שיחה על התקציב');
  expect((f.getByLabelText('מקום') as HTMLInputElement).value).toBe('זום');
  expect((f.getByLabelText('סוג') as HTMLSelectElement).value).toBe('call');
  fireEvent.input(f.getByLabelText('סיכום'), { target: { value: 'שיחה על תקציב 2027' } });
  fireEvent.input(f.getByLabelText('מקום'), { target: { value: '' } });
  fireEvent.click(f.getByRole('button', { name: 'שמירת פגישה' }));
  expect(a.updateItem).toHaveBeenCalledWith('meeting', 'm1', { kind: 'call', at: '2026-03-05T10:20:30.000Z', place: undefined, summary: 'שיחה על תקציב 2027', decisions: 'לאשר' });
  expect(a.addMeeting).not.toHaveBeenCalled();
  expect(screen.queryByRole('form', { name: 'עריכת פגישה' })).toBeNull();
});
test('a changed meeting date is saved; an emptied one keeps the original', () => {
  const a = card();
  press('עריכת פגישה');
  fireEvent.input(form('עריכת פגישה').getByLabelText('תאריך'), { target: { value: '2026-03-07T09:00' } });
  press('שמירת פגישה');
  expect(a.updateItem.mock.calls[0][2].at).toBe(new Date('2026-03-07T09:00').toISOString());
  press('עריכת פגישה');
  fireEvent.input(form('עריכת פגישה').getByLabelText('תאריך'), { target: { value: '' } });
  press('שמירת פגישה');
  expect(a.updateItem.mock.calls[1][2].at).toBe('2026-03-05T10:20:30.000Z');
});
test('a task can change its text and lose its due date', () => {
  const a = card();
  press('עריכת משימה');
  const f = form('עריכת משימה');
  expect((f.getByLabelText('תאריך יעד') as HTMLInputElement).value).toBe('2026-04-01');
  fireEvent.input(f.getByLabelText('משימה'), { target: { value: ' לשלוח חוזה ' } });
  fireEvent.input(f.getByLabelText('תאריך יעד'), { target: { value: '' } });
  fireEvent.click(f.getByRole('button', { name: 'שמירה' }));
  expect(a.updateItem).toHaveBeenCalledWith('followUp', 'f1', { text: 'לשלוח חוזה', due: undefined });
});
test('a personal point can change its text and category', () => {
  const a = card();
  press('עריכת נקודה');
  const f = form('עריכת נקודה');
  fireEvent.input(f.getByLabelText('נקודה אישית'), { target: { value: 'אוהבת טניס' } });
  fireEvent.change(f.getByLabelText('קטגוריה'), { target: { value: 'preferences' } });
  fireEvent.click(f.getByRole('button', { name: 'שמירה' }));
  expect(a.updateItem).toHaveBeenCalledWith('point', 'p1', { text: 'אוהבת טניס', category: 'preferences' });
});
test('an emptied task or point is not saved', () => {
  const a = card();
  press('עריכת משימה');
  fireEvent.input(form('עריכת משימה').getByLabelText('משימה'), { target: { value: '  ' } });
  fireEvent.click(form('עריכת משימה').getByRole('button', { name: 'שמירה' }));
  expect(a.updateItem).not.toHaveBeenCalled();
  expect(form('עריכת משימה').getByText('צריך טקסט')).toBeTruthy();
});
test('cancel closes the form and changes nothing', () => {
  const a = card();
  press('עריכת נקודה');
  fireEvent.input(form('עריכת נקודה').getByLabelText('נקודה אישית'), { target: { value: 'אחר' } });
  fireEvent.click(form('עריכת נקודה').getByRole('button', { name: 'ביטול' }));
  expect(a.updateItem).not.toHaveBeenCalled();
  expect(screen.getByText('אוהבת גולף')).toBeTruthy();
});
test('an unfinished edit opens again on return, unless the item has changed since', () => {
  card();
  press('עריכת פגישה');
  fireEvent.input(form('עריכת פגישה').getByLabelText('סיכום'), { target: { value: 'חצי משפט' } });
  cleanup();
  card();
  expect((form('עריכת פגישה').getByLabelText('סיכום') as HTMLTextAreaElement).value).toBe('חצי משפט');
  cleanup();
  card({ ...data, meetings: [{ ...data.meetings[0], summary: 'עודכן ממכשיר אחר', updatedAt: 'y' }] });
  expect(screen.queryByRole('form', { name: 'עריכת פגישה' })).toBeNull();
  expect(screen.getByText('עודכן ממכשיר אחר')).toBeTruthy();
});
test('a task can be deleted from the card', () => {
  const a = card();
  fireEvent.click(within(screen.getByText('לשלוח הצעה').closest('li')!).getByRole('button', { name: 'מחיקה' }));
  expect(a.removeItem).toHaveBeenCalledWith('followUp', 'f1');
});
test('a meeting that changes on another device while being edited keeps that change', async () => {
  const a = { addMeeting: vi.fn(), addFollowUp: vi.fn(), toggleFollowUp: vi.fn(), addPoint: vi.fn(), removeItem: vi.fn(), updateItem: vi.fn(), setEveryDays: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onBack: vi.fn() };
  const { rerender } = render(<ContactCard contact={dana} data={data} {...a} />);
  press('עריכת פגישה');
  fireEvent.input(form('עריכת פגישה').getByLabelText('מקום'), { target: { value: 'משרד' } });
  rerender(<ContactCard contact={dana} data={{ ...data, meetings: [{ ...data.meetings[0], summary: 'סיכום חדש יותר', updatedAt: 'y' }] }} {...a} />);
  await screen.findByDisplayValue('סיכום חדש יותר');
  press('שמירת פגישה');
  expect(a.updateItem.mock.calls[0][2]).toMatchObject({ place: 'משרד', summary: 'סיכום חדש יותר' });
});
