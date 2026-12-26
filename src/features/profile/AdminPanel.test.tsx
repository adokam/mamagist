import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  actOnCommunityReport: vi.fn(async () => undefined),
  loadAuditLog: vi.fn(async () => [
    {
      id: "audit-1",
      actorId: "admin",
      actorName: "Daniel Ameh",
      actorRole: "admin",
      action: "hide_content",
      targetType: "post",
      targetId: "post-1",
      reportId: "report-1",
      createdAt: new Date().toISOString(),
    },
  ]),
  loadBackupStatus: vi.fn(async () => "2026-12-20"),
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
      storyId: "story-1",
      storyCaption: "Story words",
      storyImageUrl: "https://example.com/story.jpg",
      audience: "close_friends",
      waitingForAdmin: false,
      canAct: true,
      contentHidden: false,
      reportedUserBlocked: false,
      resolutionNote: null,
    },
  ]),
  searchHelpers: vi.fn(async () => [
    {
      id: "grace",
      displayName: "Grace Ade",
      username: "graceade",
      avatarUrl: null,
      isVerified: false,
      isHelper: false,
      isAdmin: false,
    },
    {
      id: "admin",
      displayName: "Daniel Ameh",
      username: "danielameh",
      avatarUrl: null,
      isVerified: true,
      isHelper: false,
      isAdmin: true,
    },
  ]),
  setBackupDate: vi.fn(async () => undefined),
  setHelper: vi.fn(async () => undefined),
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
    expect(screen.getByText(/Close Friends/)).toBeTruthy();
    expect(screen.getByAltText("Reported story picture")).toBeTruthy();
    expect(screen.getByText("Helpers")).toBeTruthy();
    expect(await screen.findByText("Recent actions")).toBeTruthy();
    expect(screen.getAllByText(/Hide content/).length).toBeGreaterThan(1);
    expect(screen.getByText(/Last manual backup date: 2026-12-20/)).toBeTruthy();
    expect(screen.getByText(/It does not make a backup/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Search helpers"), { target: { value: "grace" } });
    fireEvent.click(screen.getByRole("button", { name: /Search/ }));
    expect(await screen.findByText(/@graceade/)).toBeTruthy();
    expect(screen.getByText("Admin access cannot be changed here.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Make helper" }));
    await waitFor(() => expect(api.setHelper).toHaveBeenCalledWith("grace", true));

    fireEvent.change(screen.getByLabelText("Backup date"), {
      target: { value: "2026-12-26" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save backup date" }));
    await waitFor(() => expect(api.setBackupDate).toHaveBeenCalledWith("2026-12-26"));

    fireEvent.click(screen.getByRole("button", { name: /Hide content/ }));
    await waitFor(() =>
      expect(api.actOnCommunityReport).toHaveBeenCalledWith("report-1", "hide_content"),
    );
  });

  it("helper mode shows only reports waiting and no block action", async () => {
    api.loadCommunityAdminCounts.mockClear();
    api.loadCommunityReports.mockResolvedValueOnce([
      {
        id: "report-waiting",
        reason: "Needs main admin",
        status: "open",
        createdAt: new Date().toISOString(),
        reporter: { id: "grace", name: "Grace Ade", avatarUrl: null, initials: "GA" },
        reportedUser: { id: "blessing", name: "Blessing E.", avatarUrl: null, initials: "BE" },
        postId: "post-1",
        postBody: "Waiting words",
        postImageUrl: null,
        commentId: null,
        commentBody: null,
        storyId: null,
        storyCaption: null,
        storyImageUrl: null,
        audience: "friends",
        waitingForAdmin: true,
        canAct: false,
        contentHidden: false,
        reportedUserBlocked: false,
        resolutionNote: null,
      },
      {
        id: "report-open",
        reason: "Helper can act",
        status: "open",
        createdAt: new Date().toISOString(),
        reporter: { id: "grace", name: "Grace Ade", avatarUrl: null, initials: "GA" },
        reportedUser: { id: "blessing", name: "Blessing E.", avatarUrl: null, initials: "BE" },
        postId: "post-2",
        postBody: "Open words",
        postImageUrl: null,
        commentId: null,
        commentBody: null,
        storyId: null,
        storyCaption: null,
        storyImageUrl: null,
        audience: "public",
        waitingForAdmin: false,
        canAct: true,
        contentHidden: false,
        reportedUserBlocked: false,
        resolutionNote: null,
      },
    ] as never);
    render(<AdminPanel mode="helper" />);
    expect(await screen.findByText("Helper panel")).toBeTruthy();
    expect(screen.getByText("Reports waiting")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("Waiting for main admin")).toBeTruthy();
    expect(screen.queryByText("Total users")).toBeNull();
    expect(screen.queryByRole("button", { name: /Block user/ })).toBeNull();
    expect(screen.queryByText("Helpers")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Resolve" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Dismiss" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /Hide content/ })).toHaveLength(1);
    expect(api.loadCommunityAdminCounts).not.toHaveBeenCalled();
  });
});
