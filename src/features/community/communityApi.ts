import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

import {
  normalizeAudience,
  PUBLIC_AUDIENCE,
  type AudienceSelection,
  type PostAudience,
} from "./audience";
import { prepareCommunityImage } from "./imagePrepare";

export { normalizeAudience, PUBLIC_AUDIENCE };
export type { AudienceSelection, PostAudience };

// New social tables are not in generated types until the migration is applied
// and types are regenerated. This local untyped client keeps generated files
// untouched while all table names stay in this one file.
const db = supabase as unknown as SupabaseClient;

// What another joined mother may see. Nothing else from profiles, and
// nothing at all from private_profiles, belongs in this type.
export type PublicProfile = {
  id: string;
  display_name: string | null;
  username?: string | null | undefined;
  is_verified?: boolean | undefined;
  avatar_url: string | null;
  cover_url?: string | null;
  bio: string | null;
  location: string | null;
};

// Her own community profile. Consent time is returned only to herself by
// social_my_community_profile, never through the public profile view.
export type OwnPublicProfile = PublicProfile & {
  community_consent_at: string | null;
  username_changed_at?: string | null | undefined;
  // False only before the username migration is live, when the old own
  // profile RPC does not return a username field at all. Existing joined
  // mothers are not locked out during that short deploy gap.
  username_ready?: boolean | undefined;
  default_post_audience?: PostAudience | undefined;
  default_audience_include_ids?: string[] | undefined;
  default_audience_exclude_ids?: string[] | undefined;
};

export type Person = {
  id: string;
  name: string;
  username?: string | null | undefined;
  isVerified?: boolean | undefined;
  avatarUrl: string | null;
  initials: string;
  bio?: string | null;
  location?: string | null;
  coverUrl?: string | null;
};
export type CommunityPost = {
  id: string;
  userId: string;
  circleId: string | null;
  body: string;
  imageUrl: string | null;
  createdAt: string;
  author: Person;
  likeCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  comments: CommunityComment[];
  kind?: "post" | "life_event" | "profile_picture" | "cover_photo";
  lifeEvent?: string | null;
  sharedFromPostId?: string | null;
  sharedOriginal?: CommunityPost | null;
  sharedOriginalUnavailable?: boolean;
  adminHidden?: boolean;
  audience: PostAudience;
  audienceIncludeIds: string[];
  audienceExcludeIds: string[];
};
export type CommentReaction = "like" | "love" | "haha" | "care" | "sad" | "angry";
export type CommunityComment = {
  id: string;
  postId: string;
  userId: string;
  parentCommentId?: string | null;
  body: string;
  createdAt: string;
  author: Person;
  reactionCounts?: Partial<Record<CommentReaction, number>>;
  myReaction?: CommentReaction | null;
};
export type CommunityStory = {
  id: string;
  userId: string;
  imageUrl: string;
  caption: string;
  author: Person;
};
export type Friendship = {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: "pending" | "accepted" | "declined";
  person: Person;
};
export type CircleMember = {
  person: Person;
  role: "member" | "admin";
  joinedAt: string | null;
};

export type CommunityCircle = {
  id: string;
  slug: string;
  name: string;
  description: string;
  imageUrl: string | null;
  memberCount: number;
  joined: boolean;
  createdBy?: string | null;
  createdAt?: string | null;
  members?: CircleMember[];
  myRole?: "member" | "admin" | null;
  pinned?: boolean;
  notificationsEnabled?: boolean;
  lastSeenAt?: string | null;
  newPostCount?: number;
  latestPostAt?: string | null;
  // False only in the short deploy gap before the Circles SQL is live.
  // The list still works from old fields. Pin, mute, report and admin
  // tools then show a plain database-update message.
  circlesReady?: boolean;
};

export const SEEDED_CIRCLE_SLUGS = ["mother-support", "daily-help", "ask-mothers"] as const;

export function circleNameKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function validateCircleName(
  name: string,
  circles: Pick<CommunityCircle, "id" | "name">[],
  ownCircleId?: string,
  isGlobalAdmin = false,
): string {
  const clean = name.trim();
  const key = circleNameKey(clean);
  if (clean.length < 2) return "Circle name is too short. Use at least 2 characters.";
  if (clean.length > 80) return "Circle name is too long. Use 80 characters or less.";
  const reserved = [
    "mamagist",
    "debby",
    "admin",
    "support",
    "mamagistofficial",
    "debbyofficial",
    "officialmamagist",
    "officialdebby",
    "mamagistsupport",
    "askdebby",
  ];
  if (!isGlobalAdmin && reserved.includes(key)) {
    return "That circle name is reserved for Mamagist.";
  }
  if (circles.some((circle) => circle.id !== ownCircleId && circleNameKey(circle.name) === key)) {
    return "A circle with that name already exists. Please choose another name.";
  }
  return "";
}

export function sortJoinedCircles(circles: CommunityCircle[]): CommunityCircle[] {
  return [...circles].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    const newDiff = (b.newPostCount ?? 0) - (a.newPostCount ?? 0);
    if (newDiff) return newDiff;
    const latest = String(b.latestPostAt ?? "").localeCompare(String(a.latestPostAt ?? ""));
    if (latest) return latest;
    return a.name.localeCompare(b.name);
  });
}
export type CommunityMessage = {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  createdAt: string;
};
export type CommunityConversation = {
  id: string;
  person: Person;
  messages: CommunityMessage[];
  updatedAt: string;
  unreadCount: number;
};
export type CommunityNotification = {
  id: string;
  kind: string;
  body: string;
  actor: Person | null;
  readAt: string | null;
  createdAt: string;
};
export type CommunityData = {
  mode: "real";
  me: OwnPublicProfile;
  posts: CommunityPost[];
  sharedOriginals?: CommunityPost[];
  stories: CommunityStory[];
  people: Person[];
  friendships: Friendship[];
  circles: CommunityCircle[];
  conversations: CommunityConversation[];
  allPeople: Person[];
  publicFriendships: { requesterId: string; addresseeId: string }[];
  followingIds: string[];
  follows?: { followerId: string; followingId: string }[];
  hiddenPostIds: string[];
  removedSuggestionIds?: string[];
  growthReady?: boolean;
  notifications: CommunityNotification[];
  isAdmin: boolean;
  closeFriendIds: string[];
  defaultAudience: AudienceSelection;
  isHelper: boolean;
  securityReady?: boolean;
};

export type CommunityReport = {
  id: string;
  reason: string;
  status: string;
  createdAt: string;
  reporter: Person;
  reportedUser: Person | null;
  postId: string | null;
  postBody: string | null;
  postImageUrl: string | null;
  commentId: string | null;
  commentBody: string | null;
  circleId?: string | null;
  circleName?: string | null;
  contentHidden: boolean;
  reportedUserBlocked: boolean;
  resolutionNote: string | null;
  storyId?: string | null;
  storyCaption?: string | null;
  storyImageUrl?: string | null;
  audience?: PostAudience | null;
  waitingForAdmin?: boolean;
  canAct?: boolean;
};

export type HelperCandidate = {
  id: string;
  displayName: string;
  username: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  isHelper: boolean;
  isAdmin: boolean;
};

export type AuditEntry = {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  reportId: string | null;
  createdAt: string;
};
export type CommunityAdminCounts = {
  totalUsers: number;
  joinedCommunity: number;
  posts: number;
  stories: number;
  comments: number;
  reportsWaiting: number;
};

export type CommunityLoad =
  | CommunityData
  | { mode: "demo"; reason: "missing-backend" | "signed-out" | "error" }
  | { mode: "consent"; me: OwnPublicProfile };

export const communityQueryKey = (userId: string) => ["community", userId] as const;

const COMMUNITY_CACHE_KEY = "mamagist-community-public-cache-v4";

/**
 * Session cache for instant Community return. Public Community data plus her
 * own circle pin, quiet choice and removed suggestions are stored so Home
 * feed does not flash a muted circle or removed mother. Chats, notifications,
 * hidden posts, saved state, pending friend requests, admin state and private
 * pregnancy or Debby data are never written here.
 */
function stripPostAudienceLists(post: CommunityPost): CommunityPost {
  return {
    ...post,
    savedByMe: false,
    audience: normalizeAudience(post.audience),
    audienceIncludeIds: [],
    audienceExcludeIds: [],
    ...(post.sharedOriginal ? { sharedOriginal: stripPostAudienceLists(post.sharedOriginal) } : {}),
  };
}

export function communityDataForSessionCache(load: CommunityData): CommunityData {
  return {
    ...load,
    me: {
      ...load.me,
      community_consent_at: "cached",
      username_changed_at: null,
      default_post_audience: "public",
      default_audience_include_ids: [],
      default_audience_exclude_ids: [],
    },
    posts: load.posts.map(stripPostAudienceLists),
    ...(load.sharedOriginals
      ? { sharedOriginals: load.sharedOriginals.map(stripPostAudienceLists) }
      : {}),
    friendships: load.friendships.filter((item) => item.status === "accepted"),
    conversations: [],
    hiddenPostIds: [],
    notifications: [],
    isAdmin: false,
    isHelper: false,
    securityReady: false,
    closeFriendIds: [],
    defaultAudience: { ...PUBLIC_AUDIENCE },
    circles: load.circles.map((circle) => ({
      ...circle,
      lastSeenAt: null,
      newPostCount: 0,
    })),
  };
}

