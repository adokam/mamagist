import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  createPost: vi.fn(async () => undefined),
  deleteCommunityPicture: vi.fn(async () => undefined),
  savePublicProfile: vi.fn(async () => undefined),
  uploadCommunityPicture: vi.fn(async () => "https://example.com/new.jpg"),
}));
vi.mock("./communityApi", () => api);
vi.mock("./PostMedia", () => ({ useCommunityBackClose: vi.fn() }));

import { ProfilePictureButton } from "./ProfilePictureEditor";

const profile = {
  id: "me",
  display_name: "Daniel Ameh",
  avatar_url: "https://example.com/old.jpg",
  bio: null,
  location: null,
  community_consent_at: "2026-12-25T00:00:00Z",
};

describe("ProfilePictureButton", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    URL.createObjectURL = vi.fn(() => "blob:preview");
    URL.revokeObjectURL = vi.fn();
    vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 800, height: 600, close: vi.fn() })));
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage: vi.fn() })) as never;
    HTMLCanvasElement.prototype.toBlob = vi.fn((callback: BlobCallback) => callback(new Blob(["jpg"], { type: "image/jpeg" }))) as never;
  });

  it("chooses, adjusts square crop, uploads and saves everywhere", async () => {
    const onSaved = vi.fn(async () => undefined);
    render(<ProfilePictureButton userId="me" profile={profile} initials="DA" onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "Update profile picture" }));
    const file = new File(["picture"], "me.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Choose new profile picture"), { target: { files: [file] } });
    expect(screen.getByAltText("Profile picture preview")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Profile picture zoom"), { target: { value: "1.5" } });
    fireEvent.change(screen.getByLabelText("Move profile picture left or right"), { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "Use this picture" }));
    await waitFor(() => expect(screen.getByText("Profile picture updated everywhere.")).toBeTruthy());
    expect(api.uploadCommunityPicture).toHaveBeenCalledWith("me", expect.any(File), "avatar");
    expect(api.savePublicProfile).toHaveBeenCalledWith("me", { avatar_url: "https://example.com/new.jpg" });
    expect(api.createPost).toHaveBeenCalledWith("me", "", "https://example.com/new.jpg", null, { kind: "profile_picture" });
    expect(api.deleteCommunityPicture).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalled();
  });

  it("removes picture and shows clear error if upload fails", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const onSaved = vi.fn(async () => undefined);
    render(<ProfilePictureButton userId="me" profile={profile} initials="DA" onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "Update profile picture" }));
    fireEvent.click(screen.getByRole("button", { name: /Remove picture/ }));
    await waitFor(() => expect(screen.getByText("Profile picture removed.")).toBeTruthy());
    expect(api.savePublicProfile).toHaveBeenCalledWith("me", { avatar_url: null });

    api.uploadCommunityPicture.mockRejectedValueOnce(new Error("Network failed"));
    fireEvent.change(screen.getByLabelText("Choose new profile picture"), {
      target: { files: [new File(["x"], "x.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.click(screen.getByRole("button", { name: "Use this picture" }));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Network failed");
  });
});
