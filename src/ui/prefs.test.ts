import { DEFAULT_PREFS, FONT_SCALES, applyPrefs, loadPrefs, savePrefs } from './prefs';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

test('defaults when nothing saved or saved junk', () => {
  expect(loadPrefs(mem())).toEqual(DEFAULT_PREFS);
  const s = mem(); s.setItem('crm.prefs', '{bad');
  expect(loadPrefs(s)).toEqual(DEFAULT_PREFS);
});
test('roundtrip and clamping of invalid values', () => {
  const s = mem();
  const saved = { theme: 'dark' as const, fontStep: 3, hiddenLabels: ['לא בשימוש'], hideUnlabeled: true };
  savePrefs(saved, s);
  expect(loadPrefs(s)).toEqual(saved);
  s.setItem('crm.prefs', JSON.stringify({ theme: 'purple', fontStep: 99 }));
  expect(loadPrefs(s)).toEqual({ ...DEFAULT_PREFS, fontStep: FONT_SCALES.length - 1 });
});
test('applyPrefs sets theme attribute and font scale variable', () => {
  const root = document.createElement('html');
  applyPrefs({ ...DEFAULT_PREFS, theme: 'dark', fontStep: 3 }, root);
  expect(root.dataset.theme).toBe('dark');
  expect(root.style.getPropertyValue('--font-scale')).toBe(String(FONT_SCALES[3]));
});

test('label visibility prefs are validated', () => {
  const s = mem();
  s.setItem('crm.prefs', JSON.stringify({ hiddenLabels: ['a', 5, null, 'b'], hideUnlabeled: 'yes' }));
  expect(loadPrefs(s)).toMatchObject({ hiddenLabels: ['a', 'b'], hideUnlabeled: false });
  s.setItem('crm.prefs', JSON.stringify({ hiddenLabels: 'oops' }));
  expect(loadPrefs(s).hiddenLabels).toEqual([]);
});
