import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useFocusEffect, useIsFocused, useNavigation } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '../../../api/client';
import { errorMessage, hasErrorCode, isApiError } from '../../../api/errors';
import { providerLabel, type NowPlayingStatus } from '../../../api/models';
import { useCoverPalette } from '../../../features/useCoverPalette';
import { withAlpha, type CoverPalette } from '../../../lib/coverColors';
import type { SpotifyConnectResult } from '../../../lib/links';
import { relativeTime } from '../../../lib/relativeTime';
import { pendingLinks, usePendingLinks } from '../../../session/pendingLinks';
import { Button, EmptyState, Header, Loader, NavigationRow, Row, T, TextField } from '../../../ui/components';
import { wavesCover } from '../../../ui/Cover';
import { Dialog, useToast } from '../../../ui/overlays';
import { tabBarStyle } from '../../../ui/tabBar';
import { colors, spacing } from '../../../ui/theme';
import { useWideLayout } from '../../../ui/useWideLayout';

const SPOTIFY_REDIRECT = 'songly://now-playing/spotify';

type CurrentStatus = { status: NowPlayingStatus | null; notice: string | null };
type StatusRead = CurrentStatus & { shareWithFriends: boolean; spotifyConnected: boolean };

async function readCurrent(): Promise<CurrentStatus> {
  try {
    return { status: await api.nowPlaying(), notice: null };
  } catch (e) {
    if (!hasErrorCode(e, 'PROVIDER_REAUTHORIZATION_REQUIRED')) throw e;
    const notice = isApiError(e) && e.body?.message ? e.body.message : 'Utracono dostęp do Spotify. Połącz konto ponownie.';
    return { status: null, notice };
  }
}

async function readStatus(): Promise<StatusRead> {
  const [current, settings] = await Promise.all([readCurrent(), api.nowPlayingSettings()]);
  return {
    ...current,
    shareWithFriends: settings.shareWithFriends,
    spotifyConnected: !current.notice && (settings.spotifyConnected || current.status?.provider === 'spotify'),
  };
}

function connectErrorText(code: string | null | undefined): string | null {
  switch (code) {
    case 'INVALID_CONNECT_TICKET':
      return 'Nie udało się dokończyć łączenia ze Spotify. Link wygasł albo łączenie zaczęto na innym koncie.';
    case 'INVALID_OAUTH_STATE':
    case 'INVALID_AUTHORIZATION_CODE':
      return 'Logowanie do Spotify wygasło. Połącz jeszcze raz.';
    case 'MUSIC_PROVIDER_ERROR':
      return 'Spotify nie odpowiada. Spróbuj ponownie później.';
    default:
      return null;
  }
}

