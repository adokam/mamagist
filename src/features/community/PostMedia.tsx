import {
  Heart,
  House,
  MessageCircle,
  Send,
  Share2,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

export function PostImage({
  src,
  alt,
  authorName,
  onOpen,
}: {
  src: string;
  alt: string;
  authorName: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Open ${authorName} post picture`}
      onClick={onOpen}
      className="mt-2.5 block w-full overflow-hidden rounded-2xl bg-[#fff3ec] dark:bg-[#2b1116]"
    >
      <img
        src={src}
        alt={alt}
        className="mx-auto block h-auto max-h-[560px] w-full object-contain"
      />
    </button>
  );
}

export function PictureViewer({
  src,
  authorName,
  caption,
  likeCount,
  liked,
  commentCount,
  onClose,
  onLike,
  onComment,
}: {
  src: string;
  authorName: string;
  caption: string;
  likeCount: number;
  liked: boolean;
  commentCount: number;
  onClose: () => void;
  onLike: () => void;
  onComment: () => void;
}) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; scale: number } | null>(null);
  const drag = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const lastTap = useRef(0);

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
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), scale };
      drag.current = null;
    } else if (scale > 1) {
      drag.current = { x: event.clientX, y: event.clientY, offsetX: offset.x, offsetY: offset.y };
    }
  }

  function pointerMove(event: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const next = Math.min(4, Math.max(1, pinch.current.scale * distance / pinch.current.distance));
      setScale(next);
      if (next === 1) setOffset({ x: 0, y: 0 });
    } else if (drag.current && scale > 1) {
      setOffset({
        x: drag.current.offsetX + event.clientX - drag.current.x,
        y: drag.current.offsetY + event.clientY - drag.current.y,
      });
    }
  }

  function pointerUp(event: PointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    drag.current = null;
  }

  function doubleTap() {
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
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <p className="min-w-0 flex-1 truncate font-extrabold">{authorName}</p>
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
        {caption && <p className="text-[15px] leading-relaxed">{caption}</p>}
        <div className="mt-2 grid grid-cols-2 text-sm font-bold">
          <button
            type="button"
            aria-label={`Like ${authorName} post in picture viewer`}
            aria-pressed={liked}
            onClick={onLike}
            className="flex min-h-11 items-center gap-2"
          >
            <Heart className="h-6 w-6" fill={liked ? "#ffd3c0" : "none"} aria-hidden />
            {likeCount} Like
          </button>
          <button
            type="button"
            aria-label={`Comment on ${authorName} post in picture viewer`}
            onClick={onComment}
            className="flex min-h-11 items-center justify-end gap-2"
          >
            <MessageCircle className="h-6 w-6" aria-hidden />
            {commentCount} Comment
          </button>
        </div>
        <p className="text-center text-xs text-white/65">Pinch or double tap to zoom</p>
      </div>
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
  circles,
  friends,
  busy,
  onClose,
  onShare,
}: {
  authorName: string;
  circles: { id: string; name: string }[];
  friends: { id: string; name: string; avatar?: ReactNode }[];
  busy?: boolean;
  onClose: () => void;
  onShare: (choice: ShareChoice) => void;
}) {
  const [section, setSection] = useState<"main" | "circles" | "friends">("main");
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/55" role="dialog" aria-modal="true" aria-label={`Share ${authorName} post`}>
      <button type="button" aria-label="Close share sheet" onClick={onClose} className="absolute inset-0" />
      <section className="relative max-h-[82vh] w-full overflow-y-auto rounded-t-3xl bg-white px-4 pt-3 pb-6 text-black dark:bg-[#171717] dark:text-white">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-black/20 dark:bg-white/25" />
        <div className="mt-3 flex items-center gap-3">
          <h2 className="min-w-0 flex-1 text-xl font-black">Share post</h2>
          <button type="button" aria-label="Close share options" onClick={onClose} className="grid h-10 w-10 place-items-center">
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        {section === "main" && (
          <div className="mt-2">
            <ShareButton icon={<House className="h-6 w-6" />} label="Share to feed" disabled={busy} onClick={() => onShare({ kind: "feed" })} />
            <ShareButton icon={<UsersRound className="h-6 w-6" />} label="Share to a circle" disabled={busy} onClick={() => setSection("circles")} />
            <ShareButton icon={<Send className="h-6 w-6" />} label="Send to a friend" disabled={busy} onClick={() => setSection("friends")} />
            <ShareButton icon={<Share2 className="h-6 w-6" />} label="Share outside Mamagist" disabled={busy} onClick={() => onShare({ kind: "outside" })} />
          </div>
        )}
        {section === "circles" && (
          <div className="mt-2">
            <h3 className="font-black">Choose a circle</h3>
            {circles.length ? circles.map((circle) => (
              <ShareButton
                key={circle.id}
                icon={<UsersRound className="h-6 w-6" />}
                label={circle.name}
                ariaLabel={`Share to ${circle.name} circle`}
                disabled={busy}
                onClick={() => onShare({ kind: "circle", id: circle.id, name: circle.name })}
              />
            )) : <p className="py-4 font-bold text-black/55 dark:text-white/55">Join a circle first, then you can share there.</p>}
            <button type="button" onClick={() => setSection("main")} className="mt-2 h-11 w-full rounded-full bg-black/5 font-extrabold dark:bg-white/10">Back</button>
          </div>
        )}
        {section === "friends" && (
          <div className="mt-2">
            <h3 className="font-black">Choose a friend</h3>
            {friends.length ? friends.map((friend) => (
              <ShareButton
                key={friend.id}
                icon={friend.avatar ?? <Send className="h-6 w-6" />}
                label={friend.name}
                ariaLabel={`Send post to ${friend.name}`}
                disabled={busy}
                onClick={() => onShare({ kind: "friend", id: friend.id, name: friend.name })}
              />
            )) : <p className="py-4 font-bold text-black/55 dark:text-white/55">Add a friend first, then you can send posts in chat.</p>}
            <button type="button" onClick={() => setSection("main")} className="mt-2 h-11 w-full rounded-full bg-black/5 font-extrabold dark:bg-white/10">Back</button>
          </div>
        )}
      </section>
    </div>
  );
}

function ShareButton({
  icon,
  label,
  ariaLabel,
  disabled,
  onClick,
}: {
  icon: ReactNode;
  label: string;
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
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">{icon}</span>
      {label}
    </button>
  );
}
