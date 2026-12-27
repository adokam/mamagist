import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PostBodyText, collapsedPostPreview } from "./PostBodyText";

describe("PostBodyText", () => {
  it("shows only the first paragraph, then expands and wraps it again", () => {
    const { container } = render(
      <p>
        <PostBodyText text={"First paragraph.\n\nSecond paragraph.\n\nThird paragraph."} />
      </p>,
    );

    expect(container.textContent).toContain("First paragraph.");
    expect(container.textContent).not.toContain("Second paragraph.");
    const seeMore = screen.getByRole("button", { name: "See more of this post" });
    expect(seeMore).toHaveTextContent("…see more");
    expect(seeMore).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(seeMore);
    expect(container.textContent).toContain(
      "First paragraph.\n\nSecond paragraph.\n\nThird paragraph.",
    );
    const seeLess = screen.getByRole("button", { name: "See less of this post" });
    expect(seeLess).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(seeLess);
    expect(container.textContent).not.toContain("Second paragraph.");
  });

  it("shortens a very long first paragraph", () => {
    const text = `${"mother ".repeat(60).trim()}\n\nLast words.`;
    const preview = collapsedPostPreview(text);
    expect(preview).not.toBeNull();
    expect(preview!.length).toBeLessThanOrEqual(240);

    const { container } = render(<PostBodyText text={text} />);
    expect(container.textContent).not.toContain("Last words.");
    fireEvent.click(screen.getByRole("button", { name: "See more of this post" }));
    expect(container.textContent).toContain("Last words.");
  });

  it("leaves a short one paragraph post unchanged", () => {
    const { container } = render(<PostBodyText text="Hello mummies #newaccount" />);
    expect(container.textContent).toBe("Hello mummies #newaccount");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
