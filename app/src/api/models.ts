// Modele odpowiadają schematom z kontraktu OpenAPI backendu (contract/openapi.json).
// Zgodność pól pilnuje test src/api/__tests__/contract.test.ts.

export type ApiErrorBody = {
  code: string;
  message: string;
  timestamp: string;
  path: string;
};

export type Page<T> = {
  content: T[];
  page: PageMetadata;
};

export type PageMetadata = {
  size: number;
  number: number;
  totalElements: number;
  totalPages: number;
};

export const isLastPage = (page: Page<unknown>) => page.page.number + 1 >= page.page.totalPages;

// --- identity ---

export type RegisterRequest = { email: string; password: string; termsAccepted: boolean };
export type VerifyEmailRequest = { token: string };
export type LoginRequest = { email: string; password: string };
export type RefreshRequest = { refreshToken: string };
export type DeleteAccountRequest = { password: string };
export type ChangePasswordRequest = { currentPassword: string; newPassword: string };
export type PasswordResetRequest = { email: string };
export type PasswordResetConfirmRequest = { token: string; newPassword: string };

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
};

export type AppealStatus = 'PENDING' | 'REJECTED' | 'ESCALATED' | 'ESCALATION_REJECTED';

export type Suspension = {
  suspended: boolean;
  reason?: string | null;
  suspendedAt?: string | null;
  expiresAt?: string | null;
  appealStatus?: AppealStatus | null;
  appealedAt?: string | null;
};

export type SuspensionAppealRequest = { text: string };

// --- admin ---

export type AdminList = { userIds: string[] };
export type SuspendAccountRequest = { reason: string; durationDays?: number | null };

export type SuspendedAccount = {
  userId: string;
  reason?: string | null;
  suspendedAt: string;
  expiresAt?: string | null;
  appealStatus?: AppealStatus | null;
  appealText?: string | null;
  appealedAt?: string | null;
};

export type EscalatedAppeal = {
  userId: string;
  communityId: string;
  communityName?: string | null;
  reason?: string | null;
  bannedAt: string;
  expiresAt?: string | null;
  appealText?: string | null;
  appealedAt?: string | null;
  escalatedAt?: string | null;
};

export type AnalyticsCount = { type: string; count: number };
export type AnalyticsSummary = { windowDays: number; since: string; counts: AnalyticsCount[] };

export type ProfileSummary = {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  suspended: boolean;
};

// --- content ---

export type Post = {
  id: string;
  authorId: string;
  authorDisplayName: string;
  authorAvatarUrl?: string | null;
  content: string;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  shareCount: number;
  sharedByMe: boolean;
  communityId?: string | null;
  imageUrl?: string | null;
};

export type CreatePostRequest = { content: string; imageKey?: string | null };
export type PostImage = { key: string; url: string };

export type Comment = {
  id: string;
  postId: string;
  authorId: string;
  authorDisplayName: string;
  authorAvatarUrl?: string | null;
  content: string;
  createdAt: string;
};

export type CreateCommentRequest = { content: string };

