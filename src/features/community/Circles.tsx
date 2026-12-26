import {
  ArrowLeft,
  Bell,
  BellOff,
  Camera,
  ChevronRight,
  EyeOff,
  Flag,
  Globe2,
  Image as ImageIcon,
  LogOut,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  Share2,
  Shield,
  UserMinus,
  UserPlus,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  createCircle,
  hideCirclePost,
  joinCircle,
  leaveCircle,
  makeCircleAdmin,
  markCircleSeen,
  removeCircleMember,
  reportCircle,
  SEEDED_CIRCLE_SLUGS,
  sendMessage,
  setCircleNotifications,
  setCirclePinned,
  sortJoinedCircles,
  startConversation,
  updateCircle,
  uploadCommunityPicture,
  validateCircleName,
  type CommunityCircle,
  type CommunityData,
  type CommunityPost,
  type Person,
} from "./communityApi";
import { inviteUrl } from "./growth";
import { NameWithBadge } from "./Identity";
import { InviteMotherButton } from "./InviteMother";
import type { CommunityLocation, CommunityLocationPatch } from "./communityNavigation";
import { useCommunityBackClose } from "./PostMedia";
import { POST_LIST_CLASS } from "./timestamp";

type CirclesSubtab = "yours" | "posts" | "discover";
type CircleViewTab = "posts" | "about" | "photos" | "members";

function CircleAvatar({ person, size = "h-10 w-10 text-xs" }: { person: Person; size?: string }) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-white font-extrabold text-black dark:bg-[#fff3ec] ${size}`}
    >
      {person.avatarUrl ? (
        <img
          src={person.avatarUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        person.initials
      )}
    </span>
  );
}

export function CirclePicture({
  circle,
  size = "h-14 w-14",
}: {
  circle: Pick<CommunityCircle, "name" | "imageUrl">;
  size?: string;
}) {
  const initials = circle.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b] font-black text-white ${size}`}
    >
      {circle.imageUrl ? (
        <img src={circle.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <span aria-hidden>{initials || "M"}</span>
      )}
    </span>
  );
}

function Sheet({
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

function MenuRow({
  icon,
  label,
  danger = false,
  disabled = false,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-12 w-full items-center gap-3 px-1 text-left font-bold disabled:opacity-40 ${danger ? "text-[#7b1e2b] dark:text-[#ffd3c0]" : ""}`}
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
        {icon}
      </span>
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight className="h-5 w-5 shrink-0 text-black/35 dark:text-white/40" aria-hidden />
    </button>
  );
}

