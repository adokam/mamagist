import { Camera, Eye, Image as ImageIcon, Loader2, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { normalizeAudience } from "./audience";
import {
  createPost,
  deleteCommunityPicture,
  savePublicProfile,
  uploadCommunityPicture,
  type OwnPublicProfile,
} from "./communityApi";
import { PictureViewer, useCommunityBackClose } from "./PostMedia";

async function squarePicture(file: File, zoom: number, x: number, y: number): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const crop = Math.min(bitmap.width, bitmap.height) / zoom;
  const sx = ((bitmap.width - crop) * x) / 100;
  const sy = ((bitmap.height - crop) * y) / 100;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not prepare this picture.");
  context.drawImage(bitmap, sx, sy, crop, crop, 0, 0, 512, 512);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!blob) throw new Error("Could not prepare this picture.");
  return new File([blob], "profile-picture.jpg", { type: "image/jpeg" });
}


function defaultAudience(profile: OwnPublicProfile | null) {
  return {
    audience: normalizeAudience(profile?.default_post_audience),
    includeIds: profile?.default_audience_include_ids ?? [],
    excludeIds: profile?.default_audience_exclude_ids ?? [],
  };
}

export function ProfilePictureButton({
  userId,
  profile,
  initials,
  onSaved,
  size = "h-[84px] w-[84px] text-[32px]",
  label = "Update profile picture",
  showCamera = true,
  onOpenPicture,
  pictureLabel,
}: {
  userId: string;
  profile: OwnPublicProfile | null;
  initials: string;
  onSaved: () => void | Promise<void>;
  size?: string;
  label?: string;
  showCamera?: boolean;
  onOpenPicture?: () => void;
  pictureLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState("");
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [busy, setBusy] = useState<"upload" | "remove" | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useCommunityBackClose(open, () => !busy && setOpen(false));
  useCommunityBackClose(viewing, () => setViewing(false));

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function choose(next?: File) {
    if (!next) return;
    if (!next.type.startsWith("image/")) { setError("Please choose a picture file."); return; }
    if (next.size > 8 * 1024 * 1024) { setError("Picture is too big. Choose one under 8 MB."); return; }
    setFile(next); setPreview(URL.createObjectURL(next)); setZoom(1); setX(50); setY(50); setError(""); setMessage("");
  }

  async function usePicture() {
    if (!file) return;
    if (!profile?.community_consent_at) { setError("Join Community first, then add your profile picture."); return; }
    setBusy("upload"); setError(""); setMessage("");
    try {
      const prepared = await squarePicture(file, zoom, x, y);
      const url = await uploadCommunityPicture(userId, prepared, "avatar");
      await savePublicProfile(userId, { avatar_url: url });
      await createPost(userId, "", url, null, { kind: "profile_picture", audience: defaultAudience(profile) });
      await onSaved();
      setMessage("Profile picture updated everywhere.");
      setFile(undefined); setPreview("");
      window.setTimeout(() => setOpen(false), 700);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not upload picture. Please try again.");
    } finally { setBusy(""); }
  }

  async function remove() {
    if (!profile?.avatar_url || !window.confirm("Remove your profile picture?")) return;
    setBusy("remove"); setError(""); setMessage("");
    try {
      await savePublicProfile(userId, { avatar_url: null });
      await deleteCommunityPicture(userId, profile.avatar_url).catch(() => undefined);
      await onSaved();
      setMessage("Profile picture removed.");
      window.setTimeout(() => setOpen(false), 700);
    } catch { setError("Could not remove picture. Please try again."); }
    finally { setBusy(""); }
  }

  return (
    <>
      <span className={`relative grid shrink-0 place-items-center overflow-visible rounded-full bg-primary font-extrabold text-primary-contrast ${size}`}>
        <button
          type="button"
          aria-label={profile?.avatar_url ? pictureLabel ?? "Open profile picture" : "Add profile picture"}
          onClick={() => {
            if (onOpenPicture && profile?.avatar_url) onOpenPicture();
            else { setOpen(true); setError(""); setMessage(""); }
          }}
          className="absolute inset-0 grid place-items-center overflow-hidden rounded-full"
        >
          {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : initials}
        </button>
        {showCamera && (
          <button type="button" aria-label={label} onClick={() => { setOpen(true); setError(""); setMessage(""); }} className="absolute -right-1 -bottom-1 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-white bg-[#7b1e2b] text-white shadow">
            <Camera className="h-4 w-4" aria-hidden />
          </button>
        )}
      </span>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Update profile picture" className="fixed inset-0 z-[80] grid place-items-end bg-black/60 p-0 text-black sm:place-items-center sm:p-4 dark:text-white">
          <div className="max-h-[94vh] w-full max-w-md overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl sm:rounded-[28px] dark:bg-[#171717]">
            <div className="flex items-center gap-3">
              <h2 className="min-w-0 flex-1 text-xl font-black">Profile picture</h2>
              <button type="button" aria-label="Close profile picture" disabled={Boolean(busy)} onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full bg-black/5 dark:bg-white/10"><X className="h-5 w-5" aria-hidden /></button>
            </div>
            <p className="mt-1 text-sm text-black/60 dark:text-white/60">This picture shows in Community feed, stories, chat, friends and your public profile.</p>
            <input ref={input} type="file" accept="image/*" aria-label="Choose new profile picture" className="hidden" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }} />
            <div className="mx-auto mt-5 grid h-56 w-56 place-items-center overflow-hidden rounded-full bg-[#fff3ec] text-5xl font-black text-[#7b1e2b] dark:bg-[#2b1116]">
              {preview || profile?.avatar_url ? <img src={preview || profile?.avatar_url || ""} alt="Profile picture preview" className="h-full w-full object-cover" style={preview ? { transform: `scale(${zoom})`, transformOrigin: `${x}% ${y}%` } : undefined} /> : initials}
            </div>
            {file && (
              <div className="mt-5 space-y-3">
                <label className="block text-sm font-extrabold">Zoom<input aria-label="Profile picture zoom" type="range" min="1" max="2.5" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="mt-1 w-full accent-[#7b1e2b]" /></label>
                <label className="block text-sm font-extrabold">Move left or right<input aria-label="Move profile picture left or right" type="range" min="0" max="100" value={x} onChange={(e) => setX(Number(e.target.value))} className="mt-1 w-full accent-[#7b1e2b]" /></label>
                <label className="block text-sm font-extrabold">Move up or down<input aria-label="Move profile picture up or down" type="range" min="0" max="100" value={y} onChange={(e) => setY(Number(e.target.value))} className="mt-1 w-full accent-[#7b1e2b]" /></label>
              </div>
            )}
            {error && <p role="alert" className="mt-4 rounded-2xl bg-red-50 p-3 font-bold text-red-800">{error}</p>}
            {message && <p role="status" className="mt-4 rounded-2xl bg-[#fff3ec] p-3 font-bold text-[#7b1e2b]">{message}</p>}
            <div className="mt-5 space-y-2.5">
              {profile?.avatar_url && !file && <button type="button" disabled={Boolean(busy)} onClick={() => { setOpen(false); if (onOpenPicture) onOpenPicture(); else setViewing(true); }} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black/5 font-extrabold disabled:opacity-40 dark:bg-white/10"><Eye className="h-5 w-5" aria-hidden /> View profile picture</button>}
              <button type="button" disabled={Boolean(busy)} onClick={() => input.current?.click()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] font-extrabold text-[#7b1e2b] disabled:opacity-40"><Camera className="h-5 w-5" aria-hidden /> {profile?.avatar_url ? "Change profile picture" : "Add profile picture"}</button>
              {file && <button type="button" disabled={Boolean(busy)} aria-busy={busy === "upload"} onClick={() => void usePicture()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#7b1e2b] font-extrabold text-white disabled:opacity-50">{busy === "upload" ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Uploading picture...</> : "Use this picture"}</button>}
              {profile?.avatar_url && !file && <button type="button" disabled={Boolean(busy)} aria-busy={busy === "remove"} onClick={() => void remove()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black/5 font-extrabold text-red-700 disabled:opacity-50 dark:bg-white/10">{busy === "remove" ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Removing...</> : <><Trash2 className="h-5 w-5" aria-hidden /> Remove profile picture</>}</button>}
              <button type="button" disabled={Boolean(busy)} onClick={() => setOpen(false)} className="h-12 w-full rounded-full font-extrabold">Cancel</button>
            </div>
          </div>
        </div>
      )}
      {viewing && profile?.avatar_url && (
        <PictureViewer src={profile.avatar_url} authorName={profile.display_name || "Profile picture"} onClose={() => setViewing(false)} />
      )}
    </>
  );
}


export function CoverPictureButton({
  userId,
  profile,
  onSaved,
  onViewCover,
}: {
  userId: string;
  profile: OwnPublicProfile | null;
  onSaved: () => void | Promise<void>;
  onViewCover?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useCommunityBackClose(open, () => !busy && setOpen(false));
  useCommunityBackClose(viewing, () => setViewing(false));

  async function choose(file?: File) {
    if (!file) return;
    if (!profile?.community_consent_at) { setMessage("Join Community first, then add a cover photo."); return; }
    setBusy(true); setMessage("");
    try {
      const url = await uploadCommunityPicture(userId, file, "cover");
      await savePublicProfile(userId, { cover_url: url });
      await createPost(userId, "", url, null, { kind: "cover_photo", audience: defaultAudience(profile) });
      await onSaved();
      setMessage("Cover photo updated.");
      window.setTimeout(() => setOpen(false), 700);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update cover photo.");
    } finally { setBusy(false); }
  }

  async function remove() {
    if (!profile?.cover_url || !window.confirm("Remove your cover photo?")) return;
    setBusy(true); setMessage("");
    try {
      await savePublicProfile(userId, { cover_url: null });
      await onSaved();
      setMessage("Cover photo removed.");
      window.setTimeout(() => setOpen(false), 700);
    } catch { setMessage("Could not remove cover photo."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <input ref={input} type="file" accept="image/*" aria-label="Choose cover photo" className="hidden" onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = ""; }} />
      <button
        type="button"
        aria-label="Update cover photo"
        onClick={() => { setOpen(true); setMessage(""); }}
        className="absolute right-3 bottom-3 z-10 grid h-10 w-10 place-items-center rounded-full border border-black/10 bg-white text-black shadow dark:border-white/20 dark:bg-[#171717] dark:text-white"
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Camera className="h-5 w-5" aria-hidden />}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label="Cover photo options" className="fixed inset-0 z-[80] grid place-items-end bg-black/60 text-black sm:place-items-center sm:p-4 dark:text-white" onClick={() => !busy && setOpen(false)}>
          <div className="w-full max-w-md rounded-t-[28px] bg-white p-5 shadow-2xl sm:rounded-[28px] dark:bg-[#171717]" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center gap-3">
              <h2 className="min-w-0 flex-1 text-xl font-black">Cover photo</h2>
              <button type="button" aria-label="Close cover photo options" disabled={busy} onClick={() => setOpen(false)} className="grid h-10 w-10 place-items-center rounded-full bg-black/5 dark:bg-white/10"><X className="h-5 w-5" aria-hidden /></button>
            </div>
            {message && <p role="status" className="mt-4 rounded-2xl bg-[#fff3ec] p-3 font-bold text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">{message}</p>}
            <div className="mt-5 space-y-2.5">
              {profile?.cover_url && (
                <button type="button" disabled={busy} onClick={() => { setOpen(false); if (onViewCover) onViewCover(); else setViewing(true); }} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black/5 font-extrabold disabled:opacity-40 dark:bg-white/10">
                  <Eye className="h-5 w-5" aria-hidden /> View cover
                </button>
              )}
              <button type="button" disabled={busy} aria-busy={busy} onClick={() => input.current?.click()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-[#7b1e2b] font-extrabold text-[#7b1e2b] disabled:opacity-40">
                {busy ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <ImageIcon className="h-5 w-5" aria-hidden />}
                {profile?.cover_url ? "Change cover" : "Add cover photo"}
              </button>
              {profile?.cover_url && (
                <button type="button" disabled={busy} onClick={() => void remove()} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-black/5 font-extrabold text-red-700 disabled:opacity-50 dark:bg-white/10">
                  <Trash2 className="h-5 w-5" aria-hidden /> Remove cover
                </button>
              )}
              <button type="button" disabled={busy} onClick={() => setOpen(false)} className="h-12 w-full rounded-full font-extrabold">Cancel</button>
            </div>
          </div>
        </div>
      )}
      {viewing && profile?.cover_url && (
        <PictureViewer src={profile.cover_url} authorName={profile.display_name || "Cover photo"} onClose={() => setViewing(false)} />
      )}
    </>
  );
}
