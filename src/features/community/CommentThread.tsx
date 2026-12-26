import {
  ArrowLeft,
  Ban,
  ChevronDown,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Send,
  Share2,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { CommunityComment, CommentReaction, Person } from "./communityApi";
import { NameWithBadge } from "./Identity";
import { useCommunityBackClose } from "./PostMedia";
import { SafeText } from "./SafeText";
import { FacebookTimestamp } from "./timestamp";

export const COMMENT_REACTIONS: { id: CommentReaction; label: string; icon: string }[] = [
  { id: "like", label: "Like", icon: "👍" },
  { id: "love", label: "Love", icon: "❤️" },
  { id: "haha", label: "Haha", icon: "😆" },
  { id: "care", label: "Care", icon: "🫂" },
  { id: "sad", label: "Sad", icon: "😢" },
  { id: "angry", label: "Angry", icon: "😡" },
];

export type CommentSheetPost = {
  id: string;
  author: Person;
  likeCount: number;
  likedByMe: boolean;
  comments: CommunityComment[];
};

function reactionMeta(id: CommentReaction) {
  return COMMENT_REACTIONS.find((item) => item.id === id) ?? COMMENT_REACTIONS[0];
}

function Avatar({ person, small = false }: { person: Person; small?: boolean }) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-white font-extrabold text-black dark:bg-[#fff3ec] ${small ? "h-7 w-7 text-[9px]" : "h-9 w-9 text-[10px]"}`}
    >
      {person.avatarUrl ? (
        <img src={person.avatarUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        person.initials
      )}
    </span>
  );
}

/**
 * Facebook-style comments for one post.
 *
 * The sheet is an overlay, so closing it leaves the feed exactly where the
 * mother was scrolling. Reply opens a full Replies page over the sheet.
 * Replies stay one level deep in the data; replying to a reply keeps the
 * same thread and starts the draft with that person's name.
 */
export function CommentSheet({
  post,
  me,
  busy = false,
  onClose,
  onLikePost,
  onSharePost,
  onAdd,
  onReaction,
  onDelete,
  onReport,
  onReportImpersonation,
  onBlock,
  onOpenProfile,
}: {
  post: CommentSheetPost;
  me: Person;
  busy?: boolean;
  onClose: () => void;
  onLikePost: () => void;
  onSharePost: () => void;
  onAdd: (body: string, parentCommentId: string | null) => Promise<boolean> | boolean;
  onReaction: (
    comment: CommunityComment,
    reaction: CommentReaction | null,
  ) => Promise<boolean> | boolean;
  onDelete: (comment: CommunityComment) => Promise<boolean> | boolean;
  onReport: (comment: CommunityComment) => void;
  onReportImpersonation?: (comment: CommunityComment) => void;
  onBlock: (comment: CommunityComment) => void;
  onOpenProfile: (person: Person) => void;
}) {
  const [draft, setDraft] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [replyRootId, setReplyRootId] = useState<string>();
  const [pickerId, setPickerId] = useState<string>();
  const [menuId, setMenuId] = useState<string>();
  const [dragY, setDragY] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const replyInputRef = useRef<HTMLInputElement>(null);
  const pressTimer = useRef<number | undefined>(undefined);
  const longPressed = useRef(false);
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  const roots = useMemo(
    () =>
      post.comments
        .filter((comment) => !comment.parentCommentId)
        .sort((a, b) => {
          const score = (item: CommunityComment) =>
            COMMENT_REACTIONS.reduce(
              (sum, reaction) => sum + (item.reactionCounts?.[reaction.id] ?? 0),
              0,
            ) +
            post.comments.filter((reply) => reply.parentCommentId === item.id).length;
          return score(b) - score(a) || a.createdAt.localeCompare(b.createdAt);
        }),
    [post.comments],
  );
  const repliesByParent = useMemo(() => {
    const map = new Map<string, CommunityComment[]>();
    for (const comment of post.comments) {
      if (!comment.parentCommentId) continue;
      map.set(comment.parentCommentId, [...(map.get(comment.parentCommentId) ?? []), comment]);
    }
    return map;
  }, [post.comments]);
  const replyRoot = post.comments.find((comment) => comment.id === replyRootId);

  useCommunityBackClose(true, onClose);
  useCommunityBackClose(Boolean(replyRoot), () => setReplyRootId(undefined));

  useEffect(() => {
    if (replyRoot) replyInputRef.current?.focus();
  }, [replyRootId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (replyRootId) setReplyRootId(undefined);
      else onClose();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose, replyRootId]);

  function startReply(comment: CommunityComment) {
    const rootId = comment.parentCommentId ?? comment.id;
    setReplyRootId(rootId);
    setReplyDraft(`${comment.author.name} `);
    setPickerId(undefined);
    setMenuId(undefined);
    window.setTimeout(() => replyInputRef.current?.focus(), 0);
  }

  async function submit(event: React.FormEvent, parentId: string | null) {
    event.preventDefault();
    const body = (parentId ? replyDraft : draft).trim();
    if (!body || busy) return;
    const ok = await onAdd(body, parentId);
    if (ok === false) return;
    if (parentId) setReplyDraft("");
    else setDraft("");
  }

  function renderComment(comment: CommunityComment, isReply = false, inRepliesPage = false) {
    const own = comment.userId === me.id;
    const counts = comment.reactionCounts ?? {};
    const total = COMMENT_REACTIONS.reduce((sum, item) => sum + (counts[item.id] ?? 0), 0);
    const top = [...COMMENT_REACTIONS]
      .filter((item) => (counts[item.id] ?? 0) > 0)
      .sort((a, b) => (counts[b.id] ?? 0) - (counts[a.id] ?? 0))
      .slice(0, 3);
    const mine = comment.myReaction ?? null;
    const replies = repliesByParent.get(comment.id) ?? [];

    return (
      <div key={comment.id} className={isReply ? "relative ml-10" : "relative"}>
        {!isReply && replies.length > 0 && (
          <span
            aria-hidden
            className="absolute top-10 left-[17px] h-[calc(100%-2rem)] w-px bg-black/15 dark:bg-white/20"
          />
        )}
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            aria-label={`Open ${comment.author.name} profile`}
            onClick={() => onOpenProfile(comment.author)}
          >
            <Avatar person={comment.author} small={isReply} />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1">
              <div className="min-w-0 rounded-2xl bg-[#fff3ec] px-3 py-2 dark:bg-[#1c1c1e]">
                <button
                  type="button"
                  onClick={() => onOpenProfile(comment.author)}
                  className="text-left text-sm font-extrabold"
                >
                  <NameWithBadge name={comment.author.name} isVerified={comment.author.isVerified} badgeClassName="h-3.5 w-3.5" />
                </button>
                <p className="text-sm break-words whitespace-pre-wrap"><SafeText text={comment.body} /></p>
              </div>
              <div className="relative">
                <button
                  type="button"
                  aria-label={`More options for ${comment.author.name} comment`}
                  aria-expanded={menuId === comment.id}
                  onClick={() => setMenuId(menuId === comment.id ? undefined : comment.id)}
                  className="grid h-8 w-8 place-items-center text-black/55 dark:text-white/60"
                >
                  <MoreHorizontal className="h-5 w-5" aria-hidden />
                </button>
                {menuId === comment.id && (
                  <div className="absolute top-8 right-0 z-30 w-52 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-xl dark:border-white/15 dark:bg-[#171717]">
                    {own ? (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuId(undefined);
                          void onDelete(comment);
                        }}
                        className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold text-[#7b1e2b]"
                      >
                        <Trash2 className="h-5 w-5" aria-hidden /> Delete comment
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setMenuId(undefined);
                            onReport(comment);
                          }}
                          className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                        >
                          <Flag className="h-5 w-5" aria-hidden /> Report comment
                        </button>
                        {onReportImpersonation && (
                          <button
                            type="button"
                            onClick={() => {
                              setMenuId(undefined);
                              onReportImpersonation(comment);
                            }}
                            className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                          >
                            <Flag className="h-5 w-5" aria-hidden /> Report impersonation
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setMenuId(undefined);
                            onBlock(comment);
                          }}
                          className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
                        >
                          <Ban className="h-5 w-5" aria-hidden /> Block {comment.author.name}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="relative mt-0.5 flex min-h-8 items-center gap-3 pl-3 text-xs font-bold text-black/60 dark:text-white/65">
              <FacebookTimestamp iso={comment.createdAt} label={isReply ? "Replied" : "Commented"} />
              <span
                className="relative"
                onMouseEnter={() => setPickerId(comment.id)}
                onMouseLeave={() => setPickerId(undefined)}
              >
                {pickerId === comment.id && (
                  <span
                    role="group"
                    aria-label={`React to ${comment.author.name} comment`}
                    className="absolute bottom-7 left-0 z-30 flex rounded-full border border-black/10 bg-white p-1 shadow-xl dark:border-white/15 dark:bg-[#171717]"
                  >
                    {COMMENT_REACTIONS.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        aria-label={`${item.label} reaction`}
                        aria-pressed={mine === item.id}
                        title={item.label}
                        onClick={() => {
                          setPickerId(undefined);
                          void onReaction(comment, mine === item.id ? null : item.id);
                        }}
                        className="grid h-9 w-9 place-items-center rounded-full text-xl hover:bg-[#fff3ec] dark:hover:bg-white/10"
                      >
                        <span aria-hidden>{item.icon}</span>
                      </button>
                    ))}
                  </span>
                )}
                <button
                  type="button"
                  aria-label={`${mine ? reactionMeta(mine).label : "Like"} ${comment.author.name} comment`}
                  aria-pressed={Boolean(mine)}
                  onPointerDown={() => {
                    longPressed.current = false;
                    pressTimer.current = window.setTimeout(() => {
                      longPressed.current = true;
                      setPickerId(comment.id);
                    }, 450);
                  }}
                  onPointerUp={() => window.clearTimeout(pressTimer.current)}
                  onPointerLeave={() => window.clearTimeout(pressTimer.current)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    setPickerId(comment.id);
                  }}
                  onClick={() => {
                    if (longPressed.current) {
                      longPressed.current = false;
                      return;
                    }
                    void onReaction(comment, mine === "like" ? null : "like");
                  }}
                  className={mine ? "text-[#7b1e2b] dark:text-[#ffb59d]" : ""}
                >
                  {mine ? reactionMeta(mine).label : "Like"}
                </button>
              </span>
              <button
                type="button"
                aria-label={`Reply to ${comment.author.name}`}
                onClick={() => startReply(comment)}
              >
                Reply
              </button>
              {total > 0 && (
                <span
                  aria-label={`${total} comment reactions`}
                  className="ml-auto flex items-center gap-1 text-black/70 dark:text-white/75"
                >
                  {total}
                  <span aria-hidden className="flex -space-x-1">
                    {top.map((item) => (
                      <span
                        key={item.id}
                        className="grid h-5 w-5 place-items-center rounded-full bg-white text-[12px] shadow-sm dark:bg-[#1c1c1e]"
                      >
                        {item.icon}
                      </span>
                    ))}
                  </span>
                </span>
              )}
            </div>

            {!isReply && !inRepliesPage && replies.length > 0 && (
              <button
                type="button"
                onClick={() => startReply(replies[0])}
                className="ml-3 flex items-center gap-2 text-xs font-extrabold text-black/65 dark:text-white/70"
              >
                <Avatar person={replies[0].author} small />
                <span className="max-w-[240px] truncate">
                  <NameWithBadge name={replies[0].author.name} isVerified={replies[0].author.isVerified} badgeClassName="h-3.5 w-3.5" /> <SafeText text={replies[0].body} />
                </span>
                <span className="shrink-0 text-[#7b1e2b] dark:text-[#ffb59d]">
                  View {replies.length} {replies.length === 1 ? "reply" : "replies"}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  function commentForm(parentId: string | null) {
    const value = parentId ? replyDraft : draft;
    const setValue = parentId ? setReplyDraft : setDraft;
    return (
      <form
        className="flex items-center gap-2 border-t border-black/10 px-4 py-3 dark:border-white/15"
        onSubmit={(event) => void submit(event, parentId)}
      >
        <Avatar person={me} />
        <input
          ref={parentId ? replyInputRef : inputRef}
          aria-label={parentId ? "Write a reply" : `Comment on ${post.author.name} post`}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={parentId ? "Write a reply..." : "Write a comment..."}
          maxLength={1000}
          className="h-11 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-[15px] outline-none dark:bg-[#1c1c1e]"
        />
        <button
          type="submit"
          disabled={busy || !value.trim()}
          aria-label={parentId ? "Send reply" : "Send comment"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#7b1e2b] text-white disabled:opacity-40"
        >
          <Send className="h-5 w-5" aria-hidden />
        </button>
      </form>
    );
  }

  if (replyRoot) {
    const replies = repliesByParent.get(replyRoot.id) ?? [];
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Replies"
        className="fixed inset-0 z-[70] mx-auto flex w-full max-w-[430px] flex-col bg-white text-black dark:bg-black dark:text-white"
      >
        <header className="flex items-center gap-2 border-b border-black/10 px-3 py-3 dark:border-white/15">
          <button
            type="button"
            aria-label="Back to comments"
            onClick={() => setReplyRootId(undefined)}
            className="grid h-10 w-10 place-items-center"
          >
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
          <h2 className="text-xl font-black">Replies</h2>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
          {renderComment(replyRoot, false, true)}
          {replies.length > 0 && (
            <p className="ml-10 text-xs font-extrabold text-black/55 dark:text-white/60">
              {replies.length} {replies.length === 1 ? "reply" : "replies"}
            </p>
          )}
          <div className="space-y-3">
            {replies.map((reply) => renderComment(reply, true, true))}
          </div>
          {!replies.length && (
            <p className="ml-10 text-sm font-bold text-black/55 dark:text-white/60">
              No replies yet. Be the first to reply.
            </p>
          )}
        </div>
        {commentForm(replyRoot.id)}
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Comments on ${post.author.name} post`}
      className="fixed inset-0 z-[70] bg-black/55"
    >
      <button type="button" aria-label="Close comments" onClick={onClose} className="absolute inset-0" />
      <section
        className="absolute right-0 bottom-0 left-0 mx-auto flex h-[88dvh] w-full max-w-[430px] flex-col rounded-t-[28px] bg-white text-black shadow-2xl dark:bg-[#111111] dark:text-white"
        style={{ transform: dragY ? `translateY(${dragY}px)` : undefined }}
      >
        <div
          className="touch-none px-4 pt-2"
          onPointerDown={(event) => {
            dragStart.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerMove={(event) => {
            if (!dragStart.current) return;
            const dy = event.clientY - dragStart.current.y;
            const dx = event.clientX - dragStart.current.x;
            if (dy > 0 && dy > Math.abs(dx)) setDragY(Math.min(dy, 220));
          }}
          onPointerUp={(event) => {
            const start = dragStart.current;
            dragStart.current = null;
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
            dragStart.current = null;
            setDragY(0);
          }}
        >
          <div aria-hidden className="mx-auto h-1.5 w-12 rounded-full bg-black/25 dark:bg-white/30" />
          <div className="mt-3 flex items-center border-b border-black/10 pb-3 dark:border-white/15">
            <span
              aria-label={`${post.likeCount} post likes`}
              className="flex min-w-0 flex-1 items-center gap-1 text-sm font-extrabold"
            >
              <span aria-hidden className="flex -space-x-1 text-base">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[#1877f2] text-white">
                  <ThumbsUp className="h-3.5 w-3.5" fill="currentColor" />
                </span>
                <span className="grid h-6 w-6 place-items-center rounded-full bg-[#f33e58] text-white">
                  <Heart className="h-3.5 w-3.5" fill="currentColor" />
                </span>
              </span>
              {post.likeCount}
            </span>
            <button
              type="button"
              aria-label={`Like ${post.author.name} post`}
              aria-pressed={post.likedByMe}
              onClick={onLikePost}
              className={`grid h-10 w-10 place-items-center ${post.likedByMe ? "text-[#7b1e2b] dark:text-[#ffb59d]" : ""}`}
            >
              <ThumbsUp className="h-6 w-6" fill={post.likedByMe ? "currentColor" : "none"} aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Write a comment"
              onClick={() => inputRef.current?.focus()}
              className="grid h-10 w-10 place-items-center"
            >
              <MessageCircle className="h-6 w-6" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Share ${post.author.name} post`}
              onClick={onSharePost}
              className="grid h-10 w-10 place-items-center"
            >
              <Share2 className="h-6 w-6" aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Close comments"
              onClick={onClose}
              className="grid h-10 w-10 place-items-center"
            >
              <X className="h-6 w-6" aria-hidden />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1 px-4 pt-3 pb-1">
          <h2 className="text-base font-black">Most relevant</h2>
          <ChevronDown className="h-5 w-5" aria-hidden />
          <span className="ml-auto text-xs font-bold text-black/55 dark:text-white/60">
            {post.comments.length} {post.comments.length === 1 ? "comment" : "comments"}
          </span>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
          {roots.length ? (
            roots.map((comment) => renderComment(comment))
          ) : (
            <p className="py-8 text-center text-sm font-bold text-black/55 dark:text-white/60">
              No comments yet. Be the first to comment.
            </p>
          )}
        </div>
        {commentForm(null)}
      </section>
    </div>
  );
}
