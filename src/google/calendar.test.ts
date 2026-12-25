import { listTodayEvents } from './calendar';

const now = new Date(2026, 5, 15, 9);
const reply = (items: unknown[]) => { const f = vi.fn(async (_u: string, _i?: any) => new Response(JSON.stringify({ items }))); vi.stubGlobal('fetch', f); return f; };
afterEach(() => vi.unstubAllGlobals());

test('asks the primary calendar for local midnight to midnight, read only', async () => {
  const f = reply([]);
  await listTodayEvents('tok', now);
  const url = new URL(f.mock.calls[0][0]);
  expect(url.pathname).toBe('/calendar/v3/calendars/primary/events');
  expect(url.searchParams.get('timeMin')).toBe(new Date(2026, 5, 15).toISOString());
  expect(url.searchParams.get('timeMax')).toBe(new Date(2026, 5, 16).toISOString());
  expect(url.searchParams.get('singleEvents')).toBe('true');
  expect(f.mock.calls[0][1].method).toBeUndefined();
});
test('maps events; drops cancelled, declined and non-meeting entries, self and rooms', async () => {
  reply([
    { id: 'a', summary: 'פגישה', location: 'משרד', start: { dateTime: '2026-06-15T10:00:00+03:00' }, end: { dateTime: '2026-06-15T11:00:00+03:00' },
      attendees: [{ email: 'Me@x.com', self: true }, { email: 'Dana@X.com' }, { email: 'room@x.com', resource: true }] },
    { id: 'b', start: { date: '2026-06-15' }, end: { date: '2026-06-16' } },
    { id: 'c', status: 'cancelled', start: { date: '2026-06-15' } },
    { id: 'd', start: { date: '2026-06-15' }, attendees: [{ email: 'me@x.com', self: true, responseStatus: 'declined' }] },
    { id: 'e', eventType: 'workingLocation', start: { date: '2026-06-15' } },
    { id: 'f', eventType: 'birthday', start: { date: '2026-06-15' } },
  ]);
  expect(await listTodayEvents('tok', now)).toEqual([
    { id: 'a', title: 'פגישה', location: 'משרד', start: '2026-06-15T10:00:00+03:00', end: '2026-06-15T11:00:00+03:00', allDay: false, emails: ['dana@x.com'] },
    { id: 'b', title: 'ללא כותרת', location: undefined, start: '2026-06-15', end: '2026-06-16', allDay: true, emails: [] },
  ]);
});
