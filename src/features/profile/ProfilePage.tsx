import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowLeft,
  Baby,
  Ban,
  Bookmark,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Flag,
  Loader2,
  MapPin,
  Heart,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings,
  Share2,
  Star,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { OutlineButton, PrimaryButton } from "@/components/Buttons";
import { SurfaceCard, LineCard } from "@/components/Cards";
import { ChoiceButton } from "@/components/ChoiceButton";
import { DateInput } from "@/components/DateInput";
import { LoadError } from "@/components/LoadError";
import { PageHeader } from "@/components/PageHeader";
import { SelectInput } from "@/components/SelectInput";
import { TextInput } from "@/components/TextInput";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { FormError, FormField } from "@/features/auth/FormField";
import { homeCard, trimesterName, weeksAndDays } from "@/features/home/homeSummary";
import {
  daysBetween,
  formatCalendarDate,
  parseIsoDate,
  toIsoDate,
  todayInLocalTimeZone,
} from "@/features/pregnancy-calculator/calendarDate";
import { NIGERIAN_STATES } from "@/config/nigerian-states";
import { supabase } from "@/integrations/supabase/client";
import {
  createPost,
  createStory,
  deletePost,
  editPost,
  initialsFor,
  isMissingBackendError,
  cacheCommunityForSession,
  checkUsernameAvailability,
  communityQueryKey,
  loadCommunity,
  loadCommunityAdminStatus,
  loadOwnPublicProfile,
  readCommunitySessionCache,
  savePublicProfile,
  setCloseFriends,
  setDefaultAudience,
  setLike,
  setSavedPost,
  sharedPostMessage,
  uploadCommunityPicture,
  type CommunityData,
  type OwnPublicProfile,
} from "@/features/community/communityApi";
import {
  PictureViewer,
  PostImage,
  savePhotoToPhone,
  useCommunityBackClose,
} from "@/features/community/PostMedia";
import {
  ComposerBar,
  FullCreatePostPage,
  type CreatePostDraft,
} from "@/features/community/CreatePost";
import {
  CoverPictureButton,
  ProfilePictureButton,
} from "@/features/community/ProfilePictureEditor";
import {
  buildPhotoAlbums,
  SocialProfile,
  type CommunityPhoto,
} from "@/features/community/SocialProfile";
import {
  AudienceIcon,
  AudiencePill,
  AudienceSelector,
} from "@/features/community/AudienceSelector";
import {
  PUBLIC_AUDIENCE,
  type AudiencePerson,
  type AudienceSelection,
} from "@/features/community/audience";
import { NameWithBadge } from "@/features/community/Identity";
import { SafeText } from "@/features/community/SafeText";
import { InviteMotherButton } from "@/features/community/InviteMother";
import { FacebookTimestamp, POST_SECTION_CLASS } from "@/features/community/timestamp";
import { UsernameField, type UsernameAvailability } from "@/features/community/UsernameField";
import {
  formatUsernameChangeDate,
  normalizeUsername,
  suggestUsername,
  usernameChangeLocked,
  validateDisplayName,
  validateUsername,
} from "@/features/community/username";
import { AdminPanel } from "./AdminPanel";

import { LIFE_STAGES, detailsUpdate } from "./details";
import { privateProfileKey, updateMyPrivateProfile, type LifeStage } from "./privateProfile";
import { friendlySaveError } from "./saveError";

const STAGE_LABELS: Record<string, string> = {
  pregnant: "Pregnant",
  new_mother: "New mother",
  breastfeeding: "Breastfeeding",
};

type FullProfile = {
  full_name: string | null;
  last_period_date: string | null;
  due_date: string | null;
  stage: LifeStage | null;
  baby_birth_date: string | null;
  first_baby: boolean | null;
  state: string | null;
};

