import { describe, expect, it } from "vitest";

import {
  audienceLabel,
  canViewAudiencePost,
  isLimitedAudience,
  normalizeAudience,
} from "./audience";

const base = {
  authorId: "author",
  friendIds: ["friend"],
  closeFriendIds: ["close"],
};

describe("post audience", () => {
  it("defaults unknown values to public joined mothers", () => {
    expect(normalizeAudience("friends")).toBe("friends");
    expect(normalizeAudience("internet")).toBe("public");
    expect(audienceLabel({ audience: "public" })).toBe("Public");
  });

  it("friends audience allows accepted friends and author only", () => {
    const selection = { audience: "friends" as const, includeIds: [], excludeIds: [] };
    expect(canViewAudiencePost({ ...base, viewerId: "author", selection })).toBe(true);
    expect(canViewAudiencePost({ ...base, viewerId: "friend", selection })).toBe(true);
    expect(canViewAudiencePost({ ...base, viewerId: "other", selection })).toBe(false);
  });

  it("close friends audience uses the owner list only", () => {
    const selection = { audience: "close_friends" as const, includeIds: [], excludeIds: [] };
    expect(canViewAudiencePost({ ...base, viewerId: "close", selection })).toBe(true);
    expect(canViewAudiencePost({ ...base, viewerId: "friend", selection })).toBe(false);
  });

  it("include and exclude lists work opposite ways", () => {
    expect(
      canViewAudiencePost({
        ...base,
        viewerId: "friend",
        selection: { audience: "include", includeIds: ["friend"], excludeIds: [] },
      }),
    ).toBe(true);
    expect(
      canViewAudiencePost({
        ...base,
        viewerId: "other",
        selection: { audience: "include", includeIds: ["friend"], excludeIds: [] },
      }),
    ).toBe(false);
    expect(
      canViewAudiencePost({
        ...base,
        viewerId: "friend",
        selection: { audience: "exclude", includeIds: [], excludeIds: ["friend"] },
      }),
    ).toBe(false);
    expect(
      canViewAudiencePost({
        ...base,
        viewerId: "other",
        selection: { audience: "exclude", includeIds: [], excludeIds: ["friend"] },
      }),
    ).toBe(true);
  });

  it("only me and circle posts stay closed", () => {
    expect(
      canViewAudiencePost({
        ...base,
        viewerId: "friend",
        selection: { audience: "only_me", includeIds: [], excludeIds: [] },
      }),
    ).toBe(false);
    expect(
      canViewAudiencePost({
        ...base,
        viewerId: "friend",
        circleId: "circle-1",
        circleMemberIds: ["close"],
        selection: { audience: "public", includeIds: [], excludeIds: [] },
      }),
    ).toBe(false);
    expect(
      canViewAudiencePost({
        ...base,
        viewerId: "close",
        circleId: "circle-1",
        circleMemberIds: ["close"],
        selection: { audience: "public", includeIds: [], excludeIds: [] },
      }),
    ).toBe(true);
  });

  it("blocked pairs cannot view and limited check is plain", () => {
    expect(
      canViewAudiencePost({
        ...base,
        viewerId: "friend",
        blockedIds: ["author"],
        selection: { audience: "public", includeIds: [], excludeIds: [] },
      }),
    ).toBe(false);
    expect(isLimitedAudience({ audience: "public", includeIds: [], excludeIds: [] })).toBe(false);
    expect(isLimitedAudience({ audience: "only_me", includeIds: [], excludeIds: [] })).toBe(true);
  });
});
