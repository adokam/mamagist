// Mamagist community design preview, rebuilt from the approved picture and
// the user's screenshots. This is a mock only. Names, stories, posts,
// requests, chats and circles are sample data in local state. A mother can
// pick a profile, post, story or circle picture to preview it on this
// device, but nothing is uploaded and nothing reads or writes a backend.
// The real social backend is still to come.
import { useNavigate } from "@tanstack/react-router";
import {
  Bell,
  Camera,
  Globe2,
  Heart,
  Home,
  Image as ImageIcon,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Settings,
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
  { id: 1, name: "Nneka James", detail: "Week 28 · Abuja · Demo", initials: "NJ" },
  { id: 2, name: "Funke Ade", detail: "New mother · Lagos · Demo", initials: "FA" },
];

const PEOPLE = [
  { id: 3, name: "Mariam Sule", detail: "Week 18 · Kano · Demo", initials: "MS" },
  { id: 4, name: "Grace Ade", detail: "Breastfeeding · Ibadan · Demo", initials: "GA" },
  { id: 5, name: "Zainab Musa", detail: "Week 36 · Kaduna · Demo", initials: "ZM" },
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
  size = "h-12 w-12 text-sm",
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
    { id: "home" as Tab, label: "Home", Icon: Home },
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
        <p className="rounded-[20px] border border-black/10 p-4 font-bold dark:border-white/15">
          No demo requests left.
        </p>
      );
    }
    return requests.map((person) => (
      <div
        key={person.id}
        className="flex items-center gap-3 rounded-[20px] border border-black/10 bg-white p-3 dark:border-white/15 dark:bg-[#111111]"
      >
        <Avatar initials={person.initials} size="h-14 w-14 text-base" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{person.name}</p>
          <p className="truncate text-sm text-black/55 dark:text-white/55">{person.detail}</p>
          {!compact && <p className="text-sm">sent you a friend request</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => {
              setRequests((old) => old.filter((item) => item.id !== person.id));
              demo(`${person.name} accepted in this demo.`);
            }}
            className="h-11 rounded-xl bg-[#7b1e2b] px-3 font-extrabold text-white"
          >
            Accept
          </button>
          <button
            type="button"
            onClick={() => {
              setRequests((old) => old.filter((item) => item.id !== person.id));
              demo(`${person.name} declined in this demo.`);
            }}
            className="h-11 rounded-xl bg-black/5 px-3 font-extrabold dark:bg-white/10"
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

      <div className="px-4 pt-5">
        <header className="flex items-center gap-2">
          <Heart className="h-8 w-8 shrink-0 text-[#7b1e2b]" strokeWidth={2.4} aria-hidden />
          <h1 className="min-w-0 flex-1 truncate text-[28px] leading-none font-black tracking-tight">
            Mamagist
          </h1>
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => demo("Notifications will come with the real community. This is a demo.")}
            className="grid h-11 w-11 place-items-center text-[#7b1e2b]"
          >
            <Bell className="h-7 w-7" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Settings"
            onClick={() => void navigate({ to: "/settings" })}
            className="grid h-11 w-11 place-items-center text-[#7b1e2b]"
          >
            <Settings className="h-7 w-7" aria-hidden />
          </button>
        </header>

        <nav
          aria-label="Community"
          className="mt-3 grid grid-cols-5 border-b border-black/10 dark:border-white/15"
        >
          {tabs.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
              className={`flex h-14 items-center justify-center border-b-[3px] ${
                tab === id
                  ? "border-[#7b1e2b] text-[#7b1e2b]"
                  : "border-transparent text-black dark:text-white"
              }`}
            >
              <Icon
                className="h-7 w-7"
                strokeWidth={tab === id ? 2.6 : 2}
                fill={id === "home" && tab === id ? WINE : "none"}
                aria-hidden
              />
            </button>
          ))}
        </nav>

        <p
          role="status"
          className="mt-3 rounded-full bg-[#fff3ec] px-4 py-2 text-center text-[13px] font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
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
                className="h-12 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-5 text-left text-base text-black/65 dark:bg-[#1c1c1e] dark:text-white/65"
              >
                Share with mothers...
              </button>
              <button
                type="button"
                aria-label="Add post picture"
                onClick={() => postInput.current?.click()}
                className="grid h-11 w-11 shrink-0 place-items-center text-[#7b1e2b]"
              >
                <ImageIcon className="h-8 w-8" aria-hidden />
              </button>
            </div>

            {composerOpen && (
              <div className="mt-4 rounded-[22px] border border-black/10 bg-white p-4 dark:border-white/15 dark:bg-[#111111]">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-black">Create demo post</h2>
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
                    className="w-full resize-none rounded-[18px] bg-[#fff3ec] p-4 text-base text-black outline-none placeholder:text-black/50 dark:bg-[#1c1c1e] dark:text-white dark:placeholder:text-white/50"
                  />
                </label>
                {postPicture && (
                  <img
                    src={postPicture}
                    alt="Your chosen post picture preview"
                    className="mt-3 max-h-72 w-full rounded-[18px] object-cover"
                  />
                )}
                <div className="mt-3 flex gap-3">
                  <button
                    type="button"
                    onClick={() => postInput.current?.click()}
                    className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
                  >
                    <Camera className="h-5 w-5" aria-hidden /> Add picture
                  </button>
                  <button
                    type="button"
                    disabled={!postText.trim() && !postPicture}
                    onClick={publishDemoPost}
                    className="h-12 flex-1 rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
                  >
                    Post demo
                  </button>
                </div>
                <p className="mt-3 text-center text-[13px] font-bold text-black/55 dark:text-white/55">
                  Demo only. Picture stays on this phone and is not uploaded.
                </p>
              </div>
            )}

            <div className="mt-5 grid grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => storyInput.current?.click()}
                className="relative h-48 overflow-hidden rounded-[18px] bg-gradient-to-b from-[#ffd3c0] via-[#ffe7d9] to-[#fff8f2] text-left text-black dark:from-[#4a1720] dark:via-[#2b1116] dark:to-[#171717] dark:text-white"
              >
                {storyPicture ? (
                  <img
                    src={storyPicture}
                    alt="Your chosen story picture preview"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <span className="absolute inset-x-0 top-0 grid h-[132px] place-items-center">
                    <Avatar initials="M" imageUrl={profilePicture} size="h-20 w-20 text-2xl" />
                  </span>
                )}
                <span className="absolute top-[112px] left-1/2 grid h-10 w-10 -translate-x-1/2 place-items-center rounded-full bg-[#7b1e2b] text-white ring-4 ring-white dark:ring-black">
                  <Plus className="h-6 w-6" aria-hidden />
                </span>
                <span className="absolute inset-x-0 bottom-0 bg-[#fff8f2]/95 px-2 pt-5 pb-3 text-center text-[15px] font-extrabold text-black">
                  {storyPicture ? "Your Story" : "Create Story"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => demo("Week 24 story is a demo sample.")}
                className="relative h-48 overflow-hidden rounded-[18px] bg-gradient-to-br from-[#ffe7d9] via-[#f4b183] to-[#7b1e2b] text-left text-white"
              >
                <span className="absolute top-3 left-3 grid h-12 w-12 place-items-center rounded-full border-[3px] border-[#7b1e2b] bg-white text-xl font-black text-[#7b1e2b]">
                  W
                </span>
                <span className="absolute inset-0 grid place-items-center text-7xl font-black text-white/25">
                  24
                </span>
                <span className="absolute right-3 bottom-3 left-3">
                  <span className="block text-[13px] font-bold text-white/90">Demo story</span>
                  <span className="block text-lg leading-tight font-extrabold">Week 24</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => demo("Breastfeeding story is a demo sample.")}
                className="relative h-48 overflow-hidden rounded-[18px] bg-gradient-to-br from-[#ffd3c0] via-[#e8a07d] to-[#7b1e2b] text-left text-white"
              >
                <span className="absolute top-3 left-3 grid h-12 w-12 place-items-center rounded-full border-[3px] border-[#7b1e2b] bg-white text-xl font-black text-[#7b1e2b]">
                  B
                </span>
                <Heart className="absolute top-1/2 left-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 text-white/30" aria-hidden />
                <span className="absolute right-3 bottom-3 left-3">
                  <span className="block text-[13px] font-bold text-white/90">Demo story</span>
                  <span className="block truncate text-lg leading-tight font-extrabold">
                    Breastfeeding
                  </span>
                </span>
              </button>
            </div>
            <p className="pt-2 text-[13px] text-black/55 dark:text-white/55">
              Sample stories for design testing. Not real posts.
            </p>
          </div>

          <div className="mt-4 border-t border-black/10 dark:border-white/15">
            {posts.map((post) => {
              const isLiked = Boolean(liked[post.id]);
              return (
                <article
                  key={post.id}
                  className="border-b border-black/10 px-4 py-4 dark:border-white/15"
                >
                  <div className="flex items-center gap-3">
                    <Avatar
                      initials={post.initials}
                      imageUrl={post.name === "You" ? profilePicture : undefined}
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-base font-extrabold">
                        {post.name} · {post.descriptor}
                      </h3>
                      <p className="flex items-center gap-1 text-[13px] text-black/55 dark:text-white/55">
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
                  <p className="mt-3 text-base leading-relaxed">{post.text}</p>
                  {post.imageUrl && (
                    <img
                      src={post.imageUrl}
                      alt="Demo post picture preview"
                      className="mt-3 max-h-80 w-full rounded-[20px] object-cover"
                    />
                  )}
                  <div className="mt-3 grid grid-cols-3 text-[15px] font-semibold text-black/70 dark:text-white/70">
                    <button
                      type="button"
                      aria-label={`Like ${post.name} post`}
                      aria-pressed={isLiked}
                      onClick={() => setLiked((old) => ({ ...old, [post.id]: !old[post.id] }))}
                      className={`flex min-h-11 items-center gap-2 ${isLiked ? "text-[#7b1e2b]" : ""}`}
                    >
                      <Heart className="h-6 w-6" fill={isLiked ? WINE : "none"} aria-hidden />
                      {post.likes + (isLiked ? 1 : 0)}
                    </button>
                    <button
                      type="button"
                      onClick={() => demo("Comments open when the real community starts.")}
                      className="flex min-h-11 items-center justify-center gap-2"
                    >
                      <MessageCircle className="h-6 w-6" aria-hidden /> Comment
                    </button>
                    <button
                      type="button"
                      onClick={() => demo("Sharing opens when the real community starts.")}
                      className="flex min-h-11 items-center justify-end gap-2"
                    >
                      <Share2 className="h-6 w-6" aria-hidden /> Share
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <section aria-label="Friend requests" className="px-4 pt-6">
            <div className="flex items-end justify-between gap-3">
              <h2 className="text-[28px] leading-none font-black">Friend Requests</h2>
              <span className="text-sm font-extrabold text-[#7b1e2b]">Demo</span>
            </div>
            <div className="mt-4 space-y-3">{requestCards(true)}</div>
            <button
              type="button"
              onClick={() => setTab("friends")}
              className="mt-4 h-12 w-full rounded-full bg-[#fff3ec] font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
            >
              See people you may know
            </button>
          </section>
        </section>
      )}

      {tab === "friends" && (
        <section aria-label="Friends" className="px-4 pt-5">
          <h2 className="text-[36px] leading-none font-black">Friend Requests</h2>
          <p className="mt-2 text-[15px] text-black/60 dark:text-white/65">
            Demo requests. No real mother can see this yet.
          </p>
          <div className="mt-5 space-y-3">{requestCards()}</div>

          <h3 className="mt-8 text-[28px] font-black">People you may know</h3>
          <div className="mt-3 space-y-3">
            {PEOPLE.map((person) => (
              <div
                key={person.id}
                className="flex items-center gap-3 rounded-[20px] border border-black/10 bg-white p-3 dark:border-white/15 dark:bg-[#111111]"
              >
                <Avatar initials={person.initials} size="h-14 w-14 text-base" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-extrabold">{person.name}</p>
                  <p className="truncate text-sm text-black/55 dark:text-white/55">
                    {person.detail}
                  </p>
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
                  className={`flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 font-extrabold ${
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
        <section aria-label="Circles" className="px-4 pt-5">
          <h2 className="text-[36px] leading-none font-black">Circles</h2>
          <p className="mt-2 text-[15px] text-black/60 dark:text-white/65">
            Small mother groups by stage. Demo only for now.
          </p>
          <div className="mt-5 space-y-3">
            {CIRCLES.map((circle) => (
              <div
                key={circle.id}
                className="overflow-hidden rounded-[22px] border border-black/10 bg-white dark:border-white/15 dark:bg-[#111111]"
              >
                <div className="relative h-36 bg-gradient-to-br from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b]">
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
                <div className="p-4">
                  <h3 className="text-lg font-black">{circle.name}</h3>
                  <p className="mt-1 text-sm text-black/60 dark:text-white/65">{circle.detail}</p>
                  <p className="mt-1 text-sm font-bold text-[#7b1e2b]">{circle.members}</p>
                  <div className="mt-4 flex gap-3">
                    <button
                      type="button"
                      onClick={() => demo(`${circle.name} circle is a demo sample.`)}
                      className="h-12 flex-1 rounded-full bg-[#7b1e2b] font-extrabold text-white"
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
                      className="flex h-12 flex-1 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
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

      {tab === "chat" && (
        <section aria-label="Chats" className="px-4 pt-5">
          <h2 className="text-[36px] leading-none font-black">Chats</h2>
          <p className="mt-2 text-[15px] text-black/60 dark:text-white/65">
            Friend chats will live here. Demo samples only.
          </p>
          <div className="mt-5 divide-y divide-black/10 dark:divide-white/15">
            {CHATS.map((chat) => (
              <button
                key={chat.name}
                type="button"
                onClick={() => demo(`Chat with ${chat.name} is a demo sample.`)}
                className="flex w-full items-center gap-3 py-4 text-left"
              >
                <Avatar initials={chat.initials} size="h-14 w-14 text-base" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{chat.name}</span>
                  <span className="block truncate text-sm text-black/55 dark:text-white/55">
                    {chat.text}
                  </span>
                </span>
                <span className="text-sm font-bold text-[#7b1e2b]">{chat.time}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {tab === "profile" && (
        <section aria-label="Profile" className="px-4 pt-5">
          <div className="overflow-hidden rounded-[24px] border border-black/10 bg-white dark:border-white/15 dark:bg-[#111111]">
            <div className="h-28 bg-gradient-to-r from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b]" />
            <div className="-mt-12 px-5 pb-5">
              <button
                type="button"
                aria-label="Choose profile picture"
                onClick={() => profileInput.current?.click()}
                className="relative block"
              >
                <Avatar initials="M" imageUrl={profilePicture} size="h-24 w-24 text-3xl" />
                <span className="absolute right-0 bottom-0 grid h-9 w-9 place-items-center rounded-full bg-[#7b1e2b] text-white ring-4 ring-white dark:ring-[#111111]">
                  <Camera className="h-5 w-5" aria-hidden />
                </span>
              </button>
              <h2 className="mt-3 text-[30px] leading-none font-black">Your Profile</h2>
              <p className="mt-2 text-[15px] text-black/60 dark:text-white/65">
                Real photo, name, stage and posts will show here when community opens.
              </p>
              <button
                type="button"
                onClick={() => profileInput.current?.click()}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#7b1e2b] font-extrabold text-white"
              >
                <Camera className="h-5 w-5" aria-hidden /> Choose profile picture
              </button>
              <button
                type="button"
                onClick={() => void navigate({ to: "/profile" })}
                className="mt-3 h-12 w-full rounded-full border-2 border-[#7b1e2b] font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
              >
                Open my Mamagist profile
              </button>
            </div>
          </div>
          <p className="mt-4 text-center text-sm font-bold text-black/55 dark:text-white/55">
            Demo profile. Picture preview stays on this phone and nothing is public yet.
          </p>
        </section>
      )}
    </main>
  );
}
