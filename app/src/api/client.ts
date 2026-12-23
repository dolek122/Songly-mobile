import { Platform } from 'react-native';

import { API_BASE_URL } from './config';
import { isApiError } from './errors';
import { HttpClient } from './http';
import type {
  AdminList,
  AnalyticsSummary,
  AuthTokens,
  BlockedUser,
  BlockStatus,
  Comment,
  Community,
  CommunityBan,
  CommunityMember,
  ConnectResponse,
  EscalatedAppeal,
  Friend,
  FriendNowPlaying,
  FriendRequest,
  FriendRequestDirection,
  FriendshipStatusResponse,
  Genre,
  MailPreferences,
  ManualNowPlayingRequest,
  Match,
  MembershipStatus,
  ModerationLogEntry,
  Notification,
  NowPlayingSettings,
  NowPlayingStatus,
  Page,
  Post,
  PostImage,
  PostReport,
  Profile,
  ProfileSummary,
  PublicProfile,
  PushPlatform,
  RegisterRequest,
  ReportReason,
  SuspendedAccount,
  Suspension,
  UnreadCount,
  UserSearchResult,
} from './models';
import { SecureTokenStorage, type TokenStorage } from './tokenStorage';

/** Plik obrazu do wysłania (uri z expo-image-picker / expo-image-manipulator). */
export type ImageFile = { uri: string; mimeType: string };

const PAGE = 20;

/**
 * Klient REST backendu Songly — odpowiednik SonglyApiClient z modułu `shared`.
 * Każda metoda mapuje się 1:1 na endpoint z contract/openapi.json.
 */
export class SonglyApi {
  readonly http: HttpClient;
  private cachedUserId: string | null = null;
  private registeredPushToken: string | null = null;

  constructor(http: HttpClient) {
    this.http = http;
  }

  // --- sesja ---

  async isLoggedIn(): Promise<boolean> {
    return (await this.http.storage.getTokens()) != null;
  }

  async currentUserId(): Promise<string> {
    if (!this.cachedUserId) this.cachedUserId = (await this.myProfile()).userId;
    return this.cachedUserId;
  }

  register(request: RegisterRequest) {
    return this.http.send('POST', '/api/v1/auth/register', { body: request, auth: false });
  }

  async verifyRegistration(token: string): Promise<AuthTokens> {
    const tokens = await this.http.request<AuthTokens>('POST', '/api/v1/auth/register/verify', {
      body: { token },
      auth: false,
    });
    await this.startSession(tokens);
    return tokens;
  }

  async login(email: string, password: string): Promise<AuthTokens> {
    const tokens = await this.http.request<AuthTokens>('POST', '/api/v1/auth/login', {
      body: { email, password },
      auth: false,
    });
    await this.startSession(tokens);
    return tokens;
  }

  async logout(): Promise<void> {
    const tokens = await this.http.storage.getTokens();
    if (this.registeredPushToken) {
      await this.unregisterPushDevice(this.registeredPushToken).catch(() => undefined);
    }
    if (tokens?.refreshToken) {
      await this.http
        .send('POST', '/api/v1/auth/logout', { body: { refreshToken: tokens.refreshToken }, auth: false })
        .catch(() => undefined);
    }
    await this.endSession();
  }

  async deleteAccount(password: string) {
    await this.http.send('DELETE', '/api/v1/auth/me', { body: { password } });
    await this.endSession();
  }

  async changePassword(currentPassword: string, newPassword: string) {
    await this.http.send('PUT', '/api/v1/auth/password', { body: { currentPassword, newPassword } });
    await this.endSession();
  }

  requestPasswordReset(email: string) {
    return this.http.send('POST', '/api/v1/auth/password/reset-request', { body: { email }, auth: false });
  }

  resetPassword(token: string, newPassword: string) {
    return this.http.send('POST', '/api/v1/auth/password/reset', { body: { token, newPassword }, auth: false });
  }

  mySuspension() {
    return this.http.request<Suspension>('GET', '/api/v1/auth/me/suspension');
  }

  appealSuspension(text: string) {
    return this.http.send('POST', '/api/v1/auth/me/suspension/appeal', { body: { text } });
  }

  // --- zdjęcia ---

