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
      "Community information, only if you join Community: your community name, username, verified badge if Mamagist gives you one, profile picture, cover photo, bio and location if you add them, posts, life events you choose to share, profile and cover picture update posts, stories, comments, comment replies, comment reactions, likes, saved posts, friend requests, circles you create or join, circle membership and member list visibility to joined mothers, circle posts and photos, shared posts pointing at the original post, whether you pinned a circle, when you last opened a circle for new-post counts, your circle notification choice, people suggestions you remove, invite links you send, who invited you if you joined from an invite before joining Community, friend messages, notifications, blocks and reports including circle reports.",
      "The times when you accepted our Terms and agreed to the use of your health information.",
      "Small pieces of data stored on your phone: your login session, your dark mode choice, your daily feeling check-in for today, your mother tools entries, whether you dismissed the install card, whether you accepted the voice call notice, which Privacy Policy version you have seen, a protected form of your app lock PIN and the time you last unlocked the app if you turn app lock on, a pending invite username and circle name for up to 30 days if you opened an invite link before joining, and the last daily task titles and weekly tip so the app can show something useful offline.",
      "Your voice, if you use the microphone or voice call. We turn it into text and we do not keep the recording.",
      "Your daily feeling check-in on Home is stored only on your phone for that day. It is not sent to us or to Debby unless you tap Ask Debby and send a message yourself.",
      "Your mother tools entries, like kick counts, contractions, weight, feeding times and danger sign taps, are stored only on your phone for your account. They are not sent to us or to Debby.",
    ],
  },
  {
    heading: "3. Health information",
    paragraphs: [
      "Information about your pregnancy and your health is sensitive personal data. We only use it with your clear consent. You give this consent when you create your account. It covers your pregnancy dates, your chats with Debby and your voice if you choose to use the microphone or voice call. You can take it back at any time by deleting your account.",
    ],
  },
  {
    heading: "4. How we use your information",
    paragraphs: [
      "To create your account and keep you signed in.",
      "To show your pregnancy week, your tips, and your daily checklist.",
      "To let Debby answer you.",
      "To send you reminders, if you turn them on.",
      "To run Community if you join it. Community is public to signed-in mothers who join. Your community name, username, verified badge if Mamagist gives you one, profile picture, cover photo, posts, life events you choose to share, profile and cover picture update posts, stories, comments, comment replies, comment reactions and any bio or location you add can be seen by joined mothers. Community pictures can be opened by anyone who has the picture link. Your pregnancy week, stage, dates, private state, Debby chats and health information are not shown in Community. Friend messages can be seen only by the people in that chat. Circles are public to joined mothers. Joined mothers can see circle names, descriptions, pictures, member names, usernames, badges and pictures, and posts inside a circle after joining it. Your pin choice, last-opened time for new-post counts and circle notification choice are used only for your own Circles screen and notifications. A shared post shows the original post inside it only to mothers who can already see that original, so a circle post does not leak outside its circle through sharing. If the original is deleted or hidden by admin, the share can show Post unavailable. Reports, including impersonation and circle reports, are not shown to other mothers and are read only by Mamagist admin. Reserved official names and verified badges are assigned only by Mamagist admin. Posts from circles you join can show in your Community Home feed with the circle name. If you turn a circle notifications off, that quiet circle leaves your Home feed but stays open to you inside Circles. People you may know uses mutual friends, shared joined circles, follows, whether a mother added a picture and bio, and recent Community activity. It does not use pregnancy week, due date, stage, private state or your phone contacts. Removing a suggestion hides her from your suggestions for 90 days. It does not block her or remove a friendship. Your invite link uses your username and can include a circle name. A person who opens it can see your public Community name, username, badge and picture, plus the circle name and description. If she joins Community after opening your link before joining, we record that you invited her and send you one notification. Invite links do not show your email or pregnancy details.",
      "Community posts have audience choices. You choose who can see each post when you write it. Choices can include all joined mothers, friends, close friends, only you or named mothers. A post is shown only to the audience you chose.",
      "Your Close Friends list is private. Other mothers cannot see who is on your list and they are not told when you add or remove them.",
      "If you report a post or a message, a Mamagist helper can see the reported content so the report can be checked. A helper cannot read your other posts or your friend messages through a report.",
      "To slow spam, Mamagist limits how much a new or very active account can post in a short time. Normal use is not affected.",
      "Pictures you upload to Community are cleaned on your phone before upload. Location and camera details hidden inside the picture file are removed.",
      "Links in Community text that go outside Mamagist show a warning first. The warning shows the website address so you can decide before you continue.",
      "To keep the app safe and fix problems.",
      "We do not sell your information. We do not show ads. We do not use your health messages for advertising or for tracking.",
    ],
  },
  {
    heading: "5. Debby is an AI",
    paragraphs: [
      "Debby is an AI guide. She is not a doctor. When you send a message, we send it to our AI provider, Groq, so it can write a reply. With your message we also send your first name, your pregnancy week or your baby's age, your stage, Debby's short notes about you, and your recent messages in that chat. We do not send your email, your last name, or your password. Debby can make mistakes and she cannot diagnose you.",
      "For typed questions that need fresh facts, Debby may search the web. This can include general topics, not only pregnancy. Before search, we remove your name, pregnancy week, due date and other private profile details from the search words. The cleaned search words go to Groq and its search provider. Sources do not show under normal answers. Voice call does not search yet.",
      "If you use the microphone, we send your recording to Groq to turn it into text. We do not keep the recording. In an emergency, go to a hospital.",
      "The AI also writes a short title for each chat. To write it, we send Groq your first message in that chat and Debby's reply. We do not send your name for the title. The title is shown only to you in your chat list.",
      "On a voice call, Debby always speaks with a female voice from your phone. We choose a female voice stored on your phone first when one is available. If none is stored on your phone, we use an online female voice from the phone maker or browser when one is available, so Debby's reply words could leave your phone to be spoken. If your phone lists no female voice at all, Debby uses your phone default voice. The microphone is closed while Debby thinks or speaks. If your browser can write your words live, your browser speech service may hear your voice to write them, and no recording is made by Mamagist. In Chrome, live words may send your voice to Google to turn it into words. This happens only when you use the voice call in Chrome. Only when your browser cannot write your words live, or gives no words for sound it heard, does the call use your microphone to record your turn and send that recording to Groq to write your final words. We do not keep a recording of the call.",
    ],
  },
  {
    heading: "6. Who else handles your information",
    paragraphs: [
      `Supabase hosts our database and sign in. Your data is stored in ${DATA_REGION}.`,
      "Groq provides the AI. It handles your messages, cleaned web search words, chat title text and microphone recordings outside Nigeria. Groq uses a search provider for web search.",
      "Google may handle your voice during a voice call in Chrome if live words are on. In another browser, that browser speech service may handle your voice. Your phone maker or browser may handle Debby's reply words if your phone uses an online voice to speak them.",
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
      "Each person can read only her own health information. Community content is different: if you join and post, joined mothers can read it as explained above. Information travels over secure connections. You stay signed in on your phone until you log out. If you share your phone, log out when you finish. You can also turn on app lock in Settings. Your app lock PIN stays on your phone in a protected form and is never sent to us. Only the people who must work on the system can reach it, and only when needed. No system is perfectly safe. If a breach affects you, we will tell you and the authorities as the law requires.",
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
