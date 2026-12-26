import { describe, expect, it } from "vitest";

import {
  communitySearchFromLocation,
  parseCommunitySearch,
  validateCommunitySearch,
} from "./communityNavigation";

describe("Community refresh navigation", () => {
  it.each(["home", "friends", "circles", "chat", "notifications", "saved"] as const)(
    "keeps %s tab from the address",
    (tab) => {
      expect(parseCommunitySearch({ tab }).tab).toBe(tab);
    },
  );

  it("keeps Circles subtab, opened circle and inner tab", () => {
    expect(
      parseCommunitySearch({
        tab: "circles",
        circles: "discover",
        circle: "daily-help-id",
        circleTab: "members",
      }),
    ).toEqual({
      tab: "circles",
      circles: "discover",
      circle: "daily-help-id",
      circleTab: "members",
    });
  });

  it("keeps chat and public profile ids", () => {
    expect(parseCommunitySearch({ tab: "chat", chat: "chat-1", person: "grace" })).toEqual({
      tab: "chat",
      chat: "chat-1",
      person: "grace",
    });
  });

  it("keeps old saved link working", () => {
    expect(parseCommunitySearch({ view: "saved" })).toEqual({ tab: "saved" });
    expect(validateCommunitySearch({ view: "saved" }).view).toBe("saved");
  });

  it("drops invalid values inside Community", () => {
    expect(
      parseCommunitySearch({
        tab: "bad",
        circles: "bad",
        circle: "../home",
        circleTab: "bad",
        chat: "bad chat",
        person: "bad/person",
      }),
    ).toEqual({ tab: "home" });
  });

  it("builds clean search without private details", () => {
    expect(
      communitySearchFromLocation({
        tab: "circles",
        circles: "yours",
        circle: "circle-1",
        circleTab: "about",
      }),
    ).toEqual({
      tab: "circles",
      circles: "yours",
      circle: "circle-1",
      circleTab: "about",
    });
  });
});
