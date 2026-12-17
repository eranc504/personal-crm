import { render, screen, fireEvent } from '@testing-library/preact';
import { PreMeeting } from './PreMeeting';
import { contact, crm } from '../logic/fixtures';

const now = new Date(2026, 11, 16, 9);
const c = contact('1', { name: 'דנה כהן', company: 'אלפא', title: 'סמנכ"לית', phones: ['050-123 4567'] });
const data = crm({
  meetings: [
    { id: 'old', contactId: 'people/1', at: new Date(2026, 9, 1, 12).toISOString(), kind: 'meeting', summary: 'פגישה ישנה', updatedAt: 'x' },
    { id: 'new', contactId: 'people/1', at: new Date(2026, 11, 6, 12).toISOString(), kind: 'call', summary: 'ביקשה הצעה', decisions: 'לשלוח עד יום חמישי', updatedAt: 'x' },
    { id: 'del', contactId: 'people/1', at: new Date(2026, 11, 15, 12).toISOString(), kind: 'call', summary: 'נמחקה', updatedAt: 'x', deletedAt: 'y' },
  ],
  followUps: [{ id: 'f', contactId: 'people/1', text: 'לשלוח הצעה', due: '2026-12-20', done: false, updatedAt: 'x' },
    { id: 'g', contactId: 'people/1', text: 'כבר בוצע', done: true, updatedAt: 'x' }],
  points: [{ id: 'p', contactId: 'people/1', category: 'hobbies', text: 'אוהבת גולף', updatedAt: 'x' }],
});
const props = () => ({ onBack: vi.fn(), onToggle: vi.fn(), onQuickLog: vi.fn() });

test('shows days since the last contact and the latest live meeting', () => {
  render(<PreMeeting contact={c} data={data} now={now} {...props()} />);
  expect(screen.getByText('לפני 10 ימים')).toBeTruthy();
  expect(screen.getByText('ביקשה הצעה')).toBeTruthy();
  expect(screen.getByText('לשלוח עד יום חמישי')).toBeTruthy();
  expect(screen.queryByText('נמחקה')).toBeNull();
  expect(screen.queryByText('פגישה ישנה')).toBeNull();
});
test('never met', () => {
  render(<PreMeeting contact={c} data={crm()} now={now} {...props()} />);
  expect(screen.getByText('עוד לא נפגשתם')).toBeTruthy();
});
test('open tasks can be ticked, done tasks are hidden', () => {
  const p = props();
  render(<PreMeeting contact={c} data={data} now={now} {...p} />);
  expect(screen.queryByText('כבר בוצע')).toBeNull();
  fireEvent.click(screen.getByText('לשלוח הצעה').closest('li')!.querySelector('input')!);
  expect(p.onToggle).toHaveBeenCalledWith('f');
});
test('personal points are listed', () => {
  render(<PreMeeting contact={c} data={data} now={now} {...props()} />);
  expect(screen.getByText('אוהבת גולף')).toBeTruthy();
});
test('birthday within 30 days is mentioned, a far one is not', () => {
  const soon = { ...c, birthday: { month: 12, day: 20, year: 1985 } };
  const { unmount } = render(<PreMeeting contact={soon} data={data} now={now} {...props()} />);
  expect(screen.getByText(/יום הולדת 41/)).toBeTruthy();
  unmount();
  render(<PreMeeting contact={{ ...c, birthday: { month: 6, day: 1 } }} data={data} now={now} {...props()} />);
  expect(screen.queryByText(/יום הולדת/)).toBeNull();
});
test('quick log and back buttons work', () => {
  const p = props();
  render(<PreMeeting contact={c} data={data} now={now} {...p} />);
  fireEvent.click(screen.getByRole('button', { name: 'תיעוד מהיר' }));
  fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
  expect(p.onQuickLog).toHaveBeenCalledTimes(1);
  expect(p.onBack).toHaveBeenCalledTimes(1);
});
