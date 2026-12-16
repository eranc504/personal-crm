import { personToContact, listContacts } from './people';

const full = {
  resourceName: 'people/c1', etag: 'E1',
  names: [{ displayName: 'דנה כהן' }],
  phoneNumbers: [{ value: '050-123 4567' }, { value: '+972521111111' }],
  emailAddresses: [{ value: 'd@x.com' }],
  organizations: [{ name: 'אלפא', title: 'סמנכ"לית' }],
  birthdays: [{ date: { year: 1985, month: 3, day: 9 } }],
  biographies: [{ value: 'הערה' }],
  memberships: [{ contactGroupMembership: { contactGroupResourceName: 'contactGroups/g1' } },
    { contactGroupMembership: { contactGroupResourceName: 'contactGroups/myContacts' } }],
};

test('maps a full person, labels only from user groups', () => {
  const c = personToContact(full, new Map([['contactGroups/g1', 'לקוחות']]));
  expect(c).toEqual({
    resourceName: 'people/c1', etag: 'E1', name: 'דנה כהן', phones: ['050-123 4567', '+972521111111'],
    emails: ['d@x.com'], company: 'אלפא', title: 'סמנכ"לית', birthday: { year: 1985, month: 3, day: 9 },
    note: 'הערה', labels: ['לקוחות'], raw: full,
  });
});
test('maps a sparse person without throwing (no name, birthday without year)', () => {
  const c = personToContact({ resourceName: 'people/c2', etag: 'E2', birthdays: [{ date: { month: 2, day: 29 } }] });
  expect(c.name).toBe('ללא שם');
  expect(c.phones).toEqual([]);
  expect(c.birthday).toEqual({ month: 2, day: 29 });
});
test('birthday with only text (no date) is ignored', () => {
  expect(personToContact({ resourceName: 'people/c3', etag: 'E', birthdays: [{ text: 'x' }] }).birthday).toBeUndefined();
});

test('listContacts follows nextPageToken across pages and loads labels', async () => {
  const calls: string[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    calls.push(url);
    const body = url.includes('contactGroups')
      ? { contactGroups: [{ resourceName: 'contactGroups/g1', name: 'לקוחות', groupType: 'USER_CONTACT_GROUP' }, { resourceName: 'contactGroups/myContacts', name: 'myContacts', groupType: 'SYSTEM_CONTACT_GROUP' }] }
      : url.includes('pageToken=P2')
        ? { connections: [{ resourceName: 'people/c3', etag: 'e' }] }
        : { connections: [{ resourceName: 'people/c1', etag: 'e' }, { resourceName: 'people/c2', etag: 'e' }], nextPageToken: 'P2' };
    return new Response(JSON.stringify(body), { status: 200 });
  }));
  const r = await listContacts('tok');
  expect(r.map((c) => c.resourceName)).toEqual(['people/c1', 'people/c2', 'people/c3']);
  expect(calls.some((u) => u.includes('pageSize=1000'))).toBe(true);
});
