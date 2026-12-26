import { CALENDAR_SCOPE, GOOGLE_CLIENT_ID, SCOPES } from '../config';
import { AuthError } from './errors';
import { fetchJson } from './fetchJson';
import { accountHint, allowRenew, consumeRedirect, forgetAccount, rememberAccount, renewByRedirect } from './redirect';

declare const google: any;

const FLAG = 'crm.signedIn';
const CAL_FLAG = 'crm.calendar';
const TOKEN = 'crm.token';
interface Cached { token: string; exp: number; calendar: boolean }
let cached: Cached | null = startupToken();
// Silent and interactive requests must not share a promise: a tap needs its own popup.
const inflight: { silent: Promise<string> | null; interactive: Promise<string> | null } = { silent: null, interactive: null };

function keep(c: Cached): Cached {
  localStorage.setItem(TOKEN, JSON.stringify(c));
  return c;
}

/** The token Google just sent back, or the one saved on this device. It lives one hour at most. */
function startupToken(): Cached | null {
  const r = consumeRedirect();
  if (r && SCOPES.split(' ').every((s) => r.scopes.includes(s))) {
    return keep({ token: r.token, exp: Date.now() + r.expiresIn * 1000, calendar: r.scopes.includes(CALENDAR_SCOPE) });
  }
  try {
    const c = JSON.parse(localStorage.getItem(TOKEN) ?? 'null') as Cached | null;
    return c && typeof c.token === 'string' && c.exp > Date.now() ? c : null;
  } catch { return null; }
}

/** Silent renewal must name the account, or Google asks which one to use. */
async function learnAccount(token: string) {
  try {
    const r = (await fetchJson('https://www.googleapis.com/drive/v3/about?fields=user(emailAddress)', {}, token)) as { user?: { emailAddress?: string } };
    if (r.user?.emailAddress && cached?.token === token) rememberAccount(r.user.emailAddress);
  } catch { /* Not critical: the reconnect button still works. */ }
}

const scopesFor = (calendar: boolean) => (calendar ? `${SCOPES} ${CALENDAR_SCOPE}` : SCOPES);

export const hasSignedInBefore = () => localStorage.getItem(FLAG) === '1';

export const calendarEnabled = () => localStorage.getItem(CAL_FLAG) === '1';
export function disconnectCalendar() { localStorage.removeItem(CAL_FLAG); }

/** Must run from a tap: opens Google's consent for reading the calendar, on top of the CRM scopes. */
export async function connectCalendar(): Promise<string> {
  const token = await requestToken(true, true);
  if (!cached?.calendar) throw new AuthError('לא אושרה גישה ליומן');
  localStorage.setItem(CAL_FLAG, '1');
  return token;
}

export function invalidateToken() { cached = null; localStorage.removeItem(TOKEN); }

export function signOut() {
  if (cached) google?.accounts?.oauth2?.revoke?.(cached.token, () => {});
  invalidateToken();
  forgetAccount();
  localStorage.removeItem(FLAG);
  disconnectCalendar();
}

export function getAccessToken(opts: { interactive: boolean } = { interactive: true }): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return Promise.resolve(cached.token);
  const slot = opts.interactive ? 'interactive' : 'silent';
  if (inflight[slot]) return inflight[slot]!;
  const p = (opts.interactive || !accountHint() ? requestToken(opts.interactive, calendarEnabled()) : renewSilently()).finally(() => { inflight[slot] = null; });
  inflight[slot] = p;
  return p;
}

async function renewSilently(): Promise<string> {
  const calendar = calendarEnabled();
  // On its way to Google: the page reloads with a new token. If that never happens, ask the user to reconnect.
  if (await renewByRedirect(scopesFor(calendar))) {
    return new Promise<string>((_, reject) => setTimeout(() => reject(new AuthError('החידוש מול גוגל לא הושלם')), 10_000));
  }
  return requestToken(false, calendar);
}

function requestToken(interactive: boolean, calendar: boolean): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    if (!GOOGLE_CLIENT_ID) return reject(new AuthError('חסר Client ID של גוגל (src/config.ts)'));
    if (typeof google === 'undefined') return reject(new AuthError('שירות ההתחברות של גוגל לא נטען'));
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: scopesFor(calendar),
      callback: (r: any) => {
        if (r.error) return reject(new AuthError(r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES.split(' '))) {
          return reject(new AuthError('חסרות הרשאות: יש לאשר גישה לאנשי קשר ולדרייב'));
        }
        cached = keep({ token: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000, calendar: calendar && google.accounts.oauth2.hasGrantedAllScopes(r, CALENDAR_SCOPE) });
        if (interactive) allowRenew();
        if (interactive || !accountHint()) void learnAccount(r.access_token);
        localStorage.setItem(FLAG, '1');
        resolve(r.access_token);
      },
      error_callback: (e: any) => reject(new AuthError(e?.type ?? 'auth_error')),
    });
    client.requestAccessToken({ prompt: interactive ? '' : 'none' });
  });
}
