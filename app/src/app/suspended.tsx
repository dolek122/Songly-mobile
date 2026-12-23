import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '../api/client';
import { errorMessage } from '../api/errors';
import { formatDateTime } from '../lib/relativeTime';
import { useSession } from '../session/SessionProvider';
import { Button, Centered, Divider, ErrorText, KeyboardAware, T, TextField } from '../ui/components';
import { colors, spacing } from '../ui/theme';

const APPEAL_LIMIT = 1000;

export default function SuspendedScreen() {
  const session = useSession();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['my-suspension'], queryFn: () => api.mySuspension(), staleTime: 0 });
  const [appealText, setAppealText] = useState('');
  const [appealing, setAppealing] = useState(false);
  const [appealError, setAppealError] = useState<string | null>(null);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const recheck = async () => {
    const result = await query.refetch();
    if (result.data && !result.data.suspended) session.liftedSuspension();
  };

  const suspension = query.data;
  if (query.isPending) return <Centered />;
  if (query.isError || !suspension) {
    return (
      <Centered>
        <T style={{ textAlign: 'center', padding: spacing.xl }}>
          {query.error ? errorMessage(query.error, 'Nie udało się sprawdzić stanu konta') : 'Nie udało się sprawdzić stanu konta.'}
        </T>
        <Button label="Spróbuj ponownie" onPress={recheck} />
        <Button kind="text" label="Wyloguj" onPress={() => session.signOut()} />
      </Centered>
    );
  }

  const canAppeal = appealText.trim() !== '' && appealText.length <= APPEAL_LIMIT && !appealing;

  const submitAppeal = async () => {
    if (!canAppeal) return;
    setAppealing(true);
    setAppealError(null);
    try {
      await api.appealSuspension(appealText.trim());
      setAppealText('');
      await queryClient.invalidateQueries({ queryKey: ['my-suspension'] });
    } catch (e) {
      setAppealError(errorMessage(e, 'Nie udało się wysłać odwołania'));
    } finally {
      setAppealing(false);
    }
  };

  const deleteAccount = async () => {
    if (!deletePassword || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.deleteAccount(deletePassword);
      session.ended();
    } catch (e) {
      setDeleteError(errorMessage(e, 'Nie udało się usunąć konta'));
      setDeleting(false);
    }
  };

  return (
    <KeyboardAware>
      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl, gap: spacing.md }}
        keyboardShouldPersistTaps="handled"
      >
        <T variant="headlineSmall" accessibilityRole="header">
          Konto zawieszone
        </T>
        <T variant="bodyLarge">
          {suspension.expiresAt
            ? `Twoje konto jest zawieszone do ${formatDateTime(suspension.expiresAt)}.`
            : 'Twoje konto zostało zawieszone bezterminowo przez administrację.'}
        </T>
        {suspension.reason ? <T>Powód: {suspension.reason}</T> : null}
        <Divider />
        {suspension.appealStatus == null ? (
          <>
            <TextField
              label="Odwołanie do administracji"
              value={appealText}
              onChangeText={(v) => {
                setAppealText(v);
                setAppealError(null);
              }}
              editable={!appealing}
              multiline
              error={appealText.length > APPEAL_LIMIT ? `${appealText.length}/${APPEAL_LIMIT} · za długie` : null}
              helper={`${appealText.length}/${APPEAL_LIMIT} · można się odwołać tylko raz`}
            />
            <Button
              label={appealing ? 'Wysyłanie…' : 'Odwołaj się'}
              onPress={submitAppeal}
              disabled={!canAppeal}
              busy={appealing}
              style={{ alignSelf: 'flex-end' }}
            />
          </>
        ) : suspension.appealStatus === 'PENDING' ? (
          <T color={colors.accent}>Odwołanie czeka na rozpatrzenie przez administrację.</T>
        ) : (
          <T color={colors.error}>Administracja odrzuciła odwołanie.</T>
        )}
        <ErrorText>{appealError}</ErrorText>
        <Divider />
        <Button kind="secondary" label="Sprawdź ponownie" onPress={recheck} busy={query.isFetching} />
        <Button kind="secondary" label="Wyloguj" onPress={() => session.signOut()} />
        <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
          <T variant="bodySmall" color={colors.textSecondary}>
            Usunięcie konta jest dostępne także w czasie zawieszenia (RODO). Jest nieodwracalne.
          </T>
          <TextField
            label="Hasło, aby usunąć konto"
            value={deletePassword}
            onChangeText={(v) => {
              setDeletePassword(v);
              setDeleteError(null);
            }}
            editable={!deleting}
            secureTextEntry
            error={deleteError}
          />
          <Button
            kind="dangerText"
            label={deleting ? 'Usuwanie…' : 'Usuń konto'}
            onPress={deleteAccount}
            disabled={!deletePassword || deleting}
            style={{ alignSelf: 'flex-end' }}
          />
        </View>
      </ScrollView>
    </KeyboardAware>
  );
}
