import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import type { ReactElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { api } from '../../api/client';
import MusicScreen from '../../app/(app)/(tabs)/music';
import ProfileHubScreen from '../../app/(app)/(tabs)/profile';
import MatchesScreen from '../../app/(app)/matches';
import UserProfileScreen from '../../app/(app)/user/[id]';
import RegisterScreen from '../../app/(auth)/register';
import GenreOnboardingScreen from '../../app/onboarding';
import { ToastProvider } from '../../ui/overlays';

jest.mock('@expo/vector-icons/MaterialIcons', () => () => null);
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn(), openBrowserAsync: jest.fn(async () => undefined) }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('expo-router', () => ({
  DefaultTheme: { colors: {}, fonts: {} },
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ id: 'ola' }),
  useFocusEffect: jest.fn(),
  useIsFocused: () => true,
  useNavigation: () => ({ setOptions: jest.fn() }),
}));
jest.mock('../../session/storage', () => ({ onboardingStore: { markDone: jest.fn(async () => undefined) } }));
jest.mock('../../session/SessionProvider', () => ({
  useSession: () => ({ gate: { isAdmin: false }, finishOnboarding: jest.fn() }),
}));
jest.mock('../../api/client', () => {
  const page = (content: unknown[]) => ({ content, page: { size: 20, number: 0, totalElements: content.length, totalPages: 1 } });
  const post = {
    id: 'p1', authorId: 'ola', authorDisplayName: 'Ola', authorAvatarUrl: null, content: 'Post Oli',
    createdAt: '2026-01-01T10:00:00Z', likeCount: 0, likedByMe: false, commentCount: 0, shareCount: 0, sharedByMe: false,
    communityId: null, imageUrl: null,
  };
  return {
    api: {
      register: jest.fn(async () => undefined),
      currentUserId: jest.fn(async () => 'ja'),
      myProfile: jest.fn(async () => ({ userId: 'ja', displayName: 'Ja' })),
      myFavoriteGenres: jest.fn(async () => [{ id: 'g1', name: 'Jazz' }]),
      genres: jest.fn(async () => page([{ id: 'g1', name: 'Jazz' }])),
      setFavoriteGenres: jest.fn(async () => undefined),
      matches: jest.fn(async () =>
        page([{ userId: 'ola', displayName: 'Ola', avatarUrl: null, score: 0.8, sharedGenreIds: ['g1'], confidence: 0.8 }]),
      ),
      profile: jest.fn(async () => ({ userId: 'ola', displayName: 'Ola', bio: null, avatarUrl: null, favoriteGenres: [] })),
      isBlocking: jest.fn(async () => false),
      friendshipStatus: jest.fn(async () => 'NONE'),
      sendFriendRequest: jest.fn(async () => ({ status: 'PENDING' })),
      postsByAuthor: jest.fn(async () => page([post])),
      blockUser: jest.fn(async () => undefined),
      unblockUser: jest.fn(async () => undefined),
      nowPlaying: jest.fn(async () => null),
      nowPlayingSettings: jest.fn(async () => ({ shareWithFriends: true, spotifyConnected: false })),
      disconnectSpotify: jest.fn(async () => undefined),
    },
  };
});

const mocked = api as unknown as Record<string, jest.Mock>;

const textOf = (node: unknown): string => {
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (node && typeof node === 'object') return textOf((node as { children?: unknown }).children);
  return typeof node === 'string' ? node : '';
};

