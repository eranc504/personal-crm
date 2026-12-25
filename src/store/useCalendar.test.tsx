import { renderHook, act, waitFor } from '@testing-library/preact';
import { useCalendar } from './useCalendar';
import * as auth from '../google/auth';
import * as cal from '../google/calendar';
import { HttpError } from '../google/fetchJson';

vi.mock('../google/auth', () => ({ calendarEnabled: vi.fn(() => false), connectCalendar: vi.fn(async () => 'tok'), disconnectCalendar: vi.fn(), getAccessToken: vi.fn(async () => 'tok'), invalidateToken: vi.fn() }));
vi.mock('../google/calendar', () => ({ listTodayEvents: vi.fn(async () => []) }));
const ev = { id: 'a', title: 't', start: '2026-06-15', end: '2026-06-16', allDay: true, emails: [] };
beforeEach(() => { vi.clearAllMocks(); vi.mocked(auth.calendarEnabled).mockReturnValue(false); vi.mocked(cal.listTodayEvents).mockReset().mockResolvedValue([ev]); });

test('does nothing until connected, then loads', async () => {
  const { result } = renderHook(() => useCalendar(true));
  expect(cal.listTodayEvents).not.toHaveBeenCalled();
  await act(async () => { await result.current.connect(); });
  expect(result.current).toMatchObject({ enabled: true, events: [ev], error: '' });
});
test('loads on start when already connected; disconnect clears the events', async () => {
  vi.mocked(auth.calendarEnabled).mockReturnValue(true);
  const { result } = renderHook(() => useCalendar(true));
  await waitFor(() => expect(result.current.events).toEqual([ev]));
  act(() => result.current.disconnect());
  expect(result.current).toMatchObject({ enabled: false, events: null });
});
test('an expired token is renewed once', async () => {
  vi.mocked(auth.calendarEnabled).mockReturnValue(true);
  vi.mocked(cal.listTodayEvents).mockRejectedValueOnce(new HttpError(401, ''));
  const { result } = renderHook(() => useCalendar(true));
  await waitFor(() => expect(result.current.events).toEqual([ev]));
  expect(auth.invalidateToken).toHaveBeenCalledTimes(1);
});
test('a failure is reported, never shown as an empty day', async () => {
  vi.mocked(auth.calendarEnabled).mockReturnValue(true);
  vi.mocked(cal.listTodayEvents).mockRejectedValue(new HttpError(403, ''));
  const { result } = renderHook(() => useCalendar(true));
  await waitFor(() => expect(result.current.error).toContain('יומן'));
  expect(result.current.events).toBeNull();
});
test('a declined connection stays off and says why', async () => {
  vi.mocked(auth.connectCalendar).mockRejectedValueOnce(new Error('לא אושרה גישה ליומן'));
  const { result } = renderHook(() => useCalendar(true));
  await act(async () => { await result.current.connect(); });
  expect(result.current.enabled).toBe(false);
  expect(result.current.error).toContain('לא אושרה גישה ליומן');
});
