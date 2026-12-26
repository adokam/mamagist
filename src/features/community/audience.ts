export type PostAudience =
  "public" | "friends" | "close_friends" | "only_me" | "include" | "exclude";

export type AudienceSelection = {
  audience: PostAudience;
  includeIds: string[];
  excludeIds: string[];
  setDefault?: boolean;
};

export type AudiencePerson = {
  id: string;
  name: string;
  username?: string | null;
  avatarUrl?: string | null;
  initials?: string;
};

export const PUBLIC_AUDIENCE: AudienceSelection = {
  audience: "public",
  includeIds: [],
  excludeIds: [],
};

export function normalizeAudience(value: unknown): PostAudience {
  return value === "friends" ||
    value === "close_friends" ||
    value === "only_me" ||
    value === "include" ||
    value === "exclude"
    ? value
    : "public";
}

export function audienceLabel(selection: Pick<AudienceSelection, "audience">): string {
  switch (selection.audience) {
    case "friends":
      return "Friends";
    case "close_friends":
      return "Close Friends";
    case "only_me":
      return "Only me";
    case "include":
      return "Only show to";
    case "exclude":
      return "Don't show to";
    default:
      return "Public";
  }
}

export function audienceDescription(audience: PostAudience): string {
  switch (audience) {
    case "friends":
      return "Your Mamagist friends";
    case "close_friends":
      return "People on your Close Friends list";
    case "only_me":
      return "Only me";
    case "include":
      return "Select friends";
    case "exclude":
      return "Select friends";
    default:
      return "All joined Mamagist mothers";
  }
}

export function canViewAudiencePost({
  viewerId,
  authorId,
  circleId,
  circleMemberIds = [],
  friendIds = [],
  closeFriendIds = [],
  selection,
  blockedIds = [],
}: {
  viewerId: string;
  authorId: string;
  circleId?: string | null;
  circleMemberIds?: string[];
  friendIds?: string[];
  closeFriendIds?: string[];
  selection: AudienceSelection;
  blockedIds?: string[];
}): boolean {
  if (viewerId === authorId) return true;
  if (blockedIds.includes(authorId) || blockedIds.includes(viewerId)) return false;
  if (circleId) return circleMemberIds.includes(viewerId);
  switch (selection.audience) {
    case "only_me":
      return false;
    case "friends":
      return friendIds.includes(viewerId);
    case "close_friends":
      return closeFriendIds.includes(viewerId);
    case "include":
      return selection.includeIds.includes(viewerId);
    case "exclude":
      return !selection.excludeIds.includes(viewerId);
    default:
      return true;
  }
}

export function isLimitedAudience(selection: AudienceSelection): boolean {
  return selection.audience !== "public";
}
