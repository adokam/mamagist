// Community loads the real social backend after the migration is applied.
// Until then, or if loading fails, it clearly falls back to the approved
// demo design so the app does not break.
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowLeft,
  Ban,
  Bell,
  Bookmark,
  Camera,
  Download,
  Eye,
  EyeOff,
  Flag,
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

import { LogoMark } from "@/components/Logo";
import { useAuth } from "@/features/auth/AuthProvider";

import { AudienceIcon, AudiencePill, AudienceSelector } from "./AudienceSelector";
import {
  isLimitedAudience,
  PUBLIC_AUDIENCE,
  type AudiencePerson,
  type AudienceSelection,
  type PostAudience,
} from "./audience";
import { ComposerBar, FullCreatePostPage, type CreatePostDraft } from "./CreatePost";
import { PostBodyText } from "./PostBodyText";
import { SafeText } from "./SafeText";
import { DemoCircles } from "./DemoCircles";
import { INITIAL_DEMO_CIRCLES, type DemoCircle } from "./demoCirclesData";
import { InviteMotherButton } from "./InviteMother";
import { CommentSheet } from "./CommentThread";
import {
  cacheCommunityForSession,
  communityQueryKey,
  loadCommunity,
  readCommunitySessionCache,
  type CommunityComment,
  type CommunityLoad,
  type Person,
} from "./communityApi";
import { NameWithBadge } from "./Identity";
import { SocialProfile } from "./SocialProfile";
import { UsernameField, type UsernameAvailability } from "./UsernameField";
import {
  isReservedUsername,
  normalizeUsername,
  suggestUsername,
  validateDisplayName,
  validateUsername,
} from "./username";
import { FacebookTimestamp, POST_LIST_CLASS, POST_SECTION_CLASS } from "./timestamp";
import {
  PictureViewer,
  PostImage,
  savePhotoToPhone,
  ShareSheet,
  StoryViewer,
  useCommunityBackClose,
  type ShareChoice,
  type StoryViewerItem,
} from "./PostMedia";
import {
  communitySearchFromLocation,
  parseCommunitySearch,
  type CommunityLocation,
  type CommunityLocationPatch,
} from "./communityNavigation";
import {
  CommunityConsent,
  RealCommunityPage,
  type CommunityInitialView,
} from "./RealCommunityPage";

type Tab = "home" | "friends" | "circles" | "chat" | "notifications";
type PictureKind = "post" | "story" | "circle";

type Post = {
  id: number;
  name: string;
  username?: string;
  isVerified?: boolean;
  createdAt: string;
  initials: string;
  text: string;
  likes: number;
  imageUrl?: string | undefined;
  lifeEvent?: string | null;
  circleId?: string | null;
  audience: PostAudience;
  audienceIncludeIds: string[];
  audienceExcludeIds: string[];
  sharedOriginal?: Post | null;
  sharedOriginalUnavailable?: boolean;
};

const WINE = "#7b1e2b";

const INITIAL_POSTS: Post[] = [
  {
    id: 4,
    name: "Mamagist",
    username: "mamagist",
    isVerified: true,
    createdAt: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
    initials: "M",
    text: "Welcome to Mamagist Community. This is where mothers support each other. Demo post only.",
    likes: 42,
    audience: "public",
    audienceIncludeIds: [],
    audienceExcludeIds: [],
  },
  {
    id: 5,
    name: "Debby",
    username: "debby",
    isVerified: true,
    createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    initials: "D",
    text: "I am Debby, your Mamagist guide. Ask me in Ask Debby when you need help. Demo post only.",
    likes: 35,
    audience: "public",
    audienceIncludeIds: [],
    audienceExcludeIds: [],
  },
  {
    id: 1,
    name: "Chiamaka O.",
    username: "chiamakao",
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    initials: "CO",
    text: "Any tips for soothing a fussy newborn at night? We are in the thick of it!",
    likes: 18,
    audience: "public",
    audienceIncludeIds: [],
    audienceExcludeIds: [],
  },
  {
    id: 2,
    name: "Aisha Bello",
    username: "aishabello",
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    initials: "AB",
    text: "My check-up went well today. How are you all feeling?",
    likes: 24,
    audience: "public",
    audienceIncludeIds: [],
    audienceExcludeIds: [],
  },
  {
    id: 3,
    name: "Blessing E.",
    username: "blessinge",
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    initials: "BE",
    text: "What is your go-to food idea for toddlers? I need fresh inspiration.",
    likes: 12,
    audience: "public",
    audienceIncludeIds: [],
    audienceExcludeIds: [],
  },
  {
    id: 101,
    name: "Aisha Bello",
    username: "aishabello",
    createdAt: new Date(Date.now() - 45 * 60 * 1000).toISOString(),
    initials: "AB",
    text: "Daily Help demo post. What helped your baby sleep better last night?",
    likes: 9,
    audience: "public",
    audienceIncludeIds: [],
    audienceExcludeIds: [],
    circleId: "daily-help",
  },
  {
    id: 102,
    name: "Chiamaka O.",
    username: "chiamakao",
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    initials: "CO",
    text: "Daily Help demo post. Small reminder to drink water and rest when you can.",
    likes: 14,
    audience: "public",
    audienceIncludeIds: [],
    audienceExcludeIds: [],
    circleId: "daily-help",
  },
  {
    id: 103,
    name: "Blessing E.",
    username: "blessinge",
    createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
    initials: "BE",
    text: "Mother Support demo post. You are not alone today.",
    likes: 11,
    audience: "public",
    audienceIncludeIds: [],
    audienceExcludeIds: [],
    circleId: "mother-support",
  },
];

const REQUESTS = [
  { id: 1, name: "Nneka James", username: "nnekajames", initials: "NJ" },
  { id: 2, name: "Funke Ade", username: "funkeade", initials: "FA" },
];

// Name, username and photo only here. Week, stage and place belong on a
// mother's profile, only if she chooses to put them there herself.
const PEOPLE = [
  {
    id: 3,
    name: "Mariam Sule",
    username: "mariamsule",
    initials: "MS",
    reason: "2 mutual friends",
    score: 240,
  },
  {
    id: 4,
    name: "Grace Ade",
    username: "graceade",
    initials: "GA",
    reason: "In Daily Help with you",
    score: 90,
  },
  {
    id: 5,
    name: "Zainab Musa",
    username: "zainabmusa",
    initials: "ZM",
    reason: "Follows you",
    score: 60,
  },
  {
    id: 6,
    name: "Adaeze Okafor",
    username: "adaezeokafor",
    initials: "AO",
    reason: "New on Mamagist",
    score: 30,
  },
  {
    id: 7,
    name: "Halima Yusuf",
    username: "halimayusuf",
    initials: "HY",
    reason: "New on Mamagist",
    score: 20,
  },
];

const STORIES = [
  {
    name: "Mamagist",
    initials: "M",
    isVerified: true,
    tone: "from-[#7b1e2b] via-[#a33a47] to-[#ffd3c0]",
  },
  {
    name: "Debby",
    initials: "D",
    isVerified: true,
    tone: "from-[#5c1420] via-[#7b1e2b] to-[#f4b183]",
  },
  {
    name: "Chiamaka",
    initials: "CO",
    isVerified: false,
    tone: "from-[#ffe7d9] via-[#f4b183] to-[#7b1e2b]",
  },
  {
    name: "Aisha",
    isVerified: false,
    initials: "AB",
    tone: "from-[#ffd3c0] via-[#e8a07d] to-[#7b1e2b]",
  },
  {
    name: "Blessing",
    isVerified: false,
    initials: "BE",
    tone: "from-[#fff3ec] via-[#f0a868] to-[#7b1e2b]",
  },
  {
    name: "Nneka",
    isVerified: false,
    initials: "NJ",
    tone: "from-[#ffe7d9] via-[#d97b6c] to-[#7b1e2b]",
  },
  {
    name: "Funke",
    isVerified: false,
    initials: "FA",
    tone: "from-[#ffd3c0] via-[#c96f5a] to-[#5c1420]",
  },
  {
    name: "Mariam",
    isVerified: false,
    initials: "MS",
    tone: "from-[#fff3ec] via-[#e8a07d] to-[#7b1e2b]",
  },
  {
    name: "Grace",
    isVerified: false,
    initials: "GA",
    tone: "from-[#ffe7d9] via-[#f4b183] to-[#5c1420]",
  },
  {
    name: "Zainab",
    isVerified: false,
    initials: "ZM",
    tone: "from-[#ffd3c0] via-[#d97b6c] to-[#7b1e2b]",
  },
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
  {
    name: "Mamagist",
    username: "mamagist",
    isVerified: true,
    text: "Welcome to Mamagist Community.",
    createdAt: new Date(Date.now() - 60 * 1000).toISOString(),
    initials: "M",
  },
  {
    name: "Debby",
    username: "debby",
    isVerified: true,
    text: "Ask me in Ask Debby when you need help.",
    createdAt: new Date(Date.now() - 90 * 1000).toISOString(),
    initials: "D",
  },
  {
    name: "Chiamaka O.",
    username: "chiamakao",
    isVerified: false,
    text: "How is baby kicking today?",
    createdAt: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    initials: "CO",
  },
  {
    name: "Aisha Bello",
    username: "aishabello",
    isVerified: false,
    text: "I packed my hospital bag already.",
    createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    initials: "AB",
  },
  {
    name: "Blessing E.",
    username: "blessinge",
    isVerified: false,
    text: "Thank you for checking on me.",
    createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
    initials: "BE",
  },
];

