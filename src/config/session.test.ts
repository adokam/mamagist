import { beforeEach, describe, expect, it } from "vitest";

import {
  INACTIVITY_LIMIT_MINUTES,
  WARNING_SECONDS,
  clearLastActivity,
  isInactive,
  readLastActivity,
  remainingSeconds,
  shouldWarn,
  signOutMessage,
  touchActivity,
} from "./session";

const LIMIT_MS = INACTIVITY_LIMIT_MINUTES * 60_000;

beforeEach(() => {
  window.localStorage.clear();
});

describe("inactivity limits", () => {
  it("the limit is 20 minutes and the warning is 60 seconds", () => {
    expect(INACTIVITY_LIMIT_MINUTES).toBe(20);
    expect(WARNING_SECONDS).toBe(60);
    expect(signOutMessage()).toBe("You were signed out after 20 minutes without activity.");
  });

  it("signs out only after the limit, not at it", () => {
    expect(isInactive(1000, 1000 + LIMIT_MS)).toBe(false);
    expect(isInactive(1000, 1000 + LIMIT_MS + 1)).toBe(true);
  });

  it("no saved time means active now", () => {
    expect(isInactive(null, 1000)).toBe(false);
    expect(remainingSeconds(null, 1000)).toBe(20 * 60);
    expect(shouldWarn(null, 1000)).toBe(false);
  });

  it("warns only in the last 60 seconds", () => {
    // 61 seconds left: not yet.
    expect(shouldWarn(1000, 1000 + LIMIT_MS - 61_000)).toBe(false);
    // 60 seconds left: warn.
    expect(shouldWarn(1000, 1000 + LIMIT_MS - 60_000)).toBe(true);
    // 1 second left: still warn.
    expect(shouldWarn(1000, 1000 + LIMIT_MS - 1_000)).toBe(true);
    // Past the limit: sign out, not warn.
    expect(shouldWarn(1000, 1000 + LIMIT_MS + 1)).toBe(false);
  });

  it("counts down the seconds left", () => {
    expect(remainingSeconds(1000, 1000 + LIMIT_MS - 60_000)).toBe(60);
    expect(remainingSeconds(1000, 1000 + LIMIT_MS - 500)).toBe(1);
    expect(remainingSeconds(1000, 1000 + LIMIT_MS + 5_000)).toBe(0);
  });
});

describe("activity storage", () => {
  it("saves the time at most once every 10 seconds", () => {
    touchActivity(1000);
    expect(readLastActivity()).toBe(1000);
    touchActivity(1000 + 9_999);
    expect(readLastActivity()).toBe(1000);
    touchActivity(1000 + 10_000);
    expect(readLastActivity()).toBe(11_000);
  });

  it("ignores a saved value that is not a time", () => {
    window.localStorage.setItem("mamagist:last-activity", "not-a-time");
    expect(readLastActivity()).toBe(null);
  });

  it("clearing forgets the saved time", () => {
    touchActivity(1000);
    clearLastActivity();
    expect(readLastActivity()).toBe(null);
  });
});
