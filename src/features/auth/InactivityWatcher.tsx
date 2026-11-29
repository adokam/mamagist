// Watches for inactivity while she is signed in: warns in the last minute,
// then signs her out on this phone only. Rendered once in __root.tsx, inside
// AuthProvider, so it runs on every signed-in screen. It never runs on the
// login, signup or legal pages — there is no signed-in user there.
import { useCallback, useEffect, useRef, useState } from "react";

import { useNavigate } from "@tanstack/react-router";

import {
  CHECK_EVERY_MS,
  isInactive,
  readLastActivity,
  remainingSeconds,
  shouldWarn,
  touchActivity,
} from "@/config/session";

import { useAuth } from "./AuthProvider";

export function InactivityWatcher() {
  const { user, loading, signOutForInactivity } = useAuth();
  const navigate = useNavigate();
  const [warningSeconds, setWarningSeconds] = useState<number | null>(null);
  const signingOutRef = useRef(false);
  const signOutRef = useRef(signOutForInactivity);
  signOutRef.current = signOutForInactivity;
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;

  const check = useCallback(() => {
    if (signingOutRef.current) return;
    const last = readLastActivity();
    if (last === null) {
      // A session with no saved time is active now.
      touchActivity();
      setWarningSeconds(null);
      return;
    }
    const now = Date.now();
    if (isInactive(last, now)) {
      signingOutRef.current = true;
      setWarningSeconds(null);
      void signOutRef.current().then(() => {
        navigateRef.current({ to: "/login", replace: true });
      });
      return;
    }
    if (shouldWarn(last, now)) {
      setWarningSeconds(remainingSeconds(last, now));
    } else {
      setWarningSeconds(null);
    }
  }, []);

  // Activity is a tap, click, key press, scroll, or the app becoming
  // visible. Any activity counts as staying, so it also hides the warning.
  useEffect(() => {
    if (loading || !user) return;
    signingOutRef.current = false;
    check();
    const onActivity = () => {
      touchActivity();
      check();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") onActivity();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onActivity);
    window.addEventListener("pageshow", onActivity);
    window.addEventListener("pointerdown", onActivity);
    window.addEventListener("click", onActivity);
    window.addEventListener("keydown", onActivity);
    window.addEventListener("scroll", onActivity, true);
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onActivity);
      window.removeEventListener("pageshow", onActivity);
      window.removeEventListener("pointerdown", onActivity);
      window.removeEventListener("click", onActivity);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("scroll", onActivity, true);
      window.clearInterval(timer);
    };
  }, [loading, user, check]);

  // Live countdown while the warning shows.
  const warningShown = warningSeconds !== null;
  useEffect(() => {
    if (!warningShown) return;
    const timer = window.setInterval(() => {
      const last = readLastActivity();
      if (last === null) {
        setWarningSeconds(null);
        return;
      }
      const left = remainingSeconds(last, Date.now());
      if (left <= 0) {
        check();
        return;
      }
      setWarningSeconds(left);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [warningShown, check]);

  if (warningSeconds === null) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-6"
      role="dialog"
      aria-label="Are you still there?"
    >
      <div className="w-full max-w-[340px] rounded-[20px] bg-card p-5 shadow-xl">
        <p className="text-[18px] font-extrabold text-ink">Are you still there?</p>
        <p className="mt-2 text-[15px] leading-relaxed text-foreground">
          You will be signed out in {warningSeconds}{" "}
          {warningSeconds === 1 ? "second" : "seconds"}.
        </p>
        <button
          type="button"
          onClick={() => {
            touchActivity();
            check();
          }}
          className="mt-4 flex h-11 w-full items-center justify-center rounded-full bg-primary text-base font-bold text-primary-contrast focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Stay signed in
        </button>
      </div>
    </div>
  );
}