  async uploadAvatar(image: ImageFile) {
    return this.http.request<Profile>('POST', '/api/v1/profiles/me/avatar', { body: await imageForm(image) });
  }

  deleteAvatar() {
    return this.http.send('DELETE', '/api/v1/profiles/me/avatar');
  }

  async uploadPostImage(image: ImageFile) {
    return this.http.request<PostImage>('POST', '/api/v1/posts/image', { body: await imageForm(image) });
  }

  // --- posty ---

  feed(page = 0, size = PAGE) {
    return this.http.request<Page<Post>>('GET', '/api/v1/feed', { query: { page, size } });
  }

  createPost(content: string, imageKey?: string | null) {
    return this.http.request<Post>('POST', '/api/v1/posts', { body: { content, imageKey } });
  }

  post(postId: string) {
    return this.http.request<Post>('GET', `/api/v1/posts/${postId}`);
  }

  postsByAuthor(authorId: string, page = 0, size = PAGE) {
    return this.http.request<Page<Post>>('GET', '/api/v1/posts', { query: { authorId, page, size } });
  }

  deletePost(postId: string) {
    return this.http.send('DELETE', `/api/v1/posts/${postId}`);
  }

  likePost(postId: string) {
    return this.http.send('PUT', `/api/v1/posts/${postId}/likes`);
  }

  unlikePost(postId: string) {
    return this.http.send('DELETE', `/api/v1/posts/${postId}/likes`);
  }

  sharePost(postId: string) {
    return this.http.send('PUT', `/api/v1/posts/${postId}/shares`);
  }

  unsharePost(postId: string) {
    return this.http.send('DELETE', `/api/v1/posts/${postId}/shares`);
  }

  comments(postId: string, page = 0, size = 50) {
    return this.http.request<Page<Comment>>('GET', `/api/v1/posts/${postId}/comments`, { query: { page, size } });
  }

  addComment(postId: string, content: string) {
    return this.http.request<Comment>('POST', `/api/v1/posts/${postId}/comments`, { body: { content } });
  }

  deleteComment(postId: string, commentId: string) {
    return this.http.send('DELETE', `/api/v1/posts/${postId}/comments/${commentId}`);
  }

  reportPost(postId: string, reason: ReportReason, details?: string | null) {
    return this.http.send('POST', `/api/v1/posts/${postId}/reports`, { body: { reason, details } });
  }

  reportComment(postId: string, commentId: string, reason: ReportReason, details?: string | null) {
    return this.http.send('POST', `/api/v1/posts/${postId}/comments/${commentId}/reports`, {
      body: { reason, details },
    });
  }

  // --- profile ---

  myProfile() {
    return this.http.request<Profile>('GET', '/api/v1/profiles/me');
  }

  profile(userId: string) {
    return this.http.request<PublicProfile>('GET', `/api/v1/profiles/${userId}`);
  }

  updateProfile(displayName: string, bio: string | null) {
    return this.http.request<Profile>('PUT', '/api/v1/profiles/me', { body: { displayName, bio } });
  }

  myFavoriteGenres() {
    return this.http.request<Genre[]>('GET', '/api/v1/profiles/me/genres');
  }

  setFavoriteGenres(genreIds: string[]) {
    return this.http.send('PUT', '/api/v1/profiles/me/genres', { body: { genreIds } });
  }

  genres(page = 0, size = 100) {
    return this.http.request<Page<Genre>>('GET', '/api/v1/genres', { query: { page, size } });
  }

  searchUsers(query: string, page = 0, size = PAGE) {
    return this.http.request<Page<UserSearchResult>>('GET', '/api/v1/profiles/search', {
      query: { query, page, size },
    });
  }

  // --- znajomi i blokady ---

  sendFriendRequest(addresseeId: string) {
    return this.http.request<FriendRequest>('POST', '/api/v1/friends/requests', { body: { addresseeId } });
  }

  friendRequests(direction: FriendRequestDirection, page = 0, size = PAGE) {
    return this.http.request<Page<FriendRequest>>('GET', '/api/v1/friends/requests', {
      query: { direction, page, size },
    });
  }

  acceptFriendRequest(requestId: string) {
    return this.http.request<FriendRequest>('POST', `/api/v1/friends/requests/${requestId}/accept`);
  }

