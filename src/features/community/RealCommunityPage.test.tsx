import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  actOnCommunityReport: vi.fn(async () => undefined),
  addComment: vi.fn(async () => undefined),
  answerFriendRequest: vi.fn(async () => undefined),
  blockUser: vi.fn(async () => undefined),
  createCircle: vi.fn(async () => ({ id: "circle-new", ready: true })),
  createPost: vi.fn(async () => undefined),
  createSharedPost: vi.fn(async () => undefined),
  createStory: vi.fn(async () => undefined),
  deleteComment: vi.fn(async () => undefined),
  deletePost: vi.fn(async () => undefined),
  editPost: vi.fn(async () => undefined),
  hidePost: vi.fn(async () => undefined),
  initialsFor: vi.fn((name: string) =>
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase(),
  ),
  claimInviteAttribution: vi.fn(async () => "claimed"),
  completeInviteAttribution: vi.fn(async () => null),
  checkUsernameAvailability: vi.fn(async (username: string) =>
    username === "maryamsule" ? "taken" : "available",
  ),
  joinCircle: vi.fn(async () => undefined),
  removePeopleSuggestion: vi.fn(async () => undefined),
  joinCommunity: vi.fn(async () => undefined),
  leaveCircle: vi.fn(async () => undefined),
  loadCommunityReports: vi.fn(async () => [
    {
      id: "report-1",
      reason: "Bad words",
      status: "open",
      createdAt: new Date().toISOString(),
      reporter: { id: "grace", name: "Grace Ade", avatarUrl: null, initials: "GA" },
      reportedUser: { id: "blessing", name: "Blessing E.", avatarUrl: null, initials: "BE" },
      postId: "post-blessing",
      postBody: "Fresh food ideas for little ones.",
      postImageUrl: null,
      commentId: null,
      commentBody: null,
      contentHidden: false,
      reportedUserBlocked: false,
      resolutionNote: null,
    },
  ]),
  loadPublicProfile: vi.fn(async () => ({
    id: "blessing",
    display_name: "Blessing E.",
    username: "blessinge",
    is_verified: false,
    avatar_url: "https://example.com/blessing.jpg",
    bio: "Hello mothers, I love sharing simple food ideas.",
    location: "Abuja",
    community_consent_at: "2026-12-25T00:00:00Z",
  })),
  markConversationRead: vi.fn(async () => undefined),
  markNotificationsRead: vi.fn(async () => undefined),
  removeFriendship: vi.fn(async () => undefined),
  reportContent: vi.fn(async () => undefined),
  sendFriendRequest: vi.fn(async () => undefined),
  savePublicProfile: vi.fn(async () => undefined),
  sendMessage: vi.fn(async () => undefined),
  setCloseFriends: vi.fn(async () => undefined),
  setDefaultAudience: vi.fn(async () => undefined),
  setCommentReaction: vi.fn(async () => undefined),
  setFollowing: vi.fn(async () => undefined),
  setLike: vi.fn(async () => undefined),
  setSavedPost: vi.fn(async () => undefined),
  sharedPostMessage: vi.fn(
    (post: { body: string; imageUrl: string | null }) => `${post.body}\n\n${post.imageUrl}`,
  ),
  startConversation: vi.fn(async () => "conversation-1"),
  unhidePost: vi.fn(async () => undefined),
  uploadCommunityPicture: vi.fn(async () => "https://example.com/upload.jpg"),
  deleteCommunityPicture: vi.fn(async () => undefined),
  hideCirclePost: vi.fn(async () => undefined),
  makeCircleAdmin: vi.fn(async () => undefined),
  markCircleSeen: vi.fn(async () => undefined),
  removeCircleMember: vi.fn(async () => undefined),
  reportCircle: vi.fn(async () => undefined),
  setCircleNotifications: vi.fn(async () => undefined),
  setCirclePinned: vi.fn(async () => undefined),
  updateCircle: vi.fn(async () => undefined),
  SEEDED_CIRCLE_SLUGS: ["mother-support", "daily-help", "ask-mothers"],
  sortJoinedCircles: (
    circles: {
      pinned?: boolean;
      newPostCount?: number;
      latestPostAt?: string | null;
      name: string;
    }[],
  ) =>
    [...circles].sort((a, b) =>
      Boolean(a.pinned) !== Boolean(b.pinned)
        ? a.pinned
          ? -1
          : 1
        : (b.newPostCount ?? 0) - (a.newPostCount ?? 0) ||
          String(b.latestPostAt ?? "").localeCompare(String(a.latestPostAt ?? "")) ||
          a.name.localeCompare(b.name),
    ),
  validateCircleName: (
    name: string,
    circles: { id: string; name: string }[],
    ownCircleId?: string,
    isGlobalAdmin = false,
  ) => {
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (name.trim().length < 2) return "Circle name is too short. Use at least 2 characters.";
    if (
      !isGlobalAdmin &&
      [
        "mamagist",
        "debby",
        "admin",
        "support",
        "mamagistofficial",
        "debbyofficial",
        "officialmamagist",
        "officialdebby",
        "mamagistsupport",
        "askdebby",
      ].includes(key)
    )
      return "That circle name is reserved for Mamagist.";
    if (
      circles.some(
        (circle) =>
          circle.id !== ownCircleId && circle.name.toLowerCase().replace(/[^a-z0-9]+/g, "") === key,
      )
    )
      return "A circle with that name already exists. Please choose another name.";
    return "";
  },
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
}));
vi.mock("./communityApi", () => api);

