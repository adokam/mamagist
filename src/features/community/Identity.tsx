import { BadgeCheck } from "lucide-react";
import type { ReactNode } from "react";

export function VerifiedBadge({ className = "h-4 w-4" }: { className?: string | undefined }) {
  return (
    <span
      role="img"
      aria-label="Verified official account"
      title="Verified official account"
      className="inline-flex shrink-0 align-[-2px] text-[#7b1e2b] dark:text-[#ffb59d]"
    >
      <BadgeCheck className={className} fill="currentColor" stroke="#fff" aria-hidden />
    </span>
  );
}

export function NameWithBadge({
  name,
  isVerified,
  children,
  badgeClassName,
}: {
  name: string;
  isVerified?: boolean | null | undefined;
  children?: ReactNode;
  badgeClassName?: string | undefined;
}) {
  return (
    <>
      {name}
      {isVerified ? (
        <>
          {" "}
          <VerifiedBadge className={badgeClassName} />
        </>
      ) : null}
      {children}
    </>
  );
}
