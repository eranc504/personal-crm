import { render, screen, fireEvent } from '@testing-library/preact';
import { ContactCard } from './ContactCard';
import { contact, crm } from '../logic/fixtures';
import type { Contact } from '../types';

const c: Contact = contact('1', { name: 'דנה כהן', company: 'אלפא', title: 'סמנכ"לית', phones: ['050-123 4567'], emails: ['d@x.com'] });
const actions = () => ({
  addMeeting: vi.fn(), addFollowUp: vi.fn(), toggleFollowUp: vi.fn(), addPoint: vi.fn(), removeItem: vi.fn(), updateItem: vi.fn(),
  setEveryDays: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onBack: vi.fn(),
});

test('shows the essentials on the first screen', () => {
  const data = crm({
    meetings: [
      { id: 'm1', contactId: c.resourceName, at: '2026-01-05T10:00:00Z', kind: 'meeting', summary: 'פגישה ישנה', updatedAt: 'x' },
      { id: 'm2', contactId: c.resourceName, at: '2026-03-05T10:00:00Z', kind: 'call', summary: 'שיחה על התקציב', updatedAt: 'x' },
    ],
    points: [{ id: 'p', contactId: c.resourceName, category: 'hobbies', text: 'אוהבת גולף', updatedAt: 'x' },
      { id: 'p2', contactId: c.resourceName, category: 'family', text: 'שני ילדים', updatedAt: 'x' }],
    followUps: [{ id: 'f', contactId: c.resourceName, text: 'לשלוח הצעה', done: false, updatedAt: 'x' },
      { id: 'f2', contactId: c.resourceName, text: 'משימה שהושלמה', done: true, updatedAt: 'x' }],
  });
  render(<ContactCard contact={c} data={data} {...actions()} />);
  expect(screen.getByText('דנה כהן')).toBeTruthy();
  expect(screen.getByText('אלפא, סמנכ"לית')).toBeTruthy();
  expect(screen.getByText('שיחה על התקציב')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'תחביבים' })).toBeTruthy();
  expect(screen.getByText('אוהבת גולף')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'משפחה' })).toBeTruthy();
  expect(screen.getByText('לשלוח הצעה')).toBeTruthy();
  expect(screen.getByText('לשלוח הצעה').closest('li')!.querySelector('input')!.checked).toBe(false);
});
test('call, whatsapp and email links', () => {
  render(<ContactCard contact={c} data={crm()} {...actions()} />);
  expect(screen.getByRole('link', { name: 'חיוג' }).getAttribute('href')).toBe('tel:050-123 4567');
  expect(screen.getByRole('link', { name: 'וואטסאפ' }).getAttribute('href')).toBe('https://wa.me/972501234567');
  expect(screen.getByRole('link', { name: 'מייל' }).getAttribute('href')).toBe('mailto:d@x.com');
});
test('empty state when there are no meetings', () => {
  render(<ContactCard contact={c} data={crm()} {...actions()} />);
  expect(screen.getByText('עוד אין פגישות')).toBeTruthy();
});
test('ticking a follow-up and adding a point call the actions', () => {
  const a = actions();
  const data = crm({ followUps: [{ id: 'f', contactId: c.resourceName, text: 'לשלוח הצעה', done: false, updatedAt: 'x' }] });
  render(<ContactCard contact={c} data={data} {...a} />);
  fireEvent.click(screen.getByText('לשלוח הצעה').closest('li')!.querySelector('input')!);
  expect(a.toggleFollowUp).toHaveBeenCalledWith('f');
  fireEvent.input(screen.getByLabelText('נקודה אישית חדשה'), { target: { value: 'אלרגית לאגוזים' } });
  fireEvent.click(screen.getByRole('button', { name: 'הוספת נקודה' }));
  expect(a.addPoint).toHaveBeenCalledWith({ contactId: c.resourceName, category: 'general', text: 'אלרגית לאגוזים' });
});
test('saving a meeting passes contact id and summary', () => {
  const a = actions();
  render(<ContactCard contact={c} data={crm()} {...a} />);
  fireEvent.click(screen.getByRole('button', { name: 'פגישה חדשה' }));
  fireEvent.input(screen.getByLabelText('סיכום'), { target: { value: 'סיכמנו מחיר' } });
  fireEvent.click(screen.getByRole('button', { name: 'שמירת פגישה' }));
  expect(a.addMeeting).toHaveBeenCalledTimes(1);
  expect(a.addMeeting.mock.calls[0][0]).toMatchObject({ contactId: c.resourceName, summary: 'סיכמנו מחיר', kind: 'meeting' });
});

test('clearing the meeting date does not break saving (falls back to now)', () => {
  const a = actions();
  render(<ContactCard contact={c} data={crm()} {...a} />);
  fireEvent.click(screen.getByRole('button', { name: 'פגישה חדשה' }));
  fireEvent.input(screen.getByLabelText('תאריך'), { target: { value: '' } });
  fireEvent.input(screen.getByLabelText('סיכום'), { target: { value: 'x' } });
  fireEvent.click(screen.getByRole('button', { name: 'שמירת פגישה' }));
  expect(a.addMeeting).toHaveBeenCalledTimes(1);
  expect(Number.isNaN(new Date(a.addMeeting.mock.calls[0][0].at).getTime())).toBe(false);
});

test('birthday shows on the card; greeting link only when it is within a week', () => {
  const t = new Date(); t.setDate(t.getDate() + 1);
  const soon: Contact = { ...c, birthday: { month: t.getMonth() + 1, day: t.getDate(), year: 1980 } };
  const { unmount } = render(<ContactCard contact={soon} data={crm()} {...actions()} />);
  expect(screen.getByText(/יום הולדת/)).toBeTruthy();
  const link = screen.getByRole('link', { name: 'ברכה בוואטסאפ' });
  expect(link.getAttribute('href')!.startsWith('https://wa.me/972501234567?text=')).toBe(true);
  unmount();
  const far = new Date(); far.setDate(far.getDate() + 120);
  render(<ContactCard contact={{ ...c, birthday: { month: far.getMonth() + 1, day: far.getDate() } }} data={crm()} {...actions()} />);
  expect(screen.getByText(/יום הולדת/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'ברכה בוואטסאפ' })).toBeNull();
});
test('prep button calls onPrep', () => {
  const a = { ...actions(), onPrep: vi.fn() };
  render(<ContactCard contact={c} data={crm()} {...a} />);
  fireEvent.click(screen.getByRole('button', { name: 'הכנה לפגישה' }));
  expect(a.onPrep).toHaveBeenCalledTimes(1);
});
