import { buildRenewUrl, consumeRedirect, renewByRedirect, typing } from './redirect';

const T = 1_800_000_000_000;
const deps = (over = {}) => ({ now: () => T, online: () => true, busy: () => false, reachable: async () => true, go: vi.fn(), ...over });
beforeEach(() => { localStorage.clear(); history.replaceState(null, '', '/'); localStorage.setItem('crm.hint', 'me@x.com'); });

const start = async (over = {}, scope = 's1 s2') => { const d = deps(over); const ok = await renewByRedirect(scope, d); return { ok, d }; };
const stateOf = (url: string) => new URL(url).searchParams.get('state')!;

test('the renew address is silent, names the account and carries the scopes', () => {
  const u = new URL(buildRenewUrl('s1 s2', 'me@x.com', 'st'));
  expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
  expect(Object.fromEntries(u.searchParams)).toMatchObject({ prompt: 'none', login_hint: 'me@x.com', response_type: 'token', scope: 's1 s2', state: 'st' });
});
test('a good reply returns the token, cleans the address and restores the shortcut', async () => {
  history.replaceState(null, '', '/?action=quick-log');
  const { ok, d } = await start();
  expect(ok).toBe(true);
  const st = stateOf(d.go.mock.calls[0][0]);
  history.replaceState(null, '', `/#access_token=tok&expires_in=3599&scope=s1%20s2&state=${st}`);
  expect(consumeRedirect()).toEqual({ token: 'tok', expiresIn: 3599, scopes: ['s1', 's2'] });
  expect(location.hash).toBe('');
  expect(location.search).toBe('?action=quick-log');
});
test('a token with the wrong state is refused', async () => {
  await start();
  history.replaceState(null, '', '/#access_token=evil&expires_in=3599&scope=s1&state=other');
  expect(consumeRedirect()).toBeNull();
  expect(location.hash).toBe('');
});
test('an unsolicited token is refused', () => {
  history.replaceState(null, '', '/#access_token=evil&scope=s1&state=');
  expect(consumeRedirect()).toBeNull();
});
test('after Google refuses, it does not try again until the user signs in', async () => {
  const { d } = await start();
  history.replaceState(null, '', `/#error=interaction_required&state=${stateOf(d.go.mock.calls[0][0])}`);
  expect(consumeRedirect()).toBeNull();
  expect((await start({ now: () => T + 3_600_000 })).ok).toBe(false);
});
test('no loop: a second try right after the first is refused, a later one is allowed', async () => {
  await start();
  expect((await start()).ok).toBe(false);
  expect((await start({ now: () => T + 3 * 60_000 })).ok).toBe(true);
});
test('never leaves the page offline, while typing, when Google is unreachable or the account is unknown', async () => {
  expect((await start({ online: () => false })).ok).toBe(false);
  expect((await start({ busy: () => true })).ok).toBe(false);
  expect((await start({ reachable: async () => false })).ok).toBe(false);
  localStorage.removeItem('crm.hint');
  expect((await start()).ok).toBe(false);
});
test('typing that starts during the check also stops it', async () => {
  let n = 0;
  expect((await start({ busy: () => n++ > 0 })).ok).toBe(false);
});
test('no loop when a fresh token keeps being rejected', async () => {
  const { d } = await start();
  history.replaceState(null, '', `/#access_token=t&scope=s1&state=${stateOf(d.go.mock.calls[0][0])}`);
  expect(consumeRedirect()?.token).toBe('t');
  expect((await start()).ok).toBe(false);
  history.replaceState(null, '', '/#access_token=again&scope=s1&state=');
  expect(consumeRedirect()).toBeNull();
});

test('text that is kept on the device does not hold back the renewal, unless the user is typing it now', () => {
  document.body.innerHTML = '<input id="a" data-kept value="משימה"><input id="b"><input type="number" value="3">';
  expect(typing()).toBe(false);
  document.getElementById('a')!.focus();
  expect(typing()).toBe(true);
  document.getElementById('a')!.blur();
  (document.getElementById('b') as HTMLInputElement).value = 'לא שמור';
  expect(typing()).toBe(true);
  document.body.innerHTML = '';
});
