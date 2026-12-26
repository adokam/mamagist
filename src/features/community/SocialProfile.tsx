import { ArrowLeft, MapPin, MoreHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";

export type SocialProfilePerson = {
  id: string;
  name: string;
  avatarUrl: string | null;
  initials: string;
};

type ProfileTab = "all" | "photos" | "friends";

export function SocialProfile({
  name,
  initials,
  avatarUrl,
  coverUrl,
  bio,
  location,
  counts,
  actions,
  friends,
  photos,
  posts,
  composer,
  avatarControl,
  coverControl,
  onBack,
  onMenu,
  onOpenFriend,
  previewExit,
}: {
  name: string;
  initials: string;
  avatarUrl: string | null;
  coverUrl?: string | null | undefined;
  bio?: string | null | undefined;
  location?: string | null | undefined;
  counts: { friends: number; followers: number; following: number; posts: number };
  actions?: ReactNode;
  friends: SocialProfilePerson[];
  photos: string[];
  posts: ReactNode;
  composer?: ReactNode;
  avatarControl?: ReactNode;
  coverControl?: ReactNode;
  onBack?: () => void;
  onMenu?: () => void;
  onOpenFriend?: (person: SocialProfilePerson) => void;
  previewExit?: () => void;
}) {
  const [tab, setTab] = useState<ProfileTab>("all");
  return (
    <section aria-label={`${name} profile`} className="bg-white pb-24 text-black dark:bg-black dark:text-white">
      <header className="flex h-12 items-center gap-2 px-2">
        {onBack ? (
          <button type="button" aria-label="Back" onClick={onBack} className="grid h-10 w-10 place-items-center">
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
        ) : <span className="w-10" />}
        <h2 className="min-w-0 flex-1 truncate text-center text-[17px] font-black">{name}</h2>
        {onMenu ? (
          <button type="button" aria-label="Profile menu" onClick={onMenu} className="grid h-10 w-10 place-items-center">
            <MoreHorizontal className="h-6 w-6" aria-hidden />
          </button>
        ) : <span className="w-10" />}
      </header>

      <div className="relative h-40 overflow-hidden bg-gradient-to-br from-[#fff3ec] via-[#ffd3c0] to-[#f4b183] dark:from-[#2b1116] dark:via-[#4a1720] dark:to-[#7b1e2b]">
        {coverUrl && <img src={coverUrl} alt={`${name} cover photo`} className="absolute inset-0 h-full w-full object-cover" />}
        {coverControl}
      </div>

      <div className="px-4">
        <div className="-mt-12">
          {avatarControl ?? (
            <span className="relative grid h-28 w-28 place-items-center overflow-hidden rounded-full border-4 border-white bg-[#fff3ec] text-3xl font-black text-[#7b1e2b] dark:border-black">
              {avatarUrl ? <img src={avatarUrl} alt={`${name} profile picture`} className="absolute inset-0 h-full w-full object-cover" /> : initials}
            </span>
          )}
        </div>
        <h3 className="mt-2 text-[28px] leading-tight font-black">{name}</h3>
        <p className="mt-1 text-sm font-semibold text-black/70 dark:text-white/70">
          <strong className="text-black dark:text-white">{counts.friends}</strong> friends ·{" "}
          <strong className="text-black dark:text-white">{counts.followers}</strong> followers ·{" "}
          <strong className="text-black dark:text-white">{counts.following}</strong> following ·{" "}
          <strong className="text-black dark:text-white">{counts.posts}</strong> posts
        </p>
        {bio && <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-wrap">{bio}</p>}
        {location && (
          <p className="mt-1.5 flex items-center gap-1.5 text-[15px] font-semibold">
            <MapPin className="h-5 w-5 text-[#7b1e2b]" aria-hidden /> {location}
          </p>
        )}
        {actions && <div className="mt-4">{actions}</div>}
      </div>

      <nav aria-label="Profile sections" className="mt-5 grid grid-cols-3 border-y border-black/10 dark:border-white/15">
        {(["all", "photos", "friends"] as ProfileTab[]).map((item) => (
          <button
            key={item}
            type="button"
            aria-current={tab === item ? "page" : undefined}
            onClick={() => setTab(item)}
            className={`h-11 border-b-[3px] text-sm font-extrabold capitalize ${tab === item ? "border-[#7b1e2b] text-[#7b1e2b] dark:text-[#ffd3c0]" : "border-transparent"}`}
          >
            {item}
          </button>
        ))}
      </nav>

      {tab === "all" && (
        <>
          {location && (
            <div className="px-4 pt-5">
              <h4 className="text-lg font-black">Personal details</h4>
              <p className="mt-3 flex items-center gap-3 text-[15px] font-semibold">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116]"><MapPin className="h-5 w-5" aria-hidden /></span>
                {location}
              </p>
            </div>
          )}
          <div className="px-4 pt-6">
            <div className="flex items-center justify-between gap-3">
              <h4 className="text-lg font-black">Friends</h4>
              {friends.length > 0 && <button type="button" onClick={() => setTab("friends")} className="font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]">See all</button>}
            </div>
            {friends.length ? (
              <div className="mt-3 grid grid-cols-3 gap-3">
                {friends.slice(0, 3).map((friend) => (
                  <button key={friend.id} type="button" onClick={() => onOpenFriend?.(friend)} className="min-w-0 text-center">
                    <span className="relative mx-auto grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-[#fff3ec] font-black text-[#7b1e2b]">
                      {friend.avatarUrl ? <img src={friend.avatarUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : friend.initials}
                    </span>
                    <span className="mt-1 block truncate text-[13px] font-extrabold">{friend.name}</span>
                  </button>
                ))}
              </div>
            ) : <p className="mt-2 text-sm font-bold text-black/55 dark:text-white/55">No friends to show.</p>}
          </div>
          {composer && <div className="px-4 pt-6">{composer}</div>}
          <h4 className="px-4 pt-6 text-lg font-black">Posts</h4>
          <div className="mt-2 border-t border-black/10 dark:border-white/15">{posts}</div>
        </>
      )}

      {tab === "photos" && (
        <div className="px-4 pt-5">
          <h4 className="text-lg font-black">Photos</h4>
          {photos.length ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {photos.map((url) => <img key={url} src={url} alt={`${name} photo`} className="aspect-square w-full rounded-2xl bg-[#fff3ec] object-cover dark:bg-[#2b1116]" />)}
            </div>
          ) : <p className="mt-2 font-bold text-black/55 dark:text-white/55">No photos yet.</p>}
        </div>
      )}

      {tab === "friends" && (
        <div className="px-4 pt-5">
          <h4 className="text-lg font-black">Friends</h4>
          <div className="mt-3 space-y-2.5">
            {friends.length ? friends.map((friend) => (
              <button key={friend.id} type="button" onClick={() => onOpenFriend?.(friend)} className="flex w-full items-center gap-3 rounded-2xl border border-black/10 p-2.5 text-left dark:border-white/15">
                <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-[#fff3ec] font-black text-[#7b1e2b]">
                  {friend.avatarUrl ? <img src={friend.avatarUrl} alt="" className="absolute inset-0 h-full w-full object-cover" /> : friend.initials}
                </span>
                <span className="truncate font-extrabold">{friend.name}</span>
              </button>
            )) : <p className="font-bold text-black/55 dark:text-white/55">No friends to show.</p>}
          </div>
        </div>
      )}

      {previewExit && (
        <div className="fixed right-0 bottom-16 left-0 z-40 mx-auto flex w-full max-w-[430px] items-center gap-3 border-t border-black/10 bg-white px-4 py-3 text-sm font-bold shadow-lg dark:border-white/15 dark:bg-[#171717]">
          <span className="min-w-0 flex-1">This content on your profile is public to joined mothers.</span>
          <button type="button" onClick={previewExit} className="h-10 rounded-xl bg-[#7b1e2b] px-4 font-extrabold text-white">Exit</button>
        </div>
      )}
    </section>
  );
}
