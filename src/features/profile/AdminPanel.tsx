import { Ban, EyeOff, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { LineCard } from "@/components/Cards";
import {
  actOnCommunityReport,
  loadCommunityAdminCounts,
  loadCommunityReports,
  type CommunityAdminCounts,
  type CommunityReport,
} from "@/features/community/communityApi";
import { FacebookTimestamp } from "@/features/community/timestamp";
import { NameWithBadge } from "@/features/community/Identity";

export function AdminPanel() {
  const [counts, setCounts] = useState<CommunityAdminCounts>();
  const [reports, setReports] = useState<CommunityReport[]>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [nextCounts, nextReports] = await Promise.all([
      loadCommunityAdminCounts(),
      loadCommunityReports(),
    ]);
    setCounts(nextCounts);
    setReports(nextReports);
  }, []);

  useEffect(() => {
    let live = true;
    setError("");
    void load().catch(() => {
      if (live) {
        setError("Admin panel could not load. Run the new Admin panel SQL, then try again.");
      }
    });
    return () => {
      live = false;
    };
  }, [load]);

  async function actOnReport(
    report: CommunityReport,
    action: "resolve" | "dismiss" | "hide_content" | "block_user",
  ) {
    if (busy) return;
    const labels = {
      resolve: "Report resolved. The reporter has been answered.",
      dismiss: "Report dismissed. The reporter has been answered.",
      hide_content: "Content hidden. The reporter has been answered.",
      block_user: "User blocked from Community. The reporter has been answered.",
    };
    setBusy(true);
    setError("");
    try {
      await actOnCommunityReport(report.id, action);
      await load();
      setNotice(labels[action]);
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "That report action did not work. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const countCards = counts
    ? ([
        ["Total users", counts.totalUsers],
        ["Joined Community", counts.joinedCommunity],
        ["Posts", counts.posts],
        ["Stories live now", counts.stories],
        ["Comments", counts.comments],
        ["Reports waiting", counts.reportsWaiting],
      ] as const)
    : [];

  return (
    <LineCard>
      <section aria-label="Admin panel">
        <h2 className="text-[20px] leading-tight font-extrabold text-foreground">Admin panel</h2>
        <p className="mt-1 text-sm font-semibold text-muted">
          Admin only. Counts and Community reports. No private health details here.
        </p>

        {notice && (
          <p
            role="status"
            className="mt-3 rounded-2xl bg-surface p-3 text-sm font-bold text-foreground"
          >
            {notice}
          </p>
        )}
        {error && (
          <p className="mt-3 rounded-2xl bg-surface p-3 text-sm font-bold text-foreground">
            {error}
          </p>
        )}
        {!counts && !error && (
          <p className="mt-4 flex items-center gap-2 font-bold text-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Loading admin panel...
          </p>
        )}

        {counts && (
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            {countCards.map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-surface p-3">
                <p className="text-2xl leading-none font-black text-foreground">{value}</p>
                <p className="mt-1.5 text-[13px] leading-tight font-bold text-muted">{label}</p>
              </div>
            ))}
          </div>
        )}

        <h3 className="mt-6 text-lg font-black text-foreground">Reports</h3>
        {reports && reports.length === 0 && (
          <p className="mt-2 font-bold text-muted">No reports yet.</p>
        )}
        <div className="mt-3 space-y-3">
          {reports?.map((report) => (
            <article key={report.id} className="rounded-2xl border border-line p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="font-black text-foreground">
                    {report.circleId
                      ? "Circle report"
                      : report.postId
                        ? "Post report"
                        : report.commentId
                          ? "Comment report"
                          : "Profile report"}
                  </h4>
                  <p className="text-xs font-bold text-muted">
                    <FacebookTimestamp iso={report.createdAt} label="Reported" /> · {report.status}
                  </p>
                </div>
                <span className="rounded-full bg-surface px-2.5 py-1 text-xs font-black text-foreground">
                  {report.status}
                </span>
              </div>
              <p className="mt-3 text-[15px] text-foreground">
                <strong>Reason:</strong> {report.reason}
              </p>
              <p className="mt-2 text-sm text-foreground">
                <strong>Reporter:</strong>{" "}
                <NameWithBadge
                  name={report.reporter.name}
                  isVerified={report.reporter.isVerified}
                />
                {report.reporter.username ? ` @${report.reporter.username}` : ""}
              </p>
              {report.circleName && (
                <p className="mt-1 text-sm text-foreground">
                  <strong>Circle:</strong> {report.circleName}
                </p>
              )}
              {report.reportedUser && (
                <p className="mt-1 text-sm text-foreground">
                  <strong>Reported:</strong>{" "}
                  <NameWithBadge
                    name={report.reportedUser.name}
                    isVerified={report.reportedUser.isVerified}
                  />
                  {report.reportedUser.username ? ` @${report.reportedUser.username}` : ""}
                  {report.reportedUserBlocked ? " · blocked from Community" : ""}
                </p>
              )}
              {(report.postBody || report.commentBody) && (
                <div className="mt-3 rounded-2xl bg-surface p-3 text-[15px] text-foreground">
                  {report.postBody || report.commentBody}
                  {report.contentHidden && (
                    <p className="mt-2 text-sm font-extrabold">
                      Content is hidden from other mothers.
                    </p>
                  )}
                </div>
              )}
              {report.postImageUrl && (
                <img
                  src={report.postImageUrl}
                  alt="Reported post picture"
                  className="mt-3 max-h-80 w-full rounded-2xl bg-surface object-contain"
                />
              )}
              {report.resolutionNote && (
                <p className="mt-2 text-sm text-foreground">
                  <strong>Admin note:</strong> {report.resolutionNote}
                </p>
              )}
              {report.status === "open" && (
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void actOnReport(report, "resolve")}
                    className="h-11 rounded-full bg-primary text-sm font-extrabold text-primary-contrast disabled:opacity-40"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void actOnReport(report, "dismiss")}
                    className="h-11 rounded-full bg-surface text-sm font-extrabold text-foreground disabled:opacity-40"
                  >
                    Dismiss
                  </button>
                  {(report.postId || report.commentId) && !report.contentHidden && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void actOnReport(report, "hide_content")}
                      className="flex h-11 items-center justify-center gap-2 rounded-full border-2 border-primary text-sm font-extrabold text-foreground disabled:opacity-40"
                    >
                      <EyeOff className="h-5 w-5" aria-hidden /> Hide content
                    </button>
                  )}
                  {report.reportedUser && !report.reportedUserBlocked && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Block ${report.reportedUser?.name} from Community?`)) {
                          void actOnReport(report, "block_user");
                        }
                      }}
                      className="flex h-11 items-center justify-center gap-2 rounded-full bg-surface text-sm font-extrabold text-foreground disabled:opacity-40"
                    >
                      <Ban className="h-5 w-5" aria-hidden /> Block user
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </LineCard>
  );
}
