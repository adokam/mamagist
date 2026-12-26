import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { CommunityComment, Person } from "./communityApi";
import { CommentSheet } from "./CommentThread";

const me: Person = { id: "me", name: "Daniel Ameh", avatarUrl: null, initials: "DA" };
const blessing: Person = { id: "blessing", name: "Blessing E.", avatarUrl: null, initials: "BE" };
const grace: Person = { id: "grace", name: "Grace Ade", avatarUrl: null, initials: "GA" };

const comments: CommunityComment[] = [
  {
    id: "c1",
    postId: "p1",
    userId: "blessing",
    parentCommentId: null,
    body: "This helped me today.",
    createdAt: new Date().toISOString(),
    author: blessing,
    reactionCounts: { like: 2, love: 1 },
    myReaction: null,
  },
  {
    id: "c2",
    postId: "p1",
    userId: "grace",
    parentCommentId: "c1",
    body: "Blessing E. same here.",
    createdAt: new Date().toISOString(),
    author: grace,
    reactionCounts: { care: 1 },
    myReaction: null,
  },
];

function renderSheet(overrides: Record<string, unknown> = {}) {
  const props = {
    post: { id: "p1", author: blessing, likeCount: 3, likedByMe: false, comments },
    me,
    onClose: vi.fn(),
    onLikePost: vi.fn(),
    onSharePost: vi.fn(),
    onAdd: vi.fn(async () => true),
    onReaction: vi.fn(async () => true),
    onDelete: vi.fn(async () => true),
    onReport: vi.fn(),
    onBlock: vi.fn(),
    onOpenProfile: vi.fn(),
    ...overrides,
  };
  render(<CommentSheet {...props} />);
  return props;
}

describe("CommentSheet", () => {
  it("shows Most relevant comments with Like Reply and reaction counts", () => {
    renderSheet();
    expect(screen.getByRole("dialog", { name: "Comments on Blessing E. post" })).toBeTruthy();
    expect(screen.getByText("Most relevant")).toBeTruthy();
    expect(screen.getByText("This helped me today.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Like Blessing E. comment" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reply to Blessing E." })).toBeTruthy();
    expect(screen.getByLabelText("3 comment reactions")).toBeTruthy();
    expect(screen.getByText("View 1 reply")).toBeTruthy();
  });

  it("opens full Replies page with mention prefill and sends nested reply", async () => {
    const props = renderSheet();
    fireEvent.click(screen.getByRole("button", { name: "Reply to Blessing E." }));
    expect(screen.getByRole("dialog", { name: "Replies" })).toBeTruthy();
    expect(screen.getByText("Blessing E. same here.")).toBeTruthy();
    const input = screen.getByLabelText("Write a reply") as HTMLInputElement;
    expect(input.value).toBe("Blessing E. ");
    fireEvent.change(input, { target: { value: "Blessing E. thank you" } });
    fireEvent.click(screen.getByRole("button", { name: "Send reply" }));
    expect(props.onAdd).toHaveBeenCalledWith("Blessing E. thank you", "c1");
    fireEvent.click(screen.getByRole("button", { name: "Back to comments" }));
    expect(screen.getByText("Most relevant")).toBeTruthy();
  });

  it("reply to a reply stays in same thread and mentions that person", () => {
    renderSheet();
    fireEvent.click(screen.getByRole("button", { name: "Reply to Blessing E." }));
    fireEvent.click(screen.getByRole("button", { name: "Reply to Grace Ade" }));
    expect((screen.getByLabelText("Write a reply") as HTMLInputElement).value).toBe("Grace Ade ");
  });

  it("tap Like reacts and long press opens all reactions", () => {
    vi.useFakeTimers();
    try {
      const props = renderSheet();
      const like = screen.getByRole("button", { name: "Like Blessing E. comment" });
      fireEvent.click(like);
      expect(props.onReaction).toHaveBeenCalledWith(comments[0], "like");

      fireEvent.pointerDown(like);
      act(() => vi.advanceTimersByTime(500));
      for (const label of ["Like", "Love", "Haha", "Care", "Sad", "Angry"]) {
        expect(screen.getByRole("button", { name: `${label} reaction` })).toBeTruthy();
      }
      fireEvent.click(screen.getByRole("button", { name: "Love reaction" }));
      expect(props.onReaction).toHaveBeenCalledWith(comments[0], "love");
    } finally {
      vi.useRealTimers();
    }
  });

  it("close button closes sheet so feed can continue", () => {
    const props = renderSheet();
    fireEvent.click(screen.getAllByRole("button", { name: "Close comments" })[1]);
    expect(props.onClose).toHaveBeenCalled();
  });
});
