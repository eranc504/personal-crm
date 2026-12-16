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

const raw = {
  resourceName: 'people/c9', etag: 'E',
  names: [{ givenName: 'דנה', familyName: 'כהן', displayName: 'דנה כהן' }],
  phoneNumbers: [{ value: '050-111', type: 'mobile' }, { value: '03-222', type: 'work' }],
  emailAddresses: [{ value: 'a@x.com', type: 'work' }],
  organizations: [{ name: 'אלפא', title: 'מנהלת', department: 'כספים' }],
};
import { personToContact } from './people';

test('changing only the company leaves names and phones untouched and keeps department', async () => {
  const c = { ...personToContact(raw), company: 'בטא' };
  await updateContact('tok', c);
  const url = calls[0].url;
  const fields = decodeURIComponent(url.split('updatePersonFields=')[1].split('&')[0]).split(',');
  expect(fields).toEqual(['organizations']);
  const body = JSON.parse(calls[0].init.body as string);
  expect(body.names).toBeUndefined();
  expect(body.organizations[0]).toMatchObject({ name: 'בטא', title: 'מנהלת', department: 'כספים' });
});
test('editing the phone list keeps the type of entries that stay', async () => {
  const c = { ...personToContact(raw), phones: ['050-111', '052-999'] };
  await updateContact('tok', c);
  const body = JSON.parse(calls[0].init.body as string);
  expect(body.phoneNumbers).toEqual([{ value: '050-111', type: 'mobile' }, { value: '052-999' }]);
  expect(body.emailAddresses).toBeUndefined();
});
test('clearing a birthday sends birthdays so Google removes it', async () => {
  const withB = { ...raw, birthdays: [{ date: { year: 1980, month: 1, day: 2 } }] };
  const c = { ...personToContact(withB), birthday: undefined };
  await updateContact('tok', c);
  expect(decodeURIComponent(calls[0].url)).toContain('birthdays');
  expect(JSON.parse(calls[0].init.body as string).birthdays).toEqual([]);
});
test('nothing changed means no request', async () => {
  const c = personToContact(raw);
  const r = await updateContact('tok', c);
  expect(calls).toHaveLength(0);
  expect(r.etag).toBe('E');
});
