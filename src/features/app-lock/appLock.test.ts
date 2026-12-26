import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  APP_LOCK_HIDDEN_MS,
  APP_LOCK_INACTIVITY_MS,
  clearAppLockSession,
  fingerprintAvailable,
  hasAnyAppLock,
  isAppLockExemptPath,
  isAppLockSessionValid,
  markAppLockHidden,
  markAppLockUnlocked,
  readAppLock,
  readAppLockSession,
  removeAppLock,
  saveAppLock,
  shouldLockAfterHidden,
  touchAppLockSession,
  updateAppLockFingerprint,
  verifyAccountPassword,
  verifyFingerprint,
  verifyPin,
  wrongPinDelayMs,
} from "./appLock";

describe("app lock PIN storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("stores a salted hash and never the plain PIN", async () => {
    const record = await saveAppLock("user-1", "2580");
    const raw = window.localStorage.getItem("mamagist:app-lock:v1:user-1") ?? "";
    expect(raw).not.toContain("2580");
    expect(record.hash).not.toBe("2580");
    expect(record.salt.length).toBeGreaterThan(10);
    expect(readAppLock("user-1")?.hash).toBe(record.hash);
    expect(hasAnyAppLock()).toBe(true);
  });

  it("uses a fresh salt each time so the same PIN hashes differently", async () => {
    const first = await saveAppLock("user-1", "2580");
    const second = await saveAppLock("user-1", "2580");
    expect(second.salt).not.toBe(first.salt);
    expect(second.hash).not.toBe(first.hash);
  });

  it("verifies the right PIN and rejects a wrong PIN", async () => {
    const record = await saveAppLock("user-1", "2580");
    await expect(verifyPin(record, "2580")).resolves.toBe(true);
    await expect(verifyPin(record, "2581")).resolves.toBe(false);
    await expect(verifyPin(record, "258")).resolves.toBe(false);
  });

  it("removes the record when app lock turns off", async () => {
    await saveAppLock("user-1", "2580");
    removeAppLock("user-1");
    expect(readAppLock("user-1")).toBeNull();
    expect(hasAnyAppLock()).toBe(false);
  });
});

describe("app lock timing and wrong PIN delay", () => {
  it("locks only after 30 seconds hidden", () => {
    expect(shouldLockAfterHidden(null, 100_000)).toBe(false);
    expect(shouldLockAfterHidden(0, APP_LOCK_HIDDEN_MS - 1)).toBe(false);
    expect(shouldLockAfterHidden(0, APP_LOCK_HIDDEN_MS)).toBe(true);
    expect(shouldLockAfterHidden(0, APP_LOCK_HIDDEN_MS + 60_000)).toBe(true);
  });

  it("waits longer after repeated wrong PINs and caps the wait", () => {
    expect(wrongPinDelayMs(1)).toBe(0);
    expect(wrongPinDelayMs(2)).toBe(0);
    expect(wrongPinDelayMs(3)).toBe(2_000);
    expect(wrongPinDelayMs(4)).toBe(4_000);
    expect(wrongPinDelayMs(20)).toBe(30_000);
  });
});

