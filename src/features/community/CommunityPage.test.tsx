import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render as rtlRender, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.setConfig({ testTimeout: 15000 });
const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  useSearch: () => ({}),
}));
vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({ user: { id: "user-1" }, loading: false }),
}));
vi.mock("./communityApi", () => ({
  cacheCommunityForSession: vi.fn(),
  communityQueryKey: (userId: string) => ["community", userId],
  loadCommunity: vi.fn(async () => ({ mode: "demo", reason: "missing-backend" })),
  readCommunitySessionCache: vi.fn(() => undefined),
  validateCircleName: (
    name: string,
    circles: { id: string; name: string }[],
    ownCircleId?: string,
  ) => {
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "");
    if (["mamagist", "debby", "admin", "support"].includes(key))
      return "That circle name is reserved for Mamagist.";
    if (
      circles.some(
        (circle) =>
          circle.id !== ownCircleId && circle.name.toLowerCase().replace(/[^a-z0-9]+/g, "") === key,
      )
    )
      return "A circle with that name already exists. Please choose another name.";
    return name.trim().length < 2 ? "Circle name is too short. Use at least 2 characters." : "";
  },
}));

function render(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return rtlRender(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

import { CommunityPage } from "./CommunityPage";

async function joinDemoCommunity() {
  expect(await screen.findByRole("heading", { name: "Join Mamagist Community" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Name other mothers will see"), {
    target: { value: "Maryam Test" },
  });
  expect((screen.getByLabelText("Username") as HTMLInputElement).value).toBe("maryamtest");
  fireEvent.click(screen.getByRole("button", { name: "Skip picture" }));
  fireEvent.click(screen.getByRole("button", { name: "Skip bio" }));
  fireEvent.click(screen.getByRole("button", { name: "Skip location" }));
  fireEvent.click(screen.getByRole("checkbox"));
  const join = screen.getByRole("button", { name: "Join Community" }) as HTMLButtonElement;
  await waitFor(() => expect(join.disabled).toBe(false), { timeout: 5000 });
  fireEvent.click(join);
  expect(await screen.findByRole("heading", { name: "Mamagist" }, { timeout: 5000 })).toBeTruthy();
}

describe("CommunityPage demo fallback", () => {
  beforeEach(() => {
    navigate.mockClear();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:demo-picture"),
      revokeObjectURL: vi.fn(),
    });
  });

  it("shows the approved feed with clear demo labels", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    expect(await screen.findByRole("heading", { name: "Mamagist" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Share with mothers..." })).toBeTruthy();
    expect(screen.getByText("Create Story")).toBeTruthy();
    expect(screen.getByLabelText("Stories, scroll right for more")).toBeTruthy();
    expect(screen.getByText("Chiamaka")).toBeTruthy();
    expect(screen.getAllByLabelText("Verified official account").length).toBeGreaterThan(0);
    expect(screen.queryByText("@chiamakao")).toBeNull();
    expect(screen.getByText("Zainab")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
    expect(screen.getByText(/Sample stories for design testing/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Friend Requests" })).toBeTruthy();
    expect(screen.queryByText(/Couples Game/)).toBeNull();
    expect(screen.queryByText("Updates")).toBeNull();
  });

  it("keeps the demo Community title and tab row sticky while content scrolls under it", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    const header = screen.getByTestId("community-sticky-header");
    expect(header.className).toContain("sticky");
    expect(header.className).toContain("top-0");
    expect(header.className).toContain("z-30");
    expect(header.className).toContain("bg-white");
    expect(header.className).toContain("dark:bg-black");
    expect(header.contains(screen.getByRole("button", { name: "Notifications" }))).toBe(true);
    expect(header.contains(screen.getByRole("button", { name: "Share with mothers..." }))).toBe(
      false,
    );
  });

  it("shows mock friend requests and people you may know", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "Friends, 2 unread" }));
    expect(screen.getByRole("heading", { name: "Friend Requests" })).toBeTruthy();
    expect(screen.getByText("Nneka James")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "People you may know" })).toBeTruthy();
    expect(screen.getByText("Mariam Sule")).toBeTruthy();
    expect(screen.getByText("@mariamsule")).toBeTruthy();
    expect(screen.getByText("Grace Ade")).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText("Search name or @username"), {
      target: { value: "@mamagist" },
    });
    expect(screen.getByRole("heading", { name: "Search results" })).toBeTruthy();
    expect(screen.getByText("@mamagist")).toBeTruthy();
    expect(
      screen.queryByText(/Week 18|Breastfeeding|Mom of|First-time mom|Kano|Ibadan/),
    ).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Accept" })[0]);
    expect(screen.queryByText("Nneka James")).toBeNull();
  });

  it("previews a chosen post picture locally and posts it as demo only", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    const file = new File(["picture"], "mother.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose post picture"), {
      target: { files: [file] },
    });
    expect(screen.getByAltText("Your chosen post picture preview")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Create post" })).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Post words"), {
      target: { value: "My first demo post" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Post" })[1]);
    expect(screen.getAllByText("My first demo post").length).toBeGreaterThan(0);
    expect(screen.getByAltText("Demo post picture preview")).toBeTruthy();
    expect(screen.getByText(/Nothing was uploaded/)).toBeTruthy();
  });

  it("previews chosen profile, story and circle pictures locally", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    const file = new File(["picture"], "mother.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose story picture"), {
      target: { files: [file] },
    });
    expect(screen.getByAltText("Your chosen story picture preview")).toBeTruthy();
    expect(screen.getByText("Your Story")).toBeTruthy();

    expect(screen.queryByLabelText("Profile picture file")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    fireEvent.click(screen.getByRole("button", { name: "Open Daily Help circle" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose Daily Help circle picture" }));
    fireEvent.change(screen.getByLabelText("Choose circle picture"), {
      target: { files: [file] },
    });
    expect(screen.getByAltText("Daily Help circle picture preview")).toBeTruthy();
  });
});

