import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import {
  exactTimestamp,
  FacebookTimestamp,
  formatFacebookTimestamp,
  POST_LIST_CLASS,
  POST_SECTION_CLASS,
} from "./timestamp";

const now = new Date("2026-12-26T17:27:00.000Z");

function ago(milliseconds: number) {
  return new Date(now.getTime() - milliseconds).toISOString();
}

describe("formatFacebookTimestamp", () => {
  it("uses Just now under one minute and for a future time", () => {
    expect(formatFacebookTimestamp(ago(0), now)).toBe("Just now");
    expect(formatFacebookTimestamp(ago(59_999), now)).toBe("Just now");
    expect(formatFacebookTimestamp(ago(-60_000), now)).toBe("Just now");
  });

  it("rounds minutes, hours and days down at each boundary", () => {
    expect(formatFacebookTimestamp(ago(60_000), now)).toBe("1m");
    expect(formatFacebookTimestamp(ago(59 * 60_000 + 59_999), now)).toBe("59m");
    expect(formatFacebookTimestamp(ago(60 * 60_000), now)).toBe("1h");
    expect(formatFacebookTimestamp(ago(23 * 60 * 60_000 + 59 * 60_000), now)).toBe("23h");
    expect(formatFacebookTimestamp(ago(24 * 60 * 60_000), now)).toBe("1d");
    expect(formatFacebookTimestamp(ago(6 * 24 * 60 * 60_000 + 23 * 60 * 60_000), now)).toBe("6d");
  });

  it("uses month and day from seven days in the current year", () => {
    expect(formatFacebookTimestamp(ago(7 * 24 * 60 * 60_000), now)).toBe("Dec 19");
    expect(formatFacebookTimestamp("2026-08-26T12:00:00.000Z", now)).toBe("Aug 26");
  });

  it("adds the year for previous years", () => {
    expect(formatFacebookTimestamp("2025-08-26T12:00:00.000Z", now)).toBe("Aug 26, 2025");
    expect(formatFacebookTimestamp("2025-12-31T23:59:00.000Z", new Date("2026-01-08T00:00:00.000Z"))).toBe("Dec 31, 2025");
  });

  it("returns empty text for an invalid date", () => {
    expect(formatFacebookTimestamp("not-a-date", now)).toBe("");
    expect(exactTimestamp("not-a-date")).toBe("");
  });
});

describe("FacebookTimestamp", () => {
  it("keeps the exact date in title and aria label", () => {
    const iso = new Date().toISOString();
    render(<FacebookTimestamp iso={iso} />);
    const time = screen.getByText("Just now");
    expect(time.getAttribute("datetime")).toBe(iso);
    expect(time.getAttribute("title")).toBe(exactTimestamp(iso));
    expect(time.getAttribute("aria-label")).toBe(`Posted ${exactTimestamp(iso)}`);
  });
});

describe("post section classes", () => {
  it("uses a thick light gray divider and white post section", () => {
    expect(POST_SECTION_CLASS).toContain("border-b-[10px]");
    expect(POST_SECTION_CLASS).toContain("border-[#e4e6eb]");
    expect(POST_SECTION_CLASS).toContain("bg-white");
    expect(POST_LIST_CLASS).toContain("border-t-[10px]");
  });
});
