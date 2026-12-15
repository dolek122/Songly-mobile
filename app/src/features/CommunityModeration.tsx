import { useQueryClient } from '@tanstack/react-query';
import { useState, type ReactElement } from 'react';
import { FlatList, View } from 'react-native';

import { api } from '../api/client';
import { errorMessage } from '../api/errors';
import type { CommunityBan, ModerationLogEntry, PostReport } from '../api/models';
import { Button, EmptyState, ListFooter, Loader, Pill, Row, T } from '../ui/components';
import { confirm, useToast } from '../ui/overlays';
import { colors, spacing } from '../ui/theme';
import { usePagedList } from './common';
import { BanCard, hasPendingAppeal, LogRow, ReportCard } from './moderation';
import { postKeys } from './posts';

type Section = 'REPORTS' | 'BANS' | 'LOG';

const sectionLabel: Record<Section, string> = { REPORTS: 'Zgłoszenia', BANS: 'Bany', LOG: 'Dziennik' };

/** Zakładka „Moderacja” społeczności: zgłoszenia, bany z odwołaniami i dziennik. */
export function CommunityModeration({
  communityId,
  header,
  displayNameOf,
}: {
  communityId: string;
  header: ReactElement;
  displayNameOf: (id?: string | null) => string;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [section, setSection] = useState<Section>('REPORTS');
  const [busyId, setBusyId] = useState<string | null>(null);
  const keyFor = (s: Section) => ['moderation', communityId, s] as const;

  const reports = usePagedList(keyFor('REPORTS'), (p) => api.postReports(communityId, p, 20), (r: PostReport) => r.id, {
    enabled: section === 'REPORTS',
    errorAction: 'Nie udało się wczytać danych moderacji',
  });
  const bans = usePagedList(keyFor('BANS'), (p) => api.communityBans(communityId, p, 20), (b: CommunityBan) => b.userId, {
    enabled: section === 'BANS',
    errorAction: 'Nie udało się wczytać danych moderacji',
  });
  const log = usePagedList(
    keyFor('LOG'),
    (p) => api.communityModerationLog(communityId, p, 20),
    (e: ModerationLogEntry) => `${e.occurredAt}-${e.action}-${e.subjectId}`,
    { enabled: section === 'LOG', errorAction: 'Nie udało się wczytać danych moderacji' },
  );

  const act = async (id: string, success: string, block: () => Promise<unknown>) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await block();
      toast(success);
      void queryClient.invalidateQueries({ queryKey: ['moderation', communityId] });
    } catch (e) {
      toast(errorMessage(e, 'Nie udało się wykonać akcji'));
    } finally {
      setBusyId(null);
    }
  };

  const removeReported = (report: PostReport) => {
    const comment = report.comment;
    confirm({
      title: comment ? 'Usunąć komentarz?' : 'Usunąć post?',
      message: 'Autor dostanie powiadomienie o decyzji moderacji.',
      confirmLabel: 'Usuń',
      onConfirm: () =>
        act(report.id, comment ? 'Usunięto komentarz' : 'Usunięto post', async () => {
          if (comment) await api.deleteComment(report.post.id, comment.id);
          else await api.deletePost(report.post.id);
          void queryClient.invalidateQueries({ queryKey: postKeys.byCommunity(communityId) });
        }),
    });
  };

  const current = section === 'REPORTS' ? reports : section === 'BANS' ? bans : log;
  const emptyText =
    section === 'REPORTS'
      ? 'Brak zgłoszeń do rozpatrzenia.'
      : section === 'BANS'
        ? 'Nikt nie ma bana w tej społeczności.'
        : 'Dziennik moderacji jest pusty.';

  const listHeader = (
    <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
      {header}
      <Row gap={spacing.sm}>
        {(['REPORTS', 'BANS', 'LOG'] as Section[]).map((s) => (
          <Pill key={s} label={sectionLabel[s]} selected={section === s} onPress={() => setSection(s)} />
        ))}
      </Row>
    </View>
  );

  const empty = current.isLoading ? (
    <Loader />
  ) : current.error ? (
    <EmptyState icon="cloud-off" message={current.error} action={<Button kind="text" label="Spróbuj ponownie" onPress={() => current.refresh()} />} />
  ) : (
    <T color={colors.textSecondary}>{emptyText}</T>
  );

  const footer = <ListFooter loading={current.isLoadingMore} error={current.appendError} onRetry={current.retryMore} />;
  const common = {
    ListHeaderComponent: listHeader,
    ListEmptyComponent: empty,
    ListFooterComponent: footer,
    contentContainerStyle: { padding: spacing.lg, gap: spacing.md },
    onEndReached: current.loadMore,
    onEndReachedThreshold: 0.5,
  };

  if (section === 'REPORTS') {
    return (
      <FlatList
        {...common}
        data={reports.items}
        keyExtractor={(r) => `report-${r.id}`}
        renderItem={({ item }) => (
          <ReportCard
            report={item}
            busy={busyId === item.id}
            onDismiss={() => act(item.id, 'Odrzucono zgłoszenie', () => api.dismissReport(communityId, item.id))}
            onRemove={() => removeReported(item)}
          />
        )}
      />
    );
  }
  if (section === 'BANS') {
    return (
      <FlatList
        {...common}
        data={bans.items}
        keyExtractor={(b) => `ban-${b.userId}`}
        renderItem={({ item }) => (
          <BanCard
            ban={item}
            busy={busyId === item.userId}
            onUnban={() =>
              act(item.userId, hasPendingAppeal(item) ? 'Uznano odwołanie' : 'Zdjęto ban', () => api.unbanMember(communityId, item.userId))
            }
            onRejectAppeal={() => act(item.userId, 'Odrzucono odwołanie', () => api.rejectBanAppeal(communityId, item.userId))}
          />
        )}
      />
    );
  }
  return (
    <FlatList
      {...common}
      data={log.items}
      keyExtractor={(e, i) => `log-${e.occurredAt}-${e.action}-${e.subjectId}-${i}`}
      renderItem={({ item }) => <LogRow entry={item} displayNameOf={displayNameOf} />}
    />
  );
}
