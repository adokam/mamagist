import { LegalPage, type LegalSection } from "./LegalPage";
import { CONTACT_EMAIL, COURT_CITY, LAST_UPDATED } from "./legalInfo";

const sections: LegalSection[] = [
  {
    heading: "1. About Mamagist",
    paragraphs: [
      "Mamagist is a guide for pregnancy and early motherhood. It gives general information and support. It is not a medical service.",
    ],
  },
  {
    heading: "2. Emergencies",
    paragraphs: [
      "If you have bleeding, a severe headache, blurred vision, less baby movement, strong or constant pain, fever, leaking fluid, swelling of the face or hands, trouble breathing, or you faint, go to a hospital now. Do not wait for the app.",
    ],
  },
  {
    heading: "3. Debby",
    paragraphs: [
      "Debby is an AI. She can make mistakes. She gives general guidance only. She does not diagnose and she does not give drug doses. Always ask a doctor, midwife, or pharmacist before you act on health advice.",
    ],
  },
  {
    heading: "4. Your account",
    paragraphs: [
      "You must be 18 or older. Give true information. Keep your password safe. You are responsible for what happens in your account.",
    ],
  },
  {
    heading: "5. How to use the app",
    paragraphs: [
      "Use Mamagist for yourself and in a lawful way. Do not misuse it, try to break it, copy it, or try to get into other people's information.",
    ],
  },
  {
    heading: "6. Your content",
    paragraphs: [
      "Your messages and details are yours. You allow us to use them only to run the app for you, as the Privacy Policy describes.",
    ],
  },
  {
    heading: "7. Changes and availability",
    paragraphs: [
      "We may change or stop parts of the app. We try to keep it running, but we cannot promise it will always be available.",
    ],
  },
  {
    heading: "8. Our responsibility",
    paragraphs: [
      "We work to make Mamagist helpful and safe. The app gives information and not medical care. As far as the law allows, we are not responsible for decisions you make because of the app, or for losses that come from using it. Nothing here limits the rights you have under Nigerian law.",
    ],
  },
  {
    heading: "9. Ending",
    paragraphs: [
      "You can delete your account at any time in Settings. We may suspend an account that breaks these terms.",
    ],
  },
  {
    heading: "10. Law",
    paragraphs: [
      `These terms follow the laws of Nigeria. Disputes go to the courts of ${COURT_CITY}.`,
    ],
  },
  {
    heading: "11. Changes to these terms",
    paragraphs: ["If we change them, we will tell you in the app."],
  },
  {
    heading: "12. Contact",
    paragraphs: [`Write to us at ${CONTACT_EMAIL}.`],
  },
];

export function TermsPage() {
  return <LegalPage title="Terms of Use" lastUpdated={LAST_UPDATED} sections={sections} />;
}
