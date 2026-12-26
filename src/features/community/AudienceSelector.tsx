import {
  ArrowLeft,
  ChevronDown,
  Globe2,
  Lock,
  Search,
  Star,
  UserMinus,
  UserPlus,
  Users,
  UsersRound,
} from "lucide-react";
import { useMemo, useState } from "react";

import {
  audienceDescription,
  audienceLabel,
  type AudiencePerson,
  type AudienceSelection,
  type PostAudience,
} from "./audience";
import { useCommunityBackClose } from "./PostMedia";

const OPTIONS: { value: PostAudience; label: string; Icon: typeof Globe2 }[] = [
  { value: "public", label: "Public", Icon: Globe2 },
  { value: "friends", label: "Friends", Icon: Users },
  { value: "close_friends", label: "Close Friends", Icon: Star },
  { value: "exclude", label: "Don't show to...", Icon: UserMinus },
  { value: "include", label: "Only show to...", Icon: UserPlus },
  { value: "only_me", label: "Only me", Icon: Lock },
];

export function AudienceIcon({ audience }: { audience: PostAudience | "circle" }) {
  const Icon =
    audience === "circle"
      ? UsersRound
      : audience === "friends"
        ? Users
        : audience === "close_friends"
          ? Star
          : audience === "only_me"
            ? Lock
            : audience === "include"
              ? UserPlus
              : audience === "exclude"
                ? UserMinus
                : Globe2;
  const label =
    audience === "circle" ? "Circle members post" : `${audienceLabel({ audience })} post`;
  return <Icon className="h-3.5 w-3.5" aria-label={label} />;
}

export function AudiencePill({
  selection,
  circleName,
  onClick,
}: {
  selection: AudienceSelection;
  circleName?: string | null;
  onClick?: () => void;
}) {
  const label = circleName ? "Circle members" : audienceLabel(selection);
  const content = (
    <>
      <AudienceIcon audience={circleName ? "circle" : selection.audience} />
      {label}
      {!circleName && <ChevronDown className="h-3.5 w-3.5" aria-hidden />}
    </>
  );
  const className =
    "mt-0.5 inline-flex min-h-8 items-center gap-1 rounded-full bg-black/5 px-2.5 py-0.5 text-xs font-extrabold dark:bg-white/10";
  return circleName || !onClick ? (
    <span className={className}>{content}</span>
  ) : (
    <button
      type="button"
      aria-label="Choose who can see your post"
      onClick={onClick}
      className={className}
    >
      {content}
    </button>
  );
}

function PersonAvatar({ person }: { person: AudiencePerson }) {
  return person.avatarUrl ? (
    <img src={person.avatarUrl} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#fff3ec] font-black text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
      {person.initials || person.name.slice(0, 1)}
    </span>
  );
}

