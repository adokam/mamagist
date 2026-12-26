import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  cacheCommunityForSession,
  communityDataForSessionCache,
  friendlyCommunityError,
  initialsFor,
  isMissingBackendError,
  isValidCommunityImageUrl,
  personFromProfile,
  readCommunitySessionCache,
  sharedPostBody,
  sharedPostMessage,
  stripLegacySharedPrefix,
  type CommunityData,
} from "./communityApi";

describe("communityApi helpers", () => {
  it("detects missing table and column errors for demo fallback", () => {
    expect(isMissingBackendError({ code: "PGRST205", message: "table missing" })).toBe(true);
    expect(isMissingBackendError({ code: "42703", message: "column does not exist" })).toBe(true);
    expect(isMissingBackendError({ code: "42501", message: "permission denied" })).toBe(false);
  });

  it("people cards carry name username badge and photo only", () => {
    const person = personFromProfile({
      id: "u1",
      display_name: "Grace Ade",
      username: "graceade",
      is_verified: false,
      avatar_url: "https://example.com/a.jpg",
      location: "Lagos",
      bio: "Hello",
    });
    expect(person).toEqual({
      id: "u1",
      name: "Grace Ade",
      username: "graceade",
      isVerified: false,
      avatarUrl: "https://example.com/a.jpg",
      initials: "GA",
      bio: "Hello",
      location: "Lagos",
      coverUrl: null,
    });
    expect(initialsFor("Mariam Sule")).toBe("MS");
  });

  it("shares clean original words with no Shared from line", () => {
    const post = {
      body: "Hello mothers",
      imageUrl: "https://example.com/a.jpg",
      author: { id: "u1", name: "Grace Ade", avatarUrl: null, initials: "GA" },
    };
    expect(sharedPostBody(post)).toBe("Hello mothers");
    expect(sharedPostMessage(post)).toBe("Hello mothers\n\nhttps://example.com/a.jpg");
    expect(sharedPostMessage(post)).not.toContain("Shared from");
    expect(stripLegacySharedPrefix("Shared from Amen Daniel\n\nHello mummies\n\n#newaccount")).toBe(
      "Hello mummies\n\n#newaccount",
    );
  });

  it("shared post migration keeps circle originals private and notifies author", () => {
    const sql = readFileSync("supabase/migrations/20261226210000_social_shared_posts.sql", "utf8");
    expect(sql).toContain("shared_from_post_id uuid");
    expect(sql).toContain("social_post_visible_to(shared_from_post_id, auth.uid(), false)");
    expect(sql).toContain("social_post_visible_to(post_row.shared_from_post_id, p_viewer, true)");
    expect(sql).toContain("social_is_circle_member(post_row.circle_id, p_viewer)");
    expect(sql).toContain("shared_original_unavailable = true");
    expect(sql).toContain("'post_share'");
    expect(sql).toContain("shared your post");
    expect(sql).not.toContain("Shared from");
  });
});

describe("community image url and friendly errors", () => {
  it("accepts only own community media pictures on the Mamagist host", () => {
    const base =
      "https://rgmsaopxjmirvxslrtxk.supabase.co/storage/v1/object/public/community-media";
    expect(isValidCommunityImageUrl(`${base}/me/post-1.jpg`, "me")).toBe(true);
    expect(isValidCommunityImageUrl(`${base}/me/story-1.webp`, "me")).toBe(true);
    expect(isValidCommunityImageUrl(`${base}/other/post-1.jpg`, "me")).toBe(false);
    expect(
      isValidCommunityImageUrl(
        "https://example.com/storage/v1/object/public/community-media/me/post-1.jpg",
        "me",
      ),
    ).toBe(false);
    expect(
      isValidCommunityImageUrl(
        `${base.replace("community-media", "other-bucket")}/me/post-1.jpg`,
        "me",
      ),
    ).toBe(false);
    expect(isValidCommunityImageUrl(`${base}/me/post-1.svg`, "me")).toBe(false);
    expect(isValidCommunityImageUrl(`${base}/me/nested/post-1.jpg`, "me")).toBe(false);
    expect(isValidCommunityImageUrl("not a url", "me")).toBe(false);
  });

  it("keeps plain spam and audience messages and hides raw database text", () => {
    const fallback = "Your post could not be shared. Please try again.";
    expect(
      friendlyCommunityError({ message: "Please slow down and wait a little." }, fallback),
    ).toBe("Please slow down and wait a little.");
    expect(friendlyCommunityError(new Error("Too many posts. Please wait."), fallback)).toBe(
      "Too many posts. Please wait.",
    );
    expect(
      friendlyCommunityError(
        { message: "Choose at least one friend, or choose another audience." },
        fallback,
      ),
    ).toContain("audience");
    expect(friendlyCommunityError({ message: "This image is too big." }, fallback)).toBe(
      "This image is too big.",
    );
    expect(
      friendlyCommunityError(
        { message: 'new row violates row-level security policy for table "social_posts"' },
        fallback,
      ),
    ).toBe(fallback);
    expect(
      friendlyCommunityError(
        { message: 'duplicate key value violates unique constraint "social_posts_pkey"' },
        fallback,
      ),
    ).toBe(fallback);
  });
});

