import { describe, expect, it } from "vitest";

import { guideLine, startGreeting } from "./debbyText";

const base = {
  full_name: "Ada Obi",
  last_period_date: null,
  due_date: null,
  stage: null,
  baby_birth_date: null,
};
const today = { year: 2026, month: 11, day: 18 };

describe("guideLine", () => {
  it("shows her weeks and days from her last period", () => {
    // 2026-05-10 to 2026-11-18 is 192 days: 27 weeks, 3 days.
    expect(guideLine({ ...base, last_period_date: "2026-05-10" }, today)).toBe(
      "Your pregnancy guide · 27 weeks, 3 days",
    );
  });

  it("shows 0 weeks when she is only a few days in", () => {
    // 2026-11-15 to 2026-11-18 is 3 days: 0 weeks, 3 days.
    expect(guideLine({ ...base, last_period_date: "2026-11-15" }, today)).toBe(
      "Your pregnancy guide · 0 weeks, 3 days",
    );
  });

  it("no date shows only the guide line", () => {
    expect(guideLine(base, today)).toBe("Your pregnancy guide");
  });

  it("new mother and breastfeeding get the new mothers line", () => {
    expect(guideLine({ ...base, stage: "new_mother" }, today)).toBe("Your guide for new mothers");
    expect(guideLine({ ...base, stage: "breastfeeding" }, today)).toBe(
      "Your guide for new mothers",
    );
  });
});

describe("startGreeting", () => {
  it("says Morning before 12:00 in her time zone", () => {
    // 09:00 in Lagos.
    expect(startGreeting("Ada Obi", "Africa/Lagos", new Date("2026-11-28T08:00:00Z"))).toBe(
      "Morning, Ada. How are you feeling?",
    );
  });

  it("says Afternoon from 12:00 and before 17:00", () => {
    // 12:00 in Lagos is the first afternoon minute.
    expect(startGreeting("Ada Obi", "Africa/Lagos", new Date("2026-11-28T11:00:00Z"))).toBe(
      "Afternoon, Ada. How are you feeling?",
    );
    // 16:59 in Lagos.
    expect(startGreeting("Ada Obi", "Africa/Lagos", new Date("2026-11-28T15:59:00Z"))).toBe(
      "Afternoon, Ada. How are you feeling?",
    );
  });

  it("says Evening from 17:00", () => {
    // 17:00 in Lagos.
    expect(startGreeting("Ada Obi", "Africa/Lagos", new Date("2026-11-28T16:00:00Z"))).toBe(
      "Evening, Ada. How are you feeling?",
    );
  });

  it("uses her time zone, not the phone's", () => {
    // 13:00 UTC is 14:00 in Lagos (Afternoon) but 08:00 in New York (Morning).
    expect(startGreeting("Ada", "Africa/Lagos", new Date("2026-11-28T13:00:00Z"))).toBe(
      "Afternoon, Ada. How are you feeling?",
    );
    expect(startGreeting("Ada", "America/New_York", new Date("2026-11-28T13:00:00Z"))).toBe(
      "Morning, Ada. How are you feeling?",
    );
  });

  it("leaves out the name and the comma when there is no name", () => {
    expect(startGreeting(null, "Africa/Lagos", new Date("2026-11-28T16:00:00Z"))).toBe(
      "Evening. How are you feeling?",
    );
    expect(startGreeting("  ", "Africa/Lagos", new Date("2026-11-28T08:00:00Z"))).toBe(
      "Morning. How are you feeling?",
    );
  });
});
