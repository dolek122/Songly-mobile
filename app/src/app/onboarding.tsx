import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api } from '../api/client';
import { errorMessage } from '../api/errors';
import { onboardingStore } from '../session/storage';
import { useSession } from '../session/SessionProvider';
import { Button, ErrorText, Loader, Pill, SonglyMark, T } from '../ui/components';
import { colors, spacing } from '../ui/theme';

export default function GenreOnboardingScreen() {
  const session = useSession();
  const insets = useSafeAreaInsets();
  const genres = useQuery({ queryKey: ['genres'], queryFn: async () => (await api.genres(0, 100)).content, staleTime: Infinity });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const rememberDone = async () => {
    try {
      await onboardingStore.markDone(await api.currentUserId());
    } catch {
      // Najwyżej zapytamy ponownie przy następnym logowaniu.
    }
  };

  const toggle = (id: string) => {
    setSaveError(null);
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const save = async () => {
    if (selected.size === 0 || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await api.setFavoriteGenres([...selected]);
      await rememberDone();
      session.finishOnboarding();
      // Po wyborze gatunków od razu pokazujemy dopasowania (onFinished(saved = true)).
      setTimeout(() => router.push('/matches'), 0);
    } catch (e) {
      setSaveError(errorMessage(e, 'Nie udało się zapisać gatunków'));
      setSaving(false);
    }
  };

  const skip = async () => {
    if (saving) return;
    await rememberDone();
    session.finishOnboarding();
  };

  return (
    <View style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + spacing.sm, paddingHorizontal: spacing.xl }}>
      <View style={{ alignItems: 'flex-end' }}>
        <Button kind="text" label="Pomiń" onPress={skip} disabled={saving} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: spacing.lg }}>
        <SonglyMark size={56} style={{ marginTop: spacing.sm }} />
        <T variant="headlineSmall" accessibilityRole="header" style={{ marginTop: spacing.xl }}>
          Co lubisz słuchać?
        </T>
        <T variant="bodyLarge" color={colors.textSecondary} style={{ marginTop: spacing.sm, marginBottom: spacing.xl }}>
          Wybierz gatunki, które grają u Ciebie najczęściej — po nich dopasujemy Ci ludzi o podobnym guście. Im więcej
          wybierzesz, tym trafniejsze dopasowania. Zmienisz je później w profilu.
        </T>
        {genres.isPending ? (
          <Loader />
        ) : genres.isError ? (
          <View style={{ alignItems: 'flex-start' }}>
            <T color={colors.error}>{errorMessage(genres.error, 'Nie udało się wczytać gatunków')}</T>
            <Button kind="text" label="Spróbuj ponownie" onPress={() => genres.refetch()} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {genres.data.map((genre) => (
              <Pill key={genre.id} label={genre.name} selected={selected.has(genre.id)} onPress={() => toggle(genre.id)} disabled={saving} />
            ))}
          </View>
        )}
      </ScrollView>
      <ErrorText>{saveError}</ErrorText>
      <Button
        label={saving ? 'Zapisywanie…' : selected.size === 0 ? 'Wybierz co najmniej jeden' : `Gotowe (${selected.size})`}
        onPress={save}
        disabled={selected.size === 0 || saving}
        busy={saving}
        style={{ marginTop: spacing.sm }}
      />
    </View>
  );
}
