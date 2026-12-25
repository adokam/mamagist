// Mamagist community design preview, rebuilt from the approved picture and
// the user's screenshots. This is a mock only. Names, stories, posts,
// requests, chats and circles are sample data in local state. A mother can
// pick a profile, post, story or circle picture to preview it on this
// device, but nothing is uploaded and nothing reads or writes a backend.
// The real social backend is still to come.
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bell,
  Camera,
  Globe2,
  Heart,
  House,
  Image as ImageIcon,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Send,
  Share2,
  User,
  UserPlus,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";

type Tab = "home" | "friends" | "circles" | "chat" | "profile";
type PictureKind = "profile" | "post" | "story" | "circle";

type Post = {
  id: number;
  name: string;
  descriptor: string;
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
    descriptor: "Mom of 2",
    time: "2h",
    initials: "CO",
    text: "Any tips for soothing a fussy newborn at night? We are in the thick of it!",
    likes: 18,
  },
  {
    id: 2,
    name: "Aisha Bello",
    descriptor: "First-time mom",
    time: "5h",
    initials: "AB",
    text: "Week 24 check-up went well today. How are you all feeling in the second trimester?",
    likes: 24,
  },
  {
    id: 3,
    name: "Blessing E.",
    descriptor: "Mom of 1",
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
    id: "week-20-28",
    name: "Week 20 to 28",
    detail: "Mothers due around the same time",
    members: "128 mothers · Demo",
    initials: "W",
  },
  {
    id: "first-baby",
    name: "First Baby",
    detail: "Questions, fear, joy and first steps",
    members: "96 mothers · Demo",
    initials: "F",
  },
  {
    id: "breastfeeding",
    name: "Breastfeeding",
    detail: "Feeding help from mothers who understand",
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

export function CommunityPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("home");
  const [notice, setNotice] = useState("Demo preview. Sample mothers only, not real posts yet.");
  const [posts, setPosts] = useState(INITIAL_POSTS);
  const [liked, setLiked] = useState<Record<number, boolean>>({});
  const [requests, setRequests] = useState(REQUESTS);
  const [added, setAdded] = useState<Record<number, boolean>>({});
  const [openChat, setOpenChat] = useState<string>();
  const [chatDraft, setChatDraft] = useState("");
  const [chatMessages, setChatMessages] = useState<Record<string, string[]>>({});
  const [composerOpen, setComposerOpen] = useState(false);
  const [postText, setPostText] = useState("");
  const [profilePicture, setProfilePicture] = useState<string>();
  const [postPicture, setPostPicture] = useState<string>();
  const [storyPicture, setStoryPicture] = useState<string>();
  const [circlePictures, setCirclePictures] = useState<Record<string, string>>({});
  const pictureUrls = useRef(new Set<string>());
  const profileInput = useRef<HTMLInputElement>(null);
  const postInput = useRef<HTMLInputElement>(null);
  const storyInput = useRef<HTMLInputElement>(null);
  const circleInput = useRef<HTMLInputElement>(null);
  const selectedCircle = useRef<string>("");

  useEffect(() => {
    const urls = pictureUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const tabs = [
    { id: "home" as Tab, label: "Home", Icon: House },
    { id: "friends" as Tab, label: "Friends", Icon: Users },
    { id: "circles" as Tab, label: "Circles", Icon: UsersRound },
    { id: "chat" as Tab, label: "Chat", Icon: MessageCircle },
    { id: "profile" as Tab, label: "Profile", Icon: User },
  ];

  function demo(message: string) {
    setNotice(message);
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
    if (kind === "profile") setProfilePicture(url);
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
        descriptor: "Demo post",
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
        <Avatar initials={person.initials} size="h-12 w-12 text-sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-extrabold">{person.name}</p>
          {!compact && <p className="text-xs text-black/55 dark:text-white/55">sent you a friend request</p>}
        </div>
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
        ref={profileInput}
        type="file"
        accept="image/*"
        aria-label="Profile picture file"
        className="hidden"
        onChange={(event) => pickPicture("profile", event)}
      />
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
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => {
                if (id === "profile") void navigate({ to: "/profile" });
                else setTab(id);
              }}
              className={`flex h-[52px] flex-col items-center justify-center gap-0.5 border-b-[3px] ${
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

      {tab === "home" && (
        <section aria-label="Community feed">
          <div className="px-4 pt-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Choose your profile picture"
                onClick={() => profileInput.current?.click()}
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
                    className="mt-3 max-h-56 w-full rounded-2xl object-cover"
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
              <button
                type="button"
                onClick={() => storyInput.current?.click()}
                className="relative h-40 w-[104px] shrink-0 snap-start overflow-hidden rounded-2xl bg-gradient-to-b from-[#ffd3c0] via-[#ffe7d9] to-[#fff8f2] text-left text-black dark:from-[#4a1720] dark:via-[#2b1116] dark:to-[#171717] dark:text-white"
              >
                {storyPicture ? (
                  <img
                    src={storyPicture}
                    alt="Your chosen story picture preview"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <span className="absolute inset-x-0 top-0 grid h-[104px] place-items-center">
                    <Avatar initials="M" imageUrl={profilePicture} size="h-14 w-14 text-lg" />
                  </span>
                )}
                <span className="absolute top-[88px] left-1/2 grid h-8 w-8 -translate-x-1/2 place-items-center rounded-full bg-[#7b1e2b] text-white ring-4 ring-white dark:ring-black">
                  <Plus className="h-5 w-5" aria-hidden />
                </span>
                <span className="absolute inset-x-0 bottom-0 bg-[#fff8f2]/95 px-1 pt-4 pb-2 text-center text-[13px] font-extrabold text-black">
                  {storyPicture ? "Your Story" : "Create Story"}
                </span>
              </button>

              {STORIES.map((story) => (
                <button
                  key={story.name}
                  type="button"
                  aria-label={`${story.name} story, demo`}
                  onClick={() => demo(`${story.name} story is a demo sample.`)}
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

          <div className="mt-3 border-t border-black/10 dark:border-white/15">
            {posts.map((post) => {
              const isLiked = Boolean(liked[post.id]);
              return (
                <article
                  key={post.id}
                  className="border-b border-black/10 px-4 py-3 dark:border-white/15"
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      initials={post.initials}
                      imageUrl={post.name === "You" ? profilePicture : undefined}
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[15px] font-extrabold">
                        {post.name} · {post.descriptor}
                      </h3>
                      <p className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
                        {post.time} · Demo <Globe2 className="h-3.5 w-3.5" aria-hidden />
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`More options for ${post.name}`}
                      onClick={() => demo("Report and block will come with the real community.")}
                      className="grid h-10 w-10 place-items-center"
                    >
                      <MoreHorizontal className="h-6 w-6" aria-hidden />
                    </button>
                  </div>
                  <p className="mt-2 text-[15px] leading-relaxed">{post.text}</p>
                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt="Demo post picture preview"
                      className="mt-2.5 max-h-64 w-full rounded-2xl object-cover"
                    />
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
                      onClick={() => demo("Sharing opens when the real community starts.")}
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

      {tab === "friends" && (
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
                <Avatar initials={person.initials} size="h-12 w-12 text-sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-extrabold">{person.name}</p>
                </div>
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

      {tab === "circles" && (
        <section aria-label="Circles" className="px-4 pt-4">
          <h2 className="text-2xl leading-none font-black">Circles</h2>
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/65">
            Small mother groups by stage. Demo only for now.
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

      {tab === "chat" && !openChat && (
        <section aria-label="Chats" className="px-4 pt-4">
          <h2 className="text-2xl leading-none font-black">Chats</h2>
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/65">
            Friend chats will live here. Demo samples only.
          </p>
          <div className="mt-3 divide-y divide-black/10 dark:divide-white/15">
            {CHATS.map((chat) => (
              <button
                key={chat.name}
                type="button"
                aria-label={`Open chat with ${chat.name}`}
                onClick={() => setOpenChat(chat.name)}
                className="flex w-full items-center gap-2.5 py-3 text-left"
              >
                <Avatar initials={chat.initials} size="h-12 w-12 text-sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-extrabold">{chat.name}</span>
                  <span className="block truncate text-[13px] text-black/55 dark:text-white/55">
                    {chatMessages[chat.name]?.at(-1) ?? chat.text}
                  </span>
                </span>
                <span className="text-xs font-bold text-[#7b1e2b]">{chat.time}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {tab === "chat" && openChat && (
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
            <Avatar
              initials={CHATS.find((chat) => chat.name === openChat)?.initials ?? "M"}
              size="h-10 w-10 text-xs"
            />
            <div className="min-w-0">
              <h2 className="truncate text-base font-black">{openChat}</h2>
              <p className="text-xs text-black/55 dark:text-white/55">Demo conversation</p>
            </div>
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
    </main>
  );
}