export function RealCircles({
  userId,
  me,
  data,
  busy,
  act,
  reload,
  setNotice,
  postCard,
  openProfile,
  openComposer,
  openPhotoComposer,
  openPicture,
  location,
  onLocationChange,
  onBackToCommunity,
}: {
  userId: string;
  me: Person;
  data: CommunityData;
  busy: boolean;
  act: (work: () => Promise<unknown>, success: string) => Promise<boolean>;
  reload: () => Promise<void>;
  setNotice: (notice: string) => void;
  postCard: (post: CommunityPost) => ReactNode;
  openProfile: (person: Person) => void;
  openComposer: (circleId: string) => void;
  openPhotoComposer: (circleId: string) => void;
  openPicture: (post: CommunityPost) => void;
  location?: CommunityLocation | undefined;
  onLocationChange?: (patch: CommunityLocationPatch, replace?: boolean) => void;
  onBackToCommunity: () => void;
}) {
  const [subtab, setSubtabState] = useState<CirclesSubtab>(location?.circles ?? "yours");
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCircleId, setSelectedCircleIdState] = useState<string | undefined>(
    location?.circle,
  );
  const [circleTab, setCircleTabState] = useState<CircleViewTab>(location?.circleTab ?? "posts");
  const [circleSearchOpen, setCircleSearchOpen] = useState(false);
  const [circleSearch, setCircleSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [pendingOpenId, setPendingOpenId] = useState<string>();
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formFile, setFormFile] = useState<File>();
  const [formError, setFormError] = useState("");
  const formInput = useRef<HTMLInputElement>(null);
  const locationChangeRef = useRef(onLocationChange);
  locationChangeRef.current = onLocationChange;
  function changeLocation(patch: CommunityLocationPatch, replace = false) {
    locationChangeRef.current?.(patch, replace);
  }
  function setSubtab(next: CirclesSubtab) {
    setSubtabState(next);
    setSelectedCircleIdState(undefined);
    changeLocation({ tab: "circles", circles: next, circle: undefined, circleTab: undefined });
  }
  function setSelectedCircleId(next: string | undefined) {
    setSelectedCircleIdState(next);
    changeLocation({
      tab: "circles",
      circles: "yours",
      circle: next,
      circleTab: next ? circleTab : undefined,
    });
  }
  function setCircleTab(next: CircleViewTab) {
    setCircleTabState(next);
    if (selectedCircleId) {
      changeLocation({
        tab: "circles",
        circles: "yours",
        circle: selectedCircleId,
        circleTab: next === "posts" ? undefined : next,
      });
    }
  }

  const hiddenPostIds = useMemo(() => new Set(data.hiddenPostIds), [data.hiddenPostIds]);
  const joinedCircles = useMemo(
    () => sortJoinedCircles(data.circles.filter((circle) => circle.joined)),
    [data.circles],
  );
  const discoverCircles = useMemo(
    () =>
      data.circles.filter((circle) => !circle.joined).sort((a, b) => a.name.localeCompare(b.name)),
    [data.circles],
  );
  const selectedCircle = data.circles.find((circle) => circle.id === selectedCircleId);
  const friends = data.friendships
    .filter((item) => item.status === "accepted")
    .map((item) => item.person);
  const circlesReady = data.circles.every((circle) => circle.circlesReady !== false);

  useCommunityBackClose(!onLocationChange && !selectedCircleId, onBackToCommunity);
  useCommunityBackClose(!onLocationChange && Boolean(selectedCircleId), () => closeCircle());
  useCommunityBackClose(menuOpen, () => setMenuOpen(false));
  useEffect(() => {
    if (!location || location.tab !== "circles") return;
    setSubtabState(location.circles ?? "yours");
    setSelectedCircleIdState(location.circle);
    setCircleTabState(location.circleTab ?? "posts");
  }, [location?.circle, location?.circleTab, location?.circles, location?.tab]);
  useEffect(() => {
    if (!location?.circle) return;
    const circle = data.circles.find((item) => item.id === location.circle);
    if (!circle || !circle.joined) {
      setSelectedCircleIdState(undefined);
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
      if (!circle) setNotice("That circle is not available. Choose another circle.");
    }
  }, [data.circles, location?.circle]);

  useEffect(() => {
    if (!pendingOpenId) return;
    const circle = data.circles.find((item) => item.id === pendingOpenId);
    if (circle?.joined) {
      setPendingOpenId(undefined);
      openCircle(circle);
    }
    // openCircle is stable enough for this one pending transition.
  }, [data.circles, pendingOpenId]);

  function matches(circle: CommunityCircle) {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return (
      circle.name.toLowerCase().includes(query) || circle.description.toLowerCase().includes(query)
    );
  }

  function openCircle(circle: CommunityCircle) {
    setSelectedCircleIdState(circle.id);
    setCircleTabState("posts");
    changeLocation({ tab: "circles", circles: "yours", circle: circle.id, circleTab: undefined });
    setCircleSearch("");
    setCircleSearchOpen(false);
    setMenuOpen(false);
    void markCircleSeen(circle.id).catch(() => undefined);
  }

  function closeCircle() {
    setSelectedCircleIdState(undefined);
    changeLocation({ tab: "circles", circles: "yours", circle: undefined, circleTab: undefined });
    setMenuOpen(false);
    setCircleSearchOpen(false);
    setCircleSearch("");
    void reload().catch(() => undefined);
  }

  async function joinAndOpen(circle: CommunityCircle) {
    const ok = await act(() => joinCircle(userId, circle.id), `You joined ${circle.name}.`);
    if (ok) {
      setSubtab("yours");
      setPendingOpenId(circle.id);
    }
  }

  function openCreate() {
    setFormName("");
    setFormDescription("");
    setFormFile(undefined);
    setFormError("");
    setCreateOpen(true);
  }

  function openEdit(circle: CommunityCircle) {
    setFormName(circle.name);
    setFormDescription(circle.description);
    setFormFile(undefined);
    setFormError("");
    setEditOpen(true);
  }

  async function submitCreate() {
    const error = validateCircleName(formName, data.circles, undefined, data.isAdmin);
    if (error) {
      setFormError(error);
      return;
    }
    if (formDescription.trim().length > 300) {
      setFormError("Circle description is too long. Use 300 characters or less.");
      return;
    }
    let createdId = "";
    let ready = true;
    const ok = await act(async () => {
      const imageUrl = formFile ? await uploadCommunityPicture(userId, formFile, "circle") : null;
      const created = await createCircle(userId, formName, formDescription, imageUrl);
      createdId = created.id;
      ready = created.ready;
    }, "Circle created. You are the circle admin.");
    if (ok) {
      setCreateOpen(false);
      setSubtab("yours");
      if (!ready) {
        setNotice(
          "Circle created and you joined it. Circle admin tools need the new database update first.",
        );
      }
      if (createdId) setPendingOpenId(createdId);
    }
  }

  async function submitEdit(circle: CommunityCircle) {
    const error = validateCircleName(formName, data.circles, circle.id, data.isAdmin);
    if (error) {
      setFormError(error);
      return;
    }
    if (formDescription.trim().length > 300) {
      setFormError("Circle description is too long. Use 300 characters or less.");
      return;
    }
    const ok = await act(async () => {
      const imageUrl = formFile
        ? await uploadCommunityPicture(userId, formFile, "circle")
        : circle.imageUrl;
      await updateCircle(circle.id, formName, formDescription, imageUrl);
    }, "Circle updated.");
    if (ok) setEditOpen(false);
  }

  async function shareOutside(circle: CommunityCircle) {
    const text = `${circle.name} on Mamagist Community\n\n${circle.description}`.trim();
    try {
      if (navigator.share) {
        await navigator.share({
          title: circle.name,
          text,
          url: data.me.username ? inviteUrl(data.me.username, circle.slug) : window.location.href,
        });
      } else {
        await navigator.clipboard.writeText(
          `${text}\n${data.me.username ? inviteUrl(data.me.username, circle.slug) : window.location.href}`,
        );
      }
      setNotice("Circle is ready to share outside Mamagist.");
      setShareOpen(false);
      setInviteOpen(false);
    } catch {
      setNotice("Sharing was cancelled.");
    }
  }

  async function sendCircleToFriend(circle: CommunityCircle, friend: Person, invite: boolean) {
    const ok = await act(
      async () => {
        const conversationId = await startConversation(friend.id);
        await sendMessage(
          userId,
          conversationId,
          invite
            ? `Please join my Mamagist circle, ${circle.name}. ${circle.description}\n\nOpen Community, then Circles, then Discover to join.`
            : `See this Mamagist circle, ${circle.name}. ${circle.description}\n\nOpen Community, then Circles to find it.`,
        );
      },
      invite ? `Invite sent to ${friend.name}.` : `Circle sent to ${friend.name}.`,
    );
    if (ok) {
      setInviteOpen(false);
      setShareOpen(false);
    }
  }

  function leaveSelected(circle: CommunityCircle) {
    const otherAdmins = (circle.members ?? []).filter(
      (member) => member.role === "admin" && member.person.id !== userId,
    ).length;
    const seeded = (SEEDED_CIRCLE_SLUGS as readonly string[]).includes(circle.slug);
    if (circle.myRole === "admin" && otherAdmins === 0 && !seeded && !data.isAdmin) {
      setMenuOpen(false);
      setNotice("You are the only admin. Make another mother admin before you leave.");
      setCircleTab("members");
      return;
    }
    if (!window.confirm(`Leave ${circle.name}?`)) return;
    void act(() => leaveCircle(userId, circle.id), `You left ${circle.name}.`).then((ok) => {
      if (ok) {
        setMenuOpen(false);
        setSelectedCircleIdState(undefined);
        setSubtabState("discover");
        changeLocation({
          tab: "circles",
          circles: "discover",
          circle: undefined,
          circleTab: undefined,
        });
      }
    });
  }

  const circleForm = (editing: CommunityCircle | null) => (
    <Sheet
      label={editing ? "Edit circle" : "Create a circle"}
      title={editing ? "Edit circle" : "Create a circle"}
      onClose={() => (editing ? setEditOpen(false) : setCreateOpen(false))}
    >
      <p className="text-sm font-semibold text-black/60 dark:text-white/65">
        Public circle. Joined mothers can find it in Discover and join.
        {!editing && " You will join at once and become circle admin."}
      </p>
      <label className="mt-4 block">
        <span className="text-sm font-extrabold">Circle name</span>
        <input
          aria-label="Circle name"
          value={formName}
          maxLength={80}
          onChange={(event) => setFormName(event.target.value)}
          placeholder="Circle name"
          className="mt-1.5 h-12 w-full rounded-2xl bg-[#fff3ec] px-4 outline-none focus:ring-2 focus:ring-[#7b1e2b] dark:bg-[#1c1c1e]"
        />
      </label>
      <label className="mt-3 block">
        <span className="text-sm font-extrabold">What is this circle for?</span>
        <textarea
          aria-label="What is this circle for?"
          value={formDescription}
          maxLength={300}
          rows={3}
          onChange={(event) => setFormDescription(event.target.value)}
          placeholder="What is this circle for?"
          className="mt-1.5 w-full resize-none rounded-2xl bg-[#fff3ec] px-4 py-3 outline-none focus:ring-2 focus:ring-[#7b1e2b] dark:bg-[#1c1c1e]"
        />
      </label>
      <input
        ref={formInput}
        type="file"
        accept="image/*"
        aria-label="Choose circle picture"
        className="hidden"
        onChange={(event) => {
          setFormFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        onClick={() => formInput.current?.click()}
        className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
      >
        <Camera className="h-5 w-5" aria-hidden />
        {formFile ? "Picture chosen" : editing?.imageUrl ? "Change picture" : "Add picture"}
      </button>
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
        disabled={busy || !formName.trim()}
        onClick={() => void (editing ? submitEdit(editing) : submitCreate())}
        className="mt-4 h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
      >
        {busy ? "Saving..." : editing ? "Save circle" : "Create circle"}
      </button>
    </Sheet>
  );

  if (selectedCircle) {
    const circle = selectedCircle;
    const canModerate = data.isAdmin || circle.myRole === "admin";
    const circlePosts = data.posts.filter(
      (post) => post.circleId === circle.id && !hiddenPostIds.has(post.id),
    );
    const query = circleSearch.trim().toLowerCase();
    const visibleCirclePosts = query
      ? circlePosts.filter(
          (post) =>
            post.body.toLowerCase().includes(query) ||
            post.author.name.toLowerCase().includes(query) ||
            (post.author.username ?? "").toLowerCase().includes(query),
        )
      : circlePosts;
    const ownCirclePosts = circlePosts.filter((post) => post.userId === userId);
    const photoPosts = circlePosts.filter((post) => post.imageUrl);
    const members = circle.members ?? [];
    const creator = members.find((member) => member.person.id === circle.createdBy)?.person;
    const seeded = (SEEDED_CIRCLE_SLUGS as readonly string[]).includes(circle.slug);
    const inviteFriends = friends.filter(
      (friend) => !members.some((member) => member.person.id === friend.id),
    );

    return (
      <section aria-label={`${circle.name} circle`}>
        <div className="sticky top-0 z-30 flex items-center gap-1 border-b border-black/10 bg-white px-2 py-2 dark:border-white/15 dark:bg-black">
          <button
            type="button"
            aria-label="Back to Circles"
            onClick={closeCircle}
            className="grid h-11 w-11 place-items-center"
          >
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
          <h2 className="min-w-0 flex-1 truncate text-xl font-black">{circle.name}</h2>
          <button
            type="button"
            aria-label={`More options for ${circle.name}`}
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
              onChange={(event) => {
                setCircleSearch(event.target.value);
                setCircleTab("posts");
              }}
              placeholder="Search posts or mothers"
              className="h-12 w-full rounded-full bg-[#fff3ec] px-4 outline-none focus:ring-2 focus:ring-[#7b1e2b] dark:bg-[#1c1c1e]"
            />
          </label>
        )}

        <div className="relative mt-2 h-44 overflow-hidden bg-gradient-to-br from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b]">
          {circle.imageUrl ? (
            <img
              src={circle.imageUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <span
              className="absolute inset-0 grid place-items-center text-5xl font-black text-white"
              aria-hidden
            >
              {circle.name.trim().slice(0, 1).toUpperCase() || "M"}
            </span>
          )}
        </div>

        <div className="px-4 pt-4">
          <h3 className="text-2xl font-black">{circle.name}</h3>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-black/60 dark:text-white/65">
            <Globe2 className="h-4 w-4" aria-hidden />
            Public circle · {circle.memberCount} {circle.memberCount === 1 ? "member" : "members"}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex -space-x-2" aria-label="Circle members">
              {members.slice(0, 6).map((member) => (
                <CircleAvatar
                  key={member.person.id}
                  person={member.person}
                  size="h-9 w-9 text-[10px]"
                />
              ))}
            </span>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="ml-auto flex h-11 items-center gap-2 rounded-full bg-[#7b1e2b] px-5 font-extrabold text-white"
            >
              <UserPlus className="h-5 w-5" aria-hidden /> Invite
            </button>
          </div>

          <nav
            aria-label="Circle sections"
            className="mt-4 grid grid-cols-4 border-b border-black/10 dark:border-white/15"
          >
            {(
              [
                ["posts", "Posts"],
                ["about", "About"],
                ["photos", "Photos"],
                ["members", "Members"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-current={circleTab === id ? "page" : undefined}
                onClick={() => setCircleTab(id)}
                className={`h-11 border-b-[3px] text-sm font-extrabold ${circleTab === id ? "border-[#7b1e2b] text-[#7b1e2b] dark:text-[#ffd3c0]" : "border-transparent"}`}
              >
                {label}
              </button>
            ))}
          </nav>
        </div>

        {circleTab === "posts" && (
          <>
            <div className="px-4 pt-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Open your public profile"
                  onClick={() => openProfile(me)}
                >
                  <CircleAvatar person={me} />
                </button>
                <button
                  type="button"
                  onClick={() => openComposer(circle.id)}
                  className="h-11 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-left text-[15px] text-black/65 dark:bg-[#1c1c1e] dark:text-white/65"
                >
                  Write something...
                </button>
                <button
                  type="button"
                  aria-label="Add circle post picture"
                  onClick={() => openPhotoComposer(circle.id)}
                  className="grid h-11 w-11 shrink-0 place-items-center"
                >
                  <ImageIcon className="h-7 w-7" aria-hidden />
                </button>
              </div>
              <button
                type="button"
                onClick={() => openPhotoComposer(circle.id)}
                className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 border-y border-black/10 text-sm font-bold dark:border-white/15"
              >
                <ImageIcon className="h-5 w-5 text-[#7b1e2b]" aria-hidden /> Photo
              </button>
            </div>
            <div className={POST_LIST_CLASS}>
              {visibleCirclePosts.length ? (
                visibleCirclePosts.map((post) => (
                  <div key={post.id}>
                    {postCard(post)}
                    {canModerate && post.userId !== userId && (
                      <div className="px-4 pb-3">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            if (window.confirm("Hide this post from this circle?")) {
                              void act(
                                () => hideCirclePost(post.id),
                                "Post hidden from this circle.",
                              );
                            }
                          }}
                          className="flex h-10 items-center gap-2 rounded-full bg-[#fff3ec] px-4 text-sm font-extrabold text-[#7b1e2b] disabled:opacity-40 dark:bg-[#2b1116] dark:text-[#ffd3c0]"
                        >
                          <EyeOff className="h-5 w-5" aria-hidden /> Hide post in circle
                        </button>
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <p className="px-4 py-8 text-center font-bold text-black/55 dark:text-white/55">
                  {query
                    ? "No post matches your search."
                    : "No posts in this circle yet. Write the first one."}
                </p>
              )}
            </div>
          </>
        )}

        {circleTab === "about" && (
          <div className="space-y-4 px-4 pt-5">
            <section>
              <h4 className="font-black">About this circle</h4>
              <p className="mt-1.5 leading-relaxed text-black/75 dark:text-white/75">
                {circle.description || "A public Mamagist circle for mothers to help each other."}
              </p>
            </section>
            <p className="flex gap-2 font-bold">
              <Globe2 className="mt-0.5 h-5 w-5 shrink-0 text-[#7b1e2b]" aria-hidden />
              Public circle. Joined mothers can find it, join it and see circle members.
            </p>
            <p className="flex gap-2 font-bold">
              <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#7b1e2b]" aria-hidden />
              {seeded
                ? "This circle belongs to Mamagist. Mamagist admin keeps it safe."
                : creator
                  ? `Created by ${creator.name}.`
                  : "Circle admin keeps this circle safe."}
            </p>
            <p className="font-bold">
              {circle.memberCount} {circle.memberCount === 1 ? "member" : "members"}
            </p>
            {canModerate && (
              <button
                type="button"
                onClick={() => openEdit(circle)}
                className="flex h-11 items-center gap-2 rounded-full bg-[#fff3ec] px-5 font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
              >
                <Pencil className="h-5 w-5" aria-hidden /> Edit circle
              </button>
            )}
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
                    aria-label={`Open circle photo by ${post.author.name}`}
                    onClick={() => openPicture(post)}
                    className="relative aspect-square overflow-hidden rounded-xl bg-[#fff3ec] dark:bg-[#2b1116]"
                  >
                    <img
                      src={post.imageUrl ?? ""}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <p className="py-8 text-center font-bold text-black/55 dark:text-white/55">
                No photos in this circle yet.
              </p>
            )}
          </div>
        )}

        {circleTab === "members" && (
          <div className="px-4 pt-3">
            {members.map((member) => {
              const isSelf = member.person.id === userId;
              const mamagistAdmin = isSelf && data.isAdmin;
              const canRemove = canModerate && !isSelf && (member.role !== "admin" || data.isAdmin);
              return (
                <div
                  key={member.person.id}
                  className="flex items-center gap-3 border-b border-black/10 py-3 dark:border-white/15"
                >
                  <button
                    type="button"
                    aria-label={`Open ${member.person.name} profile`}
                    onClick={() => openProfile(member.person)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <CircleAvatar person={member.person} size="h-12 w-12 text-sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-extrabold">
                        <NameWithBadge
                          name={member.person.name}
                          isVerified={member.person.isVerified}
                        />
                      </span>
                      {member.person.username && (
                        <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
                          @{member.person.username}
                        </span>
                      )}
                      {(member.role === "admin" || mamagistAdmin) && (
                        <span className="mt-0.5 inline-block rounded-full bg-[#fff3ec] px-2 py-0.5 text-[11px] font-black text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
                          {mamagistAdmin ? "Mamagist admin" : "Admin"}
                        </span>
                      )}
                    </span>
                  </button>
                  {canModerate && !isSelf && member.role === "member" && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Make ${member.person.name} admin`}
                      onClick={() => {
                        if (
                          window.confirm(`Make ${member.person.name} an admin of ${circle.name}?`)
                        ) {
                          void act(
                            () => makeCircleAdmin(circle.id, member.person.id),
                            `${member.person.name} is now a circle admin.`,
                          );
                        }
                      }}
                      className="h-10 shrink-0 rounded-full bg-[#fff3ec] px-3 text-[13px] font-extrabold text-[#7b1e2b] disabled:opacity-40 dark:bg-[#2b1116] dark:text-[#ffd3c0]"
                    >
                      Make admin
                    </button>
                  )}
                  {canRemove && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Remove ${member.person.name} from circle`}
                      onClick={() => {
                        if (window.confirm(`Remove ${member.person.name} from ${circle.name}?`)) {
                          void act(
                            () => removeCircleMember(circle.id, member.person.id),
                            `${member.person.name} was removed from ${circle.name}.`,
                          );
                        }
                      }}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/5 text-[#7b1e2b] disabled:opacity-40 dark:bg-white/10 dark:text-[#ffd3c0]"
                    >
                      <UserMinus className="h-5 w-5" aria-hidden />
                    </button>
                  )}
                </div>
              );
            })}
            {!members.length && (
              <p className="py-8 text-center font-bold text-black/55 dark:text-white/55">
                No members to show yet.
              </p>
            )}
          </div>
        )}

        {menuOpen && (
          <Sheet
            label={`${circle.name} menu`}
            title={circle.name}
            onClose={() => setMenuOpen(false)}
          >
            <div className="divide-y divide-black/10 dark:divide-white/15">
              <MenuRow
                icon={<Pencil className="h-5 w-5" />}
                label="Manage your content"
                onClick={() => {
                  setMenuOpen(false);
                  setManageOpen(true);
                }}
              />
              <MenuRow
                icon={circle.pinned ? <PinOff className="h-5 w-5" /> : <Pin className="h-5 w-5" />}
                label={circle.pinned ? "Unpin circle" : "Pin circle"}
                disabled={busy}
                onClick={() =>
                  void act(
                    () => setCirclePinned(circle.id, !circle.pinned),
                    circle.pinned
                      ? "Circle unpinned."
                      : "Circle pinned to the top of Your Circles.",
                  ).then((ok) => ok && setMenuOpen(false))
                }
              />
              <MenuRow
                icon={<Share2 className="h-5 w-5" />}
                label="Share"
                onClick={() => {
                  setMenuOpen(false);
                  setShareOpen(true);
                }}
              />
              <MenuRow
                icon={<Flag className="h-5 w-5" />}
                label="Report circle"
                onClick={() => {
                  setMenuOpen(false);
                  setReportReason("");
                  setReportOpen(true);
                }}
              />
              <MenuRow
                icon={
                  circle.notificationsEnabled === false ? (
                    <BellOff className="h-5 w-5" />
                  ) : (
                    <Bell className="h-5 w-5" />
                  )
                }
                label="Manage notifications"
                onClick={() => {
                  setMenuOpen(false);
                  setNotificationsOpen(true);
                }}
              />
              <MenuRow
                icon={<LogOut className="h-5 w-5" />}
                label="Leave circle"
                danger
                disabled={busy}
                onClick={() => leaveSelected(circle)}
              />
            </div>
          </Sheet>
        )}

        {manageOpen && (
          <Sheet
            label="Manage your content"
            title="Manage your content"
            onClose={() => setManageOpen(false)}
          >
            <p className="text-sm font-semibold text-black/60 dark:text-white/65">
              Your posts in {circle.name}. Use the three dots on a post to edit or delete it.
            </p>
            <div className="-mx-4 mt-3">
              {ownCirclePosts.length ? (
                ownCirclePosts.map((post) => <div key={post.id}>{postCard(post)}</div>)
              ) : (
                <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">
                  You have no posts in this circle yet.
                </p>
              )}
            </div>
          </Sheet>
        )}

        {shareOpen && (
          <Sheet label="Share circle" title="Share circle" onClose={() => setShareOpen(false)}>
            <div className="divide-y divide-black/10 dark:divide-white/15">
              <MenuRow
                icon={<Share2 className="h-5 w-5" />}
                label="Share outside Mamagist"
                onClick={() => void shareOutside(circle)}
              />
              {friends.map((friend) => (
                <MenuRow
                  key={friend.id}
                  icon={<Send className="h-5 w-5" />}
                  label={`Send to ${friend.name}`}
                  disabled={busy}
                  onClick={() => void sendCircleToFriend(circle, friend, false)}
                />
              ))}
            </div>
            {!friends.length && (
              <p className="pt-3 font-bold text-black/55 dark:text-white/55">
                Add a friend first, then you can send this circle in chat.
              </p>
            )}
          </Sheet>
        )}

        {inviteOpen && (
          <Sheet label="Invite friends" title="Invite friends" onClose={() => setInviteOpen(false)}>
            <p className="text-sm font-semibold text-black/60 dark:text-white/65">
              Invite a mother to {circle.name} with your link, or invite a friend through chat.
            </p>
            <div className="mt-3">
              <InviteMotherButton
                username={data.me.username}
                circleSlug={circle.slug}
                circleName={circle.name}
                label={`Invite a mother to ${circle.name}`}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white"
                onNotice={setNotice}
              />
            </div>
            <div className="mt-2 divide-y divide-black/10 dark:divide-white/15">
              {inviteFriends.map((friend) => (
                <div key={friend.id} className="flex items-center gap-3 py-3">
                  <CircleAvatar person={friend} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-extrabold">
                      <NameWithBadge name={friend.name} isVerified={friend.isVerified} />
                    </span>
                    {friend.username && (
                      <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
                        @{friend.username}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Invite ${friend.name} to ${circle.name}`}
                    onClick={() => void sendCircleToFriend(circle, friend, true)}
                    className="h-10 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white disabled:opacity-40"
                  >
                    Invite
                  </button>
                </div>
              ))}
            </div>
            {!inviteFriends.length && (
              <p className="py-4 font-bold text-black/55 dark:text-white/55">
                No friend to invite in chat yet. Use your invite link above.
              </p>
            )}
            <button
              type="button"
              onClick={() => void shareOutside(circle)}
              className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#fff3ec] font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
            >
              <Share2 className="h-5 w-5" aria-hidden /> Share outside Mamagist
            </button>
          </Sheet>
        )}

        {notificationsOpen && (
          <Sheet
            label="Manage notifications"
            title="Manage notifications"
            onClose={() => setNotificationsOpen(false)}
          >
            <p className="font-semibold text-black/65 dark:text-white/70">
              Circle post notifications for {circle.name} are{" "}
              <strong>{circle.notificationsEnabled === false ? "off" : "on"}</strong>.
            </p>
            <p className="mt-2 text-sm leading-relaxed text-black/60 dark:text-white/65">
              When notifications are off, this is a quiet circle. Its posts leave your Community
              Home feed, but you can still open the circle and Circles Posts yourself.
            </p>
            <button
              type="button"
              disabled={busy}
              aria-pressed={circle.notificationsEnabled !== false}
              onClick={() =>
                void act(
                  () => setCircleNotifications(circle.id, circle.notificationsEnabled === false),
                  circle.notificationsEnabled === false
                    ? "Circle notifications are on. Circle posts can show in Home feed."
                    : "Quiet circle on. Its posts left Home feed.",
                ).then((ok) => ok && setNotificationsOpen(false))
              }
              className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
            >
              {circle.notificationsEnabled === false ? (
                <Bell className="h-5 w-5" aria-hidden />
              ) : (
                <BellOff className="h-5 w-5" aria-hidden />
              )}
              {circle.notificationsEnabled === false
                ? "Turn notifications on"
                : "Turn notifications off"}
            </button>
          </Sheet>
        )}

        {reportOpen && (
          <Sheet label="Report circle" title="Report circle" onClose={() => setReportOpen(false)}>
            <p className="text-sm font-semibold text-black/60 dark:text-white/65">
              Mamagist admin will see this report. The circle will not see your name.
            </p>
            <label className="mt-4 block">
              <span className="text-sm font-extrabold">Why are you reporting {circle.name}?</span>
              <textarea
                aria-label="Circle report reason"
                value={reportReason}
                maxLength={500}
                rows={4}
                onChange={(event) => setReportReason(event.target.value)}
                placeholder="Write the reason"
                className="mt-1.5 w-full resize-none rounded-2xl bg-[#fff3ec] px-4 py-3 outline-none focus:ring-2 focus:ring-[#7b1e2b] dark:bg-[#1c1c1e]"
              />
            </label>
            <button
              type="button"
              disabled={busy || !reportReason.trim()}
              onClick={() =>
                void act(
                  () => reportCircle(circle.id, reportReason),
                  "Report sent. Thank you.",
                ).then((ok) => ok && setReportOpen(false))
              }
              className="mt-4 h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
            >
              Send report
            </button>
          </Sheet>
        )}

        {editOpen && circleForm(circle)}
      </section>
    );
  }

  const joinedIds = new Set(joinedCircles.map((circle) => circle.id));
  const joinedPosts = data.posts.filter(
    (post) =>
      post.circleId &&
      joinedIds.has(post.circleId) &&
      !hiddenPostIds.has(post.id) &&
      matches(
        data.circles.find((circle) => circle.id === post.circleId) ?? {
          id: post.circleId,
          slug: "",
          name: "",
          description: "",
          imageUrl: null,
          memberCount: 0,
          joined: true,
        },
      ),
  );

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
        <button
          type="button"
          aria-label="Create a circle"
          onClick={openCreate}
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

      {searchOpen && (
        <label className="block px-4 pt-3">
          <span className="sr-only">Search circles by name</span>
          <input
            autoFocus
            aria-label="Search circles by name"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search circles"
            className="h-12 w-full rounded-full bg-[#fff3ec] px-4 outline-none focus:ring-2 focus:ring-[#7b1e2b] dark:bg-[#1c1c1e]"
          />
        </label>
      )}

      {!circlesReady && (
        <p className="mx-4 mt-3 rounded-2xl bg-[#fff3ec] p-3 text-sm font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
          Circles are open. Pin, mute, report and circle admin tools need the new database update
          first.
        </p>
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
            className={`h-11 rounded-full text-sm font-extrabold ${
              subtab === id
                ? "bg-[#7b1e2b] text-white"
                : "bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {subtab === "yours" && (
        <div className="px-4 pt-3">
          <button
            type="button"
            onClick={openCreate}
            className="flex w-full items-center gap-3 border-b border-black/10 py-3 text-left dark:border-white/15"
          >
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
              <Plus className="h-7 w-7" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-black">Create a circle</span>
              <span className="block text-sm font-semibold text-black/55 dark:text-white/60">
                Start a small mother group
              </span>
            </span>
          </button>
          {joinedCircles.filter(matches).map((circle) => (
            <button
              key={circle.id}
              type="button"
              aria-label={`Open ${circle.name} circle`}
              onClick={() => openCircle(circle)}
              className="flex w-full items-center gap-3 border-b border-black/10 py-3 text-left dark:border-white/15"
            >
              <CirclePicture circle={circle} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 truncate font-black">
                  {circle.pinned && (
                    <Pin className="h-4 w-4 shrink-0 text-[#7b1e2b]" aria-label="Pinned" />
                  )}
                  <span className="truncate">{circle.name}</span>
                </span>
                {(circle.newPostCount ?? 0) > 0 ? (
                  <span className="mt-0.5 flex items-center gap-1.5 text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#7b1e2b]" aria-hidden />
                    {circle.newPostCount} new {circle.newPostCount === 1 ? "post" : "posts"}
                  </span>
                ) : (
                  <span className="mt-0.5 block text-sm font-semibold text-black/55 dark:text-white/60">
                    {circle.memberCount} {circle.memberCount === 1 ? "member" : "members"} · No new
                    posts
                  </span>
                )}
              </span>
              <ChevronRight
                className="h-5 w-5 shrink-0 text-black/35 dark:text-white/40"
                aria-hidden
              />
            </button>
          ))}
          {!joinedCircles.filter(matches).length && (
            <p className="py-8 text-center font-bold text-black/55 dark:text-white/55">
              {search.trim()
                ? "No joined circle matches your search."
                : "You have not joined a circle yet. Open Discover to join one."}
            </p>
          )}
        </div>
      )}

      {subtab === "posts" && (
        <div className={POST_LIST_CLASS}>
          {joinedPosts.length ? (
            joinedPosts.map((post) => <div key={post.id}>{postCard(post)}</div>)
          ) : (
            <p className="px-4 py-8 text-center font-bold text-black/55 dark:text-white/55">
              No posts from your circles yet.
            </p>
          )}
        </div>
      )}

      {subtab === "discover" && (
        <div className="px-4 pt-3">
          {discoverCircles.filter(matches).map((circle) => (
            <div
              key={circle.id}
              className="flex items-center gap-3 border-b border-black/10 py-3 dark:border-white/15"
            >
              <CirclePicture circle={circle} size="h-16 w-16" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-black">{circle.name}</span>
                <span className="mt-0.5 line-clamp-2 block text-sm font-semibold text-black/60 dark:text-white/65">
                  {circle.description}
                </span>
                <span className="mt-0.5 block text-[13px] font-bold text-[#7b1e2b] dark:text-[#ffd3c0]">
                  Public circle · {circle.memberCount}{" "}
                  {circle.memberCount === 1 ? "member" : "members"}
                </span>
              </span>
              <button
                type="button"
                disabled={busy}
                aria-label={`Join ${circle.name} circle`}
                onClick={() => void joinAndOpen(circle)}
                className="h-11 shrink-0 rounded-full bg-[#7b1e2b] px-5 font-extrabold text-white disabled:opacity-40"
              >
                Join
              </button>
            </div>
          ))}
          {!discoverCircles.filter(matches).length && (
            <p className="py-8 text-center font-bold text-black/55 dark:text-white/55">
              {search.trim()
                ? "No circle matches your search."
                : "No new circle to discover. You joined them all."}
            </p>
          )}
        </div>
      )}

      {createOpen && circleForm(null)}
    </section>
  );
}
