// Community loads the real social backend after the migration is applied.
// Until then, or if loading fails, it clearly falls back to the approved
// demo design so the app does not break.
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Ban,
  Bell,
  Bookmark,
  Camera,
  Eye,
  EyeOff,
  Flag,
  Globe2,
  Heart,
  House,
  Image as ImageIcon,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Share2,
  Trash2,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";

import { useAuth } from "@/features/auth/AuthProvider";

import { loadCommunity, type CommunityLoad } from "./communityApi";
import {
  PictureViewer,
  PostImage,
  ShareSheet,
  StoryViewer,
  useCommunityBackClose,
  type ShareChoice,
  type StoryViewerItem,
} from "./PostMedia";
import { CommunityConsent, RealCommunityPage, type CommunityInitialView } from "./RealCommunityPage";

type Tab = "home" | "friends" | "circles" | "chat" | "profile";
type PictureKind = "post" | "story" | "circle";

type Post = {
  id: number;
  name: string;
  time: string;
  initials: string;
  text: string;
  likes: number;
  imageUrl?: string;
};

const WINE = "#7b1e2b";

const INITIAL_POSTS: Post[] = [
  {
    id: 1,
    name: "Chiamaka O.",
    time: "2h",
    initials: "CO",
    text: "Any tips for soothing a fussy newborn at night? We are in the thick of it!",
    likes: 18,
  },
  {
    id: 2,
    name: "Aisha Bello",
    time: "5h",
    initials: "AB",
    text: "My check-up went well today. How are you all feeling?",
    likes: 24,
  },
  {
    id: 3,
    name: "Blessing E.",
    time: "1d",
    initials: "BE",
    text: "What is your go-to food idea for toddlers? I need fresh inspiration.",
    likes: 12,
  },
];

const REQUESTS = [
  { id: 1, name: "Nneka James", initials: "NJ" },
  { id: 2, name: "Funke Ade", initials: "FA" },
];

// Name and photo only here. Week, stage and place belong on a mother's
// profile, only if she chooses to put them there herself.
const PEOPLE = [
  { id: 3, name: "Mariam Sule", initials: "MS" },
  { id: 4, name: "Grace Ade", initials: "GA" },
  { id: 5, name: "Zainab Musa", initials: "ZM" },
  { id: 6, name: "Adaeze Okafor", initials: "AO" },
  { id: 7, name: "Halima Yusuf", initials: "HY" },
];

const STORIES = [
  { name: "Chiamaka", initials: "CO", tone: "from-[#ffe7d9] via-[#f4b183] to-[#7b1e2b]" },
  { name: "Aisha", initials: "AB", tone: "from-[#ffd3c0] via-[#e8a07d] to-[#7b1e2b]" },
  { name: "Blessing", initials: "BE", tone: "from-[#fff3ec] via-[#f0a868] to-[#7b1e2b]" },
  { name: "Nneka", initials: "NJ", tone: "from-[#ffe7d9] via-[#d97b6c] to-[#7b1e2b]" },
  { name: "Funke", initials: "FA", tone: "from-[#ffd3c0] via-[#c96f5a] to-[#5c1420]" },
  { name: "Mariam", initials: "MS", tone: "from-[#fff3ec] via-[#e8a07d] to-[#7b1e2b]" },
  { name: "Grace", initials: "GA", tone: "from-[#ffe7d9] via-[#f4b183] to-[#5c1420]" },
  { name: "Zainab", initials: "ZM", tone: "from-[#ffd3c0] via-[#d97b6c] to-[#7b1e2b]" },
];

const CIRCLES = [
  {
    id: "mother-support",
    name: "Mother Support",
    detail: "Help and encouragement from mothers",
    members: "128 mothers · Demo",
    initials: "W",
  },
  {
    id: "daily-help",
    name: "Daily Help",
    detail: "Questions and practical daily help",
    members: "96 mothers · Demo",
    initials: "F",
  },
  {
    id: "ask-mothers",
    name: "Ask Mothers",
    detail: "Ask mothers and share what worked for you",
    members: "74 mothers · Demo",
    initials: "B",
  },
];

const CHATS = [
  { name: "Chiamaka O.", text: "How is baby kicking today?", time: "2m", initials: "CO" },
  { name: "Aisha Bello", text: "I packed my hospital bag already.", time: "1h", initials: "AB" },
  { name: "Blessing E.", text: "Thank you for checking on me.", time: "3h", initials: "BE" },
];

function Avatar({
  initials,
  imageUrl,
  size = "h-10 w-10 text-xs",
}: {
  initials: string;
  imageUrl?: string;
  size?: string;
}) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-white font-extrabold text-black dark:bg-[#fff3ec] ${size}`}
    >
      {imageUrl ? (
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : initials === "M" ? (
        <User className="h-[62%] w-[62%] fill-black" aria-hidden />
      ) : (
        initials
      )}
    </span>
  );
}

