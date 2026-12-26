import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  actOnCommunityReport: vi.fn(async () => undefined),
  loadCommunityAdminCounts: vi.fn(async () => ({
    totalUsers: 12,
    joinedCommunity: 8,
    posts: 5,
    stories: 2,
    comments: 9,
    reportsWaiting: 1,
  })),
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
}));

vi.mock("@/features/community/communityApi", () => api);

import { AdminPanel } from "./AdminPanel";

describe("AdminPanel", () => {
  it("shows counts and report actions", async () => {
    render(<AdminPanel />);
    expect(await screen.findByText("Total users")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("Joined Community")).toBeTruthy();
    expect(screen.getByText("8")).toBeTruthy();
    expect(screen.getByText("Reports waiting")).toBeTruthy();
    expect(screen.getByText(/Bad words/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Hide content/ }));
    expect(api.actOnCommunityReport).toHaveBeenCalledWith("report-1", "hide_content");
  });
});