describe("CommunityPage tabs", () => {
  it("opens friends, circles and a demo chat conversation", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    expect(screen.getByRole("heading", { name: "Circles" })).toBeTruthy();
    expect(screen.queryByTestId("community-sticky-header")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to Community" }));
    fireEvent.click(screen.getByRole("button", { name: "Chat, 5 unread" }));
    fireEvent.click(screen.getByRole("button", { name: "Open chat with Chiamaka O." }));
    expect(screen.getByLabelText("Conversation with Chiamaka O.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Message Chiamaka O."), {
      target: { value: "Hello mama" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send demo message" }));
    expect(screen.getByText("Hello mama")).toBeTruthy();
    expect(screen.getByText(/Nothing was sent/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to chats" }));
    expect(screen.getByRole("heading", { name: "Chats" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(screen.getByRole("button", { name: "Share with mothers..." })).toBeTruthy();
  });

  it("three dot menu saves a demo post into Saved posts", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(
      screen.getAllByRole("button", { name: "More options for Chiamaka O. post" })[0],
    );
    expect(screen.getByRole("button", { name: "Save post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Share post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hide this post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Follow Chiamaka O." })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Report" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Block Chiamaka O." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));
    expect(screen.queryByRole("button", { name: "Saved posts" })).toBeNull();
    expect(screen.getByText(/Find Saved posts on your Profile/)).toBeTruthy();
    expect(screen.getByText(/Any tips for soothing/)).toBeTruthy();
    expect(screen.queryByText(/Mom of|First-time mom/)).toBeNull();
  });

  it("tapping Blessing opens her demo profile with add friend actions", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getAllByRole("button", { name: "Open Blessing E. profile" })[0]);
    expect(screen.getAllByRole("heading", { name: "Blessing E." }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Add friend/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Message/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Follow/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Report$/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Report impersonation" })).toBeTruthy();
    expect(screen.getByText("@blessinge")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Block/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "photos" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Friends" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Posts" })).toBeTruthy();
    expect(screen.getByText(/What is your go-to food/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Add friend/ }));
    expect(screen.getByText(/Friend request sent to Blessing E. in demo/)).toBeTruthy();
  });

  it("hide and unfollow work in the demo three dot menu", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(
      screen.getAllByRole("button", { name: "More options for Aisha Bello post" })[1],
    );
    fireEvent.click(screen.getByRole("button", { name: "Follow Aisha Bello" }));
    fireEvent.click(
      screen.getAllByRole("button", { name: "More options for Aisha Bello post" })[1],
    );
    expect(screen.getByRole("button", { name: "Unfollow Aisha Bello" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hide this post" }));
    expect(screen.queryByText(/My check-up went well/)).toBeNull();
  });

  it("own demo post can be edited from the three dot menu", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "Share with mothers..." }));
    fireEvent.change(screen.getByLabelText("Post words"), {
      target: { value: "First words" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Post" })[1]);
    fireEvent.click(screen.getByRole("button", { name: "More options for Maryam Test post" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit post" }));
    fireEvent.change(screen.getByLabelText("Edit post words"), {
      target: { value: "Edited words" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Edited words")).toBeTruthy();
  });

  it("demo comments open as sheet with replies and reactions", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: /3 Comment/ }));
    expect(screen.getByRole("dialog", { name: "Comments on Chiamaka O. post" })).toBeTruthy();
    expect(screen.getByText("Most relevant")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reply to Aisha Bello" }));
    expect(screen.getByRole("dialog", { name: "Replies" })).toBeTruthy();
    expect((screen.getByLabelText("Write a reply") as HTMLInputElement).value).toBe("Aisha Bello ");
    fireEvent.change(screen.getByLabelText("Write a reply"), {
      target: { value: "Aisha Bello thank you" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
    expect(screen.getByText("Aisha Bello thank you")).toBeTruthy();
  });

  it("top row uses Notifications instead of Profile", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    expect(screen.queryByRole("button", { name: "Profile" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(screen.getByRole("heading", { name: "Notifications" })).toBeTruthy();
    expect(navigate).not.toHaveBeenCalledWith({ to: "/profile" });
  });
});

describe("CommunityPage demo picture and share", () => {
  it("opens full picture viewer and share sheet choices", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    const file = new File(["picture"], "mother.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose post picture"), { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText("Post words"), {
      target: { value: "Full picture post" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Post" })[1]);
    const picture = screen.getByAltText("Demo post picture preview");
    expect(picture.className).toContain("object-contain");
    fireEvent.click(screen.getByRole("button", { name: "Open Maryam Test post picture" }));
    expect(screen.getByRole("dialog", { name: "Maryam Test post picture viewer" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close picture viewer" }));
    fireEvent.click(screen.getByRole("button", { name: "Share Maryam Test post" }));
    expect(screen.getByRole("button", { name: "Share to feed" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Share to a circle" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send to a friend" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Share outside Mamagist" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Share to a circle" }));
    fireEvent.click(screen.getByRole("button", { name: "Share to Mother Support circle" }));
    expect(screen.getByRole("status").textContent).toContain("Post shared to Mother Support");
  });
});

describe("CommunityPage demo story and phone back", () => {
  it("own demo story opens viewer and phone back returns to Community feed", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    const file = new File(["picture"], "story.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose story picture"), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Open your story" }));
    expect(screen.getByRole("dialog", { name: "Your story viewer" })).toBeTruthy();
    window.history.back();
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Your story viewer" })).toBeNull(),
    );
    expect(screen.getByRole("button", { name: "Open your story" })).toBeTruthy();
  });
});

describe("CommunityPage demo Circles", () => {
  it("mirrors Your Circles Posts Discover inside circle menu and create locally", async () => {
    render(<CommunityPage />);
    await joinDemoCommunity();
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    expect(screen.getByRole("button", { name: "Your Circles" }).getAttribute("aria-current")).toBe(
      "page",
    );
    expect(screen.getByRole("button", { name: "Open Daily Help circle" })).toBeTruthy();
    expect(screen.getByText("2 new posts")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Join Daily Help circle" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Posts" }));
    expect(screen.getAllByText(/Daily Help demo post/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Mother Support demo post/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Discover" }));
    expect(screen.getByRole("button", { name: "Join Mother Support circle" })).toBeTruthy();
    expect(screen.queryByText("Daily Help")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Your Circles" }));
    expect(screen.queryByTestId("community-sticky-header")).toBeNull();
    expect(screen.getByRole("button", { name: "Back to Community" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open Daily Help circle" }));
    expect(screen.queryByTestId("community-sticky-header")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Community" })).toBeNull();
    expect(screen.getByRole("button", { name: "Back to Circles" })).toBeTruthy();
    expect(screen.getByText(/Public circle/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Write something..." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "about" }));
    expect(screen.getByText("About this circle")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "members" }));
    expect(screen.getByText("@chiamakao")).toBeTruthy();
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
    fireEvent.click(screen.getByRole("button", { name: "Pin circle" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to Circles" }));
    expect(screen.queryByTestId("community-sticky-header")).toBeNull();
    expect(screen.getByRole("button", { name: "Back to Community" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Create a circle" })[0]);
    fireEvent.change(screen.getByLabelText("Circle name"), { target: { value: "Mamagist" } });
    fireEvent.click(screen.getByRole("button", { name: "Create circle" }));
    expect(screen.getByText("That circle name is reserved for Mamagist.")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Circle name"), { target: { value: "Night Help" } });
    fireEvent.change(screen.getByLabelText("What is this circle for?"), {
      target: { value: "Night feeding help" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create circle" }));
    expect(screen.getAllByRole("heading", { name: "Night Help" }).length).toBeGreaterThan(0);
    expect(screen.getByText(/You are the circle admin/)).toBeTruthy();
  });
});
