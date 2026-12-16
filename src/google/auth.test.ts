vi.mock('../config', () => ({ GOOGLE_CLIENT_ID: 'cid', SCOPES: 'scope-a scope-b' }));

function fakeGoogle(opts: { granted: boolean; autoReply: boolean }) {
  const requests: { prompt: string }[] = [];
  let created = 0;
  (globalThis as any).google = {
    accounts: { oauth2: {
      hasGrantedAllScopes: () => opts.granted,
      initTokenClient: (cfg: any) => { created++; return { requestAccessToken: (o: any) => {
        requests.push(o);
        if (opts.autoReply) cfg.callback({ access_token: 'tok', expires_in: '3600' });
      } }; },
    } },
  };
  return { requests, created: () => created };
}
beforeEach(() => { vi.resetModules(); localStorage.clear(); });

test('an interactive request is not swallowed by a pending silent one', async () => {
  const g = fakeGoogle({ granted: true, autoReply: false });
  const { getAccessToken } = await import('./auth');
  void getAccessToken({ interactive: false }).catch(() => {});
  void getAccessToken({ interactive: true }).catch(() => {});
  expect(g.created()).toBe(2);
  expect(g.requests.map((r) => r.prompt)).toEqual(['none', '']);
});
test('missing scope grants reject with AuthError', async () => {
  fakeGoogle({ granted: false, autoReply: true });
  const { getAccessToken } = await import('./auth');
  const { AuthError } = await import('./errors');
  await expect(getAccessToken({ interactive: true })).rejects.toBeInstanceOf(AuthError);
});
test('full grant resolves the token', async () => {
  fakeGoogle({ granted: true, autoReply: true });
  const { getAccessToken } = await import('./auth');
  expect(await getAccessToken({ interactive: true })).toBe('tok');
});
