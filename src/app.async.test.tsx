import { render, screen, fireEvent, waitFor, act } from '@testing-library/preact';
import { App } from './app';
import { contact } from './logic/fixtures';

const dana = contact('1', { name: 'דנה כהן', phones: ['050-1112222'] });
let finishSave: () => void = () => {};

vi.mock('./google/auth', () => ({
  getAccessToken: async () => 'token', hasSignedInBefore: () => true, invalidateToken: () => {}, signOut: () => {},
  calendarEnabled: () => false, connectCalendar: async () => 'token', disconnectCalendar: () => {},
}));
vi.mock('./google/driveStore', async () => {
  const { emptyCrmData } = await import('./logic/crmData');
  return { loadCrmData: async () => ({ data: emptyCrmData(), fileId: 'f' }), saveCrmData: async () => 'f' };
});
vi.mock('./google/people', () => ({
  listContacts: async () => [dana], listLabels: async () => [], setLabels: async () => {},
  updateContact: (_t: string, c: unknown) => new Promise((r) => { finishSave = () => r(c); }),
}));

test('a save that ends after the user moved on does not change the screen', async () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'אנשי קשר' }));
  fireEvent.click(await screen.findByText('דנה כהן'));
  fireEvent.click(screen.getByRole('button', { name: 'עריכה' }));
  fireEvent.click(screen.getByRole('button', { name: 'שמירה' }));
  fireEvent.click(screen.getByRole('button', { name: 'הגדרות' }));
  await waitFor(() => screen.getByRole('heading', { name: 'הגדרות' }));
  await act(async () => { finishSave(); await new Promise((r) => setTimeout(r, 100)); });
  expect(screen.getByRole('heading', { name: 'הגדרות' })).toBeTruthy();
});
