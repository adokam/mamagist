import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { installButtonLabel, installButtonState, installFallbackSteps } from "./pwaState";

const readText = (rel: string) => readFile(path.join(process.cwd(), rel), "utf-8");

describe("install button state", () => {
  it("shows Update app first when an update is waiting", () => {
    expect(installButtonState({ updateReady: true, canInstall: true, installed: true })).toBe(
      "update",
    );
    expect(installButtonLabel("update")).toBe("Update app");
  });

  it("installs directly when the browser prompt was captured", () => {
    expect(installButtonState({ updateReady: false, canInstall: true, installed: false })).toBe(
      "install",
    );
    expect(installButtonLabel("install")).toBe("Install app");
  });

  it("shows Installed when already installed with no update", () => {
    expect(installButtonState({ updateReady: false, canInstall: false, installed: true })).toBe(
      "installed",
    );
    expect(installButtonLabel("installed")).toBe("Installed");
  });

  it("uses short steps only as fallback", () => {
    expect(installButtonState({ updateReady: false, canInstall: false, installed: false })).toBe(
      "fallback",
    );
    expect(installFallbackSteps("android")).toHaveLength(3);
    expect(installFallbackSteps("ios")[1]).toContain("Add to Home Screen");
    expect(installFallbackSteps("other")).toHaveLength(1);
  });
});

describe("service worker update and privacy", () => {
  it("waits for the Update app tap instead of activating by itself", async () => {
    const sw = await readText("public/sw.js");
    expect(sw).toContain("SKIP_WAITING");
    expect(sw).not.toContain(".then(() => self.skipWaiting())");
  });

  it("never caches Supabase auth, debby-chat or health data paths", async () => {
    const sw = await readText("public/sw.js");
    expect(sw).toContain('url.hostname.includes("supabase.co")');
    expect(sw).toContain('url.pathname.includes("/auth/")');
    expect(sw).toContain('url.pathname.includes("debby-chat")');
    expect(sw).toContain('url.pathname.includes("/functions/")');
    expect(sw).toContain('request.method !== "GET"');
  });
});
