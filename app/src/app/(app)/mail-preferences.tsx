import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { api } from '../../api/client';
import { errorMessage } from '../../api/errors';
import type { MailPreferences } from '../../api/models';
import { Button, Centered, Header, T, ToggleRow } from '../../ui/components';
import { colors, spacing } from '../../ui/theme';

export default function MailPreferencesScreen() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['mail-preferences'], queryFn: () => api.mailPreferences() });
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const update = async (next: MailPreferences) => {
    const previous = query.data;
    queryClient.setQueryData(['mail-preferences'], next);
    setSaving(true);
    setStatus(null);
    try {
      await api.updateMailPreferences(next);
      setStatus('Zapisano');
    } catch (e) {
      queryClient.setQueryData(['mail-preferences'], previous);
      setStatus(errorMessage(e, 'Nie udało się zapisać zmian'));
    } finally {
      setSaving(false);
    }
  };

  const prefs = query.data;
  return (
    <View style={{ flex: 1 }}>
      <Header title="Powiadomienia e-mail" back />
      {query.isPending ? (
        <Centered />
      ) : !prefs ? (
        <Centered>
          <T>{query.error ? errorMessage(query.error, 'Nie udało się wczytać ustawień') : 'Nie udało się wczytać ustawień.'}</T>
          <Button kind="text" label="Spróbuj ponownie" onPress={() => query.refetch()} />
        </Centered>
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
          <T color={colors.textSecondary}>
            Te ustawienia dotyczą tylko poczty. W aplikacji powiadomienia o decyzjach moderacji pojawiają się zawsze.
          </T>
          <ToggleRow
            title="Decyzje dotyczące mnie"
            subtitle="Ban w społeczności, usunięcie Twojego posta, zawieszenie konta oraz rozstrzygnięcia Twoich zgłoszeń i odwołań."
            value={prefs.decisionsAboutMe}
            disabled={saving}
            onValueChange={(v) => update({ ...prefs, decisionsAboutMe: v })}
          />
          <ToggleRow
            title="Sprawy do rozpatrzenia"
            subtitle="Nowe zgłoszenia i odwołania w społecznościach, które moderujesz, a dla administracji także eskalacje i odwołania od zawieszeń."
            value={prefs.moderationQueue}
            disabled={saving}
            onValueChange={(v) => update({ ...prefs, moderationQueue: v })}
          />
          {status ? (
            <T variant="bodySmall" color={colors.textSecondary} accessibilityLiveRegion="polite">
              {status}
            </T>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}