export function cacheCommunityForSession(userId: string, load: CommunityLoad): void {
  if (typeof window === "undefined" || load.mode !== "real") return;
  const safe = communityDataForSessionCache(load);
  try {
    window.sessionStorage.setItem(
      COMMUNITY_CACHE_KEY,
      JSON.stringify({ userId, savedAt: Date.now(), data: safe }),
    );
  } catch {
    // Storage can be full or blocked. Community still works without cache.
  }
}

export function readCommunitySessionCache(userId: string): CommunityData | undefined {
  if (typeof window === "undefined" || !userId) return undefined;
  try {
    const raw = window.sessionStorage.getItem(COMMUNITY_CACHE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as { userId?: string; data?: CommunityData };
    if (parsed.userId !== userId || parsed.data?.mode !== "real") return undefined;
    return parsed.data;
  } catch {
    return undefined;
  }
}

type Row = Record<string, unknown>;

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}
function nullableText(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}
export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "M";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
export function personFromProfile(row: Row | undefined, fallbackId = ""): Person {
  const name = text(row?.display_name).trim() || "Mamagist mother";
  return {
    id: text(row?.id) || fallbackId,
    name,
    username: nullableText(row?.username),
    isVerified: row?.is_verified === true,
    avatarUrl: nullableText(row?.avatar_url),
    initials: initialsFor(name),
    bio: nullableText(row?.bio),
    location: nullableText(row?.location),
    coverUrl: nullableText(row?.cover_url),
  };
}
export function isMissingBackendError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = text((error as Row).code);
  const message = `${text((error as Row).message)} ${text((error as Row).details)}`.toLowerCase();
  return (
    ["42P01", "42703", "PGRST200", "PGRST202", "PGRST204", "PGRST205"].includes(code) ||
    message.includes("does not exist") ||
    message.includes("schema cache") ||
    message.includes("could not find the table") ||
    (message.includes("could not find the") && message.includes("column"))
  );
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string" && Boolean(item))
    : [];
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object") return text((error as Row).message);
  return typeof error === "string" ? error : "";
}

export function friendlyCommunityError(error: unknown, fallback: string): string {
  const message = errorMessage(error).trim();
  if (!message) return fallback;
  const lower = message.toLowerCase();
  const rawMarkers = [
    "row-level security",
    "row level security",
    "violates",
    "constraint",
    "duplicate key",
    "permission denied",
    "schema cache",
    "does not exist",
    "could not find",
    "invalid input syntax",
    "foreign key",
    "null value",
    "pgrst",
    "42501",
    "42703",
    "42p01",
    'relation "',
    'column "',
    "syntax error",
  ];
  if (rawMarkers.some((marker) => lower.includes(marker))) return fallback;
  const plainTopics = [
    "slow down",
    "too many",
    "wait",
    "audience",
    "spam",
    "image",
    "picture",
    "photo",
    "close friend",
    "only show",
    "do not show",
    "don't show",
    "choose at least",
    "choose who",
    "friend",
    "shared",
    "share",
    "hidden",
    "blocked",
    "admin only",
    "helper",
    "backup",
    "database update",
    "heic",
    "heif",
  ];
  if (plainTopics.some((topic) => lower.includes(topic))) return message;
  // Short plain sentences from our own checks can pass. Raw database text
  // usually has underscores or code words and falls back.
  if (/^[A-Z][^_]{2,180}[.!]$/.test(message)) return message;
  return fallback;
}

function isAudienceBackendMissing(error: unknown): boolean {
  const lower =
    `${errorMessage(error)} ${error && typeof error === "object" ? text((error as Row).details) : ""}`.toLowerCase();
  return (
    isMissingBackendError(error) &&
    (lower.includes("audience") ||
      lower.includes("social_set_default_audience") ||
      lower.includes("social_set_close_friend"))
  );
}

function isRestrictedAudience(selection: AudienceSelection): boolean {
  return (
    selection.audience !== "public" ||
    selection.includeIds.length > 0 ||
    selection.excludeIds.length > 0
  );
}

function cleanAudienceSelection(
  selection: AudienceSelection | undefined,
  circleId: string | null,
): AudienceSelection {
  if (circleId || !selection) return { ...PUBLIC_AUDIENCE };
  const audience = normalizeAudience(selection.audience);
  return {
    audience,
    includeIds: audience === "include" ? [...new Set(stringArray(selection.includeIds))] : [],
    excludeIds: audience === "exclude" ? [...new Set(stringArray(selection.excludeIds))] : [],
  };
}

export function isValidCommunityImageUrl(url: string, userId: string): boolean {
  if (!url || !userId) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (parsed.hostname !== "rgmsaopxjmirvxslrtxk.supabase.co") return false;
  const prefix = `/storage/v1/object/public/community-media/${encodeURIComponent(userId)}/`;
  if (!parsed.pathname.startsWith(prefix)) return false;
  const rest = parsed.pathname.slice(prefix.length);
  if (!rest || rest.includes("/")) return false;
  return /\.(?:jpe?g|png|webp|gif|avif)$/i.test(rest);
}

async function rows(table: string, query: (q: ReturnType<typeof db.from>) => unknown) {
  const result = (await query(db.from(table))) as { data: Row[] | null; error: unknown };
  if (result.error) throw result.error;
  return result.data ?? [];
}

async function optionalRows(table: string, query: (q: ReturnType<typeof db.from>) => unknown) {
  try {
    return await rows(table, query);
  } catch (error) {
    if (isMissingBackendError(error)) return [];
    throw error;
  }
}

async function loadCommentRows(): Promise<Row[]> {
  try {
    return await rows("social_comments", (q) =>
      q
        .select("id, post_id, user_id, parent_comment_id, body, created_at")
        .order("created_at", { ascending: true })
        .limit(1000),
    );
  } catch (error) {
    if (!isMissingBackendError(error)) throw error;
    return rows("social_comments", (q) =>
      q
        .select("id, post_id, user_id, body, created_at")
        .order("created_at", { ascending: true })
        .limit(500),
    );
  }
}

async function loadCircleRows(): Promise<{ rows: Row[]; ready: boolean }> {
  try {
    return {
      ready: true,
      rows: await rows("social_circles", (q) =>
        q
          .select("id, slug, name, description, image_url, created_by, created_at")
          .order("created_at", { ascending: true }),
      ),
    };
  } catch (error) {
    if (!isMissingBackendError(error)) throw error;
    return {
      ready: false,
      rows: await rows("social_circles", (q) =>
        q.select("id, slug, name, description, image_url").order("created_at", { ascending: true }),
      ),
    };
  }
}

async function loadCircleMemberRows(): Promise<{ rows: Row[]; ready: boolean }> {
  // Public member fields only. Her own last seen, pin and mute choices come
  // from social_my_circle_settings, so they never leak for other mothers.
  try {
    return {
      ready: true,
      rows: await rows("social_circle_members", (q) =>
        q.select("circle_id, user_id, role, joined_at").limit(2000),
      ),
    };
  } catch (error) {
    if (!isMissingBackendError(error)) throw error;
    return {
      ready: false,
      rows: await rows("social_circle_members", (q) => q.select("circle_id, user_id").limit(2000)),
    };
  }
}

async function loadMyCircleSettings(): Promise<{ rows: Row[]; ready: boolean }> {
  const { data, error } = await db.rpc("social_my_circle_settings");
  if (error) {
    if (isMissingBackendError(error)) return { rows: [], ready: false };
    throw error;
  }
  return { rows: Array.isArray(data) ? (data as Row[]) : [], ready: true };
}

function publicProfileFromRow(row: Row): PublicProfile {
  return {
    id: text(row.id),
    display_name: nullableText(row.display_name),
    username: nullableText(row.username),
    is_verified: row.is_verified === true,
    avatar_url: nullableText(row.avatar_url),
    cover_url: nullableText(row.cover_url),
    bio: nullableText(row.bio),
    location: nullableText(row.location),
  };
}

function ownProfileFromRow(row: Row): OwnPublicProfile {
  const hasDefault = Object.prototype.hasOwnProperty.call(row, "default_post_audience");
  return {
    ...publicProfileFromRow(row),
    community_consent_at: nullableText(row.community_consent_at),
    username_changed_at: nullableText(row.username_changed_at),
    username_ready: Object.prototype.hasOwnProperty.call(row, "username"),
    ...(hasDefault
      ? {
          default_post_audience: normalizeAudience(row.default_post_audience),
          default_audience_include_ids: stringArray(row.default_audience_include_ids),
          default_audience_exclude_ids: stringArray(row.default_audience_exclude_ids),
        }
      : {}),
  };
}

function defaultAudienceFromProfile(me: OwnPublicProfile): AudienceSelection {
  if (!me.default_post_audience) return { ...PUBLIC_AUDIENCE };
  return cleanAudienceSelection(
    {
      audience: me.default_post_audience,
      includeIds: me.default_audience_include_ids ?? [],
      excludeIds: me.default_audience_exclude_ids ?? [],
    },
    null,
  );
}

