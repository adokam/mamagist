import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  House,
  Image as ImageIcon,
  MessageCircle,
  MoreHorizontal,
  Plus,
  Send,
  Share2,
  Trash2,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { NameWithBadge } from "./Identity";
import { SafeText } from "./SafeText";
import { FacebookTimestamp } from "./timestamp";

type BackEntry = {
  id: string;
  close: () => void;
  closedByBack: boolean;
  active: boolean;
};

const backStack: BackEntry[] = [];
let backListenerReady = false;
let backSequence = 0;

function overlayMarker(state: unknown): string | undefined {
  if (!state || typeof state !== "object") return undefined;
  const marker = (state as Record<string, unknown>)["mamagistCommunityOverlay"];
  return typeof marker === "string" ? marker : undefined;
}

function handleCommunityBack() {
  const entry = backStack.at(-1);
  if (!entry) return;
  if (!entry.active) {
    // This layer was already closed with an on-screen button. Its history
    // entry is only a tombstone, so keep moving back instead of wasting
    // this phone back press on a layer nobody can see.
    backStack.pop();
    window.history.back();
    return;
  }
  // A forward move lands back on this same overlay entry. Only a move away
  // from the top entry is the phone back button or back gesture.
  if (overlayMarker(window.history.state) === entry.id) return;
  backStack.pop();
  entry.closedByBack = true;
  entry.close();
}

/**
 * Gives an in-page Community layer its own history entry. The phone back
 * button or gesture then closes only the top layer and stays in Community,
 * instead of leaving for Home. Closing with an on-screen button leaves a
 * tombstone entry that the next back press passes through automatically.
 */
export function useCommunityBackClose(open: boolean, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    if (!backListenerReady) {
      window.addEventListener("popstate", handleCommunityBack);
      backListenerReady = true;
    }
    const entry: BackEntry = {
      id: `community-overlay-${Date.now()}-${++backSequence}`,
      close: () => closeRef.current(),
      closedByBack: false,
      active: true,
    };
    backStack.push(entry);
    const state =
      window.history.state && typeof window.history.state === "object" ? window.history.state : {};
    window.history.pushState(
      { ...state, mamagistCommunityOverlay: entry.id },
      "",
      window.location.href,
    );
    return () => {
      entry.active = false;
      if (entry.closedByBack) {
        const index = backStack.indexOf(entry);
        if (index >= 0) backStack.splice(index, 1);
      }
    };
  }, [open]);
}

export type StoryViewerItem = {
  id: string;
  authorName: string;
  authorVerified?: boolean | undefined;
  imageUrl?: string | null | undefined;
  avatarUrl?: string | null | undefined;
  initials?: string | undefined;
  caption?: string | undefined;
  createdAt?: string | undefined;
  tone?: string | undefined;
  own?: boolean | undefined;
};

