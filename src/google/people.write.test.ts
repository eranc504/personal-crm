import { createContact, updateContact, deleteContact, setLabels } from './people';

const calls: { url: string; init: RequestInit }[] = [];
beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    const body = init.method === 'DELETE' ? '' : JSON.stringify({ resourceName: 'people/c9', etag: 'N', names: [{ displayName: 'דנה' }], phoneNumbers: [{ value: '0501234567' }] });
    return new Response(body, { status: 200 });
  }));
});

test('createContact posts mapped body and returns a Contact', async () => {
  const c = await createContact('tok', { name: 'דנה', phones: ['0501234567'], company: 'אלפא' });
  expect(calls[0].url).toContain('people:createContact');
  expect(calls[0].init.method).toBe('POST');
  const body = JSON.parse(calls[0].init.body as string);
  expect(body.names[0].givenName).toBe('דנה');
  expect(body.phoneNumbers).toEqual([{ value: '0501234567' }]);
  expect(body.organizations[0].name).toBe('אלפא');
  expect(c.resourceName).toBe('people/c9');
});
test('updateContact patches with etag and updatePersonFields', async () => {
  await updateContact('tok', { resourceName: 'people/c9', etag: 'E', name: 'דנה', phones: ['1'], emails: [], labels: [], company: 'x' });
  expect(calls[0].url).toContain('people/c9:updateContact');
  expect(calls[0].url).toContain('updatePersonFields=');
  expect(calls[0].init.method).toBe('PATCH');
  expect(JSON.parse(calls[0].init.body as string).etag).toBe('E');
});
test('deleteContact issues DELETE', async () => {
  await deleteContact('tok', 'people/c9');
  expect(calls[0].url).toContain('people/c9:deleteContact');
  expect(calls[0].init.method).toBe('DELETE');
});
test('setLabels adds and removes only the difference', async () => {
  await setLabels('tok', 'people/c9', ['contactGroups/a', 'contactGroups/b'], ['contactGroups/b', 'contactGroups/c']);
  const urls = calls.map((c) => c.url);
  expect(urls.some((u) => u.includes('contactGroups/a/members:modify'))).toBe(true);
  expect(urls.some((u) => u.includes('contactGroups/c/members:modify'))).toBe(true);
  expect(urls.some((u) => u.includes('contactGroups/b/'))).toBe(false);
});