describe("public profile privacy migration", () => {
  it("exposes only name picture bio and location to other mothers", () => {
    const sql = readFileSync(
      "supabase/migrations/20261225180000_social_public_profile_privacy.sql",
      "utf8",
    );
    const view = sql.slice(
      sql.indexOf("create or replace view public.social_public_profiles"),
      sql.indexOf("revoke all on public.social_public_profiles"),
    );
    expect(view).toContain("p.display_name");
    expect(view).toContain("p.avatar_url");
    expect(view).toContain("p.bio");
    expect(view).toContain("p.location");
    expect(view).not.toMatch(/due_date|first_baby|private_profiles|username|created_at|updated_at/);
    expect(sql).toContain("revoke all on public.profiles from authenticated");
    expect(sql).toContain("auth.uid() = id");
    expect(sql).not.toMatch(
      /grant select on public\.private_profiles to authenticated;\s*create policy[^;]*using \(true\)/,
    );
  });
});

describe("notifications and admin reports migration", () => {
  it("creates circle and report answer notifications and keeps reports admin only", () => {
    const sql = readFileSync(
      "supabase/migrations/20261225190000_social_notifications_admin_reports.sql",
      "utf8",
    );
    for (const kind of [
      "friend_request",
      "friend_accepted",
      "post_like",
      "post_comment",
      "message",
      "follow",
      "circle_post",
      "report_answer",
    ]) {
      expect(sql).toContain(`'${kind}'`);
    }
    expect(sql).toContain("create trigger social_posts_notify");
    expect(sql).toContain("role = 'admin'");
    expect(sql).toContain("raise exception 'Admin only'");
    expect(sql).toContain('create policy "Admin can read community reports"');
    expect(sql).not.toMatch(/social_reports[\s\S]*for select to authenticated\s*using \(true\)/);
  });
});

describe("admin panel counts migration", () => {
  it("returns counts only and keeps the RPC admin only", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226120000_social_admin_panel_counts.sql",
      "utf8",
    );
    expect(sql).toContain("create or replace function public.social_admin_counts()");
    expect(sql).toContain("social_is_community_admin()");
    expect(sql).toContain("raise exception 'Admin only'");
    expect(sql).toContain("count(*) from auth.users");
    expect(sql).toContain("community_consent_at is not null");
    expect(sql).toContain("count(*) from public.social_posts");
    expect(sql).toContain("from public.social_stories");
    expect(sql).toContain("count(*) from public.social_comments");
    expect(sql).toContain("status = 'open'");
    expect(sql).not.toMatch(/private_profiles|due_date|first_baby|chat_messages/);
    expect(sql).toContain("revoke all on function public.social_admin_counts() from anon");
  });
});

describe("profile cover and life events migration", () => {
  it("adds cover and post kinds without private pregnancy fields", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226160000_social_profile_cover_life_events.sql",
      "utf8",
    );
    expect(sql).toContain("add column if not exists cover_url text");
    expect(sql).toContain("'life_event', 'profile_picture', 'cover_photo'");
    expect(sql).toContain("char_length(body) <= 10000");
    expect(sql).toContain("p.cover_url");
    expect(sql).toContain("social_save_my_public_profile_v2");
    expect(sql).toContain("drop view if exists public.social_public_profiles;");
    expect(sql.indexOf("drop view if exists public.social_public_profiles;")).toBeLessThan(
      sql.indexOf("create view public.social_public_profiles"),
    );
    expect(sql).not.toContain("drop view if exists public.social_public_profiles cascade");
    expect(sql).toContain("social_follow_on_friend_accept");
    expect(sql).toContain("old.status = 'pending' and new.status = 'accepted'");
    const view = sql.slice(
      sql.indexOf("create view public.social_public_profiles"),
      sql.indexOf("revoke all on public.social_public_profiles"),
    );
    expect(view).toContain("security_barrier = true");
    expect(view).toContain("social_user_suspensions");
    expect(view).toContain("social_has_community_consent(auth.uid())");
    expect(view).toContain("social_is_blocked(auth.uid(), p.id)");
    expect(sql).toContain("revoke all on public.social_public_profiles from public");
    expect(sql).toContain("revoke all on public.social_public_profiles from anon");
    expect(sql).toContain("grant select on public.social_public_profiles to authenticated");
    expect(sql).toContain("grant all on public.social_public_profiles to service_role");
    expect(view).not.toMatch(/due_date|first_baby|private_profiles|stage|state/);
  });
});

