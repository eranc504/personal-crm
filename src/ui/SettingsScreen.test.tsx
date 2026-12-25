import { render, screen, fireEvent } from '@testing-library/preact';
import { SettingsScreen } from './SettingsScreen';
import { crm, contact } from '../logic/fixtures';
import { DEFAULT_PREFS } from './prefs';

const base = () => ({
  status: 'ready' as const, lastSync: null, message: '', contacts: [], data: crm(),
  signIn: vi.fn(), signOut: vi.fn(), restoreItem: vi.fn(), setPrefs: vi.fn(), labels: [] as string[],
  prefs: { ...DEFAULT_PREFS },
});

test('font size can be increased and decreased within limits', () => {
  const p = base();
  render(<SettingsScreen {...p} />);
  fireEvent.click(screen.getByRole('button', { name: 'הגדלת כתב' }));
  expect(p.setPrefs).toHaveBeenCalledWith({ ...DEFAULT_PREFS, fontStep: 2 });
  fireEvent.click(screen.getByRole('button', { name: 'הקטנת כתב' }));
  expect(p.setPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, fontStep: 0 });
});
test('cannot go below the smallest or above the largest size', () => {
  const small = base(); small.prefs = { ...DEFAULT_PREFS, fontStep: 0 };
  const { unmount } = render(<SettingsScreen {...small} />);
  expect((screen.getByRole('button', { name: 'הקטנת כתב' }) as HTMLButtonElement).disabled).toBe(true);
  unmount();
  const big = base(); big.prefs = { ...DEFAULT_PREFS, fontStep: 4 };
  render(<SettingsScreen {...big} />);
  expect((screen.getByRole('button', { name: 'הגדלת כתב' }) as HTMLButtonElement).disabled).toBe(true);
});
test('theme choice: light, dark or follow the device', () => {
  const p = base();
  render(<SettingsScreen {...p} />);
  expect(screen.getByRole('radio', { name: 'לפי המכשיר' }).getAttribute('aria-checked')).toBe('true');
  fireEvent.click(screen.getByRole('radio', { name: 'כהה' }));
  expect(p.setPrefs).toHaveBeenCalledWith({ ...DEFAULT_PREFS, theme: 'dark' });
  fireEvent.click(screen.getByRole('radio', { name: 'בהיר' }));
  expect(p.setPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, theme: 'light' });
});

const labelSetup = () => {
  const p = base();
  p.contacts = [contact('1', { labels: ['לקוחות'] }), contact('2', { labels: ['לא בשימוש'] }), contact('3', { labels: ['לא בשימוש', 'לקוחות'] }), contact('4')] as any;
  p.labels = ['לקוחות', 'לא בשימוש', 'ריקה'];
  return p;
};
test('lists every label with its contact count, all checked by default', () => {
  render(<SettingsScreen {...labelSetup()} />);
  expect((screen.getByRole('checkbox', { name: /לקוחות/ }) as HTMLInputElement).checked).toBe(true);
  expect(screen.getByText('לקוחות').closest('label')!.textContent).toContain('2');
  expect(screen.getByText('ריקה').closest('label')!.textContent).toContain('0');
  expect((screen.getByRole('checkbox', { name: /ללא תגית/ }) as HTMLInputElement).checked).toBe(true);
});
test('unticking a label hides it, ticking again shows it', () => {
  const p = labelSetup();
  const { unmount } = render(<SettingsScreen {...p} />);
  fireEvent.click(screen.getByRole('checkbox', { name: /לא בשימוש/ }));
  expect(p.setPrefs).toHaveBeenCalledWith({ ...DEFAULT_PREFS, hiddenLabels: ['לא בשימוש'] });
  unmount();
  const q = labelSetup(); q.prefs = { ...DEFAULT_PREFS, hiddenLabels: ['לא בשימוש'] };
  render(<SettingsScreen {...q} />);
  expect((screen.getByRole('checkbox', { name: /לא בשימוש/ }) as HTMLInputElement).checked).toBe(false);
  fireEvent.click(screen.getByRole('checkbox', { name: /לא בשימוש/ }));
  expect(q.setPrefs).toHaveBeenCalledWith({ ...DEFAULT_PREFS, hiddenLabels: [] });
});
test('unlabeled contacts toggle, hide all and show all', () => {
  const p = labelSetup();
  render(<SettingsScreen {...p} />);
  fireEvent.click(screen.getByRole('checkbox', { name: /ללא תגית/ }));
  expect(p.setPrefs).toHaveBeenCalledWith({ ...DEFAULT_PREFS, hideUnlabeled: true });
  fireEvent.click(screen.getByRole('button', { name: 'הסתר הכול' }));
  expect(p.setPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, hiddenLabels: ['לקוחות', 'לא בשימוש', 'ריקה'], hideUnlabeled: true });
  fireEvent.click(screen.getByRole('button', { name: 'הצג הכול' }));
  expect(p.setPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_PREFS, hiddenLabels: [], hideUnlabeled: false });
});
test('shows how many contacts are hidden', () => {
  const p = labelSetup(); p.prefs = { ...DEFAULT_PREFS, hiddenLabels: ['לא בשימוש'] };
  render(<SettingsScreen {...p} />);
  expect(screen.getByText('מוסתרים כרגע: 1 מתוך 4')).toBeTruthy();
});

test('calendar can be connected and disconnected', () => {
  const connect = vi.fn(); const disconnect = vi.fn();
  const cal = { enabled: false, error: '', connect, disconnect };
  const { rerender } = render(<SettingsScreen {...base()} calendar={cal} />);
  fireEvent.click(screen.getByRole('button', { name: 'חיבור יומן Google' }));
  expect(connect).toHaveBeenCalledTimes(1);
  rerender(<SettingsScreen {...base()} calendar={{ ...cal, enabled: true }} />);
  fireEvent.click(screen.getByRole('button', { name: 'ניתוק היומן' }));
  expect(disconnect).toHaveBeenCalledTimes(1);
});
