import { renderHook, waitFor } from '@testing-library/preact';
import { useCrm } from './useCrm';
import { AuthError } from '../google/errors';

vi.mock('../google/auth', () => ({
  getAccessToken: vi.fn(async () => { throw new AuthError('popup_failed_to_open'); }),
  hasSignedInBefore: () => true,
  invalidateToken: () => {},
  signOut: () => {},
}));

test('a failed silent sign-in asks for reconnect instead of pretending to be offline', async () => {
  const { result } = renderHook(() => useCrm());
  await waitFor(() => expect(result.current.status).toBe('needsAuth'));
});

test('the real reason is shown and the reconnect state is kept', async () => {
  const { result } = renderHook(() => useCrm());
  await waitFor(() => expect(result.current.status).toBe('needsAuth'));
  expect(result.current.message).toContain('popup_failed_to_open');
});
