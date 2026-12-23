import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { CommunityBan, ModerationLogEntry, PostReport } from '../api/models';
import { formatDateTime, relativeTime } from '../lib/relativeTime';
import { Avatar, Button, Card, Row, T } from '../ui/components';
import { colors, radius, spacing } from '../ui/theme';
import { reportReasonLabel } from './ReportDialog';

export function appealLabel(status?: string | null): string | null {
  switch (status) {
    case 'PENDING':
      return 'Odwołanie czeka na rozpatrzenie';
    case 'REJECTED':
      return 'Odwołanie odrzucone przez moderację';
    case 'ESCALATED':
      return 'Odwołanie przekazane administracji';
    case 'ESCALATION_REJECTED':
      return 'Administracja utrzymała ban';
    default:
      return null;
  }
}

const LOG_ACTION_LABELS: Record<string, string> = {
  COMMUNITY_BAN_ISSUED: 'Ban',
  COMMUNITY_BAN_LIFTED: 'Zdjęcie bana',
  COMMUNITY_POST_REMOVED: 'Usunięcie posta',
  COMMUNITY_COMMENT_REMOVED: 'Usunięcie komentarza',
  POST_REPORT_DISMISSED: 'Odrzucone zgłoszenie',
  POST_REPORT_UPHELD: 'Trafne zgłoszenie',
  COMMUNITY_BAN_APPEAL_SUBMITTED: 'Odwołanie od bana',
  COMMUNITY_BAN_APPEAL_ACCEPTED: 'Uznane odwołanie',
  COMMUNITY_BAN_APPEAL_REJECTED: 'Odrzucone odwołanie',
  COMMUNITY_BAN_APPEAL_ESCALATED: 'Odwołanie do administracji',
  COMMUNITY_BAN_ESCALATION_ACCEPTED: 'Administracja uchyliła ban',
  COMMUNITY_BAN_ESCALATION_REJECTED: 'Administracja utrzymała ban',
  COMMUNITY_MODERATOR_GRANTED: 'Nadanie roli moderatora',
  COMMUNITY_MODERATOR_REVOKED: 'Odebranie roli moderatora',
  ACCOUNT_SUSPENDED: 'Zawieszenie konta',
  ACCOUNT_SUSPENSION_LIFTED: 'Zdjęcie zawieszenia',
  SUSPENSION_APPEAL_SUBMITTED: 'Odwołanie od zawieszenia',
  SUSPENSION_APPEAL_ACCEPTED: 'Uznane odwołanie od zawieszenia',
  SUSPENSION_APPEAL_REJECTED: 'Odrzucone odwołanie od zawieszenia',
  PLATFORM_ADMIN_GRANTED: 'Nadanie roli administratora',
  PLATFORM_ADMIN_REVOKED: 'Odebranie roli administratora',
  POST_REMOVED: 'Usunięcie posta przez administrację',
  COMMENT_REMOVED: 'Usunięcie komentarza przez administrację',
  COMMENT_REPORT_DISMISSED: 'Odrzucone zgłoszenie komentarza',
  COMMENT_REPORT_UPHELD: 'Trafne zgłoszenie komentarza',
};

export const logActionLabel = (action: string) => LOG_ACTION_LABELS[action] ?? action;

export const hasPendingAppeal = (ban: { appealStatus?: string | null }) => ban.appealStatus === 'PENDING';

const openUser = (id: string) => router.push({ pathname: '/user/[id]', params: { id } });
const openPost = (id: string) => router.push({ pathname: '/post/[id]', params: { id } });

