import { ArrowLeft, Flag, Image as ImageIcon, Plus, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { AudiencePill, AudienceSelector } from "./AudienceSelector";
import { PUBLIC_AUDIENCE, type AudiencePerson, type AudienceSelection } from "./audience";
import { NameWithBadge } from "./Identity";
import { useCommunityBackClose } from "./PostMedia";

export const LIFE_EVENT_CHOICES = [
  "Baby born",
  "Naming ceremony",
  "Baby first steps",
  "Back to work",
] as const;

export type CreatePostDraft = {
  text: string;
  file?: File | undefined;
  previewUrl?: string | undefined;
  lifeEvent: string | null;
  audience: AudienceSelection;
};

export function ComposerBar({
  avatar,
  label = "Post a status update",
  onOpen,
  onPhoto,
  onStory,
  onLifeEvent,
  onAvatar,
}: {
  avatar: ReactNode;
  label?: string;
  onOpen: () => void;
  onPhoto: () => void;
  onStory: () => void;
  onLifeEvent: () => void;
  onAvatar?: () => void;
}) {
  return (
    <div>
      <div className="flex items-center gap-3">
        <button type="button" aria-label="Open your public profile" onClick={onAvatar}>
          {avatar}
        </button>
        <button
          type="button"
          onClick={onOpen}
          className="h-11 min-w-0 flex-1 rounded-full bg-[#f7f0ed] px-4 text-left text-[15px] text-black/65 dark:bg-[#1c1c1e] dark:text-white/65"
        >
          {label}
        </button>
        <button
          type="button"
          aria-label="Add post picture"
          onClick={onPhoto}
          className="grid h-11 w-11 shrink-0 place-items-center text-black dark:text-white"
        >
          <ImageIcon className="h-7 w-7" aria-hidden />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-3 divide-x divide-black/10 border-y border-black/10 py-1 dark:divide-white/15 dark:border-white/15">
        <button
          type="button"
          onClick={onPhoto}
          className="flex min-h-10 items-center justify-center gap-2 text-sm font-bold"
        >
          <ImageIcon className="h-5 w-5 text-[#7b1e2b]" aria-hidden /> Photo
        </button>
        <button
          type="button"
          onClick={onStory}
          className="flex min-h-10 items-center justify-center gap-2 text-sm font-bold"
        >
          <Plus className="h-5 w-5 text-[#7b1e2b]" aria-hidden /> Story
        </button>
        <button
          type="button"
          onClick={onLifeEvent}
          className="flex min-h-10 items-center justify-center gap-2 text-sm font-bold"
        >
          <Flag className="h-5 w-5 text-[#7b1e2b]" aria-hidden /> Life event
        </button>
      </div>
    </div>
  );
}

export function FullCreatePostPage({
  name,
  isVerified,
  avatar,
  busy = false,
  initialLifeEvent = false,
  initialFile,
  audienceLabel,
  initialAudience,
  audienceFriends = [],
  closeFriendIds = [],
  onCloseFriendsChange,
  circleName,
  onClose,
  onPublish,
}: {
  name: string;
  isVerified?: boolean | undefined;
  avatar: ReactNode;
  busy?: boolean;
  initialLifeEvent?: boolean;
  initialFile?: File | undefined;
  /** Older callers passed a circle name here. New callers use circleName. */
  audienceLabel?: string;
  initialAudience?: AudienceSelection | undefined;
  audienceFriends?: AudiencePerson[];
  closeFriendIds?: string[];
  onCloseFriendsChange?: ((ids: string[]) => Promise<void> | void) | undefined;
  circleName?: string | null | undefined;
  onClose: () => void;
  onPublish: (draft: CreatePostDraft) => Promise<boolean> | boolean;
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | undefined>(initialFile);
  const [preview, setPreview] = useState("");
  const [lifeEventOpen, setLifeEventOpen] = useState(initialLifeEvent);
  const [lifeEvent, setLifeEvent] = useState<string | null>(null);
  const [customLifeEvent, setCustomLifeEvent] = useState("");
  const [audience, setAudience] = useState<AudienceSelection>(initialAudience ?? PUBLIC_AUDIENCE);
  const [audienceOpen, setAudienceOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const lockedCircleName =
    circleName ?? (audienceLabel && audienceLabel !== "Joined mothers" ? audienceLabel : null);
  useCommunityBackClose(true, () => !busy && onClose());

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const chosenLifeEvent = lifeEvent === "custom" ? customLifeEvent.trim() : lifeEvent;
  const canPost = Boolean(text.trim() || file || chosenLifeEvent);

  async function publish() {
    if (!canPost || busy) return;
    const ok = await onPublish({
      text,
      file,
      previewUrl: preview || undefined,
      lifeEvent: chosenLifeEvent || null,
      audience,
    });
    if (ok) onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create post"
      className="fixed inset-0 z-[70] overflow-y-auto bg-white text-black dark:bg-black dark:text-white"
    >
      <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-col">
        <header className="flex h-14 items-center gap-2 border-b border-black/10 px-2 dark:border-white/15">
          <button
            type="button"
            aria-label="Back from create post"
            disabled={busy}
            onClick={onClose}
            className="grid h-11 w-11 place-items-center"
          >
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
          <h2 className="min-w-0 flex-1 text-lg font-black">Create post</h2>
          <button
            type="button"
            disabled={!canPost || busy}
            onClick={() => void publish()}
            className="h-11 px-3 font-black text-[#7b1e2b] disabled:text-black/30 dark:text-[#ffd3c0] dark:disabled:text-white/30"
          >
            Post
          </button>
        </header>

        <div className="flex items-center gap-3 px-4 pt-4">
          {avatar}
          <div className="min-w-0">
            <p className="truncate font-black">
              <NameWithBadge name={name} isVerified={isVerified} />
            </p>
            <AudiencePill
              selection={audience}
              circleName={lockedCircleName}
              onClick={() => setAudienceOpen(true)}
            />
            {lockedCircleName && (
              <span className="ml-2 text-xs font-bold text-black/55 dark:text-white/55">
                {lockedCircleName}
              </span>
            )}
          </div>
        </div>

        {chosenLifeEvent && (
          <div className="mx-4 mt-4 flex items-center gap-2 rounded-2xl bg-[#fff3ec] px-3 py-2 font-extrabold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
            <Flag className="h-5 w-5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">Life event: {chosenLifeEvent}</span>
            <button
              type="button"
              aria-label="Remove life event"
              onClick={() => {
                setLifeEvent(null);
                setCustomLifeEvent("");
              }}
              className="grid h-9 w-9 place-items-center"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        )}

        <label className="block px-4 pt-4">
          <span className="sr-only">Post words</span>
          <textarea
            autoFocus
            aria-label="Post words"
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="Share with mothers..."
            rows={10}
            maxLength={10000}
            className="min-h-64 w-full resize-y bg-transparent text-lg leading-relaxed outline-none placeholder:text-black/45 dark:placeholder:text-white/45"
          />
        </label>

        {preview && (
          <div className="relative mx-4 mb-4">
            <img
              src={preview}
              alt="Your chosen post picture preview"
              className="max-h-[560px] w-full rounded-2xl bg-[#fff3ec] object-contain dark:bg-[#2b1116]"
            />
            <button
              type="button"
              aria-label="Remove post picture"
              onClick={() => setFile(undefined)}
              className="absolute top-2 right-2 grid h-10 w-10 place-items-center rounded-full bg-black/70 text-white"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
        )}

        <input
          ref={input}
          type="file"
          accept="image/*"
          aria-label="Choose post picture"
          className="hidden"
          onChange={(event) => {
            setFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />

        <div className="mt-auto border-t border-black/10 dark:border-white/15">
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex min-h-14 w-full items-center gap-3 px-4 text-left font-bold"
          >
            <ImageIcon className="h-6 w-6 text-[#7b1e2b]" aria-hidden /> Photo
          </button>
          <button
            type="button"
            aria-expanded={lifeEventOpen}
            onClick={() => setLifeEventOpen((open) => !open)}
            className="flex min-h-14 w-full items-center gap-3 border-t border-black/10 px-4 text-left font-bold dark:border-white/15"
          >
            <Flag className="h-6 w-6 text-[#7b1e2b]" aria-hidden /> Life event
          </button>
          {lifeEventOpen && (
            <div className="space-y-2 px-4 pb-4">
              {LIFE_EVENT_CHOICES.map((choice) => (
                <button
                  key={choice}
                  type="button"
                  aria-pressed={lifeEvent === choice}
                  onClick={() => setLifeEvent(choice)}
                  className={`flex min-h-11 w-full items-center rounded-2xl px-4 text-left font-extrabold ${lifeEvent === choice ? "bg-[#7b1e2b] text-white" : "bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]"}`}
                >
                  {choice}
                </button>
              ))}
              <label className="block">
                <span className="sr-only">Write your own life event</span>
                <input
                  aria-label="Write your own life event"
                  value={customLifeEvent}
                  maxLength={80}
                  onChange={(event) => {
                    setCustomLifeEvent(event.target.value);
                    setLifeEvent("custom");
                  }}
                  placeholder="Write your own life event"
                  className="h-12 w-full rounded-2xl bg-[#f7f0ed] px-4 text-[15px] outline-none dark:bg-[#1c1c1e]"
                />
              </label>
            </div>
          )}
          <div className="px-4 pb-5">
            <button
              type="button"
              disabled={!canPost || busy}
              onClick={() => void publish()}
              className="h-12 w-full rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-40"
            >
              {busy ? "Posting..." : "Post"}
            </button>
          </div>
        </div>
      </div>
      {audienceOpen && !lockedCircleName && (
        <AudienceSelector
          value={audience}
          friends={audienceFriends}
          closeFriendIds={closeFriendIds}
          {...(onCloseFriendsChange ? { onCloseFriendsChange } : {})}
          onClose={() => setAudienceOpen(false)}
          onDone={(selection) => setAudience(selection)}
        />
      )}
    </div>
  );
}