describe("community session cache", () => {
  it("stores public community data only for the same user", () => {
    window.sessionStorage.clear();
    const person = { id: "me", name: "Daniel Ameh", avatarUrl: null, initials: "DA" };
    const data: CommunityData = {
      mode: "real",
      me: {
        id: "me",
        display_name: "Daniel Ameh",
        username: "danielameh",
        is_verified: false,
        avatar_url: null,
        cover_url: null,
        bio: "Mother",
        location: "Abuja",
        community_consent_at: "2026-12-25T00:00:00Z",
        default_post_audience: "include",
        default_audience_include_ids: ["grace"],
        default_audience_exclude_ids: [],
      },
      posts: [
        {
          id: "p1",
          userId: "me",
          circleId: null,
          body: "Hello",
          imageUrl: null,
          createdAt: "2026-12-26T00:00:00Z",
          author: person,
          likeCount: 0,
          likedByMe: false,
          savedByMe: true,
          comments: [],
          audience: "exclude",
          audienceIncludeIds: [],
          audienceExcludeIds: ["grace"],
          sharedOriginal: {
            id: "p0",
            userId: "me",
            circleId: null,
            body: "Original",
            imageUrl: null,
            createdAt: "2026-12-26T00:00:00Z",
            author: person,
            likeCount: 0,
            likedByMe: false,
            savedByMe: true,
            comments: [],
            audience: "include",
            audienceIncludeIds: ["grace"],
            audienceExcludeIds: [],
          },
        },
      ],
      stories: [],
      people: [],
      friendships: [
        { id: "f1", requesterId: "grace", addresseeId: "me", status: "pending", person },
      ],
      circles: [
        {
          id: "daily",
          slug: "daily-help",
          name: "Daily Help",
          description: "Help",
          imageUrl: null,
          memberCount: 1,
          joined: true,
          pinned: true,
          notificationsEnabled: false,
          lastSeenAt: "2026-12-26T00:00:00Z",
          newPostCount: 4,
        },
      ],
      conversations: [
        {
          id: "c1",
          person,
          messages: [
            {
              id: "m1",
              conversationId: "c1",
              senderId: "grace",
              body: "private chat",
              createdAt: "2026-12-26T00:00:00Z",
            },
          ],
          updatedAt: "2026-12-26T00:00:00Z",
          unreadCount: 1,
        },
      ],
      allPeople: [person],
      publicFriendships: [],
      followingIds: [],
      follows: [],
      hiddenPostIds: ["p1"],
      removedSuggestionIds: ["grace"],
      growthReady: true,
      notifications: [
        {
          id: "n1",
          kind: "message",
          body: "private notice",
          actor: person,
          readAt: null,
          createdAt: "2026-12-26T00:00:00Z",
        },
      ],
      isAdmin: true,
      closeFriendIds: ["grace"],
      defaultAudience: { audience: "include", includeIds: ["grace"], excludeIds: [] },
      isHelper: true,
      securityReady: true,
    };
    cacheCommunityForSession("me", data);
    const cached = readCommunitySessionCache("me");
    expect(cached?.posts[0]?.body).toBe("Hello");
    expect(cached?.posts[0]?.savedByMe).toBe(false);
    expect(cached?.conversations).toEqual([]);
    expect(cached?.notifications).toEqual([]);
    expect(cached?.friendships).toEqual([]);
    expect(cached?.hiddenPostIds).toEqual([]);
    expect(cached?.isAdmin).toBe(false);
    expect(cached?.isHelper).toBe(false);
    expect(cached?.securityReady).toBe(false);
    expect(cached?.closeFriendIds).toEqual([]);
    expect(cached?.defaultAudience).toEqual({ audience: "public", includeIds: [], excludeIds: [] });
    expect(cached?.me.default_post_audience).toBe("public");
    expect(cached?.me.default_audience_include_ids).toEqual([]);
    expect(cached?.posts[0]?.audience).toBe("exclude");
    expect(cached?.posts[0]?.audienceExcludeIds).toEqual([]);
    expect(cached?.posts[0]?.sharedOriginal?.audience).toBe("include");
    expect(cached?.posts[0]?.sharedOriginal?.audienceIncludeIds).toEqual([]);
    expect(communityDataForSessionCache(data).closeFriendIds).toEqual([]);
    expect(cached?.circles[0]?.pinned).toBe(true);
    expect(cached?.circles[0]?.notificationsEnabled).toBe(false);
    expect(cached?.circles[0]?.lastSeenAt).toBeNull();
    expect(cached?.circles[0]?.newPostCount).toBe(0);
    expect(cached?.removedSuggestionIds).toEqual(["grace"]);
    expect(readCommunitySessionCache("other")).toBeUndefined();
    expect(window.sessionStorage.getItem("mamagist-community-public-cache-v4")).not.toContain(
      "private chat",
    );
  });
});

