import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { api } from '../api/client';
import { errorMessage, hasErrorCode } from '../api/errors';
import { REPORT_REASONS, type ReportReason } from '../api/models';
import { Button, ErrorText, T, TextField } from '../ui/components';
import { Dialog } from '../ui/overlays';
import { colors, spacing } from '../ui/theme';

const MAX_DETAILS = 500;

export const reportReasonLabel = (reason: string) =>
  ({
    SPAM: 'Spam',
    HARASSMENT: 'Nękanie',
    HATE_SPEECH: 'Mowa nienawiści',
    ILLEGAL_CONTENT: 'Treść nielegalna',
    OTHER: 'Inny powód',
  })[reason] ?? reason;

export const reportThanks = (inCommunity: boolean) =>
  inCommunity ? 'Dziękujemy — zgłoszenie trafiło do moderatorów.' : 'Dziękujemy — zgłoszenie trafiło do administracji.';

export type ReportTarget = { postId: string; commentId?: string; inCommunity: boolean };

/** Zgłoszenie posta albo komentarza (ReportPostDialog). */
export function ReportDialog({
  target,
  onDismiss,
  onReported,
}: {
  target: ReportTarget | null;
  onDismiss: () => void;
  onReported: (target: ReportTarget) => void;
}) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isComment = target?.commentId != null;

  const reset = () => {
    setReason(null);
    setDetails('');
    setError(null);
    setSubmitting(false);
  };

  const close = () => {
    if (submitting) return;
    reset();
    onDismiss();
  };

  const submit = async () => {
    if (!target || !reason || details.length > MAX_DETAILS || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const text = details.trim() || null;
      if (target.commentId) await api.reportComment(target.postId, target.commentId, reason, text);
      else await api.reportPost(target.postId, reason, text);
      reset();
      onReported(target);
    } catch (e) {
      setError(
        hasErrorCode(e, 'REPORT_RATE_LIMIT_EXCEEDED')
          ? 'Zgłaszasz za często. Spróbuj ponownie później.'
          : errorMessage(e, `Nie udało się zgłosić ${isComment ? 'komentarza' : 'posta'}`),
      );
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      visible={target != null}
      title={isComment ? 'Zgłoś komentarz' : 'Zgłoś post'}
      onDismiss={close}
      actions={
        <>
          <Button kind="text" label="Anuluj" onPress={close} disabled={submitting} />
          <Button
            kind="text"
            label={submitting ? 'Wysyłanie…' : 'Zgłoś'}
            onPress={submit}
            disabled={!reason || details.length > MAX_DETAILS || submitting}
          />
        </>
      }
    >
      <T variant="bodySmall" color={colors.textSecondary}>
        {target?.inCommunity ? 'Zgłoszenie trafi do moderatorów tej społeczności.' : 'Zgłoszenie trafi do administracji Songly.'}
      </T>
      <View accessibilityRole="radiogroup">
        {REPORT_REASONS.map((r) => (
          <Pressable
            key={r}
            onPress={() => {
              setReason(r);
              setError(null);
            }}
            accessibilityRole="radio"
            accessibilityState={{ checked: reason === r }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 }}
          >
            <View
              style={{
                width: 20,
                height: 20,
                borderRadius: 10,
                borderWidth: 2,
                borderColor: reason === r ? colors.accent : colors.outline,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {reason === r ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent }} /> : null}
            </View>
            <T variant="bodyLarge">{reportReasonLabel(r)}</T>
          </Pressable>
        ))}
      </View>
      <TextField
        label="Szczegóły (opcjonalnie)"
        value={details}
        onChangeText={(v) => {
          setDetails(v);
          setError(null);
        }}
        editable={!submitting}
        multiline
        error={details.length > MAX_DETAILS ? `${details.length}/${MAX_DETAILS}` : null}
        helper={`${details.length}/${MAX_DETAILS}`}
      />
      <ErrorText>{error}</ErrorText>
    </Dialog>
  );
}
