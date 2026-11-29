// Inactivity watcher tests, with fake timers: sign out after the limit,
// the warning dialog, staying signed in, a stale timestamp on load, and
// activity inside the limit keeping her in.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { InactivityWatcher } from "./InactivityWatcher";

const mocks = vi.hoisted(() => ({
  signOutForInactivity: vi.fn(() => Promise.resolve()),
  navigate: vi.fn(),
}));

vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({
    user: { id: "user-1" },
    session: null,
    loading: false,
    signOut: async () => {},
    signOutForInactivity: mocks.signOutForInactivity,
    inactivitySignedOut: false,
  }),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));

const MINUTE = 60_000;

function setLastActivity(msAgo: number) {
  window.localStorage.setItem("mamagist:last-activity", String(Date.now() - msAgo));
}

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  mocks.signOutForInactivity.mockClear();
  mocks.navigate.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("InactivityWatcher", () => {
  it("signs out after 20 minutes without activity", async () => {
    setLastActivity(0);
    render(<InactivityWatcher />);
    // The 15 second check at 20:00 does not sign her out yet (the limit is
    // "longer than 20 minutes"); the next check, at 20:15, does.
    act(() => {
      vi.advanceTimersByTime(20 * MINUTE + 20_000);
    });
    expect(mocks.signOutForInactivity).toHaveBeenCalled();
    // The navigate runs after the sign-out promise resolves.
    await act(async () => {});
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/login", replace: true });
  });

  it("shows the warning dialog in the last 60 seconds, with a live countdown", () => {
    setLastActivity(19 * MINUTE);
    render(<InactivityWatcher />);
    expect(screen.getByText("Are you still there?")).toBeInTheDocument();
    expect(screen.getByText(/You will be signed out in 60 seconds/)).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText(/You will be signed out in 59 seconds/)).toBeInTheDocument();
  });

  it("staying signed in resets the timer", async () => {
    setLastActivity(19 * MINUTE);
    render(<InactivityWatcher />);
    expect(screen.getByText("Are you still there?")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Stay signed in"));
    expect(screen.queryByText("Are you still there?")).not.toBeInTheDocument();

    // 19 more minutes of doing nothing: warning again, but no sign out yet.
    act(() => {
      vi.advanceTimersByTime(19 * MINUTE);
    });
    expect(mocks.signOutForInactivity).not.toHaveBeenCalled();
    expect(screen.getByText("Are you still there?")).toBeInTheDocument();

    // One more minute past the limit: now she is signed out.
    act(() => {
      vi.advanceTimersByTime(MINUTE + 1000);
    });
    expect(mocks.signOutForInactivity).toHaveBeenCalled();
  });

  it("a stale timestamp on load signs her out", async () => {
    setLastActivity(25 * MINUTE);
    render(<InactivityWatcher />);
    expect(mocks.signOutForInactivity).toHaveBeenCalled();
    await act(async () => {});
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/login", replace: true });
  });

  it("activity inside the limit keeps her in", async () => {
    setLastActivity(0);
    render(<InactivityWatcher />);

    act(() => {
      vi.advanceTimersByTime(10 * MINUTE);
    });
    // A tap counts as activity and moves the last-activity time forward.
    fireEvent.pointerDown(window);
    expect(mocks.signOutForInactivity).not.toHaveBeenCalled();

    // 15 minutes later (25 from the start, 15 from the tap): still in.
    act(() => {
      vi.advanceTimersByTime(15 * MINUTE);
    });
    expect(mocks.signOutForInactivity).not.toHaveBeenCalled();

    // 6 more minutes (21 from the tap): now she is signed out.
    act(() => {
      vi.advanceTimersByTime(6 * MINUTE + 1000);
    });
    expect(mocks.signOutForInactivity).toHaveBeenCalled();
  });

  it("no saved time on load counts as active now", () => {
    render(<InactivityWatcher />);
    // 18 minutes after the load-time touch: still in, no warning yet.
    act(() => {
      vi.advanceTimersByTime(18 * MINUTE);
    });
    expect(mocks.signOutForInactivity).not.toHaveBeenCalled();
    expect(screen.queryByText("Are you still there?")).not.toBeInTheDocument();
  });
});
