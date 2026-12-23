import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { api } from '../../api/client';
import { errorMessage, hasErrorCode } from '../../api/errors';
import { useLegalPages } from '../../features/legal';
import { isValidPassword } from '../../features/profile';
import { extractLinkToken } from '../../lib/links';
import { useSession } from '../../session/SessionProvider';
import { Button, CenteredScroll, CheckRow, ErrorText, Row, SonglyLogo, T, TextField } from '../../ui/components';
import { colors, spacing } from '../../ui/theme';

export default function RegisterScreen() {
  const session = useSession();
  const params = useLocalSearchParams<{ token?: string; at?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const legal = useLegalPages();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [awaitingVerification, setAwaitingVerification] = useState(false);
  const [verificationInput, setVerificationInput] = useState('');
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);

  const passwordInvalid = password !== '' && !isValidPassword(password);
  const mismatch = confirm !== '' && confirm !== password;
  const canSubmit =
    email.trim() !== '' && isValidPassword(password) && confirm === password && termsAccepted && !submitting;
  const canVerify = extractLinkToken(verificationInput) != null && !submitting;
  const fromLink = email.trim() === '';

  const sendRegistration = async (onSuccess: () => void) => {
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      await api.register({ email: email.trim(), password, termsAccepted });
      onSuccess();
    } catch (e) {
      setError(errorMessage(e, 'Nie udało się zarejestrować'));
    } finally {
      setSubmitting(false);
    }
  };

  const verify = async (input = verificationInput) => {
    const token = extractLinkToken(input);
    if (!token) return;
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      await api.verifyRegistration(token);
      session.signedIn();
    } catch (e) {
      setError(
        hasErrorCode(e, 'INVALID_VERIFICATION_TOKEN')
          ? 'Link jest nieprawidłowy albo wygasł. Wyślij nowy i spróbuj ponownie.'
          : errorMessage(e, 'Nie udało się potwierdzić adresu'),
      );
      setSubmitting(false);
    }
  };

  // Otwarty link z maila potwierdza adres od razu (openVerificationLink).
  const linkKey = params.token ? `${params.token}|${params.at ?? ''}` : null;
  const [handledLink, setHandledLink] = useState<string | null>(null);
  if (linkKey && params.token && linkKey !== handledLink) {
    setHandledLink(linkKey);
    setAwaitingVerification(true);
    setVerificationInput(params.token);
  }
  useEffect(() => {
    if (!params.token) return;
    const token = params.token;
    queueMicrotask(() => void verify(token));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.token, params.at]);

  const editEmail = () => {
    setAwaitingVerification(false);
    setVerificationInput('');
    setError(null);
    setInfo(null);
  };

  return (
    <CenteredScroll>
      <SonglyLogo />
      {awaitingVerification ? (
        <>
          <T variant="titleLarge" style={{ marginTop: spacing.lg }}>
            Sprawdź skrzynkę
          </T>
          <T style={{ textAlign: 'center', marginBottom: spacing.lg }}>
            {fromLink
              ? 'Potwierdzamy adres z linku. Jeśli link wygasł, wpisz adres i wyślij nowy.'
              : `Wysłaliśmy link potwierdzający na ${email.trim()}. Konto powstanie po potwierdzeniu adresu — wklej tutaj link z wiadomości.`}
          </T>
          <TextField
            label="Link z maila"
            value={verificationInput}
            onChangeText={(v) => {
              setVerificationInput(v);
              setError(null);
              setInfo(null);
            }}
            editable={!submitting}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            returnKeyType="done"
            onSubmitEditing={() => canVerify && verify()}
          />
          <Button
            label={submitting ? 'Potwierdzanie…' : 'Potwierdź adres'}
            onPress={() => verify()}
            disabled={!canVerify}
            busy={submitting}
            style={{ alignSelf: 'stretch', marginTop: spacing.md }}
          />
          {!fromLink ? (
            <Button
              kind="text"
              label="Wyślij link ponownie"
              disabled={submitting}
              onPress={() =>
                sendRegistration(() =>
                  setInfo('Jeśli od poprzedniego minęła co najmniej minuta, wysłaliśmy nowy link.'),
                )
              }
            />
          ) : null}
          <Button
            kind="text"
            label={fromLink ? 'Wpisz adres i wyślij nowy link' : 'Zmień adres e-mail'}
            disabled={submitting}
            onPress={editEmail}
          />
        </>
      ) : (
        <>
          <T variant="titleMedium" color={colors.textSecondary} style={{ marginBottom: spacing.xl }}>
            Załóż konto
          </T>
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
            autoComplete="new-password"
            textContentType="newPassword"
            error={passwordInvalid ? 'Hasło musi mieć od 8 do 72 znaków' : null}
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <TextField
            ref={confirmRef}
            label="Powtórz hasło"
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
            onSubmitEditing={() => canSubmit && sendRegistration(() => setAwaitingVerification(true))}
          />
          <CheckRow
            label="Mam co najmniej 16 lat i akceptuję regulamin"
            value={termsAccepted}
            onValueChange={(v) => {
              setTermsAccepted(v);
              setError(null);
            }}
            disabled={submitting}
          />
          <Row gap={0} style={{ alignSelf: 'stretch', flexWrap: 'wrap' }}>
            <Button kind="text" label="Regulamin" onPress={legal.openTerms} />
            <Button kind="text" label="Polityka prywatności" onPress={legal.openPrivacy} />
          </Row>
          <Button
            label={submitting ? 'Rejestracja…' : 'Załóż konto'}
            onPress={() => sendRegistration(() => setAwaitingVerification(true))}
            disabled={!canSubmit}
            busy={submitting}
            style={{ alignSelf: 'stretch', marginTop: spacing.md }}
          />
        </>
      )}
      {info ? (
        <T variant="bodySmall" style={{ alignSelf: 'stretch' }}>
          {info}
        </T>
      ) : null}
      <ErrorText>{error}</ErrorText>
      <Button
        kind="text"
        label="Masz już konto? Zaloguj się"
        disabled={submitting}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
      />
    </CenteredScroll>
  );
}