  declineFriendRequest(requestId: string) {
    return this.http.request<FriendRequest>('POST', `/api/v1/friends/requests/${requestId}/decline`);
  }

  cancelFriendRequest(requestId: string) {
    return this.http.send('DELETE', `/api/v1/friends/requests/${requestId}`);
  }

  friends(page = 0, size = PAGE) {
    return this.http.request<Page<Friend>>('GET', '/api/v1/friends', { query: { page, size } });
  }

  removeFriend(userId: string) {
    return this.http.send('DELETE', `/api/v1/friends/${userId}`);
  }

  blockUser(userId: string) {
    return this.http.send('PUT', `/api/v1/blocks/${userId}`);
  }

  unblockUser(userId: string) {
    return this.http.send('DELETE', `/api/v1/blocks/${userId}`);
  }

  async friendshipStatus(userId: string) {
    return (await this.http.request<FriendshipStatusResponse>('GET', `/api/v1/friends/${userId}`)).status;
  }

  async isBlocking(userId: string) {
    return (await this.http.request<BlockStatus>('GET', `/api/v1/blocks/${userId}`)).blocked;
  }

  blockedUsers(page = 0, size = PAGE) {
    return this.http.request<Page<BlockedUser>>('GET', '/api/v1/blocks', { query: { page, size } });
  }

  matches(page = 0, size = PAGE) {
    return this.http.request<Page<Match>>('GET', '/api/v1/matches', { query: { page, size } });
  }

  // --- teraz słucham ---

  /** null, gdy nic nie gra (204) albo nie podłączono dostawcy. */
  async nowPlaying(): Promise<NowPlayingStatus | null> {
    try {
      const status = await this.http.request<NowPlayingStatus | undefined>('GET', '/api/v1/now-playing/me');
      return status ?? null;
    } catch (e) {
      if (isApiError(e) && e.code === 'PROVIDER_NOT_CONNECTED') return null;
      throw e;
    }
  }

  async connectSpotify(): Promise<string> {
    return (await this.http.request<ConnectResponse>('POST', '/api/v1/now-playing/spotify/connect', {
      query: { client: Platform.OS === 'web' ? 'web' : undefined },
    })).authorizeUrl;
  }

  completeSpotifyConnect(ticket: string) {
    return this.http.send('POST', '/api/v1/now-playing/spotify/connect/complete', { body: { ticket } });
  }

  disconnectSpotify() {
    return this.http.send('DELETE', '/api/v1/now-playing/spotify');
  }

  setManualNowPlaying(request: ManualNowPlayingRequest) {
    return this.http.send('PUT', '/api/v1/now-playing/manual', { body: request });
  }

  clearManualNowPlaying() {
    return this.http.send('DELETE', '/api/v1/now-playing/manual');
  }

  friendsNowPlaying() {
    return this.http.request<FriendNowPlaying[]>('GET', '/api/v1/now-playing/friends');
  }

  nowPlayingSettings() {
    return this.http.request<NowPlayingSettings>('GET', '/api/v1/now-playing/settings');
  }

  updateNowPlayingSettings(shareWithFriends: boolean) {
    return this.http.send('PUT', '/api/v1/now-playing/settings', { body: { shareWithFriends } });
  }

  nowPlayingStreamUrl() {
    return this.http.url('/api/v1/now-playing/stream');
  }

  // --- powiadomienia ---

  notifications(page = 0, size = PAGE) {
    return this.http.request<Page<Notification>>('GET', '/api/v1/notifications', { query: { page, size } });
  }

  async unreadNotificationCount() {
    return (await this.http.request<UnreadCount>('GET', '/api/v1/notifications/unread-count')).count;
  }

  markNotificationRead(notificationId: string) {
    return this.http.send('POST', `/api/v1/notifications/${notificationId}/read`);
  }

  markAllNotificationsRead() {
    return this.http.send('POST', '/api/v1/notifications/read-all');
  }

  mailPreferences() {
    return this.http.request<MailPreferences>('GET', '/api/v1/notifications/mail-preferences');
  }

  updateMailPreferences(preferences: MailPreferences) {
    return this.http.send('PUT', '/api/v1/notifications/mail-preferences', { body: preferences });
  }

