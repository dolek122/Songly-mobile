import * as Notifications from 'expo-notifications';
import { act, create } from 'react-test-renderer';
import { Platform } from 'react-native';

import { api } from '../../api/client';
import { forgetPushDevice, usePushNotifications } from '../push';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: false, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getDevicePushTokenAsync: jest.fn(async () => ({ type: 'test', data: 'token-1' })),
  getLastNotificationResponse: jest.fn(() => null),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
}));
jest.mock('../../api/client', () => ({ api: { registerPushDevice: jest.fn(async () => undefined) } }));

const register = api.registerPushDevice as jest.Mock;

const originalOS = Platform.OS;

function Probe() {
  usePushNotifications();
  return null;
}

async function mountOn(os: 'ios' | 'android') {
  Platform.OS = os;
  await act(async () => {
    create(<Probe />);
  });
}

describe('rejestracja pushy', () => {
  beforeEach(() => jest.clearAllMocks());
  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('na iOS pyta o zgodę i zgłasza token APNs jako IOS, bez kanału Androida', async () => {
    await mountOn('ios');
    expect(Notifications.requestPermissionsAsync).toHaveBeenCalled();
    expect(Notifications.setNotificationChannelAsync).not.toHaveBeenCalled();
    expect(register).toHaveBeenCalledWith('token-1', 'IOS');
  });

  it('na Androidzie zakłada kanał i zgłasza token FCM jako ANDROID', async () => {
    await mountOn('android');
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalled();
    expect(register).toHaveBeenCalledWith('token-1', 'ANDROID');
  });

  it('odnowiony token trafia do backendu', async () => {
    await mountOn('ios');
    const onToken = (Notifications.addPushTokenListener as jest.Mock).mock.calls[0][0];
    onToken({ type: 'ios', data: 'token-2' });
    expect(register).toHaveBeenLastCalledWith('token-2', 'IOS');
  });

  it('ponowna rejestracja czeka, aż telefon zapomni token poprzedniej sesji', async () => {
    let finish!: () => void;
    (Notifications.unregisterForNotificationsAsync as jest.Mock).mockReturnValueOnce(new Promise<void>((r) => (finish = r)));
    const forgotten = forgetPushDevice();
    await mountOn('android');
    expect(Notifications.unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(register).not.toHaveBeenCalled();
    await act(async () => {
      finish();
      await forgotten;
    });
    expect(register).toHaveBeenCalledWith('token-1', 'ANDROID');
  });

  it('nieudane wyrejestrowanie nie blokuje kolejnej rejestracji', async () => {
    (Notifications.unregisterForNotificationsAsync as jest.Mock).mockRejectedValueOnce(new Error('brak Firebase'));
    await forgetPushDevice();
    await mountOn('ios');
    expect(register).toHaveBeenCalledWith('token-1', 'IOS');
  });
});