/**
 * Another mother's public profile. The safe view returns name, picture, bio
 * and location only, and only to a joined mother who is not blocked. The
 * direct-table fallback keeps the app working before the privacy migration
 * is applied, and still selects those safe columns only.
 */
export async function loadPublicProfile(userId: string): Promise<PublicProfile | null> {
  const view = await db
    .from("social_public_profiles")
    .select("id, display_name, username, is_verified, avatar_url, cover_url, bio, location")
    .eq("id", userId)
    .maybeSingle();
  if (!view.error) {
    return view.data ? publicProfileFromRow(view.data as Row) : null;
  }
  if (!isMissingBackendError(view.error)) throw view.error;
  const oldView = await db
    .from("social_public_profiles")
    .select("id, display_name, avatar_url, cover_url, bio, location")
    .eq("id", userId)
    .maybeSingle();
  if (!oldView.error) {
    return oldView.data ? publicProfileFromRow(oldView.data as Row) : null;
  }
  if (!isMissingBackendError(oldView.error)) throw oldView.error;
  const { data, error } = await db
    .from("profiles")
    .select("id, display_name, avatar_url, cover_url, bio, location")
    .eq("id", userId)
    .not("community_consent_at", "is", null)
    .maybeSingle();
  if (error) throw error;
  return data ? publicProfileFromRow(data as Row) : null;
}

