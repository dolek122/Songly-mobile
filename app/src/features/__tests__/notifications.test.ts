import * as fs from 'fs';
import * as path from 'path';

import type { Notification } from '../../api/models';
import { notificationTarget, notificationText } from '../notifications';

const n = (type: string, actorDisplayName: string | null = 'Ola'): Notification => ({
  id: '1',
  type,
  actorId: 'a',
  actorDisplayName,
  resourceId: 'r',
  createdAt: '2026-01-01T00:00:00Z',
});

describe('powiadomienia', () => {
  it('kierują do posta, społeczności, znajomych albo zgłoszeń administracji', () => {
    expect(notificationTarget(n('POST_LIKED'))).toEqual({ kind: 'post', postId: 'r' });
    expect(notificationTarget(n('COMMUNITY_BANNED'))).toEqual({ kind: 'community', communityId: 'r' });
    expect(notificationTarget(n('FRIEND_REQUEST_RECEIVED'))).toEqual({ kind: 'friends' });
    expect(notificationTarget(n('COMMENT_REPORTED'))).toEqual({ kind: 'adminReports' });
    expect(notificationTarget(n('FRIEND_REQUEST_ACCEPTED'))).toBeNull();
  });

  it('mają tekst dla każdego typu z backendu', () => {
    // Repozytorium backendu obok (../Songly-backend); bez niego test pomija się.
    const file = path.join(__dirname, '../../../../../Songly-backend/src/main/java/com/songly/notification/NotificationType.java');
    if (!fs.existsSync(file)) return;
    const source = fs.readFileSync(file, 'utf8');
    const types = [...source.matchAll(/^\s*([A-Z_]+)[,;]/gm)].map((m) => m[1]);
    expect(types.length).toBeGreaterThan(20);
    for (const type of types) expect(notificationText(n(type))).not.toBe('Ola ma dla Ciebie powiadomienie');
  });

  it('bez nazwy autora mówi „Ktoś”', () => {
    expect(notificationText(n('POST_LIKED', null))).toBe('Ktoś polubił(a) Twój post');
  });
});
