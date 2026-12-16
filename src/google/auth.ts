import { GOOGLE_CLIENT_ID, SCOPES } from '../config';

declare const google: any;

const FLAG = 'crm.signedIn';
let cached: { token: string; exp: number } | null = null;
let inflight: Promise<string> | null = null;

export const hasSignedInBefore = () => localStorage.getItem(FLAG) === '1';

export function invalidateToken() { cached = null; }

export function signOut() {
  if (cached) google?.accounts?.oauth2?.revoke?.(cached.token, () => {});
  cached = null;
  localStorage.removeItem(FLAG);
}

export function getAccessToken(opts: { interactive: boolean } = { interactive: true }): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return Promise.resolve(cached.token);
  if (inflight) return inflight;
  inflight = new Promise<string>((resolve, reject) => {
    if (!GOOGLE_CLIENT_ID) return reject(new Error('חסר Client ID של גוגל (src/config.ts)'));
    if (typeof google === 'undefined') return reject(new Error('שירות ההתחברות של גוגל לא נטען'));
    const client = google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_CLIENT_ID,
      scope: SCOPES,
      callback: (r: any) => {
        if (r.error) return reject(new Error(r.error));
        cached = { token: r.access_token, exp: Date.now() + Number(r.expires_in) * 1000 };
        localStorage.setItem(FLAG, '1');
        resolve(r.access_token);
      },
      error_callback: (e: any) => reject(new Error(e?.type ?? 'auth_error')),
    });
    client.requestAccessToken({ prompt: opts.interactive ? '' : 'none' });
  }).finally(() => { inflight = null; });
  return inflight;
}
