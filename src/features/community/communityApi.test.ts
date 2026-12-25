import { describe, expect, it } from "vitest";

import { initialsFor, isMissingBackendError, personFromProfile } from "./communityApi";

describe("communityApi helpers", () => {
  it("detects missing table and column errors for demo fallback", () => {
    expect(isMissingBackendError({ code: "PGRST205", message: "table missing" })).toBe(true);
    expect(isMissingBackendError({ code: "42703", message: "column does not exist" })).toBe(true);
    expect(isMissingBackendError({ code: "42501", message: "permission denied" })).toBe(false);
  });

  it("people cards carry name and photo only", () => {
    const person = personFromProfile({
      id: "u1",
      display_name: "Grace Ade",
      avatar_url: "https://example.com/a.jpg",
      location: "Lagos",
      bio: "Hello",
    });
    expect(person).toEqual({
      id: "u1",
      name: "Grace Ade",
      avatarUrl: "https://example.com/a.jpg",
      initials: "GA",
    });
    expect(initialsFor("Mariam Sule")).toBe("MS");
  });
});