import { CommunityConsent, RealCommunityPage } from "./RealCommunityPage";
import type { CommunityData } from "./communityApi";

const blessing = {
  id: "blessing",
  name: "Blessing E.",
  username: "blessinge",
  isVerified: false,
  avatarUrl: "https://example.com/blessing.jpg",
  initials: "BE",
};
const grace = {
  id: "grace",
  name: "Grace Ade",
  username: "graceade",
  isVerified: false,
  avatarUrl: null,
  initials: "GA",
};
const me = {
  id: "me",
  name: "Daniel Ameh",
  username: "danielameh",
  isVerified: false,
  avatarUrl: null,
  initials: "DA",
};

const data: CommunityData = {
  mode: "real",
  me: {
    id: "me",
    display_name: "Daniel Ameh",
    username: "danielameh",
    is_verified: false,
    username_changed_at: "2026-12-26T00:00:00Z",
    username_ready: true,
    avatar_url: null,
    bio: null,
    location: null,
    community_consent_at: "2026-12-25T00:00:00Z",
  },
  posts: [
    {
      id: "post-blessing",
      userId: "blessing",
      circleId: null,
      body: "Fresh food ideas for little ones.",
      imageUrl: "https://example.com/food.jpg",
      createdAt: new Date().toISOString(),
      author: blessing,
      likeCount: 2,
      likedByMe: false,
      savedByMe: false,
      audience: "public",
      audienceIncludeIds: [],
      audienceExcludeIds: [],
      comments: [],
    },
    {
      id: "post-me",
      userId: "me",
      circleId: null,
      body: "My first post.",
      imageUrl: null,
      createdAt: new Date().toISOString(),
      author: me,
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
      imageUrl: "https://example.com/my-story.jpg",
      caption: "My story caption",
      author: me,
    },
    {
      id: "story-blessing",
      userId: "blessing",
      imageUrl: "https://example.com/blessing-story.jpg",
      caption: "Blessing story caption",
      author: blessing,
    },
  ],
  people: [blessing],
  friendships: [
    {
      id: "friend-grace",
      requesterId: "me",
      addresseeId: "grace",
      status: "accepted",
      person: grace,
    },
  ],
  circles: [
    {
      id: "circle-1",
      slug: "mother-support",
      name: "Mother Support",
      description: "Help",
      imageUrl: null,
      memberCount: 2,
      joined: true,
    },
  ],
  conversations: [],
  allPeople: [me, blessing, grace],
  publicFriendships: [{ requesterId: "blessing", addresseeId: "grace" }],
  followingIds: ["blessing"],
  hiddenPostIds: [],
  notifications: [],
  isAdmin: false,
  closeFriendIds: [],
  defaultAudience: { audience: "public", includeIds: [], excludeIds: [] },
  isHelper: false,
};