describe('ekrany', () => {
  let queryClient: QueryClient;
  let root: ReactTestRenderer;

  const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)));
  const show = async (screen: ReactElement) => {
    await act(async () => {
      root = create(
        <QueryClientProvider client={queryClient}>
          <ToastProvider>{screen}</ToastProvider>
        </QueryClientProvider>,
      );
    });
    await settle();
  };
  const text = () => textOf(root.toJSON());
  const press = async (label: string, index = 0) => {
    const targets = root.root.findAll((n) => n.props.testID === label && typeof n.props.onPress === 'function' && typeof n.type !== 'string');
    await act(async () => void targets[index].props.onPress());
    await settle();
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    queryClient.clear();
    jest.useRealTimers();
  });

  it('konto można założyć dopiero po akceptacji regulaminu', async () => {
    await show(<RegisterScreen />);
    const type = async (label: string, value: string) => {
      const field = root.root.find((n) => n.props.label === label && typeof n.props.onChangeText === 'function');
      await act(async () => void field.props.onChangeText(value));
    };
    const submitDisabled = () =>
      root.root.findAll((n) => n.props.label === 'Załóż konto' && typeof n.props.onPress === 'function')[0].props.disabled;
    await type('E-mail', ' nowy@example.com ');
    await type('Hasło', 'haslo12345');
    await type('Powtórz hasło', 'haslo12345');
    expect(submitDisabled()).toBe(true);

    await press('Regulamin');
    await press('Polityka prywatności');
    expect(jest.mocked(WebBrowser.openBrowserAsync).mock.calls.map(([url]) => new URL(url).pathname)).toEqual(['/terms', '/privacy']);

    await press('Mam co najmniej 16 lat i akceptuję regulamin');
    expect(submitDisabled()).toBe(false);
    await press('Załóż konto');
    expect(mocked.register).toHaveBeenCalledWith({ email: 'nowy@example.com', password: 'haslo12345', termsAccepted: true });
    expect(text()).toContain('Sprawdź skrzynkę');
  });

  it('po wyborze gatunków „Dopasowani” pokazują wspólne gatunki', async () => {
    await show(<GenreOnboardingScreen />);
    expect(text()).toContain('Jazz');
    await act(async () => root.unmount());

    await show(<MatchesScreen />);
    expect(text()).toContain('Ola');
    expect(text()).toContain('Jazz');
    expect(mocked.genres).toHaveBeenCalledTimes(1);
  });

  it('połączony Spotify da się rozłączyć, gdy nic nie gra', async () => {
    mocked.nowPlayingSettings.mockResolvedValueOnce({ shareWithFriends: true, spotifyConnected: true });
    await show(<MusicScreen />);
    expect(text()).toContain('Nic teraz nie gra');
    expect(text()).not.toContain('Połącz Spotify');

    await press('Rozłącz Spotify');
    expect(mocked.disconnectSpotify).toHaveBeenCalledTimes(1);
    expect(text()).toContain('Połącz Spotify');
    expect(text()).not.toContain('Rozłącz Spotify');
  });

  it('połączony Spotify widać też przy statusie wpisanym ręcznie', async () => {
    mocked.nowPlaying.mockResolvedValueOnce({ provider: 'manual', title: 'Utwór', playing: true });
    mocked.nowPlayingSettings.mockResolvedValueOnce({ shareWithFriends: true, spotifyConnected: true });
    await show(<MusicScreen />);
    expect(text()).toContain('Rozłącz Spotify');
  });

  it.each([
    ['NONE', 'Wyślij zaproszenie', 'Jesteście znajomymi'],
    ['REQUEST_RECEIVED', 'Przyjmij zaproszenie', 'Wyślij zaproszenie'],
    ['REQUEST_SENT', 'Zaproszenie wysłane', 'Wyślij zaproszenie'],
    ['FRIENDS', 'Jesteście znajomymi', 'Wyślij zaproszenie'],
  ])('profil przy relacji %s pokazuje „%s”', async (status, visible, hidden) => {
    mocked.friendshipStatus.mockResolvedValueOnce(status);
    await show(<UserProfileScreen />);
    expect(text()).toContain(visible);
    expect(text()).not.toContain(hidden);
  });

  it('własny profil pokazuje gatunki i to, czego teraz słucham', async () => {
    mocked.nowPlaying.mockResolvedValueOnce({ provider: 'manual', title: 'So What', artist: 'Miles Davis', playing: true });
    await show(<ProfileHubScreen />);
    expect(text()).toContain('Jazz');
    expect(text()).toContain('So What');
    expect(text()).toContain('Miles Davis');
  });

  it('własny profil bez statusu i gatunków podpowiada, co zrobić', async () => {
    mocked.myFavoriteGenres.mockResolvedValueOnce([]);
    await show(<ProfileHubScreen />);
    expect(text()).toContain('Nic teraz nie gra');
    expect(text()).toContain('Dodaj gatunki w edycji profilu');
  });

  it('wysłane zaproszenie zmienia przycisk w informację', async () => {
    await show(<UserProfileScreen />);
    await press('Wyślij zaproszenie');
    expect(mocked.sendFriendRequest).toHaveBeenCalledWith('ola');
    expect(text()).toContain('Zaproszenie wysłane');
  });

  it('zablokowanie od razu chowa posty tej osoby, a odblokowanie wczytuje je od nowa', async () => {
    await show(<UserProfileScreen />);
    expect(text()).toContain('Post Oli');

    await press('Zablokuj');
    await press('Zablokuj', 1);
    expect(mocked.blockUser).toHaveBeenCalledWith('ola');
    expect(text()).not.toContain('Post Oli');
    expect(text()).toContain('Odblokuj tę osobę, żeby zobaczyć jej posty.');
    expect(mocked.postsByAuthor).toHaveBeenCalledTimes(1);

    await press('Odblokuj');
    expect(text()).toContain('Post Oli');
    expect(mocked.postsByAuthor).toHaveBeenCalledTimes(2);
  });
});
