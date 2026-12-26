import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppLockGate } from "./AppLock";
import { readAppLock, saveAppLock } from "./appLock";

const signInWithPassword = vi.fn();

vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({
    user: { id: "user-1", email: "ada@example.com" },
    loading: false,
    session: null,
    signOut: vi.fn(),
  }),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { signInWithPassword: (input: unknown) => signInWithPassword(input) } },
}));

function renderGate(pathname = "/home") {
  return render(
    <AppLockGate pathname={pathname}>
      <p>Private pregnancy screen</p>
    </AppLockGate>,
  );
}

describe("AppLockGate", () => {
  beforeEach(() => {
    window.localStorage.clear();
    signInWithPassword.mockReset();
  });

  it("renders children when app lock is off", () => {
    renderGate();
    expect(screen.getByText("Private pregnancy screen")).toBeInTheDocument();
  });

  it("locks on fresh load and keeps private screens out of the page", async () => {
    await saveAppLock("user-1", "2580");
    renderGate();
    expect(await screen.findByText("Mamagist is locked")).toBeInTheDocument();
    expect(screen.queryByText("Private pregnancy screen")).not.toBeInTheDocument();
    expect(screen.getByText(/Call your hospital or clinic now/)).toBeInTheDocument();
  });

  it("never locks recovery or public pages", async () => {
    await saveAppLock("user-1", "2580");
    renderGate("/reset-password");
    expect(screen.getByText("Private pregnancy screen")).toBeInTheDocument();
    expect(screen.queryByText("Mamagist is locked")).not.toBeInTheDocument();
  });

  it("unlocks with the right PIN", async () => {
    await saveAppLock("user-1", "2580");
    renderGate();
    await screen.findByText("Mamagist is locked");
    for (const digit of ["2", "5", "8", "0"]) {
      fireEvent.click(screen.getByRole("button", { name: `PIN number ${digit}` }));
    }
    expect(await screen.findByText("Private pregnancy screen")).toBeInTheDocument();
  });

  it("forgot PIN checks the password then offers a new PIN or turning lock off", async () => {
    await saveAppLock("user-1", "2580");
    signInWithPassword.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    renderGate();
    await screen.findByText("Mamagist is locked");
    fireEvent.click(screen.getByRole("button", { name: "Forgot PIN?" }));
    fireEvent.change(screen.getByLabelText("Mamagist password"), {
      target: { value: "secret123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm password" }));
    expect(await screen.findByRole("button", { name: "Set a new PIN" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Turn app lock off" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Turn app lock off" }));
    expect(await screen.findByText("Private pregnancy screen")).toBeInTheDocument();
    expect(readAppLock("user-1")).toBeNull();
  });

  it("wrong password keeps her signed in and still locked", async () => {
    await saveAppLock("user-1", "2580");
    signInWithPassword.mockResolvedValue({
      data: { user: null },
      error: new Error("Invalid login credentials"),
    });
    renderGate();
    await screen.findByText("Mamagist is locked");
    fireEvent.click(screen.getByRole("button", { name: "Forgot PIN?" }));
    fireEvent.change(screen.getByLabelText("Mamagist password"), {
      target: { value: "wrong" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm password" }));
    expect(
      await screen.findByText("Password is not correct. You are still signed in."),
    ).toBeInTheDocument();
    await waitFor(() => expect(readAppLock("user-1")).not.toBeNull());
    expect(screen.queryByText("Private pregnancy screen")).not.toBeInTheDocument();
  });
});