describe("RealCommunityPage", () => {
  it("tapping a mother opens her public profile with actions posts photos and friends", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Open Blessing E. profile" })[0]);
    expect(await screen.findByText(/Hello mothers/)).toBeTruthy();
    expect(screen.getAllByText("Abuja").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Add friend/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Message/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Unfollow/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Report$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Report impersonation" })).toBeTruthy();
    expect(screen.getByText("@blessinge")).toBeTruthy();
    expect(screen.queryByLabelText("Verified official account")).toBeNull();
    expect(screen.getByRole("button", { name: /Block/ })).toBeTruthy();
    expect(screen.getAllByAltText("Blessing E. profile picture")).toHaveLength(1);
    expect(screen.getByText("Grace Ade")).toBeTruthy();
    expect(screen.getByText("Fresh food ideas for little ones.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Add friend/ }));
    expect(api.sendFriendRequest).toHaveBeenCalledWith("me", "blessing");
  });

  it("composer avatar opens own public profile and header has no banner or saved bookmark", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    expect(screen.queryByText(/Real community/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Saved posts" })).toBeNull();
    expect(screen.getByRole("button", { name: "Create Story" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open your story" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Add another story" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open your public profile" }));
    expect((await screen.findAllByRole("heading", { name: "Daniel Ameh" })).length).toBeGreaterThan(
      0,
    );
    expect(screen.getByRole("button", { name: /Edit profile/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Update cover photo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Update profile picture" })).toBeTruthy();
    expect(
      screen
        .getAllByRole("heading", { name: "Daniel Ameh" })
        .some((heading) => heading.className.includes("text-center")),
    ).toBe(true);
    expect(screen.getByRole("button", { name: "photos" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Friends" })).toBeTruthy();
    expect(screen.getByText("My first post.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Add friend/ })).toBeNull();
  });

  it("shows red count badges for requests unread chats and notifications", () => {
    const badgeData: CommunityData = {
      ...data,
      friendships: [
        ...data.friendships,
        {
          id: "request-1",
          requesterId: "blessing",
          addresseeId: "me",
          status: "pending",
          person: blessing,
        },
      ],
      conversations: [
        {
          id: "chat-1",
          person: grace,
          messages: [],
          updatedAt: new Date().toISOString(),
          unreadCount: 3,
        },
      ],
      notifications: [
        {
          id: "note-1",
          kind: "post_like",
          body: "liked your post",
          actor: blessing,
          readAt: null,
          createdAt: new Date().toISOString(),
        },
      ],
    };
    render(
      <RealCommunityPage userId="me" data={badgeData} reload={vi.fn(async () => undefined)} />,
    );
    expect(screen.getByRole("button", { name: "Friends, 1 friend requests" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Chat, 3 unread chats" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Notifications, 1 unread" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Profile" })).toBeNull();
    expect(screen.getByLabelText("1 friend requests").className).toContain("bg-red-600");
    expect(screen.getByLabelText("3 unread chats").className).toContain("bg-red-600");
    expect(screen.getByLabelText("1 unread notifications").className).toContain("bg-red-600");
  });

  it("keeps the Community title and tab row sticky while content scrolls under it", () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    const header = screen.getByTestId("community-sticky-header");
    expect(header.className).toContain("sticky");
    expect(header.className).toContain("top-0");
    expect(header.className).toContain("z-30");
    expect(header.className).toContain("bg-white");
    expect(header.className).toContain("dark:bg-black");
    expect(header.contains(screen.getByRole("heading", { name: "Mamagist" }))).toBe(true);
    expect(header.contains(screen.getByRole("button", { name: "Notifications" }))).toBe(true);
    expect(header.contains(screen.getByRole("button", { name: "Share with mothers..." }))).toBe(
      false,
    );
  });

  it("admin sees no shield or reports entry in Community", () => {
    render(
      <RealCommunityPage
        userId="me"
        data={{ ...data, isAdmin: true }}
        reload={vi.fn(async () => undefined)}
      />,
    );
    expect(screen.queryByRole("button", { name: "Community reports" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Reports" })).toBeNull();
  });

  it("three dot menu hides unfollows and edits own post", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    fireEvent.click(screen.getByRole("button", { name: "More options for Blessing E. post" }));
    expect(screen.getByRole("button", { name: "Share post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hide this post" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Unfollow Blessing E." }).length).toBeGreaterThan(
      0,
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Unfollow Blessing E." })[0]);
    expect(api.setFollowing).toHaveBeenCalledWith("me", "blessing", false);
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("You unfollowed Blessing E."),
    );

    fireEvent.click(screen.getByRole("button", { name: "More options for Blessing E. post" }));
    fireEvent.click(screen.getByRole("button", { name: "Hide this post" }));
    expect(api.hidePost).toHaveBeenCalledWith("me", "post-blessing");
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Post hidden from your feed."),
    );

    fireEvent.click(screen.getByRole("button", { name: "More options for Daniel Ameh post" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit post" }));
    fireEvent.change(screen.getByLabelText("Edit post words"), {
      target: { value: "Edited first post." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(api.editPost).toHaveBeenCalledWith("post-me", "Edited first post.", {
      audience: "public",
      includeIds: [],
      excludeIds: [],
    });
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Post updated."));
  });
});

describe("RealCommunityPage picture and share", () => {
  it("shows full picture, opens viewer and shares to feed circle and friend", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    const picture = screen.getByAltText("Community post picture");
    expect(picture.className).toContain("object-contain");
    expect(picture.className).not.toContain("object-cover");
    fireEvent.click(screen.getByRole("button", { name: "Open Blessing E. post picture" }));
    expect(screen.getByRole("dialog", { name: "Blessing E. post picture viewer" })).toBeTruthy();
    expect(screen.getAllByText("Fresh food ideas for little ones.")).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Close picture viewer" }));

    fireEvent.click(screen.getByRole("button", { name: "Share Blessing E. post" }));
    expect(screen.getByRole("button", { name: "Share to feed" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Share to feed" }));
    expect(api.createSharedPost).toHaveBeenCalledWith(
      "me",
      expect.objectContaining({ id: "post-blessing" }),
      null,
    );
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Post shared to your feed."),
    );

    fireEvent.click(screen.getByRole("button", { name: "Share Blessing E. post" }));
    fireEvent.click(screen.getByRole("button", { name: "Share to a circle" }));
    fireEvent.click(screen.getByRole("button", { name: "Share to Mother Support circle" }));
    expect(api.createSharedPost).toHaveBeenCalledWith(
      "me",
      expect.objectContaining({ id: "post-blessing" }),
      "circle-1",
    );
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Post shared to Mother Support."),
    );

    fireEvent.click(screen.getByRole("button", { name: "Share Blessing E. post" }));
    fireEvent.click(screen.getByRole("button", { name: "Send to a friend" }));
    fireEvent.click(screen.getByRole("button", { name: "Send post to Grace Ade" }));
    expect(api.startConversation).toHaveBeenCalledWith("grace");
    await waitFor(() =>
      expect(api.sendMessage).toHaveBeenCalledWith(
        "me",
        "conversation-1",
        expect.stringContaining("https://example.com/food.jpg"),
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toContain("Post sent to Grace Ade."),
    );
  });
});

describe("RealCommunityPage shared post card", () => {
  it("shows sharer outside, original inside and unavailable original plainly", () => {
    const original = data.posts[0];
    const sharedData: CommunityData = {
      ...data,
      posts: [
        {
          id: "post-shared",
          userId: "grace",
          circleId: null,
          body: "This helped me",
          imageUrl: null,
          createdAt: new Date().toISOString(),
          author: grace,
          likeCount: 2,
          likedByMe: false,
          savedByMe: false,
          audience: "public",
          audienceIncludeIds: [],
          audienceExcludeIds: [],
          comments: [],
          sharedFromPostId: original.id,
          sharedOriginal: original,
        },
        {
          id: "post-shared-gone",
          userId: "grace",
          circleId: null,
          body: "",
          imageUrl: null,
          createdAt: new Date().toISOString(),
          author: grace,
          likeCount: 0,
          likedByMe: false,
          savedByMe: false,
          audience: "public",
          audienceIncludeIds: [],
          audienceExcludeIds: [],
          comments: [],
          sharedOriginalUnavailable: true,
        },
      ],
      sharedOriginals: [original],
    };
    render(
      <RealCommunityPage userId="me" data={sharedData} reload={vi.fn(async () => undefined)} />,
    );
    expect(screen.getByText("This helped me")).toBeTruthy();
    expect(screen.getAllByText("@blessinge").length).toBeGreaterThan(0);
    expect(screen.getByAltText("Original post picture")).toBeTruthy();
    expect(screen.getByText("Post unavailable")).toBeTruthy();
    expect(screen.queryByText(/Shared from/)).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "More options for original post by Blessing E." }),
    );
    expect(screen.getByRole("button", { name: "Report original post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save photo to phone" })).toBeTruthy();
  });
});

describe("RealCommunityPage story and phone back", () => {
  it("tapping own story opens story viewer, not profile, and phone back stays in Community", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    fireEvent.click(screen.getByRole("button", { name: "Open your story" }));
    expect(screen.getByRole("dialog", { name: "Your story viewer" })).toBeTruthy();
    expect(screen.getByAltText("Your story full view")).toBeTruthy();
    expect(screen.getByText("My story caption")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next story" }));
    expect(screen.getByRole("dialog", { name: "Blessing E. story viewer" })).toBeTruthy();
    window.history.back();
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Blessing E. story viewer" })).toBeNull(),
    );
    expect(screen.getByRole("heading", { name: "Mamagist" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open your story" })).toBeTruthy();
  });

  it("phone back closes picture, share, menu and public profile layers one at a time", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Blessing E. post picture" }));
    expect(screen.getByRole("dialog", { name: "Blessing E. post picture viewer" })).toBeTruthy();
    window.history.back();
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Blessing E. post picture viewer" })).toBeNull(),
    );
    expect(screen.getByRole("button", { name: "Share Blessing E. post" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Share Blessing E. post" }));
    expect(screen.getByRole("dialog", { name: "Share Blessing E. post" })).toBeTruthy();
    window.history.back();
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Share Blessing E. post" })).toBeNull(),
    );

    fireEvent.click(screen.getByRole("button", { name: "More options for Blessing E. post" }));
    expect(screen.getByRole("button", { name: "Save post" })).toBeTruthy();
    window.history.back();
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save post" })).toBeNull());

    fireEvent.click(screen.getAllByRole("button", { name: "Open Blessing E. profile" })[0]);
    expect(await screen.findByText(/Hello mothers/)).toBeTruthy();
    window.history.back();
    await waitFor(() => expect(screen.queryByText(/Hello mothers/)).toBeNull());
    expect(screen.getByRole("button", { name: "Open your story" })).toBeTruthy();
  });

  it("swipe down closes the picture viewer as an extra, not the main way", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    fireEvent.click(screen.getByRole("button", { name: "Open Blessing E. post picture" }));
    const area = screen.getByLabelText("Picture zoom area. Pinch or double tap to zoom.");
    for (const [type, clientY] of [
      ["pointerdown", 100],
      ["pointermove", 220],
      ["pointerup", 220],
    ] as const) {
      const event = new MouseEvent(type, { bubbles: true, clientX: 102, clientY });
      Object.defineProperty(event, "pointerId", { value: 1 });
      fireEvent(area, event);
    }
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Blessing E. post picture viewer" })).toBeNull(),
    );
  });
});

describe("RealCommunityPage photo albums and save photo", () => {
  it("post menu and viewer menu save photo to phone beside Save post", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      blob: async () => new Blob(["photo"], { type: "image/jpeg" }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:photo"),
      revokeObjectURL: vi.fn(),
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    fireEvent.click(screen.getByRole("button", { name: "More options for Blessing E. post" }));
    expect(screen.getByRole("button", { name: "Save post" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save photo to phone" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("https://example.com/food.jpg"));
    expect(click).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open Blessing E. post picture" }));
    fireEvent.click(screen.getByRole("button", { name: "Picture options" }));
    expect(screen.getByRole("button", { name: "Save photo to phone" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Make Profile Picture" })).toBeNull();
    click.mockRestore();
  });

  it("public profile photos use albums and pictures open viewer", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Open Blessing E. profile" })[0]);
    await screen.findByText(/Hello mothers/);
    fireEvent.click(screen.getByRole("button", { name: "photos" }));
    expect(screen.getByRole("button", { name: "Open Uploads album, 2 photos" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Open Cover photos album, 0 photos" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Open Profile pictures album, 1 photo" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open Uploads album, 2 photos" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Open Blessing E. photo" })[0]);
    expect(screen.getByRole("dialog", { name: "Blessing E. post picture viewer" })).toBeTruthy();
  });
});

describe("CommunityConsent username joining", () => {
  it("existing joined mother finishes username and keeps picture bio and location", async () => {
    const onJoined = vi.fn(async () => undefined);
    render(
      <CommunityConsent
        userId="me"
        me={{
          id: "me",
          display_name: "Daniel Ameh",
          username: null,
          is_verified: false,
          username_ready: true,
          avatar_url: "https://example.com/me.jpg",
          cover_url: null,
          bio: "Mother",
          location: "Abuja",
          community_consent_at: "2026-12-25T00:00:00Z",
        }}
        onJoined={onJoined}
      />,
    );
    expect(screen.getByRole("heading", { name: "Finish your Community profile" })).toBeTruthy();
    expect(
      screen.getByText(/Your posts, friends, chats, profile picture, bio and location will stay/),
    ).toBeTruthy();
    expect((screen.getByLabelText("Username") as HTMLInputElement).value).toBe("danielameh");
    expect(screen.getByText("Your current picture will stay.")).toBeTruthy();
    const save = screen.getByRole("button", { name: "Save and continue" }) as HTMLButtonElement;
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await waitFor(() =>
      expect(api.joinCommunity).toHaveBeenCalledWith("me", {
        displayName: "Daniel Ameh",
        username: "danielameh",
        avatarUrl: "https://example.com/me.jpg",
        bio: "Mother",
        location: "Abuja",
      }),
    );
    expect(onJoined).toHaveBeenCalled();
  });

  it("new mother must agree, can skip picture bio and location, and sees taken and reserved errors", async () => {
    render(
      <CommunityConsent
        userId="new"
        me={{
          id: "new",
          display_name: null,
          username: null,
          is_verified: false,
          username_ready: true,
          avatar_url: null,
          cover_url: null,
          bio: null,
          location: null,
          community_consent_at: null,
        }}
        onJoined={vi.fn(async () => undefined)}
      />,
    );
    fireEvent.change(screen.getByLabelText("Name other mothers will see"), {
      target: { value: "Maryam Sule" },
    });
    expect((screen.getByLabelText("Username") as HTMLInputElement).value).toBe("maryamsule");
    expect(await screen.findByText("That username is already taken.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "mamagist" } });
    expect(await screen.findByText("That username is reserved for Mamagist.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Username"), { target: { value: "mamaqueen" } });
    fireEvent.click(screen.getByRole("button", { name: "Skip picture" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip bio" }));
    fireEvent.click(screen.getByRole("button", { name: "Skip location" }));
    const join = screen.getByRole("button", { name: "Join Community" }) as HTMLButtonElement;
    expect(join.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox"));
    await waitFor(() => expect(join.disabled).toBe(false));
  });
});

const circleMembers = [
  { person: me, role: "member" as const, joinedAt: "2026-12-26T00:00:00Z" },
  { person: blessing, role: "member" as const, joinedAt: "2026-12-26T00:00:00Z" },
  { person: grace, role: "admin" as const, joinedAt: "2026-12-26T00:00:00Z" },
];
const circleData: CommunityData = {
  ...data,
  posts: [
    ...data.posts,
    {
      id: "post-daily",
      userId: "blessing",
      circleId: "daily-help",
      body: "Daily Help circle post.",
      imageUrl: "https://example.com/daily.jpg",
      createdAt: new Date().toISOString(),
      author: blessing,
      likeCount: 1,
      likedByMe: false,
      savedByMe: false,
      audience: "public",
      audienceIncludeIds: [],
      audienceExcludeIds: [],
      comments: [],
    },
    {
      id: "post-mother",
      userId: "grace",
      circleId: "mother-support",
      body: "Mother Support circle post.",
      imageUrl: null,
      createdAt: new Date().toISOString(),
      author: grace,
      likeCount: 0,
      likedByMe: false,
      savedByMe: false,
      audience: "public",
      audienceIncludeIds: [],
      audienceExcludeIds: [],
      comments: [],
    },
    {
      id: "post-daily-me",
      userId: "me",
      circleId: "daily-help",
      body: "My Daily Help post.",
      imageUrl: null,
      createdAt: new Date().toISOString(),
      author: me,
      likeCount: 0,
      likedByMe: false,
      savedByMe: false,
      audience: "public",
      audienceIncludeIds: [],
      audienceExcludeIds: [],
      comments: [],
    },
  ],
  circles: [
    {
      id: "ask-mothers",
      slug: "ask-mothers",
      name: "Ask Mothers",
      description: "Ask mothers",
      imageUrl: null,
      memberCount: 3,
      joined: true,
      members: circleMembers,
      myRole: "member",
      pinned: true,
      notificationsEnabled: true,
      newPostCount: 0,
      latestPostAt: "2026-12-25T00:00:00Z",
      circlesReady: true,
    },
    {
      id: "daily-help",
      slug: "daily-help",
      name: "Daily Help",
      description: "Practical daily help",
      imageUrl: null,
      memberCount: 3,
      joined: true,
      members: circleMembers,
      myRole: "member",
      pinned: false,
      notificationsEnabled: true,
      newPostCount: 2,
      latestPostAt: new Date().toISOString(),
      circlesReady: true,
    },
    {
      id: "mother-support",
      slug: "mother-support",
      name: "Mother Support",
      description: "Help and encouragement",
      imageUrl: null,
      memberCount: 3,
      joined: false,
      members: circleMembers,
      myRole: null,
      pinned: false,
      notificationsEnabled: true,
      newPostCount: 0,
      circlesReady: true,
    },
  ],
};

describe("RealCommunityPage Circles", () => {
  beforeEach(() => vi.clearAllMocks());
  it("opens Your Circles first with Daily Help, pin order, Posts joined only, Discover and search", () => {
    render(
      <RealCommunityPage userId="me" data={circleData} reload={vi.fn(async () => undefined)} />,
    );
    expect(screen.getByText("Daily Help circle post.")).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Open Daily Help circle" }).length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    expect(screen.getByRole("button", { name: "Your Circles" }).getAttribute("aria-current")).toBe(
      "page",
    );
    const rows = screen
      .getAllByRole("button", { name: /Open .* circle/ })
      .map((button) => button.getAttribute("aria-label"));
    expect(rows).toEqual(["Open Ask Mothers circle", "Open Daily Help circle"]);
    expect(screen.getByText("2 new posts")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Posts" }));
    expect(screen.getByText("Daily Help circle post.")).toBeTruthy();
    expect(screen.queryByText("Mother Support circle post.")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Discover" }));
    expect(screen.getByRole("button", { name: "Join Mother Support circle" })).toBeTruthy();
    expect(screen.queryByText("Daily Help")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Your Circles" }));
    fireEvent.click(screen.getByRole("button", { name: "Search circles" }));
    fireEvent.change(screen.getByLabelText("Search circles by name"), {
      target: { value: "daily" },
    });
    expect(screen.getByRole("button", { name: "Open Daily Help circle" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Open Ask Mothers circle" })).toBeNull();
  });

  it("joining from Discover moves the circle and opens it", async () => {
    const joinedData: CommunityData = {
      ...circleData,
      circles: circleData.circles.map((circle) =>
        circle.id === "mother-support"
          ? { ...circle, joined: true, myRole: "member" as const }
          : circle,
      ),
    };
    const { rerender } = render(
      <RealCommunityPage userId="me" data={circleData} reload={vi.fn(async () => undefined)} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    fireEvent.click(screen.getByRole("button", { name: "Discover" }));
    fireEvent.click(screen.getByRole("button", { name: "Join Mother Support circle" }));
    expect(api.joinCircle).toHaveBeenCalledWith("me", "mother-support");
    rerender(
      <RealCommunityPage userId="me" data={joinedData} reload={vi.fn(async () => undefined)} />,
    );
    expect(await screen.findByRole("button", { name: "Back to Circles" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Mother Support" }).length).toBeGreaterThan(0);
    expect(api.markCircleSeen).toHaveBeenCalledWith("mother-support");
  });

  it("inside circle has tabs, composer posts to circle and phone back returns to Circles", async () => {
    render(
      <RealCommunityPage userId="me" data={circleData} reload={vi.fn(async () => undefined)} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    expect(screen.queryByTestId("community-sticky-header")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Community" })).toBeNull();
    expect(screen.getByRole("button", { name: "Back to Community" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Circles" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open Daily Help circle" }));
    expect(screen.queryByTestId("community-sticky-header")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Community" })).toBeNull();
    expect(screen.getByRole("button", { name: "Back to Circles" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "More options for Daily Help" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Search in this circle" })).toBeTruthy();
    expect(api.markCircleSeen).toHaveBeenCalledWith("daily-help");
    expect(screen.getByText(/Public circle · 3 members/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Invite" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "About" }));
    expect(screen.getByText("Practical daily help")).toBeTruthy();
    expect(screen.getByText(/belongs to Mamagist/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Photos" }));
    expect(screen.getByRole("button", { name: "Open circle photo by Blessing E." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Members" }));
    expect(screen.getByText("@blessinge")).toBeTruthy();
    expect(screen.getByText("Admin")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Remove .* from circle/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Posts" }));
    fireEvent.click(screen.getByRole("button", { name: "Write something..." }));
    expect(screen.getByRole("heading", { name: "Create post" })).toBeTruthy();
    expect(screen.getAllByText("Daily Help").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText("Post words"), { target: { value: "Hello circle" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Post" })[1]);
    await waitFor(() =>
      expect(api.createPost).toHaveBeenCalledWith("me", "Hello circle", null, "daily-help", {
        kind: "post",
        lifeEvent: null,
      }),
    );
    window.history.back();
    await waitFor(() => expect(screen.getByRole("button", { name: "Your Circles" })).toBeTruthy());
    expect(screen.queryByTestId("community-sticky-header")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to Community" }));
    expect(screen.getByTestId("community-sticky-header")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Mamagist" })).toBeTruthy();
  });

  it("three dot menu has exact actions and pin report mute leave work", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <RealCommunityPage userId="me" data={circleData} reload={vi.fn(async () => undefined)} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    fireEvent.click(screen.getByRole("button", { name: "Open Daily Help circle" }));
    fireEvent.click(screen.getByRole("button", { name: "More options for Daily Help" }));
    for (const label of [
      "Manage your content",
      "Pin circle",
      "Share",
      "Report circle",
      "Manage notifications",
      "Leave circle",
    ]) {
      expect(screen.getByRole("button", { name: label })).toBeTruthy();
    }
    fireEvent.click(screen.getByRole("button", { name: "Manage your content" }));
    expect(screen.getAllByText("My Daily Help post.").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Close Manage your content" }));

    fireEvent.click(screen.getByRole("button", { name: "More options for Daily Help" }));
    fireEvent.click(screen.getByRole("button", { name: "Pin circle" }));
    expect(api.setCirclePinned).toHaveBeenCalledWith("daily-help", true);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Pin circle" })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "More options for Daily Help" }));
    fireEvent.click(screen.getByRole("button", { name: "Manage notifications" }));
    fireEvent.click(screen.getByRole("button", { name: "Turn notifications off" }));
    expect(api.setCircleNotifications).toHaveBeenCalledWith("daily-help", false);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Turn notifications off" })).toBeNull(),
    );

    fireEvent.click(screen.getByRole("button", { name: "More options for Daily Help" }));
    fireEvent.click(screen.getByRole("button", { name: "Report circle" }));
    fireEvent.change(screen.getByLabelText("Circle report reason"), {
      target: { value: "Spam in this circle" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect(api.reportCircle).toHaveBeenCalledWith("daily-help", "Spam in this circle");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Send report" })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "More options for Daily Help" }));
    fireEvent.click(screen.getByRole("button", { name: "Leave circle" }));
    expect(window.confirm).toHaveBeenCalledWith("Leave Daily Help?");
    expect(api.leaveCircle).toHaveBeenCalledWith("me", "daily-help");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Discover" }).getAttribute("aria-current")).toBe(
        "page",
      ),
    );
  });

  it("create blocks reserved names and creator joins as admin", async () => {
    const createdData: CommunityData = {
      ...circleData,
      circles: [
        ...circleData.circles,
        {
          id: "circle-new",
          slug: "night-help",
          name: "Night Help",
          description: "Night feeding help",
          imageUrl: null,
          memberCount: 1,
          joined: true,
          createdBy: "me",
          members: [{ person: me, role: "admin" as const, joinedAt: new Date().toISOString() }],
          myRole: "admin" as const,
          pinned: false,
          notificationsEnabled: true,
          newPostCount: 0,
          circlesReady: true,
        },
      ],
    };
    const { rerender } = render(
      <RealCommunityPage userId="me" data={circleData} reload={vi.fn(async () => undefined)} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Create a circle" })[0]);
    fireEvent.change(screen.getByLabelText("Circle name"), { target: { value: "Debby" } });
    fireEvent.click(screen.getByRole("button", { name: "Create circle" }));
    expect(screen.getByText("That circle name is reserved for Mamagist.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Circle name"), { target: { value: "Night Help" } });
    fireEvent.change(screen.getByLabelText("What is this circle for?"), {
      target: { value: "Night feeding help" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create circle" }));
    await waitFor(() =>
      expect(api.createCircle).toHaveBeenCalledWith("me", "Night Help", "Night feeding help", null),
    );
    rerender(
      <RealCommunityPage userId="me" data={createdData} reload={vi.fn(async () => undefined)} />,
    );
    expect((await screen.findAllByRole("heading", { name: "Night Help" })).length).toBeGreaterThan(
      0,
    );
    fireEvent.click(screen.getByRole("button", { name: "Members" }));
    expect(screen.getByText("Admin")).toBeTruthy();
  });

  it("sole admin cannot leave and circle admin can make admin or remove normal member", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const adminData: CommunityData = {
      ...circleData,
      circles: circleData.circles.map((circle) =>
        circle.id === "daily-help"
          ? {
              ...circle,
              slug: "night-help",
              name: "Night Help",
              createdBy: "me",
              myRole: "admin" as const,
              members: [
                { person: me, role: "admin" as const, joinedAt: null },
                { person: blessing, role: "member" as const, joinedAt: null },
                { person: grace, role: "member" as const, joinedAt: null },
              ],
            }
          : circle,
      ),
    };
    render(
      <RealCommunityPage userId="me" data={adminData} reload={vi.fn(async () => undefined)} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    fireEvent.click(screen.getByRole("button", { name: "Open Night Help circle" }));
    fireEvent.click(screen.getByRole("button", { name: "More options for Night Help" }));
    fireEvent.click(screen.getByRole("button", { name: "Leave circle" }));
    expect(screen.getByText(/only admin/)).toBeTruthy();
    expect(api.leaveCircle).not.toHaveBeenCalledWith("me", "daily-help");
    expect(screen.getByRole("button", { name: "Make Blessing E. admin" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Make Blessing E. admin" }));
    expect(api.makeCircleAdmin).toHaveBeenCalledWith("daily-help", "blessing");
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("circle admin"));
    fireEvent.click(screen.getByRole("button", { name: "Remove Grace Ade from circle" }));
    expect(api.removeCircleMember).toHaveBeenCalledWith("daily-help", "grace");
  });
});

describe("RealCommunityPage refresh location", () => {
  beforeEach(() => vi.clearAllMocks());

  it("refresh inside a circle stays in same circle and inner tab", () => {
    render(
      <RealCommunityPage
        userId="me"
        data={circleData}
        reload={vi.fn(async () => undefined)}
        location={{ tab: "circles", circles: "yours", circle: "daily-help", circleTab: "members" }}
        onLocationChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Back to Circles" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Members" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.queryByTestId("community-sticky-header")).toBeNull();
  });

  it("refresh Circles Discover stays on Discover", () => {
    render(
      <RealCommunityPage
        userId="me"
        data={circleData}
        reload={vi.fn(async () => undefined)}
        location={{ tab: "circles", circles: "discover" }}
        onLocationChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Discover" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByText("Mother Support")).toBeTruthy();
  });

  it("refresh open chat and public profile stays there", async () => {
    const chatData: CommunityData = {
      ...data,
      conversations: [
        {
          id: "chat-1",
          person: grace,
          messages: [
            {
              id: "message-1",
              conversationId: "chat-1",
              senderId: "grace",
              body: "Hello from Grace",
              createdAt: new Date().toISOString(),
            },
          ],
          updatedAt: new Date().toISOString(),
          unreadCount: 0,
        },
      ],
    };
    const { unmount } = render(
      <RealCommunityPage
        userId="me"
        data={chatData}
        reload={vi.fn(async () => undefined)}
        location={{ tab: "chat", chat: "chat-1" }}
        onLocationChange={vi.fn()}
      />,
    );
    expect(screen.getByText("Hello from Grace")).toBeTruthy();
    unmount();
    render(
      <RealCommunityPage
        userId="me"
        data={data}
        reload={vi.fn(async () => undefined)}
        location={{ tab: "friends", person: "blessing" }}
        onLocationChange={vi.fn()}
      />,
    );
    expect(await screen.findByText(/Hello mothers/)).toBeTruthy();
  });

  it("invalid chat falls back to Chat list and invalid circle falls back inside Circles", async () => {
    const onLocationChange = vi.fn();
    const { unmount } = render(
      <RealCommunityPage
        userId="me"
        data={data}
        reload={vi.fn(async () => undefined)}
        location={{ tab: "chat", chat: "missing-chat" }}
        onLocationChange={onLocationChange}
      />,
    );
    await waitFor(() =>
      expect(onLocationChange).toHaveBeenCalledWith({ tab: "chat", chat: undefined }, true),
    );
    expect(screen.getByRole("heading", { name: "Chats" })).toBeTruthy();
    unmount();
    render(
      <RealCommunityPage
        userId="me"
        data={circleData}
        reload={vi.fn(async () => undefined)}
        location={{ tab: "circles", circles: "yours", circle: "missing-circle" }}
        onLocationChange={onLocationChange}
      />,
    );
    await waitFor(() =>
      expect(onLocationChange).toHaveBeenCalledWith(
        { tab: "circles", circles: "yours", circle: undefined, circleTab: undefined },
        true,
      ),
    );
    expect(screen.getByRole("heading", { name: "Circles" })).toBeTruthy();
  });
});