const DEMO_IDENTITIES: Record<string, { username: string; isVerified?: boolean }> = {
  Mamagist: { username: "mamagist", isVerified: true },
  Debby: { username: "debby", isVerified: true },
  "Chiamaka O.": { username: "chiamakao" },
  "Aisha Bello": { username: "aishabello" },
  "Blessing E.": { username: "blessinge" },
  "Nneka James": { username: "nnekajames" },
  "Funke Ade": { username: "funkeade" },
  "Mariam Sule": { username: "mariamsule" },
  "Grace Ade": { username: "graceade" },
  "Zainab Musa": { username: "zainabmusa" },
  "Adaeze Okafor": { username: "adaezeokafor" },
  "Halima Yusuf": { username: "halimayusuf" },
};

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

function demoPerson(name: string, initials: string): Person {
  const identity = DEMO_IDENTITIES[name];
  return {
    id: `demo-${name}`,
    name,
    username: identity?.username ?? null,
    isVerified: identity?.isVerified ?? false,
    avatarUrl: null,
    initials,
  };
}

function demoComment(
  id: string,
  postId: number,
  name: string,
  initials: string,
  body: string,
  parentCommentId: string | null = null,
  reactionCounts: CommunityComment["reactionCounts"] = {},
): CommunityComment {
  return {
    id,
    postId: String(postId),
    userId: `demo-${name}`,
    parentCommentId,
    body,
    createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    author: demoPerson(name, initials),
    reactionCounts,
    myReaction: null,
  };
}

const INITIAL_DEMO_COMMENTS: Record<number, CommunityComment[]> = {
  4: [
    demoComment("demo-c6", 4, "Debby", "D", "Welcome, mothers. We are glad you are here.", null, {
      love: 8,
    }),
  ],
  5: [
    demoComment("demo-c7", 5, "Mamagist", "M", "Debby is here to guide you, day and night.", null, {
      like: 6,
    }),
  ],
  1: [
    demoComment(
      "demo-c1",
      1,
      "Aisha Bello",
      "AB",
      "Try a calm feed and burp before sleep. You are doing well.",
      null,
      { like: 4, love: 2 },
    ),
    demoComment(
      "demo-c2",
      1,
      "Blessing E.",
      "BE",
      "Aisha Bello thank you, this helped us too.",
      "demo-c1",
      { like: 1 },
    ),
    demoComment(
      "demo-c3",
      1,
      "Mariam Sule",
      "MS",
      "Some nights are just hard. Rest when baby rests if you can.",
      null,
      { care: 3 },
    ),
  ],
  2: [
    demoComment("demo-c4", 2, "Chiamaka O.", "CO", "Glad it went well. We are fine here.", null, {
      love: 2,
    }),
  ],
  3: [
    demoComment("demo-c5", 3, "Grace Ade", "GA", "Soft yam and egg works for us.", null, {
      like: 2,
      haha: 1,
    }),
  ],
};

