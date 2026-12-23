import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';

import { api } from '../../api/client';
import { errorMessage } from '../../api/errors';
import type { EscalatedAppeal, ModerationLogEntry, PostReport, SuspendedAccount } from '../../api/models';
import { formatDateTime } from '../../lib/relativeTime';
import { useMyUserId, usePagedList } from '../../features/common';
import { hasPendingAppeal, logActionLabel, ReportCard } from '../../features/moderation';
import { Button, Card, Header, Loader, Pill, Row, T } from '../../ui/components';
import { confirm, useToast } from '../../ui/overlays';
import { colors, spacing } from '../../ui/theme';

type Section = 'REPORTS' | 'SUSPENSIONS' | 'ESCALATIONS' | 'ADMINS' | 'ANALYTICS' | 'LOG';
const SECTIONS: Section[] = ['REPORTS', 'SUSPENSIONS', 'ESCALATIONS', 'ADMINS', 'ANALYTICS', 'LOG'];
const SECTION_LABEL: Record<Section, string> = {
  REPORTS: 'Zgłoszenia',
  SUSPENSIONS: 'Zawieszenia',
  ESCALATIONS: 'Eskalacje banów',
  ADMINS: 'Administratorzy',
  ANALYTICS: 'Analityka',
  LOG: 'Dziennik',
};
const ANALYTICS_WINDOWS = [7, 30, 90];
const MAX_NAME_LOOKUP = 100;

const ANALYTICS_LABELS: Record<string, string> = {
  USER_REGISTERED: 'Nowe konta',
  POST_LIKED: 'Polubienia',
  POST_COMMENTED: 'Komentarze',
  POST_SHARED: 'Udostępnienia',
  FRIEND_REQUEST_SENT: 'Wysłane zaproszenia',
  FRIEND_REQUEST_ACCEPTED: 'Przyjęte zaproszenia',
  COMMUNITY_MEMBER_JOINED: 'Dołączenia do społeczności',
  POST_FIRST_REPORTED: 'Zgłoszone posty',
  POST_REPORT_DISMISSED: 'Odrzucone zgłoszenia',
  COMMUNITY_POST_REMOVED: 'Posty usunięte przez moderację',
  COMMUNITY_COMMENT_REMOVED: 'Komentarze usunięte przez moderację',
  COMMUNITY_BAN_ISSUED_PERMANENT: 'Bany bezterminowe',
  COMMUNITY_BAN_ISSUED_TEMPORARY: 'Bany czasowe',
  BAN_APPEAL_SUBMITTED: 'Odwołania od banów',
  BAN_APPEAL_ACCEPTED: 'Uznane odwołania',
  BAN_APPEAL_REJECTED: 'Odrzucone odwołania',
  POST_REMOVED: 'Posty usunięte przez administrację',
  COMMENT_FIRST_REPORTED: 'Zgłoszone komentarze',
  COMMENT_REPORT_DISMISSED: 'Odrzucone zgłoszenia komentarzy',
  COMMENT_REMOVED: 'Komentarze usunięte przez administrację',
};

const openUser = (id: string) => router.push({ pathname: '/user/[id]', params: { id } });
const isSection = (s?: string): s is Section => !!s && (SECTIONS as string[]).includes(s);

