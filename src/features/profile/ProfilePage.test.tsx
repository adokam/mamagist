import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    search: _search,
    ...props
  }: {
    children: ReactNode;
    to: string;
    search?: unknown;
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
  useSearch: () => ({}),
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
  checkUsernameAvailability: vi.fn(async () => "available"),
  loadOwnPublicProfile: vi.fn(async () => ({
    id: "me",
    display_name: "Daniel Ameh",
    username: "danielameh",
    is_verified: false,
    username_changed_at: new Date().toISOString(),
    username_ready: true,
    avatar_url: "https://example.com/me.jpg",
    cover_url: "https://example.com/cover.jpg",
    bio: "Mother",
    location: "Abuja",
    community_consent_at: "2026-12-25T00:00:00Z",
  })),
  loadCommunity: vi.fn(async () => ({
    mode: "real",
    me: {
      id: "me",
      display_name: "Daniel Ameh",
      username: "danielameh",
      is_verified: false,
      username_ready: true,
      avatar_url: "https://example.com/me.jpg",
      bio: "Mother",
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
        author: {
          id: "me",
          name: "Daniel Ameh",
          username: "danielameh",
          isVerified: false,
          avatarUrl: null,
          initials: "DA",
        },
        likeCount: 0,
        likedByMe: false,
        savedByMe: false,
        audience: "public",
        audienceIncludeIds: [],
        audienceExcludeIds: [],
        comments: [],
      },
    ],
    stories: [
      {
        id: "story-me",
        userId: "me",
        imageUrl: "https://example.com/story.jpg",
        caption: "",
        author: {
          id: "me",
          name: "Daniel Ameh",
          username: "danielameh",
          isVerified: false,
          avatarUrl: null,
          initials: "DA",
        },
      },
    ],
    people: [],
    friendships: [],
    circles: [],
    conversations: [],
    allPeople: [
      {
        id: "me",
        name: "Daniel Ameh",
        username: "danielameh",
        isVerified: false,
        avatarUrl: null,
        initials: "DA",
      },
      {
        id: "grace",
        name: "Grace Ade",
        username: "graceade",
        isVerified: false,
        avatarUrl: null,
        initials: "GA",
      },
    ],
    publicFriendships: [{ requesterId: "me", addresseeId: "grace" }],
    followingIds: ["grace"],
    follows: [
      { followerId: "grace", followingId: "me" },
      { followerId: "me", followingId: "grace" },
    ],
    hiddenPostIds: [],
    notifications: [],
    isAdmin: false,
    closeFriendIds: [],
    defaultAudience: { audience: "public", includeIds: [], excludeIds: [] },
    isHelper: false,
  })),
  cacheCommunityForSession: vi.fn(),
  communityQueryKey: (userId: string) => ["community", userId],
  readCommunitySessionCache: vi.fn(() => undefined),
  loadCommunityAdminStatus: vi.fn(async () => false),
  deletePost: vi.fn(async () => undefined),
  setCloseFriends: vi.fn(async () => undefined),
  setDefaultAudience: vi.fn(async () => undefined),
  editPost: vi.fn(async () => undefined),
  setLike: vi.fn(async () => undefined),
  setSavedPost: vi.fn(async () => undefined),
  sharedPostMessage: vi.fn(() => "Shared post"),
  savePublicProfile: vi.fn(async () => undefined),
  createPost: vi.fn(async () => undefined),
  createStory: vi.fn(async () => undefined),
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
  async function openMenu() {
    fireEvent.click(await screen.findByRole("button", { name: "Profile menu" }));
    return screen.getByRole("dialog", { name: "Profile menu" });
  }

  it("main profile is Facebook style and private details stay in menu", async () => {
    renderProfile();
    expect((await screen.findAllByRole("heading", { name: "Daniel Ameh" })).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByText("Mother").closest("p")?.className).toContain("text-center");
    expect(screen.getByText("@danielameh")).toBeTruthy();
    expect(screen.queryByLabelText("Verified official account")).toBeNull();
    expect(
      screen
        .getAllByRole("heading", { name: "Daniel Ameh" })
        .some((heading) => heading.className.includes("text-center")),
    ).toBe(true);
    expect(screen.getByText("Mother").closest("p")?.className).toContain("text-center");
    expect(screen.getByRole("button", { name: "Update cover photo" }).className).toContain("h-10");
    expect(screen.queryByRole("button", { name: /Remove cover/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Change cover/ })).toBeNull();
    expect(document.body.textContent).toContain("1 friends");
    expect(document.body.textContent).toContain("1 followers");
    expect(document.body.textContent).toContain("1 following");
    expect(document.body.textContent).toContain("1 posts");
    expect(screen.getByRole("button", { name: "Edit profile" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add to story" })).toBeTruthy();
    const postsHeading = screen.getByRole("heading", { name: "Posts" });
    const composerButton = screen.getByRole("button", { name: /Post a status update/ });
    expect(
      postsHeading.compareDocumentPosition(composerButton) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(postsHeading.className).toContain("px-4");
    expect(composerButton.closest("div")?.parentElement?.parentElement?.className).toContain(
      "px-4",
    );
    expect(screen.getByRole("button", { name: "Photo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Story" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Life event" })).toBeTruthy();
    expect(document.body.textContent).not.toContain("Pregnant");
    expect(document.body.textContent).not.toContain("Kano");
    expect(document.body.textContent).not.toContain("First baby");
    const menu = await openMenu();
    expect(within(menu).getByRole("button", { name: /View as public/ })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: /Close Friends/ })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: /Saved posts/ })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: /My pregnancy details/ })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: /Settings/ })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: /Privacy policy/ })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: /Terms of use/ })).toBeTruthy();
    expect(within(menu).getByRole("button", { name: /Log out/ })).toBeTruthy();
    fireEvent.click(within(menu).getByRole("button", { name: /My pregnancy details/ }));
    expect(await screen.findByRole("heading", { name: "My pregnancy details" })).toBeTruthy();
    expect(screen.getByText("Pregnant")).toBeTruthy();
    expect(screen.getByText("Kano")).toBeTruthy();
    expect(screen.getByText("First baby")).toBeTruthy();
  });

  it("View as public shows only the outsider profile and exits clearly", async () => {
    renderProfile();
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole("button", { name: /View as public/ }));
    expect(
      await screen.findByText("This content on your profile is public to joined mothers."),
    ).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Daniel Ameh" }).length).toBeGreaterThan(0);
    expect(screen.getByText("Mother")).toBeTruthy();
    expect(screen.getAllByText("Abuja").length).toBeGreaterThan(0);
    expect(screen.getByText("My public post")).toBeTruthy();
    expect(screen.getByText("Grace Ade")).toBeTruthy();
    expect((screen.getByRole("button", { name: /Add friend/ }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect((screen.getByRole("button", { name: /Follow/ }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(document.body.textContent).not.toContain("Private Full Name");
    expect(document.body.textContent).not.toContain("Kano");
    expect(document.body.textContent).not.toContain("Pregnant");
    expect(document.body.textContent).not.toContain("First baby");
    fireEvent.click(screen.getByRole("button", { name: "Exit" }));
    await waitFor(() =>
      expect(
        screen.queryByText("This content on your profile is public to joined mothers."),
      ).toBeNull(),
    );
    expect(screen.getByRole("button", { name: "Profile menu" })).toBeTruthy();
  });

  it("normal user does not see Admin panel", async () => {
    renderProfile();
    const menu = await openMenu();
    expect(within(menu).queryByRole("button", { name: /Admin panel/ })).toBeNull();
  });

  it("tap profile picture or camera opens easy picture update", async () => {
    renderProfile();
    fireEvent.click(await screen.findByRole("button", { name: "Update profile picture" }));
    expect(screen.getByRole("dialog", { name: "Update profile picture" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /View profile picture/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Change profile picture/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Remove profile picture/ })).toBeTruthy();
  });

  it("own profile has photo albums, Post Photos and Save photo in post menu", async () => {
    renderProfile();
    await screen.findAllByRole("heading", { name: "Daniel Ameh" });
    fireEvent.click(screen.getByRole("button", { name: "More options for Daniel Ameh post" }));
    expect(screen.getByRole("button", { name: "Save post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save photo to phone" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "photos" }));
    expect(screen.getByRole("button", { name: "Post Photos" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open Uploads album, 2 photos" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open Cover photos album, 1 photo" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Open Profile pictures album, 1 photo" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open Cover photos album, 1 photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Open Daniel Ameh photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Picture options" }));
    expect(screen.getByRole("button", { name: "Make Profile Picture" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Make cover photo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save photo to phone" })).toBeTruthy();
  });

  it("phone back closes public preview and stays on own profile", async () => {
    renderProfile();
    const menu = await openMenu();
    fireEvent.click(within(menu).getByRole("button", { name: /View as public/ }));
    expect(
      await screen.findByText("This content on your profile is public to joined mothers."),
    ).toBeTruthy();
    window.history.back();
    await waitFor(() =>
      expect(
        screen.queryByText("This content on your profile is public to joined mothers."),
      ).toBeNull(),
    );
    expect(screen.getByRole("button", { name: "Profile menu" })).toBeTruthy();
  });
});

describe("ProfilePage username edit", () => {
  it("shows username locked for 30 days with next change date", async () => {
    renderProfile();
    fireEvent.click(await screen.findByRole("button", { name: "Edit profile" }));
    const username = (await screen.findByLabelText("Username")) as HTMLInputElement;
    expect(username.value).toBe("danielameh");
    expect(username.disabled).toBe(true);
    expect(screen.getByText(/Username can be changed once every 30 days/)).toBeTruthy();
    expect(screen.getByText(/Your username is locked until/)).toBeTruthy();
  });
});