  async registerPushDevice(token: string, platform: PushPlatform) {
    await this.http.send('PUT', '/api/v1/notifications/push-devices', { body: { token, platform } });
    this.registeredPushToken = token;
  }

  async unregisterPushDevice(token: string) {
    await this.http.send('POST', '/api/v1/notifications/push-devices/removal', { body: { token } });
    if (this.registeredPushToken === token) this.registeredPushToken = null;
  }

  // --- społeczności ---

  communities(page = 0, size = PAGE) {
    return this.http.request<Page<Community>>('GET', '/api/v1/communities', { query: { page, size } });
  }

  myCommunities(page = 0, size = PAGE) {
    return this.http.request<Page<Community>>('GET', '/api/v1/communities/mine', { query: { page, size } });
  }

  community(communityId: string) {
    return this.http.request<Community>('GET', `/api/v1/communities/${communityId}`);
  }

  createCommunity(name: string, description: string | null) {
    return this.http.request<Community>('POST', '/api/v1/communities', { body: { name, description } });
  }

  updateCommunity(communityId: string, name: string, description: string | null) {
    return this.http.request<Community>('PUT', `/api/v1/communities/${communityId}`, { body: { name, description } });
  }

  deleteCommunity(communityId: string) {
    return this.http.send('DELETE', `/api/v1/communities/${communityId}`);
  }

  joinCommunity(communityId: string) {
    return this.http.send('PUT', `/api/v1/communities/${communityId}/membership`);
  }

  leaveCommunity(communityId: string) {
    return this.http.send('DELETE', `/api/v1/communities/${communityId}/membership`);
  }

  membershipStatus(communityId: string) {
    return this.http.request<MembershipStatus>('GET', `/api/v1/communities/${communityId}/membership`);
  }

  communityMembers(communityId: string, page = 0, size = PAGE) {
    return this.http.request<Page<CommunityMember>>('GET', `/api/v1/communities/${communityId}/members`, {
      query: { page, size },
    });
  }

  communityPosts(communityId: string, page = 0, size = PAGE) {
    return this.http.request<Page<Post>>('GET', `/api/v1/communities/${communityId}/posts`, {
      query: { page, size },
    });
  }

  createCommunityPost(communityId: string, content: string, imageKey?: string | null) {
    return this.http.request<Post>('POST', `/api/v1/communities/${communityId}/posts`, {
      body: { content, imageKey },
    });
  }

  // --- moderacja społeczności ---

  postReports(communityId: string, page = 0, size = PAGE) {
    return this.http.request<Page<PostReport>>('GET', `/api/v1/communities/${communityId}/post-reports`, {
      query: { page, size },
    });
  }

  dismissReport(communityId: string, reportId: string) {
    return this.http.send('POST', `/api/v1/communities/${communityId}/post-reports/${reportId}/dismissal`);
  }

  communityBans(communityId: string, page = 0, size = PAGE) {
    return this.http.request<Page<CommunityBan>>('GET', `/api/v1/communities/${communityId}/bans`, {
      query: { page, size },
    });
  }

  banMember(communityId: string, userId: string, reason: string | null, durationDays: number | null) {
    return this.http.send('PUT', `/api/v1/communities/${communityId}/bans/${userId}`, {
      body: { reason, durationDays },
    });
  }

  unbanMember(communityId: string, userId: string) {
    return this.http.send('DELETE', `/api/v1/communities/${communityId}/bans/${userId}`);
  }

  rejectBanAppeal(communityId: string, userId: string) {
    return this.http.send('POST', `/api/v1/communities/${communityId}/bans/${userId}/appeal/rejection`);
  }

  setMemberRole(communityId: string, userId: string, role: 'MODERATOR' | 'MEMBER') {
    return this.http.send('PUT', `/api/v1/communities/${communityId}/members/${userId}/role`, { body: { role } });
  }

  communityModerationLog(communityId: string, page = 0, size = PAGE) {
    return this.http.request<Page<ModerationLogEntry>>(
      'GET',
      `/api/v1/communities/${communityId}/moderation-log`,
      { query: { page, size } },
    );
  }

  appealBan(communityId: string, text: string) {
    return this.http.send('POST', `/api/v1/communities/${communityId}/ban-appeal`, { body: { text } });
  }

