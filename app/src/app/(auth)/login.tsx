import { router } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { api } from '../../api/client';
import { errorMessage } from '../../api/errors';
import { useSession } from '../../session/SessionProvider';
import { Button, CenteredScroll, ErrorText, SonglyLogo, T, TextField } from '../../ui/components';
import { colors, spacing } from '../../ui/theme';

export default function LoginScreen() {
  const session = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const canSubmit = email.trim() !== '' && password !== '' && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.login(email.trim(), password);
      session.signedIn();
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się zalogować'));
      setSubmitting(false);
    }
  };

  return (
    <CenteredScroll>
      <SonglyLogo />
      <T variant="titleMedium" color={colors.textSecondary} style={{ marginBottom: spacing.xl }}>
        Zaloguj się
      </T>
      {session.notice ? (
        <T color={colors.accent} style={{ alignSelf: 'stretch' }} accessibilityLiveRegion="polite">
          {session.notice}
        </T>
      ) : null}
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
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <TextField
        ref={passwordRef}
        label="Hasło"
        value={password}
        onChangeText={(v) => {
          setPassword(v);
          setError(null);
        }}
        editable={!submitting}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <ErrorText>{error}</ErrorText>
      <Button
        label={submitting ? 'Logowanie…' : 'Zaloguj się'}
        onPress={submit}
        disabled={!canSubmit}
        busy={submitting}
        style={{ alignSelf: 'stretch', marginTop: spacing.md }}
      />
      <Button
        kind="text"
        label="Nie masz konta? Zarejestruj się"
        disabled={submitting}
        onPress={() => {
          session.setNotice(null);
          router.push('/register');
        }}
      />
      <Button
        kind="text"
        label="Nie pamiętasz hasła?"
        disabled={submitting}
        onPress={() => {
          session.setNotice(null);
          router.push('/forgot-password');
        }}
      />
    </CenteredScroll>
  );
}
