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
  Heart,
  House,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Send,
  Share2,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";

import {
  actOnCommunityReport,
  addComment,
  answerFriendRequest,
  blockUser,
  createCircle,
  createPost,
  createStory,
  deletePost,
  editPost,
  hidePost,
  initialsFor,
  joinCircle,
  joinCommunity,
  leaveCircle,
  loadCommunityReports,
  loadPublicProfile,
  markConversationRead,
  markNotificationsRead,
  removeFriendship,
  reportContent,
  sendFriendRequest,
  sendMessage,
  setFollowing,
  setLike,
  setSavedPost,
  sharedPostBody,
  sharedPostMessage,
  startConversation,
  unhidePost,
  uploadCommunityPicture,
  type CommunityData,
  type CommunityPost,
  type CommunityReport,
  type CommunityStory,
  type OwnPublicProfile,
  type Person,
  type PublicProfile,
} from "./communityApi";
import {
  PictureViewer,
  PostImage,
  ShareSheet,
  StoryViewer,
  useCommunityBackClose,
  type ShareChoice,
  type StoryViewerItem,
} from "./PostMedia";

type Tab = "home" | "friends" | "circles" | "chat" | "saved" | "notifications" | "reports";

export type CommunityInitialView = "saved" | "reports";

function CountBadge({ count, label }: { count: number; label: string }) {
  if (!count) return null;
  return (
    <span aria-label={`${count} ${label}`} className="absolute top-0.5 right-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-black text-white">
      {count > 99 ? "99+" : count}
    </span>
  );
}

function Avatar({ person, size = "h-10 w-10 text-xs" }: { person: Person; size?: string }) {
  return (
    <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-white font-extrabold text-black dark:bg-[#fff3ec] ${size}`}>
      {person.avatarUrl ? (
        <img src={person.avatarUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        person.initials
      )}
    </span>
  );
}

function timeAgo(iso: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export function CommunityConsent({
  userId,
  me,
  onJoined,
}: {
  userId: string;
  me: OwnPublicProfile;
  onJoined: () => Promise<void>;
}) {
  const [name, setName] = useState(me.display_name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <main className="min-h-screen bg-white px-4 pt-8 text-black dark:bg-black dark:text-white">
      <Heart className="h-8 w-8 text-[#7b1e2b]" aria-hidden />
      <h1 className="mt-3 text-3xl font-black">Join Mamagist Community</h1>
      <div className="mt-4 rounded-3xl bg-[#fff3ec] p-4 text-[15px] leading-relaxed dark:bg-[#2b1116]">
        <p className="font-bold">Community is public to signed-in mothers who join.</p>
        <p className="mt-2">
          Your name, profile picture, posts, stories, comments and any bio or location you choose
          to add can be seen by other joined mothers. Community pictures can be opened by anyone
          who has the picture link.
        </p>
        <p className="mt-2">
          Your pregnancy week, stage, dates, state from your private details, Debby chats and
          health information are not shown in Community.
        </p>
      </div>
      <label className="mt-5 block">
        <span className="text-sm font-extrabold">Name other mothers will see</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your real name"
          className="mt-2 h-12 w-full rounded-2xl border border-black/15 px-4 text-base outline-none dark:border-white/20 dark:bg-[#111111]"
        />
      </label>
      {error && <p className="mt-3 font-bold text-[#7b1e2b]">{error}</p>}
      <button
        type="button"
        disabled={busy || !name.trim()}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await joinCommunity(userId, name);
            await onJoined();
          } catch {
            setError("Could not join yet. Please try again.");
          } finally {
            setBusy(false);
          }
        }}
        className="mt-5 h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
      >
        {busy ? "Joining..." : "I agree, join Community"}
      </button>
    </main>
  );
}