function DemoCommunityPage({
  initialView,
  location,
  onLocationChange,
}: {
  initialView?: CommunityInitialView | undefined;
  location?: CommunityLocation | undefined;
  onLocationChange?: (patch: CommunityLocationPatch, replace?: boolean) => void;
}) {
  const navigate = useNavigate();
  const [tab, setTabState] = useState<Tab>(
    location && location.tab !== "saved" ? location.tab : "home",
  );
  const [joinedDemo, setJoinedDemo] = useState(false);
  const [demoName, setDemoName] = useState("");
  const [demoUsername, setDemoUsername] = useState("");
  const [demoUsernameTouched, setDemoUsernameTouched] = useState(false);
  const [demoUsernameStatus, setDemoUsernameStatus] = useState<
    "idle" | "checking" | UsernameAvailability
  >("idle");
  const [demoBio, setDemoBio] = useState("");
  const [demoLocation, setDemoLocation] = useState("");
  const [demoAgreed, setDemoAgreed] = useState(false);
  const [demoPictureSkipped, setDemoPictureSkipped] = useState(false);
  const [peopleSearch, setPeopleSearch] = useState("");
  const [notice, setNotice] = useState("Demo preview. Sample mothers only, not real posts yet.");
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [liked, setLiked] = useState<Record<number, boolean>>({});
  const [saved, setSaved] = useState<Record<number, boolean>>({});
  const [showSaved, setShowSavedState] = useState(
    location?.tab === "saved" || initialView === "saved",
  );
  const [menuPostId, setMenuPostId] = useState<number>();
  const [viewerPostId, setViewerPostId] = useState<number>();
  const [commentPostId, setCommentPostId] = useState<number>();
  const [demoComments, setDemoComments] = useState(INITIAL_DEMO_COMMENTS);
  const [storyIndex, setStoryIndex] = useState<number>();
  const [sharePostId, setSharePostId] = useState<number>();
  const [editingPostId, setEditingPostId] = useState<number>();
  const [editDraft, setEditDraft] = useState("");
  const [hiddenPosts, setHiddenPosts] = useState<Record<number, boolean>>({});
  const [followingNames, setFollowingNames] = useState<Record<string, boolean>>({});
  const [requestedNames, setRequestedNames] = useState<Record<string, boolean>>({});
  const [selectedDemoName, setSelectedDemoNameState] = useState<string | undefined>(() =>
    location?.person === "you"
      ? "You"
      : Object.entries(DEMO_IDENTITIES).find(
          ([, identity]) => identity.username === location?.person,
        )?.[0],
  );
  const [blockedNames, setBlockedNames] = useState<Record<string, boolean>>({});
  const [requests, setRequests] = useState(REQUESTS);
  const [added, setAdded] = useState<Record<number, boolean>>({});
  const [removedDemoSuggestions, setRemovedDemoSuggestions] = useState<number[]>([]);
  const [demoCircles, setDemoCircles] = useState<DemoCircle[]>(INITIAL_DEMO_CIRCLES);
  const [openChat, setOpenChatState] = useState<string | undefined>(
    () => CHATS.find((chat) => chat.username === location?.chat)?.name,
  );
  const [chatDraft, setChatDraft] = useState("");
  const [chatMessages, setChatMessages] = useState<Record<string, string[]>>({});
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerLifeEvent, setComposerLifeEvent] = useState(false);
  const [composerFile, setComposerFile] = useState<File>();
  const [composerCircleId, setComposerCircleId] = useState<string | null>(null);
  const [closeFriendIds, setCloseFriendIds] = useState<string[]>([]);
  const [defaultAudience, setDefaultAudience] = useState<AudienceSelection>(PUBLIC_AUDIENCE);
  const [editAudience, setEditAudience] = useState<AudienceSelection>(PUBLIC_AUDIENCE);
  const [editAudienceOpen, setEditAudienceOpen] = useState(false);
  const [changeAudiencePostId, setChangeAudiencePostId] = useState<number>();
  const [helperPanelOpen, setHelperPanelOpen] = useState(false);
  const [profilePicture, setProfilePicture] = useState<string>();
  const [storyPicture, setStoryPicture] = useState<string>();
  const [circlePictures, setCirclePictures] = useState<Record<string, string>>({});
  const pictureUrls = useRef(new Set<string>());
  const postInput = useRef<HTMLInputElement>(null);
  const storyInput = useRef<HTMLInputElement>(null);
  const circleInput = useRef<HTMLInputElement>(null);
  const selectedCircle = useRef<string>("");
  const locationChangeRef = useRef(onLocationChange);
  locationChangeRef.current = onLocationChange;
  function changeLocation(patch: CommunityLocationPatch, replace = false) {
    locationChangeRef.current?.(patch, replace);
  }
  function setTab(next: Tab) {
    setTabState(next);
    setShowSavedState(false);
    setSelectedDemoNameState(undefined);
    setOpenChatState(undefined);
    changeLocation({
      tab: next,
      person: undefined,
      chat: undefined,
      circle: undefined,
      circleTab: undefined,
      circles: next === "circles" ? (location?.circles ?? "yours") : undefined,
    });
  }
  function setShowSaved(next: boolean) {
    setShowSavedState(next);
    if (next) {
      setTabState("home");
      changeLocation({ tab: "saved", person: undefined, chat: undefined });
    }
  }
  function setSelectedDemoName(next: string | undefined) {
    setSelectedDemoNameState(next);
    changeLocation({
      person: next
        ? next === demoName || next === "You"
          ? "you"
          : (DEMO_IDENTITIES[next]?.username ?? next.toLowerCase().replace(/[^a-z0-9]+/g, ""))
        : undefined,
    });
  }
  function setOpenChat(next: string | undefined) {
    setOpenChatState(next);
    setTabState("chat");
    setSelectedDemoNameState(undefined);
    changeLocation({
      tab: "chat",
      chat: next ? CHATS.find((chat) => chat.name === next)?.username : undefined,
      person: undefined,
    });
  }

  useEffect(() => {
    const urls = pictureUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const viewerPost = posts.find((post) => post.id === viewerPostId);
  const shareTarget = posts.find((post) => post.id === sharePostId);
  const commentPost = posts.find((post) => post.id === commentPostId);
  const storyItems: StoryViewerItem[] = [
    ...(storyPicture
      ? [
          {
            id: "your-demo-story",
            authorName: "You",
            imageUrl: storyPicture,
            avatarUrl: profilePicture,
            initials: "M",
            caption: "Your demo story. Nothing was uploaded.",
            createdAt: new Date().toISOString(),
            own: true,
          },
        ]
      : []),
    ...STORIES.map((story, index) => ({
      id: `demo-story-${story.name}`,
      authorName: fullDemoName(story.name),
      authorVerified: story.isVerified,
      initials: story.initials,
      caption: "Demo story. Sample mother only.",
      createdAt: new Date(Date.now() - (index + 1) * 60 * 60 * 1000).toISOString(),
      tone: story.tone,
    })),
  ];
  useCommunityBackClose(Boolean(menuPostId), () => setMenuPostId(undefined));
  useCommunityBackClose(!onLocationChange && Boolean(selectedDemoName), () =>
    setSelectedDemoNameState(undefined),
  );
  useCommunityBackClose(!onLocationChange && Boolean(openChat), () => setOpenChatState(undefined));
  useEffect(() => {
    if (!location) return;
    setTabState(location.tab === "saved" ? "home" : location.tab);
    setShowSavedState(location.tab === "saved");
    setSelectedDemoNameState(
      location.person === "you"
        ? demoName || "You"
        : Object.entries(DEMO_IDENTITIES).find(
            ([, identity]) => identity.username === location.person,
          )?.[0],
    );
    setOpenChatState(CHATS.find((chat) => chat.username === location.chat)?.name);
  }, [demoName, location?.chat, location?.person, location?.tab]);
  useEffect(() => {
    if (
      location?.person &&
      location.person !== "you" &&
      !Object.values(DEMO_IDENTITIES).some((identity) => identity.username === location.person)
    ) {
      setSelectedDemoNameState(undefined);
      changeLocation({ person: undefined }, true);
    }
    if (location?.chat && !CHATS.some((chat) => chat.username === location.chat)) {
      setOpenChatState(undefined);
      changeLocation({ tab: "chat", chat: undefined }, true);
    }
  }, [location?.chat, location?.person]);
  const tabs = [
    { id: "home" as Tab, label: "Home", Icon: House, badge: 0 },
    { id: "friends" as Tab, label: "Friends", Icon: Users, badge: requests.length },
    { id: "circles" as Tab, label: "Circles", Icon: UsersRound, badge: 0 },
    { id: "chat" as Tab, label: "Chat", Icon: MessageCircle, badge: CHATS.length },
    { id: "notifications" as Tab, label: "Notifications", Icon: Bell, badge: 0 },
  ];

  function demo(message: string) {
    setNotice(message);
  }

  const demoAudienceFriends: AudiencePerson[] = (() => {
    const seen = new Set<string>();
    const people: AudiencePerson[] = [];
    for (const person of [...CHATS, ...REQUESTS, ...PEOPLE]) {
      if (seen.has(person.name)) continue;
      seen.add(person.name);
      people.push({
        id: person.name,
        name: person.name,
        username: person.username,
        initials: person.initials,
      });
    }
    return people;
  })();
  const selectionForDemoPost = (post: Post): AudienceSelection => ({
    audience: post.audience ?? "public",
    includeIds: post.audienceIncludeIds ?? [],
    excludeIds: post.audienceExcludeIds ?? [],
  });
  const demoPostIsLimited = (post: Post) => {
    const root = post.sharedOriginal ?? post;
    return Boolean(root.circleId) || isLimitedAudience(selectionForDemoPost(root));
  };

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
    if (fullName === "You" || (demoName && fullName === demoName)) {
      setSelectedDemoName(demoName || fullName);
      setMenuPostId(undefined);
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
      setComposerFile(file);
      setComposerLifeEvent(false);
      setComposerOpen(true);
    }
    if (kind === "story") setStoryPicture(url);
    if (kind === "circle" && selectedCircle.current) {
      setCirclePictures((old) => ({ ...old, [selectedCircle.current]: url }));
    }
    demo("Picture preview is on this phone only. Demo only, nothing was uploaded.");
  }

  function publishDemoPost(draft: CreatePostDraft) {
    const imageUrl = draft.file ? URL.createObjectURL(draft.file) : undefined;
    if (imageUrl) pictureUrls.current.add(imageUrl);
    setPosts((old) => [
      {
        id: Date.now(),
        name: demoName || "You",
        username: demoUsername,
        createdAt: new Date().toISOString(),
        initials: demoInitials(demoName || "You"),
        text: draft.text.trim(),
        likes: 0,
        imageUrl,
        lifeEvent: draft.lifeEvent,
        circleId: composerCircleId,
        audience: composerCircleId ? "public" : draft.audience.audience,
        audienceIncludeIds: composerCircleId ? [] : draft.audience.includeIds,
        audienceExcludeIds: composerCircleId ? [] : draft.audience.excludeIds,
      },
      ...old,
    ]);
    setComposerFile(undefined);
    if (!composerCircleId && draft.audience.setDefault) setDefaultAudience(draft.audience);
    demo(
      !composerCircleId && draft.audience.audience === "only_me"
        ? "Your demo post is only for you. Find it on your demo profile."
        : composerCircleId
          ? "Your demo circle post is showing on this phone only. Nothing was uploaded."
          : draft.lifeEvent
            ? "Your demo life event is showing on this phone only."
            : "Your demo post is showing on this phone only. Nothing was uploaded.",
    );
    return true;
  }

  async function shareDemoPost(post: Post, choice: ShareChoice) {
    setMenuPostId(undefined);
    const original = post.sharedOriginal ?? post;
    if (demoPostIsLimited(post) && (choice.kind === "friend" || choice.kind === "outside")) {
      demo(
        "This post has a limited audience. Sending it to a friend or outside Mamagist would widen who can see it, so that choice is off. Share it to feed or to a circle and it keeps the same audience.",
      );
      return;
    }
    if (choice.kind === "feed" || choice.kind === "circle") {
      setPosts((old) => [
        {
          id: Date.now(),
          name: demoName || "You",
          username: demoUsername,
          isVerified: false,
          initials: demoInitials(demoName || "You"),
          createdAt: new Date().toISOString(),
          text: "",
          likes: 0,
          circleId: choice.kind === "circle" ? choice.id : null,
          audience: original.audience,
          audienceIncludeIds: original.audienceIncludeIds,
          audienceExcludeIds: original.audienceExcludeIds,
          sharedOriginal: original,
        },
        ...old,
      ]);
      demo(
        choice.kind === "feed"
          ? "Post shared to your demo feed."
          : `Post shared to ${choice.name} in this demo.`,
      );
    } else if (choice.kind === "friend") {
      setChatMessages((old) => ({
        ...old,
        [choice.name]: [
          ...(old[choice.name] ?? []),
          [original.text, original.imageUrl].filter(Boolean).join("\n\n"),
        ],
      }));
      demo(`Post sent to ${choice.name} in this demo.`);
    } else {
      try {
        if (navigator.share)
          await navigator.share({
            title: "Mamagist Community",
            text: original.text,
            url: window.location.href,
          });
        else await navigator.clipboard.writeText(`${original.text}\n${window.location.href}`);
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
            <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
              @{person.username}
            </span>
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

  if (!joinedDemo) {
    const nameError = demoName ? validateDisplayName(demoName) : null;
    const usernameError = demoUsername ? validateUsername(demoUsername) : null;
    const canJoinDemo =
      demoAgreed &&
      Boolean(demoName.trim()) &&
      !nameError &&
      Boolean(demoUsername) &&
      !usernameError &&
      demoUsernameStatus !== "checking" &&
      demoUsernameStatus !== "taken" &&
      demoUsernameStatus !== "reserved" &&
      demoUsernameStatus !== "invalid";
    return (
      <main className="min-h-screen bg-white px-4 pt-8 pb-10 text-black dark:bg-black dark:text-white">
        <LogoMark className="h-11 w-11" />
        <h1 className="mt-3 text-3xl font-black">Join Mamagist Community</h1>
        <p className="mt-2 font-bold text-[#7b1e2b]">Demo preview. Nothing is saved or uploaded.</p>
        <div className="mt-4 rounded-3xl bg-[#fff3ec] p-4 text-[15px] leading-relaxed dark:bg-[#2b1116]">
          <p className="font-bold">Community is public to signed-in mothers who join.</p>
          <p className="mt-2">
            Your name, username, profile picture and any bio or location you add can be seen by
            other joined mothers. Your pregnancy week, dates, Debby chats and health information
            stay private.
          </p>
        </div>
        <div className="mt-6 space-y-5">
          <div>
            <label htmlFor="demo-community-name" className="text-sm font-extrabold">
              Name other mothers will see
            </label>
            <input
              id="demo-community-name"
              value={demoName}
              onChange={(event) => {
                setDemoName(event.target.value);
                if (!demoUsernameTouched) setDemoUsername(suggestUsername(event.target.value));
              }}
              placeholder="Your real name"
              className="mt-2 h-12 w-full rounded-2xl border border-black/15 px-4 text-base outline-none focus:border-[#7b1e2b] dark:border-white/20 dark:bg-[#111111]"
            />
            {nameError && (
              <p role="alert" className="mt-1.5 text-sm font-bold text-[#7b1e2b]">
                {nameError}
              </p>
            )}
          </div>
          <UsernameField
            id="demo-community-username"
            value={demoUsername}
            onStatusChange={setDemoUsernameStatus}
            onChange={(value) => {
              setDemoUsernameTouched(true);
              setDemoUsername(normalizeUsername(value));
            }}
            checkAvailability={async (username) => {
              if (isReservedUsername(username)) return "reserved";
              return Object.values(DEMO_IDENTITIES).some((item) => item.username === username)
                ? "taken"
                : "available";
            }}
            helper="We suggested one from your name. You can use your nickname instead."
          />
          <section
            aria-labelledby="demo-picture-heading"
            className="rounded-3xl border border-black/10 p-4 dark:border-white/15"
          >
            <h2 id="demo-picture-heading" className="text-sm font-extrabold">
              Profile picture
            </h2>
            <div className="mt-3 flex items-center gap-4">
              <Avatar
                initials={demoInitials(demoName || "Mamagist mother")}
                imageUrl={profilePicture}
                size="h-20 w-20 text-lg"
              />
              <div>
                <div className="flex flex-wrap gap-2">
                  <label className="flex h-11 cursor-pointer items-center rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white">
                    {profilePicture ? "Change picture" : "Add picture"}
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Choose demo profile picture"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = "";
                        if (!file) return;
                        const url = URL.createObjectURL(file);
                        pictureUrls.current.add(url);
                        setProfilePicture(url);
                        setDemoPictureSkipped(false);
                      }}
                    />
                  </label>
                  {!profilePicture && !demoPictureSkipped && (
                    <button
                      type="button"
                      onClick={() => setDemoPictureSkipped(true)}
                      className="h-11 rounded-full border border-black/15 px-4 text-sm font-extrabold dark:border-white/20"
                    >
                      Skip picture
                    </button>
                  )}
                </div>
                {demoPictureSkipped && !profilePicture && (
                  <p className="mt-2 text-sm font-bold text-black/60 dark:text-white/65">
                    No problem. You can add a picture later.
                  </p>
                )}
              </div>
            </div>
          </section>
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="demo-community-bio" className="text-sm font-extrabold">
                Short bio (optional)
              </label>
              <button
                type="button"
                onClick={() => setDemoBio("")}
                className="text-sm font-extrabold text-[#7b1e2b]"
              >
                Skip bio
              </button>
            </div>
            <textarea
              id="demo-community-bio"
              value={demoBio}
              onChange={(event) => setDemoBio(event.target.value)}
              className="mt-2 min-h-20 w-full rounded-2xl border border-black/15 px-4 py-3 text-base outline-none dark:border-white/20 dark:bg-[#111111]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="demo-community-location" className="text-sm font-extrabold">
                Location (optional)
              </label>
              <button
                type="button"
                onClick={() => setDemoLocation("")}
                className="text-sm font-extrabold text-[#7b1e2b]"
              >
                Skip location
              </button>
            </div>
            <input
              id="demo-community-location"
              value={demoLocation}
              onChange={(event) => setDemoLocation(event.target.value)}
              placeholder="For example, Abuja"
              className="mt-2 h-12 w-full rounded-2xl border border-black/15 px-4 text-base outline-none dark:border-white/20 dark:bg-[#111111]"
            />
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-3xl bg-[#fff3ec] p-4 dark:bg-[#2b1116]">
            <input
              type="checkbox"
              checked={demoAgreed}
              onChange={(event) => setDemoAgreed(event.target.checked)}
              className="mt-1 h-5 w-5 accent-[#7b1e2b]"
            />
            <span className="text-[15px] leading-relaxed">
              I agree to the Community rules and privacy notice above. I will not pretend to be
              Mamagist, Debby or another mother.
            </span>
          </label>
          <button
            type="button"
            disabled={!canJoinDemo}
            onClick={() => {
              setJoinedDemo(true);
              demo(`Welcome, ${demoName.trim()}. Demo Community only, nothing was saved.`);
            }}
            className="h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
          >
            Join Community
          </button>
        </div>
      </main>
    );
  }

  const visibleDemoPosts = [...posts]
    .filter((post) => {
      if (blockedNames[post.name]) return false;
      if (showSaved) return saved[post.id];
      if (post.audience === "only_me") return false;
      if (hiddenPosts[post.id]) return false;
      if (!post.circleId) return true;
      const circle = demoCircles.find((item) => item.id === post.circleId);
      return Boolean(circle?.joined && circle.notifications);
    })
    .sort((a, b) => {
      const aCircle = demoCircles.find((item) => item.id === a.circleId);
      const bCircle = demoCircles.find((item) => item.id === b.circleId);
      const aTime = Date.parse(a.createdAt) + (aCircle?.pinned ? 6 * 60 * 60 * 1000 : 0);
      const bTime = Date.parse(b.createdAt) + (bCircle?.pinned ? 6 * 60 * 60 * 1000 : 0);
      return bTime - aTime || b.id - a.id;
    });
  const demoSuggestions = PEOPLE.filter(
    (person) => !removedDemoSuggestions.includes(person.id) && !added[person.id],
  ).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  function openDemoCircle(circleId: string) {
    setTabState("circles");
    setShowSavedState(false);
    setSelectedDemoNameState(undefined);
    setOpenChatState(undefined);
    changeLocation({
      tab: "circles",
      circles: "yours",
      circle: circleId,
      circleTab: undefined,
      person: undefined,
      chat: undefined,
    });
  }

  function demoSuggestionActions(person: (typeof PEOPLE)[number], compact = false) {
    const following = Boolean(followingNames[person.name]);
    return (
      <>
        <button
          type="button"
          aria-label={`Add friend ${person.name}`}
          onClick={() => {
            setAdded((old) => ({ ...old, [person.id]: true }));
            demo(`Friend request sent to ${person.name} in demo.`);
          }}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white ${compact ? "w-full" : ""}`}
        >
          <UserPlus className="h-5 w-5" aria-hidden /> Add friend
        </button>
        <button
          type="button"
          aria-label={`${following ? "Unfollow" : "Follow"} ${person.name}`}
          onClick={() => {
            setFollowingNames((old) => ({ ...old, [person.name]: !old[person.name] }));
            demo(
              following
                ? `You unfollowed ${person.name} in demo.`
                : `You now follow ${person.name} in demo.`,
            );
          }}
          className={`h-10 rounded-xl bg-black/5 px-3 text-sm font-extrabold dark:bg-white/10 ${compact ? "w-full" : ""}`}
        >
          {following ? "Following" : "Follow"}
        </button>
        <button
          type="button"
          aria-label={`Remove suggestion ${person.name}`}
          title="Remove suggestion"
          onClick={() => {
            setRemovedDemoSuggestions((old) => [...new Set([...old, person.id])]);
            demo(`${person.name} removed from demo suggestions. She is not blocked.`);
          }}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-black/5 dark:bg-white/10 ${compact ? "absolute top-2 right-2" : ""}`}
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </>
    );
  }

  function demoPeopleSection(compact = false) {
    const shown = compact ? demoSuggestions.slice(0, 8) : demoSuggestions;
    return (
      <section aria-label="People you may know" className={compact ? "px-4 pt-5" : ""}>
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[22px] leading-none font-black">People you may know</h2>
          <span className="text-sm font-extrabold text-[#7b1e2b]">Demo</span>
        </div>
        {shown.length ? (
          compact ? (
            <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {shown.map((person) => (
                <article
                  key={person.id}
                  className="relative w-[168px] shrink-0 rounded-3xl border border-black/10 bg-white p-3 text-center dark:border-white/15 dark:bg-[#111111]"
                >
                  <button
                    type="button"
                    aria-label={`Open ${person.name} profile`}
                    onClick={() => openDemoProfile(person.name)}
                    className="w-full"
                  >
                    <span className="flex justify-center">
                      <Avatar initials={person.initials} size="h-16 w-16 text-lg" />
                    </span>
                    <span className="mt-2 block truncate text-[15px] font-extrabold">
                      {person.name}
                    </span>
                    <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
                      @{person.username}
                    </span>
                    <span className="mt-1 block min-h-8 text-xs leading-snug text-black/55 dark:text-white/60">
                      {person.reason}
                    </span>
                  </button>
                  <div className="mt-2 grid gap-2">{demoSuggestionActions(person, true)}</div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {shown.map((person) => (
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
                      <span className="block truncate text-[15px] font-extrabold">
                        {person.name}
                      </span>
                      <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
                        @{person.username}
                      </span>
                      <span className="block text-xs text-black/55 dark:text-white/55">
                        {person.reason}
                      </span>
                    </span>
                  </button>
                  <div className="flex shrink-0 gap-2">{demoSuggestionActions(person)}</div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="mt-3 rounded-3xl bg-[#fff3ec] p-4 dark:bg-[#2b1116]">
            <p className="font-bold">No new demo people to show.</p>
            <p className="mt-1 text-sm text-black/65 dark:text-white/70">
              Invite one mother friend in this demo.
            </p>
            <div className="mt-3">
              <InviteMotherButton demo username={demoUsername} onNotice={demo} />
            </div>
          </div>
        )}
      </section>
    );
  }

  const selectedProfilePosts = selectedDemoName
    ? posts.filter(
        (post) =>
          post.name === selectedDemoName &&
          !post.circleId &&
          !hiddenPosts[post.id] &&
          (selectedDemoName === demoName || post.audience === "public"),
      )
    : [];

  function demoPostCard(post: Post) {
    const isLiked = Boolean(liked[post.id]);
    return (
      <article key={post.id} className={POST_SECTION_CLASS}>
        <div className="flex items-center gap-3 px-4">
          <button
            type="button"
            aria-label={`Open ${post.name} profile`}
            onClick={() => openDemoProfile(post.name)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <Avatar
              initials={post.initials}
              imageUrl={post.name === demoName ? profilePicture : undefined}
            />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold">
                <NameWithBadge name={post.name} isVerified={post.isVerified} />
              </span>
              <span className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
                <FacebookTimestamp iso={post.createdAt} /> · Demo
                {post.lifeEvent ? ` · Life event: ${post.lifeEvent}` : ""}{" "}
                <AudienceIcon audience={post.circleId ? "circle" : post.audience} />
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
        {post.circleId &&
          (() => {
            const circle = demoCircles.find((item) => item.id === post.circleId);
            return circle ? (
              <div className="mt-1 px-4 pl-[68px]">
                <button
                  type="button"
                  aria-label={`Open ${circle.name} circle`}
                  onClick={() => openDemoCircle(circle.id)}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-[#fff3ec] px-2.5 py-1 text-xs font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
                >
                  <UsersRound className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span className="truncate">In {circle.name}</span>
                </button>
              </div>
            ) : null;
          })()}
        {menuPostId === post.id && (
          <div className="absolute top-12 right-4 z-20 w-56 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-xl dark:border-white/15 dark:bg-[#171717]">
            <button
              type="button"
              onClick={() => {
                setSaved((old) => ({ ...old, [post.id]: !old[post.id] }));
                setMenuPostId(undefined);
                demo(
                  saved[post.id]
                    ? "Removed from Saved."
                    : "Saved in this demo. Find Saved posts on your Profile.",
                );
              }}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
            >
              <Bookmark className="h-5 w-5" aria-hidden />
              {saved[post.id] ? "Remove from Saved" : "Save post"}
            </button>
            {post.imageUrl && (
              <button
                type="button"
                onClick={() => {
                  setMenuPostId(undefined);
                  void savePhotoToPhone(post.imageUrl!, post.name).then(() =>
                    demo("Photo saved to your phone."),
                  );
                }}
                className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
              >
                <Download className="h-5 w-5" aria-hidden />
                Save photo to phone
              </button>
            )}
            <button
              type="button"
              aria-label="Share post"
              onClick={() => {
                setMenuPostId(undefined);
                setSharePostId(post.id);
              }}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
            >
              <Share2 className="h-5 w-5" aria-hidden />
              Share
            </button>
            {post.name !== demoName && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setHiddenPosts((old) => ({ ...old, [post.id]: !old[post.id] }));
                    setMenuPostId(undefined);
                    demo(
                      hiddenPosts[post.id]
                        ? "Post is back in your demo feed."
                        : "Post hidden from your demo feed.",
                    );
                  }}
                  className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                >
                  {hiddenPosts[post.id] ? (
                    <Eye className="h-5 w-5" aria-hidden />
                  ) : (
                    <EyeOff className="h-5 w-5" aria-hidden />
                  )}
                  {hiddenPosts[post.id] ? "Unhide this post" : "Hide this post"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFollowingNames((old) => ({
                      ...old,
                      [post.name]: !old[post.name],
                    }));
                    setMenuPostId(undefined);
                    demo(
                      followingNames[post.name]
                        ? `You unfollowed ${post.name} in demo.`
                        : `You now follow ${post.name} in demo.`,
                    );
                  }}
                  className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                >
                  {followingNames[post.name] ? (
                    <UserMinus className="h-5 w-5" aria-hidden />
                  ) : (
                    <UserCheck className="h-5 w-5" aria-hidden />
                  )}
                  {followingNames[post.name] ? `Unfollow ${post.name}` : `Follow ${post.name}`}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuPostId(undefined);
                    demo("Report sent in this demo.");
                  }}
                  className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                >
                  <Flag className="h-5 w-5" aria-hidden />
                  Report
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuPostId(undefined);
                    demo("Impersonation report sent in this demo.");
                  }}
                  className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                >
                  <Flag className="h-5 w-5" aria-hidden />
                  Report impersonation
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBlockedNames((old) => ({ ...old, [post.name]: true }));
                    setMenuPostId(undefined);
                    demo(`${post.name} blocked in this demo.`);
                  }}
                  className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                >
                  <Ban className="h-5 w-5" aria-hidden />
                  Block {post.name}
                </button>
              </>
            )}
            {post.name === demoName && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPostId(post.id);
                    setEditDraft(post.text);
                    setEditAudience(selectionForDemoPost(post));
                    setMenuPostId(undefined);
                  }}
                  className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                >
                  <Pencil className="h-5 w-5" aria-hidden />
                  Edit post
                </button>
                {!post.circleId && (
                  <button
                    type="button"
                    onClick={() => {
                      setChangeAudiencePostId(post.id);
                      setMenuPostId(undefined);
                    }}
                    className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                  >
                    <Users className="h-5 w-5" aria-hidden />
                    Change audience
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setPosts((old) => old.filter((item) => item.id !== post.id));
                    setMenuPostId(undefined);
                    demo("Demo post deleted.");
                  }}
                  className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold text-[#7b1e2b]"
                >
                  <Trash2 className="h-5 w-5" aria-hidden />
                  Delete post
                </button>
              </>
            )}
          </div>
        )}
        {editingPostId === post.id ? (
          <div className="mt-3 px-4">
            <label className="block">
              <span className="sr-only">Edit post words</span>
              <textarea
                value={editDraft}
                onChange={(event) => setEditDraft(event.target.value)}
                rows={3}
                className="w-full resize-none rounded-2xl bg-[#fff3ec] p-3 text-[15px] outline-none dark:bg-[#1c1c1e]"
              />
            </label>
            {!post.circleId && (
              <div className="mt-2">
                <AudiencePill selection={editAudience} onClick={() => setEditAudienceOpen(true)} />
              </div>
            )}
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                disabled={!editDraft.trim() && !post.imageUrl}
                onClick={() => {
                  setPosts((old) =>
                    old.map((item) =>
                      item.id === post.id
                        ? {
                            ...item,
                            text: editDraft.trim(),
                            ...(item.circleId
                              ? {}
                              : {
                                  audience: editAudience.audience,
                                  audienceIncludeIds: editAudience.includeIds,
                                  audienceExcludeIds: editAudience.excludeIds,
                                }),
                          }
                        : item,
                    ),
                  );
                  if (!post.circleId && editAudience.setDefault) setDefaultAudience(editAudience);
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
          <p className="mt-2 px-4 text-[15px] leading-relaxed break-words whitespace-pre-wrap">
            <PostBodyText key={post.id} text={post.text} />
          </p>
        )}
        {post.imageUrl && (
          <PostImage
            edgeToEdge
            src={post.imageUrl}
            alt="Demo post picture preview"
            authorName={post.name}
            onOpen={() => setViewerPostId(post.id)}
          />
        )}
        {(post.sharedOriginal || post.sharedOriginalUnavailable) && (
          <div className="mx-4 mt-3 overflow-hidden rounded-2xl border border-black/15 dark:border-white/20">
            {post.sharedOriginal ? (
              <>
                <button
                  type="button"
                  aria-label={`Open ${post.sharedOriginal.name} profile`}
                  onClick={() => openDemoProfile(post.sharedOriginal!.name)}
                  className="flex w-full items-center gap-3 px-3 pt-3 text-left"
                >
                  <Avatar initials={post.sharedOriginal.initials} />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-extrabold">
                      <NameWithBadge
                        name={post.sharedOriginal.name}
                        isVerified={post.sharedOriginal.isVerified}
                      />
                    </span>
                    {post.sharedOriginal.username && (
                      <span className="block text-xs font-bold text-black/55 dark:text-white/55">
                        @{post.sharedOriginal.username}
                      </span>
                    )}
                    <span className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
                      <FacebookTimestamp iso={post.sharedOriginal.createdAt} /> ·{" "}
                      <AudienceIcon
                        audience={
                          post.sharedOriginal.circleId ? "circle" : post.sharedOriginal.audience
                        }
                      />
                    </span>
                  </span>
                </button>
                {post.sharedOriginal.text && (
                  <p className="px-3 pt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                    <PostBodyText key={post.sharedOriginal.id} text={post.sharedOriginal.text} />
                  </p>
                )}
                {post.sharedOriginal.imageUrl && (
                  <PostImage
                    edgeToEdge
                    src={post.sharedOriginal.imageUrl}
                    alt="Original demo post picture"
                    authorName={post.sharedOriginal.name}
                    onOpen={() => setViewerPostId(post.sharedOriginal!.id)}
                  />
                )}
              </>
            ) : (
              <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">
                Post unavailable
              </p>
            )}
          </div>
        )}
        <div className="mt-2 grid grid-cols-3 px-4 text-sm font-semibold text-black/70 dark:text-white/70">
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
            onClick={() => setCommentPostId(post.id)}
            className="flex min-h-10 items-center justify-center gap-1.5"
          >
            <MessageCircle className="h-5 w-5" aria-hidden /> {(demoComments[post.id] ?? []).length}{" "}
            Comment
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

      {!selectedDemoName && tab !== "circles" && (
        <div
          data-testid="community-sticky-header"
          className="sticky top-0 z-30 bg-white px-4 pt-3 dark:bg-black"
        >
          <header className="flex items-center gap-2">
            <LogoMark className="h-8 w-8 rounded-[9px]" />
            <h1 className="min-w-0 flex-1 truncate text-2xl leading-none font-black tracking-tight">
              Mamagist
            </h1>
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
                onClick={() => setTab(id)}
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
                {badge > 0 && (
                  <span className="absolute top-0.5 right-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-black text-white">
                    {badge}
                  </span>
                )}
                <span className="text-[10px] leading-none font-bold">{label}</span>
              </button>
            ))}
          </nav>
        </div>
      )}

      {!selectedDemoName && (
        <p
          role="status"
          className="mx-4 mt-2 rounded-full bg-[#fff3ec] px-3 py-1.5 text-center text-xs font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
        >
          {notice}
        </p>
      )}

      {selectedDemoName && notice && (
        <p
          role="status"
          className="mx-4 mt-3 rounded-full bg-[#fff3ec] px-3 py-2 text-center text-sm font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
        >
          {notice}
        </p>
      )}
      {selectedDemoName && (
        <SocialProfile
          name={selectedDemoName}
          username={
            selectedDemoName === demoName
              ? demoUsername
              : DEMO_IDENTITIES[selectedDemoName]?.username
          }
          isVerified={DEMO_IDENTITIES[selectedDemoName]?.isVerified}
          initials={demoInitials(selectedDemoName)}
          avatarUrl={selectedDemoName === demoName ? (profilePicture ?? null) : null}
          bio={
            selectedDemoName === demoName
              ? demoBio || null
              : "Demo profile. Bio and location will show only if she adds them herself."
          }
          location={selectedDemoName === demoName ? demoLocation || null : null}
          counts={{
            friends: 4,
            followers: followingNames[selectedDemoName] ? 1 : 0,
            following: 0,
            posts: selectedProfilePosts.length,
          }}
          friends={[...REQUESTS, ...PEOPLE]
            .filter((person) => person.name !== selectedDemoName)
            .slice(0, 4)
            .map((person) => ({
              id: String(person.id),
              name: person.name,
              username: person.username,
              avatarUrl: null,
              initials: person.initials,
            }))}
          photos={selectedProfilePosts
            .filter((post) => post.imageUrl)
            .map((post) => post.imageUrl!)}
          onBack={() => setSelectedDemoName(undefined)}
          onMenu={() => demo("Profile menu will open here in the real Community.")}
          onOpenFriend={(person) => openDemoProfile(person.name)}
          actions={
            <div className="grid grid-cols-2 gap-2.5">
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
                onClick={() => demo(`Impersonation report sent for ${selectedDemoName} in demo.`)}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
              >
                <Flag className="h-5 w-5" aria-hidden /> Report impersonation
              </button>
              {selectedDemoName === demoName && (
                <button
                  type="button"
                  onClick={() => setHelperPanelOpen(true)}
                  className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
                >
                  <Flag className="h-5 w-5" aria-hidden /> Helper panel
                </button>
              )}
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
          }
          posts={
            selectedProfilePosts.length ? (
              selectedProfilePosts.map((post) => (
                <article key={post.id} className={POST_SECTION_CLASS}>
                  <p className="flex items-center gap-1 px-4 text-xs font-bold text-black/55 dark:text-white/55">
                    <FacebookTimestamp iso={post.createdAt} /> · Demo
                    {post.lifeEvent ? ` · Life event: ${post.lifeEvent}` : ""}
                    <AudienceIcon audience={post.audience} />
                  </p>
                  {post.text && (
                    <p className="mt-1 px-4 text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                      <PostBodyText key={post.id} text={post.text} />
                    </p>
                  )}
                  {post.imageUrl && (
                    <PostImage
                      edgeToEdge
                      src={post.imageUrl}
                      alt="Demo post picture preview"
                      authorName={post.name}
                      onOpen={() => setViewerPostId(post.id)}
                    />
                  )}
                </article>
              ))
            ) : (
              <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">
                No demo posts yet.
              </p>
            )
          }
        />
      )}

      {!selectedDemoName && tab === "home" && (
        <section aria-label="Community feed">
          <div className="px-4 pt-4">
            <ComposerBar
              avatar={
                <Avatar
                  initials={demoInitials(demoName || "Mamagist mother")}
                  imageUrl={profilePicture}
                />
              }
              label="Share with mothers..."
              onAvatar={() => openDemoProfile(demoName)}
              onOpen={() => {
                setComposerCircleId(null);
                setComposerFile(undefined);
                setComposerLifeEvent(false);
                setComposerOpen(true);
              }}
              onPhoto={() => {
                setComposerCircleId(null);
                postInput.current?.click();
              }}
              onStory={() => storyInput.current?.click()}
              onLifeEvent={() => {
                setComposerCircleId(null);
                setComposerFile(undefined);
                setComposerLifeEvent(true);
                setComposerOpen(true);
              }}
            />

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
                    <Avatar
                      initials={demoInitials(demoName || "Mamagist mother")}
                      imageUrl={profilePicture}
                      size="h-14 w-14 text-lg"
                    />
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
                  <button
                    type="button"
                    aria-label="Open your story"
                    onClick={() => setStoryIndex(0)}
                    className="absolute inset-0 text-left"
                  >
                    <img
                      src={storyPicture}
                      alt="Your chosen story picture preview"
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <span className="absolute right-2 bottom-2 left-2 truncate text-sm font-extrabold">
                      Your Story
                    </span>
                  </button>
                </div>
              )}
              {STORIES.map((story) => (
                <button
                  key={story.name}
                  type="button"
                  aria-label={`Open ${fullDemoName(story.name)} story`}
                  onClick={() =>
                    setStoryIndex(
                      storyItems.findIndex((item) => item.id === `demo-story-${story.name}`),
                    )
                  }
                  className={`relative h-40 w-[104px] shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-br text-left text-white ${story.tone}`}
                >
                  <span className="absolute top-2 left-2 grid h-9 w-9 place-items-center rounded-full border-2 border-[#7b1e2b] bg-white text-[11px] font-black text-[#7b1e2b]">
                    {story.initials}
                  </span>
                  <Heart
                    className="absolute top-1/2 left-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 text-white/25"
                    aria-hidden
                  />
                  <span className="absolute right-2 bottom-2 left-2">
                    <span className="block text-[11px] font-bold text-white/90">Demo story</span>
                    <span className="block truncate text-sm leading-tight font-extrabold">
                      <NameWithBadge name={story.name} isVerified={story.isVerified} />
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
          <div className={POST_LIST_CLASS}>
            {visibleDemoPosts.length ? (
              <>
                {visibleDemoPosts.slice(0, 3).map(demoPostCard)}
                {!showSaved && demoPeopleSection(true)}
                {visibleDemoPosts.slice(3).map(demoPostCard)}
              </>
            ) : (
              <div className="px-4 py-8 text-center">
                <h2 className="text-xl font-black">
                  {showSaved ? "No saved demo posts yet" : "Your demo feed is quiet"}
                </h2>
                <p className="mt-2 text-sm text-black/65 dark:text-white/70">
                  Join a circle, add a mother friend, or invite one mother in this demo.
                </p>
                {!showSaved && (
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setTab("circles")}
                      className="h-11 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white"
                    >
                      Join a circle
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("friends")}
                      className="h-11 rounded-full bg-black/5 px-4 text-sm font-extrabold dark:bg-white/10"
                    >
                      Add a friend
                    </button>
                    <InviteMotherButton demo username={demoUsername} onNotice={demo} />
                  </div>
                )}
                {!showSaved && demoPeopleSection(true)}
              </div>
            )}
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
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl leading-none font-black">Friends</h2>
            <InviteMotherButton demo username={demoUsername} onNotice={demo} />
          </div>
          <label className="mt-4 block">
            <span className="sr-only">Search mothers by name or username</span>
            <input
              value={peopleSearch}
              onChange={(event) => setPeopleSearch(event.target.value)}
              placeholder="Search name or @username"
              className="h-12 w-full rounded-full border border-black/10 bg-[#fff3ec] px-4 text-base outline-none focus:border-[#7b1e2b] dark:border-white/15 dark:bg-[#1c1c1e]"
            />
          </label>
          {peopleSearch.trim() && (
            <>
              <h3 className="mt-6 text-[22px] font-black">Search results</h3>
              <div className="mt-3 space-y-3">
                {[
                  ...INITIAL_POSTS.filter((post) => post.isVerified).map((post) => ({
                    id: post.id,
                    name: post.name,
                    username: post.username ?? "",
                    initials: post.initials,
                    isVerified: true,
                  })),
                  ...REQUESTS.map((person) => ({ ...person, isVerified: false })),
                  ...PEOPLE.map((person) => ({ ...person, isVerified: false })),
                ]
                  .filter((person) => {
                    const query = peopleSearch.trim().replace(/^@/, "").toLowerCase();
                    return (
                      person.name.toLowerCase().includes(query) ||
                      person.username.toLowerCase().includes(query)
                    );
                  })
                  .map((person) => (
                    <button
                      key={`${person.name}-${person.username}`}
                      type="button"
                      aria-label={`Open ${person.name} profile`}
                      onClick={() => openDemoProfile(person.name)}
                      className="flex w-full items-center gap-2.5 rounded-2xl border border-black/10 bg-white p-2.5 text-left dark:border-white/15 dark:bg-[#111111]"
                    >
                      <Avatar initials={person.initials} size="h-12 w-12 text-sm" />
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold">
                          <NameWithBadge name={person.name} isVerified={person.isVerified} />
                        </span>
                        <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
                          @{person.username}
                        </span>
                      </span>
                    </button>
                  ))}
              </div>
            </>
          )}
          <h3 className="mt-6 text-[22px] font-black">Friend Requests</h3>
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/65">
            Demo requests. No real mother can see this yet.
          </p>
          <div className="mt-4 space-y-2.5">{requestCards()}</div>

          <div className="mt-6">{demoPeopleSection()}</div>
        </section>
      )}

      {!selectedDemoName && tab === "circles" && (
        <DemoCircles
          circles={demoCircles}
          onCirclesChange={setDemoCircles}
          demoUsername={demoUsername}
          posts={posts}
          demoName={demoName}
          demoInitials={demoInitials(demoName || "Mamagist mother")}
          profilePicture={profilePicture}
          circlePictures={circlePictures}
          onChoosePicture={(circleId) => {
            selectedCircle.current = circleId;
            circleInput.current?.click();
          }}
          onNotice={demo}
          onOpenComposer={(circleId) => {
            setComposerCircleId(circleId);
            setComposerFile(undefined);
            setComposerLifeEvent(false);
            setComposerOpen(true);
          }}
          onOpenPhotoComposer={(circleId) => {
            setComposerCircleId(circleId);
            postInput.current?.click();
          }}
          onOpenPicture={(post) => setViewerPostId(post.id)}
          onOpenProfile={openDemoProfile}
          onComment={(post) => setCommentPostId(post.id)}
          onShare={(post) => setSharePostId(post.id)}
          location={location}
          onLocationChange={onLocationChange}
          onBackToCommunity={() => setTab("home")}
        />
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
                  <span className="block truncate text-[15px] font-extrabold">
                    <NameWithBadge name={chat.name} isVerified={chat.isVerified} />
                  </span>
                  <span className="block truncate text-[13px] text-black/55 dark:text-white/55">
                    {chatMessages[chat.name]?.at(-1) ?? chat.text}
                  </span>
                </button>
                <FacebookTimestamp
                  iso={chat.createdAt}
                  label="Last message"
                  className="text-xs font-bold text-[#7b1e2b]"
                />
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
                <span className="block truncate text-base font-black">
                  <NameWithBadge
                    name={openChat}
                    isVerified={CHATS.find((chat) => chat.name === openChat)?.isVerified}
                  />
                </span>
                <span className="block text-xs text-black/55 dark:text-white/55">
                  Demo conversation
                </span>
              </span>
            </button>
          </div>

          <div className="mt-4 space-y-2.5">
            <p className="max-w-[82%] rounded-2xl rounded-bl-md bg-[#fff3ec] px-3 py-2 text-[15px] dark:bg-[#1c1c1e]">
              <SafeText text={CHATS.find((chat) => chat.name === openChat)?.text ?? ""} />
            </p>
            {(chatMessages[openChat] ?? []).map((message, index) => (
              <p
                key={`${message}-${index}`}
                className="ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-[#7b1e2b] px-3 py-2 text-[15px] text-white"
              >
                <SafeText text={message} />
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
      {!selectedDemoName && tab === "notifications" && (
        <section aria-label="Notifications" className="px-4 pt-4">
          <h2 className="text-2xl leading-none font-black">Notifications</h2>
          <div className="mt-4 space-y-2.5">
            {[
              {
                name: "Mamagist",
                isVerified: true,
                initials: "M",
                body: "welcomed you to Community. Demo only.",
              },
              {
                name: "Debby",
                isVerified: true,
                initials: "D",
                body: "is ready in Ask Debby. Demo only.",
              },
              {
                name: "Aisha Bello",
                isVerified: false,
                initials: "AB",
                body: "liked your post. Demo only.",
              },
            ].map((item) => (
              <div
                key={item.name}
                className="flex items-center gap-3 rounded-2xl border border-black/10 p-3 dark:border-white/15"
              >
                <button
                  type="button"
                  aria-label={`Open ${item.name} profile`}
                  onClick={() => openDemoProfile(item.name)}
                >
                  <Avatar initials={item.initials} />
                </button>
                <p className="min-w-0 flex-1 text-[15px]">
                  <button
                    type="button"
                    onClick={() => openDemoProfile(item.name)}
                    className="font-extrabold"
                  >
                    <NameWithBadge name={item.name} isVerified={item.isVerified} />
                  </button>{" "}
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
      {composerOpen && (
        <FullCreatePostPage
          name={demoName}
          avatar={
            <Avatar
              initials={demoInitials(demoName || "Mamagist mother")}
              imageUrl={profilePicture}
            />
          }
          initialLifeEvent={composerLifeEvent}
          initialFile={composerFile}
          initialAudience={defaultAudience}
          audienceFriends={demoAudienceFriends}
          closeFriendIds={closeFriendIds}
          onCloseFriendsChange={setCloseFriendIds}
          circleName={
            composerCircleId
              ? (demoCircles.find((circle) => circle.id === composerCircleId)?.name ??
                CIRCLES.find((circle) => circle.id === composerCircleId)?.name ??
                "Demo circle")
              : null
          }
          onClose={() => {
            setComposerOpen(false);
            setComposerFile(undefined);
            setComposerCircleId(null);
          }}
          onPublish={publishDemoPost}
        />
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
          onReport={() => {
            setStoryIndex(undefined);
            demo("Story report sent in this demo.");
          }}
        />
      )}
      {viewerPost?.imageUrl && (
        <PictureViewer
          src={viewerPost.imageUrl}
          authorName={viewerPost.name}
          authorVerified={viewerPost.isVerified}
          caption={viewerPost.text}
          likeCount={viewerPost.likes + (liked[viewerPost.id] ? 1 : 0)}
          liked={Boolean(liked[viewerPost.id])}
          commentCount={(demoComments[viewerPost.id] ?? []).length}
          actions={
            viewerPost.name === demoName
              ? [
                  {
                    label: "Delete",
                    danger: true,
                    onClick: () => {
                      if (!window.confirm("Delete this picture for good?")) return false;
                      setPosts((old) => old.filter((item) => item.id !== viewerPost.id));
                      demo("Demo picture deleted.");
                    },
                  },
                ]
              : []
          }
          onClose={() => setViewerPostId(undefined)}
          onLike={() => setLiked((old) => ({ ...old, [viewerPost.id]: !old[viewerPost.id] }))}
          onComment={() => {
            setViewerPostId(undefined);
            setCommentPostId(viewerPost.id);
          }}
        />
      )}
      {commentPost && (
        <CommentSheet
          post={{
            id: String(commentPost.id),
            author: demoPerson(commentPost.name, commentPost.initials),
            likeCount: commentPost.likes + (liked[commentPost.id] ? 1 : 0),
            likedByMe: Boolean(liked[commentPost.id]),
            comments: demoComments[commentPost.id] ?? [],
          }}
          me={{
            id: "demo-you",
            name: demoName,
            username: demoUsername,
            avatarUrl: profilePicture ?? null,
            initials: demoInitials(demoName || "Mamagist mother"),
          }}
          onClose={() => setCommentPostId(undefined)}
          onLikePost={() => setLiked((old) => ({ ...old, [commentPost.id]: !old[commentPost.id] }))}
          onSharePost={() => {
            setCommentPostId(undefined);
            setSharePostId(commentPost.id);
          }}
          onAdd={(body, parentCommentId) => {
            setDemoComments((old) => ({
              ...old,
              [commentPost.id]: [
                ...(old[commentPost.id] ?? []),
                {
                  id: `demo-${Date.now()}`,
                  postId: String(commentPost.id),
                  userId: "demo-you",
                  parentCommentId,
                  body,
                  createdAt: new Date().toISOString(),
                  author: {
                    id: "demo-you",
                    name: demoName,
                    username: demoUsername,
                    avatarUrl: profilePicture ?? null,
                    initials: demoInitials(demoName || "Mamagist mother"),
                  },
                  reactionCounts: {},
                  myReaction: null,
                },
              ],
            }));
            demo(
              parentCommentId
                ? "Demo reply stays on this phone only."
                : "Demo comment stays on this phone only.",
            );
            return true;
          }}
          onReaction={(comment, reaction) => {
            setDemoComments((old) => ({
              ...old,
              [commentPost.id]: (old[commentPost.id] ?? []).map((item) => {
                if (item.id !== comment.id) return item;
                const counts = { ...(item.reactionCounts ?? {}) };
                if (item.myReaction)
                  counts[item.myReaction] = Math.max(0, (counts[item.myReaction] ?? 1) - 1);
                if (reaction) counts[reaction] = (counts[reaction] ?? 0) + 1;
                return { ...item, reactionCounts: counts, myReaction: reaction };
              }),
            }));
            return true;
          }}
          onDelete={(comment) => {
            if (!window.confirm("Delete this comment for good?")) return false;
            setDemoComments((old) => ({
              ...old,
              [commentPost.id]: (old[commentPost.id] ?? []).filter(
                (item) => item.id !== comment.id && item.parentCommentId !== comment.id,
              ),
            }));
            demo("Demo comment deleted.");
            return true;
          }}
          onReport={() => demo("Report sent in this demo.")}
          onReportImpersonation={() => demo("Impersonation report sent in this demo.")}
          onBlock={(comment) => {
            setBlockedNames((old) => ({ ...old, [comment.author.name]: true }));
            setCommentPostId(undefined);
            demo(`${comment.author.name} blocked in this demo.`);
          }}
          onOpenProfile={(person) => {
            setCommentPostId(undefined);
            openDemoProfile(person.name);
          }}
        />
      )}
      {shareTarget && (
        <ShareSheet
          authorName={shareTarget.name}
          authorVerified={shareTarget.isVerified}
          circles={CIRCLES.map((circle) => ({ id: circle.id, name: circle.name }))}
          friends={CHATS.map((chat) => ({
            id: chat.name,
            name: chat.name,
            username: chat.username,
            isVerified: chat.isVerified,
            avatar: <Avatar initials={chat.initials} size="h-10 w-10 text-xs" />,
          }))}
          limitedAudience={demoPostIsLimited(shareTarget)}
          onClose={() => setSharePostId(undefined)}
          onShare={(choice) => void shareDemoPost(shareTarget, choice)}
        />
      )}
      {editAudienceOpen && editingPostId && (
        <AudienceSelector
          value={editAudience}
          friends={demoAudienceFriends}
          closeFriendIds={closeFriendIds}
          onCloseFriendsChange={setCloseFriendIds}
          onClose={() => setEditAudienceOpen(false)}
          onDone={(selection) => setEditAudience(selection)}
        />
      )}
      {changeAudiencePostId &&
        (() => {
          const target = posts.find((post) => post.id === changeAudiencePostId);
          if (!target || target.name !== demoName || target.circleId) return null;
          return (
            <AudienceSelector
              value={selectionForDemoPost(target)}
              friends={demoAudienceFriends}
              closeFriendIds={closeFriendIds}
              onCloseFriendsChange={setCloseFriendIds}
              onClose={() => setChangeAudiencePostId(undefined)}
              onDone={(selection) => {
                setPosts((old) =>
                  old.map((item) =>
                    item.id === target.id
                      ? {
                          ...item,
                          audience: selection.audience,
                          audienceIncludeIds: selection.includeIds,
                          audienceExcludeIds: selection.excludeIds,
                        }
                      : item,
                  ),
                );
                if (selection.setDefault) setDefaultAudience(selection);
                demo("Demo audience updated.");
              }}
            />
          );
        })()}
      {helperPanelOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Helper panel demo"
          className="fixed inset-0 z-[80] flex items-end bg-black/55"
        >
          <button
            type="button"
            aria-label="Close helper panel demo"
            onClick={() => setHelperPanelOpen(false)}
            className="absolute inset-0"
          />
          <section className="relative w-full rounded-t-3xl bg-white px-4 pt-3 pb-6 text-black dark:bg-[#171717] dark:text-white">
            <div className="mx-auto h-1.5 w-12 rounded-full bg-black/20 dark:bg-white/25" />
            <h2 className="mt-3 text-xl font-black">Helper panel</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-black/65 dark:text-white/70">
              Demo only. A chosen helper can see reports here and hide bad content. She cannot see
              private pregnancy details.
            </p>
            <div className="mt-3 rounded-2xl bg-[#fff3ec] p-3 dark:bg-[#2b1116]">
              <p className="font-extrabold">Sample report</p>
              <p className="mt-1 text-sm font-semibold text-black/60 dark:text-white/65">
                Bad words in a post. Waiting for a helper.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHelperPanelOpen(false)}
              className="mt-4 h-11 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white"
            >
              Close
            </button>
          </section>
        </div>
      )}
    </main>
  );
}

export function CommunityPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const location = parseCommunitySearch(search);
  const initialView: CommunityInitialView | undefined =
    location.tab === "saved" ? "saved" : undefined;
  const onLocationChange = useCallback(
    (patch: CommunityLocationPatch, replace = false) => {
      const next = parseCommunitySearch({
        ...communitySearchFromLocation(location),
        ...patch,
      } as Record<string, unknown>);
      void navigate({
        to: "/community",
        search: communitySearchFromLocation(next),
        replace,
      });
    },
    [location, navigate],
  );
  const userId = user?.id ?? "";
  const community = useQuery({
    queryKey: communityQueryKey(userId),
    enabled: Boolean(userId) && !loading,
    queryFn: async (): Promise<CommunityLoad> => {
      const load = await loadCommunity(userId);
      cacheCommunityForSession(userId, load);
      return load;
    },
    placeholderData: () => readCommunitySessionCache(userId),
    staleTime: 0,
    gcTime: 10 * 60 * 1000,
    refetchOnMount: "always",
  });
  const { refetch } = community;
  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  if (loading || (user && !community.data)) {
    return (
      <main
        aria-label="Loading Community"
        aria-busy="true"
        className="min-h-screen bg-white px-4 pt-4 text-black dark:bg-black dark:text-white"
      >
        <div className="h-8 w-40 animate-pulse rounded-full bg-[#fff3ec] dark:bg-[#2b1116]" />
        <div className="mt-4 grid grid-cols-5 gap-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              className="h-12 animate-pulse rounded-2xl bg-[#fff3ec] dark:bg-[#2b1116]"
            />
          ))}
        </div>
        <div className="mt-5 space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              className="h-36 animate-pulse rounded-3xl bg-[#fff3ec] dark:bg-[#2b1116]"
            />
          ))}
        </div>
      </main>
    );
  }
  const state = community.data;
  if (state?.mode === "consent" && user) {
    return <CommunityConsent userId={user.id} me={state.me} onJoined={reload} />;
  }
  if (state?.mode === "real" && user) {
    return (
      <RealCommunityPage
        userId={user.id}
        data={state}
        reload={reload}
        initialView={initialView}
        location={location}
        onLocationChange={onLocationChange}
      />
    );
  }
  return (
    <DemoCommunityPage
      initialView={initialView}
      location={location}
      onLocationChange={onLocationChange}
    />
  );
}
