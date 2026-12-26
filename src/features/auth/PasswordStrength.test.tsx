import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PasswordStrength, passwordStrengthScore } from "./PasswordStrength";

describe("PasswordStrength", () => {
  it("scores the plain rules plus a longer password", () => {
    expect(passwordStrengthScore("")).toBe(0);
    expect(passwordStrengthScore("abc")).toBe(1);
    expect(passwordStrengthScore("abcd1234")).toBe(3);
    expect(passwordStrengthScore("abcd1234efgh")).toBe(4);
  });

  it("shows plain hints and the meter value", () => {
    render(<PasswordStrength password="abcd1234" />);
    expect(screen.getByRole("meter", { name: "Password strength" })).toHaveAttribute(
      "aria-valuenow",
      "3",
    );
    expect(screen.getByText(/Password strength: Good/)).toBeInTheDocument();
    expect(screen.getByText(/At least 8 characters/)).toBeInTheDocument();
    expect(screen.getByText(/One letter/)).toBeInTheDocument();
    expect(screen.getByText(/One number/)).toBeInTheDocument();
  });
});
