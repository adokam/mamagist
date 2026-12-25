import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
}));
vi.mock("@/features/auth/AuthProvider", () => ({
  useAuth: () => ({ user: { id: "user-1" }, loading: false }),
}));
vi.mock("./communityApi", () => ({
  loadCommunity: vi.fn(async () => ({ mode: "demo", reason: "missing-backend" })),
}));

import { CommunityPage } from "./CommunityPage";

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
    expect(await screen.findByRole("heading", { name: "Mamagist" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Share with mothers..." })).toBeTruthy();
    expect(screen.getByText("Create Story")).toBeTruthy();
    expect(screen.getByLabelText("Stories, scroll right for more")).toBeTruthy();
    expect(screen.getByText("Chiamaka")).toBeTruthy();
    expect(screen.getByText("Zainab")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Settings" })).toBeNull();
    expect(screen.getByRole("button", { name: "Notifications" })).toBeTruthy();
    expect(screen.getByText(/Sample stories for design testing/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Friend Requests" })).toBeTruthy();
    expect(screen.queryByText(/Couples Game/)).toBeNull();
    expect(screen.queryByText("Updates")).toBeNull();
  });

  it("shows mock friend requests and people you may know", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "Friends" }));
    expect(screen.getByRole("heading", { name: "Friend Requests" })).toBeTruthy();
    expect(screen.getByText("Nneka James")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "People you may know" })).toBeTruthy();
    expect(screen.getByText("Mariam Sule")).toBeTruthy();
    expect(screen.getByText("Grace Ade")).toBeTruthy();
    expect(screen.queryByText(/Week 18|Breastfeeding|Mom of|First-time mom|Kano|Ibadan/)).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Accept" })[0]);
    expect(screen.queryByText("Nneka James")).toBeNull();
  });

  it("previews a chosen post picture locally and posts it as demo only", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    const file = new File(["picture"], "mother.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose post picture"), {
      target: { files: [file] },
    });
    expect(screen.getByAltText("Your chosen post picture preview")).toBeTruthy();
    expect(screen.getByText(/Picture stays on this phone/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Post words"), {
      target: { value: "My first demo post" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post demo" }));
    expect(screen.getByText("My first demo post")).toBeTruthy();
    expect(screen.getByAltText("Demo post picture preview")).toBeTruthy();
    expect(screen.getByText(/Nothing was uploaded/)).toBeTruthy();
  });

  it("previews chosen profile, story and circle pictures locally", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    const file = new File(["picture"], "mother.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose story picture"), {
      target: { files: [file] },
    });
    expect(screen.getByAltText("Your chosen story picture preview")).toBeTruthy();
    expect(screen.getByText("Your Story")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Profile picture file"), {
      target: { files: [file] },
    });
    expect(screen.getByText(/nothing was uploaded/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    fireEvent.click(screen.getByRole("button", { name: "Choose Mother Support circle picture" }));
    fireEvent.change(screen.getByLabelText("Choose circle picture"), {
      target: { files: [file] },
    });
    expect(screen.getByAltText("Mother Support circle picture preview")).toBeTruthy();
  });
});

describe("CommunityPage tabs", () => {
  it("opens friends, circles and a demo chat conversation", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "Circles" }));
    expect(screen.getByRole("heading", { name: "Circles" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Chat" }));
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
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "More options for Chiamaka O. post" }));
    expect(screen.getByRole("button", { name: "Save post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Share post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Hide this post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Follow Chiamaka O." })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Report" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Block Chiamaka O." })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Save post" }));
    fireEvent.click(screen.getByRole("button", { name: "Saved posts" }));
    expect(screen.getByRole("heading", { name: "Saved posts" })).toBeTruthy();
    expect(screen.getByText(/Any tips for soothing/)).toBeTruthy();
    expect(screen.queryByText(/Mom of|First-time mom/)).toBeNull();
  });

  it("tapping Blessing opens her demo profile with add friend actions", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getAllByRole("button", { name: "Open Blessing E. profile" })[0]);
    expect(screen.getByRole("heading", { name: "Blessing E." })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Add friend/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Message/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Follow/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Report/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Block/ })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Photos" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Friends" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Posts" })).toBeTruthy();
    expect(screen.getByText(/What is your go-to food/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Add friend/ }));
    expect(screen.getByText(/Friend request sent to Blessing E. in demo/)).toBeTruthy();
  });

  it("hide and unfollow work in the demo three dot menu", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "More options for Aisha Bello post" }));
    fireEvent.click(screen.getByRole("button", { name: "Follow Aisha Bello" }));
    fireEvent.click(screen.getByRole("button", { name: "More options for Aisha Bello post" }));
    expect(screen.getByRole("button", { name: "Unfollow Aisha Bello" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hide this post" }));
    expect(screen.queryByText(/My check-up went well/)).toBeNull();
  });

  it("own demo post can be edited from the three dot menu", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "Share with mothers..." }));
    fireEvent.change(screen.getByLabelText("Post words"), {
      target: { value: "First words" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post demo" }));
    fireEvent.click(screen.getByRole("button", { name: "More options for You post" }));
    fireEvent.click(screen.getByRole("button", { name: "Edit post" }));
    fireEvent.change(screen.getByLabelText("Edit post words"), {
      target: { value: "Edited words" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(screen.getByText("Edited words")).toBeTruthy();
  });

  it("profile tab opens the existing Mamagist profile route", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/profile" });
    expect(screen.queryByText("Your Profile")).toBeNull();
  });
});

describe("CommunityPage demo picture and share", () => {
  it("opens full picture viewer and share sheet choices", async () => {
    render(<CommunityPage />);
    await screen.findByRole("heading", { name: "Mamagist" });
    const file = new File(["picture"], "mother.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Choose post picture"), { target: { files: [file] } });
    fireEvent.change(screen.getByLabelText("Post words"), { target: { value: "Full picture post" } });
    fireEvent.click(screen.getByRole("button", { name: "Post demo" }));
    const picture = screen.getByAltText("Demo post picture preview");
    expect(picture.className).toContain("object-contain");
    fireEvent.click(screen.getByRole("button", { name: "Open You post picture" }));
    expect(screen.getByRole("dialog", { name: "You post picture viewer" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Close picture viewer" }));
    fireEvent.click(screen.getByRole("button", { name: "Share You post" }));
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
