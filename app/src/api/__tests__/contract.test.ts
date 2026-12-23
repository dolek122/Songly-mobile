import * as fs from 'fs';
import * as path from 'path';

import type * as M from '../models';

// Record<keyof T, true> wymusza (przy kompilacji) wypisanie dokładnie wszystkich pól modelu.
const fields = <T>(record: Record<keyof T, true>) => Object.keys(record);

const mapping: [string, string[]][] = [
  ['RegisterRequest', fields<M.RegisterRequest>({ email: true, password: true, termsAccepted: true })],
  ['VerifyEmailRequest', fields<M.VerifyEmailRequest>({ token: true })],
  ['LoginRequest', fields<M.LoginRequest>({ email: true, password: true })],
  ['RefreshRequest', fields<M.RefreshRequest>({ refreshToken: true })],
  ['DeleteAccountRequest', fields<M.DeleteAccountRequest>({ password: true })],
  ['ChangePasswordRequest', fields<M.ChangePasswordRequest>({ currentPassword: true, newPassword: true })],
  ['PasswordResetRequest', fields<M.PasswordResetRequest>({ email: true })],
  ['PasswordResetConfirmRequest', fields<M.PasswordResetConfirmRequest>({ token: true, newPassword: true })],
  ['AuthTokensResponse', fields<M.AuthTokens>({ accessToken: true, refreshToken: true, tokenType: true, expiresInSeconds: true })],
  ['PostImageResponse', fields<M.PostImage>({ key: true, url: true })],
  [
    'PostResponse',
    fields<M.Post>({
      id: true, authorId: true, authorDisplayName: true, authorAvatarUrl: true, content: true, createdAt: true,
      likeCount: true, likedByMe: true, commentCount: true, shareCount: true, sharedByMe: true, communityId: true,
      imageUrl: true,
    }),
  ],
  ['CreatePostRequest', fields<M.CreatePostRequest>({ content: true, imageKey: true })],
  ['PageMetadata', fields<M.PageMetadata>({ size: true, number: true, totalElements: true, totalPages: true })],
  [
    'CommentResponse',
    fields<M.Comment>({
      id: true, postId: true, authorId: true, authorDisplayName: true, authorAvatarUrl: true, content: true,
      createdAt: true,
    }),
  ],
  ['CreateCommentRequest', fields<M.CreateCommentRequest>({ content: true })],
  ['FriendResponse', fields<M.Friend>({ userId: true, displayName: true, avatarUrl: true, friendsSince: true })],
  [
    'FriendRequestResponse',
    fields<M.FriendRequest>({
      id: true, requesterId: true, requesterDisplayName: true, requesterAvatarUrl: true, addresseeId: true,
      addresseeDisplayName: true, addresseeAvatarUrl: true, status: true, createdAt: true,
    }),
  ],
  ['SendFriendRequestRequest', fields<M.SendFriendRequestRequest>({ addresseeId: true })],
  ['BlockedUserResponse', fields<M.BlockedUser>({ userId: true, displayName: true, blockedAt: true })],
  ['FriendshipStatusResponse', fields<M.FriendshipStatusResponse>({ status: true })],
  ['BlockStatusResponse', fields<M.BlockStatus>({ blocked: true })],
  ['UserSearchResponse', fields<M.UserSearchResult>({ userId: true, displayName: true, avatarUrl: true })],
  [
    'NotificationResponse',
    fields<M.Notification>({
      id: true, type: true, actorId: true, actorDisplayName: true, actorAvatarUrl: true, resourceId: true,
      createdAt: true, readAt: true,
    }),
  ],
  ['UnreadCountResponse', fields<M.UnreadCount>({ count: true })],
  ['MailPreferencesResponse', fields<M.MailPreferences>({ decisionsAboutMe: true, moderationQueue: true })],
  ['UpdateMailPreferencesRequest', fields<M.UpdateMailPreferencesRequest>({ decisionsAboutMe: true, moderationQueue: true })],
  ['RegisterPushDeviceRequest', fields<M.RegisterPushDeviceRequest>({ token: true, platform: true })],
  ['RemovePushDeviceRequest', fields<M.RemovePushDeviceRequest>({ token: true })],
  [
    'MatchResponse',
    fields<M.Match>({ userId: true, displayName: true, avatarUrl: true, score: true, sharedGenreIds: true, confidence: true }),
  ],
  ['ProfileResponse', fields<M.Profile>({ userId: true, displayName: true, bio: true, avatarUrl: true })],
  ['GenreResponse', fields<M.Genre>({ id: true, name: true })],
  [
    'PublicProfileResponse',
    fields<M.PublicProfile>({ userId: true, displayName: true, bio: true, avatarUrl: true, favoriteGenres: true }),
  ],
  ['UpdateProfileRequest', fields<M.UpdateProfileRequest>({ displayName: true, bio: true })],
  ['SetFavoriteGenresRequest', fields<M.SetFavoriteGenresRequest>({ genreIds: true })],
  [
    'CommunityResponse',
    fields<M.Community>({
      id: true, name: true, description: true, ownerId: true, ownerDisplayName: true, ownerAvatarUrl: true,
      memberCount: true, myRole: true, createdAt: true,
    }),
  ],
  [
    'CommunityMemberResponse',
    fields<M.CommunityMember>({ userId: true, displayName: true, avatarUrl: true, role: true, joinedAt: true }),
  ],
  ['MembershipStatusResponse', fields<M.MembershipStatus>({ status: true, role: true, joinedAt: true, ban: true })],
  [
    'BanDetailsResponse',
    fields<M.BanDetails>({ reason: true, createdAt: true, expiresAt: true, appealStatus: true, appealedAt: true }),
  ],
  ['CreateCommunityRequest', fields<M.CreateCommunityRequest>({ name: true, description: true })],
  ['UpdateCommunityRequest', fields<M.UpdateCommunityRequest>({ name: true, description: true })],
  [
    'NowPlayingStatusResponse',
    fields<M.NowPlayingStatus>({
      provider: true, title: true, artist: true, album: true, imageUrl: true, playing: true, fetchedAt: true,
    }),
  ],
  ['FriendNowPlayingResponse', fields<M.FriendNowPlaying>({ userId: true, displayName: true, avatarUrl: true, status: true })],
  ['NowPlayingSettingsResponse', fields<M.NowPlayingSettings>({ shareWithFriends: true, spotifyConnected: true })],
  ['UpdateNowPlayingSettingsRequest', fields<M.UpdateNowPlayingSettingsRequest>({ shareWithFriends: true })],
  ['ManualNowPlayingRequest', fields<M.ManualNowPlayingRequest>({ title: true, artist: true, album: true, source: true })],
  ['ConnectResponse', fields<M.ConnectResponse>({ authorizeUrl: true })],
  ['CompleteConnectRequest', fields<M.CompleteConnectRequest>({ ticket: true })],
  ['ReportPostRequest', fields<M.ReportPostRequest>({ reason: true, details: true })],
  [
    'PostReportResponse',
    fields<M.PostReport>({
      id: true, post: true, reporterId: true, reporterDisplayName: true, reason: true, details: true, createdAt: true,
      reportCount: true, reporterUpheldCount: true, reporterDismissedCount: true, comment: true,
    }),
  ],
  [
    'CommunityBanResponse',
    fields<M.CommunityBan>({
      userId: true, displayName: true, avatarUrl: true, reason: true, bannedBy: true, createdAt: true, expiresAt: true,
      appealStatus: true, appealText: true, appealedAt: true,
    }),
  ],
  ['BanMemberRequest', fields<M.BanMemberRequest>({ reason: true, durationDays: true })],
  ['SetMemberRoleRequest', fields<M.SetMemberRoleRequest>({ role: true })],
  ['BanAppealRequest', fields<M.BanAppealRequest>({ text: true })],
  [
    'ModerationLogEntryResponse',
    fields<M.ModerationLogEntry>({
      action: true, actorId: true, subjectId: true, communityId: true, occurredAt: true, expiresAt: true,
      reportCount: true,
    }),
  ],
  ['AdminListResponse', fields<M.AdminList>({ userIds: true })],
  ['SuspendAccountRequest', fields<M.SuspendAccountRequest>({ reason: true, durationDays: true })],
  [
    'SuspendedAccountResponse',
    fields<M.SuspendedAccount>({
      userId: true, reason: true, suspendedAt: true, expiresAt: true, appealStatus: true, appealText: true,
      appealedAt: true,
    }),
  ],
  [
    'EscalatedAppealResponse',
    fields<M.EscalatedAppeal>({
      userId: true, communityId: true, communityName: true, reason: true, bannedAt: true, expiresAt: true,
      appealText: true, appealedAt: true, escalatedAt: true,
    }),
  ],
  ['AnalyticsSummaryResponse', fields<M.AnalyticsSummary>({ windowDays: true, since: true, counts: true })],
  ['AnalyticsCountResponse', fields<M.AnalyticsCount>({ type: true, count: true })],
  [
    'SuspensionResponse',
    fields<M.Suspension>({
      suspended: true, reason: true, suspendedAt: true, expiresAt: true, appealStatus: true, appealedAt: true,
    }),
  ],
  ['SuspensionAppealRequest', fields<M.SuspensionAppealRequest>({ text: true })],
  ['ProfileSummaryResponse', fields<M.ProfileSummary>({ userId: true, displayName: true, avatarUrl: true, suspended: true })],
  ['ApiError', fields<M.ApiErrorBody>({ code: true, message: true, timestamp: true, path: true })],
];