  escalateBanAppeal(communityId: string) {
    return this.http.send('POST', `/api/v1/communities/${communityId}/ban-appeal/escalation`);
  }

  // --- administracja ---

  admins() {
    return this.http.request<AdminList>('GET', '/api/v1/admin/admins');
  }

  async isCurrentUserAdmin(): Promise<boolean> {
    try {
      const [userId, admins] = await Promise.all([this.currentUserId(), this.admins()]);
      return admins.userIds.includes(userId);
    } catch (e) {
      if (isApiError(e) && e.status === 403) return false;
      throw e;
    }
  }

  grantAdmin(userId: string) {
    return this.http.send('PUT', `/api/v1/admin/users/${userId}/admin`);
  }

  revokeAdmin(userId: string) {
    return this.http.send('DELETE', `/api/v1/admin/users/${userId}/admin`);
  }

  suspensions() {
    return this.http.request<SuspendedAccount[]>('GET', '/api/v1/admin/suspensions');
  }

  suspendUser(userId: string, reason: string, durationDays: number | null) {
    return this.http.send('PUT', `/api/v1/admin/users/${userId}/suspension`, { body: { reason, durationDays } });
  }

  liftSuspension(userId: string) {
    return this.http.send('DELETE', `/api/v1/admin/users/${userId}/suspension`);
  }

  rejectSuspensionAppeal(userId: string) {
    return this.http.send('POST', `/api/v1/admin/users/${userId}/suspension/appeal/rejection`);
  }

  escalatedBanAppeals() {
    return this.http.request<EscalatedAppeal[]>('GET', '/api/v1/admin/ban-appeals');
  }

  overturnBan(communityId: string, userId: string) {
    return this.http.send('DELETE', `/api/v1/admin/communities/${communityId}/bans/${userId}`);
  }

  upholdBan(communityId: string, userId: string) {
    return this.http.send('POST', `/api/v1/admin/communities/${communityId}/bans/${userId}/escalation-rejection`);
  }

  adminPostReports(page = 0, size = PAGE) {
    return this.http.request<Page<PostReport>>('GET', '/api/v1/admin/post-reports', { query: { page, size } });
  }

  dismissAdminReport(reportId: string) {
    return this.http.send('POST', `/api/v1/admin/post-reports/${reportId}/dismissal`);
  }

  removePostAsAdmin(postId: string) {
    return this.http.send('DELETE', `/api/v1/admin/posts/${postId}`);
  }

  removeCommentAsAdmin(commentId: string) {
    return this.http.send('DELETE', `/api/v1/admin/comments/${commentId}`);
  }

  platformModerationLog(userId: string | null = null, page = 0, size = PAGE) {
    return this.http.request<Page<ModerationLogEntry>>('GET', '/api/v1/admin/moderation-log', {
      query: { userId, page, size },
    });
  }

  adminProfileSummaries(userIds: string[]) {
    return this.http.request<ProfileSummary[]>('GET', '/api/v1/admin/profiles', {
      query: { userIds: userIds.join(',') },
    });
  }

  analyticsSummary(days: number) {
    return this.http.request<AnalyticsSummary>('GET', '/api/v1/analytics/summary', { query: { days } });
  }

  // --- wewnętrzne ---

  private async startSession(tokens: AuthTokens) {
    this.cachedUserId = null;
    await this.http.storage.saveTokens(tokens);
  }

  private async endSession() {
    await this.http.storage.clear();
    this.cachedUserId = null;
    this.registeredPushToken = null;
  }
}

async function imageForm(image: ImageFile): Promise<FormData> {
  const extension = image.mimeType === 'image/png' ? 'png' : image.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const form = new FormData();
  if (Platform.OS === 'web') {
    form.append('file', await (await fetch(image.uri)).blob(), `image.${extension}`);
    return form;
  }
  // React Native wysyła plik z dysku, gdy dostanie obiekt { uri, name, type }.
  form.append('file', { uri: image.uri, name: `image.${extension}`, type: image.mimeType } as unknown as Blob);
  return form;
}

export function createApi(storage: TokenStorage = new SecureTokenStorage(), baseUrl = API_BASE_URL) {
  return new SonglyApi(new HttpClient(baseUrl, storage));
}

export const api = createApi();
