import { act, create } from 'react-test-renderer';

import { api } from '../../api/client';
import { forgetPushDevice } from '../../features/push';
import { SessionProvider, useSession } from '../SessionProvider';

jest.mock('../../features/push', () => ({ forgetPushDevice: jest.fn(async () => undefined) }));
jest.mock('../storage', () => ({
  feedCache: { clear: jest.fn(async () => undefined) },
  onboardingStore: { isDone: jest.fn(async () => true), markDone: jest.fn(async () => undefined) },
}));
jest.mock('../../api/client', () => ({
  api: {
    isLoggedIn: jest.fn(async () => true),
    currentUserId: jest.fn(async () => 'me'),
    mySuspension: jest.fn(async () => ({ suspended: false })),
    isCurrentUserAdmin: jest.fn(async () => false),
    http: { onSessionExpired: jest.fn(() => () => undefined) },
  },
}));

it('wygaśnięcie sesji wylogowuje i odpina telefon od powiadomień', async () => {
  let session!: ReturnType<typeof useSession>;
  function Probe() {
    session = useSession();
    return null;
  }
  await act(async () => {
    create(
      <SessionProvider>
        <Probe />
      </SessionProvider>,
    );
  });
  expect(session.status).toBe('signedIn');
  expect(forgetPushDevice).not.toHaveBeenCalled();
  const expire = (api.http.onSessionExpired as jest.Mock).mock.calls[0][0] as () => void;
  await act(async () => expire());
  expect(session.status).toBe('signedOut');
  expect(session.notice).toBe('Sesja wygasła. Zaloguj się ponownie.');
  expect(forgetPushDevice).toHaveBeenCalledTimes(1);
});
