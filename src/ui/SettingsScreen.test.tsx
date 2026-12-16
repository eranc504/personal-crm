import { render, screen, fireEvent } from '@testing-library/preact';
import { SettingsScreen } from './SettingsScreen';
import { crm } from '../logic/fixtures';

const base = () => ({
  status: 'ready' as const, lastSync: null, message: '', contacts: [], data: crm(),
  signIn: vi.fn(), signOut: vi.fn(), restoreItem: vi.fn(), setPrefs: vi.fn(),
  prefs: { theme: 'system' as const, fontStep: 1 },
});

test('font size can be increased and decreased within limits', () => {
  const p = base();
  render(<SettingsScreen {...p} />);
  fireEvent.click(screen.getByRole('button', { name: 'הגדלת כתב' }));
  expect(p.setPrefs).toHaveBeenCalledWith({ theme: 'system', fontStep: 2 });
  fireEvent.click(screen.getByRole('button', { name: 'הקטנת כתב' }));
  expect(p.setPrefs).toHaveBeenLastCalledWith({ theme: 'system', fontStep: 0 });
});
test('cannot go below the smallest or above the largest size', () => {
  const small = base(); small.prefs = { theme: 'system', fontStep: 0 };
  const { unmount } = render(<SettingsScreen {...small} />);
  expect((screen.getByRole('button', { name: 'הקטנת כתב' }) as HTMLButtonElement).disabled).toBe(true);
  unmount();
  const big = base(); big.prefs = { theme: 'system', fontStep: 4 };
  render(<SettingsScreen {...big} />);
  expect((screen.getByRole('button', { name: 'הגדלת כתב' }) as HTMLButtonElement).disabled).toBe(true);
});
test('theme choice: light, dark or follow the device', () => {
  const p = base();
  render(<SettingsScreen {...p} />);
  expect(screen.getByRole('radio', { name: 'לפי המכשיר' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(screen.getByRole('radio', { name: 'כהה' }));
  expect(p.setPrefs).toHaveBeenCalledWith({ theme: 'dark', fontStep: 1 });
  fireEvent.click(screen.getByRole('radio', { name: 'בהיר' }));
  expect(p.setPrefs).toHaveBeenLastCalledWith({ theme: 'light', fontStep: 1 });
});
