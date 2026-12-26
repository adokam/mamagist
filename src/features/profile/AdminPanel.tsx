import { Ban, EyeOff, Loader2, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { LineCard } from "@/components/Cards";
import { audienceLabel } from "@/features/community/audience";
import {
  actOnCommunityReport,
  loadAuditLog,
  loadBackupStatus,
  loadCommunityAdminCounts,
  loadCommunityReports,
  searchHelpers,
  setBackupDate,
  setHelper,
  type AuditEntry,
  type CommunityAdminCounts,
  type CommunityReport,
  type HelperCandidate,
} from "@/features/community/communityApi";
import { FacebookTimestamp } from "@/features/community/timestamp";
import { NameWithBadge } from "@/features/community/Identity";

function plainAction(action: string): string {
  const words = action.replace(/_/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Action";
}

export function AdminPanel({ mode = "admin" }: { mode?: "admin" | "helper" }) {
  const isHelperMode = mode === "helper";
  const [counts, setCounts] = useState<CommunityAdminCounts>();
  const [reports, setReports] = useState<CommunityReport[]>();
  const [audit, setAudit] = useState<AuditEntry[]>();
  const [backupDate, setBackupDateValue] = useState<string | null>(null);
  const [backupInput, setBackupInput] = useState("");
  const [helperQuery, setHelperQuery] = useState("");
  const [helperResults, setHelperResults] = useState<HelperCandidate[]>();
  const [error, setError] = useState("");
  const [extraError, setExtraError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (isHelperMode) {
      setReports(await loadCommunityReports());
      return;
    }
    const [nextCounts, nextReports] = await Promise.all([
      loadCommunityAdminCounts(),
      loadCommunityReports(),
    ]);
    setCounts(nextCounts);
    setReports(nextReports);
    const [auditResult, backupResult] = await Promise.allSettled([
      (async () => loadAuditLog(30))(),
      (async () => loadBackupStatus())(),
    ]);
    const problems: string[] = [];
    if (auditResult.status === "fulfilled") {
      setAudit(auditResult.value);
    } else {
      setAudit([]);
      problems.push(
        auditResult.reason instanceof Error
          ? auditResult.reason.message
          : "Recent actions could not load.",
      );
    }
    if (backupResult.status === "fulfilled") {
      setBackupDateValue(backupResult.value);
      setBackupInput(backupResult.value ?? "");
    } else {
      problems.push(
        backupResult.reason instanceof Error
          ? backupResult.reason.message
          : "Backup status could not load.",
      );
    }
    setExtraError(problems.join(" "));
  }, [isHelperMode]);

  useEffect(() => {
    let live = true;
    setError("");
    void load().catch(() => {
      if (live) {
        setError(
          isHelperMode
            ? "Helper panel could not load. Please try again."
            : "Admin panel could not load. Run the new Admin panel SQL, then try again.",
        );
      }
    });
    return () => {
      live = false;
    };
  }, [isHelperMode, load]);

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

  async function runHelperSearch() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setHelperResults(await searchHelpers(helperQuery));
    } catch (searchError) {
      setError(
        searchError instanceof Error
          ? searchError.message
          : "Helper search did not work. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function changeHelper(candidate: HelperCandidate) {
    if (busy || candidate.isAdmin) return;
    setBusy(true);
    setError("");
    try {
      await setHelper(candidate.id, !candidate.isHelper);
      setHelperResults((current) =>
        current?.map((item) =>
          item.id === candidate.id ? { ...item, isHelper: !candidate.isHelper } : item,
        ),
      );
      setNotice(
        candidate.isHelper
          ? `${candidate.displayName} is no longer a helper.`
          : `${candidate.displayName} is now a helper.`,
      );
      const nextAudit = await loadAuditLog(30).catch(() => null);
      if (nextAudit) setAudit(nextAudit);
    } catch (helperError) {
      setError(
        helperError instanceof Error
          ? helperError.message
          : "Helper access could not be changed. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function saveBackupDate() {
    if (busy || !backupInput) return;
    setBusy(true);
    setError("");
    try {
      await setBackupDate(backupInput);
      setBackupDateValue(backupInput);
      setNotice("Backup date saved.");
      const nextAudit = await loadAuditLog(30).catch(() => null);
      if (nextAudit) setAudit(nextAudit);
    } catch (backupError) {
      setError(
        backupError instanceof Error
          ? backupError.message
          : "Backup date could not be saved. Try again.",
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
  const reportsWaiting = reports?.filter((report) => report.status === "open").length ?? 0;
  const loading = isHelperMode ? !reports && !error : !counts && !error;

  return (
    <LineCard>
      <section aria-label={isHelperMode ? "Helper panel" : "Admin panel"}>
        <h2 className="text-[20px] leading-tight font-extrabold text-foreground">
          {isHelperMode ? "Helper panel" : "Admin panel"}
        </h2>
        <p className="mt-1 text-sm font-semibold text-muted">
          {isHelperMode
            ? "Helper only. Community reports. No private health details here."
            : "Admin only. Counts and Community reports. No private health details here."}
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
        {loading && (
          <p className="mt-4 flex items-center gap-2 font-bold text-muted">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Loading{" "}
            {isHelperMode ? "helper" : "admin"} panel...
          </p>
        )}

        {isHelperMode && reports && (
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-surface p-3">
              <p className="text-2xl leading-none font-black text-foreground">{reportsWaiting}</p>
              <p className="mt-1.5 text-[13px] leading-tight font-bold text-muted">
                Reports waiting
              </p>
            </div>
          </div>
        )}

        {!isHelperMode && counts && (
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
          {reports?.map((report) => {
            const waitingForAdmin = report.waitingForAdmin === true;
            const canAct =
              report.status === "open" &&
              report.canAct !== false &&
              !(isHelperMode && waitingForAdmin);
            const hasContent = Boolean(report.postId || report.commentId || report.storyId);
            return (
              <article key={report.id} className="rounded-2xl border border-line p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="font-black text-foreground">
                      {report.circleId
                        ? "Circle report"
                        : report.storyId
                          ? "Story report"
                          : report.postId
                            ? "Post report"
                            : report.commentId
                              ? "Comment report"
                              : "Profile report"}
                    </h4>
                    <p className="text-xs font-bold text-muted">
                      <FacebookTimestamp iso={report.createdAt} label="Reported" /> ·{" "}
                      {report.status}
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
                {report.audience && (
                  <p className="mt-1 text-sm text-foreground">
                    <strong>Audience:</strong> {audienceLabel({ audience: report.audience })}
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
                {report.storyCaption && (
                  <div className="mt-3 rounded-2xl bg-surface p-3 text-[15px] text-foreground">
                    {report.storyCaption}
                    {report.contentHidden && !report.postBody && !report.commentBody && (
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
                {report.storyImageUrl && (
                  <img
                    src={report.storyImageUrl}
                    alt="Reported story picture"
                    className="mt-3 max-h-80 w-full rounded-2xl bg-surface object-contain"
                  />
                )}
                {report.resolutionNote && (
                  <p className="mt-2 text-sm text-foreground">
                    <strong>Admin note:</strong> {report.resolutionNote}
                  </p>
                )}
                {waitingForAdmin && report.status === "open" && (
                  <p className="mt-3 rounded-2xl bg-surface p-3 text-sm font-extrabold text-foreground">
                    Waiting for main admin
                  </p>
                )}
                {canAct && (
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
                    {hasContent && !report.contentHidden && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void actOnReport(report, "hide_content")}
                        className="flex h-11 items-center justify-center gap-2 rounded-full border-2 border-primary text-sm font-extrabold text-foreground disabled:opacity-40"
                      >
                        <EyeOff className="h-5 w-5" aria-hidden /> Hide content
                      </button>
                    )}
                    {!isHelperMode && report.reportedUser && !report.reportedUserBlocked && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (
                            window.confirm(`Block ${report.reportedUser?.name} from Community?`)
                          ) {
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
            );
          })}
        </div>

        {!isHelperMode && (
          <>
            {extraError && (
              <p className="mt-4 rounded-2xl bg-surface p-3 text-sm font-bold text-foreground">
                {extraError}
              </p>
            )}

            <h3 className="mt-6 text-lg font-black text-foreground">Helpers</h3>
            <p className="mt-1 text-sm font-semibold text-muted">
              Search by username or name. Helpers can act on reports. They cannot block a user.
            </p>
            <div className="mt-3 flex gap-2">
              <label className="sr-only" htmlFor="helper-search">
                Search helpers
              </label>
              <input
                id="helper-search"
                value={helperQuery}
                onChange={(event) => setHelperQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void runHelperSearch();
                }}
                placeholder="Username or name"
                className="h-11 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm font-bold text-foreground"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() => void runHelperSearch()}
                className="flex h-11 items-center justify-center gap-2 rounded-full bg-primary px-4 text-sm font-extrabold text-primary-contrast disabled:opacity-40"
              >
                <Search className="h-5 w-5" aria-hidden /> Search
              </button>
            </div>
            {helperResults && helperResults.length === 0 && (
              <p className="mt-2 font-bold text-muted">No mother found for that search.</p>
            )}
            <div className="mt-3 space-y-3">
              {helperResults?.map((candidate) => (
                <article
                  key={candidate.id}
                  className="flex items-center gap-3 rounded-2xl border border-line p-3"
                >
                  {candidate.avatarUrl ? (
                    <img
                      src={candidate.avatarUrl}
                      alt=""
                      className="h-11 w-11 shrink-0 rounded-full bg-surface object-cover"
                    />
                  ) : (
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-sm font-black text-foreground">
                      {candidate.displayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-black text-foreground">
                      <NameWithBadge
                        name={candidate.displayName}
                        isVerified={candidate.isVerified}
                      />
                    </p>
                    <p className="text-sm font-bold text-muted">
                      {candidate.username ? `@${candidate.username}` : "No username"}
                      {candidate.isAdmin ? " · Admin" : candidate.isHelper ? " · Helper" : ""}
                    </p>
                    {candidate.isAdmin && (
                      <p className="text-sm font-bold text-muted">
                        Admin access cannot be changed here.
                      </p>
                    )}
                  </div>
                  {!candidate.isAdmin && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void changeHelper(candidate)}
                      className="h-11 shrink-0 rounded-full bg-surface px-4 text-sm font-extrabold text-foreground disabled:opacity-40"
                    >
                      {candidate.isHelper ? "Remove helper" : "Make helper"}
                    </button>
                  )}
                </article>
              ))}
            </div>

            <h3 className="mt-6 text-lg font-black text-foreground">Recent actions</h3>
            {audit && audit.length === 0 && (
              <p className="mt-2 font-bold text-muted">No recent actions yet.</p>
            )}
            <div className="mt-3 space-y-2">
              {audit?.map((entry) => (
                <article key={entry.id} className="rounded-2xl bg-surface p-3">
                  <p className="text-sm font-extrabold text-foreground">
                    {plainAction(entry.action)}
                    {entry.targetType ? ` · ${plainAction(entry.targetType)}` : ""}
                  </p>
                  <p className="mt-1 text-sm font-bold text-muted">
                    {entry.actorName}
                    {entry.actorRole
                      ? ` · ${entry.actorRole === "moderator" ? "Helper" : plainAction(entry.actorRole)}`
                      : ""}{" "}
                    · <FacebookTimestamp iso={entry.createdAt} label="Done" />
                  </p>
                </article>
              ))}
            </div>

            <h3 className="mt-6 text-lg font-black text-foreground">Backup status</h3>
            <div className="mt-3 rounded-2xl bg-surface p-3">
              <p className="text-sm font-bold text-foreground">
                Last manual backup date: {backupDate ?? "Not recorded yet"}
              </p>
              <p className="mt-1 text-sm font-semibold text-muted">
                This only records the date you enter. It does not make a backup.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="sr-only" htmlFor="backup-date">
                  Backup date
                </label>
                <input
                  id="backup-date"
                  type="date"
                  value={backupInput}
                  onChange={(event) => setBackupInput(event.target.value)}
                  className="h-11 rounded-full border border-line bg-background px-4 text-sm font-bold text-foreground"
                />
                <button
                  type="button"
                  disabled={busy || !backupInput}
                  onClick={() => void saveBackupDate()}
                  className="h-11 rounded-full bg-primary px-4 text-sm font-extrabold text-primary-contrast disabled:opacity-40"
                >
                  Save backup date
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </LineCard>
  );
}