export default function MusicScreen() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const links = usePendingLinks();
  const query = useQuery({ queryKey: ['now-playing', 'me'], queryFn: readStatus });
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const status = query.data?.status ?? null;
  const palette = useCoverPalette(status?.imageUrl);
  const focused = useIsFocused();
  const navigation = useNavigation();
  const wide = useWideLayout();
  const { bottom: bottomInset } = useSafeAreaInsets();

  // Dolny pasek przyjmuje kolory okładki razem z ekranem.
  const loaded = query.data != null;
  useEffect(() => {
    if (!loaded) return;
    navigation.setOptions({
      tabBarActiveTintColor: palette.accent,
      tabBarInactiveTintColor: palette.muted,
      tabBarStyle: tabBarStyle(bottomInset, palette.bar, palette.bar, wide),
    });
  }, [bottomInset, loaded, navigation, palette, wide]);

  useEffect(() => {
    if (query.data?.notice) toast(query.data.notice);
  }, [query.data?.notice, toast]);

  useFocusEffect(
    useCallback(() => {
      void query.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  const afterChange = async (success: string) => {
    const read = await readStatus();
    queryClient.setQueryData(['now-playing', 'me'], read);
    void queryClient.invalidateQueries({ queryKey: ['now-playing', 'friends'] });
    toast(read.notice ?? success);
  };

  const run = async (success: string, failure: string, action: () => Promise<unknown>) => {
    if (busy) return false;
    setBusy(true);
    try {
      await action();
      await afterChange(success);
      return true;
    } catch (e) {
      toast(errorMessage(e, `Nie udało się ${failure}`));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleConnectResult = useCallback(
    async (result: SpotifyConnectResult) => {
      if (result.result === 'denied') {
        toast('Anulowano łączenie ze Spotify');
        void query.refetch();
        return;
      }
      if (result.result === 'failed') {
        toast(connectErrorText(result.code) ?? 'Nie udało się połączyć ze Spotify.');
        void query.refetch();
        return;
      }
      setBusy(true);
      let message = 'Połączono ze Spotify';
      try {
        await api.completeSpotifyConnect(result.ticket);
      } catch (e) {
        message = (isApiError(e) ? connectErrorText(e.code) : null) ?? errorMessage(e, 'Nie udało się połączyć ze Spotify');
      } finally {
        setBusy(false);
      }
      toast(message);
      void query.refetch();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [toast],
  );

  // Wynik autoryzacji (z przeglądarki albo z linku songly://) dokańczamy tutaj.
  useEffect(() => {
    if (!links.spotify) return;
    const result = pendingLinks.takeSpotify();
    if (result) queueMicrotask(() => void handleConnectResult(result));
  }, [links.spotify, handleConnectResult]);

  const connectSpotify = async () => {
    if (busy) return;
    setBusy(true);
    let url: string;
    try {
      url = await api.connectSpotify();
    } catch (e) {
      toast(errorMessage(e, 'Nie udało się połączyć ze Spotify'));
      setBusy(false);
      return;
    }
    // W przeglądarce przechodzimy na stronę Spotify w tej samej karcie; wynik odbiera src/web/initialLink.
    if (Platform.OS === 'web') {
      window.location.assign(url);
      return;
    }
    setBusy(false);
    const result = await WebBrowser.openAuthSessionAsync(url, SPOTIFY_REDIRECT);
    if (result.type === 'success') pendingLinks.offer(result.url);
  };

  const setShare = async (share: boolean) => {
    if (busy || !query.data) return;
    const previous = query.data;
    queryClient.setQueryData<StatusRead>(['now-playing', 'me'], { ...previous, shareWithFriends: share });
    setBusy(true);
    try {
      await api.updateNowPlayingSettings(share);
      toast(share ? 'Znajomi widzą Twój status' : 'Status ukryty przed znajomymi');
    } catch (e) {
      queryClient.setQueryData(['now-playing', 'me'], previous);
      toast(errorMessage(e, 'Nie udało się zmienić widoczności'));
    } finally {
      setBusy(false);
    }
  };

  const header = <Header title="Muzyka" large />;
  if (query.isPending) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <Loader />
      </View>
    );
  }
  if (!query.data) {
    return (
      <View style={{ flex: 1 }}>
        {header}
        <EmptyState
          icon="cloud-off"
          message={errorMessage(query.error, 'Nie udało się wczytać statusu')}
          action={<Button label="Spróbuj ponownie" onPress={() => query.refetch()} />}
        />
      </View>
    );
  }

  const { shareWithFriends, spotifyConnected } = query.data;

  return (
    <View style={{ flex: 1, backgroundColor: palette.ground }}>
      {focused ? <StatusBar style={status?.imageUrl ? 'light' : 'dark'} /> : null}
      <ScrollView
        contentContainerStyle={{ paddingBottom: spacing.xxl }}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            tintColor={palette.text}
            colors={[colors.accent]}
          />
        }
      >
        <Hero status={status} spotifyConnected={spotifyConnected} palette={palette} />
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.lg }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {spotifyConnected ? null : (
              <Button
                icon="link"
                label="Połącz Spotify"
                busy={busy}
                onPress={connectSpotify}
                tone={{ background: palette.accent, foreground: palette.onAccent }}
                style={ACTION}
              />
            )}
            <Button
              icon="edit"
              label="Wpisz ręcznie"
              disabled={busy}
              onPress={() => setEditing(true)}
              tone={
                spotifyConnected
                  ? { background: palette.accent, foreground: palette.onAccent }
                  : { background: palette.panel, foreground: palette.text }
              }
              style={ACTION}
            />
            {spotifyConnected ? (
              <Button
                icon="link-off"
                label="Rozłącz Spotify"
                disabled={busy}
                onPress={() => run('Odłączono Spotify', 'odłączyć Spotify', () => api.disconnectSpotify())}
                tone={{ background: palette.panel, foreground: palette.text }}
                style={ACTION}
              />
            ) : null}
          </View>
          <T variant="bodySmall" color={palette.muted}>
            Bez Spotify? Wpisz utwór ręcznie — zadziała z Apple Music, YouTube Music, Tidal i każdym innym serwisem.
          </T>

          <Row>
            <View style={{ flex: 1 }}>
              <T variant="titleMedium" color={palette.text}>
                Pokazuj status znajomym
              </T>
              <T variant="bodySmall" color={palette.muted}>
                Wyłączenie chowa Twój status wszędzie: na liście znajomych i w ich strumieniu na żywo.
              </T>
            </View>
            <Switch
              value={shareWithFriends}
              onValueChange={setShare}
              disabled={busy}
              trackColor={{ true: palette.accent, false: palette.panel }}
              thumbColor={colors.onAccent}
              accessibilityLabel="Pokazuj status znajomym"
            />
          </Row>

          <NavigationRow
            icon="headphones"
            title="Znajomi teraz"
            subtitle="Zobacz na żywo, czego słuchają Twoi znajomi"
            onPress={() => router.push('/friends-presence')}
            tint={palette.text}
            muted={palette.muted}
            surface={palette.panel}
          />
        </View>
      </ScrollView>

      {editing ? (
      <ManualStatusDialog
        visible
        current={status && status.provider !== 'spotify' ? status : null}
        busy={busy}
        onDismiss={() => setEditing(false)}
        onSubmit={async (request) => {
          if (await run('Ustawiono status', 'ustawić statusu', () => api.setManualNowPlaying(request))) setEditing(false);
        }}
        onClear={async () => {
          if (await run('Wyczyszczono status', 'wyczyścić statusu', () => api.clearManualNowPlaying())) setEditing(false);
        }}
      />
      ) : null}
    </View>
  );
}

/** Dwa przyciski obok siebie; na wąskim ekranie albo przy dużej czcionce przechodzą do nowego wiersza. */
const ACTION = { flexGrow: 1, flexBasis: 150, paddingHorizontal: spacing.md } as const;

function Hero({
  status,
  spotifyConnected,
  palette,
}: {
  status: NowPlayingStatus | null;
  spotifyConnected: boolean;
  palette: CoverPalette;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const height = Math.min(width * 0.95, 440);
  const imageUrl = status?.imageUrl;
  return (
    <View>
      <View style={{ height }}>
        <Image source={imageUrl ? { uri: imageUrl } : wavesCover} style={{ width: '100%', height }} contentFit="cover" transition={150} accessible={false} />
        {imageUrl ? (
          // Zdjęcie bywa dowolne: przyciemnienie u góry chroni tytuł, a u dołu łączy okładkę z tłem.
          <View
            pointerEvents="none"
            style={{
              ...StyleSheet.absoluteFill,
              backgroundImage: `linear-gradient(180deg, ${withAlpha(palette.ground, 0.85)} 0%, ${withAlpha(palette.ground, 0)} 35%, ${withAlpha(palette.ground, 0)} 65%, ${palette.ground} 100%)`,
            }}
          />
        ) : null}
        <T
          variant="headlineSmall"
          accessibilityRole="header"
          color={imageUrl ? palette.text : colors.text}
          style={{ position: 'absolute', left: spacing.lg, top: insets.top + spacing.md }}
        >
          Muzyka
        </T>
      </View>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.xs }}>
        <T variant="headlineLarge" accessibilityRole="header" color={palette.text} numberOfLines={3}>
          {status ? status.title : 'Nic teraz nie gra'}
        </T>
        {status?.artist ? (
          <T variant="bodyLarge" color={palette.text} numberOfLines={1}>
            {status.artist}
          </T>
        ) : null}
        {status ? (
          <T variant="bodySmall" color={palette.muted}>
            {playbackLine(status)}
          </T>
        ) : (
          <T color={palette.muted}>
            {spotifyConnected ? 'Włącz coś w Spotify' : 'Połącz Spotify'} albo wpisz utwór ręcznie — znajomi zobaczą, czego słuchasz.
          </T>
        )}
      </View>
    </View>
  );
}