export function ProfilePage() {
  const { user, signOut } = useAuth();
  const userId = user?.id ?? "";
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [today] = useState(() => todayInLocalTimeZone());
  const [editing, setEditing] = useState(false);
  const profileSearch = useSearch({ strict: false }) as { view?: string };
  const searchView = (
    ["menu", "pregnancy", "edit-public", "admin", "preview", "helper", "close-friends"].includes(
      profileSearch.view ?? "",
    )
      ? profileSearch.view
      : "profile"
  ) as
    | "profile"
    | "menu"
    | "pregnancy"
    | "edit-public"
    | "admin"
    | "preview"
    | "helper"
    | "close-friends";
  const [view, setViewState] = useState(searchView);
  useEffect(() => setViewState(searchView), [searchView]);
  useCommunityBackClose(
    searchView === "profile" &&
      (view === "preview" || view === "menu" || view === "helper" || view === "close-friends"),
    () => setViewState("profile"),
  );
  function setView(next: typeof view) {
    setViewState(next);
    void navigate({
      to: "/profile",
      // The route search type lists older views. The value still passes through.
      search: (next === "profile" ? {} : { view: next }) as {
        view?: "menu" | "pregnancy" | "edit-public" | "admin" | "preview";
      },
    });
  }
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerLifeEvent, setComposerLifeEvent] = useState(false);
  const [composerFile, setComposerFile] = useState<File>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [menuPostId, setMenuPostId] = useState<string>();
  const [editingPostId, setEditingPostId] = useState<string>();
  const [editDraft, setEditDraft] = useState("");
  const [editAudience, setEditAudience] = useState<AudienceSelection>(PUBLIC_AUDIENCE);
  const [editAudienceOpen, setEditAudienceOpen] = useState(false);
  const [changeAudiencePostId, setChangeAudiencePostId] = useState<string>();
  const [viewerPhoto, setViewerPhoto] = useState<CommunityPhoto>();
  const storyInput = useRef<HTMLInputElement>(null);
  const postInput = useRef<HTMLInputElement>(null);

  const profile = useQuery({
    queryKey: [...privateProfileKey(userId), "full"],
    enabled: Boolean(userId),
    queryFn: async (): Promise<FullProfile> => {
      const { data, error } = await supabase
        .from("private_profiles")
        .select("full_name, last_period_date, due_date, stage, baby_birth_date, first_baby, state")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return (
        data ?? {
          full_name: null,
          last_period_date: null,
          due_date: null,
          stage: null,
          baby_birth_date: null,
          first_baby: null,
          state: null,
        }
      );
    },
  });

  const communityAdmin = useQuery({
    queryKey: ["community-admin", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      try {
        return await loadCommunityAdminStatus();
      } catch {
        return false;
      }
    },
  });

  useEffect(() => {
    if (view === "admin" && communityAdmin.isSuccess && !communityAdmin.data) {
      void navigate({ to: "/profile", search: {}, replace: true });
    }
  }, [communityAdmin.data, communityAdmin.isSuccess, navigate, view]);

  const publicProfile = useQuery({
    queryKey: ["public-profile", userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<{ profile: OwnPublicProfile | null; backendMissing: boolean }> => {
      try {
        return { profile: await loadOwnPublicProfile(userId), backendMissing: false };
      } catch (error) {
        if (isMissingBackendError(error)) return { profile: null, backendMissing: true };
        throw error;
      }
    },
  });

  const community = useQuery({
    queryKey: communityQueryKey(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      const load = await loadCommunity(userId);
      cacheCommunityForSession(userId, load);
      return load;
    },
    placeholderData: () => readCommunitySessionCache(userId),
    staleTime: 0,
    gcTime: 10 * 60 * 1000,
    refetchOnMount: "always",
  });

  useEffect(() => {
    if (
      view === "helper" &&
      community.isSuccess &&
      !(community.data?.mode === "real" && community.data.isHelper)
    ) {
      void navigate({ to: "/profile", search: {}, replace: true });
    }
  }, [community.data, community.isSuccess, navigate, view]);

  if (profile.isError) {
    return (
      <main className="page-shell">
        <PageHeader title="Profile" />
        <div className="mt-4">
          <LoadError onRetry={() => void profile.refetch()} />
        </div>
      </main>
    );
  }

  if (profile.isPending || !profile.data) {
    return (
      <main className="page-shell">
        <div className="space-y-3" aria-busy="true" aria-label="Loading">
          <Skeleton className="h-7 w-32 rounded-full" />
          <Skeleton className="h-36 w-full rounded-[20px]" />
          <Skeleton className="h-40 w-full rounded-[20px]" />
        </div>
      </main>
    );
  }

  const data = profile.data;
  const card = homeCard(
    {
      full_name: data.full_name,
      last_period_date: data.last_period_date,
      due_date: data.due_date,
      stage: data.stage,
      baby_birth_date: data.baby_birth_date,
      timezone: null,
    },
    today,
  );
  const displayName = data.full_name?.trim() ? data.full_name : "Hello";
  const initial = displayName[0]?.toUpperCase() ?? "?";
  const stageLabel = data.stage ? STAGE_LABELS[data.stage] : null;

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: privateProfileKey(userId) });
  }

  async function onLogOut() {
    await signOut();
    await navigate({ to: "/login", replace: true });
  }

  const publicData = publicProfile.data?.profile ?? null;
  const communityData: CommunityData | null =
    community.data?.mode === "real" ? community.data : null;
  const profileName =
    publicData?.display_name?.trim() || data.full_name?.trim() || "Mamagist mother";
  const ownPosts = communityData
    ? communityData.posts.filter((post) => post.userId === userId && post.circleId === null)
    : [];
  const ownFriends = communityData
    ? communityData.publicFriendships.flatMap((item) => {
        const friendId =
          item.requesterId === userId
            ? item.addresseeId
            : item.addresseeId === userId
              ? item.requesterId
              : null;
        const friend = friendId
          ? communityData.allPeople.find((person) => person.id === friendId)
          : undefined;
        return friend ? [friend] : [];
      })
    : [];
  const audienceFriends: AudiencePerson[] = (() => {
    const seen = new Set<string>();
    const people: AudiencePerson[] = [];
    const accepted = communityData
      ? communityData.friendships
          .filter((item) => item.status === "accepted")
          .map((item) => item.person)
      : [];
    for (const person of [...accepted, ...ownFriends]) {
      if (seen.has(person.id)) continue;
      seen.add(person.id);
      people.push({
        id: person.id,
        name: person.name,
        username: person.username ?? null,
        avatarUrl: person.avatarUrl,
        initials: person.initials,
      });
    }
    return people;
  })();
  const closeFriendIds = communityData?.closeFriendIds ?? [];
  const defaultAudience = communityData?.defaultAudience ?? PUBLIC_AUDIENCE;
  const publicOwnPosts = ownPosts.filter(
    (post) => post.circleId === null && (post.audience ?? "public") === "public",
  );
  const selectionForPost = (post: (typeof ownPosts)[number]): AudienceSelection => ({
    audience: post.audience ?? "public",
    includeIds: post.audienceIncludeIds ?? [],
    excludeIds: post.audienceExcludeIds ?? [],
  });
  const ownPhotoAlbums = buildPhotoAlbums({
    posts: ownPosts,
    stories: communityData ? communityData.stories.filter((story) => story.userId === userId) : [],
    avatarUrl: publicData?.avatar_url,
    coverUrl: publicData?.cover_url,
    authorName: profileName,
    authorVerified: publicData?.is_verified,
    own: true,
  });
  const previewPhotoAlbums = buildPhotoAlbums({
    posts: publicOwnPosts,
    stories: [],
    avatarUrl: publicData?.avatar_url,
    coverUrl: publicData?.cover_url,
    authorName: profileName,
    authorVerified: publicData?.is_verified,
    own: false,
  });
  const counts = {
    friends: ownFriends.length,
    followers: (communityData?.follows ?? []).filter((item) => item.followingId === userId).length,
    following: (communityData?.follows ?? []).filter((item) => item.followerId === userId).length,
    posts: ownPosts.length,
  };
  const previewCounts = { ...counts, posts: publicOwnPosts.length };
  const avatar = (
    <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-[#fff3ec] text-sm font-black text-[#7b1e2b]">
      {publicData?.avatar_url ? (
        <img
          src={publicData.avatar_url}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        initialsFor(profileName)
      )}
    </span>
  );

  async function refreshCommunity() {
    await Promise.all([publicProfile.refetch(), community.refetch()]);
  }

  async function runPhotoAction(work: () => Promise<void>, success: string) {
    if (busy) return false;
    setBusy(true);
    try {
      await work();
      await refreshCommunity();
      setNotice(success);
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Something did not work. Try again.");
      return false;
    } finally {
      setBusy(false);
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
          return runPhotoAction(async () => {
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
          return runPhotoAction(async () => {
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
          return runPhotoAction(async () => {
            if (photo.currentAvatar) await savePublicProfile(userId, { avatar_url: null });
            if (photo.currentCover) await savePublicProfile(userId, { cover_url: null });
            if (photo.postId) await deletePost(photo.postId);
          }, "Picture deleted.");
        },
      },
    ];
  }

  async function savePhoto(url: string) {
    try {
      await savePhotoToPhone(url, profileName);
      setNotice("Photo saved to your phone.");
    } catch {
      setNotice("Photo could not be saved. Try again.");
    }
  }

  async function publish(draft: CreatePostDraft) {
    if (!publicData?.community_consent_at) {
      setNotice("Join Community first, then you can post.");
      return false;
    }
    setBusy(true);
    try {
      const imageUrl = draft.file ? await uploadCommunityPicture(userId, draft.file, "post") : null;
      await createPost(userId, draft.text, imageUrl, null, {
        kind: draft.lifeEvent ? "life_event" : "post",
        lifeEvent: draft.lifeEvent,
        audience: draft.audience,
      });
      if (draft.audience.setDefault) await setDefaultAudience(draft.audience);
      await refreshCommunity();
      setNotice(draft.lifeEvent ? "Your life event is live." : "Your post is live.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Post did not go through. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function timelinePosts(preview = false) {
    const shownPosts = preview ? publicOwnPosts : ownPosts;
    if (!shownPosts.length)
      return (
        <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">
          No posts yet.
        </p>
      );
    return shownPosts.map((post) => (
      <article key={post.id} className={POST_SECTION_CLASS}>
        <div className="flex items-center gap-3 px-4">
          {avatar}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-extrabold">
              <NameWithBadge name={profileName} isVerified={publicData?.is_verified} />
              {post.kind === "profile_picture" && (
                <span className="font-semibold"> updated profile picture</span>
              )}
              {post.kind === "cover_photo" && (
                <span className="font-semibold"> updated cover photo</span>
              )}
              {post.kind === "life_event" && post.lifeEvent && (
                <span className="font-semibold"> · Life event: {post.lifeEvent}</span>
              )}
            </p>
            <span className="flex items-center gap-1 text-xs text-black/55 dark:text-white/55">
              <FacebookTimestamp iso={post.createdAt} />
              <span aria-hidden>·</span>
              <AudienceIcon audience={post.audience ?? "public"} />
            </span>
          </div>
          {!preview && (
            <button
              type="button"
              aria-label={`More options for ${profileName} post`}
              aria-expanded={menuPostId === post.id}
              onClick={() => setMenuPostId(menuPostId === post.id ? undefined : post.id)}
              className="grid h-10 w-10 place-items-center"
            >
              <MoreHorizontal className="h-6 w-6" aria-hidden />
            </button>
          )}
        </div>
        {!preview && menuPostId === post.id && (
          <div className="absolute top-12 right-4 z-20 w-56 overflow-hidden rounded-2xl border border-black/10 bg-white shadow-xl dark:border-white/15 dark:bg-[#171717]">
            <button
              type="button"
              onClick={() => {
                setMenuPostId(undefined);
                void runPhotoAction(
                  () => setSavedPost(userId, post.id, !post.savedByMe),
                  post.savedByMe
                    ? "Removed from Saved."
                    : "Saved. Find it in Saved posts on your Profile.",
                );
              }}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
            >
              <Bookmark className="h-5 w-5" aria-hidden />
              {post.savedByMe ? "Remove from Saved" : "Save post"}
            </button>
            {post.imageUrl && (
              <button
                type="button"
                onClick={() => {
                  setMenuPostId(undefined);
                  void savePhoto(post.imageUrl!);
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
              onClick={async () => {
                setMenuPostId(undefined);
                if ((post.audience ?? "public") !== "public") {
                  setNotice(
                    "This post has a limited audience. Sharing it outside Mamagist would widen who can see it, so that choice is off.",
                  );
                  return;
                }
                const text = sharedPostMessage(post);
                try {
                  if (navigator.share)
                    await navigator.share({
                      title: "Mamagist Community",
                      text,
                      url: window.location.href,
                    });
                  else await navigator.clipboard.writeText(`${text}\n${window.location.href}`);
                  setNotice("Post is ready to share.");
                } catch {
                  setNotice("Sharing was cancelled.");
                }
              }}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
            >
              <Share2 className="h-5 w-5" aria-hidden />
              Share
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuPostId(undefined);
                setEditingPostId(post.id);
                setEditDraft(post.body);
                setEditAudience(selectionForPost(post));
              }}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
            >
              <Pencil className="h-5 w-5" aria-hidden />
              Edit post
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuPostId(undefined);
                setChangeAudiencePostId(post.id);
              }}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold"
            >
              <Star className="h-5 w-5" aria-hidden />
              Change audience
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuPostId(undefined);
                if (window.confirm("Delete this post for good?"))
                  void runPhotoAction(async () => {
                    if (post.imageUrl && post.imageUrl === publicData?.avatar_url)
                      await savePublicProfile(userId, { avatar_url: null });
                    if (post.imageUrl && post.imageUrl === publicData?.cover_url)
                      await savePublicProfile(userId, { cover_url: null });
                    await deletePost(post.id);
                  }, "Post deleted.");
              }}
              className="flex min-h-11 w-full items-center gap-3 px-4 text-left text-sm font-extrabold text-[#7b1e2b]"
            >
              <Trash2 className="h-5 w-5" aria-hidden />
              Delete post
            </button>
          </div>
        )}
        {!preview && editingPostId === post.id ? (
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
            <div className="mt-2">
              <AudiencePill selection={editAudience} onClick={() => setEditAudienceOpen(true)} />
            </div>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                disabled={busy || (!editDraft.trim() && !post.imageUrl)}
                onClick={() =>
                  void runPhotoAction(async () => {
                    await editPost(post.id, editDraft, editAudience);
                    if (editAudience.setDefault) await setDefaultAudience(editAudience);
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
              <SafeText text={post.body} />
            </p>
          )
        )}
        {post.imageUrl && (
          <PostImage
            edgeToEdge
            src={post.imageUrl}
            alt="Your post picture"
            authorName={profileName}
            onOpen={() =>
              setViewerPhoto({
                id: `post-${post.id}`,
                url: post.imageUrl!,
                authorName: profileName,
                authorVerified: publicData?.is_verified,
                caption: post.body,
                kind:
                  post.kind === "profile_picture"
                    ? "profile"
                    : post.kind === "cover_photo"
                      ? "cover"
                      : "upload",
                postId: post.id,
                own: !preview,
                currentAvatar: post.imageUrl === publicData?.avatar_url,
                currentCover: post.imageUrl === publicData?.cover_url,
                likeCount: post.likeCount,
                liked: post.likedByMe,
                commentCount: post.comments.length,
              })
            }
          />
        )}
        <p className="mt-2 flex items-center gap-4 px-4 text-sm font-semibold text-black/65 dark:text-white/65">
          <span className="flex items-center gap-1.5">
            <Heart className="h-5 w-5" aria-hidden /> {post.likeCount}
          </span>
          <span className="flex items-center gap-1.5">
            <MessageCircle className="h-5 w-5" aria-hidden /> {post.comments.length} Comment
          </span>
        </p>
      </article>
    ));
  }

  if (view === "preview" && publicData) {
    return (
      <main>
        <SocialProfile
          name={profileName}
          username={publicData.username}
          isVerified={publicData.is_verified}
          initials={initialsFor(profileName)}
          avatarUrl={publicData.avatar_url}
          coverUrl={publicData.cover_url}
          bio={publicData.bio}
          location={publicData.location}
          counts={previewCounts}
          friends={ownFriends}
          photoAlbums={previewPhotoAlbums}
          photoActions={() => []}
          posts={timelinePosts(true)}
          onBack={() => setView("profile")}
          onMenu={() => undefined}
          previewExit={() => setView("profile")}
          actions={
            <div className="grid grid-cols-2 gap-2.5" aria-label="Public profile actions preview">
              <button
                type="button"
                disabled
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white opacity-70"
              >
                <UserPlus className="h-5 w-5" aria-hidden /> Add friend
              </button>
              <button
                type="button"
                disabled
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] opacity-70 dark:bg-[#2b1116] dark:text-[#ffd3c0]"
              >
                <UserCheck className="h-5 w-5" aria-hidden /> Follow
              </button>
            </div>
          }
        />
        {viewerPhoto && (
          <PictureViewer
            src={viewerPhoto.url}
            authorName={viewerPhoto.authorName}
            authorVerified={viewerPhoto.authorVerified}
            caption={viewerPhoto.caption}
            likeCount={viewerPhoto.likeCount}
            liked={viewerPhoto.liked}
            commentCount={viewerPhoto.commentCount}
            actions={[]}
            onClose={() => setViewerPhoto(undefined)}
          />
        )}
      </main>
    );
  }

  if (view === "close-friends") {
    return (
      <AudienceSelector
        value={{ audience: "close_friends", includeIds: [], excludeIds: [] }}
        friends={audienceFriends}
        closeFriendIds={closeFriendIds}
        onCloseFriendsChange={async (ids) => {
          await setCloseFriends(ids);
          await refreshCommunity();
        }}
        onClose={() => setView("menu")}
        onDone={() => {
          setNotice("Close Friends list saved. Only you can see this list.");
        }}
      />
    );
  }

  if (view === "helper" && communityData?.isHelper) {
    return (
      <main className="page-shell">
        <button
          type="button"
          onClick={() => setView("profile")}
          className="flex items-center gap-2 font-extrabold text-[#7b1e2b]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden /> Back
        </button>
        <h1 className="mt-3 text-2xl font-black">Helper panel</h1>
        <div className="mt-4">
          <AdminPanel mode="helper" />
        </div>
      </main>
    );
  }

  if (view === "pregnancy") {
    return (
      <main className="page-shell">
        <button
          type="button"
          onClick={() => {
            setView("profile");
            setEditing(false);
          }}
          className="flex items-center gap-2 font-extrabold text-[#7b1e2b]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden /> Back
        </button>
        <h1 className="mt-3 text-2xl font-black">My pregnancy details</h1>
        <p className="mt-1 text-sm font-bold text-muted">Only you can see this.</p>
        {editing ? (
          <EditDetails
            data={data}
            today={today}
            onDone={() => {
              setEditing(false);
              void refresh();
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <div className="mt-5 space-y-3.5">
            <SurfaceCard>
              {card.kind === "pregnancy" ? (
                <>
                  <p className="text-[20px] leading-tight font-extrabold">
                    {weeksAndDays(card.age)}
                  </p>
                  <p className="mt-1">
                    {trimesterName(card.age.trimester)} · Due {formatCalendarDate(card.dueDate)}
                  </p>
                </>
              ) : card.kind === "baby" && data.baby_birth_date ? (
                <p>Baby born {formatCalendarDate(parseIsoDate(data.baby_birth_date) ?? today)}</p>
              ) : (
                <p>Add your last period or due date to see your week.</p>
              )}
              <OutlineButton
                type="button"
                className="mt-4"
                onClick={() => void navigate({ to: "/pregnancy-date" })}
              >
                Edit date
              </OutlineButton>
            </SurfaceCard>
            <LineCard>
              <DetailRow
                icon={<User className="h-5 w-5" aria-hidden />}
                label="Stage"
                value={stageLabel}
              />
              <DetailRow
                icon={<MapPin className="h-5 w-5" aria-hidden />}
                label="State"
                value={data.state}
              />
              <DetailRow
                icon={<Baby className="h-5 w-5" aria-hidden />}
                label="First baby"
                value={data.first_baby === null ? null : data.first_baby ? "Yes" : "No"}
              />
              {data.baby_birth_date ? (
                <DetailRow
                  icon={<CalendarDays className="h-5 w-5" aria-hidden />}
                  label="Baby's birth date"
                  value={formatCalendarDate(parseIsoDate(data.baby_birth_date) ?? today)}
                />
              ) : null}
            </LineCard>
            <PrimaryButton type="button" onClick={() => setEditing(true)}>
              Edit details
            </PrimaryButton>
          </div>
        )}
      </main>
    );
  }

  if (view === "admin") {
    return (
      <main className="page-shell">
        <button
          type="button"
          onClick={() => setView("profile")}
          className="flex items-center gap-2 font-extrabold text-[#7b1e2b]"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden /> Back
        </button>
        <h1 className="mt-3 text-2xl font-black">Admin panel</h1>
        <div className="mt-4">
          <AdminPanel />
        </div>
      </main>
    );
  }

  return (
    <main>
      <input
        ref={storyInput}
        type="file"
        accept="image/*"
        aria-label="Choose story picture"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          if (!publicData?.community_consent_at) {
            setNotice("Join Community first, then add a story.");
            return;
          }
          setBusy(true);
          void uploadCommunityPicture(userId, file, "story")
            .then((url) => createStory(userId, url))
            .then(refreshCommunity)
            .then(() => setNotice("Your story is live for 24 hours."))
            .catch(() => setNotice("Story did not go through. Try again."))
            .finally(() => setBusy(false));
        }}
      />
      <input
        ref={postInput}
        type="file"
        accept="image/*"
        aria-label="Choose post picture"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) {
            setComposerFile(file);
            setComposerLifeEvent(false);
            setComposerOpen(true);
          }
        }}
      />
      {notice && (
        <p
          role="status"
          className="mx-4 mt-3 rounded-full bg-[#fff3ec] px-3 py-2 text-center text-sm font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
        >
          {notice}
        </p>
      )}
      <SocialProfile
        name={profileName}
        username={publicData?.username}
        isVerified={publicData?.is_verified}
        initials={initialsFor(profileName)}
        avatarUrl={publicData?.avatar_url ?? null}
        coverUrl={publicData?.cover_url}
        bio={publicData?.bio}
        location={publicData?.location}
        counts={counts}
        friends={ownFriends}
        photoAlbums={ownPhotoAlbums}
        onPostPhotos={() => postInput.current?.click()}
        photoActions={ownPhotoActions}
        onPhotoLike={(photo) => {
          const post = ownPosts.find((item) => item.id === photo.postId);
          if (post)
            void runPhotoAction(
              () => setLike(userId, post.id, !post.likedByMe),
              post.likedByMe ? "Like removed." : "Post liked.",
            );
        }}
        posts={timelinePosts()}
        onBack={() => void navigate({ to: "/community" })}
        onMenu={() => setView("menu")}
        onOpenFriend={() => void navigate({ to: "/community" })}
        coverControl={
          <CoverPictureButton
            userId={userId}
            profile={publicData}
            onSaved={refreshCommunity}
            onViewCover={() => {
              const photo = ownPhotoAlbums
                .flatMap((album) => album.photos)
                .find((item) => item.currentCover);
              if (photo) setViewerPhoto(photo);
            }}
          />
        }
        avatarControl={
          <span className="block h-36 w-36 rounded-full border-4 border-white bg-white dark:border-black dark:bg-black">
            <ProfilePictureButton
              userId={userId}
              profile={publicData}
              initials={initialsFor(profileName)}
              onSaved={refreshCommunity}
              size="h-full w-full text-3xl"
              pictureLabel={`Open ${profileName} profile picture`}
              onOpenPicture={() => {
                const photo = ownPhotoAlbums
                  .flatMap((album) => album.photos)
                  .find((item) => item.currentAvatar);
                if (photo) setViewerPhoto(photo);
              }}
            />
          </span>
        }
        actions={
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setView("edit-public")}
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white"
            >
              <Pencil className="h-5 w-5" aria-hidden /> Edit profile
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => storyInput.current?.click()}
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] disabled:opacity-50 dark:bg-[#2b1116] dark:text-[#ffd3c0]"
            >
              <Plus className="h-5 w-5" aria-hidden /> Add to story
            </button>
          </div>
        }
        composer={
          <ComposerBar
            avatar={avatar}
            onOpen={() => {
              setComposerFile(undefined);
              setComposerLifeEvent(false);
              setComposerOpen(true);
            }}
            onPhoto={() => postInput.current?.click()}
            onStory={() => storyInput.current?.click()}
            onLifeEvent={() => {
              setComposerFile(undefined);
              setComposerLifeEvent(true);
              setComposerOpen(true);
            }}
          />
        }
      />

      {view === "menu" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Profile menu"
          className="fixed inset-0 z-[60] bg-black/50"
          onClick={() => setView("profile")}
        >
          <div
            className="absolute right-0 bottom-0 left-0 mx-auto max-h-[92vh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-white p-4 pb-8 text-black dark:bg-[#171717] dark:text-white"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-xl font-black">Profile menu</h2>
            <div className="mt-3 divide-y divide-black/10 dark:divide-white/15">
              <ProfileMenuRow
                icon={<Eye className="h-5 w-5" aria-hidden />}
                label="View as public"
                onClick={() => {
                  if (!publicData?.community_consent_at) {
                    setNotice(
                      "Join Community first. Until then, other mothers cannot see a public profile for you.",
                    );
                    setView("profile");
                    return;
                  }
                  if (publicData.username_ready && !publicData.username) {
                    setNotice(
                      "Finish your username in Community first, then View as public will show it.",
                    );
                    setView("profile");
                    return;
                  }
                  setView("preview");
                }}
              />
              <div className="py-3">
                <InviteMotherButton
                  username={publicData?.username}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white"
                  onNotice={setNotice}
                />
              </div>
              {communityData && (
                <ProfileMenuRow
                  icon={<Star className="h-5 w-5" aria-hidden />}
                  label="Close Friends"
                  onClick={() => setView("close-friends")}
                />
              )}
              {communityData?.isHelper && (
                <ProfileMenuRow
                  icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
                  label="Helper panel"
                  onClick={() => setView("helper")}
                />
              )}
              <ProfileMenuRow
                icon={<Bookmark className="h-5 w-5" aria-hidden />}
                label="Saved posts"
                onClick={() => void navigate({ to: "/community", search: { tab: "saved" } })}
              />
              <ProfileMenuRow
                icon={<Heart className="h-5 w-5" aria-hidden />}
                label="My pregnancy details"
                onClick={() => setView("pregnancy")}
              />
              {communityAdmin.data && (
                <ProfileMenuRow
                  icon={<ChartNoAxesColumn className="h-5 w-5" aria-hidden />}
                  label="Admin panel"
                  onClick={() => setView("admin")}
                />
              )}
              <ProfileMenuRow
                icon={<Settings className="h-5 w-5" aria-hidden />}
                label="Settings"
                onClick={() => void navigate({ to: "/settings" })}
              />
              <ProfileMenuRow
                icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
                label="Privacy policy"
                onClick={() => void navigate({ to: "/privacy" })}
              />
              <ProfileMenuRow
                icon={<FileText className="h-5 w-5" aria-hidden />}
                label="Terms of use"
                onClick={() => void navigate({ to: "/terms" })}
              />
              <ProfileMenuRow
                icon={<LogOut className="h-5 w-5" aria-hidden />}
                label="Log out"
                danger
                onClick={() => void onLogOut()}
              />
            </div>
          </div>
        </div>
      )}

      {view === "edit-public" && (
        <EditPublicProfile
          userId={userId}
          profile={publicData}
          fallbackName={data.full_name ?? ""}
          backendMissing={publicProfile.data?.backendMissing ?? false}
          onClose={() => setView("profile")}
          onSaved={async () => {
            await refreshCommunity();
            setView("profile");
            setNotice("Profile saved.");
          }}
        />
      )}

      {viewerPhoto && (
        <PictureViewer
          src={viewerPhoto.url}
          authorName={viewerPhoto.authorName}
          authorVerified={viewerPhoto.authorVerified}
          caption={viewerPhoto.caption}
          likeCount={viewerPhoto.likeCount}
          liked={viewerPhoto.liked}
          commentCount={viewerPhoto.commentCount}
          actions={ownPhotoActions(viewerPhoto)}
          onClose={() => setViewerPhoto(undefined)}
          onLike={
            viewerPhoto.postId
              ? () => {
                  const post = ownPosts.find((item) => item.id === viewerPhoto.postId);
                  if (post)
                    void runPhotoAction(
                      () => setLike(userId, post.id, !post.likedByMe),
                      post.likedByMe ? "Like removed." : "Post liked.",
                    );
                }
              : undefined
          }
        />
      )}
      {composerOpen && (
        <FullCreatePostPage
          name={profileName}
          isVerified={publicData?.is_verified}
          avatar={avatar}
          busy={busy}
          initialLifeEvent={composerLifeEvent}
          initialFile={composerFile}
          initialAudience={defaultAudience}
          audienceFriends={audienceFriends}
          closeFriendIds={closeFriendIds}
          onCloseFriendsChange={async (ids) => {
            await setCloseFriends(ids);
            await refreshCommunity();
          }}
          onClose={() => {
            setComposerOpen(false);
            setComposerFile(undefined);
          }}
          onPublish={publish}
        />
      )}
      {editAudienceOpen && editingPostId && (
        <AudienceSelector
          value={editAudience}
          friends={audienceFriends}
          closeFriendIds={closeFriendIds}
          onCloseFriendsChange={async (ids) => {
            await setCloseFriends(ids);
            await refreshCommunity();
          }}
          onClose={() => setEditAudienceOpen(false)}
          onDone={(selection) => setEditAudience(selection)}
        />
      )}
      {changeAudiencePostId &&
        (() => {
          const target = ownPosts.find((post) => post.id === changeAudiencePostId);
          if (!target) return null;
          return (
            <AudienceSelector
              value={selectionForPost(target)}
              friends={audienceFriends}
              closeFriendIds={closeFriendIds}
              onCloseFriendsChange={async (ids) => {
                await setCloseFriends(ids);
                await refreshCommunity();
              }}
              onClose={() => setChangeAudiencePostId(undefined)}
              onDone={async (selection) => {
                const ok = await runPhotoAction(async () => {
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

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: string | null;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-line py-3 last:border-b-0 last:pb-0">
      <span
        aria-hidden
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-foreground"
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-muted">{label}</p>
        {value ? (
          <p className="text-base font-bold text-foreground">{value}</p>
        ) : (
          <p className="text-base text-muted">Not set</p>
        )}
      </div>
    </div>
  );
}

function LinkRow({
  to,
  icon,
  label,
}: {
  to: "/settings" | "/privacy" | "/terms";
  icon: ReactNode;
  label: string;
}) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 border-b border-line py-3 first:pt-0 last:border-b-0 last:pb-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span
        aria-hidden
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-foreground"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1 text-base font-bold text-foreground">{label}</span>
      <ChevronRight className="h-6 w-6 shrink-0 text-foreground" aria-hidden />
    </Link>
  );
}

function EditDetails({
  data,
  today,
  onDone,
  onCancel,
}: {
  data: FullProfile;
  today: ReturnType<typeof todayInLocalTimeZone>;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { user } = useAuth();
  const [fullName, setFullName] = useState(data.full_name ?? "");
  const [stage, setStage] = useState<LifeStage | null>(data.stage);
  const [firstBaby, setFirstBaby] = useState<boolean | null>(data.first_baby);
  const [state, setState] = useState(data.state ?? "");
  const [babyBirthDate, setBabyBirthDate] = useState(data.baby_birth_date ?? "");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const birth = parseIsoDate(babyBirthDate);
  const birthError =
    stage === "new_mother" && birth && daysBetween(birth, today) < 0
      ? "The birth date can't be in the future."
      : undefined;
  const nameError = fullName.trim() ? undefined : "Please enter your name.";

  async function onSave() {
    if (!user || saving || birthError || nameError) return;
    const changes = detailsUpdate({
      fullName,
      stage,
      firstBaby,
      state,
      babyBirthDate,
    });
    setSaving(true);
    setSaveError(null);
    try {
      if (Object.keys(changes).length > 0) {
        await updateMyPrivateProfile(user.id, changes);
      }
      onDone();
    } catch (e) {
      setSaveError(friendlySaveError(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-4 space-y-4">
      <FormField id="fullName" label="Full name" error={nameError}>
        <TextInput
          id="fullName"
          name="fullName"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          autoComplete="name"
        />
      </FormField>

      <div className="space-y-2">
        <p id="stage-label" className="block text-[15px] font-bold text-foreground">
          Stage
        </p>
        <div role="radiogroup" aria-labelledby="stage-label" className="space-y-3">
          {LIFE_STAGES.map((s) => (
            <ChoiceButton
              key={s.value}
              selected={stage === s.value}
              onClick={() => setStage(s.value)}
            >
              {s.label}
            </ChoiceButton>
          ))}
        </div>
      </div>

      {stage === "new_mother" ? (
        <FormField id="babyBirthDate" label="Baby's birth date" error={birthError}>
          <DateInput
            id="babyBirthDate"
            name="babyBirthDate"
            value={babyBirthDate}
            displayValue={birth ? formatCalendarDate(birth) : null}
            max={toIsoDate(today)}
            onChange={(e) => setBabyBirthDate(e.target.value)}
            aria-invalid={Boolean(birthError)}
          />
        </FormField>
      ) : null}

      <div className="space-y-2">
        <p id="first-baby-label" className="block text-[15px] font-bold text-foreground">
          First baby
        </p>
        <div role="radiogroup" aria-labelledby="first-baby-label" className="flex gap-3">
          <ChoiceButton selected={firstBaby === true} onClick={() => setFirstBaby(true)}>
            Yes
          </ChoiceButton>
          <ChoiceButton selected={firstBaby === false} onClick={() => setFirstBaby(false)}>
            No
          </ChoiceButton>
        </div>
      </div>

      <FormField id="state" label="State">
        <SelectInput
          id="state"
          name="state"
          value={state}
          onChange={(e) => setState(e.target.value)}
        >
          <option value="">Choose your state</option>
          {NIGERIAN_STATES.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </SelectInput>
      </FormField>

      <div className="space-y-3 pt-2">
        <FormError message={saveError} />
        <PrimaryButton
          type="button"
          disabled={saving || Boolean(birthError) || Boolean(nameError)}
          aria-busy={saving}
          onClick={() => void onSave()}
        >
          {saving ? (
            <>
              <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden />
              Saving…
            </>
          ) : (
            "Save"
          )}
        </PrimaryButton>
        <OutlineButton type="button" disabled={saving} onClick={onCancel}>
          Cancel
        </OutlineButton>
      </div>
    </div>
  );
}

function ProfileMenuRow({
  icon,
  label,
  onClick,
  danger = false,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-14 w-full items-center gap-3 text-left font-extrabold ${danger ? "text-[#7b1e2b]" : ""}`}
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
        {icon}
      </span>
      {label}
    </button>
  );
}

function EditPublicProfile({
  userId,
  profile,
  fallbackName,
  backendMissing,
  onClose,
  onSaved,
}: {
  userId: string;
  profile: OwnPublicProfile | null;
  fallbackName: string;
  backendMissing: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(profile?.display_name ?? fallbackName);
  const [username, setUsername] = useState(
    profile?.username ??
      (profile?.community_consent_at ? suggestUsername(profile.display_name ?? fallbackName) : ""),
  );
  const [usernameStatus, setUsernameStatus] = useState<"idle" | "checking" | UsernameAvailability>(
    "idle",
  );
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [location, setLocation] = useState(profile?.location ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useCommunityBackClose(true, onClose);

  const joined = Boolean(profile?.community_consent_at);
  const usernameReady = profile?.username_ready !== false;
  const locked = Boolean(profile?.username && usernameChangeLocked(profile.username_changed_at));
  const nextChange = formatUsernameChangeDate(profile?.username_changed_at);
  const nameError = name ? validateDisplayName(name) : null;
  const usernameError = username
    ? validateUsername(username)
    : joined
      ? "Choose a username."
      : null;
  const usernameBlocked =
    usernameStatus === "checking" ||
    usernameStatus === "taken" ||
    usernameStatus === "reserved" ||
    usernameStatus === "invalid";

  async function save() {
    if (backendMissing) {
      setMessage("Community database is not ready yet.");
      return;
    }
    if (nameError) {
      setMessage(nameError);
      return;
    }
    if (usernameReady && usernameError) {
      setMessage(usernameError);
      return;
    }
    if (usernameBlocked) {
      setMessage("Please choose an available username.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await savePublicProfile(userId, {
        display_name: name.trim() || fallbackName || "Mamagist mother",
        ...(usernameReady && (joined || username)
          ? { username: normalizeUsername(username) || null }
          : {}),
        bio: bio.trim() || null,
        location: location.trim() || null,
      });
      await onSaved();
    } catch (error) {
      setMessage(
        error instanceof Error && error.message
          ? error.message
          : "Could not save. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Edit profile"
      className="fixed inset-0 z-[60] overflow-y-auto bg-white text-black dark:bg-black dark:text-white"
    >
      <div className="mx-auto w-full max-w-[430px] px-4 pt-4 pb-10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Back from edit profile"
            onClick={onClose}
            className="grid h-11 w-11 place-items-center"
          >
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
          <h2 className="text-xl font-black">Edit profile</h2>
        </div>
        <p className="mt-2 text-sm font-bold text-black/60 dark:text-white/60">
          Name, username, profile picture, cover photo, bio and location show in Community. Bio and
          location show only if you add them.
        </p>
        <div className="mt-5 space-y-4">
          <FormField id="communityName" label="Name other mothers will see">
            <TextInput id="communityName" value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          {nameError && (
            <p role="alert" className="text-sm font-bold text-[#7b1e2b]">
              {nameError}
            </p>
          )}
          <UsernameField
            id="communityUsername"
            value={username}
            currentUsername={profile?.username}
            checkAvailability={checkUsernameAvailability}
            onStatusChange={setUsernameStatus}
            onChange={(value) => setUsername(normalizeUsername(value))}
            disabled={!usernameReady || locked}
            helper={
              !usernameReady
                ? "Username will be ready after the Community database update."
                : locked && nextChange
                  ? `Username can be changed once every 30 days. Next change is ${nextChange}.`
                  : joined
                    ? "Username can be changed once every 30 days."
                    : "You can choose it now or when you join Community."
            }
          />
          {locked && nextChange && (
            <p className="text-sm font-bold text-black/60 dark:text-white/65">
              Your username is locked until {nextChange}.
            </p>
          )}
          <FormField id="communityBio" label="Bio (optional)">
            <TextInput
              id="communityBio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell mothers a little about you"
            />
          </FormField>
          <FormField id="communityLocation" label="Location (optional)">
            <TextInput
              id="communityLocation"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Only if you want people to see it"
            />
          </FormField>
          {message && (
            <p role="alert" className="font-bold text-[#7b1e2b]">
              {message}
            </p>
          )}
          <PrimaryButton
            type="button"
            disabled={
              saving ||
              Boolean(nameError) ||
              (usernameReady && Boolean(usernameError)) ||
              usernameBlocked
            }
            onClick={() => void save()}
          >
            {saving ? "Saving..." : "Save profile"}
          </PrimaryButton>
          <OutlineButton type="button" disabled={saving} onClick={onClose}>
            Cancel
          </OutlineButton>
        </div>
      </div>
    </div>
  );
}
