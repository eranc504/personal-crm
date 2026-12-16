import { renderHook, act, waitFor } from '@testing-library/preact';
import { useCrm } from './useCrm';
import { contact } from '../logic/fixtures';

const c0 = contact('1', { name: 'דנה', etag: 'E0' });

vi.mock('../google/auth', () => ({
  getAccessToken: vi.fn(async () => 'tok'), hasSignedInBefore: () => true, invalidateToken: () => {}, signOut: () => {},
}));
vi.mock('../sync/syncCrm', () => ({ syncCrm: vi.fn(async (_t: string, d: unknown) => d) }));
vi.mock('../google/people', () => ({
  listContacts: vi.fn(async () => [c0]),
  listLabels: vi.fn(async () => [{ resourceName: 'contactGroups/g1', name: 'A' }]),
  updateContact: vi.fn(async (_t: string, c: any) => ({ ...c, etag: 'E1' })),
  setLabels: vi.fn(async () => {}),
  createLabel: vi.fn(),
  getContact: vi.fn(async () => ({ ...c0, etag: 'E3', labels: ['A'] })),
}));
import * as people from '../google/people';

test('after a label change the cached etag is the fresh one from Google', async () => {
  const { result } = renderHook(() => useCrm());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  await act(async () => { await result.current.saveContact({ ...c0, labels: ['A'] }, c0); });
  expect(result.current.contacts[0].etag).toBe('E3');
});
test('if setLabels fails after the update, the contact is still reloaded (no stale etag)', async () => {
  (people.setLabels as any).mockRejectedValueOnce(new Error('boom'));
  const { result } = renderHook(() => useCrm());
  await waitFor(() => expect(result.current.status).toBe('ready'));
  await act(async () => { await result.current.saveContact({ ...c0, labels: ['A'] }, c0).catch(() => {}); });
  expect(result.current.contacts[0].etag).toBe('E3');
});