const playbackLine = (status: NowPlayingStatus) =>
  [
    status.playing ? 'odtwarzane' : 'wstrzymane',
    providerLabel(status.provider),
    status.fetchedAt ? `zaktualizowano ${relativeTime(status.fetchedAt)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

function ManualStatusDialog({
  visible,
  current,
  busy,
  onDismiss,
  onSubmit,
  onClear,
}: {
  visible: boolean;
  current: NowPlayingStatus | null;
  busy: boolean;
  onDismiss: () => void;
  onSubmit: (request: { title: string; artist: string | null; album: string | null; source: string | null }) => void;
  onClear: () => void;
}) {
  const [title, setTitle] = useState(current?.title ?? '');
  const [artist, setArtist] = useState(current?.artist ?? '');
  const [album, setAlbum] = useState(current?.album ?? '');
  const [source, setSource] = useState(current && current.provider !== 'manual' ? current.provider : '');

  const clear = () => {
    setTitle('');
    setArtist('');
    setAlbum('');
    setSource('');
    onClear();
  };

  return (
    <Dialog
      visible={visible}
      title="Czego słuchasz?"
      onDismiss={() => !busy && onDismiss()}
      actions={
        <>
          <Button kind="text" label="Wyczyść status" disabled={busy} onPress={clear} />
          <Button
            kind="text"
            label="Ustaw"
            disabled={!title.trim() || busy}
            onPress={() =>
              onSubmit({
                title: title.trim(),
                artist: artist.trim() || null,
                album: album.trim() || null,
                source: source.trim() || null,
              })
            }
          />
        </>
      }
    >
      <TextField label="Tytuł utworu" value={title} onChangeText={setTitle} editable={!busy} maxLength={200} />
      <TextField label="Wykonawca" value={artist} onChangeText={setArtist} editable={!busy} maxLength={200} />
      <TextField label="Album" value={album} onChangeText={setAlbum} editable={!busy} maxLength={200} />
      <TextField label="Serwis (np. YouTube Music)" value={source} onChangeText={setSource} editable={!busy} maxLength={50} />
    </Dialog>
  );
}
