import {
  ArrowLeft,
  Bell,
  BellOff,
  Flag,
  Globe2,
  Heart,
  Image as ImageIcon,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Share2,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { validateCircleName } from "./communityApi";
import { INITIAL_DEMO_CIRCLES, type DemoCircle } from "./demoCirclesData";
import type { CommunityLocation, CommunityLocationPatch } from "./communityNavigation";
import { NameWithBadge } from "./Identity";
import { InviteMotherButton } from "./InviteMother";
import { PostBodyText } from "./PostBodyText";
import { useCommunityBackClose } from "./PostMedia";
import { FacebookTimestamp, POST_LIST_CLASS, POST_SECTION_CLASS } from "./timestamp";

export type DemoCirclePost = {
  id: number;
  name: string;
  username?: string;
  isVerified?: boolean;
  createdAt: string;
  initials: string;
  text: string;
  likes: number;
  imageUrl?: string | undefined;
  circleId?: string | null;
  sharedOriginal?: DemoCirclePost | null;
  sharedOriginalUnavailable?: boolean;
};

const DEMO_MEMBERS = [
  { name: "Chiamaka O.", username: "chiamakao", initials: "CO" },
  { name: "Aisha Bello", username: "aishabello", initials: "AB" },
  { name: "Blessing E.", username: "blessinge", initials: "BE" },
  { name: "Mariam Sule", username: "mariamsule", initials: "MS" },
];

function DemoAvatar({ initials, imageUrl }: { initials: string; imageUrl?: string | undefined }) {
  return (
    <span className="relative grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-white text-xs font-extrabold text-black dark:bg-[#fff3ec]">
      {imageUrl ? (
        <img src={imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

function DemoSheet({
  label,
  title,
  onClose,
  children,
}: {
  label: string;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useCommunityBackClose(true, onClose);
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={label}
      className="fixed inset-0 z-[65] flex items-end bg-black/55"
    >
      <button
        type="button"
        aria-label={`Close ${label} sheet`}
        onClick={onClose}
        className="absolute inset-0"
      />
      <section className="relative max-h-[86vh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pt-3 pb-7 text-black dark:bg-[#171717] dark:text-white">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-black/20 dark:bg-white/25" />
        <div className="mt-3 flex items-center gap-3">
          <h3 className="min-w-0 flex-1 text-xl font-black">{title}</h3>
          <span className="rounded-md bg-black/75 px-2 py-1 text-[10px] font-black tracking-wide text-white">
            DEMO
          </span>
          <button
            type="button"
            aria-label={`Close ${title}`}
            onClick={onClose}
            className="grid h-10 w-10 place-items-center"
          >
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function DemoCircles({
  circles: controlledCircles,
  onCirclesChange,
  demoUsername,
  posts,
  demoName,
  demoInitials,
  profilePicture,
  circlePictures,
  onChoosePicture,
  onNotice,
  onOpenComposer,
  onOpenPhotoComposer,
  onOpenPicture,
  onOpenProfile,
  onComment,
  onShare,
  location,
  onLocationChange,
  onBackToCommunity,
}: {
  circles?: DemoCircle[];
  onCirclesChange?: (circles: DemoCircle[]) => void;
  demoUsername?: string;
  posts: DemoCirclePost[];
  demoName: string;
  demoInitials: string;
  profilePicture?: string | undefined;
  circlePictures: Record<string, string>;
  onChoosePicture: (circleId: string) => void;
  onNotice: (message: string) => void;
  onOpenComposer: (circleId: string) => void;
  onOpenPhotoComposer: (circleId: string) => void;
  onOpenPicture: (post: DemoCirclePost) => void;
  onOpenProfile: (name: string) => void;
  onComment: (post: DemoCirclePost) => void;
  onShare: (post: DemoCirclePost) => void;
  location?: CommunityLocation | undefined;
  onLocationChange?: (patch: CommunityLocationPatch, replace?: boolean) => void;
  onBackToCommunity: () => void;
}) {
  const [localCircles, setLocalCircles] = useState(INITIAL_DEMO_CIRCLES);
  const circles = controlledCircles ?? localCircles;
  function setCircles(next: DemoCircle[] | ((old: DemoCircle[]) => DemoCircle[])) {
    const value = typeof next === "function" ? next(circles) : next;
    if (onCirclesChange) onCirclesChange(value);
    else setLocalCircles(value);
  }
  const [subtab, setSubtabState] = useState<"yours" | "posts" | "discover">(
    location?.circles ?? "yours",
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedIdState] = useState<string | undefined>(location?.circle);
  const [circleTab, setCircleTabState] = useState<"posts" | "about" | "photos" | "members">(
    location?.circleTab ?? "posts",
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [circleSearchOpen, setCircleSearchOpen] = useState(false);
  const [circleSearch, setCircleSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [liked, setLiked] = useState<Record<number, boolean>>({});
  const [formName, setFormName] = useState("");
  const [formDetail, setFormDetail] = useState("");
  const [formError, setFormError] = useState("");

  const selected = circles.find((circle) => circle.id === selectedId);
  const locationChangeRef = useRef(onLocationChange);
  locationChangeRef.current = onLocationChange;
  function changeLocation(patch: CommunityLocationPatch, replace = false) {
    locationChangeRef.current?.(patch, replace);
  }
  function setSubtab(next: "yours" | "posts" | "discover") {
    setSubtabState(next);
    setSelectedIdState(undefined);
    changeLocation({ tab: "circles", circles: next, circle: undefined, circleTab: undefined });
  }
  function setSelectedId(next: string | undefined) {
    setSelectedIdState(next);
    changeLocation({
      tab: "circles",
      circles: "yours",
      circle: next,
      circleTab: next ? circleTab : undefined,
    });
  }
  function setCircleTab(next: "posts" | "about" | "photos" | "members") {
    setCircleTabState(next);
    if (selectedId) {
      changeLocation({
        tab: "circles",
        circles: "yours",
        circle: selectedId,
        circleTab: next === "posts" ? undefined : next,
      });
    }
  }
  useCommunityBackClose(!onLocationChange && !selectedId, onBackToCommunity);
  useCommunityBackClose(!onLocationChange && Boolean(selectedId), () =>
    setSelectedIdState(undefined),
  );
  useCommunityBackClose(menuOpen, () => setMenuOpen(false));
  useEffect(() => {
    if (!location || location.tab !== "circles") return;
    setSubtabState(location.circles ?? "yours");
    setSelectedIdState(location.circle);
    setCircleTabState(location.circleTab ?? "posts");
  }, [location?.circle, location?.circleTab, location?.circles, location?.tab]);
  useEffect(() => {
    if (!location?.circle) return;
    const circle = circles.find((item) => item.id === location.circle);
    if (!circle || !circle.joined) {
      setSelectedIdState(undefined);
      setSubtabState(circle ? "discover" : "yours");
      changeLocation(
        {
          tab: "circles",
          circles: circle ? "discover" : "yours",
          circle: undefined,
          circleTab: undefined,
        },
        true,
      );
    }
  }, [circles, location?.circle]);

  const matches = (circle: DemoCircle) => {
    const query = search.trim().toLowerCase();
    return (
      !query ||
      circle.name.toLowerCase().includes(query) ||
      circle.detail.toLowerCase().includes(query)
    );
  };
  const joined = circles
    .filter((circle) => circle.joined)
    .sort((a, b) =>
      a.pinned === b.pinned
        ? b.newPosts - a.newPosts || a.name.localeCompare(b.name)
        : a.pinned
          ? -1
          : 1,
    );
  const discover = circles.filter((circle) => !circle.joined);
  const joinedIds = new Set(joined.map((circle) => circle.id));

  function openCircle(circle: DemoCircle) {
    setSelectedIdState(circle.id);
    setCircleTabState("posts");
    changeLocation({ tab: "circles", circles: "yours", circle: circle.id, circleTab: undefined });
    setCircles((old) =>
      old.map((item) => (item.id === circle.id ? { ...item, newPosts: 0 } : item)),
    );
  }

  function postCard(post: DemoCirclePost) {
    const isLiked = Boolean(liked[post.id]);
    return (
      <article key={post.id} className={POST_SECTION_CLASS}>
        <div className="flex items-center gap-3 px-4">
          <button
            type="button"
            aria-label={`Open ${post.name} profile`}
            onClick={() => onOpenProfile(post.name)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <DemoAvatar
              initials={post.initials}
              imageUrl={post.name === demoName ? profilePicture : undefined}
            />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold">
                <NameWithBadge name={post.name} isVerified={post.isVerified} />
              </span>
              <span className="block text-xs text-black/55 dark:text-white/55">
                <FacebookTimestamp iso={post.createdAt} /> · Demo
              </span>
            </span>
          </button>
        </div>
        <p className="mt-2 px-4 text-[15px] leading-relaxed break-words whitespace-pre-wrap">
          <PostBodyText key={post.id} text={post.text} />
        </p>
        {post.imageUrl && (
          <button
            type="button"
            aria-label="Open demo circle photo"
            onClick={() => onOpenPicture(post)}
            className="mt-3 block w-full"
          >
            <img
              src={post.imageUrl}
              alt="Demo circle post picture"
              className="max-h-[480px] w-full object-cover"
            />
          </button>
        )}
        {(post.sharedOriginal || post.sharedOriginalUnavailable) && (
          <div className="mx-4 mt-3 overflow-hidden rounded-2xl border border-black/15 dark:border-white/20">
            {post.sharedOriginal ? (
              <>
                <button
                  type="button"
                  aria-label={`Open ${post.sharedOriginal.name} profile`}
                  onClick={() => onOpenProfile(post.sharedOriginal!.name)}
                  className="flex w-full items-center gap-3 px-3 pt-3 text-left"
                >
                  <DemoAvatar initials={post.sharedOriginal.initials} />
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
                      <Globe2 className="h-3.5 w-3.5" aria-label="Original public post" />
                    </span>
                  </span>
                </button>
                {post.sharedOriginal.text && (
                  <p className="px-3 pt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                    <PostBodyText key={post.sharedOriginal.id} text={post.sharedOriginal.text} />
                  </p>
                )}
                {post.sharedOriginal.imageUrl && (
                  <button
                    type="button"
                    aria-label="Open original demo photo"
                    onClick={() => onOpenPicture(post.sharedOriginal!)}
                    className="mt-3 block w-full"
                  >
                    <img
                      src={post.sharedOriginal.imageUrl}
                      alt="Original demo post picture"
                      className="max-h-[480px] w-full object-cover"
                    />
                  </button>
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
            <Heart className="h-5 w-5" fill={isLiked ? "#7b1e2b" : "none"} aria-hidden />{" "}
            {post.likes + (isLiked ? 1 : 0)}
          </button>
          <button
            type="button"
            onClick={() => onComment(post)}
            className="flex min-h-10 items-center justify-center gap-1.5"
          >
            <MessageCircle className="h-5 w-5" aria-hidden /> Comment
          </button>
          <button
            type="button"
            aria-label={`Share ${post.name} post`}
            onClick={() => onShare(post)}
            className="flex min-h-10 items-center justify-end gap-1.5"
          >
            <Share2 className="h-5 w-5" aria-hidden /> Share
          </button>
        </div>
      </article>
    );
  }

  const createSheet = createOpen && (
    <DemoSheet label="Create a circle" title="Create a circle" onClose={() => setCreateOpen(false)}>
      <p className="text-sm font-semibold text-black/60 dark:text-white/65">
        Public demo circle. You will join at once and become circle admin in this demo.
      </p>
      <label className="mt-4 block">
        <span className="text-sm font-extrabold">Circle name</span>
        <input
          aria-label="Circle name"
          value={formName}
          maxLength={80}
          onChange={(event) => setFormName(event.target.value)}
          placeholder="Circle name"
          className="mt-1.5 h-12 w-full rounded-2xl bg-[#fff3ec] px-4 outline-none dark:bg-[#1c1c1e]"
        />
      </label>
      <label className="mt-3 block">
        <span className="text-sm font-extrabold">What is this circle for?</span>
        <textarea
          aria-label="What is this circle for?"
          value={formDetail}
          maxLength={300}
          rows={3}
          onChange={(event) => setFormDetail(event.target.value)}
          placeholder="What is this circle for?"
          className="mt-1.5 w-full resize-none rounded-2xl bg-[#fff3ec] px-4 py-3 outline-none dark:bg-[#1c1c1e]"
        />
      </label>
      {formError && (
        <p
          role="alert"
          className="mt-3 rounded-2xl bg-[#fff3ec] p-3 text-sm font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
        >
          {formError}
        </p>
      )}
      <button
        type="button"
        disabled={!formName.trim()}
        onClick={() => {
          const error = validateCircleName(formName, circles);
          if (error) {
            setFormError(error);
            return;
          }
          const circle: DemoCircle = {
            id: `demo-${Date.now()}`,
            name: formName.trim(),
            detail: formDetail.trim(),
            memberCount: 1,
            joined: true,
            pinned: false,
            notifications: true,
            newPosts: 0,
            admin: true,
            seeded: false,
          };
          setCircles((old) => [...old, circle]);
          setCreateOpen(false);
          setFormName("");
          setFormDetail("");
          setFormError("");
          setSubtab("yours");
          setSelectedId(circle.id);
          onNotice("Demo circle created. You are the circle admin in this demo.");
        }}
        className="mt-4 h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
      >
        Create circle
      </button>
    </DemoSheet>
  );

  if (selected) {
    const query = circleSearch.trim().toLowerCase();
    const circlePosts = posts.filter(
      (post) =>
        post.circleId === selected.id &&
        (!query ||
          post.text.toLowerCase().includes(query) ||
          post.sharedOriginal?.text.toLowerCase().includes(query) ||
          post.name.toLowerCase().includes(query)),
    );
    const ownPosts = circlePosts.filter((post) => post.name === demoName);
    const photoPosts = circlePosts.filter((post) => post.imageUrl);
    return (
      <section aria-label={`${selected.name} demo circle`}>
        <div className="sticky top-0 z-30 flex items-center gap-1 border-b border-black/10 bg-white px-2 py-2 dark:border-white/15 dark:bg-black">
          <button
            type="button"
            aria-label="Back to Circles"
            onClick={() => setSelectedId(undefined)}
            className="grid h-11 w-11 place-items-center"
          >
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
          <h2 className="min-w-0 flex-1 truncate text-xl font-black">{selected.name}</h2>
          <span className="rounded-md bg-black/75 px-2 py-1 text-[10px] font-black tracking-wide text-white">
            DEMO
          </span>
          <button
            type="button"
            aria-label={`More options for ${selected.name}`}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
            className="grid h-11 w-11 place-items-center"
          >
            <MoreHorizontal className="h-6 w-6" aria-hidden />
          </button>
          <button
            type="button"
            aria-label="Search in this circle"
            aria-expanded={circleSearchOpen}
            onClick={() => setCircleSearchOpen((open) => !open)}
            className="grid h-11 w-11 place-items-center"
          >
            <Search className="h-6 w-6" aria-hidden />
          </button>
        </div>
        {circleSearchOpen && (
          <label className="block px-4 pt-2">
            <span className="sr-only">Search posts in this circle</span>
            <input
              autoFocus
              aria-label="Search posts in this circle"
              value={circleSearch}
              onChange={(event) => setCircleSearch(event.target.value)}
              placeholder="Search posts or mothers"
              className="h-12 w-full rounded-full bg-[#fff3ec] px-4 outline-none dark:bg-[#1c1c1e]"
            />
          </label>
        )}
        <div className="relative mt-2 h-44 overflow-hidden bg-gradient-to-br from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b]">
          {circlePictures[selected.id] ? (
            <img
              src={circlePictures[selected.id]}
              alt={`${selected.name} circle picture preview`}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span
              className="absolute inset-0 grid place-items-center text-5xl font-black text-white"
              aria-hidden
            >
              {selected.name.slice(0, 1)}
            </span>
          )}
        </div>
        <div className="px-4 pt-4">
          <h3 className="text-2xl font-black">{selected.name}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-black/60 dark:text-white/65">
            <Globe2 className="h-4 w-4" aria-hidden /> Public circle · {selected.memberCount}{" "}
            members · Demo
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex -space-x-2">
              {DEMO_MEMBERS.map((member) => (
                <DemoAvatar key={member.username} initials={member.initials} />
              ))}
            </span>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="ml-auto flex h-11 items-center gap-2 rounded-full bg-[#7b1e2b] px-5 font-extrabold text-white"
            >
              <UserPlus className="h-5 w-5" aria-hidden /> Invite
            </button>
            <button
              type="button"
              aria-label={`Choose ${selected.name} circle picture`}
              onClick={() => onChoosePicture(selected.id)}
              className="h-11 rounded-full bg-[#fff3ec] px-4 text-sm font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
            >
              Picture
            </button>
          </div>
          <nav
            aria-label="Circle sections"
            className="mt-4 grid grid-cols-4 border-b border-black/10 dark:border-white/15"
          >
            {(["posts", "about", "photos", "members"] as const).map((id) => (
              <button
                key={id}
                type="button"
                aria-current={circleTab === id ? "page" : undefined}
                onClick={() => setCircleTab(id)}
                className={`h-11 border-b-[3px] text-sm font-extrabold capitalize ${circleTab === id ? "border-[#7b1e2b] text-[#7b1e2b] dark:text-[#ffd3c0]" : "border-transparent"}`}
              >
                {id}
              </button>
            ))}
          </nav>
        </div>

        {circleTab === "posts" && (
          <>
            <div className="px-4 pt-4">
              <div className="flex items-center gap-3">
                <DemoAvatar initials={demoInitials} imageUrl={profilePicture} />
                <button
                  type="button"
                  onClick={() => onOpenComposer(selected.id)}
                  className="h-11 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-left text-[15px] text-black/65 dark:bg-[#1c1c1e] dark:text-white/65"
                >
                  Write something...
                </button>
                <button
                  type="button"
                  aria-label="Add circle post picture"
                  onClick={() => onOpenPhotoComposer(selected.id)}
                  className="grid h-11 w-11 place-items-center"
                >
                  <ImageIcon className="h-7 w-7" aria-hidden />
                </button>
              </div>
              <button
                type="button"
                onClick={() => onOpenPhotoComposer(selected.id)}
                className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 border-y border-black/10 text-sm font-bold dark:border-white/15"
              >
                <ImageIcon className="h-5 w-5 text-[#7b1e2b]" aria-hidden /> Photo
              </button>
            </div>
            <div className={POST_LIST_CLASS}>
              {circlePosts.length ? (
                circlePosts.map(postCard)
              ) : (
                <p className="px-4 py-8 text-center font-bold text-black/55 dark:text-white/55">
                  No demo posts in this circle yet.
                </p>
              )}
            </div>
          </>
        )}
        {circleTab === "about" && (
          <div className="space-y-3 px-4 pt-5">
            <h4 className="font-black">About this circle</h4>
            <p className="leading-relaxed text-black/75 dark:text-white/75">{selected.detail}</p>
            <p className="font-bold">Public demo circle. Joined mothers can find it and join it.</p>
            <p className="font-bold">
              {selected.seeded
                ? "This demo circle belongs to Mamagist."
                : "You created this demo circle and you are admin."}
            </p>
          </div>
        )}
        {circleTab === "photos" && (
          <div className="px-4 pt-4">
            {photoPosts.length ? (
              <div className="grid grid-cols-3 gap-1.5">
                {photoPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    aria-label={`Open circle photo by ${post.name}`}
                    onClick={() => onOpenPicture(post)}
                    className="relative aspect-square overflow-hidden rounded-xl bg-[#fff3ec]"
                  >
                    <img
                      src={post.imageUrl}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center font-bold text-black/55 dark:text-white/55">
                No demo photos in this circle yet.
              </p>
            )}
          </div>
        )}
        {circleTab === "members" && (
          <div className="px-4 pt-3">
            {[
              { name: demoName || "You", username: "you", initials: demoInitials },
              ...DEMO_MEMBERS,
            ].map((member, index) => (
              <div
                key={`${member.username}-${index}`}
                className="flex items-center gap-3 border-b border-black/10 py-3 dark:border-white/15"
              >
                <DemoAvatar
                  initials={member.initials}
                  imageUrl={index === 0 ? profilePicture : undefined}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-extrabold">{member.name}</span>
                  <span className="block text-[13px] font-bold text-black/55 dark:text-white/60">
                    @{member.username}
                  </span>
                  {index === 0 && selected.admin && (
                    <span className="mt-0.5 inline-block rounded-full bg-[#fff3ec] px-2 py-0.5 text-[11px] font-black text-[#7b1e2b]">
                      Admin
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}

        {menuOpen && (
          <DemoSheet
            label={`${selected.name} menu`}
            title={selected.name}
            onClose={() => setMenuOpen(false)}
          >
            <div className="divide-y divide-black/10 dark:divide-white/15">
              {[
                {
                  icon: <Pencil className="h-5 w-5" />,
                  label: "Manage your content",
                  action: () => {
                    setMenuOpen(false);
                    setManageOpen(true);
                  },
                },
                {
                  icon: selected.pinned ? (
                    <PinOff className="h-5 w-5" />
                  ) : (
                    <Pin className="h-5 w-5" />
                  ),
                  label: selected.pinned ? "Unpin circle" : "Pin circle",
                  action: () => {
                    setCircles((old) =>
                      old.map((item) =>
                        item.id === selected.id ? { ...item, pinned: !item.pinned } : item,
                      ),
                    );
                    setMenuOpen(false);
                    onNotice(selected.pinned ? "Demo circle unpinned." : "Demo circle pinned.");
                  },
                },
                {
                  icon: <Share2 className="h-5 w-5" />,
                  label: "Share",
                  action: () => {
                    setMenuOpen(false);
                    onNotice("Demo circle is ready to share outside Mamagist.");
                  },
                },
                {
                  icon: <Flag className="h-5 w-5" />,
                  label: "Report circle",
                  action: () => {
                    setMenuOpen(false);
                    onNotice("Demo circle report sent.");
                  },
                },
                {
                  icon: selected.notifications ? (
                    <BellOff className="h-5 w-5" />
                  ) : (
                    <Bell className="h-5 w-5" />
                  ),
                  label: "Manage notifications",
                  action: () => {
                    setCircles((old) =>
                      old.map((item) =>
                        item.id === selected.id
                          ? { ...item, notifications: !item.notifications }
                          : item,
                      ),
                    );
                    setMenuOpen(false);
                    onNotice(
                      selected.notifications
                        ? "Demo circle notifications are off."
                        : "Demo circle notifications are on.",
                    );
                  },
                },
                {
                  icon: <LogOut className="h-5 w-5" />,
                  label: "Leave circle",
                  action: () => {
                    if (selected.admin && !selected.seeded) {
                      setMenuOpen(false);
                      onNotice(
                        "You are the only admin. Make another mother admin before you leave.",
                      );
                      return;
                    }
                    if (!window.confirm(`Leave ${selected.name}?`)) return;
                    setCircles((old) =>
                      old.map((item) =>
                        item.id === selected.id ? { ...item, joined: false, pinned: false } : item,
                      ),
                    );
                    setMenuOpen(false);
                    setSelectedId(undefined);
                    setSubtab("discover");
                    onNotice(`You left ${selected.name} in this demo.`);
                  },
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={item.action}
                  className="flex min-h-12 w-full items-center gap-3 px-1 text-left font-bold"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
                    {item.icon}
                  </span>
                  {item.label}
                </button>
              ))}
            </div>
          </DemoSheet>
        )}
        {manageOpen && (
          <DemoSheet
            label="Manage your content"
            title="Manage your content"
            onClose={() => setManageOpen(false)}
          >
            <div className="-mx-4">
              {ownPosts.length ? (
                ownPosts.map(postCard)
              ) : (
                <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">
                  You have no demo posts in this circle yet.
                </p>
              )}
            </div>
          </DemoSheet>
        )}
        {inviteOpen && (
          <DemoSheet
            label="Invite friends"
            title="Invite friends"
            onClose={() => setInviteOpen(false)}
          >
            <div className="mb-3">
              <InviteMotherButton
                demo
                username={demoUsername}
                circleSlug={selected.id}
                circleName={selected.name}
                label={`Invite a mother to ${selected.name}`}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white"
                onNotice={onNotice}
              />
            </div>
            {DEMO_MEMBERS.map((friend) => (
              <div
                key={friend.username}
                className="flex items-center gap-3 border-b border-black/10 py-3 dark:border-white/15"
              >
                <DemoAvatar initials={friend.initials} />
                <span className="min-w-0 flex-1 font-extrabold">{friend.name}</span>
                <button
                  type="button"
                  aria-label={`Invite ${friend.name} to ${selected.name}`}
                  onClick={() => {
                    setInviteOpen(false);
                    onNotice(`Demo invite sent to ${friend.name}.`);
                  }}
                  className="h-10 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white"
                >
                  Invite
                </button>
              </div>
            ))}
          </DemoSheet>
        )}
      </section>
    );
  }

  return (
    <section aria-label="Circles">
      <div className="sticky top-0 z-30 flex items-center gap-1 border-b border-black/10 bg-white px-2 py-2 dark:border-white/15 dark:bg-black">
        <button
          type="button"
          aria-label="Back to Community"
          onClick={onBackToCommunity}
          className="grid h-11 w-11 place-items-center"
        >
          <ArrowLeft className="h-6 w-6" aria-hidden />
        </button>
        <h2 className="min-w-0 flex-1 text-center text-xl font-black">Circles</h2>
        <span className="rounded-md bg-black/75 px-2 py-1 text-[10px] font-black tracking-wide text-white">
          DEMO
        </span>
        <button
          type="button"
          aria-label="Create a circle"
          onClick={() => setCreateOpen(true)}
          className="grid h-11 w-11 place-items-center rounded-full bg-black text-white dark:bg-white dark:text-black"
        >
          <Plus className="h-6 w-6" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Search circles"
          aria-expanded={searchOpen}
          onClick={() => setSearchOpen((open) => !open)}
          className="grid h-11 w-11 place-items-center"
        >
          <Search className="h-6 w-6" aria-hidden />
        </button>
      </div>
      <p className="px-4 pt-1.5 text-sm text-black/60 dark:text-white/65">
        Small mother groups. Demo only for now.
      </p>
      {searchOpen && (
        <label className="block px-4 pt-3">
          <span className="sr-only">Search circles by name</span>
          <input
            autoFocus
            aria-label="Search circles by name"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search circles"
            className="h-12 w-full rounded-full bg-[#fff3ec] px-4 outline-none dark:bg-[#1c1c1e]"
          />
        </label>
      )}
      <nav aria-label="Circles sections" className="mt-4 grid grid-cols-3 gap-2 px-4">
        {(
          [
            ["yours", "Your Circles"],
            ["posts", "Posts"],
            ["discover", "Discover"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={subtab === id ? "page" : undefined}
            onClick={() => setSubtab(id)}
            className={`h-11 rounded-full text-sm font-extrabold ${subtab === id ? "bg-[#7b1e2b] text-white" : "bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"}`}
          >
            {label}
          </button>
        ))}
      </nav>

      {subtab === "yours" && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="flex w-full items-center gap-3 border-b border-black/10 py-3 text-left dark:border-white/15"
          >
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
              <Plus className="h-7 w-7" aria-hidden />
            </span>
            <span>
              <span className="block font-black">Create a circle</span>
              <span className="block text-sm font-semibold text-black/55 dark:text-white/60">
                Start a small mother group
              </span>
            </span>
          </button>
          {joined.filter(matches).map((circle) => (
            <button
              key={circle.id}
              type="button"
              aria-label={`Open ${circle.name} circle`}
              onClick={() => openCircle(circle)}
              className="flex w-full items-center gap-3 border-b border-black/10 py-3 text-left dark:border-white/15"
            >
              <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b] font-black text-white">
                {circlePictures[circle.id] ? (
                  <img
                    src={circlePictures[circle.id]}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  circle.name.slice(0, 1)
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-black">{circle.name}</span>
                {circle.newPosts > 0 ? (
                  <span className="mt-0.5 flex items-center gap-1.5 text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#7b1e2b]" />
                    {circle.newPosts} new posts
                  </span>
                ) : (
                  <span className="mt-0.5 block text-sm font-semibold text-black/55 dark:text-white/60">
                    {circle.memberCount} members · No new posts
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}
      {subtab === "posts" && (
        <div className={POST_LIST_CLASS}>
          {posts.filter((post) => post.circleId && joinedIds.has(post.circleId)).length ? (
            posts.filter((post) => post.circleId && joinedIds.has(post.circleId)).map(postCard)
          ) : (
            <p className="px-4 py-8 text-center font-bold text-black/55 dark:text-white/55">
              No demo posts from your circles yet.
            </p>
          )}
        </div>
      )}
      {subtab === "discover" && (
        <div className="px-4 pt-3">
          {discover.filter(matches).map((circle) => (
            <div
              key={circle.id}
              className="flex items-center gap-3 border-b border-black/10 py-3 dark:border-white/15"
            >
              <span className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b] font-black text-white">
                {circlePictures[circle.id] ? (
                  <img
                    src={circlePictures[circle.id]}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  circle.name.slice(0, 1)
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-black">{circle.name}</span>
                <span className="mt-0.5 line-clamp-2 block text-sm font-semibold text-black/60 dark:text-white/65">
                  {circle.detail}
                </span>
                <span className="mt-0.5 block text-[13px] font-bold text-[#7b1e2b] dark:text-[#ffd3c0]">
                  Public circle · {circle.memberCount} members · Demo
                </span>
              </span>
              <button
                type="button"
                aria-label={`Join ${circle.name} circle`}
                onClick={() => {
                  const next = { ...circle, joined: true, memberCount: circle.memberCount + 1 };
                  setCircles((old) => old.map((item) => (item.id === circle.id ? next : item)));
                  setSubtab("yours");
                  setSelectedId(circle.id);
                  onNotice(`You joined ${circle.name} in this demo.`);
                }}
                className="h-11 shrink-0 rounded-full bg-[#7b1e2b] px-5 font-extrabold text-white"
              >
                Join
              </button>
            </div>
          ))}
        </div>
      )}
      {createSheet}
    </section>
  );
}
