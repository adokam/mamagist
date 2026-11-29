import { describe, expect, it, vi } from "vitest";

import { canDeleteAccount, deleteMyAccount } from "./deleteAccount";

const invoke = vi.fn();

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: {
      invoke: (...args: unknown[]) => invoke(...args),
    },
  },
}));

describe("delete account confirmation", () => {
  it("needs the exact word DELETE", () => {
    expect(canDeleteAccount("DELETE")).toBe(true);
    expect(canDeleteAccount("delete")).toBe(false);
    expect(canDeleteAccount("DELETE ")).toBe(false);
    expect(canDeleteAccount(" DELETE")).toBe(false);
    expect(canDeleteAccount("")).toBe(false);
    expect(canDeleteAccount("DELET")).toBe(false);
  });
});

describe("deleteMyAccount", () => {
  it("calls delete-account with confirm DELETE and returns ok", async () => {
    invoke.mockResolvedValueOnce({ data: { ok: true }, error: null });
    await expect(deleteMyAccount()).resolves.toEqual({ ok: true });
    expect(invoke).toHaveBeenCalledWith("delete-account", {
      body: { confirm: "DELETE" },
    });
  });

  it("returns not ok when the function says so", async () => {
    invoke.mockResolvedValueOnce({ data: { ok: false, error: "nope" }, error: null });
    await expect(deleteMyAccount()).resolves.toEqual({ ok: false, error: "nope" });
  });

  it("returns not ok when the call itself fails", async () => {
    invoke.mockResolvedValueOnce({ data: null, error: new Error("boom") });
    await expect(deleteMyAccount()).resolves.toEqual({ ok: false });
    invoke.mockRejectedValueOnce(new Error("network"));
    await expect(deleteMyAccount()).resolves.toEqual({ ok: false });
  });
});
