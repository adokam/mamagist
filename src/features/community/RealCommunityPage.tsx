import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Ban,
  Bell,
  Bookmark,
  Download,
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
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from "react";

import { LogoMark } from "@/components/Logo";

import {
  addComment,
  answerFriendRequest,
  blockUser,
  checkUsernameAvailability,
  claimInviteAttribution,
  completeInviteAttribution,
  createPost,
  createSharedPost,
  createStory,
  deleteComment,
  deletePost,
  editPost,
  hidePost,
  initialsFor,
  joinCircle,
  joinCommunity,
  loadPublicProfile,
  markConversationRead,
  markNotificationsRead,
  removeFriendship,
  removePeopleSuggestion,
  reportContent,
  sendFriendRequest,
  savePublicProfile,
  sendMessage,
  setCloseFriends,
  setDefaultAudience,
  setCommentReaction,
  setFollowing,
  setLike,
  setSavedPost,
  sharedPostMessage,
  startConversation,
  unhidePost,
  uploadCommunityPicture,
  type CommunityComment,
  type CommunityData,
  type CommunityPost,
  type CommunityStory,
  type OwnPublicProfile,
  type Person,
  type InviteCompletion,
  type PublicProfile,
} from "./communityApi";
import { RealCircles } from "./Circles";
import {
  clearPendingInvite,
  homeFeedPosts,
  rankPeopleYouMayKnow,
  readPendingInvite,
  type PeopleSuggestion,
} from "./growth";
import { InviteMotherButton } from "./InviteMother";
import type { CommunityLocation, CommunityLocationPatch } from "./communityNavigation";
import { CommentSheet } from "./CommentThread";
import { NameWithBadge, VerifiedBadge } from "./Identity";
import { UsernameField, type UsernameAvailability } from "./UsernameField";
import {
  normalizeUsername,
  suggestUsername,
  validateDisplayName,
  validateUsername,
} from "./username";
import { FacebookTimestamp, POST_LIST_CLASS, POST_SECTION_CLASS } from "./timestamp";
import { AudienceIcon, AudiencePill, AudienceSelector } from "./AudienceSelector";
import {
  isLimitedAudience,
  PUBLIC_AUDIENCE,
  type AudiencePerson,
  type AudienceSelection,
} from "./audience";
import { ComposerBar, FullCreatePostPage, type CreatePostDraft } from "./CreatePost";
import { PostBodyText } from "./PostBodyText";
import { SafeText } from "./SafeText";
import { CoverPictureButton, ProfilePictureButton } from "./ProfilePictureEditor";
import { buildPhotoAlbums, SocialProfile, type CommunityPhoto } from "./SocialProfile";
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

type Tab = "home" | "friends" | "circles" | "chat" | "saved" | "notifications";

export type CommunityInitialView = "saved";

