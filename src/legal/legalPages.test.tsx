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
  PRIVACY_POLICY_VERSION,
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
      "Your voice, if you use the microphone or voice call. We turn it into text and we do not keep the recording.",
    );
    expect(text).toContain("live words may send your voice to Google");
    expect(text).toContain("only when you use the voice call in Chrome");
    expect(text).toContain("online female voice from the phone maker or browser");
    expect(text).toContain("we send Groq your first message in that chat and Debby's reply");
    expect(text).toContain("title is shown only to you");
    expect(PRIVACY_POLICY_VERSION).toBe("2026-12-27-debby-web-search");
    expect(text).toContain("For typed questions that need fresh facts, Debby may search the web.");
    expect(text).toContain("general topics, not only pregnancy");
    expect(text).toContain("remove your name, pregnancy week, due date and other private profile details");
    expect(text).toContain("cleaned search words go to Groq and its search provider");
    expect(text).toContain("Sources do not show under normal answers.");
    expect(text).toContain("Voice call does not search yet.");
    expect(text).not.toContain("time you were last active");
    expect(text).toContain("mother tools entries");
    expect(text).toContain("always speaks with a female voice");
    expect(text).toContain("last daily task titles and weekly tip");
    expect(text).toContain("stay signed in on your phone until you log out");
    expect(text).toContain("daily feeling check-in");
    expect(text).toContain("microphone is closed while Debby thinks or speaks");
    expect(text).not.toContain("including while Debby is speaking so you can interrupt her");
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
