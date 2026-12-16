import { GOOGLE_CLIENT_ID, SCOPES } from '../config';
import { AuthError } from './errors';

declare const google: any;

const FLAG = 'crm.signedIn';
let cached: { token: string; exp: number } | null = null;
// Silent and interactive requests must not share a promise: a tap needs its own popup.
const inflight: { silent: Promise<string> | null; interactive: Promise<string> | null } = { silent: null, interactive: null };

export const hasSignedInBefore = () => localStorage.getItem(FLAG) === '1';

export function invalidateToken() { cached = null; }

export function signOut() {
  if (cached) google?.accounts?.oauth2?.revoke?.(cached.token, () => {});
  cached = null;
  localStorage.removeItem(FLAG);
}

export function getAccessToken(opts: { interactive: boolean } = { interactive: true }): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return Promise.resolve(cached.token);
  const slot = opts.interactive ? 'interactive' : 'silent';
  if (inflight[slot]) return inflight[slot]!;
  const p = new Promise<string>((resolve, reject) => {
    if (!GOOGLE_CLIENT_ID) return reject(new AuthError('חסר Client ID של גוגל (src/config.ts)'));
    if (typeof google === 'undefined') return reject(new AuthError('שירות ההתחברות של גוגל לא נטען'));
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPES,
      callback: (r: any) => {
        if (r.error) return reject(new AuthError(r.error));
        if (!google.accounts.oauth2.hasGrantedAllScopes(r, ...SCOPES.split(' '))) {
          return reject(new AuthError('חסרות הרשאות: יש לאשר גישה לאנשי קשר ולדרייב'));
        }
        cached = { token: r.access_token, exp: Date.now() + (Number(r.expires_in) || 3600) * 1000 };
        localStorage.setItem(FLAG, '1');
        resolve(r.access_token);
      },
      error_callback: (e: any) => reject(new AuthError(e?.type ?? 'auth_error')),
    });
    client.requestAccessToken({ prompt: opts.interactive ? '' : 'none' });
  }).finally(() => { inflight[slot] = null; });
  inflight[slot] = p;
  return p;
}
