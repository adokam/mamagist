import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./PostMedia", () => ({ useCommunityBackClose: vi.fn() }));

import { ComposerBar, FullCreatePostPage } from "./CreatePost";

describe("Community composer", () => {
  it("uses Photo Story Life event with no Reels", () => {
    render(
      <ComposerBar
        avatar={<span>M</span>}
        onOpen={vi.fn()}
        onPhoto={vi.fn()}
        onStory={vi.fn()}
        onLifeEvent={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /Post a status update/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Photo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Story" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Life event" })).toBeTruthy();
    expect(screen.queryByText(/Reels|Video|Music|Tag people|Go live/)).toBeNull();
  });

  it("full page keeps paragraphs and custom life event", async () => {
    const onPublish = vi.fn(async () => true);
    render(
      <FullCreatePostPage
        name="Daniel Ameh"
        avatar={<span>DA</span>}
        initialLifeEvent
        onClose={vi.fn()}
        onPublish={onPublish}
      />,
    );
    expect(screen.getByRole("heading", { name: "Create post" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose who can see your post" })).toBeTruthy();
    expect(screen.getByText("Public")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Post words"), {
      target: { value: "First paragraph.\n\nSecond paragraph." },
    });
    fireEvent.change(screen.getByLabelText("Write your own life event"), {
      target: { value: "Baby dedication" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Post" })[1]!);
    expect(onPublish).toHaveBeenCalledWith({
      text: "First paragraph.\n\nSecond paragraph.",
      file: undefined,
      previewUrl: undefined,
      lifeEvent: "Baby dedication",
      audience: { audience: "public", includeIds: [], excludeIds: [] },
    });
  });

  it("audience pill opens selector and publish returns the choice", async () => {
    const onPublish = vi.fn(async () => true);
    render(
      <FullCreatePostPage
        name="Daniel Ameh"
        avatar={<span>DA</span>}
        audienceFriends={[{ id: "grace", name: "Grace Ade", initials: "GA" }]}
        closeFriendIds={[]}
        onClose={vi.fn()}
        onPublish={onPublish}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Choose who can see your post" }));
    expect(screen.getByRole("dialog", { name: "Who can see your post" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Friends/ }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    fireEvent.change(screen.getByLabelText("Post words"), { target: { value: "For friends" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Post" })[1]!);
    expect(onPublish).toHaveBeenCalledWith(
      expect.objectContaining({
        audience: expect.objectContaining({ audience: "friends" }),
      }),
    );
  });

  it("circle post shows locked Circle members pill", () => {
    render(
      <FullCreatePostPage
        name="Daniel Ameh"
        avatar={<span>DA</span>}
        circleName="Daily Help"
        onClose={vi.fn()}
        onPublish={vi.fn(async () => true)}
      />,
    );
    expect(screen.getByText("Circle members")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Choose who can see your post" })).toBeNull();
  });
});
