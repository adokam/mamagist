import type { CommunityCircle, CommunityData, CommunityPost, Person } from "./communityApi";

export type PeopleSuggestion = {
  person: Person;
  reason: string;
  mutualFriends: number;
  sharedCircles: CommunityCircle[];
  followsMe: boolean;
  followedByMe: boolean;
  score: number;
};

const PINNED_BOOST_MS = 6 * 60 * 60 * 1000;

export function homeFeedPosts(data: CommunityData): CommunityPost[] {
  const hidden = new Set(data.hiddenPostIds);
  const circlesById = new Map(data.circles.map((circle) => [circle.id, circle]));
  const seen = new Set<string>();
  const posts: CommunityPost[] = [];

  for (const post of data.posts) {
    if (seen.has(post.id) || hidden.has(post.id)) continue;
    if (post.adminHidden && post.userId !== data.me.id) continue;
    if (post.audience === "only_me" && post.userId === data.me.id && !post.circleId) continue;
    if (post.circleId) {
      const circle = circlesById.get(post.circleId);
      if (!circle?.joined || circle.notificationsEnabled === false) continue;
    }
    seen.add(post.id);
    posts.push(post);
  }

  return posts.sort((a, b) => {
    const aCircle = a.circleId ? circlesById.get(a.circleId) : undefined;
    const bCircle = b.circleId ? circlesById.get(b.circleId) : undefined;
    const aTime = Date.parse(a.createdAt) + (aCircle?.pinned ? PINNED_BOOST_MS : 0);
    const bTime = Date.parse(b.createdAt) + (bCircle?.pinned ? PINNED_BOOST_MS : 0);
    return bTime - aTime || b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id);
  });
}

export function rankPeopleYouMayKnow(
  data: CommunityData,
  removedIds: Iterable<string> = data.removedSuggestionIds ?? [],
  now = Date.now(),
): PeopleSuggestion[] {
  const meId = data.me.id;
  const removed = new Set(removedIds);
  const related = new Set<string>();
  for (const friendship of data.friendships) {
    if (friendship.requesterId === meId) related.add(friendship.addresseeId);
    if (friendship.addresseeId === meId) related.add(friendship.requesterId);
  }

  const friendsByPerson = new Map<string, Set<string>>();
  for (const friendship of data.publicFriendships) {
    const add = (personId: string, friendId: string) => {
      const friends = friendsByPerson.get(personId) ?? new Set<string>();
      friends.add(friendId);
      friendsByPerson.set(personId, friends);
    };
    add(friendship.requesterId, friendship.addresseeId);
    add(friendship.addresseeId, friendship.requesterId);
  }
  const myFriends = friendsByPerson.get(meId) ?? new Set<string>();

  const joinedCircles = data.circles.filter((circle) => circle.joined);
  const latestActivity = new Map<string, number>();
  for (const post of data.posts) {
    const time = Date.parse(post.createdAt);
    if (Number.isFinite(time)) {
      latestActivity.set(post.userId, Math.max(latestActivity.get(post.userId) ?? 0, time));
    }
  }
  for (const story of data.stories) {
    latestActivity.set(story.userId, Math.max(latestActivity.get(story.userId) ?? 0, now));
  }

  const follows =
    data.follows ??
    data.followingIds.map((followingId) => ({
      followerId: meId,
      followingId,
    }));

  return data.allPeople
    .filter((person) => person.id !== meId && !related.has(person.id) && !removed.has(person.id))
    .map((person) => {
      const theirFriends = friendsByPerson.get(person.id) ?? new Set<string>();
      const mutualFriends = [...myFriends].filter((id) => theirFriends.has(id)).length;
      const mutualRatio = mutualFriends / Math.max(1, Math.min(myFriends.size, theirFriends.size));
      const sharedCircles = joinedCircles.filter((circle) =>
        (circle.members ?? []).some((member) => member.person.id === person.id),
      );
      const followsMe = follows.some(
        (item) => item.followerId === person.id && item.followingId === meId,
      );
      const followedByMe = data.followingIds.includes(person.id);
      const completeness =
        (person.avatarUrl ? 2 : 0) + (person.bio?.trim() ? 2 : 0) + (person.username ? 1 : 0);
      const activityAgeDays = latestActivity.has(person.id)
        ? Math.max(0, (now - (latestActivity.get(person.id) ?? now)) / 86_400_000)
        : 365;
      const activityScore = Math.max(0, 30 - activityAgeDays) / 30;
      const score =
        mutualFriends * 100 +
        mutualRatio * 40 +
        sharedCircles.length * 45 +
        (followsMe ? 25 : 0) +
        (followedByMe ? 15 : 0) +
        completeness * 3 +
        activityScore * 8;

      const reason =
        mutualFriends > 0
          ? `${mutualFriends} mutual friend${mutualFriends === 1 ? "" : "s"}`
          : sharedCircles.length
            ? `In ${sharedCircles[0].name} with you`
            : followsMe
              ? "Follows you"
              : followedByMe
                ? "You follow her"
                : person.avatarUrl && person.bio?.trim()
                  ? "New on Mamagist"
                  : "New on Mamagist";

      return {
        person,
        reason,
        mutualFriends,
        sharedCircles,
        followsMe,
        followedByMe,
        score,
      };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.mutualFriends - a.mutualFriends ||
        b.sharedCircles.length - a.sharedCircles.length ||
        a.person.name.localeCompare(b.person.name) ||
        a.person.id.localeCompare(b.person.id),
    );
}

export type PendingInvite = {
  username: string;
  circleSlug?: string;
  storedAt: number;
};

const PENDING_INVITE_KEY = "mamagist-pending-invite-v1";
const PENDING_INVITE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function invitePath(username: string, circleSlug?: string): string {
  const path = `/invite/${encodeURIComponent(username.trim().toLowerCase())}`;
  return circleSlug ? `${path}?circle=${encodeURIComponent(circleSlug)}` : path;
}

export function inviteUrl(username: string, circleSlug?: string): string {
  const origin =
    typeof window === "undefined" ? "https://mamagist.vercel.app" : window.location.origin;
  return `${origin}${invitePath(username, circleSlug)}`;
}

export function storePendingInvite(username: string, circleSlug?: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      PENDING_INVITE_KEY,
      JSON.stringify({
        username: username.trim().toLowerCase(),
        circleSlug: circleSlug || undefined,
        storedAt: Date.now(),
      } satisfies PendingInvite),
    );
  } catch {
    // Invite still opens. Attribution is skipped if storage is blocked.
  }
}

export function readPendingInvite(now = Date.now()): PendingInvite | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_INVITE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingInvite>;
    if (
      typeof parsed.username !== "string" ||
      !parsed.username ||
      typeof parsed.storedAt !== "number" ||
      now - parsed.storedAt > PENDING_INVITE_MAX_AGE_MS
    ) {
      window.localStorage.removeItem(PENDING_INVITE_KEY);
      return null;
    }
    return {
      username: parsed.username,
      circleSlug: typeof parsed.circleSlug === "string" ? parsed.circleSlug : undefined,
      storedAt: parsed.storedAt,
    };
  } catch {
    return null;
  }
}

export function clearPendingInvite(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(PENDING_INVITE_KEY);
  } catch {
    // Nothing else to do.
  }
}
