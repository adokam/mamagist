import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  actOnCommunityReport: vi.fn(async () => undefined),
  addComment: vi.fn(async () => undefined),
  answerFriendRequest: vi.fn(async () => undefined),
  blockUser: vi.fn(async () => undefined),
  createCircle: vi.fn(async () => undefined),
  createPost: vi.fn(async () => undefined),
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
  checkUsernameAvailability: vi.fn(async (username: string) => username === "maryamsule" ? "taken" : "available"),
  joinCircle: vi.fn(async () => undefined),
  joinCommunity: vi.fn(async () => undefined),
  leaveCircle: vi.fn(async () => undefined),
  loadCommunityReports: vi.fn(async () => [{
    id: "report-1", reason: "Bad words", status: "open", createdAt: new Date().toISOString(),
    reporter: { id: "grace", name: "Grace Ade", avatarUrl: null, initials: "GA" },
    reportedUser: { id: "blessing", name: "Blessing E.", avatarUrl: null, initials: "BE" },
    postId: "post-blessing", postBody: "Fresh food ideas for little ones.", postImageUrl: null,
    commentId: null, commentBody: null, contentHidden: false, reportedUserBlocked: false, resolutionNote: null,
  }]),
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
  setCommentReaction: vi.fn(async () => undefined),
  setFollowing: vi.fn(async () => undefined),
  setLike: vi.fn(async () => undefined),
  setSavedPost: vi.fn(async () => undefined),
  sharedPostBody: vi.fn((post: { body: string; author: { name: string } }) => `Shared from ${post.author.name}\n\n${post.body}`),
  sharedPostMessage: vi.fn((post: { body: string; author: { name: string }; imageUrl: string | null }) => `Shared from ${post.author.name}\n\n${post.body}\n\n${post.imageUrl}`),
  startConversation: vi.fn(async () => "conversation-1"),
  unhidePost: vi.fn(async () => undefined),
  uploadCommunityPicture: vi.fn(async () => "https://example.com/upload.jpg"),
  deleteCommunityPicture: vi.fn(async () => undefined),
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
  friendships: [{ id: "friend-grace", requesterId: "me", addresseeId: "grace", status: "accepted", person: grace }],
  circles: [{ id: "circle-1", slug: "mother-support", name: "Mother Support", description: "Help", imageUrl: null, memberCount: 2, joined: true }],
  conversations: [],
  allPeople: [me, blessing, grace],
  publicFriendships: [{ requesterId: "blessing", addresseeId: "grace" }],
  followingIds: ["blessing"],
  hiddenPostIds: [],
  notifications: [],
  isAdmin: false,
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
    expect((await screen.findAllByRole("heading", { name: "Daniel Ameh" })).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Edit profile/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Update cover photo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Update profile picture" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { name: "Daniel Ameh" }).some((heading) => heading.className.includes("text-center"))).toBe(true);
    expect(screen.getByRole("button", { name: "photos" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Friends" })).toBeTruthy();
    expect(screen.getByText("My first post.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Add friend/ })).toBeNull();
  });

  it("shows red count badges for requests unread chats and notifications", () => {
    const badgeData: CommunityData = {
      ...data,
      friendships: [...data.friendships, { id: "request-1", requesterId: "blessing", addresseeId: "me", status: "pending", person: blessing }],
      conversations: [{ id: "chat-1", person: grace, messages: [], updatedAt: new Date().toISOString(), unreadCount: 3 }],
      notifications: [{ id: "note-1", kind: "post_like", body: "liked your post", actor: blessing, readAt: null, createdAt: new Date().toISOString() }],
    };
    render(<RealCommunityPage userId="me" data={badgeData} reload={vi.fn(async () => undefined)} />);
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
    expect(header.contains(screen.getByRole("button", { name: "Share with mothers..." }))).toBe(false);
  });

  it("admin sees no shield or reports entry in Community", () => {
    render(<RealCommunityPage userId="me" data={{ ...data, isAdmin: true }} reload={vi.fn(async () => undefined)} />);
    expect(screen.queryByRole("button", { name: "Community reports" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Reports" })).toBeNull();
  });

  it("three dot menu hides unfollows and edits own post", async () => {
    render(<RealCommunityPage userId="me" data={data} reload={vi.fn(async () => undefined)} />);
    fireEvent.click(screen.getByRole("button", { name: "More options for Blessing E. post" }));
    expect(screen.getByRole("button", { name: "Share post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hide this post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unfollow Blessing E." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Unfollow Blessing E." }));
    expect(api.setFollowing).toHaveBeenCalledWith("me", "blessing", false);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("You unfollowed Blessing E."));

    fireEvent.click(screen.getByRole("button", { name: "More options for Blessing E. post" }));
    fireEvent.click(screen.getByRole("button", { name: "Hide this post" }));
    expect(api.hidePost).toHaveBeenCalledWith("me", "post-blessing");
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Post hidden from your feed."));

    fireEvent.click(screen.getByRole("button", { name: "More options for Daniel Ameh post" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit post" }));
    fireEvent.change(screen.getByLabelText("Edit post words"), {
      target: { value: "Edited first post." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(api.editPost).toHaveBeenCalledWith("post-me", "Edited first post.");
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
    expect(api.createPost).toHaveBeenCalledWith("me", "Shared from Blessing E.\n\nFresh food ideas for little ones.", "https://example.com/food.jpg", null);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Post shared to your feed."));

    fireEvent.click(screen.getByRole("button", { name: "Share Blessing E. post" }));
    fireEvent.click(screen.getByRole("button", { name: "Share to a circle" }));
    fireEvent.click(screen.getByRole("button", { name: "Share to Mother Support circle" }));
    expect(api.createPost).toHaveBeenCalledWith("me", "Shared from Blessing E.\n\nFresh food ideas for little ones.", "https://example.com/food.jpg", "circle-1");
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Post shared to Mother Support."));

    fireEvent.click(screen.getByRole("button", { name: "Share Blessing E. post" }));
    fireEvent.click(screen.getByRole("button", { name: "Send to a friend" }));
    fireEvent.click(screen.getByRole("button", { name: "Send post to Grace Ade" }));
    expect(api.startConversation).toHaveBeenCalledWith("grace");
    await waitFor(() => expect(api.sendMessage).toHaveBeenCalledWith("me", "conversation-1", expect.stringContaining("https://example.com/food.jpg")));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Post sent to Grace Ade."));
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
    const fetchMock = vi.fn(async () => ({ ok: true, blob: async () => new Blob(["photo"], { type: "image/jpeg" }) }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("URL", { ...URL, createObjectURL: vi.fn(() => "blob:photo"), revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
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
    expect(screen.getByRole("button", { name: "Open Profile pictures album, 1 photo" })).toBeTruthy();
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
    expect(screen.getByText(/Your posts, friends, chats, profile picture, bio and location will stay/)).toBeTruthy();
    expect((screen.getByLabelText("Username") as HTMLInputElement).value).toBe("danielameh");
    expect(screen.getByText("Your current picture will stay.")).toBeTruthy();
    const save = screen.getByRole("button", { name: "Save and continue" }) as HTMLButtonElement;
    await waitFor(() => expect(save.disabled).toBe(false));
    fireEvent.click(save);
    await waitFor(() => expect(api.joinCommunity).toHaveBeenCalledWith("me", {
      displayName: "Daniel Ameh",
      username: "danielameh",
      avatarUrl: "https://example.com/me.jpg",
      bio: "Mother",
      location: "Abuja",
    }));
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
