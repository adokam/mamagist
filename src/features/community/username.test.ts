import { describe, expect, it } from "vitest";

import {
  formatUsernameChangeDate,
  isReservedDisplayName,
  normalizeUsername,
  suggestUsername,
  usernameChangeLocked,
  usernameSuggestionVariant,
  validateUsername,
} from "./username";

describe("username rules", () => {
  it("suggests lowercase username from display name and allows nickname", () => {
    expect(suggestUsername("Maryam Sule")).toBe("maryamsule");
    expect(suggestUsername("Blessing E.")).toBe("blessinge");
    expect(normalizeUsername("@Mama_Queen")).toBe("mama_queen");
    expect(validateUsername("mama_queen")).toBeNull();
    expect(usernameSuggestionVariant("maryamsule")).toBe("maryamsule2");
  });

  it("rejects reserved, short and invalid usernames with plain errors", () => {
    expect(validateUsername("mamagist")).toContain("reserved");
    expect(validateUsername("debby_official")).toContain("reserved");
    expect(validateUsername("ab")).toContain("too short");
    expect(validateUsername("1maryam")).toContain("start with a letter");
    expect(validateUsername("maryam sule")).toContain("No spaces");
    expect(validateUsername("maryam..sule")).toContain("cannot be together");
    expect(validateUsername("maryam.")).toContain("cannot be together");
  });

  it("blocks official display names without blocking longer real names", () => {
    expect(isReservedDisplayName("Mamagist")).toBe(true);
    expect(isReservedDisplayName("Mamagist Official")).toBe(true);
    expect(isReservedDisplayName("Debby")).toBe(true);
    expect(isReservedDisplayName("Admin")).toBe(true);
    expect(isReservedDisplayName("Debby Johnson")).toBe(false);
    expect(isReservedDisplayName("Maryam Support Group")).toBe(false);
  });

  it("locks username change for 30 days", () => {
    const changedAt = "2026-12-26T00:00:00Z";
    expect(usernameChangeLocked(changedAt, new Date("2027-01-10T00:00:00Z"))).toBe(true);
    expect(usernameChangeLocked(changedAt, new Date("2027-01-26T00:00:00Z"))).toBe(false);
    expect(formatUsernameChangeDate(changedAt)).toContain("25 Jan 2027");
  });
});
