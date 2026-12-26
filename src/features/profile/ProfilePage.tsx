import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Baby,
  Ban,
  Bookmark,
  CalendarDays,
  ChartNoAxesColumn,
  ChevronRight,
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
  ShieldCheck,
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
  initialsFor,
  isMissingBackendError,
  loadCommunity,
  loadCommunityAdminStatus,
  loadOwnPublicProfile,
  savePublicProfile,
  uploadCommunityPicture,
  type CommunityData,
  type OwnPublicProfile,
} from "@/features/community/communityApi";
import { useCommunityBackClose } from "@/features/community/PostMedia";
import { ComposerBar, FullCreatePostPage, type CreatePostDraft } from "@/features/community/CreatePost";
import { CoverPictureButton, ProfilePictureButton } from "@/features/community/ProfilePictureEditor";
import { SocialProfile } from "@/features/community/SocialProfile";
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
  const [view, setView] = useState<"profile" | "menu" | "pregnancy" | "edit-public" | "admin" | "preview">("profile");
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerLifeEvent, setComposerLifeEvent] = useState(false);
  const [composerFile, setComposerFile] = useState<File>();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  useCommunityBackClose(view === "preview" || view === "menu", () => setView("profile"));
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
      try { return await loadCommunityAdminStatus(); }
      catch { return false; }
    },
  });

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
    queryKey: ["community-profile-data", userId],
    enabled: Boolean(userId),
    queryFn: () => loadCommunity(userId),
  });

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
  const communityData: CommunityData | null = community.data?.mode === "real" ? community.data : null;
  const profileName = publicData?.display_name?.trim() || data.full_name?.trim() || "Mamagist mother";
  const ownPosts = communityData ? communityData.posts.filter((post) => post.userId === userId && post.circleId === null) : [];
  const ownFriends = communityData ? communityData.publicFriendships.flatMap((item) => {
    const friendId = item.requesterId === userId ? item.addresseeId : item.addresseeId === userId ? item.requesterId : null;
    const friend = friendId ? communityData.allPeople.find((person) => person.id === friendId) : undefined;
    return friend ? [friend] : [];
  }) : [];
  const ownPhotos = [
    ...(publicData?.cover_url ? [publicData.cover_url] : []),
    ...(publicData?.avatar_url ? [publicData.avatar_url] : []),
    ...ownPosts.flatMap((post) => post.imageUrl ? [post.imageUrl] : []),
    ...(communityData ? communityData.stories.filter((story) => story.userId === userId).map((story) => story.imageUrl) : []),
  ].filter((url, index, urls) => urls.indexOf(url) === index);
  const counts = {
    friends: ownFriends.length,
    followers: (communityData?.follows ?? []).filter((item) => item.followingId === userId).length,
    following: (communityData?.follows ?? []).filter((item) => item.followerId === userId).length,
    posts: ownPosts.length,
  };
  const avatar = (
    <span className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-[#fff3ec] text-sm font-black text-[#7b1e2b]">
      {publicData?.avatar_url ? <img src={publicData.avatar_url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : initialsFor(profileName)}
    </span>
  );

  async function refreshCommunity() {
    await Promise.all([publicProfile.refetch(), community.refetch()]);
  }

  async function publish(draft: CreatePostDraft) {
    if (!publicData?.community_consent_at) { setNotice("Join Community first, then you can post."); return false; }
    setBusy(true);
    try {
      const imageUrl = draft.file ? await uploadCommunityPicture(userId, draft.file, "post") : null;
      await createPost(userId, draft.text, imageUrl, null, {
        kind: draft.lifeEvent ? "life_event" : "post",
        lifeEvent: draft.lifeEvent,
      });
      await refreshCommunity();
      setNotice(draft.lifeEvent ? "Your life event is live." : "Your post is live.");
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Post did not go through. Try again.");
      return false;
    } finally { setBusy(false); }
  }

  const timelinePosts = ownPosts.length ? ownPosts.map((post) => (
    <article key={post.id} className="border-b border-black/10 px-4 py-3 dark:border-white/15">
      <div className="flex items-center gap-3">
        {avatar}
        <div className="min-w-0">
          <p className="truncate text-[15px] font-extrabold">
            {profileName}
            {post.kind === "profile_picture" && <span className="font-semibold"> updated profile picture</span>}
            {post.kind === "cover_photo" && <span className="font-semibold"> updated cover photo</span>}
            {post.kind === "life_event" && post.lifeEvent && <span className="font-semibold"> · Life event: {post.lifeEvent}</span>}
          </p>
          <p className="text-xs text-black/55 dark:text-white/55">{new Date(post.createdAt).toLocaleDateString()}</p>
        </div>
      </div>
      {post.body && <p className="mt-2 text-[15px] leading-relaxed break-words whitespace-pre-wrap">{post.body}</p>}
      {post.imageUrl && <img src={post.imageUrl} alt="Your post picture" className="mt-2 max-h-[560px] w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]" />}
      <p className="mt-2 flex items-center gap-4 text-sm font-semibold text-black/65 dark:text-white/65">
        <span className="flex items-center gap-1.5"><Heart className="h-5 w-5" aria-hidden /> {post.likeCount}</span>
        <span className="flex items-center gap-1.5"><MessageCircle className="h-5 w-5" aria-hidden /> {post.comments.length} Comment</span>
      </p>
    </article>
  )) : <p className="px-4 py-6 text-center font-bold text-black/55 dark:text-white/55">No posts yet.</p>;

  if (view === "preview" && publicData) {
    return (
      <main className="-mx-4 -mt-4">
        <SocialProfile
          name={profileName}
          initials={initialsFor(profileName)}
          avatarUrl={publicData.avatar_url}
          coverUrl={publicData.cover_url}
          bio={publicData.bio}
          location={publicData.location}
          counts={counts}
          friends={ownFriends}
          photos={ownPhotos}
          posts={timelinePosts}
          onBack={() => setView("profile")}
          onMenu={() => undefined}
          previewExit={() => setView("profile")}
          actions={(
            <div className="grid grid-cols-2 gap-2.5" aria-label="Public profile actions preview">
              <button type="button" disabled className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white opacity-70"><UserPlus className="h-5 w-5" aria-hidden /> Add friend</button>
              <button type="button" disabled className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] opacity-70 dark:bg-[#2b1116] dark:text-[#ffd3c0]"><UserCheck className="h-5 w-5" aria-hidden /> Follow</button>
            </div>
          )}
        />
      </main>
    );
  }

  if (view === "pregnancy") {
    return (
      <main className="page-shell">
        <button type="button" onClick={() => { setView("profile"); setEditing(false); }} className="flex items-center gap-2 font-extrabold text-[#7b1e2b]"><ArrowLeft className="h-5 w-5" aria-hidden /> Back</button>
        <h1 className="mt-3 text-2xl font-black">My pregnancy details</h1>
        <p className="mt-1 text-sm font-bold text-muted">Only you can see this.</p>
        {editing ? (
          <EditDetails data={data} today={today} onDone={() => { setEditing(false); void refresh(); }} onCancel={() => setEditing(false)} />
        ) : (
          <div className="mt-5 space-y-3.5">
            <SurfaceCard>
              {card.kind === "pregnancy" ? (
                <>
                  <p className="text-[20px] leading-tight font-extrabold">{weeksAndDays(card.age)}</p>
                  <p className="mt-1">{trimesterName(card.age.trimester)} · Due {formatCalendarDate(card.dueDate)}</p>
                </>
              ) : card.kind === "baby" && data.baby_birth_date ? (
                <p>Baby born {formatCalendarDate(parseIsoDate(data.baby_birth_date) ?? today)}</p>
              ) : <p>Add your last period or due date to see your week.</p>}
              <OutlineButton type="button" className="mt-4" onClick={() => void navigate({ to: "/pregnancy-date" })}>Edit date</OutlineButton>
            </SurfaceCard>
            <LineCard>
              <DetailRow icon={<User className="h-5 w-5" aria-hidden />} label="Stage" value={stageLabel} />
              <DetailRow icon={<MapPin className="h-5 w-5" aria-hidden />} label="State" value={data.state} />
              <DetailRow icon={<Baby className="h-5 w-5" aria-hidden />} label="First baby" value={data.first_baby === null ? null : data.first_baby ? "Yes" : "No"} />
              {data.baby_birth_date ? <DetailRow icon={<CalendarDays className="h-5 w-5" aria-hidden />} label="Baby's birth date" value={formatCalendarDate(parseIsoDate(data.baby_birth_date) ?? today)} /> : null}
            </LineCard>
            <PrimaryButton type="button" onClick={() => setEditing(true)}>Edit details</PrimaryButton>
          </div>
        )}
      </main>
    );
  }

  if (view === "admin") {
    return (
      <main className="page-shell">
        <button type="button" onClick={() => setView("profile")} className="flex items-center gap-2 font-extrabold text-[#7b1e2b]"><ArrowLeft className="h-5 w-5" aria-hidden /> Back</button>
        <h1 className="mt-3 text-2xl font-black">Admin panel</h1>
        <div className="mt-4"><AdminPanel /></div>
      </main>
    );
  }

  return (
    <main className="-mx-4 -mt-4">
      <input ref={storyInput} type="file" accept="image/*" aria-label="Choose story picture" className="hidden" onChange={(event) => {
        const file = event.target.files?.[0]; event.target.value = "";
        if (!file) return;
        if (!publicData?.community_consent_at) { setNotice("Join Community first, then add a story."); return; }
        setBusy(true);
        void uploadCommunityPicture(userId, file, "story")
          .then((url) => createStory(userId, url))
          .then(refreshCommunity)
          .then(() => setNotice("Your story is live for 24 hours."))
          .catch(() => setNotice("Story did not go through. Try again."))
          .finally(() => setBusy(false));
      }} />
      <input ref={postInput} type="file" accept="image/*" aria-label="Choose post picture" className="hidden" onChange={(event) => {
        const file = event.target.files?.[0]; event.target.value = "";
        if (file) { setComposerFile(file); setComposerLifeEvent(false); setComposerOpen(true); }
      }} />
      {notice && <p role="status" className="mx-4 mt-3 rounded-full bg-[#fff3ec] px-3 py-2 text-center text-sm font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">{notice}</p>}
      <SocialProfile
        name={profileName}
        initials={initialsFor(profileName)}
        avatarUrl={publicData?.avatar_url ?? null}
        coverUrl={publicData?.cover_url}
        bio={publicData?.bio}
        location={publicData?.location}
        counts={counts}
        friends={ownFriends}
        photos={ownPhotos}
        posts={timelinePosts}
        onBack={() => void navigate({ to: "/community" })}
        onMenu={() => setView("menu")}
        onOpenFriend={() => void navigate({ to: "/community" })}
        coverControl={<CoverPictureButton userId={userId} profile={publicData} onSaved={refreshCommunity} />}
        avatarControl={(
          <span className="block h-28 w-28 rounded-full border-4 border-white bg-white dark:border-black dark:bg-black">
            <ProfilePictureButton userId={userId} profile={publicData} initials={initialsFor(profileName)} onSaved={refreshCommunity} size="h-full w-full text-3xl" />
          </span>
        )}
        actions={(
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={() => setView("edit-public")} className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white"><Pencil className="h-5 w-5" aria-hidden /> Edit profile</button>
            <button type="button" disabled={busy} onClick={() => storyInput.current?.click()} className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] disabled:opacity-50 dark:bg-[#2b1116] dark:text-[#ffd3c0]"><Plus className="h-5 w-5" aria-hidden /> Add to story</button>
          </div>
        )}
        composer={(
          <ComposerBar
            avatar={avatar}
            onOpen={() => { setComposerFile(undefined); setComposerLifeEvent(false); setComposerOpen(true); }}
            onPhoto={() => postInput.current?.click()}
            onStory={() => storyInput.current?.click()}
            onLifeEvent={() => { setComposerFile(undefined); setComposerLifeEvent(true); setComposerOpen(true); }}
          />
        )}
      />

      {view === "menu" && (
        <div role="dialog" aria-modal="true" aria-label="Profile menu" className="fixed inset-0 z-[60] bg-black/50" onClick={() => setView("profile")}>
          <div className="absolute right-0 bottom-0 left-0 mx-auto max-h-[92vh] w-full max-w-[430px] overflow-y-auto rounded-t-[28px] bg-white p-4 pb-8 text-black dark:bg-[#171717] dark:text-white" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-xl font-black">Profile menu</h2>
            <div className="mt-3 divide-y divide-black/10 dark:divide-white/15">
              <ProfileMenuRow icon={<Eye className="h-5 w-5" aria-hidden />} label="View as public" onClick={() => {
                if (!publicData?.community_consent_at) { setNotice("Join Community first. Until then, other mothers cannot see a public profile for you."); setView("profile"); return; }
                setView("preview");
              }} />
              <ProfileMenuRow icon={<Bookmark className="h-5 w-5" aria-hidden />} label="Saved posts" onClick={() => void navigate({ to: "/community", search: { view: "saved" } })} />
              <ProfileMenuRow icon={<Heart className="h-5 w-5" aria-hidden />} label="My pregnancy details" onClick={() => setView("pregnancy")} />
              {communityAdmin.data && <ProfileMenuRow icon={<ChartNoAxesColumn className="h-5 w-5" aria-hidden />} label="Admin panel" onClick={() => setView("admin")} />}
              <ProfileMenuRow icon={<Settings className="h-5 w-5" aria-hidden />} label="Settings" onClick={() => void navigate({ to: "/settings" })} />
              <ProfileMenuRow icon={<ShieldCheck className="h-5 w-5" aria-hidden />} label="Privacy policy" onClick={() => void navigate({ to: "/privacy" })} />
              <ProfileMenuRow icon={<FileText className="h-5 w-5" aria-hidden />} label="Terms of use" onClick={() => void navigate({ to: "/terms" })} />
              <ProfileMenuRow icon={<LogOut className="h-5 w-5" aria-hidden />} label="Log out" danger onClick={() => void onLogOut()} />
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
          onSaved={async () => { await refreshCommunity(); setView("profile"); setNotice("Profile saved."); }}
        />
      )}

      {composerOpen && (
        <FullCreatePostPage
          name={profileName}
          avatar={avatar}
          busy={busy}
          initialLifeEvent={composerLifeEvent}
          initialFile={composerFile}
          onClose={() => { setComposerOpen(false); setComposerFile(undefined); }}
          onPublish={publish}
        />
      )}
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


function ProfileMenuRow({ icon, label, onClick, danger = false }: { icon: ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className={`flex min-h-14 w-full items-center gap-3 text-left font-extrabold ${danger ? "text-[#7b1e2b]" : ""}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">{icon}</span>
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
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [location, setLocation] = useState(profile?.location ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  useCommunityBackClose(true, onClose);

  async function save() {
    if (backendMissing) { setMessage("Community database is not ready yet."); return; }
    setSaving(true); setMessage("");
    try {
      await savePublicProfile(userId, {
        display_name: name.trim() || fallbackName || "Mamagist mother",
        bio: bio.trim() || null,
        location: location.trim() || null,
      });
      await onSaved();
    } catch {
      setMessage("Could not save. Please try again.");
    } finally { setSaving(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Edit profile" className="fixed inset-0 z-[60] overflow-y-auto bg-white text-black dark:bg-black dark:text-white">
      <div className="mx-auto w-full max-w-[430px] px-4 pt-4 pb-10">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Back from edit profile" onClick={onClose} className="grid h-11 w-11 place-items-center"><ArrowLeft className="h-6 w-6" aria-hidden /></button>
          <h2 className="text-xl font-black">Edit profile</h2>
        </div>
        <p className="mt-2 text-sm font-bold text-black/60 dark:text-white/60">Name, profile picture, cover photo, bio and location show in Community. Bio and location show only if you add them.</p>
        <div className="mt-5 space-y-4">
          <FormField id="communityName" label="Name other mothers will see">
            <TextInput id="communityName" value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField id="communityBio" label="Bio (optional)">
            <TextInput id="communityBio" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell mothers a little about you" />
          </FormField>
          <FormField id="communityLocation" label="Location (optional)">
            <TextInput id="communityLocation" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Only if you want people to see it" />
          </FormField>
          {message && <p role="alert" className="font-bold text-[#7b1e2b]">{message}</p>}
          <PrimaryButton type="button" disabled={saving} onClick={() => void save()}>{saving ? "Saving..." : "Save profile"}</PrimaryButton>
          <OutlineButton type="button" disabled={saving} onClick={onClose}>Cancel</OutlineButton>
        </div>
      </div>
    </div>
  );
}
