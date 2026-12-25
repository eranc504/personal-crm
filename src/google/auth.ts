import { CALENDAR_SCOPE, GOOGLE_CLIENT_ID, SCOPES } from '../config';
import { AuthError } from './errors';

declare const google: any;

const FLAG = 'crm.signedIn';
const CAL_FLAG = 'crm.calendar';
let cached: { token: string; exp: number; calendar: boolean } | null = null;
// Silent and interactive requests must not share a promise: a tap needs its own popup.
const inflight: { silent: Promise<string> | null; interactive: Promise<string> | null } = { silent: null, interactive: null };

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

export function invalidateToken() { cached = null; }

export function signOut() {
  if (cached) google?.accounts?.oauth2?.revoke?.(cached.token, () => {});
  cached = null;
  localStorage.removeItem(FLAG);
  disconnectCalendar();
}

export function getAccessToken(opts: { interactive: boolean } = { interactive: true }): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return Promise.resolve(cached.token);
  const slot = opts.interactive ? 'interactive' : 'silent';
  if (inflight[slot]) return inflight[slot]!;
  const p = requestToken(opts.interactive, calendarEnabled()).finally(() => { inflight[slot] = null; });
  inflight[slot] = p;
  return p;
}

function requestToken(interactive: boolean, calendar: boolean): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    if (!GOOGLE_CLIENT_ID) return reject(new AuthError('חסר Client ID של גוגל (src/config.ts)'));
    if (typeof google === 'undefined') return reject(new AuthError('שירות ההתחברות של גוגל לא נטען'));
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: calendar ? `${SCOPES} ${CALENDAR_SCOPE}` : SCOPES,
      callback: (r: any) => {
        if (r.error) return reject(new AuthError(r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES.split(' '))) {
          return reject(new AuthError('חסרות הרשאות: יש לאשר גישה לאנשי קשר ולדרייב'));
        }
        cached = { token: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000, calendar: calendar && google.accounts.oauth2.hasGrantedAllScopes(r, CALENDAR_SCOPE) };
        localStorage.setItem(FLAG, '1');
        resolve(r.access_token);
      },
      error_callback: (e: any) => reject(new AuthError(e?.type ?? 'auth_error')),
    });
    client.requestAccessToken({ prompt: interactive ? '' : 'none' });
  });
}