/** Pola backendu, których aplikacja celowo nie czyta: nazwa schematu → pola. */
const intentionallyIgnored: Record<string, string[]> = {};

type Schema = { properties?: Record<string, unknown> };

const schemas: Record<string, Schema> = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../../../contract/openapi.json'), 'utf8'),
).components.schemas;

describe('kontrakt OpenAPI backendu', () => {
  it.each(mapping)('%s: każde pole modelu istnieje w backendzie', (schemaName, modelFields) => {
    const schema = schemas[schemaName];
    expect(schema).toBeDefined();
    const backendFields = Object.keys(schema.properties ?? {});
    expect(modelFields.filter((f) => !backendFields.includes(f))).toEqual([]);
  });

  it.each(mapping)('%s: aplikacja czyta każde pole backendu', (schemaName, modelFields) => {
    const backendFields = Object.keys(schemas[schemaName]?.properties ?? {});
    const ignored = intentionallyIgnored[schemaName] ?? [];
    expect(backendFields.filter((f) => !modelFields.includes(f) && !ignored.includes(f))).toEqual([]);
  });

  it('każdy endpoint backendu ma metodę w kliencie', () => {
    const spec = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../contract/openapi.json'), 'utf8'));
    const source = ['../client.ts', '../http.ts']
      .map((file) => fs.readFileSync(path.join(__dirname, file), 'utf8'))
      .join('\n');
    // Callback Spotify obsługuje sam backend (przeglądarka wraca z niego linkiem songly://).
    const serverOnly = ['GET /api/v1/now-playing/spotify/callback'];
    // Strumień SSE otwiera EventSource (src/features/presence), adres składa klient.
    expect(source).toContain("url('/api/v1/now-playing/stream')");
    serverOnly.push('GET /api/v1/now-playing/stream');
    const missing: string[] = [];
    for (const [route, methods] of Object.entries<Record<string, unknown>>(spec.paths)) {
      for (const method of Object.keys(methods)) {
        const key = `${method.toUpperCase()} ${route}`;
        if (serverOnly.includes(key)) continue;
        const pattern = route.replace(/\{[^}]+\}/g, '${__}').replace(/[.*+?^()|[\]\\]/g, '\\$&').replace(/\$\{__\}/g, '\\$\\{[^}]+\\}');
        const found = new RegExp(`'${method.toUpperCase()}',\\s*[\`']${pattern}[\`']`).test(source);
        if (!found) missing.push(key);
      }
    }
    expect(missing).toEqual([]);
  });
});
