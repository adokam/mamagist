import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
}));

import { CommunityPage } from "./CommunityPage";

describe("CommunityPage mock preview", () => {
  beforeEach(() => {
    navigate.mockClear();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: vi.fn(() => "blob:demo-picture"),
      revokeObjectURL: vi.fn(),
    });
  });

  it("shows the approved feed with clear demo labels", () => {
    render(<CommunityPage />);
    expect(screen.getByRole("heading", { name: "Mamagist" })).toBeTruthy();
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

  it("shows mock friend requests and people you may know", () => {
    render(<CommunityPage />);
    fireEvent.click(screen.getByRole("button", { name: "Friends" }));
    expect(screen.getByRole("heading", { name: "Friend Requests" })).toBeTruthy();
    expect(screen.getByText("Nneka James")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "People you may know" })).toBeTruthy();
    expect(screen.getByText("Mariam Sule")).toBeTruthy();
    expect(screen.getByText("Grace Ade")).toBeTruthy();
    expect(screen.queryByText(/Week 18|Breastfeeding ·|Kano|Ibadan/)).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Accept" })[0]);
    expect(screen.queryByText("Nneka James")).toBeNull();
  });

  it("previews a chosen post picture locally and posts it as demo only", () => {
    render(<CommunityPage />);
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

  it("previews chosen profile, story and circle pictures locally", () => {
    render(<CommunityPage />);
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
    fireEvent.click(screen.getByRole("button", { name: "Choose Week 20 to 28 circle picture" }));
    fireEvent.change(screen.getByLabelText("Choose circle picture"), {
      target: { files: [file] },
    });
    expect(screen.getByAltText("Week 20 to 28 circle picture preview")).toBeTruthy();
  });
});

describe("CommunityPage tabs", () => {
  it("opens friends, circles and a demo chat conversation", () => {
    render(<CommunityPage />);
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

  it("profile tab opens the existing Mamagist profile route", () => {
    render(<CommunityPage />);
    fireEvent.click(screen.getByRole("button", { name: "Profile" }));
    expect(navigate).toHaveBeenCalledWith({ to: "/profile" });
    expect(screen.queryByText("Your Profile")).toBeNull();
  });
});
