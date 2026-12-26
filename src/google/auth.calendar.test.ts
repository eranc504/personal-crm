export {};
vi.mock('../config', () => ({ GOOGLE_CLIENT_ID: 'cid', SCOPES: 'scope-a scope-b', CALENDAR_SCOPE: 'cal' }));

function fakeGoogle(granted: string[]) {
  const scopes: string[] = [];
  (globalThis as any).google = { accounts: { oauth2: {
    hasGrantedAllScopes: (_r: any, ...s: string[]) => s.every((x) => granted.includes(x)),
    initTokenClient: (cfg: any) => { scopes.push(cfg.scope); return { requestAccessToken: () => cfg.callback({ access_token: 'tok' + scopes.length, expires_in: 3600 }) }; },
  } } };
  return scopes;
}
beforeEach(() => { vi.resetModules(); localStorage.clear(); });

test('the calendar scope is not requested until the user connects it', async () => {
  const scopes = fakeGoogle(['scope-a', 'scope-b']);
  const { getAccessToken } = await import('./auth');
  await getAccessToken();
  expect(scopes).toEqual(['scope-a scope-b']);
});
test('connecting asks for a new token with the calendar scope and remembers the choice', async () => {
  const scopes = fakeGoogle(['scope-a', 'scope-b', 'cal']);
  const { getAccessToken, connectCalendar, calendarEnabled, invalidateToken } = await import('./auth');
  await getAccessToken();
  await connectCalendar();
  expect(calendarEnabled()).toBe(true);
  invalidateToken();
  await getAccessToken({ interactive: false });
  expect(scopes).toEqual(['scope-a scope-b', 'scope-a scope-b cal', 'scope-a scope-b cal']);
});
test('declining the calendar leaves it off and the CRM token working', async () => {
  fakeGoogle(['scope-a', 'scope-b']);
  const { getAccessToken, connectCalendar, calendarEnabled } = await import('./auth');
  await expect(connectCalendar()).rejects.toThrow('לא אושרה גישה ליומן');
  expect(calendarEnabled()).toBe(false);
  expect(await getAccessToken({ interactive: false })).toBe('tok1');
});
test('sign out forgets the calendar connection', async () => {
  fakeGoogle(['scope-a', 'scope-b', 'cal']);
  const { connectCalendar, calendarEnabled, signOut } = await import('./auth');
  await connectCalendar();
  signOut();
  expect(calendarEnabled()).toBe(false);
});
