export type CommunityTab = "home" | "friends" | "circles" | "chat" | "notifications" | "saved";
export type CirclesSubtab = "yours" | "posts" | "discover";
export type CircleViewTab = "posts" | "about" | "photos" | "members";

export type CommunityLocation = {
  tab: CommunityTab;
  circles?: CirclesSubtab;
  circle?: string;
  circleTab?: CircleViewTab;
  chat?: string;
  person?: string;
};

export type CommunityLocationPatch = {
  [Key in keyof CommunityLocation]?: CommunityLocation[Key] | undefined;
};

const TABS = new Set<CommunityTab>([
  "home",
  "friends",
  "circles",
  "chat",
  "notifications",
  "saved",
]);
const CIRCLES = new Set<CirclesSubtab>(["yours", "posts", "discover"]);
const CIRCLE_TABS = new Set<CircleViewTab>(["posts", "about", "photos", "members"]);

function cleanId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const id = value.trim();
  return id && id.length <= 120 && /^[A-Za-z0-9._-]+$/.test(id) ? id : undefined;
}

export function parseCommunitySearch(search: Record<string, unknown>): CommunityLocation {
  const tab =
    typeof search["tab"] === "string" && TABS.has(search["tab"] as CommunityTab)
      ? (search["tab"] as CommunityTab)
      : search["view"] === "saved"
        ? "saved"
        : "home";
  const circles =
    typeof search["circles"] === "string" && CIRCLES.has(search["circles"] as CirclesSubtab)
      ? (search["circles"] as CirclesSubtab)
      : undefined;
  const circle = tab === "circles" ? cleanId(search["circle"]) : undefined;
  const circleTab =
    circle &&
    typeof search["circleTab"] === "string" &&
    CIRCLE_TABS.has(search["circleTab"] as CircleViewTab)
      ? (search["circleTab"] as CircleViewTab)
      : undefined;
  return {
    tab,
    ...(tab === "circles" && circles ? { circles } : {}),
    ...(circle ? { circle } : {}),
    ...(circleTab && circleTab !== "posts" ? { circleTab } : {}),
    ...(tab === "chat" && cleanId(search["chat"])
      ? { chat: cleanId(search["chat"]) as string }
      : {}),
    ...(cleanId(search["person"]) ? { person: cleanId(search["person"]) as string } : {}),
  };
}

export function communitySearchFromLocation(location: CommunityLocation) {
  return {
    ...(location.tab !== "home" || location.person ? { tab: location.tab } : {}),
    ...(location.tab === "circles" && location.circles ? { circles: location.circles } : {}),
    ...(location.tab === "circles" && location.circle ? { circle: location.circle } : {}),
    ...(location.tab === "circles" && location.circle && location.circleTab !== "posts"
      ? { circleTab: location.circleTab }
      : {}),
    ...(location.tab === "chat" && location.chat ? { chat: location.chat } : {}),
    ...(location.person ? { person: location.person } : {}),
  };
}

export function validateCommunitySearch(search: Record<string, unknown>) {
  const location = parseCommunitySearch(search);
  return {
    ...communitySearchFromLocation(location),
    view: search["view"] === "saved" && !search["tab"] ? ("saved" as const) : undefined,
  } as {
    view?: "saved";
    tab?: CommunityTab;
    circles?: CirclesSubtab;
    circle?: string;
    circleTab?: CircleViewTab;
    chat?: string;
    person?: string;
  };
}
