import { fetchJson, HttpError } from './fetchJson';

test('sends bearer token and parses json', async () => {
  const f = vi.fn(async () => new Response('{"a":1}', { status: 200 }));
  vi.stubGlobal('fetch', f);
  expect(await fetchJson('https://x', {}, 'T')).toEqual({ a: 1 });
  expect((f.mock.calls[0] as any)[1].headers.Authorization).toBe('Bearer T');
});
test('throws HttpError with status', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 401 })));
  await expect(fetchJson('https://x', {}, 'T')).rejects.toMatchObject({ status: 401 });
  await expect(fetchJson('https://x', {}, 'T')).rejects.toBeInstanceOf(HttpError);
});
test('empty body returns null (e.g. delete)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 200 })));
  expect(await fetchJson('https://x', { method: 'DELETE' }, 'T')).toBeNull();
});
