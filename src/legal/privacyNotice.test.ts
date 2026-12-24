import { describe, expect, it } from "vitest";

import {
  dismissPrivacyNotice,
  hasVoiceCallConsent,
  saveVoiceCallConsent,
  shouldShowPrivacyNotice,
} from "./privacyNotice";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("privacy update notice", () => {
  it("shows once per user for each policy version", () => {
    const storage = memoryStorage();
    expect(shouldShowPrivacyNotice(storage, "user-1", "2026-12-24")).toBe(true);
    dismissPrivacyNotice(storage, "user-1", "2026-12-24");
    expect(shouldShowPrivacyNotice(storage, "user-1", "2026-12-24")).toBe(false);
    expect(shouldShowPrivacyNotice(storage, "user-2", "2026-12-24")).toBe(true);
    expect(shouldShowPrivacyNotice(storage, "user-1", "2027-01-01")).toBe(true);
    expect(shouldShowPrivacyNotice(storage, "", "2026-12-24")).toBe(false);
  });
});

describe("first voice call consent", () => {
  it("is stored once per user on the device", () => {
    const storage = memoryStorage();
    expect(hasVoiceCallConsent(storage, "user-1")).toBe(false);
    saveVoiceCallConsent(storage, "user-1");
    expect(hasVoiceCallConsent(storage, "user-1")).toBe(true);
    expect(hasVoiceCallConsent(storage, "user-2")).toBe(false);
    expect(hasVoiceCallConsent(storage, "")).toBe(false);
  });
});
