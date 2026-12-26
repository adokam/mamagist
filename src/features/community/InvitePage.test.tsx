import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: null as { id: string } | null,
  preview: null as Record<string, unknown> | null,
  ready: true,
  joined: true,
  navigate: vi.fn(async () => undefined),
  claim: vi.fn(async () => "claimed"),
  addFriend: vi.fn(async () => undefined),
  joinCircle: vi.fn(async () => undefined),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => state.navigate,
}));
vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({ user: state.user, loading: false }),
}));
vi.mock("./communityApi", () => ({
  claimInviteAttribution: state.claim,
  initialsFor: (name: string) => name.slice(0, 2).toUpperCase(),
  joinCircle: state.joinCircle,
  loadInvitePreview: vi.fn(async () => ({ preview: state.preview, ready: state.ready })),
  loadOwnPublicProfile: vi.fn(async () => ({
    id: state.user?.id ?? "me",
    display_name: "Me Mother",
    username: "memother",
    community_consent_at: state.joined ? "2026-12-26T00:00:00Z" : null,
  })),
  sendFriendRequest: state.addFriend,
}));

import { InvitePage } from "./InvitePage";

const preview = {
  inviterId: "maryam-id",
  displayName: "Maryam Sule",
  username: "maryamsule",
  isVerified: false,
  avatarUrl: null,
  circleId: "daily-id",
  circleSlug: "daily-help",
  circleName: "Daily Help",
  circleDescription: "Questions and practical daily help",
  circleImageUrl: null,
  ready: true,
};

describe("InvitePage", () => {
  beforeEach(() => {
    localStorage.clear();
    state.user = null;
    state.preview = preview;
    state.ready = true;
    state.joined = true;
    vi.clearAllMocks();
  });

  it("shows safe inviter and circle details to a signed-out visitor and stores pending invite", async () => {
    render(<InvitePage username="maryamsule" circleSlug="daily-help" />);
    expect(await screen.findByText(/Maryam Sule invited you to Mamagist/)).toBeTruthy();
    expect(screen.getByText("Join Daily Help")).toBeTruthy();
    expect(screen.getByText(/pregnancy details stay private/i)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Join Mamagist/i }));
    await waitFor(() => expect(state.navigate).toHaveBeenCalledWith({ to: "/signup" }));
    expect(localStorage.getItem("mamagist-pending-invite-v1")).toContain("maryamsule");
  });

  it("shows Add friend and circle actions to a signed-in joined mother", async () => {
    state.user = { id: "me" };
    render(<InvitePage username="maryamsule" circleSlug="daily-help" />);
    fireEvent.click(await screen.findByRole("button", { name: /Add Maryam Sule as friend/i }));
    await waitFor(() => expect(state.addFriend).toHaveBeenCalledWith("me", "maryam-id"));
    fireEvent.click(screen.getByRole("button", { name: /Join or open Daily Help/i }));
    await waitFor(() =>
      expect(state.navigate).toHaveBeenCalledWith({
        to: "/community",
        search: { tab: "circles", circles: "yours", circle: "daily-help" },
      }),
    );
  });

  it("claims attribution before a signed-in mother joins Community", async () => {
    state.user = { id: "me" };
    state.joined = false;
    render(<InvitePage username="maryamsule" circleSlug="daily-help" />);
    expect(await screen.findByRole("button", { name: /Join Community/i })).toBeTruthy();
    await waitFor(() => expect(state.claim).toHaveBeenCalledWith("maryamsule", "daily-help"));
  });

  it("shows plain unavailable for an old or invalid username after SQL is ready", async () => {
    state.preview = null;
    state.ready = true;
    render(<InvitePage username="oldname" />);
    expect(await screen.findByText("This invite link is not available")).toBeTruthy();
  });
});
