import { describe, expect, it } from "vitest";

import {
  forgotPasswordSchema,
  isStrongEnoughPassword,
  loginSchema,
  passwordChecks,
  resetPasswordSchema,
  signupSchema,
} from "./validation";

const good = {
  fullName: "Ada Obi",
  email: "ada@example.com",
  password: "abcd1234",
  acceptedTerms: true,
  acceptedHealth: true,
};

describe("signup validation", () => {
  it("accepts valid details", () => {
    expect(signupSchema.safeParse(good).success).toBe(true);
  });
  it("trims the name and trims + lowercases the email", () => {
    const r = signupSchema.parse({ ...good, fullName: "  Ada Obi  ", email: "  ADA@Example.COM " });
    expect(r.fullName).toBe("Ada Obi");
    expect(r.email).toBe("ada@example.com");
  });
  it("needs a name of 2 to 80 characters", () => {
    expect(signupSchema.safeParse({ ...good, fullName: " A " }).success).toBe(false);
    expect(signupSchema.safeParse({ ...good, fullName: "Ab" }).success).toBe(true);
    expect(signupSchema.safeParse({ ...good, fullName: "a".repeat(80) }).success).toBe(true);
    expect(signupSchema.safeParse({ ...good, fullName: "a".repeat(81) }).success).toBe(false);
  });
  it("needs a valid email", () => {
    expect(signupSchema.safeParse({ ...good, email: "ada@" }).success).toBe(false);
  });
  it("needs a password of 8 or more characters", () => {
    expect(signupSchema.safeParse({ ...good, password: "abc123" }).success).toBe(false);
  });
  it("needs one letter and one number in a new password", () => {
    expect(signupSchema.safeParse({ ...good, password: "12345678" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...good, password: "abcdefgh" }).success).toBe(false);
    expect(signupSchema.safeParse({ ...good, password: "abcd1234" }).success).toBe(true);
  });
  it("needs the terms box ticked", () => {
    expect(signupSchema.safeParse({ ...good, acceptedTerms: false }).success).toBe(false);
  });
  it("needs the health information box ticked", () => {
    expect(signupSchema.safeParse({ ...good, acceptedHealth: false }).success).toBe(false);
  });
  it("needs both boxes ticked before Continue works", () => {
    expect(
      signupSchema.safeParse({ ...good, acceptedTerms: false, acceptedHealth: true }).success,
    ).toBe(false);
    expect(
      signupSchema.safeParse({ ...good, acceptedTerms: true, acceptedHealth: false }).success,
    ).toBe(false);
    expect(signupSchema.safeParse(good).success).toBe(true);
  });
});

describe("forgot and reset password", () => {
  it("accepts a valid email for a reset link", () => {
    expect(forgotPasswordSchema.safeParse({ email: "ada@example.com" }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
  });

  it("uses the same new password rule as signup", () => {
    expect(resetPasswordSchema.safeParse({ password: "short1" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "longenough" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "12345678" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ password: "longenough1" }).success).toBe(true);
  });
});

describe("login validation", () => {
  it("lowercases the email and needs a password", () => {
    expect(loginSchema.parse({ email: " Ada@Example.com", password: "x" }).email).toBe(
      "ada@example.com",
    );
    expect(loginSchema.safeParse({ email: "ada@example.com", password: "" }).success).toBe(false);
  });
  it("does not apply the new password rule at log in", () => {
    expect(loginSchema.safeParse({ email: "ada@example.com", password: "12345678" }).success).toBe(
      true,
    );
  });
});

describe("password checks", () => {
  it("reports each plain rule", () => {
    expect(passwordChecks("abc")).toEqual({
      longEnough: false,
      hasLetter: true,
      hasNumber: false,
    });
    expect(isStrongEnoughPassword("abcd1234")).toBe(true);
    expect(isStrongEnoughPassword("abcdefgh")).toBe(false);
  });
});
