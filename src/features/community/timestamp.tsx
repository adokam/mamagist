const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Facebook-style post sections: white post, then one thick gray band. */
export const POST_SECTION_CLASS =
  "relative border-b-[10px] border-[#e4e6eb] bg-white py-3 dark:border-[#2a2a2a] dark:bg-black";

export const POST_LIST_CLASS =
  "mt-3 border-t-[10px] border-[#e4e6eb] bg-white dark:border-[#2a2a2a] dark:bg-black";

export function formatFacebookTimestamp(
  iso: string,
  now: Date = new Date(),
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime()) || Number.isNaN(now.getTime())) return "";

  const elapsed = now.getTime() - date.getTime();
  if (elapsed < MINUTE) return "Just now";

  const minutes = Math.floor(elapsed / MINUTE);
  if (minutes < 60) return `${minutes}m`;

  const hours = Math.floor(elapsed / HOUR);
  if (hours < 24) return `${hours}h`;

  const days = Math.floor(elapsed / DAY);
  if (days < 7) return `${days}d`;

  const monthDay = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(date);

  return date.getFullYear() === now.getFullYear()
    ? monthDay
    : `${monthDay}, ${date.getFullYear()}`;
}

export function exactTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function FacebookTimestamp({
  iso,
  className,
  label = "Posted",
}: {
  iso: string;
  className?: string;
  label?: string;
}) {
  const exact = exactTimestamp(iso);
  if (!exact) return null;

  return (
    <time
      dateTime={iso}
      title={exact}
      aria-label={`${label} ${exact}`}
      className={className}
    >
      {formatFacebookTimestamp(iso)}
    </time>
  );
}
