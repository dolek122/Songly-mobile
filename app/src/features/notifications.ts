import type { Notification } from '../api/models';

export type NotificationTarget =
  | { kind: 'post'; postId: string }
  | { kind: 'community'; communityId: string }
  | { kind: 'friends' }
  | { kind: 'adminReports' };

const POST_TYPES = new Set([
  'POST_LIKED', 'POST_COMMENTED', 'POST_SHARED', 'COMMUNITY_POST_REPORTED', 'COMMUNITY_COMMENT_REMOVED',
  'COMMUNITY_COMMENT_REPORTED', 'COMMENT_REMOVED',
]);

const COMMUNITY_TYPES = new Set([
  'COMMUNITY_MEMBER_JOINED', 'COMMUNITY_BANNED', 'COMMUNITY_POST_REMOVED', 'BAN_APPEAL_SUBMITTED', 'BAN_APPEAL_ACCEPTED',
  'BAN_APPEAL_REJECTED', 'BAN_ESCALATION_ACCEPTED', 'BAN_ESCALATION_REJECTED', 'COMMUNITY_MODERATOR_GRANTED',
  'COMMUNITY_MODERATOR_REVOKED',
]);

/** Dokąd prowadzi powiadomienie (resourceId to post albo społeczność, zależnie od typu). */
export function notificationTarget(n: Notification): NotificationTarget | null {
  if (POST_TYPES.has(n.type)) return { kind: 'post', postId: n.resourceId };
  if (COMMUNITY_TYPES.has(n.type)) return { kind: 'community', communityId: n.resourceId };
  if (n.type === 'FRIEND_REQUEST_RECEIVED') return { kind: 'friends' };
  if (n.type === 'POST_REPORTED' || n.type === 'COMMENT_REPORTED') return { kind: 'adminReports' };
  return null;
}

const MODERATION_DECISIONS = new Set([
  'COMMUNITY_BANNED', 'COMMUNITY_POST_REMOVED', 'COMMUNITY_COMMENT_REMOVED', 'POST_REPORT_DISMISSED',
  'BAN_APPEAL_ACCEPTED', 'BAN_APPEAL_REJECTED', 'BAN_ESCALATION_ACCEPTED', 'BAN_ESCALATION_REJECTED', 'POST_REMOVED',
  'COMMENT_REPORT_DISMISSED', 'COMMENT_REMOVED',
]);

/** Decyzje moderacji pokazujemy bez avatara autora (moderator pozostaje anonimowy). */
export const isModerationDecision = (n: Notification) => MODERATION_DECISIONS.has(n.type);

export function notificationText(n: Notification): string {
  const actor = n.actorDisplayName ?? 'Ktoś';
  switch (n.type) {
    case 'POST_LIKED': return `${actor} polubił(a) Twój post`;
    case 'POST_COMMENTED': return `${actor} skomentował(a) Twój post`;
    case 'POST_SHARED': return `${actor} udostępnił(a) Twój post`;
    case 'FRIEND_REQUEST_RECEIVED': return `${actor} wysłał(a) Ci zaproszenie do znajomych`;
    case 'FRIEND_REQUEST_ACCEPTED': return `${actor} zaakceptował(a) Twoje zaproszenie do znajomych`;
    case 'COMMUNITY_MEMBER_JOINED': return `${actor} dołączył(a) do Twojej społeczności`;
    case 'COMMUNITY_BANNED': return 'Moderacja zbanowała Cię w społeczności';
    case 'COMMUNITY_POST_REMOVED': return 'Moderacja usunęła Twój post w społeczności';
    case 'COMMUNITY_COMMENT_REMOVED': return 'Moderacja usunęła Twój komentarz w społeczności';
    case 'COMMUNITY_POST_REPORTED': return 'Nowe zgłoszenie posta do rozpatrzenia';
    case 'POST_REPORT_DISMISSED': return 'Moderacja odrzuciła Twoje zgłoszenie';
    case 'POST_REPORTED': return 'Nowe zgłoszenie posta do rozpatrzenia przez administrację';
    case 'POST_REMOVED': return 'Administracja usunęła Twój post';
    case 'COMMUNITY_COMMENT_REPORTED': return 'Nowe zgłoszenie komentarza do rozpatrzenia';
    case 'COMMENT_REPORTED': return 'Nowe zgłoszenie komentarza do rozpatrzenia przez administrację';
    case 'COMMENT_REPORT_DISMISSED': return 'Moderacja odrzuciła Twoje zgłoszenie komentarza';
    case 'COMMENT_REMOVED': return 'Administracja usunęła Twój komentarz';
    case 'BAN_APPEAL_SUBMITTED': return 'Nowe odwołanie od bana do rozpatrzenia';
    case 'BAN_APPEAL_ACCEPTED': return 'Moderacja uznała Twoje odwołanie — ban zdjęty';
    case 'BAN_APPEAL_REJECTED': return 'Moderacja odrzuciła Twoje odwołanie od bana';
    case 'BAN_ESCALATION_ACCEPTED': return 'Administracja uchyliła Twój ban';
    case 'BAN_ESCALATION_REJECTED': return 'Administracja utrzymała Twój ban';
    case 'COMMUNITY_MODERATOR_GRANTED': return `${actor} nadał(a) Ci rolę moderatora`;
    case 'COMMUNITY_MODERATOR_REVOKED': return `${actor} odebrał(a) Ci rolę moderatora`;
    default: return `${actor} ma dla Ciebie powiadomienie`;
  }
}