export function RealCommunityPage({
  userId,
  data,
  reload,
  initialView,
}: {
  userId: string;
  data: CommunityData;
  reload: () => Promise<void>;
  initialView?: CommunityInitialView;
}) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>(initialView === "saved" ? "saved" : initialView === "reports" && data.isAdmin ? "reports" : "home");
  const [notice, setNotice] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [postText, setPostText] = useState("");
  const [postFile, setPostFile] = useState<File>();
  const [postPreview, setPostPreview] = useState("");
  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(null);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [menuPostId, setMenuPostId] = useState<string>();
  const [viewerPostId, setViewerPostId] = useState<string>();
  const [storyIndex, setStoryIndex] = useState<number>();
  const [sharePostId, setSharePostId] = useState<string>();
  const [editingPostId, setEditingPostId] = useState<string>();
  const [editDraft, setEditDraft] = useState("");
  const [selectedPersonId, setSelectedPersonId] = useState<string>();
  const [selectedProfile, setSelectedProfile] = useState<PublicProfile | null>();
  const [openConversationId, setOpenConversationId] = useState<string>();
  const [chatDraft, setChatDraft] = useState("");
  const [circleName, setCircleName] = useState("");
  const [circleDescription, setCircleDescription] = useState("");
  const [circleFile, setCircleFile] = useState<File>();
  const [reports, setReports] = useState<CommunityReport[]>();
  const [reportsError, setReportsError] = useState("");
  const [busy, setBusy] = useState(false);
  const postInput = useRef<HTMLInputElement>(null);
  const storyInput = useRef<HTMLInputElement>(null);
  const circleInput = useRef<HTMLInputElement>(null);
  const me: Person = {
    id: userId,
    name: data.me.display_name || "Mamagist mother",
    avatarUrl: data.me.avatar_url,
    initials: initialsFor(data.me.display_name || "Mamagist mother"),
  };
  const unreadNotifications = data.notifications.filter((item) => !item.readAt).length;
  const unreadChats = data.conversations.reduce((sum, item) => sum + item.unreadCount, 0);
  const incoming = data.friendships.filter(
    (item) => item.status === "pending" && item.addresseeId === userId,
  );
  const friends = data.friendships.filter((item) => item.status === "accepted");
  const hiddenPostIds = new Set(data.hiddenPostIds);
  const visiblePosts =
    tab === "saved"
      ? data.posts.filter((post) => post.savedByMe)
      : data.posts.filter(
          (post) => post.circleId === selectedCircleId && !hiddenPostIds.has(post.id),
        );
  const openConversation = data.conversations.find((item) => item.id === openConversationId);
  const selectedPerson = data.allPeople.find((person) => person.id === selectedPersonId);
  const selectedRelationship = data.friendships.find(
    (item) => item.person.id === selectedPersonId,
  );
  const selectedPosts = selectedPerson
    ? data.posts.filter(
        (post) =>
          post.userId === selectedPerson.id &&
          post.circleId === null &&
          !hiddenPostIds.has(post.id),
      )
    : [];
  const selectedPhotos = selectedPerson
    ? [
        ...(selectedPerson.avatarUrl ? [selectedPerson.avatarUrl] : []),
        ...selectedPosts.flatMap((post) => (post.imageUrl ? [post.imageUrl] : [])),
        ...data.stories
          .filter((story) => story.userId === selectedPerson.id)
          .map((story) => story.imageUrl),
      ].filter((url, index, urls) => urls.indexOf(url) === index)
    : [];
  const viewerPost = data.posts.find((post) => post.id === viewerPostId);
  const shareTarget = data.posts.find((post) => post.id === sharePostId);
  const ownStories = data.stories.filter((story) => story.userId === userId);
  const otherStories = data.stories.filter((story) => story.userId !== userId);
  const storyItems: StoryViewerItem[] = [...ownStories, ...otherStories].map((story) => ({
    id: story.id,
    authorName: story.author.name,
    imageUrl: story.imageUrl,
    avatarUrl: story.author.avatarUrl,
    initials: story.author.initials,
    caption: story.caption,
    own: story.userId === userId,
  }));
  useCommunityBackClose(Boolean(menuPostId), () => setMenuPostId(undefined));
  useCommunityBackClose(Boolean(selectedPersonId), () => {
    setSelectedPersonId(undefined);
    setSelectedProfile(undefined);
  });
  useCommunityBackClose(Boolean(openConversationId), () => setOpenConversationId(undefined));
  const selectedFriends = selectedPerson
    ? data.publicFriendships.flatMap((item) => {
        const friendId =
          item.requesterId === selectedPerson.id
            ? item.addresseeId
            : item.addresseeId === selectedPerson.id
              ? item.requesterId
              : null;
        const friend = friendId
          ? data.allPeople.find((person) => person.id === friendId)
          : undefined;
        return friend ? [friend] : [];
      })
    : [];

  async function act(work: () => Promise<unknown>, success: string) {
    if (busy) return false;
    setBusy(true);
    try {
      await work();
      await reload();
      setNotice(success);
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Something did not work. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function actOnReport(report: CommunityReport, action: "resolve" | "dismiss" | "hide_content" | "block_user") {
    const labels = {
      resolve: "Report resolved. The reporter has been answered.",
      dismiss: "Report dismissed. The reporter has been answered.",
      hide_content: "Content hidden. The reporter has been answered.",
      block_user: "User blocked from Community. The reporter has been answered.",
    };
    const ok = await act(() => actOnCommunityReport(report.id, action), labels[action]);
    if (ok) {
      try { setReports(await loadCommunityReports()); } catch { setReportsError("Reports could not reload."); }
    }
  }

  function openProfile(person: Person) {
    setSelectedPersonId(person.id);
    setSelectedProfile(undefined);
    setMenuPostId(undefined);
    void loadPublicProfile(person.id)
      .then((profile) => setSelectedProfile(profile))
      .catch(() => setSelectedProfile(null));
  }

  function openStory(story: CommunityStory) {
    const index = storyItems.findIndex((item) => item.id === story.id);
    setStoryIndex(index >= 0 ? index : 0);
  }

  function showConversation(id: string) {
    showConversation(id);
    void markConversationRead(userId, id).then(reload).catch(() => undefined);
  }

  useEffect(() => {
    if (tab !== "reports" || !data.isAdmin) return;
    let live = true;
    setReportsError("");
    void loadCommunityReports()
      .then((items) => { if (live) setReports(items); })
      .catch(() => { if (live) setReportsError("Reports could not load. Run the new Community SQL, then try again."); });
    return () => { live = false; };
  }, [tab, data.isAdmin]);

  function choosePostPicture(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPostFile(file);
    setPostPreview(URL.createObjectURL(file));
    setComposerOpen(true);
  }

  async function publish() {
    if (!postText.trim() && !postFile) return;
    await act(async () => {
      const imageUrl = postFile
        ? await uploadCommunityPicture(userId, postFile, "post")
        : null;
      await createPost(userId, postText, imageUrl, selectedCircleId);
      setPostText("");
      setPostFile(undefined);
      setPostPreview("");
      setComposerOpen(false);
    }, "Your post is live in Community.");
  }

  async function sharePost(post: CommunityPost, choice: ShareChoice) {
    setMenuPostId(undefined);
    if (choice.kind === "outside") {
      const text = sharedPostMessage(post) || "See this post on Mamagist Community";
      try {
        if (navigator.share) await navigator.share({ title: "Mamagist Community", text, url: window.location.href });
        else await navigator.clipboard.writeText(`${text}\n${window.location.href}`);
        setNotice("Post is ready to share outside Mamagist.");
        setSharePostId(undefined);
      } catch {
        setNotice("Sharing was cancelled.");
      }
      return;
    }
    const ok = await act(async () => {
      if (choice.kind === "feed") {
        await createPost(userId, sharedPostBody(post), post.imageUrl, null);
      } else if (choice.kind === "circle") {
        await createPost(userId, sharedPostBody(post), post.imageUrl, choice.id);
      } else {
        const conversationId = await startConversation(choice.id);
        await sendMessage(userId, conversationId, sharedPostMessage(post));
      }
    }, choice.kind === "feed" ? "Post shared to your feed." : choice.kind === "circle" ? `Post shared to ${choice.name}.` : `Post sent to ${choice.name}.`);
    if (ok) setSharePostId(undefined);
  }

  function postCard(post: CommunityPost) {
    const own = post.userId === userId;
    return (
      <article key={post.id} className="relative border-b border-black/10 px-4 py-3 dark:border-white/15">
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label={`Open ${post.author.name} profile`}
            onClick={() => openProfile(post.author)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <Avatar person={post.author} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold">{post.author.name}</span>
              <span className="block text-xs text-black/55 dark:text-white/55">
                {timeAgo(post.createdAt)}
              </span>
            </span>
          </button>
          <button
            type="button"
            aria-label={`More options for ${post.author.name} post`}
            aria-expanded={menuPostId === post.id}
            onClick={() => setMenuPostId(menuPostId === post.id ? undefined : post.id)}
            className="grid h-10 w-10 place-items-center"
          >
            <MoreHorizontal className="h-6 w-6" aria-hidden />
          </button>
        </div>
        {menuPostId === post.id && (
          <div className="absolute top-12 right-4 z-20 w-56 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-xl dark:border-white/15 dark:bg-[#171717]">
            <MenuButton
              icon={<Bookmark className="h-5 w-5" />}
              label={post.savedByMe ? "Remove from Saved" : "Save post"}
              onClick={() =>
                void act(
                  () => setSavedPost(userId, post.id, !post.savedByMe),
                  post.savedByMe ? "Removed from Saved." : "Saved. Find it in Saved posts on your Profile.",
                ).then(() => setMenuPostId(undefined))
              }
            />
            <MenuButton
              icon={<Share2 className="h-5 w-5" />}
              label="Share"
              ariaLabel="Share post"
              onClick={() => { setMenuPostId(undefined); setSharePostId(post.id); }}
            />
            {!own && (
              <>
                <MenuButton
                  icon={hiddenPostIds.has(post.id) ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
                  label={hiddenPostIds.has(post.id) ? "Unhide this post" : "Hide this post"}
                  onClick={() => {
                    void act(
                      () =>
                        hiddenPostIds.has(post.id)
                          ? unhidePost(userId, post.id)
                          : hidePost(userId, post.id),
                      hiddenPostIds.has(post.id) ? "Post is back in your feed." : "Post hidden from your feed.",
                    ).then(() => setMenuPostId(undefined));
                  }}
                />
                <MenuButton
                  icon={
                    data.followingIds.includes(post.userId) ? (
                      <UserMinus className="h-5 w-5" />
                    ) : (
                      <UserCheck className="h-5 w-5" />
                    )
                  }
                  label={
                    data.followingIds.includes(post.userId)
                      ? `Unfollow ${post.author.name}`
                      : `Follow ${post.author.name}`
                  }
                  onClick={() => {
                    const following = data.followingIds.includes(post.userId);
                    void act(
                      () => setFollowing(userId, post.userId, !following),
                      following
                        ? `You unfollowed ${post.author.name}.`
                        : `You now follow ${post.author.name}.`,
                    ).then(() => setMenuPostId(undefined));
                  }}
                />
                <MenuButton
                  icon={<Flag className="h-5 w-5" />}
                  label="Report"
                  onClick={() => {
                    const reason = window.prompt("Why are you reporting this post?");
                    if (reason?.trim()) {
                      void act(
                        () => reportContent(userId, { postId: post.id, reportedUserId: post.userId, reason }),
                        "Report sent. Thank you.",
                      );
                    }
                    setMenuPostId(undefined);
                  }}
                />
                <MenuButton
                  icon={<Ban className="h-5 w-5" />}
                  label={`Block ${post.author.name}`}
                  onClick={() => {
                    if (window.confirm(`Block ${post.author.name}? You will not see each other in Community.`)) {
                      void act(() => blockUser(userId, post.userId), `${post.author.name} is blocked.`);
                    }
                    setMenuPostId(undefined);
                  }}
                />
              </>
            )}
            {own && (
              <>
                <MenuButton
                  icon={<Pencil className="h-5 w-5" />}
                  label="Edit post"
                  onClick={() => {
                    setEditingPostId(post.id);
                    setEditDraft(post.body);
                    setMenuPostId(undefined);
                  }}
                />
                <MenuButton
                icon={<Trash2 className="h-5 w-5" />}
                label="Delete post"
                danger
                onClick={() => {
                  if (window.confirm("Delete this post for good?")) {
                    void act(() => deletePost(post.id), "Post deleted.");
                  }
                  setMenuPostId(undefined);
                }}
                />
              </>
            )}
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
                disabled={busy || (!editDraft.trim() && !post.imageUrl)}
                onClick={() =>
                  void act(() => editPost(post.id, editDraft), "Post updated.").then((ok) => {
                    if (ok) setEditingPostId(undefined);
                  })
                }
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
          post.body && <p className="mt-2 text-[15px] leading-relaxed">{post.body}</p>
        )}
        {post.imageUrl && (
          <PostImage src={post.imageUrl} alt="Community post picture" authorName={post.author.name} onOpen={() => setViewerPostId(post.id)} />
        )}
        <div className="mt-2 grid grid-cols-3 text-sm font-semibold text-black/70 dark:text-white/70">
          <button
            type="button"
            aria-label={`Like ${post.author.name} post`}
            aria-pressed={post.likedByMe}
            onClick={() => void act(() => setLike(userId, post.id, !post.likedByMe), post.likedByMe ? "Like removed." : "Post liked.")}
            className={`flex min-h-10 items-center gap-1.5 ${post.likedByMe ? "text-[#7b1e2b]" : ""}`}
          >
            <Heart className="h-5 w-5" fill={post.likedByMe ? "#7b1e2b" : "none"} aria-hidden />
            {post.likeCount}
          </button>
          <button
            type="button"
            onClick={() => setOpenComments((old) => ({ ...old, [post.id]: !old[post.id] }))}
            className="flex min-h-10 items-center justify-center gap-1.5"
          >
            <MessageCircle className="h-5 w-5" aria-hidden /> {post.comments.length} Comment
          </button>
          <button
            type="button"
            aria-label={`Share ${post.author.name} post`}
            onClick={() => setSharePostId(post.id)}
            className="flex min-h-10 items-center justify-end gap-1.5"
          >
            <Share2 className="h-5 w-5" aria-hidden /> Share
          </button>
        </div>
        {openComments[post.id] && (
          <div className="mt-2 space-y-3 border-t border-black/10 pt-3 dark:border-white/15">
            {post.comments.map((comment) => (
              <div key={comment.id} className="flex gap-2.5">
                <button
                  type="button"
                  aria-label={`Open ${comment.author.name} profile`}
                  onClick={() => openProfile(comment.author)}
                >
                  <Avatar person={comment.author} size="h-8 w-8 text-[10px]" />
                </button>
                <div className="min-w-0 rounded-2xl bg-[#fff3ec] px-3 py-2 dark:bg-[#1c1c1e]">
                  <button
                    type="button"
                    onClick={() => openProfile(comment.author)}
                    className="text-sm font-extrabold"
                  >
                    {comment.author.name}
                  </button>
                  <p className="text-sm">{comment.body}</p>
                </div>
              </div>
            ))}
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const body = commentDrafts[post.id]?.trim();
                if (!body) return;
                void act(async () => {
                  await addComment(userId, post.id, body);
                  setCommentDrafts((old) => ({ ...old, [post.id]: "" }));
                }, "Comment posted.");
              }}
            >
              <input
                aria-label={`Comment on ${post.author.name} post`}
                value={commentDrafts[post.id] ?? ""}
                onChange={(event) => setCommentDrafts((old) => ({ ...old, [post.id]: event.target.value }))}
                placeholder="Write a comment..."
                className="h-11 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-[15px] outline-none dark:bg-[#1c1c1e]"
              />
              <button type="submit" aria-label="Send comment" className="grid h-11 w-11 place-items-center rounded-full bg-[#7b1e2b] text-white">
                <Send className="h-5 w-5" aria-hidden />
              </button>
            </form>
          </div>
        )}
      </article>
    );
  }

  const tabs = [
    { id: "home" as Tab, label: "Home", Icon: House, badge: 0, badgeLabel: "" },
    { id: "friends" as Tab, label: "Friends", Icon: Users, badge: incoming.length, badgeLabel: "friend requests" },
    { id: "circles" as Tab, label: "Circles", Icon: UsersRound, badge: 0, badgeLabel: "" },
    { id: "chat" as Tab, label: "Chat", Icon: MessageCircle, badge: unreadChats, badgeLabel: "unread chats" },
  ];

  return (
    <main className="min-h-screen bg-white text-black dark:bg-black dark:text-white">
      <input ref={postInput} type="file" accept="image/*" aria-label="Choose post picture" className="hidden" onChange={choosePostPicture} />
      <input
        ref={storyInput}
        type="file"
        accept="image/*"
        aria-label="Choose story picture"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            void act(async () => {
              const url = await uploadCommunityPicture(userId, file, "story");
              await createStory(userId, url);
            }, "Your story is live for 24 hours.");
          }
        }}
      />
      <input
        ref={circleInput}
        type="file"
        accept="image/*"
        aria-label="Choose circle picture"
        className="hidden"
        onChange={(event) => setCircleFile(event.target.files?.[0])}
      />
      <div className="px-4 pt-3">
        <header className="flex items-center gap-1">
          <Heart className="h-6 w-6 shrink-0 text-[#7b1e2b]" aria-hidden />
          <h1 className="min-w-0 flex-1 truncate text-2xl font-black">Mamagist</h1>
          {data.isAdmin && (
            <button type="button" aria-label="Community reports" onClick={() => { setSelectedPersonId(undefined); setTab("reports"); }} className="grid h-10 w-10 place-items-center text-[#7b1e2b]">
              <ShieldCheck className="h-6 w-6" aria-hidden />
            </button>
          )}
          <button
            type="button"
            aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : "Notifications"}
            onClick={() => {
              setSelectedPersonId(undefined); setTab("notifications");
              void markNotificationsRead(userId).then(reload).catch(() => undefined);
            }}
            className="relative grid h-10 w-10 place-items-center text-[#7b1e2b]"
          >
            <Bell className="h-6 w-6" aria-hidden />
            <CountBadge count={unreadNotifications} label="unread notifications" />
          </button>
        </header>
        <nav aria-label="Community" className="mt-2 grid grid-cols-5 border-b border-black/10 dark:border-white/15">
          {tabs.map(({ id, label, Icon, badge, badgeLabel }) => (
            <button
              key={id}
              type="button"
              aria-label={badge ? `${label}, ${badge} ${badgeLabel}` : label}
              aria-current={tab === id ? "page" : undefined}
              onClick={() => { setSelectedPersonId(undefined); setTab(id); }}
              className={`relative flex h-[52px] flex-col items-center justify-center gap-0.5 border-b-[3px] ${tab === id ? "border-[#7b1e2b] text-[#7b1e2b]" : "border-transparent"}`}
            >
              <Icon className="h-[22px] w-[22px]" fill={id === "home" && tab === id ? "#7b1e2b" : "none"} aria-hidden />
              <CountBadge count={badge} label={badgeLabel} />
              <span className="text-[10px] font-bold">{label}</span>
            </button>
          ))}
          <button
            type="button"
            aria-label="Profile"
            onClick={() => void navigate({ to: "/profile" })}
            className="flex h-[52px] flex-col items-center justify-center gap-0.5 border-b-[3px] border-transparent"
          >
            {me.avatarUrl ? <img src={me.avatarUrl} alt="" className="h-[26px] w-[26px] rounded-full object-cover ring-2 ring-[#7b1e2b]" /> : <User className="h-[22px] w-[22px]" aria-hidden />}
            <span className="text-[10px] font-bold">Profile</span>
          </button>
        </nav>
        {notice && (
          <p role="status" className="mt-2 rounded-full bg-[#fff3ec] px-3 py-1.5 text-center text-xs font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
            {notice}
          </p>
        )}
      </div>

      {selectedPerson && (
        <section aria-label={`${selectedPerson.name} profile`} className="pt-4">
          <div className="px-4">
            <button
              type="button"
              onClick={() => setSelectedPersonId(undefined)}
              className="flex items-center gap-2 font-extrabold text-[#7b1e2b]"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden /> Back
            </button>
            <div className="mt-4 flex flex-col items-center text-center">
              <Avatar person={selectedPerson} size="h-24 w-24 text-2xl" />
              <h2 className="mt-3 text-2xl font-black">{selectedPerson.name}</h2>
              {selectedProfile === undefined ? (
                <p className="mt-2 text-sm font-bold text-black/55 dark:text-white/55">
                  Loading profile...
                </p>
              ) : (
                <>
                  {selectedProfile?.bio && (
                    <p className="mt-2 max-w-sm text-[15px] leading-relaxed">
                      {selectedProfile.bio}
                    </p>
                  )}
                  {selectedProfile?.location && (
                    <p className="mt-2 flex items-center gap-1.5 font-bold text-[#7b1e2b]">
                      <MapPin className="h-5 w-5" aria-hidden /> {selectedProfile.location}
                    </p>
                  )}
                </>
              )}
            </div>

            {selectedPerson.id === userId ? (
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button type="button" onClick={() => void navigate({ to: "/profile" })} className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white">
                  <Pencil className="h-5 w-5" aria-hidden /> Edit profile
                </button>
                <button type="button" onClick={() => { setSelectedPersonId(undefined); setTab("saved"); }} className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
                  <Bookmark className="h-5 w-5" aria-hidden /> Saved posts
                </button>
              </div>
            ) : (
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              {!selectedRelationship && (
                <button
                  type="button"
                  onClick={() =>
                    void act(
                      () => sendFriendRequest(userId, selectedPerson.id),
                      `Friend request sent to ${selectedPerson.name}.`,
                    )
                  }
                  className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white"
                >
                  <UserPlus className="h-5 w-5" aria-hidden /> Add friend
                </button>
              )}
              {selectedRelationship?.status === "pending" &&
                selectedRelationship.requesterId === userId && (
                  <button
                    type="button"
                    onClick={() =>
                      void act(
                        () => removeFriendship(selectedRelationship.id),
                        "Friend request cancelled.",
                      )
                    }
                    className="h-11 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
                  >
                    Requested · Cancel
                  </button>
                )}
              {selectedRelationship?.status === "pending" &&
                selectedRelationship.addresseeId === userId && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          () => answerFriendRequest(selectedRelationship.id, true),
                          "Friend request accepted.",
                        )
                      }
                      className="h-11 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white"
                    >
                      Accept friend
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          () => answerFriendRequest(selectedRelationship.id, false),
                          "Friend request declined.",
                        )
                      }
                      className="h-11 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
                    >
                      Decline
                    </button>
                  </>
                )}
              {selectedRelationship?.status === "accepted" && (
                <button
                  type="button"
                  onClick={() =>
                    void act(
                      () => removeFriendship(selectedRelationship.id),
                      `${selectedPerson.name} removed from friends.`,
                    )
                  }
                  className="h-11 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
                >
                  Friends · Remove
                </button>
              )}
              {selectedRelationship?.status === "declined" && (
                <p className="flex h-11 items-center justify-center rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10">
                  Request declined
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  if (selectedRelationship?.status !== "accepted") {
                    setNotice(`Add ${selectedPerson.name} as a friend first, then you can chat.`);
                    return;
                  }
                  void act(async () => {
                    const id = await startConversation(selectedPerson.id);
                    showConversation(id);
                    setSelectedPersonId(undefined);
                    setTab("chat");
                  }, `Chat with ${selectedPerson.name} is open.`);
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden /> Message
              </button>
              <button
                type="button"
                onClick={() => {
                  const following = data.followingIds.includes(selectedPerson.id);
                  void act(
                    () => setFollowing(userId, selectedPerson.id, !following),
                    following
                      ? `You unfollowed ${selectedPerson.name}.`
                      : `You now follow ${selectedPerson.name}.`,
                  );
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
              >
                {data.followingIds.includes(selectedPerson.id) ? (
                  <UserMinus className="h-5 w-5" aria-hidden />
                ) : (
                  <UserCheck className="h-5 w-5" aria-hidden />
                )}
                {data.followingIds.includes(selectedPerson.id) ? "Unfollow" : "Follow"}
              </button>
              <button
                type="button"
                onClick={() => {
                  const reason = window.prompt(`Why are you reporting ${selectedPerson.name}?`);
                  if (reason?.trim()) {
                    void act(
                      () =>
                        reportContent(userId, {
                          reportedUserId: selectedPerson.id,
                          reason,
                        }),
                      "Report sent. Thank you.",
                    );
                  }
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
              >
                <Flag className="h-5 w-5" aria-hidden /> Report
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Block ${selectedPerson.name}? You will not see each other in Community.`,
                    )
                  ) {
                    void act(
                      () => blockUser(userId, selectedPerson.id),
                      `${selectedPerson.name} is blocked.`,
                    ).then((ok) => {
                      if (ok) setSelectedPersonId(undefined);
                    });
                  }
                }}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold text-[#7b1e2b] dark:bg-white/10"
              >
                <Ban className="h-5 w-5" aria-hidden /> Block
              </button>
            </div>
            )}

            <h3 className="mt-7 text-[22px] font-black">Photos</h3>
            {selectedPhotos.length ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {selectedPhotos.map((url) => (
                  <img
                    key={url}
                    src={url}
                    alt={`${selectedPerson.name} photo`}
                    className="aspect-square w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]"
                  />
                ))}
              </div>
            ) : (
              <p className="mt-2 font-bold text-black/55 dark:text-white/55">No photos yet.</p>
            )}

            <h3 className="mt-7 text-[22px] font-black">Friends</h3>
            <div className="mt-3 space-y-2.5">
              {selectedFriends.length ? (
                selectedFriends.map((friend) => (
                  <PersonRow key={friend.id} person={friend} onOpen={openProfile} />
                ))
              ) : (
                <p className="font-bold text-black/55 dark:text-white/55">No friends to show.</p>
              )}
            </div>

            <h3 className="mt-7 text-[22px] font-black">Posts</h3>
          </div>
          <div className="mt-3 border-t border-black/10 dark:border-white/15">
            {selectedPosts.length ? (
              selectedPosts.map(postCard)
            ) : (
              <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">
                No posts yet.
              </p>
            )}
          </div>
        </section>
      )}

      {!selectedPerson && (tab === "home" || tab === "saved") && (
        <section aria-label={tab === "saved" ? "Saved posts" : "Community feed"}>
          {tab === "home" && (
            <div className="px-4 pt-4">
              {selectedCircleId && (
                <button type="button" onClick={() => setSelectedCircleId(null)} className="mb-3 flex items-center gap-2 font-extrabold text-[#7b1e2b]">
                  <ArrowLeft className="h-5 w-5" /> Back to main feed
                </button>
              )}
              <div className="flex items-center gap-3">
                <button type="button" aria-label="Open your public profile" onClick={() => openProfile(me)}>
                  <Avatar person={me} />
                </button>
                <button type="button" onClick={() => setComposerOpen(true)} className="h-10 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-left text-sm text-black/65 dark:bg-[#1c1c1e] dark:text-white/65">
                  Share with mothers...
                </button>
                <button type="button" aria-label="Add post picture" onClick={() => postInput.current?.click()} className="grid h-10 w-10 place-items-center text-[#7b1e2b]">
                  <ImageIcon className="h-6 w-6" aria-hidden />
                </button>
              </div>
              {composerOpen && (
                <div className="mt-3 rounded-2xl border border-black/10 p-3 dark:border-white/15">
                  <div className="flex items-center justify-between">
                    <h2 className="font-black">Create post</h2>
                    <button type="button" aria-label="Close post composer" onClick={() => setComposerOpen(false)} className="grid h-10 w-10 place-items-center">
                      <X className="h-6 w-6" aria-hidden />
                    </button>
                  </div>
                  <textarea
                    aria-label="Post words"
                    value={postText}
                    onChange={(event) => setPostText(event.target.value)}
                    placeholder="Share with mothers..."
                    rows={3}
                    className="mt-2 w-full resize-none rounded-2xl bg-[#fff3ec] p-3 text-[15px] outline-none dark:bg-[#1c1c1e]"
                  />
                  {postPreview && <img src={postPreview} alt="Your chosen post picture preview" className="mt-3 max-h-[560px] w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]" />}
                  <div className="mt-3 flex gap-3">
                    <button type="button" onClick={() => postInput.current?.click()} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]">
                      <Camera className="h-5 w-5" aria-hidden /> Add picture
                    </button>
                    <button type="button" disabled={busy || (!postText.trim() && !postFile)} onClick={() => void publish()} className="h-11 flex-1 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white disabled:opacity-40">
                      Post
                    </button>
                  </div>
                  <p className="mt-3 text-center text-[13px] font-bold text-black/55 dark:text-white/55">
                    Joined mothers can see this post.
                  </p>
                </div>
              )}
              {!selectedCircleId && (
                <div aria-label="Stories, scroll right for more" className="-mx-4 mt-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <div className="relative h-40 w-[104px] shrink-0 overflow-hidden rounded-2xl bg-[#fff3ec] text-black dark:bg-[#2b1116] dark:text-white">
                    <button
                      type="button"
                      aria-label="Create Story"
                      onClick={() => storyInput.current?.click()}
                      className="absolute inset-0 text-left"
                    >
                      <span className="absolute inset-x-0 top-0 grid h-[104px] place-items-center"><Avatar person={me} size="h-14 w-14 text-lg" /></span>
                      <span className="absolute inset-x-0 bottom-0 bg-white/95 px-1 pt-4 pb-2 text-center text-[13px] font-extrabold text-black">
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
                  {ownStories[0] && (
                    <div className="relative h-40 w-[104px] shrink-0 overflow-hidden rounded-2xl bg-black text-white">
                      <button
                        type="button"
                        aria-label="Open your story"
                        onClick={() => openStory(ownStories[0])}
                        className="absolute inset-0 text-left"
                      >
                        <img src={ownStories[0].imageUrl} alt="Your story" className="absolute inset-0 h-full w-full object-cover" />
                        <span className="absolute top-2 left-2"><Avatar person={me} size="h-9 w-9 text-[10px]" /></span>
                        <span className="absolute right-2 bottom-2 left-2 truncate text-sm font-extrabold">Your Story</span>
                      </button>
                      <button
                        type="button"
                        aria-label="Add another story"
                        onClick={() => storyInput.current?.click()}
                        className="absolute right-2 bottom-9 grid h-8 w-8 place-items-center rounded-full bg-[#7b1e2b] text-white ring-2 ring-white"
                      >
                        <Plus className="h-5 w-5" aria-hidden />
                      </button>
                    </div>
                  )}
                  {otherStories.map((story) => (
                    <button
                      key={story.id}
                      type="button"
                      aria-label={`Open ${story.author.name} story`}
                      onClick={() => openStory(story)}
                      className="relative h-40 w-[104px] shrink-0 overflow-hidden rounded-2xl bg-black text-left text-white"
                    >
                      <img src={story.imageUrl} alt={`${story.author.name} story`} className="absolute inset-0 h-full w-full object-cover" />
                      <span className="absolute top-2 left-2"><Avatar person={story.author} size="h-9 w-9 text-[10px]" /></span>
                      <span className="absolute right-2 bottom-2 left-2 truncate text-sm font-extrabold">{story.author.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {tab === "saved" && <h2 className="px-4 pt-4 text-2xl font-black">Saved posts</h2>}
          <div className="mt-3 border-t border-black/10 dark:border-white/15">
            {visiblePosts.length ? visiblePosts.map(postCard) : (
              <p className="px-4 py-8 text-center font-bold text-black/55 dark:text-white/55">
                {tab === "saved" ? "No saved posts yet. Use the three dots on a post to save it." : "No posts yet. Share the first one."}
              </p>
            )}
          </div>
          {tab === "home" && incoming.length > 0 && (
            <section aria-label="Friend requests" className="px-4 pt-5">
              <h2 className="text-[22px] font-black">Friend Requests</h2>
              <div className="mt-3 space-y-2.5">
                {incoming.map((item) => (
                  <PersonRow key={item.id} person={item.person} onOpen={openProfile}>
                    <button type="button" onClick={() => void act(() => answerFriendRequest(item.id, true), "Friend request accepted.")} className="h-10 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white">Accept</button>
                    <button type="button" onClick={() => void act(() => answerFriendRequest(item.id, false), "Friend request declined.")} className="h-10 rounded-xl bg-black/5 px-3 text-sm font-extrabold dark:bg-white/10">Decline</button>
                  </PersonRow>
                ))}
              </div>
            </section>
          )}
        </section>
      )}

      {!selectedPerson && tab === "friends" && (
        <section aria-label="Friends" className="px-4 pt-4">
          <h2 className="text-2xl font-black">Friend Requests</h2>
          <div className="mt-4 space-y-2.5">
            {incoming.length ? incoming.map((item) => (
              <PersonRow key={item.id} person={item.person} note="sent you a friend request" onOpen={openProfile}>
                <button type="button" onClick={() => void act(() => answerFriendRequest(item.id, true), "Friend request accepted.")} className="h-10 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white">Accept</button>
                <button type="button" onClick={() => void act(() => answerFriendRequest(item.id, false), "Friend request declined.")} className="h-10 rounded-xl bg-black/5 px-3 text-sm font-extrabold dark:bg-white/10">Decline</button>
              </PersonRow>
            )) : <p className="font-bold text-black/55 dark:text-white/55">No friend requests.</p>}
          </div>
          <h3 className="mt-6 text-[22px] font-black">People you may know</h3>
          <div className="mt-3 space-y-3">
            {data.people.length ? data.people.map((person) => (
              <PersonRow key={person.id} person={person} onOpen={openProfile}>
                <button type="button" onClick={() => void act(() => sendFriendRequest(userId, person.id), `Friend request sent to ${person.name}.`)} className="flex h-10 items-center gap-1.5 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white">
                  <UserPlus className="h-5 w-5" aria-hidden /> Add
                </button>
              </PersonRow>
            )) : <p className="font-bold text-black/55 dark:text-white/55">No new people to show.</p>}
          </div>
          <h3 className="mt-6 text-[22px] font-black">Your friends</h3>
          <div className="mt-3 space-y-3">
            {friends.map((item) => (
              <PersonRow key={item.id} person={item.person} onOpen={openProfile}>
                <button
                  type="button"
                  onClick={() => void act(async () => {
                    const id = await startConversation(item.person.id);
                    showConversation(id);
                    setTab("chat");
                  }, `Chat with ${item.person.name} is open.`)}
                  className="h-10 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white"
                >
                  Chat
                </button>
                <button type="button" onClick={() => void act(() => removeFriendship(item.id), "Friend removed.")} className="h-10 rounded-xl bg-black/5 px-3 text-sm font-extrabold dark:bg-white/10">Remove</button>
              </PersonRow>
            ))}
          </div>
        </section>
      )}

      {!selectedPerson && tab === "circles" && (
        <section aria-label="Circles" className="px-4 pt-4">
          <h2 className="text-2xl font-black">Circles</h2>
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/65">Small mother groups. Join one to see and share inside it.</p>
          <div className="mt-4 space-y-2.5">
            {data.circles.map((circle) => (
              <div key={circle.id} className="overflow-hidden rounded-2xl border border-black/10 dark:border-white/15">
                <div className="relative h-28 bg-gradient-to-br from-[#ffd3c0] via-[#f4b183] to-[#7b1e2b]">
                  {circle.imageUrl && <img src={circle.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                </div>
                <div className="p-3">
                  <h3 className="font-black">{circle.name}</h3>
                  <p className="mt-1 text-sm text-black/60 dark:text-white/65">{circle.description}</p>
                  <p className="mt-1 text-sm font-bold text-[#7b1e2b]">{circle.memberCount} mothers</p>
                  <div className="mt-3 flex gap-2.5">
                    {circle.joined ? (
                      <>
                        <button type="button" onClick={() => { setSelectedCircleId(circle.id); setTab("home"); }} className="h-11 flex-1 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white">Open circle</button>
                        <button type="button" onClick={() => void act(() => leaveCircle(userId, circle.id), `You left ${circle.name}.`)} className="h-11 flex-1 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]">Leave</button>
                      </>
                    ) : (
                      <button type="button" onClick={() => void act(() => joinCircle(userId, circle.id), `You joined ${circle.name}.`)} className="h-11 flex-1 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white">Join circle</button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-6 rounded-2xl border border-black/10 p-3 dark:border-white/15">
            <h3 className="font-black">Create a circle</h3>
            <input aria-label="Circle name" value={circleName} onChange={(event) => setCircleName(event.target.value)} placeholder="Circle name" className="mt-3 h-11 w-full rounded-xl bg-[#fff3ec] px-3 outline-none dark:bg-[#1c1c1e]" />
            <input aria-label="Circle description" value={circleDescription} onChange={(event) => setCircleDescription(event.target.value)} placeholder="What is this circle for?" className="mt-2 h-11 w-full rounded-xl bg-[#fff3ec] px-3 outline-none dark:bg-[#1c1c1e]" />
            <div className="mt-3 flex gap-2.5">
              <button type="button" onClick={() => circleInput.current?.click()} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]">
                <Camera className="h-5 w-5" aria-hidden /> {circleFile ? "Picture chosen" : "Picture"}
              </button>
              <button
                type="button"
                disabled={!circleName.trim() || busy}
                onClick={() => void act(async () => {
                  const imageUrl = circleFile ? await uploadCommunityPicture(userId, circleFile, "circle") : null;
                  await createCircle(userId, circleName, circleDescription, imageUrl);
                  setCircleName("");
                  setCircleDescription("");
                  setCircleFile(undefined);
                }, "Circle created. Join it to start posting.")}
                className="h-11 flex-1 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white disabled:opacity-40"
              >
                Create
              </button>
            </div>
          </div>
        </section>
      )}

      {!selectedPerson && tab === "chat" && !openConversation && (
        <section aria-label="Chats" className="px-4 pt-4">
          <h2 className="text-2xl font-black">Chats</h2>
          <div className="mt-3 divide-y divide-black/10 dark:divide-white/15">
            {data.conversations.map((conversation) => (
              <div key={conversation.id} className="flex w-full items-center gap-2.5 py-3">
                <button
                  type="button"
                  aria-label={`Open ${conversation.person.name} profile`}
                  onClick={() => openProfile(conversation.person)}
                >
                  <Avatar person={conversation.person} size="h-12 w-12 text-sm" />
                </button>
                <button
                  type="button"
                  aria-label={`Open chat with ${conversation.person.name}`}
                  onClick={() => showConversation(conversation.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate font-extrabold">{conversation.person.name}</span>
                  <span className="block truncate text-[13px] text-black/55 dark:text-white/55">{conversation.messages.at(-1)?.body ?? "Say hello"}</span>
                </button>
                <span className="text-xs font-bold text-[#7b1e2b]">{timeAgo(conversation.updatedAt)}</span>
              </div>
            ))}
          </div>
          {friends.length > 0 && <h3 className="mt-5 text-xl font-black">Start a chat</h3>}
          <div className="mt-3 space-y-3">
            {friends.map((item) => (
              <PersonRow key={item.id} person={item.person} onOpen={openProfile}>
                <button type="button" onClick={() => void act(async () => showConversation(await startConversation(item.person.id)), "Chat is open.")} className="h-10 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white">Chat</button>
              </PersonRow>
            ))}
          </div>
          {!data.conversations.length && !friends.length && <p className="mt-4 font-bold text-black/55 dark:text-white/55">Add a friend first, then you can chat.</p>}
        </section>
      )}

      {!selectedPerson && tab === "chat" && openConversation && (
        <section aria-label={`Conversation with ${openConversation.person.name}`} className="px-4 pt-4">
          <div className="flex items-center gap-2.5">
            <button type="button" aria-label="Back to chats" onClick={() => setOpenConversationId(undefined)} className="grid h-10 w-10 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
              <ArrowLeft className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Open ${openConversation.person.name} profile`}
              onClick={() => openProfile(openConversation.person)}
              className="flex min-w-0 items-center gap-2.5 text-left"
            >
              <Avatar person={openConversation.person} />
              <span className="truncate font-black">{openConversation.person.name}</span>
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {openConversation.messages.map((message) => (
              <p key={message.id} className={message.senderId === userId ? "ml-auto max-w-[82%] rounded-2xl rounded-br-md bg-[#7b1e2b] px-3 py-2 text-[15px] text-white" : "max-w-[82%] rounded-2xl rounded-bl-md bg-[#fff3ec] px-3 py-2 text-[15px] dark:bg-[#1c1c1e]"}>
                {message.body}
              </p>
            ))}
          </div>
          <form
            className="mt-4 flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const body = chatDraft.trim();
              if (!body) return;
              void act(async () => {
                await sendMessage(userId, openConversation.id, body);
                setChatDraft("");
              }, "Message sent.");
            }}
          >
            <input aria-label={`Message ${openConversation.person.name}`} value={chatDraft} onChange={(event) => setChatDraft(event.target.value)} placeholder="Write a message..." className="h-11 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-[15px] outline-none dark:bg-[#1c1c1e]" />
            <button type="submit" aria-label="Send message" className="grid h-11 w-11 place-items-center rounded-full bg-[#7b1e2b] text-white"><Send className="h-5 w-5" aria-hidden /></button>
          </form>
        </section>
      )}

      {!selectedPerson && tab === "reports" && data.isAdmin && (
        <section aria-label="Community reports" className="px-4 pt-4">
          <h2 className="text-2xl font-black">Reports</h2>
          <p className="mt-1 text-sm font-bold text-black/55 dark:text-white/55">Admin only. Normal mothers cannot see this list.</p>
          {reportsError && <p className="mt-4 rounded-2xl bg-[#fff3ec] p-3 font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">{reportsError}</p>}
          {!reports && !reportsError && <p className="mt-4 font-bold text-black/55 dark:text-white/55">Loading reports...</p>}
          {reports && reports.length === 0 && <p className="mt-4 font-bold text-black/55 dark:text-white/55">No reports yet.</p>}
          <div className="mt-4 space-y-3">
            {reports?.map((report) => (
              <article key={report.id} className="rounded-2xl border border-black/10 p-3 dark:border-white/15">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-black">{report.postId ? "Post report" : report.commentId ? "Comment report" : "Profile report"}</h3>
                    <p className="text-xs font-bold text-black/55 dark:text-white/55">{timeAgo(report.createdAt)} ago · {report.status}</p>
                  </div>
                  <span className="rounded-full bg-[#fff3ec] px-2.5 py-1 text-xs font-black text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">{report.status}</span>
                </div>
                <p className="mt-3 text-[15px]"><strong>Reason:</strong> {report.reason}</p>
                <p className="mt-2 text-sm"><strong>Reporter:</strong> {report.reporter.name}</p>
                {report.reportedUser && <p className="mt-1 text-sm"><strong>Reported:</strong> {report.reportedUser.name}{report.reportedUserBlocked ? " · blocked from Community" : ""}</p>}
                {(report.postBody || report.commentBody) && (
                  <div className="mt-3 rounded-2xl bg-[#fff3ec] p-3 text-[15px] dark:bg-[#1c1c1e]">
                    {report.postBody || report.commentBody}
                    {report.contentHidden && <p className="mt-2 text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]">Content is hidden from other mothers.</p>}
                  </div>
                )}
                {report.postImageUrl && <img src={report.postImageUrl} alt="Reported post picture" className="mt-3 max-h-80 w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]" />}
                {report.resolutionNote && <p className="mt-2 text-sm"><strong>Admin note:</strong> {report.resolutionNote}</p>}
                {report.status === "open" && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    <button type="button" disabled={busy} onClick={() => void actOnReport(report, "resolve")} className="h-11 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white disabled:opacity-40">Resolve</button>
                    <button type="button" disabled={busy} onClick={() => void actOnReport(report, "dismiss")} className="h-11 rounded-full bg-black/5 text-sm font-extrabold disabled:opacity-40 dark:bg-white/10">Dismiss</button>
                    {(report.postId || report.commentId) && !report.contentHidden && (
                      <button type="button" disabled={busy} onClick={() => void actOnReport(report, "hide_content")} className="flex h-11 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] disabled:opacity-40 dark:text-[#ffd3c0]"><EyeOff className="h-5 w-5" aria-hidden /> Hide content</button>
                    )}
                    {report.reportedUser && !report.reportedUserBlocked && (
                      <button type="button" disabled={busy} onClick={() => { if (window.confirm(`Block ${report.reportedUser?.name} from Community?`)) void actOnReport(report, "block_user"); }} className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold text-[#7b1e2b] disabled:opacity-40 dark:bg-white/10"><Ban className="h-5 w-5" aria-hidden /> Block user</button>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {!selectedPerson && tab === "notifications" && (
        <section aria-label={unreadNotifications ? `Notifications, ${unreadNotifications} unread` : "Notifications"} className="px-4 pt-4">
          <h2 className="text-2xl font-black">Notifications</h2>
          <div className="mt-4 space-y-2.5">
            {data.notifications.length ? data.notifications.map((item) => (
              <div key={item.id} className="flex items-center gap-3 rounded-2xl border border-black/10 p-3 dark:border-white/15">
                {item.actor && (
                  <button
                    type="button"
                    aria-label={`Open ${item.actor.name} profile`}
                    onClick={() => openProfile(item.actor!)}
                  >
                    <Avatar person={item.actor} />
                  </button>
                )}
                <p className="min-w-0 flex-1 text-[15px]">
                  {item.actor ? (
                    <button type="button" onClick={() => openProfile(item.actor!)} className="font-extrabold">
                      {item.actor.name}
                    </button>
                  ) : (
                    <strong>Mamagist</strong>
                  )}{" "}
                  {item.body}
                </p>
                <span className="text-xs font-bold text-[#7b1e2b]">{timeAgo(item.createdAt)}</span>
              </div>
            )) : <p className="font-bold text-black/55 dark:text-white/55">No notifications yet.</p>}
          </div>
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
            const story = data.stories.find((entry) => entry.id === item.id);
            setStoryIndex(undefined);
            if (story) openProfile(story.author);
          }}
        />
      )}
      {viewerPost?.imageUrl && (
        <PictureViewer
          src={viewerPost.imageUrl}
          authorName={viewerPost.author.name}
          caption={viewerPost.body}
          likeCount={viewerPost.likeCount}
          liked={viewerPost.likedByMe}
          commentCount={viewerPost.comments.length}
          onClose={() => setViewerPostId(undefined)}
          onLike={() => void act(() => setLike(userId, viewerPost.id, !viewerPost.likedByMe), viewerPost.likedByMe ? "Like removed." : "Post liked.")}
          onComment={() => {
            setViewerPostId(undefined);
            setSelectedPersonId(undefined);
            setTab(viewerPost.savedByMe && tab === "saved" ? "saved" : "home");
            if (viewerPost.circleId) setSelectedCircleId(viewerPost.circleId);
            setOpenComments((old) => ({ ...old, [viewerPost.id]: true }));
          }}
        />
      )}
      {shareTarget && (
        <ShareSheet
          authorName={shareTarget.author.name}
          circles={data.circles.filter((circle) => circle.joined).map((circle) => ({ id: circle.id, name: circle.name }))}
          friends={friends.map((item) => ({ id: item.person.id, name: item.person.name, avatar: <Avatar person={item.person} size="h-10 w-10 text-xs" /> }))}
          busy={busy}
          onClose={() => setSharePostId(undefined)}
          onShare={(choice) => void sharePost(shareTarget, choice)}
        />
      )}
    </main>
  );
}

function PersonRow({
  person,
  note,
  onOpen,
  children,
}: {
  person: Person;
  note?: string;
  onOpen?: (person: Person) => void;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-2xl border border-black/10 bg-white p-2.5 dark:border-white/15 dark:bg-[#111111]">
      <button
        type="button"
        aria-label={`Open ${person.name} profile`}
        onClick={() => onOpen?.(person)}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
      >
        <Avatar person={person} size="h-12 w-12 text-sm" />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-extrabold">{person.name}</span>
          {note && (
            <span className="block text-xs text-black/55 dark:text-white/55">{note}</span>
          )}
        </span>
      </button>
      {children && <div className="flex shrink-0 gap-2">{children}</div>}
    </div>
  );
}

function MenuButton({
  icon,
  label,
  ariaLabel,
  onClick,
  danger = false,
}: {
  icon: ReactNode;
  label: string;
  ariaLabel?: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button type="button" aria-label={ariaLabel} onClick={onClick} className={`flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold hover:bg-[#fff3ec] dark:hover:bg-white/10 ${danger ? "text-[#7b1e2b]" : ""}`}>
      {icon}
      {label}
    </button>
  );
}