/** Her own profile, including her own consent time. */
export async function loadOwnPublicProfile(userId: string): Promise<OwnPublicProfile | null> {
  const rpc = await db.rpc("social_my_community_profile");
  if (!rpc.error) {
    const row = Array.isArray(rpc.data) ? (rpc.data[0] as Row | undefined) : undefined;
    return row ? ownProfileFromRow(row) : null;
  }
  if (!isMissingBackendError(rpc.error)) throw rpc.error;
  const extended = await db
    .from("profiles")
    .select(
      "id, display_name, avatar_url, bio, location, community_consent_at, default_post_audience, default_audience_include_ids, default_audience_exclude_ids",
    )
    .eq("id", userId)
    .maybeSingle();
  if (!extended.error) {
    return extended.data ? ownProfileFromRow(extended.data as Row) : null;
  }
  if (!isMissingBackendError(extended.error)) throw extended.error;
  const { data, error } = await db
    .from("profiles")
    .select("id, display_name, avatar_url, bio, location, community_consent_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data ? ownProfileFromRow(data as Row) : null;
}

export async function savePublicProfile(
  userId: string,
  values: Partial<Omit<PublicProfile, "id" | "is_verified">>,
): Promise<void> {
  const current =
    values.display_name === undefined ||
    values.username === undefined ||
    values.avatar_url === undefined ||
    values.cover_url === undefined ||
    values.bio === undefined ||
    values.location === undefined
      ? await loadOwnPublicProfile(userId)
      : null;
  const merged = {
    display_name:
      values.display_name === undefined ? (current?.display_name ?? null) : values.display_name,
    username: values.username === undefined ? (current?.username ?? null) : values.username,
    avatar_url: values.avatar_url === undefined ? (current?.avatar_url ?? null) : values.avatar_url,
    cover_url: values.cover_url === undefined ? (current?.cover_url ?? null) : values.cover_url,
    bio: values.bio === undefined ? (current?.bio ?? null) : values.bio,
    location: values.location === undefined ? (current?.location ?? null) : values.location,
  };

  // Only an explicit username save uses the new RPC. Picture, cover and
  // other old saves keep the old RPC, so an existing joined mother is not
  // blocked from changing her picture before she finishes her username.
  if (values.username !== undefined) {
    const rpc = await db.rpc("social_save_my_public_profile_v3", {
      p_display_name: merged.display_name,
      p_username: merged.username,
      p_avatar_url: merged.avatar_url,
      p_cover_url: merged.cover_url,
      p_bio: merged.bio,
      p_location: merged.location,
    });
    if (!rpc.error) return;
    if (isMissingBackendError(rpc.error)) {
      throw new Error("Username needs the new Community database update first.");
    }
    throw rpc.error;
  }

  const rpc = await db.rpc("social_save_my_public_profile_v2", {
    p_display_name: merged.display_name,
    p_avatar_url: merged.avatar_url,
    p_cover_url: merged.cover_url,
    p_bio: merged.bio,
    p_location: merged.location,
  });
  if (!rpc.error) return;
  if (!isMissingBackendError(rpc.error)) throw rpc.error;
  if (values.cover_url !== undefined && values.cover_url !== (current?.cover_url ?? null)) {
    throw new Error("Cover photo needs the new Community database update first.");
  }
  const oldRpc = await db.rpc("social_save_my_public_profile", {
    p_display_name: merged.display_name,
    p_avatar_url: merged.avatar_url,
    p_bio: merged.bio,
    p_location: merged.location,
  });
  if (!oldRpc.error) return;
  if (!isMissingBackendError(oldRpc.error)) throw oldRpc.error;
  throw new Error("Community profile saving is not ready yet. Please try again later.");
}

export type JoinCommunityValues = {
  displayName: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
};

export async function joinCommunity(userId: string, values: JoinCommunityValues): Promise<void> {
  const rpc = await db.rpc("social_join_community_v2", {
    p_display_name: values.displayName.trim(),
    p_username: values.username,
    p_avatar_url: values.avatarUrl,
    p_bio: values.bio,
    p_location: values.location,
  });
  if (!rpc.error) return;
  if (!isMissingBackendError(rpc.error)) throw rpc.error;

  // Short deploy gap only, before the username SQL is live. Keep the old
  // joining path working and save picture, bio and location through the old
  // profile RPC. Username is not saved here. The new frontend asks her to
  // finish it as soon as the database update is live.
  const oldRpc = await db.rpc("social_join_community", {
    p_display_name: values.displayName.trim(),
  });
  if (oldRpc.error) throw oldRpc.error;
  await savePublicProfile(userId, {
    display_name: values.displayName.trim(),
    avatar_url: values.avatarUrl,
    bio: values.bio,
    location: values.location,
  });
  throw new Error(
    "You have joined Community. Username saving needs the new database update, so please finish it when the app asks.",
  );
}

export async function checkUsernameAvailability(
  username: string,
): Promise<"available" | "taken" | "reserved" | "invalid" | "unknown"> {
  const rpc = await db.rpc("social_username_available", { p_username: username });
  if (rpc.error) return "unknown";
  const result = typeof rpc.data === "string" ? rpc.data : "";
  return result === "available" ||
    result === "taken" ||
    result === "reserved" ||
    result === "invalid"
    ? result
    : "unknown";
}

async function loadPeopleRows(): Promise<Row[]> {
  try {
    return await rows("social_public_profiles", (q) =>
      q
        .select("id, display_name, username, is_verified, avatar_url, cover_url, bio, location")
        .limit(200),
    );
  } catch (error) {
    if (!isMissingBackendError(error)) throw error;
    try {
      return await rows("social_public_profiles", (q) =>
        q.select("id, display_name, avatar_url, cover_url, bio, location").limit(200),
      );
    } catch (viewError) {
      if (!isMissingBackendError(viewError)) throw viewError;
    }
    // Before the privacy migration only. Name and photo only.
    return rows("profiles", (q) =>
      q.select("id, display_name, avatar_url").not("community_consent_at", "is", null).limit(200),
    );
  }
}

export async function uploadCommunityPicture(
  userId: string,
  file: File,
  kind: "avatar" | "cover" | "post" | "story" | "circle",
): Promise<string> {
  const looksHeic = /\.(?:heic|heif)$/i.test(file.name) || /image\/hei[cf]/i.test(file.type);
  if (!file.type.startsWith("image/") && !looksHeic) {
    throw new Error("Please choose a picture file.");
  }
  if (file.size > 8 * 1024 * 1024) throw new Error("Picture is too big. Choose one under 8 MB.");
  let prepared: File;
  try {
    prepared = await prepareCommunityImage(file, kind);
  } catch (error) {
    throw new Error(
      friendlyCommunityError(
        error,
        "This picture could not be prepared. Please choose another picture.",
      ),
    );
  }
  if (!prepared.type.startsWith("image/")) {
    throw new Error("This picture could not be prepared. Please choose another picture.");
  }
  const extByType: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/avif": "avif",
  };
  const ext =
    extByType[prepared.type.toLowerCase()] ||
    prepared.name
      .split(".")
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") ||
    "jpg";
  if (!["jpg", "jpeg", "png", "webp", "gif", "avif"].includes(ext)) {
    throw new Error("This picture type is not supported. Please choose a JPG or PNG picture.");
  }
  const path = `${userId}/${kind}-${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const { error } = await db.storage.from("community-media").upload(path, prepared, {
    contentType: prepared.type,
    upsert: false,
  });
  if (error) {
    throw new Error(
      friendlyCommunityError(error, "Picture upload did not work. Please try again."),
    );
  }
  const publicUrl = db.storage.from("community-media").getPublicUrl(path).data.publicUrl;
  if (!isValidCommunityImageUrl(publicUrl, userId)) {
    throw new Error("Picture upload did not finish safely. Please try again.");
  }
  return publicUrl;
}

export async function deleteCommunityPicture(userId: string, publicUrl: string): Promise<void> {
  const marker = "/storage/v1/object/public/community-media/";
  const index = publicUrl.indexOf(marker);
  if (index < 0) return;
  const path = decodeURIComponent(publicUrl.slice(index + marker.length).split("?")[0] ?? "");
  if (!path.startsWith(`${userId}/`)) return;
  const { error } = await db.storage.from("community-media").remove([path]);
  if (error) throw error;
}

const POST_SELECT =
  "id, user_id, circle_id, body, image_url, created_at, kind, life_event, shared_from_post_id, shared_original_unavailable, admin_hidden_at, audience, audience_include_ids, audience_exclude_ids";
const POST_SELECT_NO_AUDIENCE =
  "id, user_id, circle_id, body, image_url, created_at, kind, life_event, shared_from_post_id, shared_original_unavailable, admin_hidden_at";

async function loadPostRows(): Promise<{ rows: Row[]; audienceReady: boolean }> {
  try {
    return {
      audienceReady: true,
      rows: await rows("social_posts", (q) =>
        q.select(POST_SELECT).order("created_at", { ascending: false }).limit(50),
      ),
    };
  } catch (error) {
    if (!isMissingBackendError(error)) throw error;
  }
  try {
    return {
      audienceReady: false,
      rows: await rows("social_posts", (q) =>
        q.select(POST_SELECT_NO_AUDIENCE).order("created_at", { ascending: false }).limit(50),
      ),
    };
  } catch (error) {
    if (!isMissingBackendError(error)) throw error;
    return {
      audienceReady: false,
      rows: await rows("social_posts", (q) =>
        q
          .select("id, user_id, circle_id, body, image_url, created_at, kind, life_event")
          .order("created_at", { ascending: false })
          .limit(50),
      ),
    };
  }
}

async function loadStoryRows(): Promise<Row[]> {
  try {
    return await rows("social_stories", (q) =>
      q
        .select("id, user_id, image_url, caption, admin_hidden_at")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(50),
    );
  } catch (error) {
    if (!isMissingBackendError(error)) throw error;
    return rows("social_stories", (q) =>
      q
        .select("id, user_id, image_url, caption")
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(50),
    );
  }
}

async function loadCloseFriendIds(userId: string): Promise<{ ids: string[]; ready: boolean }> {
  try {
    const result = await rows("social_close_friends", (q) =>
      q.select("friend_id").eq("owner_id", userId).limit(500),
    );
    return { ids: result.map((row) => text(row.friend_id)).filter(Boolean), ready: true };
  } catch (error) {
    if (isMissingBackendError(error)) return { ids: [], ready: false };
    throw error;
  }
}

async function loadRemovedSuggestionRows(
  userId: string,
): Promise<{ ids: string[]; ready: boolean }> {
  try {
    const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
    const result = await rows("social_removed_suggestions", (q) =>
      q
        .select("suggested_user_id, removed_at")
        .eq("user_id", userId)
        .gt("removed_at", since)
        .limit(500),
    );
    return {
      ready: true,
      ids: result.map((row) => text(row.suggested_user_id)).filter(Boolean),
    };
  } catch (error) {
    if (isMissingBackendError(error)) return { ids: [], ready: false };
    throw error;
  }
}

async function loadHelperStatus(): Promise<{ isHelper: boolean; ready: boolean }> {
  const { data, error } = await db.rpc("social_is_community_helper");
  if (error) {
    if (isMissingBackendError(error)) return { isHelper: false, ready: false };
    throw error;
  }
  return { isHelper: data === true, ready: true };
}

export async function loadCommunityHelperStatus(): Promise<boolean> {
  return (await loadHelperStatus()).isHelper;
}

export async function loadCommunity(userId: string): Promise<CommunityLoad> {
  if (!userId) return { mode: "demo", reason: "signed-out" };
  let me: OwnPublicProfile | null;
  try {
    me = await loadOwnPublicProfile(userId);
  } catch (error) {
    return { mode: "demo", reason: isMissingBackendError(error) ? "missing-backend" : "error" };
  }
  if (!me) {
    me = {
      id: userId,
      display_name: null,
      avatar_url: null,
      bio: null,
      location: null,
      cover_url: null,
      username: null,
      is_verified: false,
      username_changed_at: null,
      username_ready: false,
      community_consent_at: null,
    };
  }
  if (!me.community_consent_at || (me.username_ready && !me.username)) {
    return { mode: "consent", me };
  }

  try {
    const [
      profileRows,
      postLoad,
      likeRows,
      savedRows,
      followRows,
      hiddenRows,
      commentRows,
      commentReactionRows,
      storyRows,
      friendshipRows,
      circleLoad,
      memberLoad,
      circlePostMetaRows,
      conversationRows,
      conversationMemberRows,
      messageRows,
      notificationRows,
      blockRows,
      removedSuggestionLoad,
      isAdmin,
      closeFriendLoad,
      helperLoad,
      myCircleSettingsLoad,
    ] = await Promise.all([
      loadPeopleRows(),
      loadPostRows(),
      rows("social_likes", (q) => q.select("post_id, user_id").limit(1000)),
      rows("social_saved_posts", (q) => q.select("post_id").eq("user_id", userId)),
      rows("social_follows", (q) => q.select("follower_id, following_id").limit(2000)),
      rows("social_hidden_posts", (q) => q.select("post_id").eq("user_id", userId)),
      loadCommentRows(),
      optionalRows("social_comment_reactions", (q) =>
        q.select("comment_id, user_id, reaction").limit(5000),
      ),
      loadStoryRows(),
      rows("social_friendships", (q) =>
        q
          .select("id, requester_id, addressee_id, status")
          .order("created_at", { ascending: false })
          .limit(200),
      ),
      loadCircleRows(),
      loadCircleMemberRows(),
      optionalRows("social_posts", (q) =>
        q
          .select("id, user_id, circle_id, created_at, admin_hidden_at")
          .not("circle_id", "is", null)
          .order("created_at", { ascending: false })
          .limit(1000),
      ),
      rows("social_conversations", (q) =>
        q.select("id, updated_at").order("updated_at", { ascending: false }).limit(50),
      ),
      rows("social_conversation_members", (q) =>
        q.select("conversation_id, user_id, last_read_at").limit(500),
      ),
      rows("social_messages", (q) =>
        q
          .select("id, conversation_id, sender_id, body, created_at")
          .order("created_at", { ascending: true })
          .limit(1000),
      ),
      rows("social_notifications", (q) =>
        q
          .select("id, kind, body, actor_id, read_at, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
      ),
      rows("social_blocks", (q) => q.select("blocked_id").eq("blocker_id", userId)),
      loadRemovedSuggestionRows(userId),
      loadCommunityAdminStatus(),
      loadCloseFriendIds(userId),
      loadHelperStatus(),
      loadMyCircleSettings(),
    ]);
    const postRows = postLoad.rows;

    const blocked = new Set(blockRows.map((row) => text(row.blocked_id)));
    const peopleById = new Map(
      profileRows
        .filter((row) => !blocked.has(text(row.id)))
        .map((row) => [text(row.id), personFromProfile(row)]),
    );
    const person = (id: string) => peopleById.get(id) ?? personFromProfile(undefined, id);
    // Defense in depth. Database rules decide who can see a post. Comments,
    // likes and reactions for any other post are dropped here too.
    const visiblePostIds = new Set<string>([
      ...postRows.filter((row) => !blocked.has(text(row.user_id))).map((row) => text(row.id)),
      ...(postRows.map((row) => nullableText(row.shared_from_post_id)).filter(Boolean) as string[]),
    ]);
    const visibleCommentIds = new Set(
      commentRows
        .filter((row) => visiblePostIds.has(text(row.post_id)) && !blocked.has(text(row.user_id)))
        .map((row) => text(row.id)),
    );
    const reactionCountsByComment = new Map<string, Partial<Record<CommentReaction, number>>>();
    const myReactionByComment = new Map<string, CommentReaction>();
    for (const row of commentReactionRows) {
      if (blocked.has(text(row.user_id))) continue;
      if (!visibleCommentIds.has(text(row.comment_id))) continue;
      const reaction = text(row.reaction) as CommentReaction;
      if (!["like", "love", "haha", "care", "sad", "angry"].includes(reaction)) continue;
      const commentId = text(row.comment_id);
      const counts = reactionCountsByComment.get(commentId) ?? {};
      counts[reaction] = (counts[reaction] ?? 0) + 1;
      reactionCountsByComment.set(commentId, counts);
      if (text(row.user_id) === userId) myReactionByComment.set(commentId, reaction);
    }
    const commentsByPost = new Map<string, CommunityComment[]>();
    for (const row of commentRows) {
      if (blocked.has(text(row.user_id))) continue;
      if (!visiblePostIds.has(text(row.post_id))) continue;
      const id = text(row.id);
      const comment: CommunityComment = {
        id,
        postId: text(row.post_id),
        userId: text(row.user_id),
        parentCommentId: nullableText(row.parent_comment_id),
        body: text(row.body),
        createdAt: text(row.created_at),
        author: person(text(row.user_id)),
        reactionCounts: reactionCountsByComment.get(id) ?? {},
        myReaction: myReactionByComment.get(id) ?? null,
      };
      commentsByPost.set(comment.postId, [...(commentsByPost.get(comment.postId) ?? []), comment]);
    }
    const hiddenPostIds = hiddenRows.map((row) => text(row.post_id)).filter(Boolean);
    const originalIds = [
      ...new Set(postRows.map((row) => nullableText(row.shared_from_post_id)).filter(Boolean)),
    ] as string[];
    let originalRows: Row[] = [];
    if (originalIds.length) {
      try {
        originalRows = await rows("social_posts", (q) =>
          q.select(POST_SELECT).in("id", originalIds),
        );
      } catch (error) {
        if (!isMissingBackendError(error)) throw error;
        try {
          originalRows = await rows("social_posts", (q) =>
            q.select(POST_SELECT_NO_AUDIENCE).in("id", originalIds),
          );
        } catch (fallbackError) {
          if (!isMissingBackendError(fallbackError)) throw fallbackError;
          originalRows = await optionalRows("social_posts", (q) =>
            q
              .select(
                "id, user_id, circle_id, body, image_url, created_at, kind, life_event, shared_from_post_id, shared_original_unavailable",
              )
              .in("id", originalIds),
          );
        }
      }
    }
    const mapPost = (row: Row): CommunityPost => {
      const id = text(row.id);
      const likes = visiblePostIds.has(id)
        ? likeRows.filter((like) => text(like.post_id) === id && !blocked.has(text(like.user_id)))
        : [];
      const audienceSelection = cleanAudienceSelection(
        {
          audience: normalizeAudience(row.audience),
          includeIds: text(row.user_id) === userId ? stringArray(row.audience_include_ids) : [],
          excludeIds: text(row.user_id) === userId ? stringArray(row.audience_exclude_ids) : [],
        },
        nullableText(row.circle_id),
      );
      return {
        id,
        userId: text(row.user_id),
        circleId: nullableText(row.circle_id),
        body: stripLegacySharedPrefix(text(row.body)),
        imageUrl: nullableText(row.image_url),
        createdAt: text(row.created_at),
        author: person(text(row.user_id)),
        likeCount: likes.length,
        likedByMe: likes.some((like) => text(like.user_id) === userId),
        savedByMe: savedRows.some((saved) => text(saved.post_id) === id),
        comments: commentsByPost.get(id) ?? [],
        kind: (["life_event", "profile_picture", "cover_photo"].includes(text(row.kind))
          ? text(row.kind)
          : "post") as NonNullable<CommunityPost["kind"]>,
        lifeEvent: nullableText(row.life_event),
        sharedFromPostId: nullableText(row.shared_from_post_id),
        sharedOriginalUnavailable: row.shared_original_unavailable === true,
        adminHidden: Boolean(nullableText(row.admin_hidden_at)),
        audience: audienceSelection.audience,
        audienceIncludeIds: audienceSelection.includeIds,
        audienceExcludeIds: audienceSelection.excludeIds,
      };
    };
    const sharedOriginals = originalRows
      .filter((row) => !blocked.has(text(row.user_id)))
      .map(mapPost);
    const originalById = new Map(sharedOriginals.map((post) => [post.id, post]));
    const posts = postRows
      .filter((row) => !blocked.has(text(row.user_id)))
      .map((row) => {
        const post = mapPost(row);
        if (post.sharedFromPostId) {
          post.sharedOriginal = originalById.get(post.sharedFromPostId) ?? null;
          post.sharedOriginalUnavailable = post.sharedOriginalUnavailable || !post.sharedOriginal;
        }
        return post;
      });
    const friendships = friendshipRows
      .filter((row) => text(row.requester_id) === userId || text(row.addressee_id) === userId)
      .filter((row) => {
        const other =
          text(row.requester_id) === userId ? text(row.addressee_id) : text(row.requester_id);
        return !blocked.has(other);
      })
      .map((row) => {
        const requesterId = text(row.requester_id);
        const addresseeId = text(row.addressee_id);
        return {
          id: text(row.id),
          requesterId,
          addresseeId,
          status: text(row.status) as Friendship["status"],
          person: person(requesterId === userId ? addresseeId : requesterId),
        };
      });
    const related = new Set(friendships.flatMap((item) => [item.requesterId, item.addresseeId]));
    const people = [...peopleById.values()].filter(
      (item) => item.id !== userId && !related.has(item.id),
    );
    const conversations = conversationRows.flatMap((row) => {
      const id = text(row.id);
      const other = conversationMemberRows.find(
        (member) => text(member.conversation_id) === id && text(member.user_id) !== userId,
      );
      if (!other || blocked.has(text(other.user_id))) return [];
      const mine = conversationMemberRows.find(
        (member) => text(member.conversation_id) === id && text(member.user_id) === userId,
      );
      const lastReadAt = nullableText(mine?.last_read_at);
      const messages = messageRows
        .filter((message) => text(message.conversation_id) === id)
        .map((message) => ({
          id: text(message.id),
          conversationId: id,
          senderId: text(message.sender_id),
          body: text(message.body),
          createdAt: text(message.created_at),
        }));
      return [
        {
          id,
          person: person(text(other.user_id)),
          updatedAt: text(row.updated_at),
          messages,
          unreadCount: messages.filter(
            (message) =>
              message.senderId !== userId && (!lastReadAt || message.createdAt > lastReadAt),
          ).length,
        },
      ];
    });

    return {
      mode: "real",
      me,
      posts,
      stories: storyRows
        .filter((row) => !blocked.has(text(row.user_id)))
        .filter((row) => !row.admin_hidden_at && row.admin_hidden !== true)
        .map((row) => ({
          id: text(row.id),
          userId: text(row.user_id),
          imageUrl: text(row.image_url),
          caption: text(row.caption),
          author: person(text(row.user_id)),
        })),
      sharedOriginals,
      people,
      friendships,
      circles: circleLoad.rows.map((row) => {
        const id = text(row.id);
        const memberRows = memberLoad.rows.filter(
          (member) => text(member.circle_id) === id && !blocked.has(text(member.user_id)),
        );
        const mine = memberRows.find((member) => text(member.user_id) === userId);
        const mySettings = myCircleSettingsLoad.rows.find(
          (setting) => text(setting.circle_id) === id,
        );
        const lastSeenAt = nullableText(mySettings?.last_seen_at);
        const meta = circlePostMetaRows.length
          ? circlePostMetaRows.filter((post) => text(post.circle_id) === id)
          : posts
              .filter((post) => post.circleId === id)
              .map((post) => ({
                user_id: post.userId,
                created_at: post.createdAt,
                admin_hidden_at: null,
              }));
        const visibleMeta = meta.filter((post) => !nullableText(post.admin_hidden_at));
        return {
          id,
          slug: text(row.slug),
          name: text(row.name),
          description: text(row.description),
          imageUrl: nullableText(row.image_url),
          memberCount: memberRows.length,
          joined: Boolean(mine),
          createdBy: nullableText(row.created_by),
          createdAt: nullableText(row.created_at),
          members: memberRows
            .map((member) => ({
              person: person(text(member.user_id)),
              role: (text(member.role) === "admin" ? "admin" : "member") as "member" | "admin",
              joinedAt: nullableText(member.joined_at),
            }))
            .sort((a, b) =>
              a.role === b.role
                ? a.person.name.localeCompare(b.person.name)
                : a.role === "admin"
                  ? -1
                  : 1,
            ),
          myRole: mine ? (text(mine.role) === "admin" ? "admin" : "member") : null,
          pinned: Boolean(nullableText(mySettings?.pinned_at)),
          notificationsEnabled: mySettings?.notifications_enabled !== false,
          lastSeenAt,
          newPostCount:
            mine && lastSeenAt
              ? visibleMeta.filter(
                  (post) =>
                    text(post.user_id) !== userId &&
                    !blocked.has(text(post.user_id)) &&
                    text(post.created_at) > lastSeenAt,
                ).length
              : 0,
          latestPostAt:
            visibleMeta
              .map((post) => text(post.created_at))
              .filter(Boolean)
              .sort()
              .at(-1) ?? null,
          circlesReady: circleLoad.ready && memberLoad.ready && myCircleSettingsLoad.ready,
        };
      }),
      conversations,
      allPeople: [...peopleById.values()],
      publicFriendships: friendshipRows
        .filter((row) => text(row.status) === "accepted")
        .map((row) => ({
          requesterId: text(row.requester_id),
          addresseeId: text(row.addressee_id),
        })),
      followingIds: followRows
        .filter((row) => text(row.follower_id) === userId)
        .map((row) => text(row.following_id)),
      follows: followRows.map((row) => ({
        followerId: text(row.follower_id),
        followingId: text(row.following_id),
      })),
      hiddenPostIds,
      removedSuggestionIds: removedSuggestionLoad.ids,
      growthReady: removedSuggestionLoad.ready,
      isAdmin,
      closeFriendIds: closeFriendLoad.ids,
      defaultAudience: defaultAudienceFromProfile(me),
      isHelper: helperLoad.isHelper,
      securityReady:
        postLoad.audienceReady &&
        closeFriendLoad.ready &&
        helperLoad.ready &&
        me.default_post_audience !== undefined,
      notifications: notificationRows.map((row) => ({
        id: text(row.id),
        kind: text(row.kind),
        body: text(row.body),
        actor: row.actor_id ? person(text(row.actor_id)) : null,
        readAt: nullableText(row.read_at),
        createdAt: text(row.created_at),
      })),
    };
  } catch (error) {
    return { mode: "demo", reason: isMissingBackendError(error) ? "missing-backend" : "error" };
  }
}

async function must(result: PromiseLike<{ error: unknown }>) {
  const { error } = await result;
  if (error) throw error;
}

async function mustFriendly(result: PromiseLike<{ error: unknown }>, fallback: string) {
  const { error } = await result;
  if (error) throw new Error(friendlyCommunityError(error, fallback));
}

export function stripLegacySharedPrefix(body: string): string {
  return body.replace(/^Shared from [^\n]+(?:\n\n|\n|$)/, "").trimStart();
}

export function sharedPostBody(
  post: Pick<CommunityPost, "body" | "author" | "sharedOriginal">,
): string {
  return stripLegacySharedPrefix(post.sharedOriginal?.body ?? post.body).slice(0, 2000);
}

export function sharedPostMessage(
  post: Pick<CommunityPost, "body" | "author" | "imageUrl" | "sharedOriginal">,
): string {
  const original = post.sharedOriginal ?? post;
  return [sharedPostBody(post), original.imageUrl].filter(Boolean).join("\n\n").slice(0, 2000);
}

export async function createSharedPost(
  userId: string,
  original: CommunityPost,
  circleId: string | null,
  caption = "",
) {
  const root = original.sharedOriginal ?? original;
  const originalLimited =
    Boolean(root.circleId) ||
    normalizeAudience(root.audience) !== "public" ||
    (root.audienceIncludeIds?.length ?? 0) > 0 ||
    (root.audienceExcludeIds?.length ?? 0) > 0 ||
    normalizeAudience(original.audience) !== "public";
  const { error } = await db.from("social_posts").insert({
    user_id: userId,
    body: caption.trim(),
    image_url: null,
    circle_id: circleId,
    kind: "post",
    life_event: null,
    shared_from_post_id: root.id,
    shared_original_unavailable: false,
    audience: "public",
    audience_include_ids: [],
    audience_exclude_ids: [],
  });
  if (!error) return;
  if (isMissingBackendError(error)) {
    if (originalLimited) {
      throw new Error(
        "Sharing this limited post needs the new Community database update first. Nothing was shared.",
      );
    }
    // Short deploy gap only for a public original. Copy clean words and
    // picture, never the old Shared from line.
    await createPost(userId, sharedPostBody(root), root.imageUrl, circleId);
    return;
  }
  if (text((error as Row).code) === "42501") {
    throw new Error("This post can only be shared where mothers can already see the original.");
  }
  throw new Error(
    friendlyCommunityError(error, "This post could not be shared. Please try again."),
  );
}

export async function createPost(
  userId: string,
  body: string,
  imageUrl: string | null,
  circleId: string | null = null,
  options: {
    kind?: CommunityPost["kind"];
    lifeEvent?: string | null;
    audience?: AudienceSelection;
  } = {},
) {
  const kind = options.kind ?? "post";
  const selection = cleanAudienceSelection(options.audience, circleId);
  const { error } = await db.from("social_posts").insert({
    user_id: userId,
    body: body.trim(),
    image_url: imageUrl,
    circle_id: circleId,
    kind,
    life_event: options.lifeEvent?.trim() || null,
    audience: selection.audience,
    audience_include_ids: selection.includeIds,
    audience_exclude_ids: selection.excludeIds,
  });
  if (!error) return;
  if (
    isRestrictedAudience(selection) &&
    (isAudienceBackendMissing(error) || isMissingBackendError(error))
  ) {
    throw new Error(
      "This audience choice needs the new Community database update first. Your post was not shared.",
    );
  }
  if (!isMissingBackendError(error)) {
    throw new Error(
      friendlyCommunityError(error, "Your post could not be shared. Please try again."),
    );
  }
  if (kind !== "post")
    throw new Error("This post type needs the new Community database update first.");
  await mustFriendly(
    db
      .from("social_posts")
      .insert({ user_id: userId, body: body.trim(), image_url: imageUrl, circle_id: circleId }),
    "Your post could not be shared. Please try again.",
  );
}
export const deletePost = (postId: string) =>
  must(db.from("social_posts").delete().eq("id", postId));
export async function addComment(
  userId: string,
  postId: string,
  body: string,
  parentCommentId: string | null = null,
) {
  const { error } = await db.from("social_comments").insert({
    user_id: userId,
    post_id: postId,
    parent_comment_id: parentCommentId,
    body: body.trim(),
  });
  if (!error) return;
  if (!isMissingBackendError(error)) {
    throw new Error(
      friendlyCommunityError(error, "Your comment could not be sent. Please try again."),
    );
  }
  if (parentCommentId) {
    throw new Error("Comment replies need the new Community database update first.");
  }
  await mustFriendly(
    db.from("social_comments").insert({ user_id: userId, post_id: postId, body: body.trim() }),
    "Your comment could not be sent. Please try again.",
  );
}
export const deleteComment = (commentId: string) =>
  must(db.from("social_comments").delete().eq("id", commentId));
export async function setCommentReaction(
  userId: string,
  commentId: string,
  reaction: CommentReaction | null,
) {
  const result = reaction
    ? await db
        .from("social_comment_reactions")
        .upsert(
          { comment_id: commentId, user_id: userId, reaction },
          { onConflict: "comment_id,user_id" },
        )
    : await db
        .from("social_comment_reactions")
        .delete()
        .eq("comment_id", commentId)
        .eq("user_id", userId);
  if (!result.error) return;
  if (isMissingBackendError(result.error)) {
    throw new Error("Comment reactions need the new Community database update first.");
  }
  throw result.error;
}
export const setLike = (userId: string, postId: string, liked: boolean) =>
  liked
    ? must(db.from("social_likes").insert({ user_id: userId, post_id: postId }))
    : must(db.from("social_likes").delete().eq("user_id", userId).eq("post_id", postId));
export const createStory = (userId: string, imageUrl: string, caption = "") =>
  mustFriendly(
    db.from("social_stories").insert({ user_id: userId, image_url: imageUrl, caption }),
    "Your story could not be shared. Please try again.",
  );
export const sendFriendRequest = (userId: string, otherId: string) =>
  must(db.from("social_friendships").insert({ requester_id: userId, addressee_id: otherId }));
export const answerFriendRequest = (id: string, accepted: boolean) =>
  must(
    db
      .from("social_friendships")
      .update({ status: accepted ? "accepted" : "declined" })
      .eq("id", id),
  );
export const removeFriendship = (id: string) =>
  must(db.from("social_friendships").delete().eq("id", id));
export const joinCircle = (userId: string, circleId: string) =>
  must(db.from("social_circle_members").insert({ user_id: userId, circle_id: circleId }));

const CIRCLES_UPDATE_MESSAGE =
  "This circle tool needs the new Community database update first. Your circles and posts are safe.";

async function circleRpc(name: string, args: Record<string, unknown>) {
  const { data, error } = await db.rpc(name, args);
  if (!error) return data;
  if (isMissingBackendError(error)) throw new Error(CIRCLES_UPDATE_MESSAGE);
  throw error;
}

export async function leaveCircle(userId: string, circleId: string): Promise<void> {
  const { error } = await db.rpc("social_leave_circle", { p_circle_id: circleId });
  if (!error) return;
  if (!isMissingBackendError(error)) throw error;
  // Deploy gap only. The page checks the sole-admin rule before calling.
  await must(
    db.from("social_circle_members").delete().eq("user_id", userId).eq("circle_id", circleId),
  );
}

export type CreateCircleResult = { id: string; ready: boolean };

export async function createCircle(
  userId: string,
  name: string,
  description: string,
  imageUrl: string | null,
): Promise<CreateCircleResult> {
  const rpc = await db.rpc("social_create_circle", {
    p_name: name.trim(),
    p_description: description.trim(),
    p_image_url: imageUrl,
  });
  if (!rpc.error) return { id: String(rpc.data), ready: true };
  if (!isMissingBackendError(rpc.error)) throw rpc.error;

  // Deploy gap only, before the Circles SQL is live. Old RLS lets the
  // creator insert the circle and join as a normal member. She cannot be
  // made admin until the database update, and the page says so plainly.
  const slug = `${
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 45) || "circle"
  }-${Date.now().toString(36)}`;
  const inserted = await db
    .from("social_circles")
    .insert({
      created_by: userId,
      name: name.trim(),
      description: description.trim(),
      image_url: imageUrl,
      slug,
    })
    .select("id")
    .single();
  if (inserted.error) throw inserted.error;
  const id = text((inserted.data as Row).id);
  await joinCircle(userId, id);
  return { id, ready: false };
}

export async function updateCircle(
  circleId: string,
  name: string,
  description: string,
  imageUrl: string | null,
): Promise<void> {
  await circleRpc("social_update_circle", {
    p_circle_id: circleId,
    p_name: name.trim(),
    p_description: description.trim(),
    p_image_url: imageUrl,
  });
}

export async function markCircleSeen(circleId: string): Promise<void> {
  const { error } = await db.rpc("social_mark_circle_seen", { p_circle_id: circleId });
  if (error && !isMissingBackendError(error)) throw error;
}

export const setCirclePinned = (circleId: string, pinned: boolean) =>
  circleRpc("social_set_circle_pinned", { p_circle_id: circleId, p_pinned: pinned });

export const setCircleNotifications = (circleId: string, enabled: boolean) =>
  circleRpc("social_set_circle_notifications", {
    p_circle_id: circleId,
    p_enabled: enabled,
  });

export const removeCircleMember = (circleId: string, memberId: string) =>
  circleRpc("social_remove_circle_member", {
    p_circle_id: circleId,
    p_user_id: memberId,
  });

export const makeCircleAdmin = (circleId: string, memberId: string) =>
  circleRpc("social_make_circle_admin", {
    p_circle_id: circleId,
    p_user_id: memberId,
  });

export const reportCircle = (circleId: string, reason: string) =>
  circleRpc("social_report_circle", { p_circle_id: circleId, p_reason: reason.trim() });

export const hideCirclePost = (postId: string) =>
  circleRpc("social_hide_circle_post", { p_post_id: postId });
export async function startConversation(otherId: string): Promise<string> {
  const { data, error } = await db.rpc("social_start_conversation", { other_user: otherId });
  if (error) throw error;
  return String(data);
}
export const sendMessage = (userId: string, conversationId: string, body: string) =>
  mustFriendly(
    db
      .from("social_messages")
      .insert({ sender_id: userId, conversation_id: conversationId, body: body.trim() }),
    "Your message could not be sent. Please try again.",
  );
export const markNotificationsRead = (userId: string) =>
  must(
    db
      .from("social_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null),
  );
export const blockUser = (userId: string, otherId: string) =>
  must(db.from("social_blocks").insert({ blocker_id: userId, blocked_id: otherId }));
export async function reportContent(
  userId: string,
  values: {
    reportedUserId?: string;
    postId?: string;
    commentId?: string;
    storyId?: string;
    reason: string;
  },
): Promise<void> {
  const { error } = await db.from("social_reports").insert({
    reporter_id: userId,
    reported_user_id: values.reportedUserId ?? null,
    post_id: values.postId ?? null,
    comment_id: values.commentId ?? null,
    story_id: values.storyId ?? null,
    reason: values.reason.trim(),
  });
  if (!error) return;
  if (isMissingBackendError(error)) {
    if (values.storyId) {
      throw new Error("Story reports need the new Community database update first.");
    }
    await mustFriendly(
      db.from("social_reports").insert({
        reporter_id: userId,
        reported_user_id: values.reportedUserId ?? null,
        post_id: values.postId ?? null,
        comment_id: values.commentId ?? null,
        reason: values.reason.trim(),
      }),
      "Your report could not be sent. Please try again.",
    );
    return;
  }
  throw new Error(
    friendlyCommunityError(error, "Your report could not be sent. Please try again."),
  );
}
export const setSavedPost = (userId: string, postId: string, saved: boolean) =>
  saved
    ? must(db.from("social_saved_posts").insert({ user_id: userId, post_id: postId }))
    : must(db.from("social_saved_posts").delete().eq("user_id", userId).eq("post_id", postId));
export const setFollowing = (userId: string, otherId: string, following: boolean) =>
  following
    ? must(db.from("social_follows").insert({ follower_id: userId, following_id: otherId }))
    : must(
        db.from("social_follows").delete().eq("follower_id", userId).eq("following_id", otherId),
      );
export const hidePost = (userId: string, postId: string) =>
  must(db.from("social_hidden_posts").insert({ user_id: userId, post_id: postId }));
export const unhidePost = (userId: string, postId: string) =>
  must(db.from("social_hidden_posts").delete().eq("user_id", userId).eq("post_id", postId));
export async function editPost(
  postId: string,
  body: string,
  audience?: AudienceSelection,
): Promise<void> {
  const selection = audience ? cleanAudienceSelection(audience, null) : null;
  const values: Row = { body: body.trim() };
  if (selection) {
    values.audience = selection.audience;
    values.audience_include_ids = selection.includeIds;
    values.audience_exclude_ids = selection.excludeIds;
  }
  const { error } = await db.from("social_posts").update(values).eq("id", postId);
  if (!error) return;
  if (selection && (isAudienceBackendMissing(error) || isMissingBackendError(error))) {
    throw new Error(
      "This audience choice needs the new Community database update first. Your post was not changed.",
    );
  }
  throw new Error(
    friendlyCommunityError(error, "Your post could not be updated. Please try again."),
  );
}

export async function setCloseFriends(ids: string[]): Promise<void> {
  const { data, error: userError } = await db.auth.getUser();
  const userId = data.user?.id;
  if (userError || !userId) throw new Error("Please sign in again, then try again.");
  let current: string[];
  try {
    const loaded = await loadCloseFriendIds(userId);
    if (!loaded.ready) {
      throw new Error("Close Friends needs the new Community database update first.");
    }
    current = loaded.ids;
  } catch (error) {
    if (error instanceof Error && error.message.includes("database update")) throw error;
    throw new Error(
      friendlyCommunityError(error, "Close Friends could not be updated. Please try again."),
    );
  }
  const next = [...new Set(stringArray(ids))].filter((id) => id !== userId);
  const currentSet = new Set(current);
  const nextSet = new Set(next);
  const changes = [
    ...current.filter((id) => !nextSet.has(id)).map((id) => ({ id, isClose: false })),
    ...next.filter((id) => !currentSet.has(id)).map((id) => ({ id, isClose: true })),
  ];
  for (const change of changes) {
    const { error } = await db.rpc("social_set_close_friend", {
      p_friend_id: change.id,
      p_is_close: change.isClose,
    });
    if (error) {
      if (isMissingBackendError(error)) {
        throw new Error("Close Friends needs the new Community database update first.");
      }
      throw new Error(
        friendlyCommunityError(error, "Close Friends could not be updated. Please try again."),
      );
    }
  }
}

export async function setDefaultAudience(selection: AudienceSelection): Promise<void> {
  const clean = cleanAudienceSelection(selection, null);
  const { error } = await db.rpc("social_set_default_audience", {
    p_audience: clean.audience,
    p_include_ids: clean.includeIds,
    p_exclude_ids: clean.excludeIds,
  });
  if (!error) return;
  if (isMissingBackendError(error)) {
    throw new Error("Default audience needs the new Community database update first.");
  }
  throw new Error(
    friendlyCommunityError(error, "Default audience could not be saved. Please try again."),
  );
}

export async function removePeopleSuggestion(
  userId: string,
  suggestedUserId: string,
): Promise<void> {
  const { error } = await db.from("social_removed_suggestions").upsert(
    {
      user_id: userId,
      suggested_user_id: suggestedUserId,
      removed_at: new Date().toISOString(),
    },
    { onConflict: "user_id,suggested_user_id" },
  );
  if (error) {
    if (isMissingBackendError(error)) {
      throw new Error("Remove suggestion needs the new Community database update first.");
    }
    throw error;
  }
}

export type InvitePreview = {
  inviterId: string | null;
  displayName: string;
  username: string;
  isVerified: boolean;
  avatarUrl: string | null;
  circleId: string | null;
  circleSlug: string | null;
  circleName: string | null;
  circleDescription: string | null;
  circleImageUrl: string | null;
  ready: boolean;
};

function invitePreviewFromRow(row: Row, ready = true): InvitePreview {
  return {
    inviterId: nullableText(row.inviter_id),
    displayName: text(row.display_name).trim() || "A Mamagist mother",
    username: text(row.username),
    isVerified: row.is_verified === true,
    avatarUrl: nullableText(row.avatar_url),
    circleId: nullableText(row.circle_id),
    circleSlug: nullableText(row.circle_slug),
    circleName: nullableText(row.circle_name),
    circleDescription: nullableText(row.circle_description),
    circleImageUrl: nullableText(row.circle_image_url),
    ready,
  };
}

/**
 * Public invite preview. The database function returns only the inviter
 * public name, username, badge and picture, plus public circle words.
 * Before that SQL is live, a signed-in joined mother can still preview
 * through the existing safe public profile view. A signed-out visitor gets
 * a plain join page and attribution waits for the database update.
 */
export async function loadInvitePreview(
  username: string,
  circleSlug?: string,
): Promise<{ preview: InvitePreview | null; ready: boolean }> {
  const cleanUsername = username.trim().toLowerCase();
  const rpc = await db.rpc("social_invite_preview", {
    p_username: cleanUsername,
    p_circle_slug: circleSlug || null,
  });
  if (!rpc.error) {
    const row = Array.isArray(rpc.data) ? (rpc.data[0] as Row | undefined) : undefined;
    return { preview: row ? invitePreviewFromRow(row) : null, ready: true };
  }
  if (!isMissingBackendError(rpc.error)) throw rpc.error;

  const profile = await db
    .from("social_public_profiles")
    .select("id, display_name, username, is_verified, avatar_url")
    .eq("username", cleanUsername)
    .maybeSingle();
  if (profile.error) {
    if (isMissingBackendError(profile.error)) return { preview: null, ready: false };
    throw profile.error;
  }
  if (!profile.data) return { preview: null, ready: false };
  const row = profile.data as Row;
  let circle: Row | null = null;
  if (circleSlug) {
    const result = await db
      .from("social_circles")
      .select("id, slug, name, description, image_url")
      .eq("slug", circleSlug)
      .maybeSingle();
    if (!result.error) circle = result.data as Row | null;
  }
  return {
    ready: false,
    preview: invitePreviewFromRow(
      {
        inviter_id: row.id,
        display_name: row.display_name,
        username: row.username,
        is_verified: row.is_verified,
        avatar_url: row.avatar_url,
        circle_id: circle?.id,
        circle_slug: circle?.slug,
        circle_name: circle?.name,
        circle_description: circle?.description,
        circle_image_url: circle?.image_url,
      },
      false,
    ),
  };
}

export async function claimInviteAttribution(
  username: string,
  circleSlug?: string,
): Promise<string> {
  const rpc = await db.rpc("social_claim_invite", {
    p_username: username.trim().toLowerCase(),
    p_circle_slug: circleSlug || null,
  });
  if (rpc.error) {
    if (isMissingBackendError(rpc.error)) return "not-ready";
    throw rpc.error;
  }
  return typeof rpc.data === "string" ? rpc.data : "claimed";
}

export type InviteCompletion = InvitePreview & {
  notified: boolean;
};

export async function completeInviteAttribution(): Promise<InviteCompletion | null> {
  const rpc = await db.rpc("social_complete_invite");
  if (rpc.error) {
    if (isMissingBackendError(rpc.error)) return null;
    throw rpc.error;
  }
  const row = Array.isArray(rpc.data) ? (rpc.data[0] as Row | undefined) : undefined;
  return row ? { ...invitePreviewFromRow(row), notified: row.notified === true } : null;
}

export async function loadCommunityAdminStatus(): Promise<boolean> {
  const { data, error } = await db.rpc("social_is_community_admin");
  if (error) {
    if (isMissingBackendError(error)) return false;
    throw error;
  }
  return data === true;
}

export async function loadCommunityReports(): Promise<CommunityReport[]> {
  const { data, error } = await db.rpc("social_admin_reports");
  if (error) {
    throw new Error(friendlyCommunityError(error, "Reports could not load. Please try again."));
  }
  return (Array.isArray(data) ? data : []).map((raw) => {
    const row = raw as Row;
    const personFor = (prefix: string): Person => ({
      id: text(row[`${prefix}_id`]),
      name: text(row[`${prefix}_name`]) || "Mamagist mother",
      username: nullableText(row[`${prefix}_username`]),
      isVerified: row[`${prefix}_is_verified`] === true,
      avatarUrl: nullableText(row[`${prefix}_avatar_url`]),
      initials: initialsFor(text(row[`${prefix}_name`]) || "Mamagist mother"),
    });
    return {
      id: text(row.id),
      reason: text(row.reason),
      status: text(row.status),
      createdAt: text(row.created_at),
      reporter: personFor("reporter"),
      reportedUser: row.reported_user_id ? personFor("reported_user") : null,
      postId: nullableText(row.post_id),
      postBody: nullableText(row.post_body),
      postImageUrl: nullableText(row.post_image_url),
      commentId: nullableText(row.comment_id),
      commentBody: nullableText(row.comment_body),
      circleId: nullableText(row.circle_id),
      circleName: nullableText(row.circle_name),
      contentHidden: row.content_hidden === true,
      reportedUserBlocked: row.reported_user_blocked === true,
      resolutionNote: nullableText(row.resolution_note),
      storyId: nullableText(row.story_id),
      storyCaption: nullableText(row.story_caption),
      storyImageUrl: nullableText(row.story_image_url),
      audience: row.audience ? normalizeAudience(row.audience) : null,
      waitingForAdmin: row.waiting_for_admin === true,
      canAct: typeof row.can_act === "boolean" ? row.can_act : undefined,
    };
  });
}

export async function loadCommunityAdminCounts(): Promise<CommunityAdminCounts> {
  const { data, error } = await db.rpc("social_admin_counts");
  if (error) {
    throw new Error(
      friendlyCommunityError(error, "Admin counts could not load. Please try again."),
    );
  }
  const row = (Array.isArray(data) ? data[0] : data) as Row | undefined;
  const count = (value: unknown) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
  };
  return {
    totalUsers: count(row?.total_users),
    joinedCommunity: count(row?.joined_community),
    posts: count(row?.posts),
    stories: count(row?.stories),
    comments: count(row?.comments),
    reportsWaiting: count(row?.reports_waiting),
  };
}

export const actOnCommunityReport = (
  reportId: string,
  action: "resolve" | "dismiss" | "hide_content" | "block_user",
  note = "",
) =>
  mustFriendly(
    db.rpc("social_admin_act_report", {
      p_report_id: reportId,
      p_action: action,
      p_note: note.trim() || null,
    }),
    "That report action did not work. Please try again.",
  );

export async function searchHelpers(query: string): Promise<HelperCandidate[]> {
  const { data, error } = await db.rpc("social_admin_search_helpers", {
    p_query: query.trim(),
  });
  if (error) {
    if (isMissingBackendError(error)) {
      throw new Error("Helper tools need the new Community database update first.");
    }
    throw new Error(friendlyCommunityError(error, "Helper search did not work. Please try again."));
  }
  return (Array.isArray(data) ? data : []).map((raw) => {
    const row = raw as Row;
    return {
      id: text(row.id),
      displayName: text(row.display_name).trim() || "Mamagist mother",
      username: nullableText(row.username),
      avatarUrl: nullableText(row.avatar_url),
      isVerified: row.is_verified === true,
      isHelper: row.is_helper === true,
      isAdmin: row.is_admin === true,
    };
  });
}

export async function setHelper(userId: string, isHelper: boolean): Promise<void> {
  const { error } = await db.rpc("social_admin_set_helper", {
    p_user_id: userId,
    p_is_helper: isHelper,
  });
  if (!error) return;
  if (isMissingBackendError(error)) {
    throw new Error("Helper tools need the new Community database update first.");
  }
  throw new Error(
    friendlyCommunityError(error, "Helper access could not be changed. Please try again."),
  );
}

export async function loadAuditLog(limit = 30): Promise<AuditEntry[]> {
  const safeLimit = Math.min(100, Math.max(1, Math.floor(limit) || 30));
  const { data, error } = await db.rpc("social_admin_audit_log", { p_limit: safeLimit });
  if (error) {
    if (isMissingBackendError(error)) {
      throw new Error("Recent actions need the new Community database update first.");
    }
    throw new Error(
      friendlyCommunityError(error, "Recent actions could not load. Please try again."),
    );
  }
  return (Array.isArray(data) ? data : []).map((raw) => {
    const row = raw as Row;
    return {
      id: text(row.id),
      actorId: nullableText(row.actor_id),
      actorName: text(row.actor_name).trim() || "Mamagist admin",
      actorRole: text(row.actor_role),
      action: text(row.action),
      targetType: text(row.target_type),
      targetId: nullableText(row.target_id),
      reportId: nullableText(row.report_id),
      createdAt: text(row.created_at),
    };
  });
}

export async function loadBackupStatus(): Promise<string | null> {
  const { data, error } = await db.rpc("social_admin_backup_status");
  if (error) {
    if (isMissingBackendError(error)) {
      throw new Error("Backup status needs the new Community database update first.");
    }
    throw new Error(
      friendlyCommunityError(error, "Backup status could not load. Please try again."),
    );
  }
  const row = (Array.isArray(data) ? data[0] : data) as Row | string | undefined;
  if (typeof row === "string") return row.slice(0, 10) || null;
  const value = row?.last_manual_backup_date;
  return typeof value === "string" && value ? value.slice(0, 10) : null;
}

export async function setBackupDate(date: string): Promise<void> {
  const clean = date.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    throw new Error("Please choose a backup date.");
  }
  const { error } = await db.rpc("social_admin_set_backup_date", { p_date: clean });
  if (!error) return;
  if (isMissingBackendError(error)) {
    throw new Error("Backup status needs the new Community database update first.");
  }
  throw new Error(
    friendlyCommunityError(error, "Backup date could not be saved. Please try again."),
  );
}

export const markConversationRead = (userId: string, conversationId: string) =>
  must(
    db
      .from("social_conversation_members")
      .update({ last_read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .eq("user_id", userId),
  );
