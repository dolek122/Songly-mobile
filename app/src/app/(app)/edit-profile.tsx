import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '../../api/client';
import { MY_GENRES } from '../../features/common';
import { errorMessage, hasErrorCode } from '../../api/errors';
import type { Genre, Profile } from '../../api/models';
import { pickImage } from '../../features/images';
import { isValidPassword } from '../../features/profile';
import { useSession } from '../../session/SessionProvider';
import {
  Avatar,
  Button,
  Centered,
  ErrorText,
  Header,
  KeyboardAware,
  Pill,
  Row,
  SectionTitle,
  T,
  TextField,
} from '../../ui/components';
import { Dialog } from '../../ui/overlays';
import { colors, spacing } from '../../ui/theme';

type EditData = { profile: Profile; favorites: Genre[]; genres: Genre[] };

const PASSWORD_CHANGED_NOTICE =
  'Hasło zostało zmienione, a wszystkie sesje zakończone. Zaloguj się nowym hasłem.';

export default function EditProfileScreen() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['edit-profile'],
    queryFn: async (): Promise<EditData> => {
      const [profile, favorites, genres] = await Promise.all([
        api.myProfile(),
        api.myFavoriteGenres(),
        api.genres(0, 100),
      ]);
      return { profile, favorites, genres: genres.content };
    },
    gcTime: 0,
  });

  return (
    <View style={{ flex: 1 }}>
      <Header title="Edytuj profil" back />
      {query.isPending ? (
        <Centered />
      ) : !query.data ? (
        <Centered>
          <T>{errorMessage(query.error, 'Nie udało się wczytać profilu')}</T>
          <Button label="Spróbuj ponownie" onPress={() => query.refetch()} />
        </Centered>
      ) : (
        <EditProfileForm
          data={query.data}
          onProfileChanged={(profile) => queryClient.setQueryData(['me'], profile)}
          onGenresChanged={() => void queryClient.invalidateQueries({ queryKey: MY_GENRES })}
        />
      )}
    </View>
  );
}

