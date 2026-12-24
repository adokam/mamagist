import { describe, expect, it } from "vitest";

import { buildSignupMetadata, HEALTH_CONSENT_TEXT } from "./signupData";

describe("signup metadata", () => {
  it("sends full name, terms and health consent, and no date", () => {
    const data = buildSignupMetadata("Ada Obi");
    expect(data).toEqual({
      full_name: "Ada Obi",
      terms_accepted: true,
      health_consent: true,
    });
    expect("health_consent_at" in data).toBe(false);
    expect("terms_accepted_at" in data).toBe(false);
  });
});

describe("health consent text", () => {
  it("includes voice", () => {
    expect(HEALTH_CONSENT_TEXT).toContain("my voice if I use the microphone or voice call");
  });
});
