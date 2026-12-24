import { LegalPage, type LegalSection } from "./LegalPage";
import {
  ADDRESS,
  BACKUP_DAYS,
  COMPANY_NAME,
  CONTACT_EMAIL,
  DATA_REGION,
  LAST_UPDATED,
} from "./legalInfo";

const sections: LegalSection[] = [
  {
    heading: "1. Who we are",
    paragraphs: [
      `Mamagist is run by ${COMPANY_NAME}. We are responsible for your information. You can reach us at ${CONTACT_EMAIL} or ${ADDRESS}.`,
    ],
  },
  {
    heading: "2. What we collect",
    paragraphs: [
      "Account details: your full name, your email, and your password. We never see your password. It is stored in a protected form.",
      "Pregnancy details: the first day of your last period, your due date, your stage, whether this is your first baby, your state, and your baby's birth date. You choose what to share.",
      "Your chats with Debby, and short notes that Debby keeps about you so she can answer better.",
      "Your daily checklist ticks and your reminder settings.",
      "The times when you accepted our Terms and agreed to the use of your health information.",
      "Small pieces of data stored on your phone, like your login session and your dark mode choice.",
      "Your voice, if you use the microphone. We turn it into text and we do not keep the recording.",
    ],
  },
  {
    heading: "3. Health information",
    paragraphs: [
      "Information about your pregnancy and your health is sensitive personal data. We only use it with your clear consent. You give this consent when you create your account. You can take it back at any time by deleting your account.",
    ],
  },
  {
    heading: "4. How we use your information",
    paragraphs: [
      "To create your account and keep you signed in.",
      "To show your pregnancy week, your tips, and your daily checklist.",
      "To let Debby answer you.",
      "To send you reminders, if you turn them on.",
      "To keep the app safe and fix problems.",
      "We do not sell your information. We do not show ads. We do not use your health messages for advertising or for tracking.",
    ],
  },
  {
    heading: "5. Debby is an AI",
    paragraphs: [
      "Debby is an AI guide. She is not a doctor. When you send a message, we send it to our AI provider, Groq, so it can write a reply. With your message we also send your first name, your pregnancy week or your baby's age, your stage, Debby's short notes about you, and your recent messages in that chat. We do not send your email, your last name, or your password. Debby can make mistakes and she cannot diagnose you.",
      "If you use the microphone, we send your recording to Groq to turn it into text. We do not keep the recording. In an emergency, go to a hospital.",
      "On a voice call, Debby's replies are spoken by your phone's own voice on your device. Her reply text is not sent to a voice company. If your browser can write your words live, your browser speech service may hear your voice to write them, including while Debby is speaking so you can interrupt her, and no recording is made. Only when your browser cannot write your words live, or gives no words for sound it heard, does the call use your microphone to record your turn and send that recording to Groq to write your final words. We do not keep a recording of the call.",
    ],
  },
  {
    heading: "6. Who else handles your information",
    paragraphs: [
      `Supabase hosts our database and sign in. Your data is stored in ${DATA_REGION}.`,
      "Groq provides the AI. It handles your messages outside Nigeria.",
      "Your browser speech service may handle your voice during a voice call if live words are on.",
      "Vercel hosts the website. It does not receive your health information.",
      "We share only what each service needs to work.",
    ],
  },
  {
    heading: "7. Sending information outside Nigeria",
    paragraphs: [
      "Some of our providers work outside Nigeria. We send only what is needed. We take steps to protect your information as the law requires.",
    ],
  },
  {
    heading: "8. How long we keep it",
    paragraphs: [
      `We keep your information while your account is open. You can delete any chat at any time. You can clear Debby's notes in Settings. When you delete your account, we delete your account and your data. Copies in our backups can stay for up to ${BACKUP_DAYS} days and are then removed.`,
    ],
  },
  {
    heading: "9. Your rights",
    paragraphs: [
      `You can ask to see your information, correct it, delete it, or limit how we use it. You can object to how we use it. You can take back your consent. You can ask for a copy of your data. Use the buttons in the app or write to ${CONTACT_EMAIL}. You can also complain to the Nigeria Data Protection Commission.`,
    ],
  },
  {
    heading: "10. Security",
    paragraphs: [
      "Each person can read only her own health information. Information travels over secure connections. Only the people who must work on the system can reach it, and only when needed. No system is perfectly safe. If a breach affects you, we will tell you and the authorities as the law requires.",
    ],
  },
  {
    heading: "11. Age",
    paragraphs: ["Mamagist is for women aged 18 and over."],
  },
  {
    heading: "12. Changes",
    paragraphs: [
      "If we change this policy, we will tell you in the app before the change starts. The date at the top shows the latest version.",
    ],
  },
  {
    heading: "13. Contact",
    paragraphs: [`Write to us at ${CONTACT_EMAIL}.`],
  },
];

export function PrivacyPage() {
  return <LegalPage title="Privacy Policy" lastUpdated={LAST_UPDATED} sections={sections} />;
}
