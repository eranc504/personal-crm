import { renderHook, act, waitFor } from '@testing-library/preact';
import { useCrm } from './useCrm';

vi.mock('../google/auth', () => ({
  getAccessToken: vi.fn(async () => { throw new Error('offline'); }),
  hasSignedInBefore: () => false,
  invalidateToken: () => {},
  signOut: () => {},
}));

test('local edits apply immediately and work while signed out or offline', async () => {
  const { result } = renderHook(() => useCrm());
  await waitFor(() => expect(result.current.status).toBe('signedOut'));
  act(() => result.current.addPoint({ contactId: 'people/1', category: 'hobbies', text: 'גולף' }));
  expect(result.current.data.points).toHaveLength(1);
  const pid = result.current.data.points[0].id;
  act(() => result.current.addFollowUp({ contactId: 'people/1', text: 'להתקשר', due: '2026-01-01' }));
  const fid = result.current.data.followUps[0].id;
  act(() => result.current.toggleFollowUp(fid));
  expect(result.current.data.followUps[0].done).toBe(true);
  act(() => result.current.removeItem('point', pid));
  expect(result.current.data.points[0].deletedAt).toBeDefined();
  act(() => result.current.restoreItem('point', pid));
  expect(result.current.data.points[0].deletedAt).toBeUndefined();
  act(() => result.current.setEveryDays('people/1', 45));
  expect(result.current.data.settings[0].everyDays).toBe(45);
});

test('sign out wipes local data and the queue so accounts never mix', async () => {
  const { pending } = await import('../sync/queue');
  const { result } = renderHook(() => useCrm());
  await waitFor(() => expect(result.current.status).toBe('signedOut'));
  act(() => result.current.addPoint({ contactId: 'people/1', category: 'general', text: 'x' }));
  await waitFor(async () => expect((await pending()).length).toBeGreaterThan(0));
  localStorage.setItem('crm.draft.quicklog:people/1', '{}');
  await act(async () => { result.current.signOut(); });
  expect(localStorage.getItem('crm.draft.quicklog:people/1')).toBeNull();
  await waitFor(async () => expect((await pending()).length).toBe(0));
  expect(result.current.data.points).toHaveLength(0);
  expect(result.current.contacts).toHaveLength(0);
});
