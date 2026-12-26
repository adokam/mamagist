import { useNavigate } from "@tanstack/react-router";
import { ArrowRight, Heart, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";

import { Logo } from "@/components/Logo";
import { useAuth } from "@/features/auth/AuthProvider";

import {
  claimInviteAttribution,
  initialsFor,
  joinCircle,
  loadInvitePreview,
  loadOwnPublicProfile,
  sendFriendRequest,
  type InvitePreview,
} from "./communityApi";
import { clearPendingInvite, storePendingInvite } from "./growth";
import { NameWithBadge } from "./Identity";

export function InvitePage({ username, circleSlug }: { username: string; circleSlug?: string }) {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [joinedCommunity, setJoinedCommunity] = useState<boolean | null>(null);
  const [ownUsername, setOwnUsername] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setLoading(true);
    void loadInvitePreview(username, circleSlug)
      .then((result) => {
        if (!live) return;
        setPreview(result.preview);
        setPreviewReady(result.ready);
      })
      .catch(() => {
        if (!live) return;
        setPreview(null);
        setPreviewReady(false);
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [circleSlug, username]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setJoinedCommunity(false);
      storePendingInvite(username, circleSlug);
      return;
    }
    let live = true;
    void loadOwnPublicProfile(user.id)
      .then(async (profile) => {
        if (!live) return;
        const joined = Boolean(profile?.community_consent_at && profile.username);
        setJoinedCommunity(joined);
        setOwnUsername(profile?.username ?? null);
        if (!joined) {
          storePendingInvite(username, circleSlug);
          const claim = await claimInviteAttribution(username, circleSlug).catch(() => "not-ready");
          if (["already-joined", "self", "invalid"].includes(claim)) clearPendingInvite();
        }
      })
      .catch(() => live && setJoinedCommunity(false));
    return () => {
      live = false;
    };
  }, [authLoading, circleSlug, user, username]);

  const invalid = !loading && previewReady && !preview;
  const selfInvite =
    Boolean(user && preview?.inviterId === user.id) ||
    ownUsername?.toLowerCase() === username.toLowerCase();
  const inviterName = preview?.displayName ?? "A Mamagist mother";

  async function addFriend() {
    if (!user || !preview?.inviterId) return;
    setBusy(true);
    try {
      await sendFriendRequest(user.id, preview.inviterId);
      setNotice(`Friend request sent to ${preview.displayName}.`);
    } catch {
      setNotice(
        "Friend request did not send. You may already be friends or have a request waiting.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function openCircle() {
    if (!user || !preview?.circleSlug) return;
    setBusy(true);
    try {
      if (preview.circleId) await joinCircle(user.id, preview.circleId).catch(() => undefined);
      await navigate({
        to: "/community",
        search: { tab: "circles", circles: "yours", circle: preview.circleSlug },
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#fff8f3] px-4 pt-8 pb-10 text-black dark:bg-black dark:text-white">
      <div className="mx-auto w-full max-w-[430px]">
        <Logo />
        <section className="mt-8 rounded-[28px] bg-white p-5 shadow-sm dark:bg-[#171717]">
          {loading || authLoading ? (
            <p className="py-10 text-center font-bold text-black/60 dark:text-white/65">
              Opening invite...
            </p>
          ) : invalid ? (
            <>
              <h1 className="text-2xl font-black">This invite link is not available</h1>
              <p className="mt-2 leading-relaxed text-black/65 dark:text-white/70">
                The username may have changed, or the mother may not be in Community yet. Ask her to
                send a fresh link.
              </p>
              <button
                type="button"
                onClick={() => void navigate({ to: "/signup" })}
                className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#7b1e2b] font-extrabold text-white"
              >
                Join Mamagist <ArrowRight className="h-5 w-5" aria-hidden />
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <span className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-[#7b1e2b] bg-[#fff3ec] text-xl font-black text-[#7b1e2b]">
                  {preview?.avatarUrl ? (
                    <img
                      src={preview.avatarUrl}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  ) : (
                    initialsFor(inviterName)
                  )}
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#7b1e2b] dark:text-[#ffd3c0]">
                    You are invited
                  </p>
                  <h1 className="mt-1 text-2xl leading-tight font-black">
                    <NameWithBadge name={inviterName} isVerified={preview?.isVerified} /> invited
                    you to Mamagist
                  </h1>
                  <p className="mt-1 font-bold text-black/55 dark:text-white/60">
                    @{preview?.username ?? username.toLowerCase()}
                  </p>
                </div>
              </div>

              <p className="mt-5 leading-relaxed text-black/70 dark:text-white/75">
                Mamagist helps mothers through pregnancy, birth and breastfeeding, with Debby to
                guide you and mothers to support each other.
              </p>

              {preview?.circleName && (
                <div className="mt-4 flex gap-3 rounded-3xl bg-[#fff3ec] p-4 dark:bg-[#2b1116]">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[#7b1e2b] dark:bg-black dark:text-[#ffd3c0]">
                    <UsersRound className="h-6 w-6" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-black">Join {preview.circleName}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-black/65 dark:text-white/70">
                      {preview.circleDescription ||
                        "A circle where mothers help and encourage each other."}
                    </p>
                  </div>
                </div>
              )}

              <p className="mt-4 flex gap-2 text-sm leading-relaxed text-black/60 dark:text-white/65">
                <Heart className="mt-0.5 h-5 w-5 shrink-0 text-[#7b1e2b]" aria-hidden />
                Your pregnancy details stay private. They are not shown in Community or in this
                invite.
              </p>

              {notice && (
                <p
                  role="status"
                  className="mt-4 rounded-2xl bg-[#fff3ec] px-3 py-2 text-center text-sm font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"
                >
                  {notice}
                </p>
              )}

              <div className="mt-5 grid gap-2">
                {!user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        storePendingInvite(username, circleSlug);
                        void navigate({ to: "/signup" });
                      }}
                      className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] font-extrabold text-white"
                    >
                      Join Mamagist <ArrowRight className="h-5 w-5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        storePendingInvite(username, circleSlug);
                        void navigate({ to: "/login" });
                      }}
                      className="h-12 rounded-full bg-black/5 font-extrabold dark:bg-white/10"
                    >
                      I already have an account
                    </button>
                  </>
                ) : selfInvite ? (
                  <>
                    <p className="text-center font-bold text-black/60 dark:text-white/65">
                      This is your own invite link. Send it to a mother friend.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void navigate({ to: "/community", search: { tab: "friends" } })
                      }
                      className="h-12 rounded-full bg-[#7b1e2b] font-extrabold text-white"
                    >
                      Open Friends
                    </button>
                  </>
                ) : joinedCommunity ? (
                  <>
                    {preview?.inviterId && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void addFriend()}
                        className="h-12 rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
                      >
                        Add {preview.displayName} as friend
                      </button>
                    )}
                    {preview?.circleSlug && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void openCircle()}
                        className="h-12 rounded-full bg-black/5 font-extrabold disabled:opacity-40 dark:bg-white/10"
                      >
                        Join or open {preview.circleName}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void navigate({
                          to: "/community",
                          search: preview?.inviterId
                            ? { person: preview.inviterId }
                            : { tab: "home" },
                        })
                      }
                      className="h-12 rounded-full bg-black/5 font-extrabold dark:bg-white/10"
                    >
                      Open Community
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => void navigate({ to: "/community", search: { tab: "home" } })}
                    className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] font-extrabold text-white"
                  >
                    Join Community <ArrowRight className="h-5 w-5" aria-hidden />
                  </button>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