describe("remembered app lock unlock", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("stays valid for a quick refresh and stores no PIN", async () => {
    const record = await saveAppLock("user-1", "2580");
    const unlockedAt = 1_000_000;
    markAppLockUnlocked(record, unlockedAt);
    markAppLockHidden(record, unlockedAt + 5_000);
    const raw = window.localStorage.getItem("mamagist:app-lock-session:v1:user-1") ?? "";
    expect(raw).not.toContain("2580");
    expect(isAppLockSessionValid(record, readAppLockSession("user-1"), unlockedAt + 10_000)).toBe(
      true,
    );
  });

  it("locks after 30 seconds hidden", async () => {
    const record = await saveAppLock("user-1", "2580");
    const unlockedAt = 1_000_000;
    markAppLockUnlocked(record, unlockedAt);
    markAppLockHidden(record, unlockedAt + 1_000);
    expect(
      isAppLockSessionValid(
        record,
        readAppLockSession("user-1"),
        unlockedAt + 1_000 + APP_LOCK_HIDDEN_MS,
      ),
    ).toBe(false);
  });

  it("locks after five minutes without activity and activity extends it", async () => {
    const record = await saveAppLock("user-1", "2580");
    const unlockedAt = 1_000_000;
    markAppLockUnlocked(record, unlockedAt);
    expect(
      isAppLockSessionValid(
        record,
        readAppLockSession("user-1"),
        unlockedAt + APP_LOCK_INACTIVITY_MS,
      ),
    ).toBe(false);
    touchAppLockSession(record, unlockedAt + APP_LOCK_INACTIVITY_MS - 1_000);
    expect(
      isAppLockSessionValid(
        record,
        readAppLockSession("user-1"),
        unlockedAt + APP_LOCK_INACTIVITY_MS + 1_000,
      ),
    ).toBe(true);
  });

  it("does not carry an unlock to another user", async () => {
    const first = await saveAppLock("user-1", "2580");
    const second = await saveAppLock("user-2", "2580");
    markAppLockUnlocked(first, 1_000_000);
    expect(readAppLockSession("user-2")).toBeNull();
    expect(isAppLockSessionValid(second, readAppLockSession("user-1"), 1_001_000)).toBe(false);
    clearAppLockSession("user-1");
    expect(readAppLockSession("user-1")).toBeNull();
  });

  it("settings changes clear the remembered unlock", async () => {
    const record = await saveAppLock("user-1", "2580");
    markAppLockUnlocked(record, 1_000_000);
    updateAppLockFingerprint(record, true, "credential-1");
    expect(readAppLockSession("user-1")).toBeNull();

    const changed = await saveAppLock("user-1", "2581");
    markAppLockUnlocked(changed, 1_100_000);
    removeAppLock("user-1");
    expect(readAppLockSession("user-1")).toBeNull();
  });
});

describe("app lock exempt paths", () => {
  it("never locks public or recovery pages", () => {
    for (const path of [
      "/login",
      "/signup",
      "/signup/period",
      "/forgot-password",
      "/reset-password",
      "/invite/ada",
      "/privacy",
      "/terms",
      "/install",
    ]) {
      expect(isAppLockExemptPath(path)).toBe(true);
    }
  });

  it("locks private pages and does not match lookalike names", () => {
    expect(isAppLockExemptPath("/home")).toBe(false);
    expect(isAppLockExemptPath("/community")).toBe(false);
    expect(isAppLockExemptPath("/debby")).toBe(false);
    expect(isAppLockExemptPath("/login-help")).toBe(false);
    expect(isAppLockExemptPath("/privacy-policy")).toBe(false);
  });
});

describe("fingerprint fallback", () => {
  it("reports unavailable and refuses verify when the phone has no platform authenticator", async () => {
    const original = window.PublicKeyCredential;
    // jsdom has no WebAuthn. Make that explicit for this test.
    Object.defineProperty(window, "PublicKeyCredential", {
      value: undefined,
      configurable: true,
    });
    try {
      await expect(fingerprintAvailable()).resolves.toBe(false);
      await expect(verifyFingerprint("some-credential")).resolves.toBe(false);
    } finally {
      Object.defineProperty(window, "PublicKeyCredential", {
        value: original,
        configurable: true,
      });
    }
  });
});

describe("forgot PIN password check", () => {
  it("accepts the right password for the same account", async () => {
    const signIn = vi.fn(async () => ({ data: { user: { id: "user-1" } }, error: null }));
    await expect(
      verifyAccountPassword(signIn, "ada@example.com", "secret123", "user-1"),
    ).resolves.toBe(true);
    expect(signIn).toHaveBeenCalledWith({ email: "ada@example.com", password: "secret123" });
  });

  it("rejects a wrong password without any sign out call", async () => {
    const signIn = vi.fn(async () => ({
      data: { user: null },
      error: new Error("Invalid login credentials"),
    }));
    await expect(verifyAccountPassword(signIn, "ada@example.com", "wrong", "user-1")).resolves.toBe(
      false,
    );
  });

  it("rejects a password that belongs to a different account", async () => {
    const signIn = vi.fn(async () => ({ data: { user: { id: "user-2" } }, error: null }));
    await expect(
      verifyAccountPassword(signIn, "ada@example.com", "secret123", "user-1"),
    ).resolves.toBe(false);
  });
});
