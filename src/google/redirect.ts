import { GOOGLE_CLIENT_ID } from '../config';

/**
 * Renews the Google token without a tap. A popup needs a tap and is blocked when the app opens,
 * so the app visits Google with prompt=none and comes straight back with a new token.
 */
const HINT = 'crm.hint';
const PENDING = 'crm.renew';
const BLOCKED = 'crm.renewBlocked';
const MIN_GAP = 2 * 60_000;

interface Pending { state: string; search: string; at: number }
export interface Granted { token: string; expiresIn: number; scopes: string[] }

export const accountHint = () => localStorage.getItem(HINT);
export function rememberAccount(email: string) { localStorage.setItem(HINT, email); }
/** After a real sign-in the silent way may be used again. */
export function allowRenew() { localStorage.removeItem(BLOCKED); localStorage.removeItem(PENDING); }
export function forgetAccount() { localStorage.removeItem(HINT); allowRenew(); }

export function buildRenewUrl(scope: string, hint: string, state: string): string {
  const q = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: location.origin + import.meta.env.BASE_URL,
    response_type: 'token', scope, prompt: 'none', login_hint: hint, state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

const readPending = (): Pending | null => {
  try { return JSON.parse(localStorage.getItem(PENDING) ?? 'null'); } catch { return null; }
};

/** Reads Google's reply from the address, if there is one, and cleans the address. */
export function consumeRedirect(): Granted | null {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.has('access_token') && !p.has('error')) return null;
  const pending = readPending();
  const ours = !!pending?.state && p.get('state') === pending.state;
  history.replaceState(null, '', location.pathname + (ours ? pending!.search : location.search));
  if (!ours) return null;
  const token = p.get('access_token');
  if (!token) { localStorage.setItem(BLOCKED, '1'); return null; }
  // Keep the time, so a token that keeps being rejected cannot cause a loop.
  localStorage.setItem(PENDING, JSON.stringify({ ...pending, state: '', search: '' }));
  return { token, expiresIn: Number(p.get('expires_in')) || 3600, scopes: (p.get('scope') ?? '').split(' ') };
}

/** Text typed and not yet saved would be lost by leaving the page. `data-kept` fields are stored on the device. */
export const typing = () => [...document.querySelectorAll<HTMLInputElement>('input:not([type=checkbox]):not([type=radio]), textarea')]
  .some((e) => e === document.activeElement || (e.type !== 'number' && !('kept' in e.dataset) && e.value !== ''));

async function reachable(): Promise<boolean> {
  try {
    await fetch('https://accounts.google.com/gsi/client', { mode: 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(3000) });
    return true;
  } catch { return false; }
}

const real = { now: () => Date.now(), online: () => navigator.onLine, busy: typing, reachable, go: (url: string) => location.replace(url) };

/** Returns true when the page is on its way to Google. */
export async function renewByRedirect(scope: string, d: typeof real = real): Promise<boolean> {
  const hint = accountHint();
  const last = readPending()?.at ?? 0;
  if (!hint || localStorage.getItem(BLOCKED) || d.now() - last < MIN_GAP || !d.online() || d.busy()) return false;
  if (!(await d.reachable()) || d.busy()) return false;
  const pending: Pending = { state: crypto.randomUUID(), search: location.search, at: d.now() };
  localStorage.setItem(PENDING, JSON.stringify(pending));
  d.go(buildRenewUrl(scope, hint, pending.state));
  return true;
}
