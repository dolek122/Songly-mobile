import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { api } from '../../api/client';
import { errorMessage, hasErrorCode } from '../../api/errors';
import { extractLinkToken } from '../../lib/links';
import { useSession } from '../../session/SessionProvider';
import { Button, CenteredScroll, ErrorText, SonglyLogo, T, TextField } from '../../ui/components';
import { spacing } from '../../ui/theme';

const MIN = 8;
const MAX = 72;

export default function ForgotPasswordScreen() {
  const session = useSession();
  const params = useLocalSearchParams<{ token?: string; at?: string }>();
  const [email, setEmail] = useState('');
  const [linkRequested, setLinkRequested] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const passwordInvalid = newPassword !== '' && (newPassword.length < MIN || newPassword.length > MAX);
  const mismatch = confirm !== '' && confirm !== newPassword;
  const canRequest = email.trim() !== '' && !submitting;
  const canReset =
    extractLinkToken(linkInput) != null &&
    newPassword.length >= MIN &&
    newPassword.length <= MAX &&
    confirm === newPassword &&
    !submitting;

  // Link z maila (także kolejny, przy otwartym ekranie) wypełnia formularz.
  const linkKey = params.token ? `${params.token}|${params.at ?? ''}` : null;
  const [handledLink, setHandledLink] = useState<string | null>(null);
  if (linkKey && params.token && linkKey !== handledLink) {
    setHandledLink(linkKey);
    setLinkRequested(true);
    setLinkInput(params.token);
    setError(null);
    setInfo('Ustaw nowe hasło do swojego konta.');
  }

  const run = async (call: () => Promise<unknown>, onSuccess: () => void) => {
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      await call();
      onSuccess();
    } catch (e) {
      setError(
        hasErrorCode(e, 'INVALID_PASSWORD_RESET_TOKEN')
          ? 'Link jest nieprawidłowy albo wygasł (ważny 30 minut). Zamów nowy.'
          : errorMessage(e, 'Coś poszło nie tak'),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const requestLink = () =>
    canRequest &&
    run(
      () => api.requestPasswordReset(email.trim()),
      () => {
        setLinkRequested(true);
        setInfo('Jeśli to konto istnieje, wysłaliśmy na ten adres link do ustawienia nowego hasła.');
      },
    );

  const resetPassword = () => {
    const token = extractLinkToken(linkInput);
    if (!canReset || !token) return;
    void run(
      () => api.resetPassword(token, newPassword),
      () => {
        session.setNotice('Hasło zostało zmienione. Zaloguj się nowym hasłem.');
        router.dismissTo('/login');
      },
    );
  };

  const backToEmail = () => {
    setLinkRequested(false);
    setError(null);
    setInfo(null);
  };

  return (
    <CenteredScroll>
      <SonglyLogo />
      <T variant="titleLarge" style={{ marginTop: spacing.sm }}>
        Reset hasła
      </T>
      {!linkRequested ? (
        <>
          <T style={{ textAlign: 'center' }}>Podaj adres konta — wyślemy na niego link do ustawienia nowego hasła.</T>
          <TextField
            label="E-mail"
            value={email}
            onChangeText={(v) => {
              setEmail(v);
              setError(null);
            }}
            editable={!submitting}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={requestLink}
          />
          <Button
            label={submitting ? 'Wysyłanie…' : 'Wyślij link'}
            onPress={requestLink}
            disabled={!canRequest}
            busy={submitting}
            style={{ alignSelf: 'stretch' }}
          />
        </>
      ) : (
        <>
          <TextField
            label="Link z maila"
            value={linkInput}
            onChangeText={(v) => {
              setLinkInput(v);
              setError(null);
              setInfo(null);
            }}
            editable={!submitting}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
          />
          <TextField
            label="Nowe hasło"
            value={newPassword}
            onChangeText={(v) => {
              setNewPassword(v);
              setError(null);
            }}
            editable={!submitting}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={passwordInvalid ? 'Hasło musi mieć od 8 do 72 znaków' : null}
          />
          <TextField
            label="Powtórz nowe hasło"
            value={confirm}
            onChangeText={(v) => {
              setConfirm(v);
              setError(null);
            }}
            editable={!submitting}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={mismatch ? 'Hasła nie są takie same' : null}
            returnKeyType="done"
            onSubmitEditing={resetPassword}
          />
          <Button
            label={submitting ? 'Zapisywanie…' : 'Ustaw nowe hasło'}
            onPress={resetPassword}
            disabled={!canReset}
            busy={submitting}
            style={{ alignSelf: 'stretch' }}
          />
          <Button kind="text" label="Wyślij link ponownie" disabled={submitting} onPress={backToEmail} />
        </>
      )}
      {info ? <T variant="bodySmall" style={{ textAlign: 'center' }}>{info}</T> : null}
      <ErrorText>{error}</ErrorText>
      <Button
        kind="text"
        label="Wróć do logowania"
        disabled={submitting}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
      />
    </CenteredScroll>
  );
}
