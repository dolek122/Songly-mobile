import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AppState, type AppStateStatus } from 'react-native';

import { api } from '../../api/client';
import type { FriendsPresence } from '../../lib/presence';
import { useFriendsPresence } from '../useFriendsPresence';

const mockStream = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...args: unknown[]) => mockStream(...args) }));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (effect: () => void) => useEffect(effect, [effect]) };
});
jest.mock('../../api/client', () => ({
  api: {
    nowPlayingStreamUrl: () => 'http://api/stream',
    friendsNowPlaying: jest.fn(async () => []),
    http: {
      storage: { getTokens: jest.fn(async () => ({ accessToken: 'a' })) },
      refreshTokens: jest.fn(async () => ({ accessToken: 'b' })),
    },
  },
}));

const refreshTokens = api.http.refreshTokens as jest.Mock;
const status = (code: number) => ({ ok: false, status: code, body: null });

function openStream(signal: AbortSignal) {
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      stream = controller;
      signal.addEventListener('abort', () => controller.error(new Error('aborted')));
    },
  });
  return { response: { ok: true, status: 200, body }, heartbeat: () => stream.enqueue(new TextEncoder().encode(':keep-alive\n\n')) };
}

describe('strumień „Znajomi teraz”', () => {
  let root: ReactTestRenderer;
  let presence: FriendsPresence;

  function Probe() {
    presence = useFriendsPresence();
    return null;
  }

  const mount = () =>
    act(async () => {
      root = create(<Probe />);
      await jest.advanceTimersByTimeAsync(0);
    });
  const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockStream.mockReset();
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    jest.useRealTimers();
  });

  it('po awarii serwera znów odświeża wygasły token', async () => {
    [401, 503, 401].forEach((code) => mockStream.mockResolvedValueOnce(status(code)));
    mockStream.mockResolvedValue(status(503));
    await mount();
    expect(refreshTokens).toHaveBeenCalledTimes(1);
    await wait(1_000);
    expect(refreshTokens).toHaveBeenCalledTimes(2);
  });

  it('401 zaraz po odświeżeniu czeka na kolejną próbę zamiast kręcić się w kółko', async () => {
    mockStream.mockResolvedValue(status(401));
    await mount();
    expect(mockStream).toHaveBeenCalledTimes(2);
    expect(refreshTokens).toHaveBeenCalledTimes(1);
    expect(presence.problem).toBe('CONNECTION');
  });

  it('cisza dłuższa niż minuta zrywa martwe połączenie i łączy od nowa', async () => {
    let first!: ReturnType<typeof openStream>;
    mockStream.mockImplementationOnce(async (_url, init) => (first = openStream(init.signal)).response);
    mockStream.mockImplementation(async (_url, init) => openStream(init.signal).response);
    await mount();
    expect(presence.live).toBe(true);
    await wait(50_000);
    first.heartbeat();
    await wait(50_000);
    expect(presence.live).toBe(true);
    expect(mockStream).toHaveBeenCalledTimes(1);
    await wait(10_500);
    expect(presence.live).toBe(false);
    await wait(1_000);
    expect(mockStream).toHaveBeenCalledTimes(2);
    expect(presence.live).toBe(true);
  });

  it('w tle zamyka strumień, a po powrocie łączy od nowa i nie gubi listy', async () => {
    const appState = jest.spyOn(AppState, 'addEventListener');
    const signals: AbortSignal[] = [];
    mockStream.mockImplementation(async (_url, init) => {
      signals.push(init.signal);
      return openStream(init.signal).response;
    });
    (api.friendsNowPlaying as jest.Mock).mockResolvedValueOnce([{ userId: 'ola', displayName: 'Ola', status: null }]);
    await mount();
    const switchTo = (state: AppStateStatus) =>
      act(async () => {
        appState.mock.calls.forEach(([, listener]) => (listener as (s: AppStateStatus) => void)(state));
        await jest.advanceTimersByTimeAsync(0);
      });
    expect(presence.live).toBe(true);

    await switchTo('inactive');
    expect(signals[0].aborted).toBe(false);

    await switchTo('background');
    expect(signals[0].aborted).toBe(true);
    expect(presence.live).toBe(false);
    expect(presence.friends).toHaveLength(1);
    await wait(120_000);
    expect(mockStream).toHaveBeenCalledTimes(1);

    await switchTo('active');
    expect(mockStream).toHaveBeenCalledTimes(2);
    expect(presence.live).toBe(true);
    appState.mockRestore();
  });
});
