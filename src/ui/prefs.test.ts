import { DEFAULT_PREFS, FONT_SCALES, applyPrefs, loadPrefs, savePrefs } from './prefs';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

test('defaults when nothing saved or saved junk', () => {
  expect(loadPrefs(mem())).toEqual(DEFAULT_PREFS);
  const s = mem(); s.setItem('crm.prefs', '{bad');
  expect(loadPrefs(s)).toEqual(DEFAULT_PREFS);
});
test('roundtrip and clamping of invalid values', () => {
  const s = mem();
  savePrefs({ theme: 'dark', fontStep: 3 }, s);
  expect(loadPrefs(s)).toEqual({ theme: 'dark', fontStep: 3 });
  s.setItem('crm.prefs', JSON.stringify({ theme: 'purple', fontStep: 99 }));
  expect(loadPrefs(s)).toEqual({ theme: 'system', fontStep: FONT_SCALES.length - 1 });
});
test('applyPrefs sets theme attribute and font scale variable', () => {
  const root = document.createElement('html');
  applyPrefs({ theme: 'dark', fontStep: 3 }, root);
  expect(root.dataset.theme).toBe('dark');
  expect(root.style.getPropertyValue('--font-scale')).toBe(String(FONT_SCALES[3]));
});
