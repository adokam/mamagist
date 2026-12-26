import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, search: _search, ...props }: { children: ReactNode; to: string; search?: unknown }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
}));

vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({
    user: { id: "me" },
    signOut: vi.fn(async () => undefined),
  }),
}));

vi.mock("@/features/pwa/InstallAppButton", () => ({
  InstallAppButton: () => <button type="button">Install app</button>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              full_name: "Private Full Name",
              last_period_date: "2026-09-01",
              due_date: "2027-06-08",
              stage: "pregnant",
              baby_birth_date: null,
              first_baby: true,
              state: "Kano",
            },
            error: null,
          }),
        }),
      }),
    }),
  },
}));

vi.mock("@/features/community/communityApi", () => ({
  initialsFor: (name: string) =>
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase(),
  isMissingBackendError: () => false,
  loadOwnPublicProfile: vi.fn(async () => ({
    id: "me",
    display_name: "Daniel Ameh",
    avatar_url: "https://example.com/me.jpg",
    bio: "Hello mothers",
    location: "Abuja",
    community_consent_at: "2026-12-25T00:00:00Z",
  })),
  loadCommunity: vi.fn(async () => ({
    mode: "real",
    me: {
      id: "me",
      display_name: "Daniel Ameh",
      avatar_url: "https://example.com/me.jpg",
      bio: "Hello mothers",
      location: "Abuja",
      community_consent_at: "2026-12-25T00:00:00Z",
    },
    posts: [
      {
        id: "post-me",
        userId: "me",
        circleId: null,
        body: "My public post",
        imageUrl: "https://example.com/post.jpg",
        createdAt: new Date().toISOString(),
        author: { id: "me", name: "Daniel Ameh", avatarUrl: null, initials: "DA" },
        likeCount: 0,
        likedByMe: false,
        savedByMe: false,
        comments: [],
      },
    ],
    stories: [
      {
        id: "story-me",
        userId: "me",
        imageUrl: "https://example.com/story.jpg",
        caption: "",
        author: { id: "me", name: "Daniel Ameh", avatarUrl: null, initials: "DA" },
      },
    ],
    people: [],
    friendships: [],
    circles: [],
    conversations: [],
    allPeople: [
      { id: "me", name: "Daniel Ameh", avatarUrl: null, initials: "DA" },
      { id: "grace", name: "Grace Ade", avatarUrl: null, initials: "GA" },
    ],
    publicFriendships: [{ requesterId: "me", addresseeId: "grace" }],
    followingIds: [],
    hiddenPostIds: [],
    notifications: [],
    isAdmin: false,
  })),
  loadCommunityAdminStatus: vi.fn(async () => false),
  savePublicProfile: vi.fn(async () => undefined),
  uploadCommunityPicture: vi.fn(async () => "https://example.com/upload.jpg"),
  deleteCommunityPicture: vi.fn(async () => undefined),
}));

import { ProfilePage } from "./ProfilePage";

function renderProfile() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ProfilePage />
    </QueryClientProvider>,
  );
}

describe("ProfilePage public preview", () => {
  it("View as public shows only the outsider profile and exits clearly", async () => {
    renderProfile();
    fireEvent.click(await screen.findByRole("button", { name: /View as public/ }));

    const preview = await screen.findByRole("dialog", { name: "View as public preview" });
    expect(within(preview).getByRole("heading", { name: "Daniel Ameh" })).toBeTruthy();
    expect(within(preview).getByText("Hello mothers")).toBeTruthy();
    expect(within(preview).getByText("Abuja")).toBeTruthy();
    expect(within(preview).getByText("My public post")).toBeTruthy();
    expect(within(preview).getByText("Grace Ade")).toBeTruthy();
    expect(within(preview).getAllByAltText("Daniel Ameh photo").length).toBeGreaterThan(0);
    expect(preview.textContent).not.toContain("Private Full Name");
    expect(preview.textContent).not.toContain("Kano");
    expect(preview.textContent).not.toContain("Pregnant");
    expect(preview.textContent).not.toContain("2027");
    expect(preview.textContent).not.toContain("First baby");

    fireEvent.click(within(preview).getByRole("button", { name: /Back to my profile/ }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "View as public preview" })).toBeNull(),
    );
    expect(screen.getByRole("button", { name: /View as public/ })).toBeTruthy();
  });

  it("normal user does not see Admin panel", async () => {
    renderProfile();
    expect(await screen.findByRole("button", { name: /View as public/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Admin panel/ })).toBeNull();
  });

  it("tap profile picture or camera opens easy picture update", async () => {
    renderProfile();
    fireEvent.click(await screen.findByRole("button", { name: "Update profile picture" }));
    expect(screen.getByRole("dialog", { name: "Update profile picture" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Choose another picture/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Remove picture/ })).toBeTruthy();
  });

  it("phone back closes public preview and stays on own profile", async () => {
    renderProfile();
    fireEvent.click(await screen.findByRole("button", { name: /View as public/ }));
    expect(await screen.findByRole("dialog", { name: "View as public preview" })).toBeTruthy();
    window.history.back();
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "View as public preview" })).toBeNull(),
    );
    expect(screen.getByRole("button", { name: /View as public/ })).toBeTruthy();
  });
});
