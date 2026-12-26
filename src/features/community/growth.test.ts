import { describe, expect, it } from "vitest";

import type { CommunityData, CommunityPost, Person } from "./communityApi";
import { homeFeedPosts, invitePath, rankPeopleYouMayKnow } from "./growth";

const person = (id: string, name: string, extra: Partial<Person> = {}): Person => ({
  id,
  name,
  username: id,
  avatarUrl: null,
  initials: name.slice(0, 2).toUpperCase(),
  ...extra,
});

const me = person("me", "Me Mother");
const friend = person("friend", "Friend Mother");
const mutual = person("mutual", "Mutual Mother", {
  avatarUrl: "https://example.com/mutual.jpg",
  bio: "Hello mothers",
});
const circleMate = person("circle-mate", "Circle Mother");
const follower = person("follower", "Follower Mother");
const fresh = person("fresh", "Fresh Mother", {
  avatarUrl: "https://example.com/fresh.jpg",
  bio: "New here",
});
const pending = person("pending", "Pending Mother");
const removed = person("removed", "Removed Mother");

function post(
  id: string,
  userId: string,
  circleId: string | null,
  createdAt: string,
  extra: Partial<CommunityPost> = {},
): CommunityPost {
  return {
    id,
    userId,
    circleId,
    body: id,
    imageUrl: null,
    createdAt,
    author: person(userId, userId),
    likeCount: 0,
    likedByMe: false,
    savedByMe: false,
    comments: [],
    ...extra,
  };
}

const data: CommunityData = {
  mode: "real",
  me: {
    id: "me",
    display_name: "Me Mother",
    username: "me",
    is_verified: false,
    avatar_url: null,
    bio: null,
    location: null,
    community_consent_at: "2026-12-26T00:00:00Z",
    username_ready: true,
  },
  posts: [
    post("normal-old", "friend", null, "2026-12-26T08:00:00Z"),
    post("joined-circle", "circle-mate", "daily", "2026-12-26T10:00:00Z"),
    post("muted-circle", "circle-mate", "quiet", "2026-12-26T11:00:00Z"),
    post("nonmember-circle", "fresh", "other", "2026-12-26T12:00:00Z"),
    post("hidden", "friend", null, "2026-12-26T13:00:00Z"),
    post("admin-hidden", "friend", null, "2026-12-26T14:00:00Z", { adminHidden: true }),
    post("joined-circle", "circle-mate", "daily", "2026-12-26T10:00:00Z"),
    post("normal-new", "fresh", null, "2026-12-26T09:30:00Z"),
  ],
  stories: [],
  people: [mutual, circleMate, follower, fresh],
  friendships: [
    {
      id: "friendship-friend",
      requesterId: "me",
      addresseeId: "friend",
      status: "accepted",
      person: friend,
    },
    {
      id: "friendship-pending",
      requesterId: "pending",
      addresseeId: "me",
      status: "pending",
      person: pending,
    },
  ],
  circles: [
    {
      id: "daily",
      slug: "daily-help",
      name: "Daily Help",
      description: "Help",
      imageUrl: null,
      memberCount: 3,
      joined: true,
      notificationsEnabled: true,
      members: [
        { person: me, role: "member", joinedAt: null },
        { person: circleMate, role: "member", joinedAt: null },
        { person: mutual, role: "member", joinedAt: null },
      ],
    },
    {
      id: "quiet",
      slug: "quiet",
      name: "Quiet Circle",
      description: "Quiet",
      imageUrl: null,
      memberCount: 2,
      joined: true,
      notificationsEnabled: false,
      members: [{ person: me, role: "member", joinedAt: null }],
    },
    {
      id: "other",
      slug: "other",
      name: "Other Circle",
      description: "Other",
      imageUrl: null,
      memberCount: 2,
      joined: false,
      notificationsEnabled: true,
      members: [{ person: fresh, role: "member", joinedAt: null }],
    },
  ],
  conversations: [],
  allPeople: [me, friend, mutual, circleMate, follower, fresh, pending, removed],
  publicFriendships: [
    { requesterId: "me", addresseeId: "friend" },
    { requesterId: "mutual", addresseeId: "friend" },
  ],
  followingIds: [],
  follows: [{ followerId: "follower", followingId: "me" }],
  hiddenPostIds: ["hidden"],
  removedSuggestionIds: ["removed"],
  growthReady: true,
  notifications: [],
  isAdmin: false,
};

describe("Community growth helpers", () => {
  it("mixes joined circle posts into Home feed once and keeps quiet, nonmember, hidden and admin-hidden posts out", () => {
    expect(homeFeedPosts(data).map((item) => item.id)).toEqual([
      "joined-circle",
      "normal-new",
      "normal-old",
    ]);
  });

  it("ranks mutual friends, shared circles, followers and complete new profiles with reasons", () => {
    const suggestions = rankPeopleYouMayKnow(
      data,
      data.removedSuggestionIds,
      Date.parse("2026-12-26T15:00:00Z"),
    );
    expect(suggestions.map((item) => item.person.id)).toEqual([
      "mutual",
      "circle-mate",
      "follower",
      "fresh",
    ]);
    expect(suggestions.map((item) => item.reason)).toEqual([
      "1 mutual friend",
      "In Daily Help with you",
      "Follows you",
      "New on Mamagist",
    ]);
    expect(suggestions.some((item) => item.person.id === "pending")).toBe(false);
    expect(suggestions.some((item) => item.person.id === "removed")).toBe(false);
  });

  it("builds personal and circle invite paths without user ids", () => {
    expect(invitePath("MaryamSule")).toBe("/invite/maryamsule");
    expect(invitePath("maryamsule", "daily-help")).toBe("/invite/maryamsule?circle=daily-help");
  });
});