export function ReportCard({
  report,
  busy,
  onDismiss,
  onRemove,
}: {
  report: PostReport;
  busy: boolean;
  onDismiss: () => void;
  onRemove: () => void;
}) {
  const comment = report.comment;
  return (
    <Card style={{ gap: spacing.sm }}>
      <T variant="titleSmall">
        {reportReasonLabel(report.reason) + (report.reportCount > 1 ? ` · zgłoszeń: ${report.reportCount}` : '')}
      </T>
      {report.details ? <T>{`„${report.details}”`}</T> : null}
      <Pressable onPress={() => openUser(report.reporterId)} accessibilityRole="link">
        <T variant="bodySmall" color={colors.textSecondary}>
          {`Zgłosił(a): ${report.reporterDisplayName ?? 'nieznany użytkownik'} · trafne: ${report.reporterUpheldCount}, odrzucone: ${report.reporterDismissedCount} · ${relativeTime(report.createdAt)}`}
        </T>
      </Pressable>
      <Pressable
        onPress={() => openPost(report.post.id)}
        accessibilityRole="button"
        style={{ borderRadius: radius.md, backgroundColor: colors.surfaceHigh, padding: spacing.md, gap: spacing.xs }}
      >
        {comment ? (
          <>
            <T variant="labelLarge">{`Komentarz: ${comment.authorDisplayName}`}</T>
            <T numberOfLines={4}>{comment.content}</T>
          </>
        ) : null}
        <T variant={comment ? 'bodySmall' : 'labelLarge'} color={comment ? colors.textSecondary : colors.text}>
          {comment ? `Pod postem: ${report.post.authorDisplayName}` : report.post.authorDisplayName}
        </T>
        <T numberOfLines={comment ? 2 : 5} color={comment ? colors.textSecondary : colors.text}>
          {report.post.content}
        </T>
      </Pressable>
      <Row gap={spacing.sm} style={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <Button kind="text" label="Odrzuć zgłoszenie" disabled={busy} onPress={onDismiss} />
        <Button kind="danger" label={comment ? 'Usuń komentarz' : 'Usuń post'} disabled={busy} onPress={onRemove} />
      </Row>
    </Card>
  );
}

export function BanCard({
  ban,
  busy,
  onUnban,
  onRejectAppeal,
}: {
  ban: CommunityBan;
  busy: boolean;
  onUnban: () => void;
  onRejectAppeal: () => void;
}) {
  const pending = hasPendingAppeal(ban);
  const appeal = appealLabel(ban.appealStatus);
  return (
    <Card style={{ gap: spacing.xs }}>
      <Pressable onPress={() => openUser(ban.userId)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <Avatar userId={ban.userId} name={ban.displayName ?? '?'} url={ban.avatarUrl} />
        <View style={{ flex: 1 }}>
          <T variant="titleSmall">{ban.displayName ?? 'Usunięty użytkownik'}</T>
          <T variant="bodySmall" color={colors.textSecondary}>
            {ban.expiresAt ? `Do ${formatDateTime(ban.expiresAt)}` : 'Bezterminowo'}
          </T>
        </View>
      </Pressable>
      {ban.reason ? <T>{`Powód: ${ban.reason}`}</T> : null}
      {appeal ? (
        <T variant="bodySmall" color={pending ? colors.accent : colors.textSecondary}>
          {appeal}
        </T>
      ) : null}
      {ban.appealText ? <T>{`Odwołanie: „${ban.appealText}”`}</T> : null}
      <Row gap={spacing.sm} style={{ justifyContent: 'flex-end' }}>
        {pending ? <Button kind="text" label="Odrzuć odwołanie" disabled={busy} onPress={onRejectAppeal} /> : null}
        <Button kind="secondary" label={pending ? 'Uznaj odwołanie' : 'Zdejmij ban'} disabled={busy} onPress={onUnban} />
      </Row>
    </Card>
  );
}

export function LogRow({ entry, displayNameOf }: { entry: ModerationLogEntry; displayNameOf: (id?: string | null) => string }) {
  const details = [
    formatDateTime(entry.occurredAt),
    entry.actorId ? `przez ${displayNameOf(entry.actorId)}` : null,
    entry.expiresAt ? `do ${formatDateTime(entry.expiresAt)}` : null,
    entry.reportCount ? `zgłoszeń: ${entry.reportCount}` : null,
  ].filter(Boolean);
  return (
    <View style={{ paddingVertical: spacing.sm, gap: 2 }}>
      <T variant="titleSmall">{`${logActionLabel(entry.action)}: ${displayNameOf(entry.subjectId)}`}</T>
      <T variant="bodySmall" color={colors.textSecondary}>
        {details.join(' · ')}
      </T>
    </View>
  );
}
