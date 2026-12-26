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

const event = { id: 'e', title: 'סטטוס', start: '2026-06-15T10:00:00', end: '2026-06-15T11:00:00', allDay: false, location: 'משרד', emails: ['d@x.com'] };
const calendar = { enabled: true, events: [event], error: '' };
test('meetings show time and place, and a matched contact opens the briefing', () => {
  const onPrep = vi.fn();
  const c = contact('1', { name: 'דנה', emails: ['d@x.com'] });
  const { container } = render(<TodayScreen contacts={[c]} data={crm()} now={now} onOpen={() => {}} toggleFollowUp={() => {}} calendar={calendar} onPrep={onPrep} />);
  expect(screen.getByRole('heading', { name: 'פגישות היום' })).toBeTruthy();
  expect(screen.getByText('סטטוס')).toBeTruthy();
  expect(container.textContent).toContain('10:00-11:00 · משרד');
  expect(screen.queryByText('אין משהו דחוף היום')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'הכנה לפגישה: דנה' }));
  expect(onPrep).toHaveBeenCalledWith(c);
});
test('calendar: no match, empty day, error and not connected', () => {
  const show = (calendar: any) => { const r = render(<TodayScreen contacts={[]} data={crm()} now={now} onOpen={() => {}} toggleFollowUp={() => {}} calendar={calendar} />); const t = r.container.textContent!; r.unmount(); return t; };
  expect(show(calendar)).toContain('לא זוהה איש קשר');
  expect(show({ enabled: true, events: [], error: '' })).toContain('אין פגישות ביומן היום');
  const failed = show({ enabled: true, events: null, error: 'טעינת היומן נכשלה' });
  expect(failed).toContain('טעינת היומן נכשלה');
  expect(failed).not.toContain('אין פגישות');
  expect(show({ enabled: false, events: null, error: '' })).not.toContain('פגישות היום');
});
test('tasks for the coming week are listed with how soon they are, and nothing is urgent', () => {
  const at = new Date(2026, 5, 15, 9);
  const f = (id: string, due: string) => ({ id, contactId: 'people/1', text: id, due, done: false, updatedAt: 'x' });
  const toggle = vi.fn();
  render(<TodayScreen contacts={[contact('1', { name: 'דנה כהן' })]} now={at} onOpen={() => {}} toggleFollowUp={toggle}
    data={crm({ followUps: [f('לבדוק חוזה', '2026-06-18'), f('לקבוע פגישה', '2026-06-16')] })} />);
  const section = screen.getByRole('heading', { name: 'משימות לשבוע הקרוב' }).closest('section')!;
  expect([...section.querySelectorAll('li')].map((li) => li.textContent)).toEqual(['לקבוע פגישהמחרדנה כהן', 'לבדוק חוזהבעוד 3 ימיםדנה כהן']);
  expect(screen.getByText('אין משהו דחוף היום')).toBeTruthy();
  fireEvent.click(section.querySelector('input')!);
  expect(toggle).toHaveBeenCalledWith('לקבוע פגישה');
});
