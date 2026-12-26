import { Copy, MessageCircle, Share2, UserPlus, X } from "lucide-react";
import { useState } from "react";

import { inviteUrl } from "./growth";
import { useCommunityBackClose } from "./PostMedia";

export function InviteMotherSheet({
  username,
  circleSlug,
  circleName,
  demo = false,
  onClose,
  onNotice,
}: {
  username?: string | null;
  circleSlug?: string;
  circleName?: string;
  demo?: boolean;
  onClose: () => void;
  onNotice?: (message: string) => void;
}) {
  useCommunityBackClose(true, onClose);
  const [copied, setCopied] = useState(false);
  const link = username ? inviteUrl(username, circleSlug) : "";
  const words = circleName
    ? `Join me in ${circleName} on Mamagist, a safe place for mothers to support each other. ${link}`
    : `Join me on Mamagist, a safe place for mothers to support each other. ${link}`;

  async function share() {
    if (demo || !link) {
      onNotice?.("Demo invite only. No real link was sent.");
      return;
    }
    try {
      if (navigator.share) {
        await navigator.share({ title: "Join me on Mamagist", text: words, url: link });
      } else {
        await navigator.clipboard.writeText(link);
        setCopied(true);
        onNotice?.("Invite link copied.");
      }
    } catch {
      // She closed the share sheet. Nothing was sent.
    }
  }

  async function copy() {
    if (demo || !link) {
      onNotice?.("Demo invite only. No real link was copied.");
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      onNotice?.("Invite link copied.");
    } catch {
      onNotice?.("Copy did not work on this phone. Long press the link to copy it.");
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Invite a mother"
      className="fixed inset-0 z-[70] flex items-end bg-black/55"
    >
      <button
        type="button"
        aria-label="Close invite sheet"
        onClick={onClose}
        className="absolute inset-0"
      />
      <section className="relative mx-auto max-h-[88vh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-white px-4 pt-3 pb-7 text-black dark:bg-[#171717] dark:text-white">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-black/20 dark:bg-white/25" />
        <div className="mt-3 flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
            <UserPlus className="h-6 w-6" aria-hidden />
          </span>
          <h3 className="min-w-0 flex-1 text-xl font-black">
            {circleName ? `Invite to ${circleName}` : "Invite a mother"}
          </h3>
          {demo && (
            <span className="rounded-md bg-black/75 px-2 py-1 text-[10px] font-black tracking-wide text-white">
              DEMO
            </span>
          )}
          <button
            type="button"
            aria-label="Close Invite a mother"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center"
          >
            <X className="h-6 w-6" aria-hidden />
          </button>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-black/65 dark:text-white/70">
          Send your own link to one mother friend. She will see your name and picture, then she can
          join Mamagist and find you. Your pregnancy details are not in the link.
        </p>
        {link && !demo ? (
          <p className="mt-3 rounded-2xl bg-[#fff3ec] px-3 py-2.5 text-sm font-bold break-all text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
            {link}
          </p>
        ) : (
          <p className="mt-3 rounded-2xl bg-[#fff3ec] px-3 py-2.5 text-sm font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
            {demo
              ? "Demo invite. Nothing leaves this phone."
              : "Finish your Community username first, then your invite link will show here."}
          </p>
        )}
        <div className="mt-4 grid gap-2">
          <button
            type="button"
            onClick={() => void share()}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] text-sm font-extrabold text-white"
          >
            <Share2 className="h-5 w-5" aria-hidden /> Share invite
          </button>
          {demo || !link ? (
            <button
              type="button"
              onClick={() => onNotice?.("Demo invite only. WhatsApp was not opened.")}
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
            >
              <MessageCircle className="h-5 w-5" aria-hidden /> Send on WhatsApp
            </button>
          ) : (
            <a
              href={`https://wa.me/?text=${encodeURIComponent(words)}`}
              target="_blank"
              rel="noreferrer"
              className="flex h-12 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
            >
              <MessageCircle className="h-5 w-5" aria-hidden /> Send on WhatsApp
            </a>
          )}
          <button
            type="button"
            onClick={() => void copy()}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-black/5 text-sm font-extrabold dark:bg-white/10"
          >
            <Copy className="h-5 w-5" aria-hidden /> {copied ? "Link copied" : "Copy link"}
          </button>
        </div>
      </section>
    </div>
  );
}

export function InviteMotherButton({
  username,
  circleSlug,
  circleName,
  demo = false,
  label = "Invite a mother",
  className = "flex h-11 items-center justify-center gap-2 rounded-full bg-[#7b1e2b] px-4 text-sm font-extrabold text-white",
  onNotice,
}: {
  username?: string | null;
  circleSlug?: string;
  circleName?: string;
  demo?: boolean;
  label?: string;
  className?: string;
  onNotice?: (message: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <UserPlus className="h-5 w-5" aria-hidden /> {label}
      </button>
      {open && (
        <InviteMotherSheet
          username={username}
          circleSlug={circleSlug}
          circleName={circleName}
          demo={demo}
          onClose={() => setOpen(false)}
          onNotice={onNotice}
        />
      )}
    </>
  );
}