export function StoryViewer({
  stories,
  startIndex = 0,
  onClose,
  onAddStory,
  onOpenProfile,
  onReport,
}: {
  stories: StoryViewerItem[];
  startIndex?: number;
  onClose: () => void;
  onAddStory?: () => void;
  onOpenProfile?: (story: StoryViewerItem) => void;
  onReport?: ((story: StoryViewerItem) => void) | undefined;
}) {
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(startIndex, 0), Math.max(stories.length - 1, 0)),
  );
  const [dragY, setDragY] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const story = stories[index];
  useCommunityBackClose(Boolean(story), onClose);

  useEffect(() => {
    if (!story || stories.length < 2) return;
    const timer = window.setTimeout(() => {
      if (index < stories.length - 1) setIndex(index + 1);
      else onClose();
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [index, onClose, stories.length, story]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight") setIndex((old) => Math.min(old + 1, stories.length - 1));
      if (event.key === "ArrowLeft") setIndex((old) => Math.max(old - 1, 0));
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose, stories.length]);

  if (!story) return null;
  const label = story.own ? "Your story" : `${story.authorName} story`;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${label} viewer`}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
      style={{ transform: dragY ? `translateY(${dragY}px)` : undefined }}
      onPointerDown={(event) => {
        touch.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        if (!touch.current) return;
        const dy = event.clientY - touch.current.y;
        const dx = event.clientX - touch.current.x;
        if (dy > 0 && dy > Math.abs(dx)) setDragY(Math.min(dy, 180));
      }}
      onPointerUp={(event) => {
        const start = touch.current;
        touch.current = null;
        setDragY(0);
        if (
          start &&
          event.clientY - start.y > 90 &&
          event.clientY - start.y > Math.abs(event.clientX - start.x)
        ) {
          onClose();
        }
      }}
      onPointerCancel={() => {
        touch.current = null;
        setDragY(0);
      }}
    >
      <div className="flex gap-1 px-3 pt-3" aria-hidden>
        {stories.map((item, itemIndex) => (
          <span
            key={item.id}
            className={`h-1 flex-1 rounded-full ${itemIndex <= index ? "bg-white" : "bg-white/35"}`}
          />
        ))}
      </div>
      <div className="flex items-center gap-3 px-4 py-3">
        <button
          type="button"
          disabled={story.own || !onOpenProfile}
          onClick={() => onOpenProfile?.(story)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
          aria-label={story.own ? "Your story" : `Open ${story.authorName} profile from story`}
        >
          <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-white bg-[#fff3ec] text-sm font-black text-[#7b1e2b]">
            {story.avatarUrl ? (
              <img
                src={story.avatarUrl}
                alt=""
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              (story.initials ?? story.authorName.slice(0, 2).toUpperCase())
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-extrabold">
              {story.own ? (
                "Your Story"
              ) : (
                <NameWithBadge name={story.authorName} isVerified={story.authorVerified} />
              )}
            </span>
            {story.createdAt ? (
              <FacebookTimestamp
                iso={story.createdAt}
                label="Story posted"
                className="block text-xs font-bold text-white/70"
              />
            ) : (
              <span className="block text-xs font-bold text-white/70">Story</span>
            )}
          </span>
        </button>
        {!story.own && onReport && (
          <button
            type="button"
            aria-label={`Report ${story.authorName} story`}
            onClick={() => onReport(story)}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/15"
          >
            <MoreHorizontal className="h-6 w-6" aria-hidden />
          </button>
        )}
        {story.own && onAddStory && (
          <button
            type="button"
            aria-label="Add another story"
            onClick={onAddStory}
            className="grid h-11 w-11 place-items-center rounded-full bg-white/15"
          >
            <Plus className="h-6 w-6" aria-hidden />
          </button>
        )}
        <button
          type="button"
          aria-label="Close story viewer"
          onClick={onClose}
          className="grid h-11 w-11 place-items-center rounded-full bg-white/15"
        >
          <X className="h-6 w-6" aria-hidden />
        </button>
      </div>
      <div
        className={`relative min-h-0 flex-1 overflow-hidden bg-gradient-to-br ${story.tone ?? "from-[#2b1116] via-black to-black"}`}
      >
        {story.imageUrl ? (
          <img
            src={story.imageUrl}
            alt={`${label} full view`}
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain select-none"
          />
        ) : (
          <div className="grid h-full place-items-center px-8 text-center">
            <div>
              <p className="text-6xl font-black text-white/85">
                {story.initials ?? story.authorName.slice(0, 2).toUpperCase()}
              </p>
              <p className="mt-4 text-xl font-extrabold">
                <SafeText text={story.caption || `${story.authorName} shared a story.`} />
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          aria-label="Previous story"
          disabled={index === 0}
          onClick={() => setIndex((old) => Math.max(old - 1, 0))}
          className="absolute top-1/2 left-2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/35 disabled:opacity-30"
        >
          <ChevronLeft className="h-7 w-7" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Next story"
          disabled={index >= stories.length - 1}
          onClick={() => setIndex((old) => Math.min(old + 1, stories.length - 1))}
          className="absolute top-1/2 right-2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/35 disabled:opacity-30"
        >
          <ChevronRight className="h-7 w-7" aria-hidden />
        </button>
      </div>
      {story.caption && story.imageUrl && (
        <p className="px-4 py-3 text-[15px] leading-relaxed">
          <SafeText text={story.caption} />
        </p>
      )}
    </div>
  );
}

export function PostImage({
  src,
  alt,
  authorName,
  onOpen,
  edgeToEdge = false,
}: {
  src: string;
  alt: string;
  authorName: string;
  onOpen: () => void;
  edgeToEdge?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={`Open ${authorName} post picture`}
      onClick={onOpen}
      className={`mt-2.5 block w-full overflow-hidden bg-[#fff3ec] dark:bg-[#2b1116] ${edgeToEdge ? "rounded-none" : "rounded-2xl"}`}
    >
      <img
        src={src}
        alt={alt}
        className="mx-auto block h-auto max-h-[560px] w-full object-contain"
      />
    </button>
  );
}

export type PictureViewerAction = {
  label: string;
  danger?: boolean;
  onClick: () => void | boolean | Promise<void | boolean>;
};

export async function savePhotoToPhone(src: string, authorName = "mamagist"): Promise<void> {
  const safeName =
    authorName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "mamagist";
  try {
    const response = await fetch(src);
    if (!response.ok) throw new Error("Picture could not be downloaded.");
    const blob = await response.blob();
    const ext = blob.type.split("/")[1]?.replace(/[^a-z0-9]/g, "") || "jpg";
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeName}-photo.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    const link = document.createElement("a");
    link.href = src;
    link.download = `${safeName}-photo.jpg`;
    link.target = "_blank";
    link.rel = "noreferrer";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
}

export function PictureViewer({
  src,
  authorName,
  authorVerified,
  caption,
  likeCount,
  liked,
  commentCount,
  onClose,
  onLike,
  onComment,
  actions = [],
}: {
  src: string;
  authorName: string;
  authorVerified?: boolean | undefined;
  caption?: string;
  likeCount?: number;
  liked?: boolean;
  commentCount?: number;
  onClose: () => void;
  onLike?: () => void;
  onComment?: () => void;
  actions?: PictureViewerAction[];
}) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const lastTap = useRef(0);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [dragY, setDragY] = useState(0);
  const suppressClick = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuBusy, setMenuBusy] = useState(false);
  useCommunityBackClose(true, onClose);
  useCommunityBackClose(menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  function reset() {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }

  function pointerDown(event: PointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), scale };
      drag.current = null;
    } else if (scale > 1) {
      drag.current = { x: event.clientX, y: event.clientY, offsetX: offset.x, offsetY: offset.y };
    } else {
      swipe.current = { x: event.clientX, y: event.clientY };
    }
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const next = Math.min(
        4,
        Math.max(1, (pinch.current.scale * distance) / pinch.current.distance),
      );
      setScale(next);
      if (next === 1) setOffset({ x: 0, y: 0 });
    } else if (drag.current && scale > 1) {
      setOffset({
        x: drag.current.offsetX + event.clientX - drag.current.x,
        y: drag.current.offsetY + event.clientY - drag.current.y,
      });
    } else if (swipe.current && scale === 1) {
      const dy = event.clientY - swipe.current.y;
      const dx = event.clientX - swipe.current.x;
      if (dy > 0 && dy > Math.abs(dx)) {
        suppressClick.current = dy > 12;
        setDragY(Math.min(dy, 180));
      }
    }
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    drag.current = null;
    const start = swipe.current;
    swipe.current = null;
    setDragY(0);
    if (
      start &&
      scale === 1 &&
      event.clientY - start.y > 90 &&
      event.clientY - start.y > Math.abs(event.clientX - start.x)
    ) {
      suppressClick.current = true;
      onClose();
    }
  }

  function doubleTap() {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const now = Date.now();
    if (now - lastTap.current < 350) {
      if (scale > 1) reset();
      else setScale(2.5);
      lastTap.current = 0;
    } else {
      lastTap.current = now;
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${authorName} post picture viewer`}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white"
      style={{ transform: dragY ? `translateY(${dragY}px)` : undefined }}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <p className="min-w-0 flex-1 truncate font-extrabold">
          <NameWithBadge name={authorName} isVerified={authorVerified} />
        </p>
        <button
          type="button"
          aria-label="Picture options"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
          className="grid h-11 w-11 place-items-center rounded-full bg-white/15"
        >
          <MoreHorizontal className="h-6 w-6" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Close picture viewer"
          onClick={onClose}
          className="grid h-11 w-11 place-items-center rounded-full bg-white/15"
        >
          <X className="h-6 w-6" aria-hidden />
        </button>
      </div>
      <div
        aria-label="Picture zoom area. Pinch or double tap to zoom."
        className="grid min-h-0 flex-1 touch-none place-items-center overflow-hidden bg-[#fff3ec]"
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={pointerUp}
        onClick={doubleTap}
        onDoubleClick={() => (scale > 1 ? reset() : setScale(2.5))}
      >
        <img
          src={src}
          alt={`${authorName} post picture full view`}
          draggable={false}
          className="max-h-full max-w-full object-contain select-none"
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})` }}
        />
      </div>
      <div className="px-4 py-3">
        {caption && (
          <p className="text-[15px] leading-relaxed">
            <SafeText text={caption} />
          </p>
        )}
        {(onLike || onComment) && (
          <div className="mt-2 grid grid-cols-2 text-sm font-bold">
            {onLike && (
              <button
                type="button"
                aria-label={`Like ${authorName} post in picture viewer`}
                aria-pressed={liked}
                onClick={onLike}
                className="flex min-h-11 items-center gap-2"
              >
                <Heart className="h-6 w-6" fill={liked ? "#ffd3c0" : "none"} aria-hidden />
                {likeCount ?? 0} Like
              </button>
            )}
            {onComment && (
              <button
                type="button"
                aria-label={`Comment on ${authorName} post in picture viewer`}
                onClick={onComment}
                className="flex min-h-11 items-center justify-end gap-2"
              >
                <MessageCircle className="h-6 w-6" aria-hidden />
                {commentCount ?? 0} Comment
              </button>
            )}
          </div>
        )}
        <p className="text-center text-xs text-white/65">
          Pinch or double tap to zoom. Phone back closes.
        </p>
      </div>
      {menuOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-end bg-black/55"
          role="dialog"
          aria-modal="true"
          aria-label="Picture options"
        >
          <button
            type="button"
            aria-label="Close picture options"
            onClick={() => setMenuOpen(false)}
            className="absolute inset-0"
          />
          <section className="relative w-full rounded-t-3xl bg-white px-4 pt-3 pb-6 text-black dark:bg-[#171717] dark:text-white">
            <div className="mx-auto h-1.5 w-12 rounded-full bg-black/20 dark:bg-white/25" />
            <h2 className="mt-3 text-xl font-black">Picture options</h2>
            <div className="mt-2 divide-y divide-black/10 dark:divide-white/15">
              {actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  disabled={menuBusy}
                  onClick={async () => {
                    setMenuBusy(true);
                    try {
                      const result = await action.onClick();
                      setMenuOpen(false);
                      if (result !== false) onClose();
                    } finally {
                      setMenuBusy(false);
                    }
                  }}
                  className={`flex min-h-12 w-full items-center gap-3 text-left font-extrabold disabled:opacity-40 ${action.danger ? "text-[#7b1e2b]" : ""}`}
                >
                  {action.label.startsWith("Delete") ? (
                    <Trash2 className="h-5 w-5" aria-hidden />
                  ) : (
                    <ImageIcon className="h-5 w-5" aria-hidden />
                  )}
                  {action.label}
                </button>
              ))}
              <button
                type="button"
                disabled={menuBusy}
                onClick={async () => {
                  setMenuBusy(true);
                  try {
                    await savePhotoToPhone(src, authorName);
                    setMenuOpen(false);
                  } finally {
                    setMenuBusy(false);
                  }
                }}
                className="flex min-h-12 w-full items-center gap-3 text-left font-extrabold disabled:opacity-40"
              >
                <Download className="h-5 w-5" aria-hidden /> Save photo to phone
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export type ShareChoice =
  | { kind: "feed" }
  | { kind: "circle"; id: string; name: string }
  | { kind: "friend"; id: string; name: string }
  | { kind: "outside" };

