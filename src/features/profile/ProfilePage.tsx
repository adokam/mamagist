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
  MessageCircle,
  Settings,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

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
import { InstallAppButton } from "@/features/pwa/InstallAppButton";
import {
  initialsFor,
  isMissingBackendError,
  loadCommunity,
  loadCommunityAdminStatus,
  loadOwnPublicProfile,
  savePublicProfile,
  type CommunityData,
  type OwnPublicProfile,
} from "@/features/community/communityApi";
import { useCommunityBackClose } from "@/features/community/PostMedia";
import { ProfilePictureButton } from "@/features/community/ProfilePictureEditor";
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
  const [adminOpen, setAdminOpen] = useState(false);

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

  return (
    <main className="page-shell">
      <div className="flex flex-col items-center text-center">
        <ProfilePictureButton
          userId={userId}
          profile={publicProfile.data?.profile ?? null}
          initials={initial}
          onSaved={() => publicProfile.refetch()}
        />
        <p className="mt-2 text-sm font-bold text-muted">Tap your picture to update it</p>
        <h1 className="mt-3 text-2xl leading-tight font-extrabold text-foreground">
          {displayName}
        </h1>
        {stageLabel ? (
          <span className="mt-2 inline-flex rounded-full bg-accent px-3 py-1 text-[13px] font-bold text-ink">
            {stageLabel}
          </span>
        ) : null}
      </div>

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
        <div className="mt-6 space-y-3.5">
          <SurfaceCard>
            {card.kind === "pregnancy" ? (
              <>
                <p className="text-[20px] leading-tight font-extrabold text-foreground">
                  {weeksAndDays(card.age)}
                </p>
                <p className="mt-1 text-base text-foreground">
                  {trimesterName(card.age.trimester)} · Due {formatCalendarDate(card.dueDate)}
                </p>
                <OutlineButton
                  type="button"
                  className="mt-4"
                  onClick={() => void navigate({ to: "/pregnancy-date" })}
                >
                  Edit date
                </OutlineButton>
              </>
            ) : card.kind === "baby" && data.baby_birth_date ? (
              <p className="text-base leading-relaxed text-foreground">
                Baby born {formatCalendarDate(parseIsoDate(data.baby_birth_date) ?? today)}
              </p>
            ) : (
              <>
                <p className="text-base leading-relaxed text-foreground">
                  Add your last period or due date to see your week.
                </p>
                <OutlineButton
                  type="button"
                  className="mt-4"
                  onClick={() => void navigate({ to: "/pregnancy-date" })}
                >
                  Edit date
                </OutlineButton>
              </>
            )}
          </SurfaceCard>

          <LineCard>
            <h2 className="text-[20px] leading-tight font-extrabold text-foreground">
              Your details
            </h2>
            <div className="mt-1">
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
            </div>
          </LineCard>
          <PublicProfileCard
            userId={userId}
            profile={publicProfile.data?.profile ?? null}
            backendMissing={publicProfile.data?.backendMissing ?? false}
            fallbackName={data.full_name ?? ""}
            onSaved={() => void publicProfile.refetch()}
          />
          <PrimaryButton type="button" onClick={() => setEditing(true)}>
            Edit details
          </PrimaryButton>

          <LineCard>
            <Link
              to="/community"
              search={{ view: "saved" }}
              className="flex items-center gap-3 border-b border-line py-3 first:pt-0 last:border-b-0 last:pb-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-foreground">
                <Bookmark className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 text-base font-bold text-foreground">Saved posts</span>
              <ChevronRight className="h-6 w-6 shrink-0 text-foreground" aria-hidden />
            </Link>
            {communityAdmin.data && (
              <button
                type="button"
                aria-expanded={adminOpen}
                onClick={() => setAdminOpen((open) => !open)}
                className="flex w-full items-center gap-3 border-b border-line py-3 text-left last:border-b-0 last:pb-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-foreground">
                  <ChartNoAxesColumn className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1 text-base font-bold text-foreground">Admin panel</span>
                <ChevronRight className="h-6 w-6 shrink-0 text-foreground" aria-hidden />
              </button>
            )}
            <LinkRow
              to="/settings"
              icon={<Settings className="h-5 w-5" aria-hidden />}
              label="Settings"
            />
            <InstallAppButton variant="profile" />
            <LinkRow
              to="/privacy"
              icon={<ShieldCheck className="h-5 w-5" aria-hidden />}
              label="Privacy policy"
            />
            <LinkRow
              to="/terms"
              icon={<FileText className="h-5 w-5" aria-hidden />}
              label="Terms of use"
            />
          </LineCard>

          {communityAdmin.data && adminOpen && <AdminPanel />}

          <OutlineButton type="button" onClick={() => void onLogOut()}>
            Log out
          </OutlineButton>
        </div>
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


function PublicProfileCard({
  userId,
  profile,
  backendMissing,
  fallbackName,
  onSaved,
}: {
  userId: string;
  profile: OwnPublicProfile | null;
  backendMissing: boolean;
  fallbackName: string;
  onSaved: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [name, setName] = useState(profile?.display_name ?? fallbackName);
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [location, setLocation] = useState(profile?.location ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (editing) return;
    setName(profile?.display_name ?? fallbackName);
    setBio(profile?.bio ?? "");
    setLocation(profile?.location ?? "");
  }, [editing, fallbackName, profile]);

  async function save() {
    if (backendMissing) {
      setMessage("Community database is not ready yet.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      await savePublicProfile(userId, {
        display_name: name.trim() || fallbackName || "Mamagist mother",
        bio: bio.trim() || null,
        location: location.trim() || null,
        avatar_url: profile?.avatar_url ?? null,
      });
      setEditing(false);
      setMessage("Name, bio and location saved.");
      onSaved();
    } catch {
      setMessage("Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <LineCard>
      <h2 className="text-[20px] leading-tight font-extrabold text-foreground">Profile picture, bio and location</h2>
      <p className="mt-1 text-sm text-muted">
        This is your one Mamagist profile. Name and picture show in Community. Bio and location show only if you add them.
      </p>
      {!editing ? (
        <div className="mt-3 space-y-2">
          {profile?.bio ? <p className="text-base text-foreground">{profile.bio}</p> : null}
          {profile?.location ? (
            <p className="flex items-center gap-2 text-base font-bold text-foreground">
              <MapPin className="h-5 w-5" aria-hidden /> {profile.location}
            </p>
          ) : null}
          {message ? <p className="font-bold text-primary">{message}</p> : null}
          <div className="flex items-center gap-3">
            <ProfilePictureButton
              userId={userId}
              profile={profile}
              initials={initialsFor(profile?.display_name || fallbackName || "Mamagist mother")}
              onSaved={onSaved}
              size="h-16 w-16 text-xl"
              label="Update profile picture from profile card"
            />
            <p className="text-sm font-bold text-muted">Tap picture or camera to change or remove it.</p>
          </div>
          <OutlineButton type="button" onClick={() => setEditing(true)}>
            Edit name, bio and location
          </OutlineButton>
          <OutlineButton
            type="button"
            onClick={() => {
              if (backendMissing) {
                setMessage("Community database is not ready yet, so there is no public view yet.");
                return;
              }
              if (!profile?.community_consent_at) {
                setMessage("Join Community first. Until then, other mothers cannot see a public profile for you.");
                return;
              }
              setMessage("");
              setPreviewOpen(true);
            }}
          >
            <Eye className="mr-2 h-5 w-5" aria-hidden /> View as public
          </OutlineButton>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <FormField id="communityName" label="Name other mothers will see">
            <TextInput id="communityName" value={name} onChange={(e) => setName(e.target.value)} />
          </FormField>
          <FormField id="communityBio" label="Bio (optional)">
            <TextInput id="communityBio" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Tell mothers a little about you" />
          </FormField>
          <FormField id="communityLocation" label="Location (optional)">
            <TextInput id="communityLocation" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Only if you want people to see it" />
          </FormField>
          {message ? <p className="font-bold text-primary">{message}</p> : null}
          <PrimaryButton type="button" disabled={saving} onClick={() => void save()}>
            {saving ? "Saving..." : "Save name, bio and location"}
          </PrimaryButton>
          <OutlineButton type="button" disabled={saving} onClick={() => setEditing(false)}>
            Cancel
          </OutlineButton>
        </div>
      )}
      {previewOpen && profile && (
        <PublicProfilePreview
          userId={userId}
          profile={profile}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </LineCard>
  );
}

function PublicProfilePreview({
  userId,
  profile,
  onClose,
}: {
  userId: string;
  profile: OwnPublicProfile;
  onClose: () => void;
}) {
  const [data, setData] = useState<CommunityData | null>();
  useCommunityBackClose(true, onClose);

  useEffect(() => {
    let cancelled = false;
    void loadCommunity(userId)
      .then((loaded) => {
        if (!cancelled) setData(loaded.mode === "real" ? loaded : null);
      })
      .catch(() => {
        if (!cancelled) setData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const name = profile.display_name?.trim() || "Mamagist mother";
  const posts = data
    ? data.posts.filter((post) => post.userId === userId && post.circleId === null)
    : [];
  const photos = [
    ...(profile.avatar_url ? [profile.avatar_url] : []),
    ...posts.flatMap((post) => (post.imageUrl ? [post.imageUrl] : [])),
    ...(data
      ? data.stories.filter((story) => story.userId === userId).map((story) => story.imageUrl)
      : []),
  ].filter((url, index, urls) => urls.indexOf(url) === index);
  const friends = data
    ? data.publicFriendships.flatMap((item) => {
        const friendId =
          item.requesterId === userId
            ? item.addresseeId
            : item.addresseeId === userId
              ? item.requesterId
              : null;
        const friend = friendId
          ? data.allPeople.find((person) => person.id === friendId)
          : undefined;
        return friend ? [friend] : [];
      })
    : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="View as public preview"
      className="fixed inset-0 z-50 overflow-y-auto bg-white text-black dark:bg-black dark:text-white"
    >
      <div className="mx-auto min-h-full w-full max-w-[430px] px-4 pt-4 pb-10">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 items-center gap-2 rounded-full bg-[#fff3ec] px-4 font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden /> Back to my profile
          </button>
          <span className="min-w-0 flex-1" />
          <button
            type="button"
            aria-label="Close public preview"
            onClick={onClose}
            className="grid h-11 w-11 place-items-center rounded-full bg-black/5 dark:bg-white/10"
          >
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        <p className="mt-4 rounded-2xl bg-[#fff3ec] px-4 py-3 text-center text-sm font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
          Public preview. This is what other joined mothers see. No week, due date, stage, state
          or private details are here.
        </p>

        <div className="mt-6 flex flex-col items-center text-center">
          <span className="relative grid h-24 w-24 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-white text-2xl font-extrabold text-black dark:bg-[#fff3ec]">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              initialsFor(name)
            )}
          </span>
          <h2 className="mt-3 text-2xl font-black">{name}</h2>
          {profile.bio && <p className="mt-2 max-w-sm text-[15px] leading-relaxed">{profile.bio}</p>}
          {profile.location && (
            <p className="mt-2 flex items-center gap-1.5 font-bold text-[#7b1e2b]">
              <MapPin className="h-5 w-5" aria-hidden /> {profile.location}
            </p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5" aria-label="Public profile actions preview">
          <button type="button" disabled className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white opacity-70">
            <UserPlus className="h-5 w-5" aria-hidden /> Add friend
          </button>
          <button type="button" disabled className="flex h-11 items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] text-sm font-extrabold text-[#7b1e2b] opacity-70 dark:text-[#ffd3c0]">
            <MessageCircle className="h-5 w-5" aria-hidden /> Message
          </button>
          <button type="button" disabled className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#fff3ec] text-sm font-extrabold text-[#7b1e2b] opacity-70 dark:bg-[#2b1116] dark:text-[#ffd3c0]">
            <UserCheck className="h-5 w-5" aria-hidden /> Follow
          </button>
          <button type="button" disabled className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold opacity-70 dark:bg-white/10">
            <Flag className="h-5 w-5" aria-hidden /> Report
          </button>
          <button type="button" disabled className="flex h-11 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold text-[#7b1e2b] opacity-70 dark:bg-white/10">
            <Ban className="h-5 w-5" aria-hidden /> Block
          </button>
        </div>
        <p className="mt-2 text-center text-xs font-bold text-black/55 dark:text-white/55">
          Preview only. These buttons work on another mother profile, not on your own.
        </p>

        {data === undefined ? (
          <p className="mt-8 text-center font-bold text-black/55 dark:text-white/55">
            Loading your public posts, photos and friends...
          </p>
        ) : (
          <>
            <h3 className="mt-7 text-[22px] font-black">Photos</h3>
            {photos.length ? (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {photos.map((url) => (
                  <img
                    key={url}
                    src={url}
                    alt={`${name} photo`}
                    className="aspect-square w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]"
                  />
                ))}
              </div>
            ) : (
              <p className="mt-2 font-bold text-black/55 dark:text-white/55">No photos yet.</p>
            )}

            <h3 className="mt-7 text-[22px] font-black">Friends</h3>
            <div className="mt-3 space-y-2.5">
              {friends.length ? (
                friends.map((friend) => (
                  <div
                    key={friend.id}
                    className="flex items-center gap-2.5 rounded-2xl border border-black/10 bg-white p-2.5 dark:border-white/15 dark:bg-[#111111]"
                  >
                    <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-white text-sm font-extrabold text-black dark:bg-[#fff3ec]">
                      {friend.avatarUrl ? (
                        <img src={friend.avatarUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                      ) : (
                        friend.initials
                      )}
                    </span>
                    <span className="truncate text-[15px] font-extrabold">{friend.name}</span>
                  </div>
                ))
              ) : (
                <p className="font-bold text-black/55 dark:text-white/55">No friends to show.</p>
              )}
            </div>

            <h3 className="mt-7 text-[22px] font-black">Posts</h3>
            <div className="mt-3 space-y-3">
              {posts.length ? (
                posts.map((post) => (
                  <article key={post.id} className="rounded-2xl border border-black/10 p-3 dark:border-white/15">
                    {post.body && <p className="text-[15px] leading-relaxed">{post.body}</p>}
                    {post.imageUrl && (
                      <img
                        src={post.imageUrl}
                        alt="Your public post picture"
                        className="mt-2 max-h-[560px] w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]"
                      />
                    )}
                  </article>
                ))
              ) : (
                <p className="font-bold text-black/55 dark:text-white/55">No posts yet.</p>
              )}
            </div>
            {data === null && (
              <p className="mt-4 text-center text-sm font-bold text-[#7b1e2b]">
                Posts, photos and friends could not load just now. Name, picture, bio and location
                above are still the public part.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