export const REPORT_REASONS = ['SPAM', 'HARASSMENT', 'HATE_SPEECH', 'ILLEGAL_CONTENT', 'OTHER'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export type ReportPostRequest = { reason: ReportReason; details?: string | null };

export type PostReport = {
  id: string;
  post: Post;
  reporterId: string;
  reporterDisplayName?: string | null;
  reason: ReportReason;
  details?: string | null;
  createdAt: string;
  reportCount: number;
  reporterUpheldCount: number;
  reporterDismissedCount: number;
  comment?: Comment | null;
};

// --- profile ---

export type Profile = {
  userId: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
};

export type Genre = { id: string; name: string };

export type PublicProfile = {
  userId: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  favoriteGenres: Genre[];
};

export type UpdateProfileRequest = { displayName: string; bio?: string | null };
export type SetFavoriteGenresRequest = { genreIds: string[] };

export type UserSearchResult = { userId: string; displayName: string; avatarUrl?: string | null };

// --- social ---

export type FriendRequestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED';
export type FriendRequestDirection = 'INCOMING' | 'OUTGOING';

export type Friend = {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  friendsSince: string;
};

export type FriendRequest = {
  id: string;
  requesterId: string;
  requesterDisplayName: string;
  requesterAvatarUrl?: string | null;
  addresseeId: string;
  addresseeDisplayName: string;
  addresseeAvatarUrl?: string | null;
  status: FriendRequestStatus;
  createdAt: string;
};

export type SendFriendRequestRequest = { addresseeId: string };
export type FriendshipStatus = 'NONE' | 'FRIENDS' | 'REQUEST_SENT' | 'REQUEST_RECEIVED';
export type FriendshipStatusResponse = { status: FriendshipStatus };
export type BlockStatus = { blocked: boolean };
export type BlockedUser = { userId: string; displayName: string; blockedAt: string };

// --- matching ---

export type Match = {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  score: number;
  sharedGenreIds: string[];
  confidence: number;
};

export type MatchConfidence = 'LOW' | 'MEDIUM' | 'HIGH';

export const matchScorePercent = (m: Match) => Math.trunc(m.score * 100);

export const matchConfidenceLevel = (m: Match): MatchConfidence =>
  m.confidence < 0.5 ? 'LOW' : m.confidence < 0.75 ? 'MEDIUM' : 'HIGH';

// --- community ---

export type CommunityRole = 'OWNER' | 'MODERATOR' | 'MEMBER';

export type Community = {
  id: string;
  name: string;
  description?: string | null;
  ownerId: string;
  ownerDisplayName?: string | null;
  ownerAvatarUrl?: string | null;
  memberCount: number;
  myRole?: CommunityRole | null;
  createdAt: string;
};

export const isCommunityMember = (c: Community) => c.myRole != null;
export const isCommunityOwner = (c: Community) => c.myRole === 'OWNER';
export const isCommunityModerator = (c: Community) => c.myRole === 'OWNER' || c.myRole === 'MODERATOR';

export type CommunityMember = {
  userId: string;
  displayName: string;
  avatarUrl?: string | null;
  role: CommunityRole;
  joinedAt: string;
};

export type CreateCommunityRequest = { name: string; description?: string | null };
export type UpdateCommunityRequest = { name: string; description?: string | null };

export type BanDetails = {
  reason?: string | null;
  createdAt: string;
  expiresAt?: string | null;
  appealStatus?: AppealStatus | null;
  appealedAt?: string | null;
};

export type MembershipStatus = {
  status: 'MEMBER' | 'BANNED' | 'NONE';
  role?: CommunityRole | null;
  joinedAt?: string | null;
  ban?: BanDetails | null;
};

export type CommunityBan = {
  userId: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  reason?: string | null;
  bannedBy?: string | null;
  createdAt: string;
  expiresAt?: string | null;
  appealStatus?: AppealStatus | null;
  appealText?: string | null;
  appealedAt?: string | null;
};

export type BanMemberRequest = { reason?: string | null; durationDays?: number | null };
export type SetMemberRoleRequest = { role: 'MODERATOR' | 'MEMBER' };
export type BanAppealRequest = { text: string };

export type ModerationLogEntry = {
  action: string;
  actorId?: string | null;
  subjectId?: string | null;
  communityId?: string | null;
  occurredAt: string;
  expiresAt?: string | null;
  reportCount?: number | null;
};

// --- notifications ---

export type Notification = {
  id: string;
  type: string;
  actorId: string;
  actorDisplayName?: string | null;
  actorAvatarUrl?: string | null;
  resourceId: string;
  createdAt: string;
  readAt?: string | null;
};

export type UnreadCount = { count: number };
export type MailPreferences = { decisionsAboutMe: boolean; moderationQueue: boolean };
export type UpdateMailPreferencesRequest = MailPreferences;
export type PushPlatform = 'ANDROID' | 'IOS';
export type RegisterPushDeviceRequest = { token: string; platform: PushPlatform };
export type RemovePushDeviceRequest = { token: string };

// --- now playing ---

export type NowPlayingStatus = {
  provider: string;
  title: string;
  artist?: string | null;
  album?: string | null;
  imageUrl?: string | null;
  playing: boolean;
  fetchedAt?: string | null;
};

export const providerLabel = (provider: string) =>
  provider === 'manual' ? 'wpisane ręcznie' : provider === 'spotify' ? 'Spotify' : provider;

export type ManualNowPlayingRequest = {
  title: string;
  artist?: string | null;
  album?: string | null;
  source?: string | null;
};

export type ConnectResponse = { authorizeUrl: string };
export type CompleteConnectRequest = { ticket: string };

export type FriendNowPlaying = {
  userId: string;
  displayName?: string | null;
  avatarUrl?: string | null;
  status?: NowPlayingStatus | null;
};

export type NowPlayingSettings = { shareWithFriends: boolean; spotifyConnected: boolean };
export type UpdateNowPlayingSettingsRequest = { shareWithFriends: boolean };