export function AudienceSelector({
  value,
  friends,
  closeFriendIds,
  onCloseFriendsChange,
  onClose,
  onDone,
}: {
  value: AudienceSelection;
  friends: AudiencePerson[];
  closeFriendIds: string[];
  onCloseFriendsChange?: (ids: string[]) => Promise<void> | void;
  onClose: () => void;
  onDone: (selection: AudienceSelection) => Promise<void> | void;
}) {
  const [draft, setDraft] = useState<AudienceSelection>({
    audience: value.audience,
    includeIds: [...value.includeIds],
    excludeIds: [...value.excludeIds],
    setDefault: false,
  });
  const [closeIds, setCloseIds] = useState<string[]>([...closeFriendIds]);
  const [picker, setPicker] = useState<"include" | "exclude" | "close" | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useCommunityBackClose(true, () => {
    if (picker) setPicker(null);
    else onClose();
  });

  const shownFriends = useMemo(() => {
    const clean = query.trim().toLowerCase();
    return friends.filter(
      (person) =>
        !clean ||
        person.name.toLowerCase().includes(clean) ||
        person.username?.toLowerCase().includes(clean),
    );
  }, [friends, query]);

  const selectedIds =
    picker === "include" ? draft.includeIds : picker === "exclude" ? draft.excludeIds : closeIds;

  function togglePerson(id: string) {
    if (!picker) return;
    const next = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    if (picker === "include") setDraft((current) => ({ ...current, includeIds: next }));
    else if (picker === "exclude") setDraft((current) => ({ ...current, excludeIds: next }));
    else setCloseIds(next);
  }

  async function done() {
    if (busy) return;
    if (draft.audience === "include" && draft.includeIds.length === 0) {
      setError("Choose at least one friend, or choose another audience.");
      setPicker("include");
      return;
    }
    if (draft.audience === "exclude" && draft.excludeIds.length === 0) {
      setError("Choose who should not see this post, or choose another audience.");
      setPicker("exclude");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (onCloseFriendsChange && closeIds.join(",") !== closeFriendIds.join(",")) {
        await onCloseFriendsChange(closeIds);
      }
      await onDone(draft);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Audience could not save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Who can see your post"
      className="fixed inset-0 z-[90] overflow-y-auto bg-white text-black dark:bg-black dark:text-white"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-col">
        <header className="flex h-14 items-center px-2">
          <button
            type="button"
            aria-label="Back from audience"
            onClick={() => (picker ? setPicker(null) : onClose())}
            className="grid h-11 w-11 place-items-center"
          >
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
        </header>
        {!picker ? (
          <>
            <div className="px-5">
              <h2 className="text-[26px] leading-tight font-black">Who can see your post?</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-black/60 dark:text-white/65">
                Your post will appear in Feed, on your profile and in search results for the people
                you choose.
              </p>
            </div>
            <div className="mt-4">
              {OPTIONS.map(({ value: option, label, Icon }) => (
                <div key={option}>
                  <button
                    type="button"
                    aria-pressed={draft.audience === option}
                    onClick={() => {
                      setDraft((current) => ({ ...current, audience: option }));
                      if (option === "include" || option === "exclude") setPicker(option);
                    }}
                    className="flex min-h-[72px] w-full items-center gap-4 px-5 text-left"
                  >
                    <Icon className="h-8 w-8 shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-lg font-black">{label}</span>
                      <span className="block text-sm font-semibold text-black/55 dark:text-white/60">
                        {audienceDescription(option)}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${draft.audience === option ? "border-[#7b1e2b]" : "border-black/35 dark:border-white/40"}`}
                    >
                      {draft.audience === option && (
                        <span className="h-3.5 w-3.5 rounded-full bg-[#7b1e2b]" />
                      )}
                    </span>
                  </button>
                  {option === "close_friends" && (
                    <button
                      type="button"
                      onClick={() => setPicker("close")}
                      className="ml-[84px] pb-2 text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]"
                    >
                      {closeIds.length ? `Edit list · ${closeIds.length}` : "Create your list"}
                    </button>
                  )}
                </div>
              ))}
            </div>
            {error && (
              <p className="px-5 pt-2 font-bold text-[#7b1e2b] dark:text-[#ffd3c0]">{error}</p>
            )}
            <div className="mt-auto px-5 pt-6 pb-6">
              <label className="mb-4 flex items-center gap-3 font-bold">
                <input
                  type="checkbox"
                  checked={Boolean(draft.setDefault)}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, setDefault: event.target.checked }))
                  }
                  className="h-6 w-6 accent-[#7b1e2b]"
                />
                Set as default audience
              </label>
              <button
                type="button"
                disabled={busy}
                onClick={() => void done()}
                className="h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
              >
                {busy ? "Saving..." : "Done"}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="px-5">
              <h2 className="text-[24px] font-black">
                {picker === "close"
                  ? "Close Friends"
                  : picker === "include"
                    ? "Only show to..."
                    : "Don't show to..."}
              </h2>
              <p className="mt-1 text-sm font-semibold text-black/55 dark:text-white/60">
                {picker === "close"
                  ? "Only you can see this list."
                  : "Choose from your Mamagist friends."}
              </p>
              <label className="mt-4 flex h-12 items-center gap-2 rounded-full bg-black/5 px-4 dark:bg-white/10">
                <Search className="h-5 w-5" aria-hidden />
                <input
                  aria-label="Search friends"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search friends"
                  className="min-w-0 flex-1 bg-transparent font-semibold outline-none"
                />
              </label>
            </div>
            <div className="mt-3 flex-1">
              {shownFriends.length === 0 ? (
                <p className="px-5 py-6 font-bold text-black/55 dark:text-white/60">
                  No friends found. Add friends first.
                </p>
              ) : (
                shownFriends.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    aria-pressed={selectedIds.includes(person.id)}
                    onClick={() => togglePerson(person.id)}
                    className="flex min-h-16 w-full items-center gap-3 px-5 text-left"
                  >
                    <PersonAvatar person={person} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-extrabold">{person.name}</span>
                      {person.username && (
                        <span className="block truncate text-sm font-semibold text-black/50 dark:text-white/55">
                          @{person.username}
                        </span>
                      )}
                    </span>
                    <span
                      aria-hidden
                      className={`grid h-7 w-7 place-items-center rounded-full border-2 ${selectedIds.includes(person.id) ? "border-[#7b1e2b] bg-[#7b1e2b] text-white" : "border-black/35 dark:border-white/40"}`}
                    >
                      {selectedIds.includes(person.id) ? "✓" : ""}
                    </span>
                  </button>
                ))
              )}
            </div>
            {error && (
              <p className="px-5 pb-2 font-bold text-[#7b1e2b] dark:text-[#ffd3c0]">{error}</p>
            )}
            <div className="px-5 pb-6">
              <button
                type="button"
                onClick={() => setPicker(null)}
                className="h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white"
              >
                Done
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
