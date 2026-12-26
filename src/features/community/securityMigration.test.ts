import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("supabase/migrations/20261226230000_social_security_batch.sql", "utf8");

describe("security migration safety", () => {
  it("adds audience with public default for existing posts", () => {
    expect(sql).toContain("audience text not null default 'public'");
    expect(sql).toContain("'public','friends','close_friends','only_me','include','exclude'");
    expect(sql).toContain("social_post_visible_to");
    expect(sql).toContain(
      "create or replace function public.social_post_visible_to(\n  p_post_id uuid,\n  p_viewer uuid,\n  p_ignore_hidden boolean default false\n)",
    );
    expect(sql).not.toContain("p_post uuid");
    expect(sql).toContain("social_close_friends");
    expect(sql).toContain("owner_id = auth.uid()");
  });

  it("does not delete existing community data", () => {
    expect(sql.toLowerCase()).not.toMatch(/drop table/);
    expect(sql.toLowerCase()).not.toMatch(/truncate/);
    expect(sql.toLowerCase()).not.toMatch(/delete from public\.social_posts/);
    expect(sql.toLowerCase()).not.toMatch(/delete from public\.social_friendships/);
    expect(sql.toLowerCase()).not.toMatch(/delete from public\.social_reports/);
  });

  it("new tables have row level security and narrow grants", () => {
    for (const table of [
      "social_close_friends",
      "social_admin_audit_log",
      "social_admin_settings",
      "social_friend_request_history",
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security`);
      expect(sql).toContain(`revoke all on public.${table} from anon`);
    }
  });

  it("helper cannot block accounts and admin reports escalate", () => {
    expect(sql).toContain("social_is_community_helper");
    expect(sql).toContain("Only main admin can block an account.");
    expect(sql).toContain("This report is waiting for main admin.");
    expect(sql).toContain("social_admin_audit_log");
    expect(sql).toContain("social_admin_set_helper");
  });

  it("spam limits and image checks use plain errors", () => {
    expect(sql).toContain("social_spam_limit");
    expect(sql).toContain("Please wait a little and try again.");
    expect(sql).toContain("Use a picture uploaded inside Mamagist.");
    expect(sql).toContain("community-media");
    expect(sql).toContain("social_friend_request_history");
  });

  it("security definer functions set a safe search path", () => {
    const definerCount = (sql.match(/security definer/g) ?? []).length;
    const searchPathCount = (sql.match(/set search_path = public/g) ?? []).length;
    expect(definerCount).toBeGreaterThan(10);
    expect(searchPathCount).toBeGreaterThanOrEqual(definerCount - 2);
  });
});
