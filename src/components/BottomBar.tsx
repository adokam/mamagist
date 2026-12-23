import { Link, useLocation } from "@tanstack/react-router";
import { House, ListChecks, MessageCircleHeart, User, Users, type LucideIcon } from "lucide-react";

import { debbyEntryAction } from "@/features/ai-chat/debbyChats";
import { useOpenDebby } from "@/features/ai-chat/useOpenDebby";
import { cn } from "@/lib/utils";

type BarItem = {
  to: "/home" | "/community" | "/daily" | "/profile";
  label: string;
  icon: LucideIcon;
};

const leftItems: BarItem[] = [{ to: "/home", label: "Home", icon: House }];
const rightItems: BarItem[] = [
  { to: "/daily", label: "Daily", icon: ListChecks },
  { to: "/profile", label: "Profile", icon: User },
];

function SideItem({ item }: { item: BarItem }) {
  const Icon = item.icon;
  return (
    <Link
      to={item.to}
      className="group flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 text-foreground group-data-[status=active]:text-primary"
    >
      <Icon className="h-[22px] w-[22px] shrink-0" strokeWidth={2} aria-hidden />
      <span className="rounded-2xl px-3 py-1 text-[13px] leading-tight font-medium group-data-[status=active]:bg-primary/12 group-data-[status=active]:font-bold group-data-[status=active]:text-primary">
        {item.label}
      </span>
    </Link>
  );
}

/**
 * Debby is not a plain link: opening Debby reopens her most recent chat
 * when one exists, and a new empty chat when she has none yet. Tapping it
 * while she is already on a Debby screen does nothing. Starting fresh is
 * the New chat pill in the menu panel.
 */
function DebbyItem() {
  const location = useLocation();
  const { openDebby, opening } = useOpenDebby(location.pathname);
  const active = debbyEntryAction(location.pathname, null).kind === "stay";
  return (
    <button
      type="button"
      aria-label="Debby"
      aria-busy={opening}
      disabled={opening}
      onClick={openDebby}
      className={cn(
        "flex min-h-11 min-w-11 flex-1 flex-col items-center justify-center gap-1 text-foreground",
        active && "text-primary",
      )}
    >
      <MessageCircleHeart className="h-[22px] w-[22px] shrink-0" strokeWidth={2} aria-hidden />
      <span
        className={cn(
          "rounded-2xl px-3 py-1 text-[13px] leading-tight font-medium",
          active && "bg-primary/12 font-bold text-primary",
        )}
      >
        Debby
      </span>
    </button>
  );
}

/** Shared bottom navigation. Fixed to the bottom of the 430px app column. */
export function BottomBar() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-[430px] border-t border-line bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex h-[68px] items-stretch px-3">
        {leftItems.map((item) => (
          <SideItem key={item.to} item={item} />
        ))}

        <DebbyItem />

        <Link
          to="/community"
          className="flex min-w-11 flex-1 flex-col items-center justify-end gap-0.5 pb-1 text-foreground"
        >
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary text-primary-contrast ring-[6px] ring-background">
            <Users className="h-6 w-6" strokeWidth={2} aria-hidden />
          </span>
          <span className="mt-2 text-[13px] leading-tight font-bold">Community</span>
        </Link>

        {rightItems.map((item) => (
          <SideItem key={item.to} item={item} />
        ))}
      </div>
    </nav>
  );
}
