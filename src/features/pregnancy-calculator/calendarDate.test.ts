// Date line format: "Thursday, 27 November" in her time zone.
import { describe, expect, it } from "vitest";

import { formatDateLine } from "./calendarDate";

describe("formatDateLine", () => {
  // 2026-11-27T00:30:00Z is Friday 27 November in Lagos, Thursday 26 November in New York.
  const instant = new Date("2026-11-27T00:30:00Z");

  it("uses her time zone", () => {
    expect(formatDateLine(instant, "Africa/Lagos")).toBe("Friday, 27 November");
    expect(formatDateLine(instant, "America/New_York")).toBe("Thursday, 26 November");
  });
  it("falls back to the phone's time zone when none is saved", () => {
    const line = formatDateLine(instant, null);
    expect(line).toMatch(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d+ November$/);
  });
  it("falls back to the phone's time zone for an unknown zone", () => {
    const line = formatDateLine(instant, "Not/AZone");
    expect(line).toMatch(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d+ November$/);
  });
});