export default function AdminScreen() {
  const params = useLocalSearchParams<{ section?: string; userId?: string }>();
  const queryClient = useQueryClient();
  const toast = useToast();
  const me = useMyUserId();
  const [section, setSection] = useState<Section>(isSection(params.section) ? params.section : 'REPORTS');
  const [logUserId, setLogUserId] = useState<string | null>(params.userId ?? null);
  const [days, setDays] = useState(30);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [names, setNames] = useState<Map<string, string>>(new Map());

  // Ponowne otwarcie z innymi parametrami (np. z innego profilu) przełącza widok.
  const paramsKey = `${params.section ?? ''}|${params.userId ?? ''}`;
  const [seenParams, setSeenParams] = useState(paramsKey);
  if (paramsKey !== seenParams) {
    setSeenParams(paramsKey);
    if (isSection(params.section)) setSection(params.section);
    if (params.userId) setLogUserId(params.userId);
  }

  const reports = usePagedList(['admin', 'reports'], (p) => api.adminPostReports(p, 20), (r: PostReport) => r.id, {
    enabled: section === 'REPORTS',
    errorAction: 'Nie udało się wczytać danych',
  });
  const log = usePagedList(
    ['admin', 'log', logUserId],
    (p) => api.platformModerationLog(logUserId, p, 20),
    (e: ModerationLogEntry) => `${e.occurredAt}-${e.action}-${e.subjectId}-${e.communityId}`,
    { enabled: section === 'LOG', errorAction: 'Nie udało się wczytać danych' },
  );
  const suspensions = useQuery({ queryKey: ['admin', 'suspensions'], queryFn: () => api.suspensions(), enabled: section === 'SUSPENSIONS' });
  const escalations = useQuery({ queryKey: ['admin', 'escalations'], queryFn: () => api.escalatedBanAppeals(), enabled: section === 'ESCALATIONS' });
  const admins = useQuery({ queryKey: ['admin', 'admins'], queryFn: async () => (await api.admins()).userIds, enabled: section === 'ADMINS' });
  const analytics = useQuery({ queryKey: ['admin', 'analytics', days], queryFn: () => api.analyticsSummary(days), enabled: section === 'ANALYTICS' });

  // Nazwy kont (zawieszenia, eskalacje, admini, dziennik) dociągamy partiami.
  const idsToName = useMemo(() => {
    const ids: string[] = [];
    suspensions.data?.forEach((s) => ids.push(s.userId));
    escalations.data?.forEach((e) => ids.push(e.userId));
    admins.data?.forEach((id) => ids.push(id));
    log.items.forEach((e) => {
      if (e.actorId) ids.push(e.actorId);
      if (e.subjectId) ids.push(e.subjectId);
    });
    if (logUserId) ids.push(logUserId);
    return [...new Set(ids)];
  }, [suspensions.data, escalations.data, admins.data, log.items, logUserId]);

  useEffect(() => {
    const missing = idsToName.filter((id) => !names.has(id));
    if (missing.length === 0) return;
    let cancelled = false;
    (async () => {
      const resolved = new Map<string, string>();
      for (let i = 0; i < missing.length; i += MAX_NAME_LOOKUP) {
        const chunk = missing.slice(i, i + MAX_NAME_LOOKUP);
        const summaries = await api.adminProfileSummaries(chunk).catch(() => []);
        summaries.forEach((s) => resolved.set(s.userId, s.displayName));
      }
      if (!cancelled && resolved.size > 0) setNames((n) => new Map([...n, ...resolved]));
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsToName]);

  const nameOf = (userId?: string | null) =>
    userId ? (names.get(userId) ?? `konto ${userId.slice(0, 8)}…`) : 'usunięte konto';

  const act = async (id: string, success: string, block: () => Promise<unknown>, invalidate: unknown[]) => {
    if (busyId) return;
    setBusyId(id);
    try {
      await block();
      toast(success);
      void queryClient.invalidateQueries({ queryKey: invalidate });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'log'] });
    } catch (e) {
      toast(errorMessage(e, 'Nie udało się wykonać akcji'));
    } finally {
      setBusyId(null);
    }
  };

  const active =
    section === 'REPORTS'
      ? { loading: reports.isLoading, error: reports.error, refresh: reports.refresh, refreshing: reports.isRefreshing }
      : section === 'LOG'
        ? { loading: log.isLoading, error: log.error, refresh: log.refresh, refreshing: log.isRefreshing }
        : (() => {
            const q = section === 'SUSPENSIONS' ? suspensions : section === 'ESCALATIONS' ? escalations : section === 'ADMINS' ? admins : analytics;
            return {
              loading: q.isPending,
              error: q.isError && !q.data ? errorMessage(q.error, 'Nie udało się wczytać danych') : null,
              refresh: () => q.refetch(),
              refreshing: q.isRefetching,
            };
          })();

  let content: ReactNode;
  if (active.loading) content = <Loader />;
  else if (active.error)
    content = (
      <View style={{ alignItems: 'center', gap: spacing.sm }}>
        <T>{active.error}</T>
        <Button kind="text" label="Spróbuj ponownie" onPress={() => void active.refresh()} />
      </View>
    );
  else if (section === 'REPORTS')
    content = (
      <>
        <Hint>Zgłoszenia postów spoza społeczności. Posty w społecznościach rozpatrują ich moderatorzy.</Hint>
        {reports.items.length === 0 ? <Hint>Brak zgłoszeń do rozpatrzenia.</Hint> : null}
        {reports.items.map((r) => (
          <ReportCard
            key={r.id}
            report={r}
            busy={busyId === r.id}
            onDismiss={() => act(r.id, 'Odrzucono zgłoszenie', () => api.dismissAdminReport(r.id), ['admin', 'reports'])}
            onRemove={() =>
              confirm({
                title: r.comment ? 'Usunąć komentarz?' : 'Usunąć post?',
                confirmLabel: 'Usuń',
                onConfirm: () =>
                  act(
                    r.id,
                    r.comment ? 'Usunięto komentarz' : 'Usunięto post',
                    () => (r.comment ? api.removeCommentAsAdmin(r.comment.id) : api.removePostAsAdmin(r.post.id)),
                    ['admin', 'reports'],
                  ),
              })
            }
          />
        ))}
        <MoreButton list={reports} />
      </>
    );
  else if (section === 'SUSPENSIONS')
    content =
      suspensions.data!.length === 0 ? (
        <Hint>Żadne konto nie jest zawieszone.</Hint>
      ) : (
        suspensions.data!.map((s) => (
          <SuspensionCard
            key={s.userId}
            account={s}
            name={nameOf(s.userId)}
            busy={busyId === s.userId}
            onLift={() =>
              act(
                s.userId,
                hasPendingAppeal(s) ? 'Uznano odwołanie, zawieszenie zdjęte' : 'Zdjęto zawieszenie',
                () => api.liftSuspension(s.userId),
                ['admin', 'suspensions'],
              )
            }
            onReject={() => act(s.userId, 'Odrzucono odwołanie', () => api.rejectSuspensionAppeal(s.userId), ['admin', 'suspensions'])}
          />
        ))
      );
  else if (section === 'ESCALATIONS')
    content =
      escalations.data!.length === 0 ? (
        <Hint>Brak odwołań przekazanych administracji.</Hint>
      ) : (
        escalations.data!.map((e) => (
          <EscalationCard
            key={`${e.communityId}-${e.userId}`}
            appeal={e}
            name={nameOf(e.userId)}
            busy={busyId === e.userId + e.communityId}
            onUphold={() => act(e.userId + e.communityId, 'Utrzymano ban', () => api.upholdBan(e.communityId, e.userId), ['admin', 'escalations'])}
            onOverturn={() => act(e.userId + e.communityId, 'Uchylono ban', () => api.overturnBan(e.communityId, e.userId), ['admin', 'escalations'])}
          />
        ))
      );
  else if (section === 'ADMINS')
    content = (
      <>
        <Hint>
          Rolę nadaje się z profilu użytkownika. Siebie zdegradować nie można — dzięki temu zawsze zostaje co najmniej jeden
          administrator.
        </Hint>
        {admins.data!.map((id) => (
          <Row key={id} style={{ paddingVertical: spacing.xs }}>
            <Pressable style={{ flex: 1 }} onPress={() => openUser(id)}>
              <T variant="titleSmall">{nameOf(id) + (id === me ? ' (Ty)' : '')}</T>
            </Pressable>
            {id !== me ? (
              <Button
                kind="dangerText"
                label="Odbierz rolę"
                disabled={busyId === id}
                onPress={() =>
                  confirm({
                    title: `Odebrać rolę administratora: ${nameOf(id)}?`,
                    confirmLabel: 'Odbierz rolę',
                    onConfirm: () => act(id, 'Odebrano rolę administratora', () => api.revokeAdmin(id), ['admin', 'admins']),
                  })
                }
              />
            ) : null}
          </Row>
        ))}
      </>
    );
  else if (section === 'ANALYTICS') {
    const counts = analytics.data!.counts;
    content = (
      <>
        <Row gap={spacing.sm}>
          {ANALYTICS_WINDOWS.map((d) => (
            <Pill key={d} label={`${d} dni`} selected={days === d} onPress={() => setDays(d)} />
          ))}
        </Row>
        {counts.length === 0 ? <Hint>Brak zdarzeń w tym okresie.</Hint> : null}
        {counts.map((c) => (
          <Row key={c.type} style={{ paddingVertical: spacing.xs }}>
            <T style={{ flex: 1 }}>{ANALYTICS_LABELS[c.type] ?? c.type}</T>
            <T variant="titleSmall">{String(c.count)}</T>
          </Row>
        ))}
      </>
    );
  } else
    content = (
      <>
        {logUserId ? (
          <Row>
            <T style={{ flex: 1 }}>{`Tylko: ${nameOf(logUserId)}`}</T>
            <Button kind="text" label="Pokaż wszystko" onPress={() => setLogUserId(null)} />
          </Row>
        ) : null}
        {log.items.length === 0 ? <Hint>Dziennik jest pusty.</Hint> : null}
        {log.items.map((e, i) => (
          <View key={`${e.occurredAt}-${e.action}-${e.subjectId}-${e.communityId}-${i}`} style={{ paddingVertical: spacing.xs, gap: 2 }}>
            <T variant="titleSmall">{`${logActionLabel(e.action)}: ${nameOf(e.subjectId)}`}</T>
            <T variant="labelSmall" color={colors.textSecondary}>
              {[
                formatDateTime(e.occurredAt),
                e.actorId ? `przez ${nameOf(e.actorId)}` : null,
                e.communityId == null ? 'platforma' : 'społeczność',
                e.expiresAt ? `do ${formatDateTime(e.expiresAt)}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </T>
          </View>
        ))}
        <MoreButton list={log} />
      </>
    );

  return (
    <View style={{ flex: 1 }}>
      <Header title="Panel administratora" back />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.sm }}>
          {SECTIONS.map((s) => (
            <Pill key={s} label={SECTION_LABEL[s]} selected={section === s} onPress={() => setSection(s)} />
          ))}
        </ScrollView>
      </View>
      <ScrollView
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl }}
        refreshControl={
          <RefreshControl refreshing={active.refreshing} onRefresh={() => void active.refresh()} tintColor={colors.accent} colors={[colors.accent]} />
        }
      >
        {content}
      </ScrollView>
    </View>
  );
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <T variant="bodySmall" color={colors.textSecondary}>
      {children}
    </T>
  );
}

function MoreButton({
  list,
}: {
  list: { isLoadingMore: boolean; appendError: string | null; hasMore: boolean; loadMore: () => void; retryMore: () => void };
}) {
  if (list.isLoadingMore) return <Loader size="small" />;
  if (list.appendError)
    return (
      <View style={{ alignItems: 'center' }}>
        <T variant="bodySmall">{list.appendError}</T>
        <Button kind="text" label="Ponów" onPress={list.retryMore} />
      </View>
    );
  return list.hasMore ? <Button kind="text" label="Pokaż więcej" onPress={list.loadMore} /> : null;
}

function SuspensionCard({
  account,
  name,
  busy,
  onLift,
  onReject,
}: {
  account: SuspendedAccount;
  name: string;
  busy: boolean;
  onLift: () => void;
  onReject: () => void;
}) {
  const pending = hasPendingAppeal(account);
  return (
    <Card style={{ gap: spacing.xs }}>
      <Pressable onPress={() => openUser(account.userId)}>
        <T variant="titleSmall">{name}</T>
      </Pressable>
      <T variant="bodySmall" color={colors.textSecondary}>
        {account.expiresAt ? `Do ${formatDateTime(account.expiresAt)}` : 'Bezterminowo'}
      </T>
      {account.reason ? <T>{`Powód: ${account.reason}`}</T> : null}
      {account.appealStatus === 'PENDING' ? <T color={colors.accent}>Odwołanie czeka na decyzję</T> : null}
      {account.appealStatus === 'REJECTED' ? <T color={colors.textSecondary}>Odwołanie odrzucone</T> : null}
      {account.appealText ? <T>{`Odwołanie: „${account.appealText}”`}</T> : null}
      <Row gap={spacing.sm} style={{ justifyContent: 'flex-end' }}>
        {pending ? <Button kind="text" label="Odrzuć odwołanie" disabled={busy} onPress={onReject} /> : null}
        <Button kind="secondary" label={pending ? 'Uznaj odwołanie' : 'Zdejmij zawieszenie'} disabled={busy} onPress={onLift} />
      </Row>
    </Card>
  );
}

function EscalationCard({
  appeal,
  name,
  busy,
  onUphold,
  onOverturn,
}: {
  appeal: EscalatedAppeal;
  name: string;
  busy: boolean;
  onUphold: () => void;
  onOverturn: () => void;
}) {
  return (
    <Card style={{ gap: spacing.xs }}>
      <Pressable onPress={() => openUser(appeal.userId)}>
        <T variant="titleSmall">{name}</T>
      </Pressable>
      <Pressable onPress={() => router.push({ pathname: '/community/[id]', params: { id: appeal.communityId } })}>
        <T variant="bodySmall" color={colors.accent}>{`Społeczność: ${appeal.communityName ?? '—'}`}</T>
      </Pressable>
      <T variant="bodySmall" color={colors.textSecondary}>
        {appeal.expiresAt ? `Ban do ${formatDateTime(appeal.expiresAt)}` : 'Ban bezterminowy'}
      </T>
      <T>{`Powód bana: ${appeal.reason?.trim() || 'nie podano'}`}</T>
      <T>{`Odwołanie: „${appeal.appealText ?? ''}”`}</T>
      <Row gap={spacing.sm} style={{ justifyContent: 'flex-end' }}>
        <Button kind="text" label="Utrzymaj ban" disabled={busy} onPress={onUphold} />
        <Button kind="secondary" label="Uchyl ban" disabled={busy} onPress={onOverturn} />
      </Row>
    </Card>
  );
}