export function ShareSheet({
  authorName,
  authorVerified,
  circles,
  friends,
  busy,
  limitedAudience = false,
  warningText,
  disabledChoices,
  onClose,
  onShare,
}: {
  authorName: string;
  authorVerified?: boolean | undefined;
  circles: { id: string; name: string }[];
  friends: {
    id: string;
    name: string;
    username?: string | null | undefined;
    isVerified?: boolean | undefined;
    avatar?: ReactNode;
  }[];
  busy?: boolean;
  limitedAudience?: boolean;
  warningText?: string | undefined;
  disabledChoices?: ShareChoice["kind"][] | undefined;
  onClose: () => void;
  onShare: (choice: ShareChoice) => void;
}) {
  const blocked = (kind: ShareChoice["kind"]) =>
    Boolean(disabledChoices?.includes(kind)) ||
    (limitedAudience && (kind === "friend" || kind === "outside"));
  const [section, setSection] = useState<"main" | "circles" | "friends">("main");
  useCommunityBackClose(true, onClose);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end bg-black/55"
      role="dialog"
      aria-modal="true"
      aria-label={`Share ${authorName} post`}
    >
      <button
        type="button"
        aria-label="Close share sheet"
        onClick={onClose}
        className="absolute inset-0"
      />
      <section className="relative max-h-[82vh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pt-3 pb-6 text-black dark:bg-[#171717] dark:text-white">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-black/20 dark:bg-white/25" />
        <div className="mt-3 flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-black">Share post</h2>
            <p className="truncate text-sm font-bold text-black/55 dark:text-white/60">
              By <NameWithBadge name={authorName} isVerified={authorVerified} />
            </p>
          </div>
          <button
            type="button"
            aria-label="Close share options"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center"
          >
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        {(limitedAudience || warningText) && (
          <p className="mt-3 rounded-2xl bg-[#fff3ec] px-3 py-2 text-sm leading-relaxed font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
            {warningText ??
              "This post has a limited audience. You can share it to feed or to a circle and it will keep the same audience. Sending it to a friend or outside Mamagist would widen who can see it, so those choices are off."}
          </p>
        )}
        {section === "main" && (
          <div className="mt-2">
            <ShareButton
              icon={<House className="h-6 w-6" />}
              label="Share to feed"
              disabled={busy || blocked("feed")}
              onClick={() => onShare({ kind: "feed" })}
            />
            <ShareButton
              icon={<UsersRound className="h-6 w-6" />}
              label="Share to a circle"
              disabled={busy || blocked("circle")}
              onClick={() => setSection("circles")}
            />
            <ShareButton
              icon={<Send className="h-6 w-6" />}
              label="Send to a friend"
              note={blocked("friend") ? "Off for a limited audience post" : undefined}
              disabled={busy || blocked("friend")}
              onClick={() => setSection("friends")}
            />
            <ShareButton
              icon={<Share2 className="h-6 w-6" />}
              label="Share outside Mamagist"
              note={blocked("outside") ? "Off for a limited audience post" : undefined}
              disabled={busy || blocked("outside")}
              onClick={() => onShare({ kind: "outside" })}
            />
          </div>
        )}
        {section === "circles" && (
          <div className="mt-2">
            <h3 className="font-black">Choose a circle</h3>
            {circles.length ? (
              circles.map((circle) => (
                <ShareButton
                  key={circle.id}
                  icon={<UsersRound className="h-6 w-6" />}
                  label={circle.name}
                  ariaLabel={`Share to ${circle.name} circle`}
                  disabled={busy || blocked("circle")}
                  onClick={() => onShare({ kind: "circle", id: circle.id, name: circle.name })}
                />
              ))
            ) : (
              <p className="py-4 font-bold text-black/55 dark:text-white/55">
                Join a circle first, then you can share there.
              </p>
            )}
            <button
              type="button"
              onClick={() => setSection("main")}
              className="mt-2 h-11 w-full rounded-full bg-black/5 font-extrabold dark:bg-white/10"
            >
              Back
            </button>
          </div>
        )}
        {section === "friends" && (
          <div className="mt-2">
            <h3 className="font-black">Choose a friend</h3>
            {friends.length ? (
              friends.map((friend) => (
                <ShareButton
                  key={friend.id}
                  icon={friend.avatar ?? <Send className="h-6 w-6" />}
                  label={
                    <span className="min-w-0">
                      <span className="block truncate">
                        <NameWithBadge name={friend.name} isVerified={friend.isVerified} />
                      </span>
                      {friend.username && (
                        <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
                          @{friend.username}
                        </span>
                      )}
                    </span>
                  }
                  ariaLabel={`Send post to ${friend.name}`}
                  disabled={busy || blocked("friend")}
                  onClick={() => onShare({ kind: "friend", id: friend.id, name: friend.name })}
                />
              ))
            ) : (
              <p className="py-4 font-bold text-black/55 dark:text-white/55">
                Add a friend first, then you can send posts in chat.
              </p>
            )}
            <button
              type="button"
              onClick={() => setSection("main")}
              className="mt-2 h-11 w-full rounded-full bg-black/5 font-extrabold dark:bg-white/10"
            >
              Back
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

function ShareButton({
  icon,
  label,
  note,
  ariaLabel,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: ReactNode;
  note?: string | undefined;
  ariaLabel?: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-3 border-b border-black/10 text-left font-extrabold disabled:opacity-40 dark:border-white/15"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block">{label}</span>
        {note && (
          <span className="block text-[13px] font-bold text-black/55 dark:text-white/60">
            {note}
          </span>
        )}
      </span>
    </button>
  );
}