function CountBadge({ count, label }: { count: number; label: string }) {
  if (!count) return null;
  return (
    <span
      aria-label={`${count} ${label}`}
      className="absolute top-0.5 right-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-black text-white"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

function Avatar({ person, size = "h-10 w-10 text-xs" }: { person: Person; size?: string }) {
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

export function CommunityConsent({
  userId,
  me,
  onJoined,
}: {
  userId: string;
  me: OwnPublicProfile;
  onJoined: () => Promise<void>;
}) {
  const completing = Boolean(me.community_consent_at);
  const [name, setName] = useState(me.display_name ?? "");
  const [username, setUsername] = useState(
    me.username ?? (me.display_name ? suggestUsername(me.display_name) : ""),
  );
  const [usernameTouched, setUsernameTouched] = useState(Boolean(me.username));
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | UsernameAvailability>(
    "idle",
  );
  const [avatarUrl, setAvatarUrl] = useState<string | null>(me.avatar_url);
  const [pictureFile, setPictureFile] = useState<File>();
  const [picturePreview, setPicturePreview] = useState("");
  const [pictureSkipped, setPictureSkipped] = useState(false);
  const [bio, setBio] = useState(me.bio ?? "");
  const [location, setLocation] = useState(me.location ?? "");
  const [bioSkipped, setBioSkipped] = useState(false);
  const [locationSkipped, setLocationSkipped] = useState(false);
  const [agreed, setAgreed] = useState(completing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pictureInput = useRef<HTMLInputElement>(null);
  const [pendingInvite] = useState(() => readPendingInvite());

  useEffect(() => {
    if (!pictureFile) {
      setPicturePreview("");
      return;
    }
    const url = URL.createObjectURL(pictureFile);
    setPicturePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [pictureFile]);

  const nameError = name ? validateDisplayName(name) : null;
  const usernameError = username ? validateUsername(username) : null;
  const canJoin =
    agreed &&
    !busy &&
    !nameError &&
    Boolean(name.trim()) &&
    !usernameError &&
    Boolean(username) &&
    usernameStatus !== "checking" &&
    usernameStatus !== "taken" &&
    usernameStatus !== "reserved" &&
    usernameStatus !== "invalid";

  return (
    <main className="min-h-screen bg-white px-4 pt-8 pb-10 text-black dark:bg-black dark:text-white">
      <LogoMark className="h-11 w-11" />
      <h1 className="mt-3 text-3xl font-black">
        {completing ? "Finish your Community profile" : "Join Mamagist Community"}
      </h1>
      {completing && (
        <p className="mt-2 text-[15px] leading-relaxed text-black/70 dark:text-white/75">
          Choose your username to continue. Your posts, friends, chats, profile picture, bio and
          location will stay as they are unless you change them here.
        </p>
      )}
      {pendingInvite && !completing && (
        <div className="mt-4 rounded-3xl border border-[#7b1e2b]/20 bg-white p-4 text-[15px] leading-relaxed dark:border-white/15 dark:bg-[#171717]">
          <p className="font-extrabold">You came from an invite link.</p>
          <p className="mt-1 text-black/65 dark:text-white/70">
            After you join Community, we will show @{pendingInvite.username} so you can add her as a
            friend{pendingInvite.circleSlug ? " and open her circle" : ""}. She will get a
            notification that her friend joined.
          </p>
        </div>
      )}
      <div className="mt-4 rounded-3xl bg-[#fff3ec] p-4 text-[15px] leading-relaxed dark:bg-[#2b1116]">
        <p className="font-bold">Community is public to signed-in mothers who join.</p>
        <p className="mt-2">
          Your name, username, verified badge if Mamagist gives you one, profile picture, cover
          photo, posts, life events you choose to share, profile and cover picture update posts,
          stories, comments and any bio or location you choose to add can be seen by other joined
          mothers. Community pictures can be opened by anyone who has the picture link.
        </p>
        <p className="mt-2">
          Your pregnancy week, stage, dates, state from your private details, Debby chats and health
          information are not shown in Community.
        </p>
      </div>

      <div className="mt-6 space-y-5">
        <div>
          <label htmlFor="community-display-name" className="text-sm font-extrabold">
            Name other mothers will see
          </label>
          <input
            id="community-display-name"
            value={name}
            onChange={(event) => {
              const nextName = event.target.value;
              setName(nextName);
              if (!usernameTouched) setUsername(suggestUsername(nextName));
            }}
            placeholder="Your real name"
            className="mt-2 h-12 w-full rounded-2xl border border-black/15 px-4 text-base outline-none focus:border-[#7b1e2b] dark:border-white/20 dark:bg-[#111111]"
          />
          <p className="mt-1.5 text-sm text-black/60 dark:text-white/65">
            Other mothers can have the same name. Your username is yours alone.
          </p>
          {nameError && (
            <p role="alert" className="mt-1.5 text-sm font-bold text-[#7b1e2b]">
              {nameError}
            </p>
          )}
        </div>

        <UsernameField
          id="community-username"
          value={username}
          currentUsername={me.username}
          checkAvailability={checkUsernameAvailability}
          onStatusChange={setUsernameStatus}
          onChange={(value) => {
            setUsernameTouched(true);
            setUsername(normalizeUsername(value));
          }}
          helper="We suggested one from your name. You can use your nickname instead."
        />

        <section
          aria-labelledby="community-picture-heading"
          className="rounded-3xl border border-black/10 p-4 dark:border-white/15"
        >
          <h2 id="community-picture-heading" className="text-sm font-extrabold">
            Profile picture
          </h2>
          <div className="mt-3 flex items-center gap-4">
            <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-[#fff3ec] text-lg font-black text-[#7b1e2b]">
              {picturePreview || avatarUrl ? (
                <img
                  src={picturePreview || avatarUrl || ""}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                initialsFor(name || "Mamagist mother")
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-relaxed text-black/65 dark:text-white/70">
                {avatarUrl && !pictureFile
                  ? "Your current picture will stay."
                  : pictureFile
                    ? "This picture will be added when you join."
                    : "Add a picture so mothers can know you."}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => pictureInput.current?.click()}
                  className="h-11 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white"
                >
                  {avatarUrl || pictureFile ? "Change picture" : "Add picture"}
                </button>
                {!avatarUrl && !pictureFile && !pictureSkipped && (
                  <button
                    type="button"
                    onClick={() => setPictureSkipped(true)}
                    className="h-11 rounded-full border border-black/15 px-4 text-sm font-extrabold dark:border-white/20"
                  >
                    Skip picture
                  </button>
                )}
                {(avatarUrl || pictureFile) && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl(null);
                      setPictureFile(undefined);
                      setPictureSkipped(true);
                    }}
                    className="h-11 rounded-full border border-black/15 px-4 text-sm font-extrabold dark:border-white/20"
                  >
                    Remove
                  </button>
                )}
              </div>
              {pictureSkipped && !avatarUrl && !pictureFile && (
                <p className="mt-2 text-sm font-bold text-black/60 dark:text-white/65">
                  No problem. You can add a picture later.
                </p>
              )}
            </div>
          </div>
          <input
            ref={pictureInput}
            type="file"
            accept="image/*"
            aria-label="Choose profile picture"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              setPictureFile(file);
              setPictureSkipped(false);
            }}
          />
        </section>

        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="community-bio" className="text-sm font-extrabold">
              Short bio{" "}
              <span className="font-bold text-black/55 dark:text-white/60">(optional)</span>
            </label>
            {!bioSkipped && (
              <button
                type="button"
                onClick={() => {
                  setBio("");
                  setBioSkipped(true);
                }}
                className="text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffb59d]"
              >
                Skip bio
              </button>
            )}
          </div>
          <textarea
            id="community-bio"
            value={bio}
            maxLength={160}
            onChange={(event) => {
              setBio(event.target.value);
              setBioSkipped(false);
            }}
            placeholder="A short line about you"
            className="mt-2 min-h-20 w-full rounded-2xl border border-black/15 px-4 py-3 text-base outline-none focus:border-[#7b1e2b] dark:border-white/20 dark:bg-[#111111]"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="community-location" className="text-sm font-extrabold">
              Location{" "}
              <span className="font-bold text-black/55 dark:text-white/60">(optional)</span>
            </label>
            {!locationSkipped && (
              <button
                type="button"
                onClick={() => {
                  setLocation("");
                  setLocationSkipped(true);
                }}
                className="text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffb59d]"
              >
                Skip location
              </button>
            )}
          </div>
          <input
            id="community-location"
            value={location}
            maxLength={80}
            onChange={(event) => {
              setLocation(event.target.value);
              setLocationSkipped(false);
            }}
            placeholder="For example, Abuja"
            className="mt-2 h-12 w-full rounded-2xl border border-black/15 px-4 text-base outline-none focus:border-[#7b1e2b] dark:border-white/20 dark:bg-[#111111]"
          />
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-3xl bg-[#fff3ec] p-4 dark:bg-[#2b1116]">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
            className="mt-1 h-5 w-5 accent-[#7b1e2b]"
          />
          <span className="text-[15px] leading-relaxed">
            I agree to the Community rules and privacy notice above. I will not pretend to be
            Mamagist, Debby or another mother.
          </span>
        </label>
      </div>

      {error && (
        <p role="alert" className="mt-4 font-bold text-[#7b1e2b]">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={!canJoin}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            if (pendingInvite && !completing) {
              const claim = await claimInviteAttribution(
                pendingInvite.username,
                pendingInvite.circleSlug,
              ).catch(() => "not-ready");
              if (["already-joined", "self", "invalid"].includes(claim)) clearPendingInvite();
            }
            await joinCommunity(userId, {
              displayName: name.trim(),
              username: normalizeUsername(username),
              avatarUrl,
              bio: bio.trim() || null,
              location: location.trim() || null,
            });
            if (pictureFile) {
              try {
                const uploadedUrl = await uploadCommunityPicture(userId, pictureFile, "avatar");
                await savePublicProfile(userId, { avatar_url: uploadedUrl });
              } catch {
                setError(
                  "You have joined Community, but your picture did not upload. You can add it later from Profile.",
                );
                await onJoined();
                return;
              }
            }
            await onJoined();
          } catch (joinError) {
            setError(
              joinError instanceof Error && joinError.message
                ? joinError.message
                : "Could not join yet. Please try again.",
            );
          } finally {
            setBusy(false);
          }
        }}
        className="mt-5 h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
      >
        {busy ? "Saving..." : completing ? "Save and continue" : "Join Community"}
      </button>
    </main>
  );
}

export function RealCommunityPage({
  userId,
  data,
  reload,
  initialView,
  location,
  onLocationChange,
}: {
  userId: string;
  data: CommunityData;
  reload: () => Promise<void>;
  initialView?: CommunityInitialView | undefined;
  location?: CommunityLocation | undefined;
  onLocationChange?: (patch: CommunityLocationPatch, replace?: boolean) => void;
}) {
  const navigate = useNavigate();
  const [tab, setTabState] = useState<Tab>(
    location?.tab ?? (initialView === "saved" ? "saved" : "home"),
  );
  const [notice, setNotice] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerLifeEvent, setComposerLifeEvent] = useState(false);
  const [composerFile, setComposerFile] = useState<File>();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [composerCircleId, setComposerCircleId] = useState<string | null>(null);
  const [commentPostId, setCommentPostId] = useState<string>();
  const [menuPostId, setMenuPostId] = useState<string>();
  const [viewerPostId, setViewerPostId] = useState<string>();
  const [storyIndex, setStoryIndex] = useState<number>();
  const [sharePostId, setSharePostId] = useState<string>();
  const [editingPostId, setEditingPostId] = useState<string>();
  const [editDraft, setEditDraft] = useState("");
  const [editAudience, setEditAudience] = useState<AudienceSelection>(PUBLIC_AUDIENCE);
  const [editAudienceOpen, setEditAudienceOpen] = useState(false);
  const [changeAudiencePostId, setChangeAudiencePostId] = useState<string>();
  const [selectedPersonId, setSelectedPersonIdState] = useState<string | undefined>(
    location?.person,
  );
  const [selectedProfile, setSelectedProfile] = useState<PublicProfile | null>();
  const [openConversationId, setOpenConversationIdState] = useState<string | undefined>(
    location?.chat,
  );
  const [innerMenuPostId, setInnerMenuPostId] = useState<string>();
  const [chatDraft, setChatDraft] = useState("");
  const [peopleSearch, setPeopleSearch] = useState("");
  const [locallyRemovedSuggestions, setLocallyRemovedSuggestions] = useState<string[]>([]);
  const [inviteCompletion, setInviteCompletion] = useState<InviteCompletion | null>(null);
  const inviteCheckedRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const postInput = useRef<HTMLInputElement>(null);
  const storyInput = useRef<HTMLInputElement>(null);
  const locationChangeRef = useRef(onLocationChange);
  locationChangeRef.current = onLocationChange;
  function changeLocation(patch: CommunityLocationPatch, replace = false) {
    locationChangeRef.current?.(patch, replace);
  }
  function setTab(next: Tab) {
    setTabState(next);
    setSelectedPersonIdState(undefined);
    setSelectedProfile(undefined);
    setOpenConversationIdState(undefined);
    changeLocation({
      tab: next,
      person: undefined,
      chat: undefined,
      circle: undefined,
      circleTab: undefined,
      circles: next === "circles" ? (location?.circles ?? "yours") : undefined,
    });
  }
  function setSelectedPersonId(next: string | undefined) {
    setSelectedPersonIdState(next);
    if (!next) setSelectedProfile(undefined);
    changeLocation({ person: next });
  }
  function setOpenConversationId(next: string | undefined) {
    setOpenConversationIdState(next);
    changeLocation({ tab: "chat", chat: next, person: undefined });
  }
  const me: Person = {
    id: userId,
    name: data.me.display_name || "Mamagist mother",
    username: data.me.username,
    isVerified: data.me.is_verified,
    avatarUrl: data.me.avatar_url,
    initials: initialsFor(data.me.display_name || "Mamagist mother"),
  };
  const unreadNotifications = data.notifications.filter((item) => !item.readAt).length;
  const unreadChats = data.conversations.reduce((sum, item) => sum + item.unreadCount, 0);
  const incoming = data.friendships.filter(
    (item) => item.status === "pending" && item.addresseeId === userId,
  );
  const friends = data.friendships.filter((item) => item.status === "accepted");
  const audienceFriends: AudiencePerson[] = friends.map((item) => ({
    id: item.person.id,
    name: item.person.name,
    username: item.person.username ?? null,
    avatarUrl: item.person.avatarUrl,
    initials: item.person.initials,
  }));
  const closeFriendIds = data.closeFriendIds ?? [];
  const defaultAudience = data.defaultAudience ?? PUBLIC_AUDIENCE;
  const selectionForPost = (post: CommunityPost): AudienceSelection => ({
    audience: post.audience ?? "public",
    includeIds: post.audienceIncludeIds ?? [],
    excludeIds: post.audienceExcludeIds ?? [],
  });
  const postIsLimited = (post: CommunityPost) => {
    const root = post.sharedOriginal ?? post;
    return Boolean(root.circleId) || isLimitedAudience(selectionForPost(root));
  };
  async function changeCloseFriends(ids: string[]) {
    await setCloseFriends(ids);
    await reload();
  }
  const hiddenPostIds = new Set(data.hiddenPostIds);
  const visiblePosts =
    tab === "saved" ? data.posts.filter((post) => post.savedByMe) : homeFeedPosts(data);
  const suggestions = rankPeopleYouMayKnow(data, [
    ...(data.removedSuggestionIds ?? []),
    ...locallyRemovedSuggestions,
  ]);
  const openConversation = data.conversations.find((item) => item.id === openConversationId);
  const selectedPerson = data.allPeople.find((person) => person.id === selectedPersonId);
  const selectedRelationship = data.friendships.find((item) => item.person.id === selectedPersonId);
  const selectedPosts = selectedPerson
    ? data.posts.filter(
        (post) =>
          post.userId === selectedPerson.id &&
          post.circleId === null &&
          !hiddenPostIds.has(post.id),
      )
    : [];
  const selectedPhotoAlbums = selectedPerson
    ? buildPhotoAlbums({
        posts: selectedPosts,
        stories: data.stories.filter((story) => story.userId === selectedPerson.id),
        avatarUrl: selectedProfile?.avatar_url ?? selectedPerson.avatarUrl,
        coverUrl: selectedProfile?.cover_url ?? selectedPerson.coverUrl,
        authorName: selectedPerson.name,
        own: selectedPerson.id === userId,
      })
    : [];
  const allKnownPosts = [...data.posts, ...(data.sharedOriginals ?? [])];
  const viewerPost = allKnownPosts.find((post) => post.id === viewerPostId);
  const commentPost = allKnownPosts.find((post) => post.id === commentPostId);
  const shareTarget = allKnownPosts.find((post) => post.id === sharePostId);
  const ownStories = data.stories.filter((story) => story.userId === userId);
  const otherStories = data.stories.filter((story) => story.userId !== userId);
  const storyItems: StoryViewerItem[] = [...ownStories, ...otherStories].map((story) => ({
    id: story.id,
    authorName: story.author.name,
    authorVerified: story.author.isVerified,
    imageUrl: story.imageUrl,
    avatarUrl: story.author.avatarUrl,
    initials: story.author.initials,
    caption: story.caption,
    createdAt: story.createdAt,
    own: story.userId === userId,
  }));
  useCommunityBackClose(Boolean(menuPostId), () => setMenuPostId(undefined));
  useCommunityBackClose(Boolean(innerMenuPostId), () => setInnerMenuPostId(undefined));
  useCommunityBackClose(!onLocationChange && Boolean(selectedPersonId), () =>
    setSelectedPersonIdState(undefined),
  );
  useCommunityBackClose(!onLocationChange && Boolean(openConversationId), () =>
    setOpenConversationIdState(undefined),
  );
  useEffect(() => {
    if (!location) return;
    setTabState(location.tab);
    setSelectedPersonIdState(location.person);
    setOpenConversationIdState(location.chat);
  }, [location?.chat, location?.person, location?.tab]);
  useEffect(() => {
    if (!selectedPersonId) {
      setSelectedProfile(undefined);
      return;
    }
    let live = true;
    setSelectedProfile(undefined);
    void loadPublicProfile(selectedPersonId)
      .then((profile) => live && setSelectedProfile(profile))
      .catch(() => live && setSelectedProfile(null));
    return () => {
      live = false;
    };
  }, [selectedPersonId]);
  useEffect(() => {
    if (tab === "notifications" && unreadNotifications > 0) {
      void markNotificationsRead(userId)
        .then(reload)
        .catch(() => undefined);
    }
  }, [reload, tab, unreadNotifications, userId]);
  useEffect(() => {
    if (location?.person && !data.allPeople.some((person) => person.id === location.person)) {
      setSelectedPersonIdState(undefined);
      changeLocation({ person: undefined }, true);
    }
    if (
      location?.chat &&
      !data.conversations.some((conversation) => conversation.id === location.chat)
    ) {
      setOpenConversationIdState(undefined);
      changeLocation({ tab: "chat", chat: undefined }, true);
      setNotice("That chat is not available. Choose another chat.");
    }
    // changeLocation reads the latest callback through a ref.
  }, [data.allPeople, data.conversations, location?.chat, location?.person]);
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

  async function savePhoto(url: string, authorName: string) {
    try {
      await savePhotoToPhone(url, authorName);
      setNotice("Photo saved to your phone.");
    } catch {
      setNotice("Photo could not be saved. Try again.");
    }
  }

  function ownPhotoActions(photo: CommunityPhoto) {
    if (!photo.own) return [];
    return [
      {
        label: "Make Profile Picture",
        onClick: async () => {
          if (photo.currentAvatar) {
            setNotice("This is already your profile picture.");
            return false;
          }
          return act(async () => {
            await savePublicProfile(userId, { avatar_url: photo.url });
            await createPost(userId, "", photo.url, null, {
              kind: "profile_picture",
              audience: defaultAudience,
            });
          }, "Profile picture updated.");
        },
      },
      {
        label: "Make cover photo",
        onClick: async () => {
          if (photo.currentCover) {
            setNotice("This is already your cover photo.");
            return false;
          }
          return act(async () => {
            await savePublicProfile(userId, { cover_url: photo.url });
            await createPost(userId, "", photo.url, null, {
              kind: "cover_photo",
              audience: defaultAudience,
            });
          }, "Cover photo updated.");
        },
      },
      {
        label: "Delete",
        danger: true,
        onClick: async () => {
          if (!window.confirm("Delete this picture for good?")) return false;
          return act(async () => {
            if (photo.currentAvatar) await savePublicProfile(userId, { avatar_url: null });
            if (photo.currentCover) await savePublicProfile(userId, { cover_url: null });
            if (photo.postId) await deletePost(photo.postId);
          }, "Picture deleted.");
        },
      },
    ];
  }

  function openCircle(circleId: string) {
    const circle = data.circles.find((item) => item.id === circleId);
    if (!circle) return;
    setTabState("circles");
    setSelectedPersonIdState(undefined);
    setSelectedProfile(undefined);
    setOpenConversationIdState(undefined);
    changeLocation({
      tab: "circles",
      circles: circle.joined ? "yours" : "discover",
      circle: circle.slug,
      circleTab: undefined,
      person: undefined,
      chat: undefined,
    });
  }

  async function removeSuggestion(person: Person) {
    setLocallyRemovedSuggestions((old) => [...new Set([...old, person.id])]);
    try {
      await removePeopleSuggestion(userId, person.id);
      setNotice(`${person.name} removed from suggestions. She is not blocked.`);
      await reload();
    } catch {
      setNotice(
        `${person.name} removed for now. The database update is needed to keep her removed after refresh.`,
      );
    }
  }

  function suggestionActions(suggestion: PeopleSuggestion, compact = false) {
    const person = suggestion.person;
    const following = data.followingIds.includes(person.id);
    return (
      <>
        <button
          type="button"
          aria-label={`Add friend ${person.name}`}
          onClick={() =>
            void act(
              () => sendFriendRequest(userId, person.id),
              `Friend request sent to ${person.name}.`,
            )
          }
          className={`flex h-10 items-center gap-1.5 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white ${compact ? "w-full justify-center" : ""}`}
        >
          <UserPlus className="h-5 w-5" aria-hidden /> Add friend
        </button>
        <button
          type="button"
          aria-label={`${following ? "Unfollow" : "Follow"} ${person.name}`}
          onClick={() =>
            void act(
              () => setFollowing(userId, person.id, !following),
              following ? `You unfollowed ${person.name}.` : `You now follow ${person.name}.`,
            )
          }
          className={`h-10 rounded-xl bg-black/5 px-3 text-sm font-extrabold dark:bg-white/10 ${compact ? "w-full" : ""}`}
        >
          {following ? "Following" : "Follow"}
        </button>
        <button
          type="button"
          aria-label={`Remove suggestion ${person.name}`}
          title="Remove suggestion"
          onClick={() => void removeSuggestion(person)}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-black/5 dark:bg-white/10 ${compact ? "absolute top-2 right-2" : ""}`}
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </>
    );
  }

  function peopleYouMayKnowSection(compact = false) {
    const shown = compact ? suggestions.slice(0, 8) : suggestions;
    return (
      <section aria-label="People you may know" className={compact ? "px-4 pt-5" : ""}>
        <div className="flex items-end justify-between gap-3">
          <h2 className="text-[22px] leading-none font-black">People you may know</h2>
          {compact && suggestions.length > 0 && (
            <button
              type="button"
              onClick={() => setTab("friends")}
              className="text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
            >
              See all
            </button>
          )}
        </div>
        {shown.length ? (
          compact ? (
            <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {shown.map((suggestion) => (
                <article
                  key={suggestion.person.id}
                  className="relative w-[168px] shrink-0 rounded-3xl border border-black/10 bg-white p-3 text-center dark:border-white/15 dark:bg-[#111111]"
                >
                  <button
                    type="button"
                    aria-label={`Open ${suggestion.person.name} profile`}
                    onClick={() => openProfile(suggestion.person)}
                    className="w-full"
                  >
                    <span className="flex justify-center">
                      <Avatar person={suggestion.person} size="h-16 w-16 text-lg" />
                    </span>
                    <span className="mt-2 block truncate text-[15px] font-extrabold">
                      <NameWithBadge
                        name={suggestion.person.name}
                        isVerified={suggestion.person.isVerified}
                      />
                    </span>
                    {suggestion.person.username && (
                      <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
                        @{suggestion.person.username}
                      </span>
                    )}
                    <span className="mt-1 block min-h-8 text-xs leading-snug text-black/55 dark:text-white/60">
                      {suggestion.reason}
                    </span>
                  </button>
                  <div className="mt-2 grid gap-2">{suggestionActions(suggestion, true)}</div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {shown.map((suggestion) => (
                <PersonRow
                  key={suggestion.person.id}
                  person={suggestion.person}
                  note={suggestion.reason}
                  onOpen={openProfile}
                >
                  {suggestionActions(suggestion)}
                </PersonRow>
              ))}
            </div>
          )
        ) : (
          <div className="mt-3 rounded-3xl bg-[#fff3ec] p-4 dark:bg-[#2b1116]">
            <p className="font-bold">No new people to show yet.</p>
            <p className="mt-1 text-sm text-black/65 dark:text-white/70">
              Invite one mother friend. When she joins, she can find you here.
            </p>
            <div className="mt-3">
              <InviteMotherButton username={data.me.username} onNotice={setNotice} />
            </div>
          </div>
        )}
      </section>
    );
  }

  function openProfile(person: Person) {
    setMenuPostId(undefined);
    setSelectedPersonId(person.id);
  }

  function openStory(story: CommunityStory) {
    const index = storyItems.findIndex((item) => item.id === story.id);
    setStoryIndex(index >= 0 ? index : 0);
  }

  function showConversation(id: string) {
    setTabState("chat");
    setSelectedPersonIdState(undefined);
    setOpenConversationId(id);
    void markConversationRead(userId, id)
      .then(reload)
      .catch(() => undefined);
  }

  function choosePostPicture(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setComposerFile(file);
    setComposerLifeEvent(false);
    setComposerOpen(true);
  }

  function openComposer(lifeEvent = false, circleId: string | null = null) {
    setComposerCircleId(circleId);
    setComposerFile(undefined);
    setComposerLifeEvent(lifeEvent);
    setComposerOpen(true);
  }

  function openPhotoComposer(circleId: string | null = null) {
    setComposerCircleId(circleId);
    postInput.current?.click();
  }

  async function publish(draft: CreatePostDraft) {
    return act(
      async () => {
        const imageUrl = draft.file
          ? await uploadCommunityPicture(userId, draft.file, "post")
          : null;
        await createPost(userId, draft.text, imageUrl, composerCircleId, {
          kind: draft.lifeEvent ? "life_event" : "post",
          lifeEvent: draft.lifeEvent,
          ...(composerCircleId ? {} : { audience: draft.audience }),
        });
        if (!composerCircleId && draft.audience.setDefault) {
          await setDefaultAudience(draft.audience);
        }
        setComposerFile(undefined);
      },
      composerCircleId
        ? "Your post is live in the circle."
        : draft.lifeEvent
          ? "Your life event is live in Community."
          : "Your post is live in Community.",
    );
  }

  async function sharePost(post: CommunityPost, choice: ShareChoice) {
    setMenuPostId(undefined);
    if (postIsLimited(post) && (choice.kind === "friend" || choice.kind === "outside")) {
      setNotice(
        "This post has a limited audience. Sending it to a friend or outside Mamagist would widen who can see it, so that choice is off. Share it to feed or to a circle and it keeps the same audience.",
      );
      return;
    }
    if (choice.kind === "outside") {
      const text = sharedPostMessage(post) || "See this post on Mamagist Community";
      try {
        if (navigator.share)
          await navigator.share({ title: "Mamagist Community", text, url: window.location.href });
        else await navigator.clipboard.writeText(`${text}\n${window.location.href}`);
        setNotice("Post is ready to share outside Mamagist.");
        setSharePostId(undefined);
      } catch {
        setNotice("Sharing was cancelled.");
      }
      return;
    }
    const ok = await act(
      async () => {
        if (choice.kind === "feed") {
          await createSharedPost(userId, post, null);
        } else if (choice.kind === "circle") {
          await createSharedPost(userId, post, choice.id);
        } else {
          const conversationId = await startConversation(choice.id);
          await sendMessage(userId, conversationId, sharedPostMessage(post));
        }
      },
      choice.kind === "feed"
        ? "Post shared to your feed."
        : choice.kind === "circle"
          ? `Post shared to ${choice.name}.`
          : `Post sent to ${choice.name}.`,
    );
    if (ok) setSharePostId(undefined);
  }

  function postCard(post: CommunityPost) {
    const own = post.userId === userId;
    return (
      <article key={post.id} className={POST_SECTION_CLASS}>
        <div className="flex items-center gap-3 px-4">
          <button
            type="button"
            aria-label={`Open ${post.author.name} profile`}
            onClick={() => openProfile(post.author)}
            className="flex min-w-0 flex-1 items-center gap-3 text-left"
          >
            <Avatar person={post.author} />
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-extrabold">
                <NameWithBadge name={post.author.name} isVerified={post.author.isVerified} />
                {post.kind === "profile_picture" && (
                  <span className="font-semibold"> updated profile picture</span>
                )}
                {post.kind === "cover_photo" && (
                  <span className="font-semibold"> updated cover photo</span>
                )}
                {post.kind === "life_event" && post.lifeEvent && (
                  <span className="font-semibold"> · Life event: {post.lifeEvent}</span>
                )}
              </span>
              <span className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
                <FacebookTimestamp iso={post.createdAt} />
                <span aria-hidden>·</span>
                <AudienceIcon audience={post.circleId ? "circle" : (post.audience ?? "public")} />
              </span>
            </span>
          </button>
          {!own && !data.followingIds.includes(post.userId) && (
            <button
              type="button"
              aria-label={`Follow ${post.author.name}`}
              onClick={() =>
                void act(
                  () => setFollowing(userId, post.userId, true),
                  `You now follow ${post.author.name}.`,
                )
              }
              className="shrink-0 text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
            >
              · Follow
            </button>
          )}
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
        {post.circleId &&
          (() => {
            const circle = data.circles.find((item) => item.id === post.circleId);
            return circle ? (
              <div className="mt-1 px-4 pl-[68px]">
                <button
                  type="button"
                  aria-label={`Open ${circle.name} circle`}
                  onClick={() => openCircle(circle.id)}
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
            <MenuButton
              icon={<Bookmark className="h-5 w-5" />}
              label={post.savedByMe ? "Remove from Saved" : "Save post"}
              onClick={() =>
                void act(
                  () => setSavedPost(userId, post.id, !post.savedByMe),
                  post.savedByMe
                    ? "Removed from Saved."
                    : "Saved. Find it in Saved posts on your Profile.",
                ).then(() => setMenuPostId(undefined))
              }
            />
            {(post.imageUrl || post.sharedOriginal?.imageUrl) && (
              <MenuButton
                icon={<Download className="h-5 w-5" />}
                label="Save photo to phone"
                onClick={() => {
                  setMenuPostId(undefined);
                  void savePhoto(
                    (post.imageUrl ?? post.sharedOriginal?.imageUrl)!,
                    post.sharedOriginal?.author.name ?? post.author.name,
                  );
                }}
              />
            )}
            <MenuButton
              icon={<Share2 className="h-5 w-5" />}
              label="Share"
              ariaLabel="Share post"
              onClick={() => {
                setMenuPostId(undefined);
                setSharePostId(post.id);
              }}
            />
            {!own && (
              <>
                <MenuButton
                  icon={
                    hiddenPostIds.has(post.id) ? (
                      <Eye className="h-5 w-5" />
                    ) : (
                      <EyeOff className="h-5 w-5" />
                    )
                  }
                  label={hiddenPostIds.has(post.id) ? "Unhide this post" : "Hide this post"}
                  onClick={() => {
                    void act(
                      () =>
                        hiddenPostIds.has(post.id)
                          ? unhidePost(userId, post.id)
                          : hidePost(userId, post.id),
                      hiddenPostIds.has(post.id)
                        ? "Post is back in your feed."
                        : "Post hidden from your feed.",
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
                        () =>
                          reportContent(userId, {
                            postId: post.id,
                            reportedUserId: post.userId,
                            reason,
                          }),
                        "Report sent. Thank you.",
                      );
                    }
                    setMenuPostId(undefined);
                  }}
                />
                <MenuButton
                  icon={<Flag className="h-5 w-5" />}
                  label="Report impersonation"
                  onClick={() => {
                    void act(
                      () =>
                        reportContent(userId, {
                          postId: post.id,
                          reportedUserId: post.userId,
                          reason: "Impersonation",
                        }),
                      "Impersonation report sent. Thank you.",
                    );
                    setMenuPostId(undefined);
                  }}
                />
                <MenuButton
                  icon={<Ban className="h-5 w-5" />}
                  label={`Block ${post.author.name}`}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Block ${post.author.name}? You will not see each other in Community.`,
                      )
                    ) {
                      void act(
                        () => blockUser(userId, post.userId),
                        `${post.author.name} is blocked.`,
                      );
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
                    setEditAudience(selectionForPost(post));
                    setMenuPostId(undefined);
                  }}
                />
                {!post.circleId && (
                  <MenuButton
                    icon={<Users className="h-5 w-5" />}
                    label="Change audience"
                    onClick={() => {
                      setChangeAudiencePostId(post.id);
                      setMenuPostId(undefined);
                    }}
                  />
                )}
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
                disabled={
                  busy ||
                  (!editDraft.trim() &&
                    !post.imageUrl &&
                    !post.sharedFromPostId &&
                    !post.sharedOriginalUnavailable)
                }
                onClick={() =>
                  void act(async () => {
                    await editPost(post.id, editDraft, post.circleId ? undefined : editAudience);
                    if (!post.circleId && editAudience.setDefault) {
                      await setDefaultAudience(editAudience);
                    }
                  }, "Post updated.").then((ok) => {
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
          post.body && (
            <p className="mt-2 px-4 text-[15px] leading-relaxed break-words whitespace-pre-wrap">
              <PostBodyText key={post.id} text={post.body} />
            </p>
          )
        )}
        {post.imageUrl && (
          <PostImage
            edgeToEdge
            src={post.imageUrl}
            alt="Community post picture"
            authorName={post.author.name}
            onOpen={() => setViewerPostId(post.id)}
          />
        )}
        {(post.sharedFromPostId || post.sharedOriginalUnavailable) && (
          <div className="mx-4 mt-3 overflow-hidden rounded-2xl border border-black/15 dark:border-white/20">
            {post.sharedOriginal ? (
              <>
                <div className="flex items-center gap-3 px-3 pt-3">
                  <button
                    type="button"
                    aria-label={`Open ${post.sharedOriginal.author.name} profile`}
                    onClick={() => openProfile(post.sharedOriginal!.author)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <Avatar person={post.sharedOriginal.author} />
                    <span className="min-w-0">
                      <span className="block truncate text-[15px] font-extrabold">
                        <NameWithBadge
                          name={post.sharedOriginal.author.name}
                          isVerified={post.sharedOriginal.author.isVerified}
                        />
                      </span>
                      {post.sharedOriginal.author.username && (
                        <span className="block truncate text-xs font-bold text-black/55 dark:text-white/55">
                          @{post.sharedOriginal.author.username}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
                        <FacebookTimestamp iso={post.sharedOriginal.createdAt} />
                        <span aria-hidden>·</span>
                        <AudienceIcon
                          audience={
                            post.sharedOriginal.circleId
                              ? "circle"
                              : (post.sharedOriginal.audience ?? "public")
                          }
                        />
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`More options for original post by ${post.sharedOriginal.author.name}`}
                    aria-expanded={innerMenuPostId === post.id}
                    onClick={() =>
                      setInnerMenuPostId(innerMenuPostId === post.id ? undefined : post.id)
                    }
                    className="grid h-10 w-10 place-items-center"
                  >
                    <MoreHorizontal className="h-6 w-6" aria-hidden />
                  </button>
                </div>
                {innerMenuPostId === post.id && (
                  <div className="mx-3 mt-2 overflow-hidden rounded-2xl border border-black/10 dark:border-white/15">
                    <MenuButton
                      icon={<MessageCircle className="h-5 w-5" />}
                      label="View original post"
                      onClick={() => {
                        setInnerMenuPostId(undefined);
                        setCommentPostId(post.sharedOriginal!.id);
                      }}
                    />
                    {post.sharedOriginal.imageUrl && (
                      <MenuButton
                        icon={<Download className="h-5 w-5" />}
                        label="Save photo to phone"
                        onClick={() => {
                          setInnerMenuPostId(undefined);
                          void savePhoto(
                            post.sharedOriginal!.imageUrl!,
                            post.sharedOriginal!.author.name,
                          );
                        }}
                      />
                    )}
                    {post.sharedOriginal.userId !== userId && (
                      <>
                        <MenuButton
                          icon={<EyeOff className="h-5 w-5" />}
                          label="Hide original post"
                          onClick={() => {
                            setInnerMenuPostId(undefined);
                            void act(
                              () => hidePost(userId, post.sharedOriginal!.id),
                              "Original post hidden from your feed.",
                            );
                          }}
                        />
                        <MenuButton
                          icon={<Flag className="h-5 w-5" />}
                          label="Report original post"
                          onClick={() => {
                            const reason = window.prompt(
                              "Why are you reporting this original post?",
                            );
                            setInnerMenuPostId(undefined);
                            if (reason?.trim()) {
                              void act(
                                () =>
                                  reportContent(userId, {
                                    postId: post.sharedOriginal!.id,
                                    reportedUserId: post.sharedOriginal!.userId,
                                    reason,
                                  }),
                                "Report sent. Thank you.",
                              );
                            }
                          }}
                        />
                        <MenuButton
                          icon={<Flag className="h-5 w-5" />}
                          label="Report impersonation"
                          onClick={() => {
                            setInnerMenuPostId(undefined);
                            void act(
                              () =>
                                reportContent(userId, {
                                  postId: post.sharedOriginal!.id,
                                  reportedUserId: post.sharedOriginal!.userId,
                                  reason: "Impersonation",
                                }),
                              "Impersonation report sent. Thank you.",
                            );
                          }}
                        />
                        <MenuButton
                          icon={<Ban className="h-5 w-5" />}
                          label={`Block ${post.sharedOriginal.author.name}`}
                          onClick={() => {
                            setInnerMenuPostId(undefined);
                            if (
                              window.confirm(
                                `Block ${post.sharedOriginal!.author.name}? You will not see each other in Community.`,
                              )
                            ) {
                              void act(
                                () => blockUser(userId, post.sharedOriginal!.userId),
                                `${post.sharedOriginal!.author.name} is blocked.`,
                              );
                            }
                          }}
                        />
                      </>
                    )}
                  </div>
                )}
                {post.sharedOriginal.body && (
                  <p className="px-3 pt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap">
                    <PostBodyText key={post.sharedOriginal.id} text={post.sharedOriginal.body} />
                  </p>
                )}
                {post.sharedOriginal.imageUrl && (
                  <PostImage
                    edgeToEdge
                    src={post.sharedOriginal.imageUrl}
                    alt="Original post picture"
                    authorName={post.sharedOriginal.author.name}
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
            aria-label={`Like ${post.author.name} post`}
            aria-pressed={post.likedByMe}
            onClick={() =>
              void act(
                () => setLike(userId, post.id, !post.likedByMe),
                post.likedByMe ? "Like removed." : "Post liked.",
              )
            }
            className={`flex min-h-10 items-center gap-1.5 ${post.likedByMe ? "text-[#7b1e2b]" : ""}`}
          >
            <Heart className="h-5 w-5" fill={post.likedByMe ? "#7b1e2b" : "none"} aria-hidden />
            {post.likeCount}
          </button>
          <button
            type="button"
            onClick={() => setCommentPostId(post.id)}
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
      </article>
    );
  }

  const tabs = [
    { id: "home" as Tab, label: "Home", Icon: House, badge: 0, badgeLabel: "" },
    {
      id: "friends" as Tab,
      label: "Friends",
      Icon: Users,
      badge: incoming.length,
      badgeLabel: "friend requests",
    },
    { id: "circles" as Tab, label: "Circles", Icon: UsersRound, badge: 0, badgeLabel: "" },
    {
      id: "chat" as Tab,
      label: "Chat",
      Icon: MessageCircle,
      badge: unreadChats,
      badgeLabel: "unread chats",
    },
    {
      id: "notifications" as Tab,
      label: "Notifications",
      Icon: Bell,
      badge: unreadNotifications,
      badgeLabel: "unread notifications",
    },
  ];

  return (
    <main className="min-h-screen bg-white text-black dark:bg-black dark:text-white">
      <input
        ref={postInput}
        type="file"
        accept="image/*"
        aria-label="Choose post picture"
        className="hidden"
        onChange={choosePostPicture}
      />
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
      {!selectedPerson && tab !== "circles" && (
        <div
          data-testid="community-sticky-header"
          className="sticky top-0 z-30 bg-white px-4 pt-3 dark:bg-black"
        >
          <header className="flex items-center gap-1">
            <LogoMark className="h-8 w-8 rounded-[9px]" />
            <h1 className="min-w-0 flex-1 truncate text-2xl font-black">Mamagist</h1>
          </header>
          <nav
            aria-label="Community"
            className="mt-2 grid grid-cols-5 border-b border-black/10 dark:border-white/15"
          >
            {tabs.map(({ id, label, Icon, badge, badgeLabel }) => (
              <button
                key={id}
                type="button"
                aria-label={
                  badge
                    ? id === "notifications"
                      ? `${label}, ${badge} unread`
                      : `${label}, ${badge} ${badgeLabel}`
                    : label
                }
                aria-current={tab === id ? "page" : undefined}
                onClick={() => {
                  setTab(id);
                  if (id === "notifications")
                    void markNotificationsRead(userId)
                      .then(reload)
                      .catch(() => undefined);
                }}
                className={`relative flex h-[52px] flex-col items-center justify-center gap-0.5 border-b-[3px] ${tab === id ? "border-[#7b1e2b] text-[#7b1e2b]" : "border-transparent"}`}
              >
                <Icon
                  className="h-[22px] w-[22px]"
                  fill={id === "home" && tab === id ? "#7b1e2b" : "none"}
                  aria-hidden
                />
                <CountBadge count={badge} label={badgeLabel} />
                <span className="text-[10px] font-bold">{label}</span>
              </button>
            ))}
          </nav>
        </div>
      )}
      {!selectedPerson && notice && (
        <p
          role="status"
          className="mx-4 mt-2 rounded-full bg-[#fff3ec] px-3 py-1.5 text-center text-xs font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
        >
          {notice}
        </p>
      )}

      {!selectedPerson && inviteCompletion && tab !== "circles" && (
        <section
          aria-label="Invite welcome"
          className="mx-4 mt-3 rounded-3xl bg-[#fff3ec] p-4 dark:bg-[#2b1116]"
        >
          <div className="flex items-start gap-3">
            <Avatar
              person={{
                id: inviteCompletion.inviterId ?? inviteCompletion.username,
                name: inviteCompletion.displayName,
                username: inviteCompletion.username,
                isVerified: inviteCompletion.isVerified,
                avatarUrl: inviteCompletion.avatarUrl,
                initials: initialsFor(inviteCompletion.displayName),
              }}
              size="h-12 w-12 text-sm"
            />
            <div className="min-w-0 flex-1">
              <h2 className="font-black">
                <NameWithBadge
                  name={inviteCompletion.displayName}
                  isVerified={inviteCompletion.isVerified}
                />{" "}
                invited you
              </h2>
              <p className="mt-1 text-sm text-black/65 dark:text-white/70">
                @{inviteCompletion.username}
                {inviteCompletion.circleName
                  ? ` · Join ${inviteCompletion.circleName} to meet mothers there.`
                  : " · Add her as a friend to start."}
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss invite welcome"
              onClick={() => setInviteCompletion(null)}
              className="grid h-9 w-9 place-items-center"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {inviteCompletion.inviterId &&
              !data.friendships.some((item) => item.person.id === inviteCompletion.inviterId) && (
                <button
                  type="button"
                  onClick={() =>
                    void act(
                      () => sendFriendRequest(userId, inviteCompletion.inviterId!),
                      `Friend request sent to ${inviteCompletion.displayName}.`,
                    )
                  }
                  className="flex h-11 items-center gap-2 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white"
                >
                  <UserPlus className="h-5 w-5" aria-hidden /> Add friend
                </button>
              )}
            {inviteCompletion.circleId &&
              (() => {
                const circle = data.circles.find((item) => item.id === inviteCompletion.circleId);
                if (!circle) return null;
                return circle.joined ? (
                  <button
                    type="button"
                    onClick={() => openCircle(circle.id)}
                    className="h-11 rounded-full bg-black/5 px-4 text-sm font-extrabold dark:bg-white/10"
                  >
                    Open {circle.name}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      void act(async () => {
                        await joinCircle(userId, circle.id);
                      }, `You joined ${circle.name}.`).then((ok) => {
                        if (ok) openCircle(circle.id);
                      })
                    }
                    className="h-11 rounded-full bg-black/5 px-4 text-sm font-extrabold dark:bg-white/10"
                  >
                    Join {circle.name}
                  </button>
                );
              })()}
          </div>
        </section>
      )}

      {selectedPerson && notice && (
        <p
          role="status"
          className="mx-4 mt-3 rounded-full bg-[#fff3ec] px-3 py-2 text-center text-sm font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
        >
          {notice}
        </p>
      )}
      {selectedPerson && (
        <>
          <SocialProfile
            name={
              selectedPerson.id === userId
                ? selectedPerson.name
                : selectedProfile?.display_name || selectedPerson.name
            }
            username={
              selectedPerson.id === userId
                ? data.me.username
                : selectedProfile === undefined
                  ? selectedPerson.username
                  : selectedProfile?.username
            }
            isVerified={
              selectedPerson.id === userId
                ? data.me.is_verified
                : selectedProfile === undefined
                  ? selectedPerson.isVerified
                  : selectedProfile?.is_verified
            }
            initials={selectedPerson.initials}
            avatarUrl={selectedProfile?.avatar_url ?? selectedPerson.avatarUrl}
            coverUrl={selectedProfile?.cover_url ?? selectedPerson.coverUrl}
            bio={selectedProfile === undefined ? selectedPerson.bio : selectedProfile?.bio}
            location={
              selectedProfile === undefined ? selectedPerson.location : selectedProfile?.location
            }
            counts={{
              friends: selectedFriends.length,
              followers: (data.follows ?? []).filter(
                (item) => item.followingId === selectedPerson.id,
              ).length,
              following: (data.follows ?? []).filter(
                (item) => item.followerId === selectedPerson.id,
              ).length,
              posts: selectedPosts.length,
            }}
            friends={selectedFriends}
            photoAlbums={selectedPhotoAlbums}
            onPostPhotos={selectedPerson.id === userId ? () => openPhotoComposer(null) : undefined}
            photoActions={ownPhotoActions}
            onPhotoLike={(photo) => {
              const post = data.posts.find((item) => item.id === photo.postId);
              if (post)
                void act(
                  () => setLike(userId, post.id, !post.likedByMe),
                  post.likedByMe ? "Like removed." : "Post liked.",
                );
            }}
            onPhotoComment={(photo) => {
              if (!photo.postId) return;
              setCommentPostId(photo.postId);
            }}
            onBack={() => {
              setSelectedPersonId(undefined);
              setSelectedProfile(undefined);
            }}
            onMenu={() => setProfileMenuOpen(true)}
            coverControl={
              selectedPerson.id === userId ? (
                <CoverPictureButton userId={userId} profile={data.me} onSaved={reload} />
              ) : undefined
            }
            avatarControl={
              selectedPerson.id === userId ? (
                <span className="block h-36 w-36 rounded-full border-4 border-white bg-white dark:border-black dark:bg-black">
                  <ProfilePictureButton
                    userId={userId}
                    profile={data.me}
                    initials={me.initials}
                    onSaved={reload}
                    size="h-full w-full text-3xl"
                    pictureLabel={`Open ${me.name} profile picture`}
                  />
                </span>
              ) : undefined
            }
            onOpenFriend={openProfile}
            composer={
              selectedPerson.id === userId ? (
                <ComposerBar
                  avatar={<Avatar person={me} />}
                  onAvatar={() => openProfile(me)}
                  onOpen={() => openComposer()}
                  onPhoto={() => openPhotoComposer(null)}
                  onStory={() => storyInput.current?.click()}
                  onLifeEvent={() => openComposer(true)}
                />
              ) : undefined
            }
            actions={
              selectedPerson.id === userId ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => void navigate({ to: "/profile" })}
                    className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white"
                  >
                    <Pencil className="h-5 w-5" aria-hidden /> Edit profile
                  </button>
                  <button
                    type="button"
                    onClick={() => storyInput.current?.click()}
                    className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
                  >
                    <Plus className="h-5 w-5" aria-hidden /> Add to story
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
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
                        setNotice(
                          `Add ${selectedPerson.name} as a friend first, then you can chat.`,
                        );
                        return;
                      }
                      void act(async () => {
                        const id = await startConversation(selectedPerson.id);
                        showConversation(id);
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
                      void act(
                        () =>
                          reportContent(userId, {
                            reportedUserId: selectedPerson.id,
                            reason: "Impersonation",
                          }),
                        "Impersonation report sent. Thank you.",
                      );
                    }}
                    className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
                  >
                    <Flag className="h-5 w-5" aria-hidden /> Report impersonation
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
              )
            }
            posts={
              selectedPosts.length ? (
                selectedPosts.map(postCard)
              ) : (
                <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">
                  No posts yet.
                </p>
              )
            }
          />
          {profileMenuOpen && (
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Profile menu"
              className="fixed inset-0 z-[60] bg-black/50"
              onClick={() => setProfileMenuOpen(false)}
            >
              <div
                className="absolute right-0 bottom-0 left-0 mx-auto w-full max-w-[430px] rounded-t-[28px] bg-white p-4 pb-8 text-black dark:bg-[#171717] dark:text-white"
                onClick={(event) => event.stopPropagation()}
              >
                <h3 className="text-xl font-black">Profile menu</h3>
                <div className="mt-3 divide-y divide-black/10 dark:divide-white/15">
                  {selectedPerson.id === userId ? (
                    <>
                      <MenuButton
                        icon={<Bookmark className="h-5 w-5" />}
                        label="Saved posts"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setSelectedPersonId(undefined);
                          setTab("saved");
                        }}
                      />
                      <MenuButton
                        icon={<Pencil className="h-5 w-5" />}
                        label="Edit profile"
                        onClick={() => void navigate({ to: "/profile" })}
                      />
                    </>
                  ) : (
                    <>
                      <MenuButton
                        icon={<Flag className="h-5 w-5" />}
                        label="Report"
                        onClick={() => {
                          const reason = window.prompt(
                            `Why are you reporting ${selectedPerson.name}?`,
                          );
                          setProfileMenuOpen(false);
                          if (reason?.trim())
                            void act(
                              () =>
                                reportContent(userId, {
                                  reportedUserId: selectedPerson.id,
                                  reason,
                                }),
                              "Report sent. Thank you.",
                            );
                        }}
                      />
                      <MenuButton
                        icon={<Flag className="h-5 w-5" />}
                        label="Report impersonation"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          void act(
                            () =>
                              reportContent(userId, {
                                reportedUserId: selectedPerson.id,
                                reason: "Impersonation",
                              }),
                            "Impersonation report sent. Thank you.",
                          );
                        }}
                      />
                      <MenuButton
                        icon={<Ban className="h-5 w-5" />}
                        label={`Block ${selectedPerson.name}`}
                        danger
                        onClick={() => {
                          setProfileMenuOpen(false);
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
                      />
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {!selectedPerson && (tab === "home" || tab === "saved") && (
        <section aria-label={tab === "saved" ? "Saved posts" : "Community feed"}>
          {tab === "home" && (
            <div className="px-4 pt-4">
              <ComposerBar
                avatar={<Avatar person={me} />}
                label="Share with mothers..."
                onAvatar={() => openProfile(me)}
                onOpen={() => openComposer()}
                onPhoto={() => openPhotoComposer(null)}
                onStory={() => storyInput.current?.click()}
                onLifeEvent={() => openComposer(true)}
              />
              <div
                aria-label="Stories, scroll right for more"
                className="-mx-4 mt-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                <div className="relative h-40 w-[104px] shrink-0 overflow-hidden rounded-2xl bg-[#fff3ec] text-black dark:bg-[#2b1116] dark:text-white">
                  <button
                    type="button"
                    aria-label="Create Story"
                    onClick={() => storyInput.current?.click()}
                    className="absolute inset-0 text-left"
                  >
                    <span className="absolute inset-x-0 top-0 grid h-[104px] place-items-center">
                      <Avatar person={me} size="h-14 w-14 text-lg" />
                    </span>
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
                      <img
                        src={ownStories[0].imageUrl}
                        alt="Your story"
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <span className="absolute top-2 left-2">
                        <Avatar person={me} size="h-9 w-9 text-[10px]" />
                      </span>
                      <span className="absolute right-2 bottom-2 left-2 truncate text-sm font-extrabold">
                        Your Story
                      </span>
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
                    <img
                      src={story.imageUrl}
                      alt={`${story.author.name} story`}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                    <span className="absolute top-2 left-2">
                      <Avatar person={story.author} size="h-9 w-9 text-[10px]" />
                    </span>
                    <span className="absolute right-2 bottom-2 left-2 truncate text-sm font-extrabold">
                      <NameWithBadge
                        name={story.author.name}
                        isVerified={story.author.isVerified}
                      />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {tab === "saved" && <h2 className="px-4 pt-4 text-2xl font-black">Saved posts</h2>}
          <div className={POST_LIST_CLASS}>
            {visiblePosts.length ? (
              <>
                {visiblePosts.slice(0, 3).map(postCard)}
                {tab === "home" && peopleYouMayKnowSection(true)}
                {visiblePosts.slice(3).map(postCard)}
              </>
            ) : tab === "saved" ? (
              <p className="px-4 py-8 text-center font-bold text-black/55 dark:text-white/55">
                No saved posts yet. Use the three dots on a post to save it.
              </p>
            ) : (
              <div className="px-4 py-8 text-center">
                <h2 className="text-xl font-black">Your feed is quiet for now</h2>
                <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-black/65 dark:text-white/70">
                  Join a circle, add a mother friend, or invite one mother. Posts from circles you
                  join will show here.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTabState("circles");
                      changeLocation({
                        tab: "circles",
                        circles: "discover",
                        circle: undefined,
                        circleTab: undefined,
                        person: undefined,
                        chat: undefined,
                      });
                    }}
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
                  <InviteMotherButton username={data.me.username} onNotice={setNotice} />
                </div>
                {peopleYouMayKnowSection(true)}
              </div>
            )}
          </div>
          {tab === "home" && incoming.length > 0 && (
            <section aria-label="Friend requests" className="px-4 pt-5">
              <h2 className="text-[22px] font-black">Friend Requests</h2>
              <div className="mt-3 space-y-2.5">
                {incoming.map((item) => (
                  <PersonRow key={item.id} person={item.person} onOpen={openProfile}>
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          () => answerFriendRequest(item.id, true),
                          "Friend request accepted.",
                        )
                      }
                      className="h-10 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          () => answerFriendRequest(item.id, false),
                          "Friend request declined.",
                        )
                      }
                      className="h-10 rounded-xl bg-black/5 px-3 text-sm font-extrabold dark:bg-white/10"
                    >
                      Decline
                    </button>
                  </PersonRow>
                ))}
              </div>
            </section>
          )}
        </section>
      )}

      {!selectedPerson && tab === "friends" && (
        <section aria-label="Friends" className="px-4 pt-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-2xl font-black">Friends</h2>
            <InviteMotherButton username={data.me.username} onNotice={setNotice} />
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
                {data.allPeople
                  .filter((person) => person.id !== userId)
                  .filter((person) => {
                    const query = peopleSearch.trim().replace(/^@/, "").toLowerCase();
                    return (
                      person.name.toLowerCase().includes(query) ||
                      (person.username ?? "").toLowerCase().includes(query)
                    );
                  })
                  .map((person) => (
                    <PersonRow key={person.id} person={person} onOpen={openProfile} />
                  ))}
                {!data.allPeople.some((person) => {
                  const query = peopleSearch.trim().replace(/^@/, "").toLowerCase();
                  return (
                    person.id !== userId &&
                    (person.name.toLowerCase().includes(query) ||
                      (person.username ?? "").toLowerCase().includes(query))
                  );
                }) && (
                  <p className="font-bold text-black/55 dark:text-white/55">No mother found.</p>
                )}
              </div>
            </>
          )}
          <h3 className="mt-6 text-[22px] font-black">Friend Requests</h3>
          <div className="mt-4 space-y-2.5">
            {incoming.length ? (
              incoming.map((item) => (
                <PersonRow
                  key={item.id}
                  person={item.person}
                  note="sent you a friend request"
                  onOpen={openProfile}
                >
                  <button
                    type="button"
                    onClick={() =>
                      void act(() => answerFriendRequest(item.id, true), "Friend request accepted.")
                    }
                    className="h-10 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white"
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void act(
                        () => answerFriendRequest(item.id, false),
                        "Friend request declined.",
                      )
                    }
                    className="h-10 rounded-xl bg-black/5 px-3 text-sm font-extrabold dark:bg-white/10"
                  >
                    Decline
                  </button>
                </PersonRow>
              ))
            ) : (
              <p className="font-bold text-black/55 dark:text-white/55">No friend requests.</p>
            )}
          </div>
          <div className="mt-6">{peopleYouMayKnowSection()}</div>
          <h3 className="mt-6 text-[22px] font-black">Your friends</h3>
          <div className="mt-3 space-y-3">
            {friends.map((item) => (
              <PersonRow key={item.id} person={item.person} onOpen={openProfile}>
                <button
                  type="button"
                  onClick={() =>
                    void act(async () => {
                      const id = await startConversation(item.person.id);
                      showConversation(id);
                    }, `Chat with ${item.person.name} is open.`)
                  }
                  className="h-10 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white"
                >
                  Chat
                </button>
                <button
                  type="button"
                  onClick={() => void act(() => removeFriendship(item.id), "Friend removed.")}
                  className="h-10 rounded-xl bg-black/5 px-3 text-sm font-extrabold dark:bg-white/10"
                >
                  Remove
                </button>
              </PersonRow>
            ))}
          </div>
        </section>
      )}

      {!selectedPerson && tab === "circles" && (
        <RealCircles
          userId={userId}
          me={me}
          data={data}
          busy={busy}
          act={act}
          reload={reload}
          setNotice={setNotice}
          postCard={postCard}
          openProfile={openProfile}
          openComposer={(circleId) => openComposer(false, circleId)}
          openPhotoComposer={(circleId) => openPhotoComposer(circleId)}
          openPicture={(post) => setViewerPostId(post.id)}
          location={location}
          onLocationChange={onLocationChange}
          onBackToCommunity={() => setTab("home")}
        />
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
                  <span className="block truncate font-extrabold">
                    <NameWithBadge
                      name={conversation.person.name}
                      isVerified={conversation.person.isVerified}
                    />
                  </span>
                  <span className="block truncate text-[13px] text-black/55 dark:text-white/55">
                    {conversation.messages.at(-1)?.body ?? "Say hello"}
                  </span>
                </button>
                <FacebookTimestamp
                  iso={conversation.updatedAt}
                  label="Last message"
                  className="text-xs font-bold text-[#7b1e2b]"
                />
              </div>
            ))}
          </div>
          {friends.length > 0 && <h3 className="mt-5 text-xl font-black">Start a chat</h3>}
          <div className="mt-3 space-y-3">
            {friends.map((item) => (
              <PersonRow key={item.id} person={item.person} onOpen={openProfile}>
                <button
                  type="button"
                  onClick={() =>
                    void act(
                      async () => showConversation(await startConversation(item.person.id)),
                      "Chat is open.",
                    )
                  }
                  className="h-10 rounded-xl bg-[#7b1e2b] px-3 text-sm font-extrabold text-white"
                >
                  Chat
                </button>
              </PersonRow>
            ))}
          </div>
          {!data.conversations.length && !friends.length && (
            <p className="mt-4 font-bold text-black/55 dark:text-white/55">
              Add a friend first, then you can chat.
            </p>
          )}
        </section>
      )}

      {!selectedPerson && tab === "chat" && openConversation && (
        <section
          aria-label={`Conversation with ${openConversation.person.name}`}
          className="px-4 pt-4"
        >
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Back to chats"
              onClick={() => setOpenConversationId(undefined)}
              className="grid h-10 w-10 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Open ${openConversation.person.name} profile`}
              onClick={() => openProfile(openConversation.person)}
              className="flex min-w-0 items-center gap-2.5 text-left"
            >
              <Avatar person={openConversation.person} />
              <span className="truncate font-black">
                <NameWithBadge
                  name={openConversation.person.name}
                  isVerified={openConversation.person.isVerified}
                />
              </span>
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {openConversation.messages.map((message) => (
              <div
                key={message.id}
                className={message.senderId === userId ? "ml-auto max-w-[82%]" : "max-w-[82%]"}
              >
                <p
                  className={
                    message.senderId === userId
                      ? "rounded-2xl rounded-br-md bg-[#7b1e2b] px-3 py-2 text-[15px] text-white"
                      : "rounded-2xl rounded-bl-md bg-[#fff3ec] px-3 py-2 text-[15px] dark:bg-[#1c1c1e]"
                  }
                >
                  <SafeText text={message.body} />
                </p>
                <FacebookTimestamp
                  iso={message.createdAt}
                  label="Message sent"
                  className={`mt-0.5 block px-1 text-[11px] font-bold text-black/45 dark:text-white/50 ${message.senderId === userId ? "text-right" : ""}`}
                />
              </div>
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
            <input
              aria-label={`Message ${openConversation.person.name}`}
              value={chatDraft}
              onChange={(event) => setChatDraft(event.target.value)}
              placeholder="Write a message..."
              className="h-11 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-[15px] outline-none dark:bg-[#1c1c1e]"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="grid h-11 w-11 place-items-center rounded-full bg-[#7b1e2b] text-white"
            >
              <Send className="h-5 w-5" aria-hidden />
            </button>
          </form>
        </section>
      )}

      {!selectedPerson && tab === "notifications" && (
        <section
          aria-label={
            unreadNotifications ? `Notifications, ${unreadNotifications} unread` : "Notifications"
          }
          className="px-4 pt-4"
        >
          <h2 className="text-2xl font-black">Notifications</h2>
          <div className="mt-4 space-y-2.5">
            {data.notifications.length ? (
              data.notifications.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl border border-black/10 p-3 dark:border-white/15"
                >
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
                      <button
                        type="button"
                        onClick={() => openProfile(item.actor!)}
                        className="font-extrabold"
                      >
                        <NameWithBadge name={item.actor.name} isVerified={item.actor.isVerified} />
                      </button>
                    ) : (
                      <strong>
                        Mamagist <VerifiedBadge />
                      </strong>
                    )}{" "}
                    {item.body}
                  </p>
                  <FacebookTimestamp
                    iso={item.createdAt}
                    label="Notification"
                    className="text-xs font-bold text-[#7b1e2b]"
                  />
                </div>
              ))
            ) : (
              <p className="font-bold text-black/55 dark:text-white/55">No notifications yet.</p>
            )}
          </div>
        </section>
      )}
      {composerOpen && (
        <FullCreatePostPage
          name={me.name}
          isVerified={me.isVerified}
          avatar={<Avatar person={me} />}
          busy={busy}
          initialLifeEvent={composerLifeEvent}
          initialFile={composerFile}
          initialAudience={defaultAudience}
          audienceFriends={audienceFriends}
          closeFriendIds={closeFriendIds}
          onCloseFriendsChange={changeCloseFriends}
          circleName={
            composerCircleId
              ? (data.circles.find((circle) => circle.id === composerCircleId)?.name ?? "Circle")
              : null
          }
          onClose={() => {
            setComposerOpen(false);
            setComposerFile(undefined);
            setComposerCircleId(null);
          }}
          onPublish={publish}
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
            const story = data.stories.find((entry) => entry.id === item.id);
            setStoryIndex(undefined);
            if (story) openProfile(story.author);
          }}
          onReport={(item) => {
            const story = data.stories.find((entry) => entry.id === item.id);
            if (!story || story.userId === userId) return;
            const reason = window.prompt("Why are you reporting this story?");
            if (reason?.trim()) {
              setStoryIndex(undefined);
              void act(
                () =>
                  reportContent(userId, {
                    storyId: story.id,
                    reportedUserId: story.userId,
                    reason,
                  }),
                "Report sent. Thank you.",
              );
            }
          }}
        />
      )}
      {viewerPost?.imageUrl && (
        <PictureViewer
          src={viewerPost.imageUrl}
          authorName={viewerPost.author.name}
          authorVerified={viewerPost.author.isVerified}
          caption={viewerPost.body}
          likeCount={viewerPost.likeCount}
          liked={viewerPost.likedByMe}
          commentCount={viewerPost.comments.length}
          actions={ownPhotoActions({
            id: `post-${viewerPost.id}`,
            url: viewerPost.imageUrl,
            authorName: viewerPost.author.name,
            caption: viewerPost.body,
            kind:
              viewerPost.kind === "profile_picture"
                ? "profile"
                : viewerPost.kind === "cover_photo"
                  ? "cover"
                  : "upload",
            postId: viewerPost.id,
            own: viewerPost.userId === userId,
            currentAvatar:
              viewerPost.userId === userId && viewerPost.imageUrl === data.me.avatar_url,
            currentCover: viewerPost.userId === userId && viewerPost.imageUrl === data.me.cover_url,
          })}
          onClose={() => setViewerPostId(undefined)}
          onLike={() =>
            void act(
              () => setLike(userId, viewerPost.id, !viewerPost.likedByMe),
              viewerPost.likedByMe ? "Like removed." : "Post liked.",
            )
          }
          onComment={() => {
            setViewerPostId(undefined);
            setCommentPostId(viewerPost.id);
          }}
        />
      )}
      {commentPost && (
        <CommentSheet
          post={commentPost}
          me={me}
          busy={busy}
          onClose={() => setCommentPostId(undefined)}
          onLikePost={() =>
            void act(
              () => setLike(userId, commentPost.id, !commentPost.likedByMe),
              commentPost.likedByMe ? "Like removed." : "Post liked.",
            )
          }
          onSharePost={() => {
            setCommentPostId(undefined);
            setSharePostId(commentPost.id);
          }}
          onAdd={(body, parentCommentId) =>
            act(
              () => addComment(userId, commentPost.id, body, parentCommentId),
              parentCommentId ? "Reply posted." : "Comment posted.",
            )
          }
          onReaction={(comment, reaction) =>
            act(
              () => setCommentReaction(userId, comment.id, reaction),
              reaction ? "Reaction saved." : "Reaction removed.",
            )
          }
          onDelete={(comment: CommunityComment) =>
            window.confirm("Delete this comment for good?")
              ? act(() => deleteComment(comment.id), "Comment deleted.")
              : false
          }
          onReport={(comment: CommunityComment) => {
            const reason = window.prompt("Why are you reporting this comment?");
            if (reason?.trim())
              void act(
                () =>
                  reportContent(userId, {
                    commentId: comment.id,
                    reportedUserId: comment.userId,
                    reason,
                  }),
                "Report sent. Thank you.",
              );
          }}
          onReportImpersonation={(comment: CommunityComment) => {
            void act(
              () =>
                reportContent(userId, {
                  commentId: comment.id,
                  reportedUserId: comment.userId,
                  reason: "Impersonation",
                }),
              "Impersonation report sent. Thank you.",
            );
          }}
          onBlock={(comment: CommunityComment) => {
            if (
              window.confirm(
                `Block ${comment.author.name}? You will not see each other in Community.`,
              )
            ) {
              void act(
                () => blockUser(userId, comment.userId),
                `${comment.author.name} is blocked.`,
              ).then((ok) => {
                if (ok) setCommentPostId(undefined);
              });
            }
          }}
          onOpenProfile={(person) => {
            setCommentPostId(undefined);
            openProfile(person);
          }}
        />
      )}
      {shareTarget && (
        <ShareSheet
          authorName={shareTarget.author.name}
          authorVerified={shareTarget.author.isVerified}
          circles={data.circles
            .filter((circle) => circle.joined)
            .map((circle) => ({ id: circle.id, name: circle.name }))}
          friends={friends.map((item) => ({
            id: item.person.id,
            name: item.person.name,
            username: item.person.username,
            isVerified: item.person.isVerified,
            avatar: <Avatar person={item.person} size="h-10 w-10 text-xs" />,
          }))}
          busy={busy}
          limitedAudience={postIsLimited(shareTarget)}
          onClose={() => setSharePostId(undefined)}
          onShare={(choice) => void sharePost(shareTarget, choice)}
        />
      )}
      {editAudienceOpen && editingPostId && (
        <AudienceSelector
          value={editAudience}
          friends={audienceFriends}
          closeFriendIds={closeFriendIds}
          onCloseFriendsChange={changeCloseFriends}
          onClose={() => setEditAudienceOpen(false)}
          onDone={(selection) => setEditAudience(selection)}
        />
      )}
      {changeAudiencePostId &&
        (() => {
          const target = allKnownPosts.find((post) => post.id === changeAudiencePostId);
          if (!target || target.userId !== userId || target.circleId) return null;
          return (
            <AudienceSelector
              value={selectionForPost(target)}
              friends={audienceFriends}
              closeFriendIds={closeFriendIds}
              onCloseFriendsChange={changeCloseFriends}
              onClose={() => setChangeAudiencePostId(undefined)}
              onDone={async (selection) => {
                const ok = await act(async () => {
                  await editPost(target.id, target.body, selection);
                  if (selection.setDefault) await setDefaultAudience(selection);
                }, "Audience updated.");
                if (!ok) throw new Error("Audience could not save. Try again.");
              }}
            />
          );
        })()}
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
          <span className="block truncate text-[15px] font-extrabold">
            <NameWithBadge name={person.name} isVerified={person.isVerified} />
          </span>
          {person.username && (
            <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">
              @{person.username}
            </span>
          )}
          {note && <span className="block text-xs text-black/55 dark:text-white/55">{note}</span>}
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
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick}
      className={`flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold hover:bg-[#fff3ec] dark:hover:bg-white/10 ${danger ? "text-[#7b1e2b]" : ""}`}
    >
      {icon}
      {label}
    </button>
  );
}
