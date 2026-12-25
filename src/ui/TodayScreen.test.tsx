import { render, screen, fireEvent } from '@testing-library/preact';
import { TodayScreen } from './TodayScreen';
import { contact, crm } from '../logic/fixtures';

const now = new Date(2026, 5, 15, 9);
const contacts = [contact('1', { name: 'דנה' }), contact('2', { name: 'רון', birthday: { month: 6, day: 17 } }), contact('3', { name: 'שרה' })];

test('renders the three sections', () => {
  const data = crm({
    followUps: [{ id: 'f', contactId: 'people/1', text: 'לשלוח הצעה', due: '2026-06-14', done: false, updatedAt: 'x' }],
    settings: [{ contactId: 'people/3', everyDays: 30, updatedAt: 'x' }],
  });
  render(<TodayScreen contacts={contacts} data={data} now={now} onOpen={() => {}} toggleFollowUp={() => {}} />);
  expect(screen.getByText('לשלוח הצעה')).toBeTruthy();
  expect(screen.getByText('שרה')).toBeTruthy();
  expect(screen.getByText('עוד לא נפגשתם')).toBeTruthy();
  expect(screen.getByText('רון')).toBeTruthy();
  expect(screen.getByText('בעוד 2 ימים')).toBeTruthy();
});
test('shows the calm message when nothing is pending', () => {
  render(<TodayScreen contacts={contacts.slice(0, 1)} data={crm()} now={now} onOpen={() => {}} toggleFollowUp={() => {}} />);
  expect(screen.getByText('אין משהו דחוף היום')).toBeTruthy();
});
test('ticking a task and opening a contact', () => {
  const toggle = vi.fn(); const open = vi.fn();
  const data = crm({ followUps: [{ id: 'f', contactId: 'people/1', text: 'לשלוח הצעה', due: '2026-06-14', done: false, updatedAt: 'x' }] });
  render(<TodayScreen contacts={contacts} data={data} now={now} onOpen={open} toggleFollowUp={toggle} />);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(toggle).toHaveBeenCalledWith('f');
  fireEvent.click(screen.getByText('דנה'));
  expect(open).toHaveBeenCalledWith(contacts[0]);
});

test('quick log button appears on Today when provided', () => {
  const onQuickLog = vi.fn();
  render(<TodayScreen contacts={contacts} data={crm()} now={now} onOpen={() => {}} toggleFollowUp={() => {}} onQuickLog={onQuickLog} />);
  fireEvent.click(screen.getByRole('button', { name: 'תיעוד מהיר' }));
  expect(onQuickLog).toHaveBeenCalledTimes(1);
});

test('undated tasks get their own section, can be ticked and open the contact', () => {
  const toggle = vi.fn(); const open = vi.fn();
  const data = crm({ followUps: [{ id: 'u', contactId: 'people/1', text: 'לבדוק הצעה', done: false, updatedAt: 'x' }] });
  render(<TodayScreen contacts={contacts.slice(0, 1)} data={data} now={now} onOpen={open} toggleFollowUp={toggle} />);
  expect(screen.getByRole('heading', { name: 'משימות ללא תאריך' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'משימות' })).toBeNull();
  expect(screen.queryByText('אין משהו דחוף היום')).toBeNull();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(toggle).toHaveBeenCalledWith('u');
  fireEvent.click(screen.getByText('דנה'));
  expect(open).toHaveBeenCalledWith(contacts[0]);
});
