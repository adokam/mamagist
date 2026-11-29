import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  ADDRESS,
  BACKUP_DAYS,
  COMPANY_NAME,
  CONTACT_EMAIL,
  COURT_CITY,
  DATA_REGION,
  LAST_UPDATED,
} from "./legalInfo";
import { PrivacyPage } from "./PrivacyPage";
import { TermsPage } from "./TermsPage";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
  useCanGoBack: () => false,
  useRouter: () => ({ history: { back: vi.fn() } }),
}));

describe("privacy policy page", () => {
  it("reads the legal constants and shows the full text", () => {
    const { container } = render(<PrivacyPage />);
    const text = container.textContent ?? "";
    expect(text).toContain("Privacy Policy");
    expect(text).toContain(`Last updated: ${LAST_UPDATED}`);
    expect(text).toContain(COMPANY_NAME);
    expect(text).toContain(CONTACT_EMAIL);
    expect(text).toContain(ADDRESS);
    expect(text).toContain(DATA_REGION);
    expect(text).toContain(BACKUP_DAYS);
    expect(text).toContain("1. Who we are");
    expect(text).toContain("3. Health information");
    expect(text).toContain("5. Debby is an AI");
    expect(text).toContain("13. Contact");
    expect(text).toContain("Mamagist is for women aged 18 and over.");
    expect(text).toContain(
      "Your voice, if you use the microphone. We turn it into text and we do not keep the recording.",
    );
    expect(text).toContain(
      "If you use the microphone, we send your recording to Groq to turn it into text. We do not keep the recording.",
    );
    expect(text).not.toContain("Draft. The final text will be added before launch.");
  });
});

describe("terms of use page", () => {
  it("reads the legal constants and shows the full text", () => {
    const { container } = render(<TermsPage />);
    const text = container.textContent ?? "";
    expect(text).toContain("Terms of Use");
    expect(text).toContain(`Last updated: ${LAST_UPDATED}`);
    expect(text).toContain(CONTACT_EMAIL);
    expect(text).toContain(COURT_CITY);
    expect(text).toContain("1. About Mamagist");
    expect(text).toContain("2. Emergencies");
    expect(text).toContain("10. Law");
    expect(text).toContain("12. Contact");
    expect(text).toContain("You must be 18 or older.");
    expect(text).not.toContain("Draft. The final text will be added before launch.");
  });
});
