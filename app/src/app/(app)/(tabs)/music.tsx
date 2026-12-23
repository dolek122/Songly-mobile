import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Platform, RefreshControl, ScrollView, Switch, View, type ImageStyle } from 'react-native';

import { api } from '../../../api/client';
import { errorMessage, hasErrorCode, isApiError } from '../../../api/errors';
import { providerLabel, type NowPlayingStatus } from '../../../api/models';
import type { SpotifyConnectResult } from '../../../lib/links';
import { relativeTime } from '../../../lib/relativeTime';
import { pendingLinks, usePendingLinks } from '../../../session/pendingLinks';
import { Button, Card, EmptyState, Header, Icon, Loader, NavigationRow, Row, SonglyMark, T, TextField, teardrop } from '../../../ui/components';
import { Dialog, useToast } from '../../../ui/overlays';
import { colors, radius, spacing } from '../../../ui/theme';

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

  const { status, shareWithFriends, spotifyConnected } = query.data;

  return (
    <View style={{ flex: 1 }}>
      {header}
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.green} colors={[colors.green]} />
        }
      >
        <NowPlayingHero status={status} spotifyConnected={spotifyConnected} />

        {spotifyConnected ? (
          <Button kind="secondary" icon="link-off" label="Rozłącz Spotify" disabled={busy} onPress={() => run('Odłączono Spotify', 'odłączyć Spotify', () => api.disconnectSpotify())} />
        ) : (
          <Button icon="link" label="Połącz Spotify" busy={busy} onPress={connectSpotify} />
        )}
        <Button kind="secondary" icon="edit" label="Wpisz ręcznie" disabled={busy} onPress={() => setEditing(true)} />
        <T variant="bodySmall" color={colors.textSecondary}>
          Bez Spotify? Wpisz utwór ręcznie — zadziała z Apple Music, YouTube Music, Tidal i każdym innym serwisem.
        </T>

        <Card style={{ paddingVertical: spacing.sm }}>
          <Row style={{ alignItems: 'center' }}>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <T variant="titleMedium">Pokazuj status znajomym</T>
              <T variant="bodySmall" color={colors.textSecondary}>
                Wyłączenie chowa Twój status wszędzie: na liście znajomych i w ich strumieniu na żywo.
              </T>
            </View>
            <Switch
              value={shareWithFriends}
              onValueChange={setShare}
              disabled={busy}
              trackColor={{ true: colors.green, false: colors.surfaceVariant }}
              thumbColor={colors.text}
              accessibilityLabel="Pokazuj status znajomym"
            />
          </Row>
        </Card>

        <NavigationRow
          icon="headphones"
          title="Znajomi teraz"
          subtitle="Zobacz na żywo, czego słuchają Twoi znajomi"
          onPress={() => router.push('/friends-presence')}
        />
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

function NowPlayingHero({ status, spotifyConnected }: { status: NowPlayingStatus | null; spotifyConnected: boolean }) {
  return (
    <View
      style={{
        borderRadius: radius.lg,
        overflow: 'hidden',
        backgroundColor: colors.surfaceCard,
        backgroundImage: `linear-gradient(180deg, ${colors.greenContainer} 0%, transparent 100%)`,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.xl,
        alignItems: 'center',
      }}
    >
      <Cover imageUrl={status?.imageUrl} playing={status != null} />
      <T variant="labelSmall" color={colors.textSecondary} style={{ marginTop: spacing.xl, letterSpacing: 1 }}>
        TERAZ GRAM
      </T>
      {status == null ? (
        <>
          <T variant="headlineSmall" accessibilityRole="header" style={{ marginTop: spacing.xs }}>
            Nic teraz nie gra
          </T>
          <T color={colors.textSecondary} style={{ textAlign: 'center', marginTop: spacing.xs }}>
            {spotifyConnected ? 'Włącz coś w Spotify' : 'Połącz Spotify'} albo wpisz utwór ręcznie — znajomi zobaczą, czego słuchasz.
          </T>
        </>
      ) : (
        <>
          <T variant="headlineSmall" accessibilityRole="header" numberOfLines={2} style={{ textAlign: 'center', marginTop: spacing.xs }}>
            {status.title}
          </T>
          {status.artist ? (
            <T variant="titleMedium" color={colors.textSecondary} numberOfLines={1}>
              {status.artist}
            </T>
          ) : null}
          <PlaybackLine status={status} />
        </>
      )}
    </View>
  );
}

function PlaybackLine({ status }: { status: NowPlayingStatus }) {
  const color = status.playing ? colors.green : colors.textSecondary;
  const parts = [
    status.playing ? 'odtwarzane' : 'wstrzymane',
    providerLabel(status.provider),
    status.fetchedAt ? `zaktualizowano ${relativeTime(status.fetchedAt)}` : null,
  ].filter(Boolean);
  return (
    <Row gap={6} style={{ alignItems: 'center', marginTop: spacing.sm }}>
      {status.playing ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.green }} /> : null}
      <T variant="labelSmall" color={color} style={{ textAlign: 'center' }}>
        {parts.join(' · ')}
      </T>
    </Row>
  );
}

function Cover({ imageUrl, playing }: { imageUrl?: string | null; playing: boolean }) {
  if (imageUrl) {
    return <Image source={imageUrl} contentFit="cover" style={[teardrop(168) as ImageStyle, { backgroundColor: colors.surfaceVariant }]} />;
  }
  return (
    <View style={[teardrop(168), { backgroundColor: colors.surfaceVariant, alignItems: 'center', justifyContent: 'center' }]}>
      {playing ? <SonglyMark size={64} /> : <Icon name="music-off" size={56} color={colors.textSecondary} />}
    </View>
  );
}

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
