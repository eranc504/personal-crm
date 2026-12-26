import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/preact';
import { QuickLog } from './QuickLog';
import { QuickAdd } from './QuickAdd';
import { ContactForm } from './ContactForm';
import { ContactCard } from './ContactCard';
import { contact, crm } from '../logic/fixtures';
import type { Contact } from '../types';

const dana = contact('1', { name: 'דנה כהן', phones: ['050-1112222'] });
const ron = contact('2', { name: 'רון לוי' });
const RESTORED = 'שוחזר טקסט שלא נשמר';

const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string) => fireEvent.input(field(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const quickLog = (c: Contact, extra = {}) => {
  const p = { contacts: [dana, ron], data: crm(), preselected: c, addMeeting: vi.fn(), addFollowUp: vi.fn(), onDone: vi.fn(), onCancel: vi.fn(), ...extra };
  render(<QuickLog {...p} />);
  return p;
};
const card = (c: Contact = dana) => {
  const a = {
    addMeeting: vi.fn(), addFollowUp: vi.fn(), toggleFollowUp: vi.fn(), addPoint: vi.fn(), removeItem: vi.fn(), updateItem: vi.fn(),
    setEveryDays: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onBack: vi.fn(),
  };
  render(<ContactCard contact={c} data={crm()} {...a} />);
  return a;
};

beforeEach(() => localStorage.clear());

test('quick log text survives leaving the screen, and the user is told', () => {
  quickLog(dana);
  expect(screen.queryByText(RESTORED)).toBeNull();
  type('סיכום', 'ביקשה הצעה');
  type('משימת המשך', 'לשלוח');
  cleanup();
  quickLog(dana);
  expect(field('סיכום').value).toBe('ביקשה הצעה');
  expect(field('משימת המשך').value).toBe('לשלוח');
  expect(screen.getByText(RESTORED)).toBeTruthy();
});
test('quick log text of one contact never shows up for another', () => {
  quickLog(dana);
  type('סיכום', 'ביקשה הצעה');
  cleanup();
  quickLog(ron);
  expect(field('סיכום').value).toBe('');
});
test('saving a quick log leaves nothing behind', () => {
  quickLog(dana);
  type('סיכום', 'ביקשה הצעה');
  press('שמירה');
  cleanup();
  quickLog(dana);
  expect(field('סיכום').value).toBe('');
});
test('restored text can be cleared', () => {
  quickLog(dana);
  type('סיכום', 'ישן');
  cleanup();
  quickLog(dana);
  press('ניקוי הטקסט');
  expect(field('סיכום').value).toBe('');
  cleanup();
  quickLog(dana);
  expect(field('סיכום').value).toBe('');
  expect(screen.queryByText(RESTORED)).toBeNull();
});
test('deleting everything that was typed leaves no draft', () => {
  quickLog(dana);
  type('סיכום', 'א');
  type('סיכום', '');
  cleanup();
  quickLog(dana);
  expect(screen.queryByText(RESTORED)).toBeNull();
});

test('a half-written meeting opens again on the card; cancel throws it away', () => {
  card();
  press('פגישה חדשה');
  type('סיכום', 'סיכמנו מחיר');
  cleanup();
  card();
  expect(field('סיכום').value).toBe('סיכמנו מחיר');
  press('ביטול');
  cleanup();
  card();
  expect(screen.queryByLabelText('סיכום')).toBeNull();
});
test('a half-written task and personal point stay on the card until added', () => {
  card();
  type('משימה חדשה', 'להתקשר');
  type('נקודה אישית חדשה', 'אוהבת גולף');
  cleanup();
  const a = card();
  expect(field('נקודה אישית חדשה').value).toBe('אוהבת גולף');
  press('הוספת משימה');
  expect(a.addFollowUp).toHaveBeenCalledWith({ contactId: 'people/1', text: 'להתקשר', due: undefined });
  expect(field('משימה חדשה').value).toBe('');
  cleanup();
  card();
  expect(field('משימה חדשה').value).toBe('');
});

test('contact edits survive leaving; cancel throws them away', () => {
  const form = (c = dana) => render(<ContactForm contact={c} allLabels={[]} onSave={async () => {}} onCancel={() => {}} />);
  form();
  type('חברה', 'אלפא');
  cleanup();
  form();
  expect(field('חברה').value).toBe('אלפא');
  press('ביטול');
  cleanup();
  form();
  expect(field('חברה').value).toBe('');
});
test('old edits are dropped when the contact has changed in Google since', () => {
  const form = (c: Contact) => render(<ContactForm contact={c} allLabels={[]} onSave={async () => {}} onCancel={() => {}} />);
  form(dana);
  type('חברה', 'אלפא');
  cleanup();
  form({ ...dana, etag: 'newer', company: 'בטא' });
  expect(field('חברה').value).toBe('בטא');
});
test('saved contact edits leave nothing behind; a failed save keeps them', async () => {
  const onSave = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  const form = () => render(<ContactForm contact={dana} allLabels={[]} onSave={onSave} onCancel={() => {}} />);
  form();
  type('חברה', 'אלפא');
  press('שמירה');
  await screen.findByText('השמירה נכשלה, נסה שוב');
  cleanup();
  form();
  expect(field('חברה').value).toBe('אלפא');
  press('שמירה');
  await waitFor(() => expect(onSave).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(Object.keys(localStorage)).toHaveLength(0));
});

test('a new contact that was not saved survives leaving; cancel throws it away', () => {
  const add = () => render(<QuickAdd existing={[]} onSave={vi.fn()} onDone={() => {}} />);
  add();
  type('שם', 'שרה');
  type('טלפון', '052');
  cleanup();
  add();
  expect(field('שם').value).toBe('שרה');
  expect(field('טלפון').value).toBe('052');
  press('ביטול');
  cleanup();
  add();
  expect(field('שם').value).toBe('');
});

test('a contact that changes in Google while the form is open: only what the user typed is saved', async () => {
  const onSave = vi.fn(async (_c: Contact) => {});
  const form = (c: Contact) => <ContactForm contact={c} allLabels={[]} onSave={onSave} onCancel={() => {}} />;
  const { rerender } = render(form(dana));
  type('חברה', 'אלפא');
  rerender(form({ ...dana, etag: 'newer', phones: ['052-9998888'], company: 'בטא' }));
  await waitFor(() => expect(field('טלפונים (מופרדים בפסיק)').value).toBe('052-9998888'));
  expect(field('חברה').value).toBe('אלפא');
  press('שמירה');
  await waitFor(() => expect(onSave).toHaveBeenCalled());
  expect(onSave.mock.calls[0][0]).toMatchObject({ etag: 'newer', phones: ['052-9998888'], company: 'אלפא' });
});

describe('the date of a log', () => {
  const day = (n: number) => vi.setSystemTime(new Date(2026, 11, n, 10, 0));
  const savedDay = (p: { addMeeting: ReturnType<typeof vi.fn> }) => new Date(p.addMeeting.mock.calls[0][0].at).getDate();
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); day(20); });
  afterEach(() => { vi.useRealTimers(); });

  test('choosing only the kind keeps no old date', () => {
    quickLog(dana);
    fireEvent.click(screen.getByRole('radio', { name: 'פגישה' }));
    cleanup();
    day(26);
    const p = quickLog(dana);
    expect(screen.queryByText(RESTORED)).toBeNull();
    type('סיכום', 'חדש');
    press('שמירה');
    expect(savedDay(p)).toBe(26);
  });
  test('restored text keeps the day it was written, and says which day', () => {
    quickLog(dana);
    type('סיכום', 'שיחה מאותו יום');
    cleanup();
    day(26);
    const p = quickLog(dana);
    expect(screen.getByText(/מתאריך 20\.12\.2026/)).toBeTruthy();
    press('שמירה');
    expect(savedDay(p)).toBe(20);
  });
  test('deleting restored text by hand starts from today', () => {
    quickLog(dana);
    type('סיכום', 'ישן');
    cleanup();
    day(26);
    const p = quickLog(dana);
    type('סיכום', '');
    type('סיכום', 'חדש');
    press('שמירה');
    expect(savedDay(p)).toBe(26);
  });
});
