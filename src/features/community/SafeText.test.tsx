import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SafeText, isInternalMamagistUrl, splitSafeText } from "./SafeText";

describe("splitSafeText", () => {
  it("links only http and https addresses", () => {
    expect(splitSafeText("See https://example.com/a. Call javascript:alert(1) now")).toEqual([
      { kind: "text", value: "See " },
      { kind: "link", value: "https://example.com/a" },
      { kind: "text", value: ". Call javascript:alert(1) now" },
    ]);
  });

  it("knows Mamagist links from outside links", () => {
    expect(isInternalMamagistUrl("https://mamagist.vercel.app/community")).toBe(true);
    expect(isInternalMamagistUrl("https://mamagist.vercel.app.evil.example/")).toBe(false);
    expect(isInternalMamagistUrl("https://example.com/")).toBe(false);
  });
});

describe("SafeText", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders markup as plain text", () => {
    const { container } = render(<SafeText text={'<img src=x onerror="alert(1)"> hello'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText(/<img src=x/)).toBeInTheDocument();
  });

  it("warns before an outside link and opens only on Continue", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<SafeText text="Read https://example.com/help?x=1 today" />);
    fireEvent.click(screen.getByRole("link", { name: "https://example.com/help?x=1" }));
    expect(screen.getByRole("dialog", { name: "You are leaving Mamagist" })).toBeInTheDocument();
    expect(screen.getByText("example.com")).toBeInTheDocument();
    // The full address shows in the link and again inside the warning.
    expect(screen.getAllByText("https://example.com/help?x=1")).toHaveLength(2);
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(open).toHaveBeenCalledWith(
      "https://example.com/help?x=1",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("Cancel keeps her in Mamagist", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<SafeText text="Read https://example.com/help today" />);
    fireEvent.click(screen.getByRole("link", { name: "https://example.com/help" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(open).not.toHaveBeenCalled();
  });

  it("opens Mamagist links without a warning", () => {
    render(<SafeText text="Open https://mamagist.vercel.app/community now" />);
    const link = screen.getByRole("link", { name: "https://mamagist.vercel.app/community" });
    const notPrevented = fireEvent.click(link);
    expect(notPrevented).toBe(true);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