function DemoCommunityPage({ initialView }: { initialView?: CommunityInitialView }) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("home");
  const [notice, setNotice] = useState("Demo preview. Sample mothers only, not real posts yet.");
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [liked, setLiked] = useState<Record<number, boolean>>({});
  const [saved, setSaved] = useState<Record<number, boolean>>({});
  const [showSaved, setShowSaved] = useState(initialView === "saved");
  const [menuPostId, setMenuPostId] = useState<number>();
  const [viewerPostId, setViewerPostId] = useState<number>();
  const [storyIndex, setStoryIndex] = useState<number>();
  const [sharePostId, setSharePostId] = useState<number>();
  const [editingPostId, setEditingPostId] = useState<number>();
  const [editDraft, setEditDraft] = useState("");
  const [hiddenPosts, setHiddenPosts] = useState<Record<number, boolean>>({});
  const [followingNames, setFollowingNames] = useState<Record<string, boolean>>({});
  const [requestedNames, setRequestedNames] = useState<Record<string, boolean>>({});
  const [selectedDemoName, setSelectedDemoName] = useState<string>();
  const [blockedNames, setBlockedNames] = useState<Record<string, boolean>>({});
  const [requests, setRequests] = useState(REQUESTS);
  const [added, setAdded] = useState<Record<number, boolean>>({});
  const [openChat, setOpenChat] = useState<string>();
  const [chatDraft, setChatDraft] = useState("");
  const [chatMessages, setChatMessages] = useState<Record<string, string[]>>({});
  const [composerOpen, setComposerOpen] = useState(false);
  const [postText, setPostText] = useState("");
  const [profilePicture] = useState<string>();
  const [postPicture, setPostPicture] = useState<string>();
  const [storyPicture, setStoryPicture] = useState<string>();
  const [circlePictures, setCirclePictures] = useState<Record<string, string>>({});
  const pictureUrls = useRef(new Set<string>());
  const postInput = useRef<HTMLInputElement>(null);
  const storyInput = useRef<HTMLInputElement>(null);
  const circleInput = useRef<HTMLInputElement>(null);
  const selectedCircle = useRef<string>("");

  useEffect(() => {
    const urls = pictureUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const viewerPost = posts.find((post) => post.id === viewerPostId);
  const shareTarget = posts.find((post) => post.id === sharePostId);
  const storyItems: StoryViewerItem[] = [
    ...(storyPicture
      ? [{
          id: "your-demo-story",
          authorName: "You",
          imageUrl: storyPicture,
          avatarUrl: profilePicture,
          initials: "M",
          caption: "Your demo story. Nothing was uploaded.",
          own: true,
        }]
      : []),
    ...STORIES.map((story) => ({
      id: `demo-story-${story.name}`,
      authorName: fullDemoName(story.name),
      initials: story.initials,
      caption: "Demo story. Sample mother only.",
      tone: story.tone,
    })),
  ];
  useCommunityBackClose(Boolean(menuPostId), () => setMenuPostId(undefined));
  useCommunityBackClose(Boolean(selectedDemoName), () => setSelectedDemoName(undefined));
  useCommunityBackClose(Boolean(openChat), () => setOpenChat(undefined));
  const tabs = [
    { id: "home" as Tab, label: "Home", Icon: House, badge: 0 },
    { id: "friends" as Tab, label: "Friends", Icon: Users, badge: requests.length },
    { id: "circles" as Tab, label: "Circles", Icon: UsersRound, badge: 0 },
    { id: "chat" as Tab, label: "Chat", Icon: MessageCircle, badge: CHATS.length },
    { id: "profile" as Tab, label: "Profile", Icon: User, badge: 0 },
  ];

  function demo(message: string) {
    setNotice(message);
  }

  function fullDemoName(name: string) {
    const known = [
      ...INITIAL_POSTS.map((post) => post.name),
      ...REQUESTS.map((person) => person.name),
      ...PEOPLE.map((person) => person.name),
      ...CHATS.map((chat) => chat.name),
    ];
    return known.find((item) => item === name || item.startsWith(`${name} `)) ?? name;
  }

  function demoInitials(name: string) {
    const known = [
      ...INITIAL_POSTS.map((post) => ({ name: post.name, initials: post.initials })),
      ...REQUESTS,
      ...PEOPLE,
      ...CHATS.map((chat) => ({ name: chat.name, initials: chat.initials })),
      ...STORIES.map((story) => ({ name: story.name, initials: story.initials })),
    ];
    return (
      known.find((item) => item.name === name || name.startsWith(`${item.name} `))?.initials ??
      name
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    );
  }

  function openDemoProfile(name: string) {
    const fullName = fullDemoName(name);
    if (fullName === "You") {
      void navigate({ to: "/profile" });
      return;
    }
    setSelectedDemoName(fullName);
    setMenuPostId(undefined);
    demo(`${fullName} demo profile. Add friend from here when Community is real.`);
  }

  function pickPicture(kind: PictureKind, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      demo("Please choose a picture file. This demo does not upload it.");
      return;
    }
    const url = URL.createObjectURL(file);
    pictureUrls.current.add(url);
    if (kind === "post") {
      setPostPicture(url);
      setComposerOpen(true);
    }
    if (kind === "story") setStoryPicture(url);
    if (kind === "circle" && selectedCircle.current) {
      setCirclePictures((old) => ({ ...old, [selectedCircle.current]: url }));
    }
    demo("Picture preview is on this phone only. Demo only, nothing was uploaded.");
  }

  function publishDemoPost() {
    if (!postText.trim() && !postPicture) return;
    setPosts((old) => [
      {
        id: Date.now(),
        name: "You",
        time: "Now",
        initials: "M",
        text: postText.trim() || "My demo picture post.",
        likes: 0,
        imageUrl: postPicture,
      },
      ...old,
    ]);
    setPostText("");
    setPostPicture(undefined);
    setComposerOpen(false);
    demo("Your demo post is showing on this phone only. Nothing was uploaded.");
  }

  async function shareDemoPost(post: Post, choice: ShareChoice) {
    setMenuPostId(undefined);
    if (choice.kind === "feed") {
      setPosts((old) => [{ ...post, id: Date.now(), name: "You", initials: "M", time: "Now", text: `Shared from ${post.name}\n\n${post.text}`, likes: 0 }, ...old]);
      demo("Post shared to your demo feed.");
    } else if (choice.kind === "circle") {
      demo(`Post shared to ${choice.name} in this demo.`);
    } else if (choice.kind === "friend") {
      setChatMessages((old) => ({ ...old, [choice.name]: [...(old[choice.name] ?? []), `Shared from ${post.name}: ${post.text}`] }));
      demo(`Post sent to ${choice.name} in this demo.`);
    } else {
      try {
        if (navigator.share) await navigator.share({ title: "Mamagist Community", text: post.text, url: window.location.href });
        else await navigator.clipboard.writeText(`${post.text}\n${window.location.href}`);
        demo("Post is ready to share outside Mamagist.");
      } catch {
        demo("Sharing was cancelled.");
        return;
      }
    }
    setSharePostId(undefined);
  }

  function requestCards(compact = false) {
    if (requests.length === 0) {
      return (
        <p className="rounded-2xl border border-black/10 p-3 text-sm font-bold dark:border-white/15">
          No demo requests left.
        </p>
      );
    }
    return requests.map((person) => (
      <div
        key={person.id}
        className="flex items-center gap-2.5 rounded-2xl border border-black/10 bg-white p-2.5 dark:border-white/15 dark:bg-[#111111]"
      >
        <button
          type="button"
          aria-label={`Open ${person.name} profile`}
          onClick={() => openDemoProfile(person.name)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <Avatar initials={person.initials} size="h-12 w-12 text-sm" />
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-extrabold">{person.name}</span>
            {!compact && (
              <span className="block text-xs text-black/55 dark:text-white/55">
                sent you a friend request
              </span>
            )}
          </span>
        </button>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => {
              setRequests((old) => old.filter((item) => item.id !== person.id));
              demo(`${person.name} accepted in this demo.`);
            }}
            className="h-10 rounded-xl bg-[#7b1e2b] px-2.5 text-sm font-extrabold text-white"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => {
              setRequests((old) => old.filter((item) => item.id !== person.id));
              demo(`${person.name} declined in this demo.`);
            }}
            className="h-10 rounded-xl bg-black/5 px-2.5 text-sm font-extrabold dark:bg-white/10"
          >
            Decline
          </button>
        </div>
      </div>
    ));
  }

  return (
    <main className="min-h-screen bg-white text-black dark:bg-black dark:text-white">
      <input
        ref={postInput}
        type="file"
        accept="image/*"
        aria-label="Choose post picture"
        className="hidden"
        onChange={(event) => pickPicture("post", event)}
      />
      <input
        ref={storyInput}
        type="file"
        accept="image/*"
        aria-label="Choose story picture"
        className="hidden"
        onChange={(event) => pickPicture("story", event)}
      />
      <input
        ref={circleInput}
        type="file"
        accept="image/*"
        aria-label="Choose circle picture"
        className="hidden"
        onChange={(event) => pickPicture("circle", event)}
      />

      <div className="px-4 pt-3">
        <header className="flex items-center gap-2">
          <Heart className="h-6 w-6 shrink-0 text-[#7b1e2b]" strokeWidth={2.4} aria-hidden />
          <h1 className="min-w-0 flex-1 truncate text-2xl leading-none font-black tracking-tight">
            Mamagist
          </h1>
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => demo("Notifications will come with the real community. This is a demo.")}
            className="grid h-10 w-10 place-items-center text-[#7b1e2b]"
          >
            <Bell className="h-6 w-6" aria-hidden />
          </button>
        </header>

        <nav
          aria-label="Community"
          className="mt-2 grid grid-cols-5 border-b border-black/10 dark:border-white/15"
        >
          {tabs.map(({ id, label, Icon, badge }) => (
            <button
              key={id}
              type="button"
              aria-label={badge ? `${label}, ${badge} unread` : label}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => {
                if (id === "profile") void navigate({ to: "/profile" });
                else { setSelectedDemoName(undefined); setTab(id); setShowSaved(false); }
              }}
              className={`relative flex h-[52px] flex-col items-center justify-center gap-0.5 border-b-[3px] ${
                tab === id
                  ? "border-[#7b1e2b] text-[#7b1e2b]"
                  : "border-transparent text-black dark:text-white"
              }`}
            >
              <Icon
                className="h-[22px] w-[22px]"
                strokeWidth={tab === id ? 2.6 : 2}
                fill={id === "home" && tab === id ? WINE : "none"}
                aria-hidden
              />
              {badge > 0 && <span className="absolute top-0.5 right-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-black text-white">{badge}</span>}
              <span className="text-[10px] leading-none font-bold">{label}</span>
            </button>
          ))}
        </nav>

        <p
          role="status"
          className="mt-2 rounded-full bg-[#fff3ec] px-3 py-1.5 text-center text-xs font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
        >
          {notice}
        </p>
      </div>

      {selectedDemoName && (
        <section aria-label={`${selectedDemoName} profile`} className="pt-4">
          <div className="px-4">
            <button
              type="button"
              onClick={() => setSelectedDemoName(undefined)}
              className="flex items-center gap-2 font-extrabold text-[#7b1e2b]"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden /> Back
            </button>
            <div className="mt-4 flex flex-col items-center text-center">
              <Avatar initials={demoInitials(selectedDemoName)} size="h-24 w-24 text-2xl" />
              <h2 className="mt-3 text-2xl font-black">{selectedDemoName}</h2>
              <p className="mt-2 max-w-sm text-sm font-bold text-black/55 dark:text-white/55">
                Demo profile. Bio and location will show only if she adds them herself.
              </p>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRequestedNames((old) => ({
                    ...old,
                    [selectedDemoName]: !old[selectedDemoName],
                  }));
                  demo(
                    requestedNames[selectedDemoName]
                      ? `Request to ${selectedDemoName} removed in demo.`
                      : `Friend request sent to ${selectedDemoName} in demo.`,
                  );
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white"
              >
                <UserPlus className="h-5 w-5" aria-hidden />
                {requestedNames[selectedDemoName] ? "Requested" : "Add friend"}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (CHATS.some((chat) => chat.name === selectedDemoName)) {
                    setOpenChat(selectedDemoName);
                    setSelectedDemoName(undefined);
                    setTab("chat");
                  } else {
                    demo(`Add ${selectedDemoName} as a friend first, then you can chat.`);
                  }
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden /> Message
              </button>
              <button
                type="button"
                onClick={() => {
                  setFollowingNames((old) => ({
                    ...old,
                    [selectedDemoName]: !old[selectedDemoName],
                  }));
                  demo(
                    followingNames[selectedDemoName]
                      ? `You unfollowed ${selectedDemoName} in demo.`
                      : `You now follow ${selectedDemoName} in demo.`,
                  );
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
              >
                {followingNames[selectedDemoName] ? (
                  <UserMinus className="h-5 w-5" aria-hidden />
                ) : (
                  <UserCheck className="h-5 w-5" aria-hidden />
                )}
                {followingNames[selectedDemoName] ? "Unfollow" : "Follow"}
              </button>
              <button
                type="button"
                onClick={() => demo(`Report sent for ${selectedDemoName} in demo.`)}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
              >
                <Flag className="h-5 w-5" aria-hidden /> Report
              </button>
              <button
                type="button"
                onClick={() => {
                  setBlockedNames((old) => ({ ...old, [selectedDemoName]: true }));
                  setSelectedDemoName(undefined);
                  demo(`${selectedDemoName} blocked in this demo.`);
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold text-[#7b1e2b] dark:bg-white/10"
              >
                <Ban className="h-5 w-5" aria-hidden /> Block
              </button>
            </div>

            <h3 className="mt-7 text-[22px] font-black">Photos</h3>
            {posts.some((post) => post.name === selectedDemoName && post.imageUrl) ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {posts
                  .filter((post) => post.name === selectedDemoName && post.imageUrl)
                  .map((post) => (
                    <img
                      key={post.id}
                      src={post.imageUrl}
                      alt={`${selectedDemoName} photo`}
                      className="aspect-square w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]"
                    />
                  ))}
              </div>
            ) : (
              <p className="mt-2 font-bold text-black/55 dark:text-white/55">No demo photos yet.</p>
            )}

            <h3 className="mt-7 text-[22px] font-black">Friends</h3>
            <div className="mt-3 space-y-2.5">
              {[...REQUESTS, ...PEOPLE]
                .filter((person) => person.name !== selectedDemoName)
                .slice(0, 4)
                .map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    aria-label={`Open ${person.name} profile`}
                    onClick={() => openDemoProfile(person.name)}
                    className="flex w-full items-center gap-2.5 rounded-2xl border border-black/10 p-2.5 text-left dark:border-white/15"
                  >
                    <Avatar initials={person.initials} size="h-12 w-12 text-sm" />
                    <span className="font-extrabold">{person.name}</span>
                  </button>
                ))}
            </div>

            <h3 className="mt-7 text-[22px] font-black">Posts</h3>
          </div>
          <div className="mt-3 border-t border-black/10 dark:border-white/15">
            {posts.filter((post) => post.name === selectedDemoName && !hiddenPosts[post.id])
              .length ? (
              posts
                .filter((post) => post.name === selectedDemoName && !hiddenPosts[post.id])
                .map((post) => (
                  <article
                    key={post.id}
                    className="border-b border-black/10 px-4 py-3 dark:border-white/15"
                  >
                    <p className="text-xs font-bold text-black/55 dark:text-white/55">
                      {post.time} · Demo
                    </p>
                    <p className="mt-1 text-[15px] leading-relaxed">{post.text}</p>
                    {post.imageUrl && (
                      <PostImage src={post.imageUrl} alt="Demo post picture preview" authorName={post.name} onOpen={() => setViewerPostId(post.id)} />
                    )}
                  </article>
                ))
            ) : (
              <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">
                No demo posts yet.
              </p>
            )}
          </div>
        </section>
      )}

      {!selectedDemoName && tab === "home" && (
        <section aria-label="Community feed">
          <div className="px-4 pt-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Open your profile"
                onClick={() => void navigate({ to: "/profile" })}
              >
                <Avatar initials="M" imageUrl={profilePicture} />
              </button>
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="h-10 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-left text-sm text-black/65 dark:bg-[#1c1c1e] dark:text-white/65"
              >
                Share with mothers...
              </button>
              <button
                type="button"
                aria-label="Add post picture"
                onClick={() => postInput.current?.click()}
                className="grid h-10 w-10 shrink-0 place-items-center text-[#7b1e2b]"
              >
                <ImageIcon className="h-6 w-6" aria-hidden />
              </button>
            </div>

            {composerOpen && (
              <div className="mt-3 rounded-2xl border border-black/10 bg-white p-3 dark:border-white/15 dark:bg-[#111111]">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-black">Create demo post</h2>
                  <button
                    type="button"
                    aria-label="Close post composer"
                    onClick={() => setComposerOpen(false)}
                    className="grid h-10 w-10 place-items-center"
                  >
                    <X className="h-6 w-6" aria-hidden />
                  </button>
                </div>
                <label className="mt-3 block">
                  <span className="sr-only">Post words</span>
                  <textarea
                    value={postText}
                    onChange={(event) => setPostText(event.target.value)}
                    placeholder="Share with mothers..."
                    rows={3}
                    className="w-full resize-none rounded-2xl bg-[#fff3ec] p-3 text-[15px] text-black outline-none placeholder:text-black/50 dark:bg-[#1c1c1e] dark:text-white dark:placeholder:text-white/50"
                  />
                </label>
                {postPicture && (
                  <img
                    src={postPicture}
                    alt="Your chosen post picture preview"
                    className="mt-3 max-h-[560px] w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]"
                  />
                )}
                <div className="mt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => postInput.current?.click()}
                    className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
                  >
                    <Camera className="h-5 w-5" aria-hidden /> Add picture
                  </button>
                  <button
                    type="button"
                    disabled={!postText.trim() && !postPicture}
                    onClick={publishDemoPost}
                    className="h-11 flex-1 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white disabled:opacity-40"
                  >
                    Post demo
                  </button>
                </div>
                <p className="mt-3 text-center text-[13px] font-bold text-black/55 dark:text-white/55">
                  Demo only. Picture stays on this phone and is not uploaded.
                </p>
              </div>
            )}

            <div
              aria-label="Stories, scroll right for more"
              className="-mx-4 mt-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <div className="relative h-40 w-[104px] shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-b from-[#ffd3c0] via-[#ffe7d9] to-[#fff8f2] text-left text-black dark:from-[#4a1720] dark:via-[#2b1116] dark:to-[#171717] dark:text-white">
                <button
                  type="button"
                  aria-label="Create Story"
                  onClick={() => storyInput.current?.click()}
                  className="absolute inset-0 text-left"
                >
                  <span className="absolute inset-x-0 top-0 grid h-[104px] place-items-center">
                    <Avatar initials="M" imageUrl={profilePicture} size="h-14 w-14 text-lg" />
                  </span>
                  <span className="absolute inset-x-0 bottom-0 bg-[#fff8f2]/95 px-1 pt-4 pb-2 text-center text-[13px] font-extrabold text-black">
                    Create Story
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Add a story"
                  onClick={() => storyInput.current?.click()}
                  className="absolute top-[88px] left-1/2 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-full bg-[#7b1e2b] text-white ring-4 ring-white dark:ring-black"
                >
                  <Plus className="h-5 w-5" aria-hidden />
                </button>
              </div>

              {storyPicture && (
                <div className="relative h-40 w-[104px] shrink-0 snap-start overflow-hidden rounded-2xl bg-black text-left text-white">
                  <button type="button" aria-label="Open your story" onClick={() => setStoryIndex(0)} className="absolute inset-0 text-left">
                    <img src={storyPicture} alt="Your chosen story picture preview" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute right-2 bottom-2 left-2 truncate text-sm font-extrabold">Your Story</span>
                  </button>
                  <button type="button" aria-label="Add another story" onClick={() => storyInput.current?.click()} className="absolute right-2 bottom-9 grid h-8 w-8 place-items-center rounded-full bg-[#7b1e2b] text-white ring-2 ring-white">
                    <Plus className="h-5 w-5" aria-hidden />
                  </button>
                </div>
              )}
              {STORIES.map((story) => (
                <button
                  key={story.name}
                  type="button"
                  aria-label={`Open ${fullDemoName(story.name)} story`}
                  onClick={() =>
                    setStoryIndex(storyItems.findIndex((item) => item.id === `demo-story-${story.name}`))
                  }
                  className={`relative h-40 w-[104px] shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-br text-left text-white ${story.tone}`}
                >
                  <span className="absolute top-2 left-2 grid h-9 w-9 place-items-center rounded-full border-2 border-[#7b1e2b] bg-white text-[11px] font-black text-[#7b1e2b]">
                    {story.initials}
                  </span>
                  <Heart className="absolute top-1/2 left-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 text-white/25" aria-hidden />
                  <span className="absolute right-2 bottom-2 left-2">
                    <span className="block text-[11px] font-bold text-white/90">Demo story</span>
                    <span className="block truncate text-sm leading-tight font-extrabold">
                      {story.name}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            <p className="pt-1.5 text-xs text-black/55 dark:text-white/55">
              Sample stories for design testing. Not real posts.
            </p>
          </div>

          {showSaved && <h2 className="px-4 pt-4 text-2xl font-black">Saved posts</h2>}
          <div className="mt-3 border-t border-black/10 dark:border-white/15">
            {posts
              .filter(
                (post) =>
                  !blockedNames[post.name] &&
                  (showSaved ? saved[post.id] : !hiddenPosts[post.id]),
              )
              .map((post) => {
              const isLiked = Boolean(liked[post.id]);
              return (
                <article
                  key={post.id}
                  className="relative border-b border-black/10 px-4 py-3 dark:border-white/15"
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      aria-label={`Open ${post.name} profile`}
                      onClick={() => openDemoProfile(post.name)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <Avatar
                        initials={post.initials}
                        imageUrl={post.name === "You" ? profilePicture : undefined}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold">
                          {post.name}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
                          {post.time} · Demo <Globe2 className="h-3.5 w-3.5" aria-hidden />
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      aria-label={`More options for ${post.name} post`}
                      aria-expanded={menuPostId === post.id}
                      onClick={() => setMenuPostId(menuPostId === post.id ? undefined : post.id)}
                      className="grid h-10 w-10 place-items-center"
                    >
                      <MoreHorizontal className="h-6 w-6" aria-hidden />
                    </button>
                  </div>
                  {menuPostId === post.id && (
                    <div className="absolute top-12 right-4 z-20 w-56 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-xl dark:border-white/15 dark:bg-[#171717]">
                      <button type="button" onClick={() => { setSaved((old) => ({ ...old, [post.id]: !old[post.id] })); setMenuPostId(undefined); demo(saved[post.id] ? "Removed from Saved." : "Saved in this demo. Find Saved posts on your Profile."); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"><Bookmark className="h-5 w-5" aria-hidden />{saved[post.id] ? "Remove from Saved" : "Save post"}</button>
                      <button type="button" aria-label="Share post" onClick={() => { setMenuPostId(undefined); setSharePostId(post.id); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"><Share2 className="h-5 w-5" aria-hidden />Share</button>
                      {post.name !== "You" && <>
                        <button type="button" onClick={() => { setHiddenPosts((old) => ({ ...old, [post.id]: !old[post.id] })); setMenuPostId(undefined); demo(hiddenPosts[post.id] ? "Post is back in your demo feed." : "Post hidden from your demo feed."); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold">{hiddenPosts[post.id] ? <Eye className="h-5 w-5" aria-hidden /> : <EyeOff className="h-5 w-5" aria-hidden />}{hiddenPosts[post.id] ? "Unhide this post" : "Hide this post"}</button>
                        <button type="button" onClick={() => { setFollowingNames((old) => ({ ...old, [post.name]: !old[post.name] })); setMenuPostId(undefined); demo(followingNames[post.name] ? `You unfollowed ${post.name} in demo.` : `You now follow ${post.name} in demo.`); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold">{followingNames[post.name] ? <UserMinus className="h-5 w-5" aria-hidden /> : <UserCheck className="h-5 w-5" aria-hidden />}{followingNames[post.name] ? `Unfollow ${post.name}` : `Follow ${post.name}`}</button>
                        <button type="button" onClick={() => { setMenuPostId(undefined); demo("Report sent in this demo."); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"><Flag className="h-5 w-5" aria-hidden />Report</button>
                        <button type="button" onClick={() => { setBlockedNames((old) => ({ ...old, [post.name]: true })); setMenuPostId(undefined); demo(`${post.name} blocked in this demo.`); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"><Ban className="h-5 w-5" aria-hidden />Block {post.name}</button>
                      </>}
                      {post.name === "You" && <>
                        <button type="button" onClick={() => { setEditingPostId(post.id); setEditDraft(post.text); setMenuPostId(undefined); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"><Pencil className="h-5 w-5" aria-hidden />Edit post</button>
                        <button type="button" onClick={() => { setPosts((old) => old.filter((item) => item.id !== post.id)); setMenuPostId(undefined); demo("Demo post deleted."); }} className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold text-[#7b1e2b]"><Trash2 className="h-5 w-5" aria-hidden />Delete post</button>
                      </>}
                    </div>
                  )}
                  {editingPostId === post.id ? (
                    <div className="mt-3">
                      <label className="block">
                        <span className="sr-only">Edit post words</span>
                        <textarea
                          value={editDraft}
                          onChange={(event) => setEditDraft(event.target.value)}
                          rows={3}
                          className="w-full resize-none rounded-2xl bg-[#fff3ec] p-3 text-[15px] outline-none dark:bg-[#1c1c1e]"
                        />
                      </label>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={!editDraft.trim() && !post.imageUrl}
                          onClick={() => {
                            setPosts((old) =>
                              old.map((item) =>
                                item.id === post.id ? { ...item, text: editDraft.trim() } : item,
                              ),
                            );
                            setEditingPostId(undefined);
                            demo("Demo post updated.");
                          }}
                          className="h-11 flex-1 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white disabled:opacity-40"
                        >
                          Save changes
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPostId(undefined)}
                          className="h-11 flex-1 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-2 text-[15px] leading-relaxed">{post.text}</p>
                  )}
                  {post.imageUrl && (
                    <PostImage src={post.imageUrl} alt="Demo post picture preview" authorName={post.name} onOpen={() => setViewerPostId(post.id)} />
                  )}
                  <div className="mt-2 grid grid-cols-3 text-sm font-semibold text-black/70 dark:text-white/70">
                    <button
                      type="button"
                      aria-label={`Like ${post.name} post`}
                      aria-pressed={isLiked}
                      onClick={() => setLiked((old) => ({ ...old, [post.id]: !old[post.id] }))}
                      className={`flex min-h-10 items-center gap-1.5 ${isLiked ? "text-[#7b1e2b]" : ""}`}
                    >
                      <Heart className="h-5 w-5" fill={isLiked ? WINE : "none"} aria-hidden />
                      {post.likes + (isLiked ? 1 : 0)}
                    </button>
                    <button
                      type="button"
                      onClick={() => demo("Comments open when the real community starts.")}
                      className="flex min-h-10 items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="h-5 w-5" aria-hidden /> Comment
                    </button>
                    <button
                      type="button"
                      aria-label={`Share ${post.name} post`}
                      onClick={() => setSharePostId(post.id)}
                      className="flex min-h-10 items-center justify-end gap-1.5"
                    >
                      <Share2 className="h-5 w-5" aria-hidden /> Share
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <section aria-label="Friend requests" className="px-4 pt-5">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-[22px] leading-none font-black">Friend Requests</h2>
              <span className="text-sm font-extrabold text-[#7b1e2b]">Demo</span>
            </div>
            <div className="mt-3 space-y-2.5">{requestCards(true)}</div>
            <button
              type="button"
              onClick={() => setTab("friends")}
              className="mt-3 h-11 w-full rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
            >
              See people you may know
            </button>
          </section>
        </section>
      )}

      {!selectedDemoName && tab === "friends" && (
        <section aria-label="Friends" className="px-4 pt-4">
          <h2 className="text-2xl leading-none font-black">Friend Requests</h2>
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/65">
            Demo requests. No real mother can see this yet.
          </p>
          <div className="mt-4 space-y-2.5">{requestCards()}</div>

          <h3 className="mt-6 text-[22px] font-black">People you may know</h3>
          <div className="mt-3 space-y-3">
            {PEOPLE.map((person) => (
              <div
                key={person.id}
                className="flex items-center gap-2.5 rounded-2xl border border-black/10 bg-white p-2.5 dark:border-white/15 dark:bg-[#111111]"
              >
                <button
                  type="button"
                  aria-label={`Open ${person.name} profile`}
                  onClick={() => openDemoProfile(person.name)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <Avatar initials={person.initials} size="h-12 w-12 text-sm" />
                  <span className="truncate text-[15px] font-extrabold">{person.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdded((old) => ({ ...old, [person.id]: !old[person.id] }));
                    demo(
                      added[person.id]
                        ? `Request to ${person.name} removed in demo.`
                        : `Friend request sent to ${person.name} in demo.`,
                    );
                  }}
                  className={`flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-2.5 text-sm font-extrabold ${
                    added[person.id]
                      ? "bg-black/5 dark:bg-white/10"
                      : "bg-[#7b1e2b] text-white"
                  }`}
                >
                  <UserPlus className="h-5 w-5" aria-hidden />
                  {added[person.id] ? "Requested" : "Add"}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {!selectedDemoName && tab === "circles" && (
        <section aria-label="Circles" className="px-4 pt-4">
          <h2 className="text-2xl leading-none font-black">Circles</h2>
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/65">
            Small mother groups. Demo only for now.
          </p>
          <div className="mt-4 space-y-2.5">
            {CIRCLES.map((circle) => (
              <div
                key={circle.id}
                className="overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/15 dark:bg-[#111111]"
              >
                <div className="relative h-28 bg-gradient-to-br from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b]">
                  {circlePictures[circle.id] ? (
                    <img
                      src={circlePictures[circle.id]}
                      alt={`${circle.name} circle picture preview`}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : (
                    <span className="absolute inset-0 grid place-items-center text-7xl font-black text-white/30">
                      {circle.initials}
                    </span>
                  )}
                  <span className="absolute top-3 right-3 rounded-md bg-black/75 px-2 py-1 text-[10px] font-black tracking-wide text-white">
                    DEMO
                  </span>
                </div>
                <div className="p-3">
                  <h3 className="text-base font-black">{circle.name}</h3>
                  <p className="mt-1 text-sm text-black/60 dark:text-white/65">{circle.detail}</p>
                  <p className="mt-1 text-sm font-bold text-[#7b1e2b]">{circle.members}</p>
                  <div className="mt-3 flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => demo(`${circle.name} circle is a demo sample.`)}
                      className="h-11 flex-1 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white"
                    >
                      Open demo circle
                    </button>
                    <button
                      type="button"
                      aria-label={`Choose ${circle.name} circle picture`}
                      onClick={() => {
                        selectedCircle.current = circle.id;
                        circleInput.current?.click();
                      }}
                      className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
                    >
                      <Camera className="h-5 w-5" aria-hidden /> Picture
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-4 text-center text-[13px] font-bold text-black/55 dark:text-white/55">
            Circle picture preview stays on this phone. Nothing is uploaded.
          </p>
        </section>
      )}

      {!selectedDemoName && tab === "chat" && !openChat && (
        <section aria-label="Chats" className="px-4 pt-4">
          <h2 className="text-2xl leading-none font-black">Chats</h2>
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/65">
            Friend chats will live here. Demo samples only.
          </p>
          <div className="mt-3 divide-y divide-black/10 dark:divide-white/15">
            {CHATS.map((chat) => (
              <div key={chat.name} className="flex w-full items-center gap-2.5 py-3">
                <button
                  type="button"
                  aria-label={`Open ${chat.name} profile`}
                  onClick={() => openDemoProfile(chat.name)}
                >
                  <Avatar initials={chat.initials} size="h-12 w-12 text-sm" />
                </button>
                <button
                  type="button"
                  aria-label={`Open chat with ${chat.name}`}
                  onClick={() => setOpenChat(chat.name)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-[15px] font-extrabold">{chat.name}</span>
                  <span className="block truncate text-[13px] text-black/55 dark:text-white/55">
                    {chatMessages[chat.name]?.at(-1) ?? chat.text}
                  </span>
                </button>
                <span className="text-xs font-bold text-[#7b1e2b]">{chat.time}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {!selectedDemoName && tab === "chat" && openChat && (
        <section aria-label={`Conversation with ${openChat}`} className="px-4 pt-4">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Back to chats"
              onClick={() => setOpenChat(undefined)}
              className="grid h-10 w-10 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Open ${openChat} profile`}
              onClick={() => openDemoProfile(openChat)}
              className="flex min-w-0 items-center gap-2.5 text-left"
            >
              <Avatar
                initials={CHATS.find((chat) => chat.name === openChat)?.initials ?? "M"}
                size="h-10 w-10 text-xs"
              />
              <span className="min-w-0">
                <span className="block truncate text-base font-black">{openChat}</span>
                <span className="block text-xs text-black/55 dark:text-white/55">
                  Demo conversation
                </span>
              </span>
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            <p className="max-w-[82%] rounded-2xl rounded-bl-md bg-[#fff3ec] px-3 py-2 text-[15px] dark:bg-[#1c1c1e]">
              {CHATS.find((chat) => chat.name === openChat)?.text}
            </p>
            {(chatMessages[openChat] ?? []).map((message, index) => (
              <p
                key={`${message}-${index}`}
                className="ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-[#7b1e2b] px-3 py-2 text-[15px] text-white"
              >
                {message}
              </p>
            ))}
          </div>

          <form
            className="mt-4 flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const message = chatDraft.trim();
              if (!message) return;
              setChatMessages((old) => ({
                ...old,
                [openChat]: [...(old[openChat] ?? []), message],
              }));
              setChatDraft("");
              demo("Demo message stays on this phone only. Nothing was sent.");
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">Message {openChat}</span>
              <input
                value={chatDraft}
                onChange={(event) => setChatDraft(event.target.value)}
                placeholder="Write a message..."
                className="h-11 w-full rounded-full bg-[#f7f0ed] px-4 text-[15px] outline-none placeholder:text-black/50 dark:bg-[#1c1c1e] dark:placeholder:text-white/50"
              />
            </label>
            <button
              type="submit"
              aria-label="Send demo message"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#7b1e2b] text-white"
            >
              <Send className="h-5 w-5" aria-hidden />
            </button>
          </form>
          <p className="mt-2 text-center text-xs font-bold text-black/55 dark:text-white/55">
            Demo only. Nothing is sent to a real mother yet.
          </p>
        </section>
      )}
      {storyIndex !== undefined && storyItems.length > 0 && (
        <StoryViewer
          stories={storyItems}
          startIndex={storyIndex}
          onClose={() => setStoryIndex(undefined)}
          onAddStory={() => {
            setStoryIndex(undefined);
            storyInput.current?.click();
          }}
          onOpenProfile={(item) => {
            setStoryIndex(undefined);
            openDemoProfile(item.authorName);
          }}
        />
      )}
      {viewerPost?.imageUrl && (
        <PictureViewer
          src={viewerPost.imageUrl}
          authorName={viewerPost.name}
          caption={viewerPost.text}
          likeCount={viewerPost.likes + (liked[viewerPost.id] ? 1 : 0)}
          liked={Boolean(liked[viewerPost.id])}
          commentCount={0}
          onClose={() => setViewerPostId(undefined)}
          onLike={() => setLiked((old) => ({ ...old, [viewerPost.id]: !old[viewerPost.id] }))}
          onComment={() => { setViewerPostId(undefined); demo("Comments open when the real community starts."); }}
        />
      )}
      {shareTarget && (
        <ShareSheet
          authorName={shareTarget.name}
          circles={CIRCLES.map((circle) => ({ id: circle.id, name: circle.name }))}
          friends={CHATS.map((chat) => ({ id: chat.name, name: chat.name, avatar: <Avatar initials={chat.initials} size="h-10 w-10 text-xs" /> }))}
          onClose={() => setSharePostId(undefined)}
          onShare={(choice) => void shareDemoPost(shareTarget, choice)}
        />
      )}
    </main>
  );
}


export function CommunityPage() {
  const { user, loading } = useAuth();
  const [initialView] = useState<CommunityInitialView | undefined>(() => {
    const view = new URLSearchParams(window.location.search).get("view");
    return view === "saved" || view === "reports" ? view : undefined;
  });
  const [state, setState] = useState<CommunityLoad>();
  const reload = useCallback(async () => {
    if (!user) {
      setState({ mode: "demo", reason: "signed-out" });
      return;
    }
    setState(await loadCommunity(user.id));
  }, [user]);

  useEffect(() => {
    if (!loading) void reload();
  }, [loading, reload]);

  if (loading || !state) {
    return (
      <main className="grid min-h-screen place-items-center bg-white text-black dark:bg-black dark:text-white">
        <p className="font-extrabold text-[#7b1e2b]">Loading Community...</p>
      </main>
    );
  }
  if (state.mode === "consent" && user) {
    return <CommunityConsent userId={user.id} me={state.me} onJoined={reload} />;
  }
  if (state.mode === "real" && user) {
    return <RealCommunityPage userId={user.id} data={state} reload={reload} initialView={initialView} />;
  }
  return <DemoCommunityPage initialView={initialView} />;
}
