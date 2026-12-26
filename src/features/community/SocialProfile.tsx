import { ArrowLeft, ChevronRight, ImagePlus, MapPin, MoreHorizontal } from "lucide-react";
import { useState, type ReactNode } from "react";

import { NameWithBadge } from "./Identity";
import { PictureViewer, type PictureViewerAction } from "./PostMedia";
import { SafeText } from "./SafeText";
import { POST_LIST_CLASS } from "./timestamp";

export type SocialProfilePerson = {
  id: string;
  name: string;
  username?: string | null | undefined;
  isVerified?: boolean | undefined;
  avatarUrl: string | null;
  initials: string;
};

type ProfileTab = "all" | "photos" | "friends";

export type CommunityPhoto = {
  id: string;
  url: string;
  authorName: string;
  authorVerified?: boolean | undefined;
  caption?: string;
  kind: "upload" | "profile" | "cover" | "story";
  postId?: string;
  own?: boolean;
  currentAvatar?: boolean;
  currentCover?: boolean;
  likeCount?: number;
  liked?: boolean;
  commentCount?: number;
};

export type PhotoAlbum = {
  id: "uploads" | "cover" | "profile";
  title: string;
  photos: CommunityPhoto[];
};

type AlbumPost = {
  id: string;
  body?: string;
  imageUrl: string | null;
  kind?: string;
  likeCount?: number;
  likedByMe?: boolean;
  comments?: unknown[];
};

export function buildPhotoAlbums({
  posts,
  stories = [],
  avatarUrl,
  coverUrl,
  authorName,
  authorVerified = false,
  own = false,
}: {
  posts: AlbumPost[];
  stories?: { id: string; imageUrl: string; caption?: string }[];
  avatarUrl?: string | null;
  coverUrl?: string | null;
  authorName: string;
  authorVerified?: boolean | undefined;
  own?: boolean;
}): PhotoAlbum[] {
  const fromPost = (post: AlbumPost, kind: CommunityPhoto["kind"]): CommunityPhoto => ({
    id: `post-${post.id}`,
    url: post.imageUrl!,
    authorName,
    authorVerified,
    caption: post.body,
    kind,
    postId: post.id,
    own,
    currentAvatar: Boolean(avatarUrl && post.imageUrl === avatarUrl),
    currentCover: Boolean(coverUrl && post.imageUrl === coverUrl),
    likeCount: post.likeCount,
    liked: post.likedByMe,
    commentCount: post.comments?.length,
  });
  const unique = (photos: CommunityPhoto[]) =>
    photos.filter((photo, index) => photos.findIndex((item) => item.url === photo.url) === index);
  const uploads = unique([
    ...posts.filter((post) => post.imageUrl && post.kind !== "profile_picture" && post.kind !== "cover_photo").map((post) => fromPost(post, "upload")),
    ...stories.map((story) => ({ id: `story-${story.id}`, url: story.imageUrl, authorName, authorVerified, caption: story.caption, kind: "story" as const, own })),
  ]);
  const cover = unique([
    ...posts.filter((post) => post.imageUrl && post.kind === "cover_photo").map((post) => fromPost(post, "cover")),
    ...(coverUrl ? [{ id: "current-cover", url: coverUrl, authorName, authorVerified, kind: "cover" as const, own, currentCover: true }] : []),
  ]);
  const profile = unique([
    ...posts.filter((post) => post.imageUrl && post.kind === "profile_picture").map((post) => fromPost(post, "profile")),
    ...(avatarUrl ? [{ id: "current-avatar", url: avatarUrl, authorName, authorVerified, kind: "profile" as const, own, currentAvatar: true }] : []),
  ]);
  return [
    { id: "uploads", title: "Uploads", photos: uploads },
    { id: "cover", title: "Cover photos", photos: cover },
    { id: "profile", title: "Profile pictures", photos: profile },
  ];
}