describe("comment replies and reactions migration", () => {
  it("keeps replies one level, reactions own-only and notifications safe", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226170000_social_comment_replies_reactions.sql",
      "utf8",
    );
    expect(sql).toContain("add column if not exists parent_comment_id uuid");
    expect(sql).toContain("parent_row.parent_comment_id is not null");
    expect(sql).toContain("create table if not exists public.social_comment_reactions");
    expect(sql).toContain("reaction in ('like','love','haha','care','sad','angry')");
    expect(sql).toContain("primary key (comment_id, user_id)");
    expect(sql).toContain("alter table public.social_comment_reactions enable row level security");
    expect(sql).toContain('drop policy if exists "Owner can update comment"');
    expect(sql).not.toContain('create policy "Owner can update comment"');
    expect(sql).toContain("social_is_circle_member(p.circle_id, auth.uid())");
    expect(sql).toContain("'comment_reply','comment_reaction'");
    expect(sql).toContain("parent_owner <> new.user_id");
    expect(sql).toContain("comment_owner <> new.user_id");
    expect(sql).not.toMatch(/private_profiles|due_date|first_baby|chat_messages/);
  });
});

describe("username badge joining migration", () => {
  it("keeps username unique, reserved names protected and badge admin only", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226190000_social_username_badge_joining.sql",
      "utf8",
    );
    expect(sql).toContain("add column if not exists username_changed_at timestamptz");
    expect(sql).toContain("add column if not exists is_verified boolean not null default false");
    expect(sql).toContain("create unique index if not exists profiles_username_lower_unique_idx");
    expect(sql).toContain("on public.profiles (lower(username))");
    expect(sql).toContain("profiles_username_format_check");
    expect(sql).toContain("row_number() over");
    expect(sql).toContain("coalesce(is_verified, false) desc");
    expect(sql).not.toMatch(/delete from public\.profiles|drop table|truncate/i);
    expect(sql).toContain("social_join_community_v2");
    expect(sql).toContain("social_save_my_public_profile_v3");
    expect(sql).toContain("social_username_available");
    expect(sql).toContain("That username is reserved for Mamagist.");
    expect(sql).toContain("That name is reserved for Mamagist.");
    expect(sql).toContain("interval '30 days'");
    expect(sql).toContain("when unique_violation");
    expect(sql).toContain("social_admin_assign_official_identity");
    expect(sql).toContain("raise exception 'Admin only'");
    expect(sql).toContain("revoke all on public.profiles from authenticated");
    expect(sql).not.toMatch(/p_is_verified boolean[\s\S]{0,200}social_save_my_public_profile_v3/);
    const view = sql.slice(
      sql.indexOf("create view public.social_public_profiles"),
      sql.indexOf("revoke all on public.social_public_profiles"),
    );
    expect(view).toContain("p.username");
    expect(view).toContain("p.is_verified");
    expect(view).toContain("security_barrier = true");
    expect(view.slice(0, view.indexOf("from public.profiles"))).not.toMatch(
      /due_date|first_baby|private_profiles|community_consent_at|username_changed_at|email/,
    );
  });
});

