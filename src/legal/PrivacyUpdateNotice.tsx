import { Link, useLocation } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useEffect, useState } from "react";

import { useAuth } from "@/features/auth/AuthProvider";

import { dismissPrivacyNotice, shouldShowPrivacyNotice } from "./privacyNotice";

/** One small notice for signed-in users when the privacy policy version changes. */
export function PrivacyUpdateNotice() {
  const { user, loading } = useAuth();
  const location = useLocation();
  const userId = user?.id ?? "";
  const [show, setShow] = useState(false);

  useEffect(() => {
    setShow(
      !loading &&
        Boolean(userId) &&
        location.pathname !== "/privacy" &&
        shouldShowPrivacyNotice(window.localStorage, userId),
    );
  }, [loading, location.pathname, userId]);

  if (!show) return null;

  const dismiss = () => {
    dismissPrivacyNotice(window.localStorage, userId);
    setShow(false);
  };

  return (
    <div className="mx-auto w-full max-w-[430px] px-4 pt-3">
      <div className="flex items-start gap-3 rounded-[20px] border border-line bg-surface px-4 py-3">
        <p className="min-w-0 flex-1 text-[14px] leading-snug text-foreground">
          Our Privacy Policy has changed.{" "}
          <Link to="/privacy" className="font-bold text-primary underline underline-offset-4">
            Read it
          </Link>
          .
        </p>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss privacy policy notice"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
