import { render, screen, fireEvent, waitFor, cleanup, act } from '@testing-library/preact';
import { App } from './app';
import { cacheSet } from './store/localCache';
import { contact, crm } from './logic/fixtures';

const contacts = [contact('1', { name: 'דנה כהן' }), contact('2', { name: 'רון לוי' })];
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

beforeEach(async () => {
  sessionStorage.clear();
  localStorage.clear();
  history.pushState(null, '', '/');
  localStorage.setItem('crm.signedIn', '1');
  await cacheSet('contacts', contacts);
  await cacheSet('crm', crm({ followUps: [{ id: 'f', contactId: 'people/1', text: 'לשלוח הצעה', due: ymd(new Date()), done: false, updatedAt: 'x' }] }));
});
afterEach(cleanup);

const tab = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
/** The phone's back button. */
const phoneBack = async () => {
  await act(async () => {
    const done = new Promise((r) => window.addEventListener('popstate', r, { once: true }));
    history.back();
    await done;
  });
};
const onToday = () => screen.getByRole('heading', { name: 'היום' });
const onList = () => screen.getByPlaceholderText('חיפוש');
const onCard = (name: string) => screen.getByRole('heading', { name, level: 1 });
const start = async () => { render(<App />); await screen.findByText('לשלוח הצעה'); };

test('phone back goes from a card to the list, then to Today', async () => {
  await start();
  tab('אנשי קשר');
  fireEvent.click(screen.getByText('דנה כהן'));
  expect(onCard('דנה כהן')).toBeTruthy();
  await phoneBack();
  expect(onList()).toBeTruthy();
  await phoneBack();
  expect(onToday()).toBeTruthy();
});

test('phone back from editing returns to the card', async () => {
  await start();
  tab('אנשי קשר');
  fireEvent.click(screen.getByText('דנה כהן'));
  fireEvent.click(screen.getByRole('button', { name: 'עריכה' }));
  expect(screen.getByRole('heading', { name: 'עריכת איש קשר' })).toBeTruthy();
  await phoneBack();
  expect(onCard('דנה כהן')).toBeTruthy();
});

test('a card opened from Today goes back to Today, by phone or by the on-screen button', async () => {
  await start();
  fireEvent.click(screen.getByRole('button', { name: 'דנה כהן' }));
  await phoneBack();
  expect(onToday()).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'דנה כהן' }));
  fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
  await waitFor(onToday);
});

test('the on-screen back button does not pile up steps for the phone button', async () => {
  await start();
  tab('אנשי קשר');
  fireEvent.click(screen.getByText('דנה כהן'));
  fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
  await waitFor(onList);
  await phoneBack();
  expect(onToday()).toBeTruthy();
});

test('moving between tabs does not pile up steps', async () => {
  await start();
  tab('אנשי קשר');
  tab('הגדרות');
  tab('אנשי קשר');
  tab('הגדרות');
  await phoneBack();
  expect(onToday()).toBeTruthy();
});

test('a tab pressed deep inside a card opens that tab, and one step back is Today', async () => {
  await start();
  tab('אנשי קשר');
  fireEvent.click(screen.getByText('דנה כהן'));
  fireEvent.click(screen.getByRole('button', { name: 'עריכה' }));
  tab('הגדרות');
  await waitFor(() => screen.getByRole('heading', { name: 'הגדרות' }));
  await phoneBack();
  expect(onToday()).toBeTruthy();
});

test('quick log: back from the form returns to choosing a contact; saving lands on the card', async () => {
  await start();
  tab('תיעוד מהיר');
  fireEvent.click(screen.getByText('דנה כהן'));
  expect(screen.getByLabelText('סיכום')).toBeTruthy();
  await phoneBack();
  expect(screen.getByLabelText('חיפוש איש קשר')).toBeTruthy();
  fireEvent.click(screen.getByText('רון לוי'));
  fireEvent.input(screen.getByLabelText('סיכום'), { target: { value: 'סיכמנו' } });
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  expect(await screen.findByText('סיכמנו')).toBeTruthy();
  expect(onCard('רון לוי')).toBeTruthy();
  await phoneBack();
  expect(onToday()).toBeTruthy();
});

test('reloading the page keeps the same screen', async () => {
  await start();
  tab('אנשי קשר');
  fireEvent.click(screen.getByText('דנה כהן'));
  cleanup();
  render(<App />);
  await waitFor(() => onCard('דנה כהן'));
  await phoneBack();
  expect(onList()).toBeTruthy();
});

test('after renewing the Google connection the card is still open and its back button works', async () => {
  await start();
  tab('אנשי קשר');
  fireEvent.click(screen.getByText('דנה כהן'));
  cleanup();
  history.replaceState(null, '', '/'); // what coming back from Google leaves behind
  render(<App />);
  await waitFor(() => onCard('דנה כהן'));
  fireEvent.click(screen.getByRole('button', { name: 'חזרה' }));
  await waitFor(onList);
});

test('the list keeps its search when coming back from a card', async () => {
  await start();
  tab('אנשי קשר');
  fireEvent.input(onList(), { target: { value: 'רון' } });
  fireEvent.click(screen.getByText('רון לוי'));
  await phoneBack();
  expect((onList() as HTMLInputElement).value).toBe('רון');
  expect(screen.queryByText('דנה כהן')).toBeNull();
});

test('the icon shortcut opens quick log above Today', async () => {
  history.replaceState(null, '', '/?action=quick-log');
  render(<App />);
  await waitFor(() => screen.getByLabelText('חיפוש איש קשר'));
  expect(location.search).toBe('');
  await phoneBack();
  expect(onToday()).toBeTruthy();
});

test('reloading inside the quick log form brings the form back with its text', async () => {
  await start();
  tab('תיעוד מהיר');
  fireEvent.click(screen.getByText('דנה כהן'));
  fireEvent.input(screen.getByLabelText('סיכום'), { target: { value: 'באמצע משפט' } });
  cleanup();
  render(<App />);
  expect(((await screen.findByLabelText('סיכום')) as HTMLTextAreaElement).value).toBe('באמצע משפט');
});
test('renewing the Google connection right after a shortcut keeps quick log open', async () => {
  history.replaceState(null, '', '/?action=quick-log');
  render(<App />);
  await waitFor(() => screen.getByLabelText('חיפוש איש קשר'));
  cleanup();
  history.replaceState(null, '', '/');
  render(<App />);
  await waitFor(() => screen.getByLabelText('חיפוש איש קשר'));
  fireEvent.click(await screen.findByText('דנה כהן'));
  expect(screen.getByLabelText('סיכום')).toBeTruthy();
});