describe("circles Facebook layout migration", () => {
  it("adds pin seen mute and circle reports without deleting user data", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226200000_social_circles_facebook_layout.sql",
      "utf8",
    );
    expect(sql).toContain("add column if not exists last_seen_at timestamptz");
    expect(sql).toContain("add column if not exists pinned_at timestamptz");
    expect(sql).toContain("notifications_enabled boolean not null default true");
    expect(sql).toContain("set last_seen_at = now()");
    expect(sql).toContain(
      "add column if not exists circle_id uuid references public.social_circles(id)",
    );
    expect(sql).toContain("social_reports_target_check");
    expect(sql).not.toMatch(
      /delete from public\.social_circles|delete from public\.social_posts|drop table|truncate/i,
    );
    expect(sql).not.toMatch(/private_profiles|due_date|first_baby|chat_messages/);
  });

  it("creates creator admin atomically and blocks reserved or duplicate names", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226200000_social_circles_facebook_layout.sql",
      "utf8",
    );
    expect(sql).toContain("create or replace function public.social_create_circle");
    expect(sql).toContain("insert into public.social_circle_members");
    expect(sql).toContain("values (created_id, me, 'admin', now(), true)");
    expect(sql).toContain("That circle name is reserved for Mamagist.");
    expect(sql).toContain("A circle with that name already exists");
    for (const name of ["'mamagist'", "'debby'", "'admin'", "'support'"]) {
      expect(sql).toContain(name);
    }
  });

  it("keeps admin actions in RPCs and closes direct circle writes", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226200000_social_circles_facebook_layout.sql",
      "utf8",
    );
    for (const fn of [
      "social_update_circle",
      "social_mark_circle_seen",
      "social_set_circle_pinned",
      "social_set_circle_notifications",
      "social_leave_circle",
      "social_remove_circle_member",
      "social_make_circle_admin",
      "social_report_circle",
      "social_hide_circle_post",
    ]) {
      expect(sql).toContain(`create or replace function public.${fn}`);
      expect(sql).toContain(`revoke all on function public.${fn}`);
    }
    expect(sql).toContain("You are the only admin. Make another mother admin before you leave.");
    expect(sql).toContain("Only Mamagist admin can remove another circle admin.");
    expect(sql).toContain("grant select on public.social_circles to authenticated");
    expect(sql).toContain("grant select, insert on public.social_circle_members to authenticated");
    expect(sql).not.toContain("grant update on public.social_circle_members to authenticated");
    expect(sql).not.toContain("grant delete on public.social_circle_members to authenticated");
  });

  it("mutes circle post notifications and returns circle reports to admin only", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226200000_social_circles_facebook_layout.sql",
      "utf8",
    );
    expect(sql).toContain("coalesce(m.notifications_enabled, true)");
    expect(sql).toContain("'circle_post'");
    expect(sql).toContain("drop function if exists public.social_admin_reports()");
    expect(sql).toContain("circle_id uuid");
    expect(sql).toContain("circle_name text");
    expect(sql).toContain("raise exception 'Admin only'");
    expect(sql).toContain("revoke all on function public.social_admin_reports() from anon");
  });
});

describe("growth invites and suggestions migration", () => {
  it("keeps removed suggestions own-only and invite attribution RPC-only", () => {
    const sql = readFileSync(
      "supabase/migrations/20261226220000_social_growth_invites_suggestions.sql",
      "utf8",
    );
    expect(sql).toContain("create table if not exists public.social_removed_suggestions");
    expect(sql).toContain(
      "alter table public.social_removed_suggestions enable row level security",
    );
    expect(sql).toContain("auth.uid() = user_id");
    expect(sql).toContain("create table if not exists public.social_invite_attributions");
    expect(sql).toContain("revoke all on public.social_invite_attributions from authenticated");
    expect(sql).toContain("create or replace function public.social_invite_preview");
    expect(sql).toContain("create or replace function public.social_claim_invite");
    expect(sql).toContain("create or replace function public.social_complete_invite");
    expect(sql).toContain("'invite_joined'");
    expect(sql).toContain("return 'already-joined'");
    expect(sql).toContain("return 'self'");
    expect(sql).toContain("recent_notifications < 20");
    expect(sql).not.toMatch(/delete from|drop table|truncate/i);
    expect(sql).not.toMatch(/private_profiles|due_date|first_baby|chat_messages/i);
  });
});