function EditProfileForm({
  data,
  onProfileChanged,
  onGenresChanged,
}: {
  data: EditData;
  onProfileChanged: (p: Profile) => void;
  onGenresChanged: () => void;
}) {
  const { ended } = useSession();
  const [profile, setProfile] = useState(data.profile);
  const [displayName, setDisplayName] = useState(data.profile.displayName);
  const [bio, setBio] = useState(data.profile.bio ?? '');
  const [genreIds, setGenreIds] = useState(() => new Set(data.favorites.map((g) => g.id)));
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingGenres, setSavingGenres] = useState(false);
  const [updatingAvatar, setUpdatingAvatar] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [passwordDialog, setPasswordDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);

  const updateProfile = (next: Profile) => {
    setProfile(next);
    onProfileChanged(next);
  };

  const saveProfile = async () => {
    if (!displayName.trim() || savingProfile) return;
    setSavingProfile(true);
    setStatus(null);
    try {
      const updated = await api.updateProfile(displayName.trim(), bio.trim() || null);
      updateProfile(updated);
      setDisplayName(updated.displayName);
      setBio(updated.bio ?? '');
      setStatus('Zapisano profil');
    } catch (e) {
      setStatus(errorMessage(e, 'Nie udało się zapisać profilu'));
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleGenre = (id: string) => {
    setStatus(null);
    setGenreIds((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  const saveGenres = async () => {
    if (genreIds.size === 0 || savingGenres) return;
    setSavingGenres(true);
    setStatus(null);
    try {
      await api.setFavoriteGenres([...genreIds]);
      onGenresChanged();
      setStatus('Zapisano gatunki');
    } catch (e) {
      setStatus(errorMessage(e, 'Nie udało się zapisać gatunków'));
    } finally {
      setSavingGenres(false);
    }
  };

  const changeAvatar = async () => {
    if (updatingAvatar) return;
    setStatus(null);
    let image;
    try {
      image = await pickImage({ square: true });
    } catch {
      setStatus('Nie udało się odczytać wybranego zdjęcia.');
      return;
    }
    if (!image) return;
    setUpdatingAvatar(true);
    try {
      updateProfile(await api.uploadAvatar(image));
      setStatus('Zmieniono zdjęcie');
    } catch (e) {
      setStatus(errorMessage(e, 'Nie udało się zmienić zdjęcia'));
    } finally {
      setUpdatingAvatar(false);
    }
  };

  const removeAvatar = async () => {
    if (updatingAvatar) return;
    setUpdatingAvatar(true);
    setStatus(null);
    try {
      await api.deleteAvatar();
      updateProfile({ ...profile, avatarUrl: null });
      setStatus('Usunięto zdjęcie');
    } catch (e) {
      setStatus(errorMessage(e, 'Nie udało się usunąć zdjęcia'));
    } finally {
      setUpdatingAvatar(false);
    }
  };

  return (
    <KeyboardAware>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }} keyboardShouldPersistTaps="handled">
        <Row gap={spacing.lg} style={{ alignItems: 'center' }}>
          <Avatar userId={profile.userId} name={displayName || profile.displayName} url={profile.avatarUrl} size={88} />
          <View style={{ flex: 1, gap: spacing.xs, alignItems: 'flex-start' }}>
            <Button
              kind="secondary"
              icon="add-a-photo"
              label={updatingAvatar ? 'Wysyłanie…' : 'Zmień zdjęcie'}
              busy={updatingAvatar}
              onPress={changeAvatar}
            />
            {profile.avatarUrl ? (
              <Button kind="dangerText" label="Usuń zdjęcie" disabled={updatingAvatar} onPress={removeAvatar} />
            ) : null}
          </View>
        </Row>

        <TextField
          label="Nazwa wyświetlana"
          value={displayName}
          onChangeText={(v) => {
            setDisplayName(v);
            setStatus(null);
          }}
          maxLength={50}
          editable={!savingProfile}
        />
        <TextField
          label="Bio"
          value={bio}
          onChangeText={(v) => {
            setBio(v);
            setStatus(null);
          }}
          multiline
          maxLength={500}
          editable={!savingProfile}
          style={{ minHeight: 96 }}
        />
        <Button
          label={savingProfile ? 'Zapisywanie…' : 'Zapisz profil'}
          busy={savingProfile}
          disabled={!displayName.trim()}
          onPress={saveProfile}
          style={{ alignSelf: 'flex-end' }}
        />
        {status ? (
          <T variant="bodySmall" color={colors.textSecondary} accessibilityLiveRegion="polite">
            {status}
          </T>
        ) : null}

        <SectionTitle>Ulubione gatunki</SectionTitle>
        {data.genres.length === 0 ? (
          <T>Brak dostępnych gatunków.</T>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {data.genres.map((genre) => (
              <Pill
                key={genre.id}
                label={genre.name}
                selected={genreIds.has(genre.id)}
                onPress={() => toggleGenre(genre.id)}
                disabled={savingGenres}
              />
            ))}
          </View>
        )}
        <Button
          label={savingGenres ? 'Zapisywanie…' : 'Zapisz gatunki'}
          busy={savingGenres}
          disabled={genreIds.size === 0}
          onPress={saveGenres}
          style={{ alignSelf: 'flex-end' }}
        />

        <SectionTitle>Bezpieczeństwo</SectionTitle>
        <T color={colors.textSecondary}>Zmiana hasła wyloguje Cię ze wszystkich urządzeń, także z tego.</T>
        <Button kind="secondary" label="Zmień hasło" onPress={() => setPasswordDialog(true)} style={{ alignSelf: 'flex-end' }} />

        <SectionTitle style={{ color: colors.error }}>Strefa niebezpieczna</SectionTitle>
        <T color={colors.textSecondary}>
          Usunięcie konta jest nieodwracalne — trwale kasuje Twoje dane (profil, posty, znajomych i pozostałe).
        </T>
        <Button kind="danger" label="Usuń konto" onPress={() => setDeleteDialog(true)} style={{ alignSelf: 'flex-end' }} />
      </ScrollView>

      {passwordDialog ? (
      <ChangePasswordDialog
        visible
        onDismiss={() => setPasswordDialog(false)}
        onChanged={() => {
          setPasswordDialog(false);
          ended(PASSWORD_CHANGED_NOTICE);
        }}
      />
      ) : null}
      {deleteDialog ? (
      <DeleteAccountDialog
        visible
        onDismiss={() => setDeleteDialog(false)}
        onDeleted={() => {
          setDeleteDialog(false);
          ended(null);
        }}
      />
      ) : null}
    </KeyboardAware>
  );
}

function ChangePasswordDialog({
  visible,
  onDismiss,
  onChanged,
}: {
  visible: boolean;
  onDismiss: () => void;
  onChanged: () => void;
}) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextInvalid = next.length > 0 && !isValidPassword(next);
  const mismatch = repeat.length > 0 && repeat !== next;
  const canSubmit = current.length > 0 && isValidPassword(next) && repeat === next && !busy;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      onChanged();
    } catch (e) {
      setError(
        hasErrorCode(e, 'INVALID_CREDENTIALS')
          ? 'Obecne hasło jest nieprawidłowe.'
          : errorMessage(e, 'Nie udało się zmienić hasła'),
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      title="Zmień hasło"
      onDismiss={() => !busy && onDismiss()}
      actions={
        <>
          <Button kind="text" label="Anuluj" disabled={busy} onPress={onDismiss} />
          <Button kind="text" label={busy ? 'Zmienianie…' : 'Zmień hasło'} disabled={!canSubmit} onPress={submit} />
        </>
      }
    >
      <TextField label="Obecne hasło" value={current} onChangeText={(v) => { setCurrent(v); setError(null); }} secureTextEntry autoComplete="current-password" editable={!busy} />
      <TextField
        label="Nowe hasło"
        value={next}
        onChangeText={(v) => { setNext(v); setError(null); }}
        secureTextEntry
        autoComplete="new-password"
        editable={!busy}
        error={nextInvalid ? 'Hasło musi mieć od 8 do 72 znaków' : null}
      />
      <TextField
        label="Powtórz nowe hasło"
        value={repeat}
        onChangeText={(v) => { setRepeat(v); setError(null); }}
        secureTextEntry
        autoComplete="new-password"
        editable={!busy}
        error={mismatch ? 'Hasła nie są takie same' : null}
      />
      {error ? <ErrorText>{error}</ErrorText> : null}
    </Dialog>
  );
}

function DeleteAccountDialog({
  visible,
  onDismiss,
  onDeleted,
}: {
  visible: boolean;
  onDismiss: () => void;
  onDeleted: () => void;
}) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!password.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.deleteAccount(password);
      onDeleted();
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się usunąć konta'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible={visible}
      title="Usunąć konto?"
      onDismiss={() => !busy && onDismiss()}
      actions={
        <>
          <Button kind="text" label="Anuluj" disabled={busy} onPress={onDismiss} />
          <Button kind="dangerText" label={busy ? 'Usuwanie…' : 'Usuń konto'} disabled={!password.trim() || busy} onPress={submit} />
        </>
      }
    >
      <T>Ta operacja jest nieodwracalna. Potwierdź hasłem, aby trwale usunąć konto.</T>
      <TextField
        label="Hasło"
        value={password}
        onChangeText={(v) => { setPassword(v); setError(null); }}
        secureTextEntry
        autoComplete="current-password"
        editable={!busy}
        error={error}
      />
    </Dialog>
  );
}
