export type Theme = 'system' | 'light' | 'dark';
export interface Prefs { theme: Theme; fontStep: number; hiddenLabels: string[]; hideUnlabeled: boolean }

export const FONT_SCALES = [0.875, 1, 1.125, 1.25, 1.5];
export const DEFAULT_PREFS: Prefs = { theme: 'system', fontStep: 1, hiddenLabels: [], hideUnlabeled: false };
const KEY = 'crm.prefs';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function loadPrefs(store: Store = localStorage): Prefs {
  try {
    const raw = JSON.parse(store.getItem(KEY) ?? '{}');
    const theme: Theme = raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : 'system';
    const step = Number.isFinite(raw.fontStep) ? Math.round(raw.fontStep) : DEFAULT_PREFS.fontStep;
    const hiddenLabels: string[] = Array.isArray(raw.hiddenLabels) ? raw.hiddenLabels.filter((x: unknown) => typeof x === 'string') : [];
    return { theme, fontStep: Math.min(FONT_SCALES.length - 1, Math.max(0, step)), hiddenLabels, hideUnlabeled: raw.hideUnlabeled === true };
  } catch {
    return { ...DEFAULT_PREFS, hiddenLabels: [] };
  }
}

export function savePrefs(p: Prefs, store: Store = localStorage) {
  store.setItem(KEY, JSON.stringify(p));
}

export function applyPrefs(p: Prefs, root: HTMLElement = document.documentElement) {
  root.dataset.theme = p.theme;
  root.style.setProperty('--font-scale', String(FONT_SCALES[p.fontStep]));
  const dark = p.theme === 'dark' || (p.theme === 'system' && typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#0d1117' : '#f7f4ee');
}
