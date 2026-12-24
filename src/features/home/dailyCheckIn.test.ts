import { describe, expect, it } from "vitest";
import { checkInKey, isFeeling, readCheckIn, saveCheckIn } from "./dailyCheckIn";

describe("daily check-in", () => {
  it("saves per user per day on phone only", () => {
    saveCheckIn("u1", "2026-12-24", "tired");
    expect(readCheckIn("u1", "2026-12-24")).toBe("tired");
    expect(readCheckIn("u2", "2026-12-24")).toBeNull();
    expect(readCheckIn("u1", "2026-12-25")).toBeNull();
    expect(checkInKey("u1", "2026-12-24")).toContain("u1");
  });
  it("rejects unknown values", () => {
    expect(isFeeling("happy")).toBe(false);
    window.localStorage.setItem(checkInKey("u1", "2026-12-24"), "happy");
    expect(readCheckIn("u1", "2026-12-24")).toBeNull();
  });
});