export function SocialProfile({
  name,
  username,
  isVerified,
  initials,
  avatarUrl,
  coverUrl,
  bio,
  location,
  counts,
  actions,
  friends,
  photos,
  photoAlbums,
  onPostPhotos,
  photoActions,
  onPhotoLike,
  onPhotoComment,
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
  username?: string | null | undefined;
  isVerified?: boolean | undefined;
  initials: string;
  avatarUrl: string | null;
  coverUrl?: string | null | undefined;
  bio?: string | null | undefined;
  location?: string | null | undefined;
  counts: { friends: number; followers: number; following: number; posts: number };
  actions?: ReactNode;
  friends: SocialProfilePerson[];
  photos?: string[];
  photoAlbums?: PhotoAlbum[];
  onPostPhotos?: () => void;
  photoActions?: (photo: CommunityPhoto) => PictureViewerAction[];
  onPhotoLike?: (photo: CommunityPhoto) => void;
  onPhotoComment?: (photo: CommunityPhoto) => void;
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
  const [albumId, setAlbumId] = useState<PhotoAlbum["id"]>();
  const [selectedPhoto, setSelectedPhoto] = useState<CommunityPhoto>();
  const albums = photoAlbums ?? buildPhotoAlbums({
    posts: (photos ?? []).map((url, index) => ({ id: `photo-${index}`, imageUrl: url })),
    avatarUrl,
    coverUrl,
    authorName: name,
    authorVerified: isVerified,
  });
  const openAlbum = albums.find((album) => album.id === albumId);
  const currentAvatarPhoto = albums.flatMap((album) => album.photos).find((photo) => photo.currentAvatar);
  const currentCoverPhoto = albums.flatMap((album) => album.photos).find((photo) => photo.currentCover);
  return (
    <section aria-label={`${name} profile`} className="bg-white pb-24 text-black dark:bg-black dark:text-white">
      <header className="flex h-14 items-end gap-2 px-2 pb-1">
        {onBack ? (
          <button type="button" aria-label="Back" onClick={onBack} className="grid h-10 w-10 place-items-center">
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
        ) : <span className="w-10" />}
        <h2 className="min-w-0 flex-1 truncate text-center text-[17px] font-black"><NameWithBadge name={name} isVerified={isVerified} /></h2>
        {onMenu ? (
          <button type="button" aria-label="Profile menu" onClick={onMenu} className="grid h-10 w-10 place-items-center">
            <MoreHorizontal className="h-6 w-6" aria-hidden />
          </button>
        ) : <span className="w-10" />}
      </header>

      <div className="relative h-48 overflow-hidden bg-gradient-to-br from-[#fff3ec] via-[#ffd3c0] to-[#f4b183] dark:from-[#2b1116] dark:via-[#4a1720] dark:to-[#7b1e2b]">
        {coverUrl && currentCoverPhoto ? (
          <button type="button" aria-label={`Open ${name} cover photo`} onClick={() => setSelectedPhoto(currentCoverPhoto)} className="absolute inset-0">
            <img src={coverUrl} alt={`${name} cover photo`} className="h-full w-full object-cover" />
          </button>
        ) : coverUrl ? <img src={coverUrl} alt={`${name} cover photo`} className="absolute inset-0 h-full w-full object-cover" /> : null}
        {coverControl}
      </div>

      <div className="px-4 text-center">
        <div className="-mt-20 flex justify-center">
          {avatarControl ?? (
            <button type="button" disabled={!avatarUrl || !currentAvatarPhoto} aria-label={`Open ${name} profile picture`} onClick={() => currentAvatarPhoto && setSelectedPhoto(currentAvatarPhoto)} className="relative grid h-36 w-36 place-items-center overflow-hidden rounded-full border-4 border-white bg-[#fff3ec] text-3xl font-black text-[#7b1e2b] disabled:cursor-default dark:border-black">
              {avatarUrl ? <img src={avatarUrl} alt={`${name} profile picture`} className="absolute inset-0 h-full w-full object-cover" /> : initials}
            </button>
          )}
        </div>
        <h3 className="mt-2 text-center text-[28px] leading-tight font-black">
          <NameWithBadge name={name} isVerified={isVerified} badgeClassName="h-6 w-6" />
        </h3>
        {username && (
          <p className="mt-0.5 text-center text-[15px] font-bold text-black/60 dark:text-white/65">@{username}</p>
        )}
        <p className="mt-1 text-center text-sm font-semibold text-black/70 dark:text-white/70">
          <strong className="text-black dark:text-white">{counts.friends}</strong> friends ·{" "}
          <strong className="text-black dark:text-white">{counts.followers}</strong> followers ·{" "}
          <strong className="text-black dark:text-white">{counts.following}</strong> following ·{" "}
          <strong className="text-black dark:text-white">{counts.posts}</strong> posts
        </p>
        {bio && <p className="mt-2 text-center text-[15px] leading-relaxed whitespace-pre-wrap"><SafeText text={bio} /></p>}
        {location && (
          <p className="mt-1.5 flex items-center justify-center gap-1.5 text-center text-[15px] font-semibold">
            <MapPin className="h-5 w-5 text-[#7b1e2b]" aria-hidden /> {location}
          </p>
        )}
        {actions && <div className="mt-4 w-full text-left">{actions}</div>}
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
                    <span className="mt-1 block truncate text-[13px] font-extrabold"><NameWithBadge name={friend.name} isVerified={friend.isVerified} badgeClassName="h-3.5 w-3.5" /></span>
                    {friend.username && <span className="block truncate text-[11px] font-bold text-black/55 dark:text-white/60">@{friend.username}</span>}
                  </button>
                ))}
              </div>
            ) : <p className="mt-2 text-sm font-bold text-black/55 dark:text-white/55">No friends to show.</p>}
          </div>
          <h4 className="px-4 pt-6 text-lg font-black">Posts</h4>
          {composer && <div className="px-4 pt-3">{composer}</div>}
          <div className={POST_LIST_CLASS}>{posts}</div>
        </>
      )}

      {tab === "photos" && (
        <div className="px-4 pt-5">
          <div className="flex items-center gap-3">
            {openAlbum && (
              <button type="button" aria-label="Back to photo albums" onClick={() => setAlbumId(undefined)} className="grid h-10 w-10 place-items-center rounded-full bg-[#fff3ec] text-[#7b1e2b] dark:bg-[#2b1116] dark:text-[#ffd3c0]">
                <ArrowLeft className="h-5 w-5" aria-hidden />
              </button>
            )}
            <h4 className="min-w-0 flex-1 text-lg font-black">{openAlbum ? openAlbum.title : "Photos"}</h4>
            {onPostPhotos && (
              <button type="button" onClick={onPostPhotos} className="flex h-10 items-center gap-1.5 rounded-full bg-[#7b1e2b] px-3 text-sm font-extrabold text-white">
                <ImagePlus className="h-5 w-5" aria-hidden /> Post Photos
              </button>
            )}
          </div>
          {!openAlbum ? (
            <div className="mt-4 space-y-2.5">
              {albums.map((album) => (
                <button key={album.id} type="button" aria-label={`Open ${album.title} album, ${album.photos.length} ${album.photos.length === 1 ? "photo" : "photos"}`} onClick={() => setAlbumId(album.id)} className="flex w-full items-center gap-3 rounded-2xl border border-black/10 p-2.5 text-left dark:border-white/15">
                  <span className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-[#fff3ec] font-black text-[#7b1e2b] dark:bg-[#2b1116]">
                    {album.photos[0] ? <img src={album.photos[0].url} alt="" className="absolute inset-0 h-full w-full object-cover" /> : album.title.slice(0, 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-extrabold">{album.title}</span>
                    <span className="block text-sm font-semibold text-black/55 dark:text-white/55">{album.photos.length} {album.photos.length === 1 ? "photo" : "photos"}</span>
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0" aria-hidden />
                </button>
              ))}
            </div>
          ) : openAlbum.photos.length ? (
            <div className="mt-3 grid grid-cols-3 gap-2">
              {openAlbum.photos.map((photo) => (
                <button key={photo.id} type="button" aria-label={`Open ${name} photo`} onClick={() => setSelectedPhoto(photo)} className="overflow-hidden rounded-2xl bg-[#fff3ec] dark:bg-[#2b1116]">
                  <img src={photo.url} alt={`${name} photo`} className="aspect-square w-full object-cover" />
                </button>
              ))}
            </div>
          ) : <p className="mt-3 font-bold text-black/55 dark:text-white/55">No photos in this album yet.</p>}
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
                <span className="min-w-0">
                  <span className="block truncate font-extrabold"><NameWithBadge name={friend.name} isVerified={friend.isVerified} /></span>
                  {friend.username && <span className="block truncate text-[13px] font-bold text-black/55 dark:text-white/60">@{friend.username}</span>}
                </span>
              </button>
            )) : <p className="font-bold text-black/55 dark:text-white/55">No friends to show.</p>}
          </div>
        </div>
      )}

      {selectedPhoto && (
        <PictureViewer
          src={selectedPhoto.url}
          authorName={selectedPhoto.authorName}
          authorVerified={selectedPhoto.authorVerified}
          caption={selectedPhoto.caption}
          likeCount={selectedPhoto.likeCount}
          liked={selectedPhoto.liked}
          commentCount={selectedPhoto.commentCount}
          actions={photoActions?.(selectedPhoto) ?? []}
          onClose={() => setSelectedPhoto(undefined)}
          onLike={selectedPhoto.postId && onPhotoLike ? () => onPhotoLike(selectedPhoto) : undefined}
          onComment={selectedPhoto.postId && onPhotoComment ? () => { setSelectedPhoto(undefined); onPhotoComment(selectedPhoto); } : undefined}
        />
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
