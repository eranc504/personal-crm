export {};
vi.mock('../config', () => ({ GOOGLE_CLIENT_ID: 'cid', SCOPES: 's1 s2', CALENDAR_SCOPE: 'cal' }));
const popup = vi.fn();
beforeEach(() => {
  vi.resetModules(); localStorage.clear(); popup.mockReset(); history.replaceState(null, '', '/');
  (globalThis as any).google = { accounts: { oauth2: { hasGrantedAllScopes: () => true, revoke: vi.fn(),
    initTokenClient: (cfg: any) => ({ requestAccessToken: () => { popup(); cfg.callback({ access_token: 'tok', expires_in: 3600 }); } }) } } };
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ user: { emailAddress: 'me@x.com' } }))));
});
afterEach(() => vi.unstubAllGlobals());

test('reopening the app within the hour uses the saved token, with no request to Google', async () => {
  await (await import('./auth')).getAccessToken();
  vi.resetModules();
  expect(await (await import('./auth')).getAccessToken({ interactive: false })).toBe('tok');
  expect(popup).toHaveBeenCalledTimes(1);
});
test.each([JSON.stringify({ token: 'old', exp: 1, calendar: false }), '{oops'])('an expired or damaged saved token is not used: %s', async (saved) => {
  localStorage.setItem('crm.token', saved);
  expect(await (await import('./auth')).getAccessToken({ interactive: false })).toBe('tok');
});
test('signing in remembers the account for silent renewal; signing out forgets everything', async () => {
  const auth = await import('./auth');
  await auth.getAccessToken();
  await vi.waitFor(() => expect(localStorage.getItem('crm.hint')).toBe('me@x.com'));
  auth.signOut();
  for (const k of ['crm.token', 'crm.hint', 'crm.signedIn', 'crm.calendar']) expect(localStorage.getItem(k)).toBeNull();
});
test('a rejected token is dropped from the device', async () => {
  const auth = await import('./auth');
  await auth.getAccessToken();
  auth.invalidateToken();
  expect(localStorage.getItem('crm.token')).toBeNull();
});
test('a token brought back from Google at startup is used; one without the CRM scopes is not', async () => {
  const back = (scope: string) => {
    localStorage.setItem('crm.renew', JSON.stringify({ state: 'st', search: '', at: 1 }));
    history.replaceState(null, '', `/#access_token=fresh&expires_in=3600&scope=${scope}&state=st`);
  };
  back('s1%20s2');
  expect(await (await import('./auth')).getAccessToken({ interactive: false })).toBe('fresh');
  vi.resetModules(); localStorage.clear(); back('s1');
  expect(await (await import('./auth')).getAccessToken({ interactive: false })).toBe('tok');
});
