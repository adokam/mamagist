import { Delete, Fingerprint, Lock } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { LogoMark } from "@/components/Logo";
import { useAuth } from "@/features/auth/AuthProvider";
import { PasswordInput } from "@/features/auth/PasswordInput";
import { supabase } from "@/integrations/supabase/client";

import {
  APP_LOCK_INACTIVITY_MS,
  clearAppLockSession,
  fingerprintAvailable,
  hasAnyAppLock,
  isAppLockExemptPath,
  isAppLockSessionValid,
  markAppLockHidden,
  markAppLockUnlocked,
  readAppLock,
  readAppLockSession,
  registerFingerprint,
  removeAppLock,
  saveAppLock,
  shouldLockAfterHidden,
  touchAppLockSession,
  updateAppLockFingerprint,
  verifyAccountPassword,
  verifyFingerprint,
  verifyPin,
  wrongPinDelayMs,
  type AppLockRecord,
} from "./appLock";

function PinPad({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div>
      <div className="flex justify-center gap-3" aria-label={`${value.length} PIN numbers entered`}>
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={`h-4 w-4 rounded-full border-2 border-primary ${value.length > index ? "bg-primary" : ""}`}
          />
        ))}
      </div>
      <div className="mx-auto mt-7 grid max-w-[280px] grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"].map((key) =>
          key ? (
            <button
              key={key}
              type="button"
              disabled={disabled}
              aria-label={key === "back" ? "Delete PIN number" : `PIN number ${key}`}
              onClick={() =>
                onChange(key === "back" ? value.slice(0, -1) : `${value}${key}`.slice(0, 4))
              }
              className="grid h-16 place-items-center rounded-full bg-surface text-2xl font-black text-foreground disabled:opacity-40"
            >
              {key === "back" ? <Delete className="h-7 w-7" aria-hidden /> : key}
            </button>
          ) : (
            <span key="empty" />
          ),
        )}
      </div>
    </div>
  );
}

type GateStage = "pin" | "password" | "choice" | "setPin" | "confirmPin";

/**
 * Optional PIN gate for this phone. She stays signed in underneath.
 * Children are not rendered at all while locked, so pregnancy and Debby
 * screens are not sitting in the page behind the PIN pad. Public and
 * recovery pages are exempt so she can always get back in.
 */
export function AppLockGate({ children, pathname }: { children: ReactNode; pathname?: string }) {
  const { user, loading } = useAuth();
  const [record, setRecord] = useState<AppLockRecord | null>(null);
  const [unlockedFor, setUnlockedFor] = useState<string | null>(null);
  const [checkedFor, setCheckedFor] = useState<string | null>(null);
  const [stage, setStage] = useState<GateStage>("pin");
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [failures, setFailures] = useState(0);
  const [waitUntil, setWaitUntil] = useState(0);
  const [password, setPassword] = useState("");
  const [canFingerprint, setCanFingerprint] = useState(false);
  const hiddenAt = useRef<number | null>(null);
  const lastActiveAt = useRef<number | null>(null);
  const lastTouchSavedAt = useRef(0);
  const previousUserId = useRef<string | null>(null);

  const currentPath = pathname ?? (typeof window === "undefined" ? "/" : window.location.pathname);
  const exempt = isAppLockExemptPath(currentPath);

  const userId = user?.id;

  const lockNow = useCallback(
    (freshRecord?: AppLockRecord | null) => {
      if (userId) clearAppLockSession(userId);
      if (freshRecord !== undefined) setRecord(freshRecord);
      hiddenAt.current = null;
      lastActiveAt.current = null;
      setUnlockedFor(null);
      setStage("pin");
      setPin("");
      setFirstPin("");
      setPassword("");
      setError("");
    },
    [userId],
  );

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      // Logout ends the remembered unlock for the account that left.
      if (previousUserId.current) clearAppLockSession(previousUserId.current);
      previousUserId.current = null;
      hiddenAt.current = null;
      lastActiveAt.current = null;
      setRecord(null);
      setUnlockedFor(null);
      setCheckedFor(null);
      return;
    }
    if (previousUserId.current && previousUserId.current !== userId) {
      clearAppLockSession(previousUserId.current);
      setUnlockedFor(null);
    }
    previousUserId.current = userId;
    const fresh = readAppLock(userId);
    setRecord(fresh);
    if (fresh && isAppLockSessionValid(fresh, readAppLockSession(userId))) {
      // A quick refresh or app update reload stays unlocked. The stored
      // unlock is only a timestamp for this account and current settings.
      const touched = touchAppLockSession(fresh);
      lastActiveAt.current = touched?.lastActiveAt ?? Date.now();
      hiddenAt.current = null;
      setUnlockedFor(userId);
    } else {
      if (fresh) clearAppLockSession(userId);
      lastActiveAt.current = null;
      setUnlockedFor(null);
    }
    setCheckedFor(userId);
  }, [loading, userId]);

  // Return after the app was hidden for 30 seconds or more: lock again.
  // The record is read fresh here so a PIN changed or turned off in
  // Settings is the one that counts. Page hide also covers refresh,
  // app close and the service worker update reload.
  useEffect(() => {
    if (!userId) return;
    function onHidden() {
      if (unlockedFor !== userId) return;
      const now = Date.now();
      hiddenAt.current = hiddenAt.current ?? now;
      const fresh = readAppLock(userId);
      if (fresh) markAppLockHidden(fresh, hiddenAt.current);
    }
    function onVisibility() {
      if (document.visibilityState === "hidden") {
        onHidden();
        return;
      }
      const now = Date.now();
      const fresh = readAppLock(userId);
      setRecord(fresh);
      if (!fresh) {
        hiddenAt.current = null;
        return;
      }
      const session = readAppLockSession(userId);
      const hiddenSince = hiddenAt.current ?? session?.hiddenAt ?? null;
      if (shouldLockAfterHidden(hiddenSince, now) || !isAppLockSessionValid(fresh, session, now)) {
        if (unlockedFor === userId) lockNow(fresh);
        else clearAppLockSession(userId);
        return;
      }
      hiddenAt.current = null;
      const touched = touchAppLockSession(fresh, now);
      lastActiveAt.current = touched?.lastActiveAt ?? now;
    }
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onHidden);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onHidden);
    };
  }, [lockNow, unlockedFor, userId]);

  // Five quiet minutes while the app stays open locks it again. Normal
  // taps, typing and scrolling count as activity and refresh the stored
  // timestamp at most every 15 seconds.
  useEffect(() => {
    if (!userId || unlockedFor !== userId) return;
    if (lastActiveAt.current === null) lastActiveAt.current = Date.now();
    function onActivity() {
      const now = Date.now();
      lastActiveAt.current = now;
      if (now - lastTouchSavedAt.current < 15_000) return;
      lastTouchSavedAt.current = now;
      const fresh = readAppLock(userId!);
      if (fresh) touchAppLockSession(fresh, now);
    }
    const events = ["pointerdown", "keydown", "touchstart", "scroll"] as const;
    events.forEach((event) => window.addEventListener(event, onActivity, { passive: true }));
    const timer = window.setInterval(() => {
      const last = lastActiveAt.current;
      if (last !== null && Date.now() - last >= APP_LOCK_INACTIVITY_MS) {
        lockNow(readAppLock(userId));
      }
    }, 15_000);
    return () => {
      events.forEach((event) => window.removeEventListener(event, onActivity));
      window.clearInterval(timer);
    };
  }, [lockNow, unlockedFor, userId]);

  const locked = Boolean(user && record && unlockedFor !== user.id);

  useEffect(() => {
    if (locked && record?.fingerprintEnabled && record.credentialId) {
      void fingerprintAvailable().then(setCanFingerprint);
    } else {
      setCanFingerprint(false);
    }
  }, [locked, record]);

  useEffect(() => {
    if (waitUntil <= Date.now()) return;
    const timer = window.setTimeout(() => setWaitUntil(0), waitUntil - Date.now());
    return () => window.clearTimeout(timer);
  }, [waitUntil]);

  const unlock = useCallback(
    (unlockedRecord?: AppLockRecord | null) => {
      if (!userId) return;
      const current = unlockedRecord === undefined ? record : unlockedRecord;
      if (current) {
        const session = markAppLockUnlocked(current);
        lastActiveAt.current = session.lastActiveAt;
        lastTouchSavedAt.current = session.lastActiveAt;
      } else {
        clearAppLockSession(userId);
        lastActiveAt.current = null;
      }
      hiddenAt.current = null;
      setUnlockedFor(userId);
      setStage("pin");
      setPin("");
      setFirstPin("");
      setPassword("");
      setError("");
      setFailures(0);
    },
    [record, userId],
  );

  const submitPin = useCallback(
    async (candidate: string) => {
      if (!userId || !record || busy) return;
      if (stage === "setPin") {
        setFirstPin(candidate);
        setPin("");
        setError("");
        setStage("confirmPin");
        return;
      }
      if (stage === "confirmPin") {
        if (candidate !== firstPin) {
          setError("PINs do not match. Start again.");
          setPin("");
          setFirstPin("");
          setStage("setPin");
          return;
        }
        setBusy(true);
        try {
          const next = await saveAppLock(
            userId,
            candidate,
            record.fingerprintEnabled,
            record.credentialId,
          );
          setRecord(next);
          unlock(next);
        } finally {
          setBusy(false);
        }
        return;
      }
      if (stage !== "pin" || Date.now() < waitUntil) return;
      setBusy(true);
      setError("");
      try {
        if (await verifyPin(record, candidate)) {
          unlock();
        } else {
          const nextFailures = failures + 1;
          const delay = wrongPinDelayMs(nextFailures);
          setFailures(nextFailures);
          setWaitUntil(Date.now() + delay);
          setPin("");
          setError(
            delay
              ? `Wrong PIN. Wait ${Math.ceil(delay / 1000)} seconds and try again.`
              : "Wrong PIN. Try again.",
          );
        }
      } finally {
        setBusy(false);
      }
    },
    [busy, failures, firstPin, record, stage, unlock, userId, waitUntil],
  );

  useEffect(() => {
    if (locked && pin.length === 4) void submitPin(pin);
  }, [locked, pin, submitPin]);

  async function unlockWithFingerprint() {
    if (!record?.credentialId || busy) return;
    setBusy(true);
    setError("");
    const ok = await verifyFingerprint(record.credentialId);
    setBusy(false);
    if (ok) {
      unlock();
    } else {
      setError("Fingerprint did not open Mamagist. Use your PIN.");
    }
  }

  async function verifyPassword() {
    if (!user?.email || !password || busy) return;
    setBusy(true);
    setError("");
    const ok = await verifyAccountPassword(
      (input) => supabase.auth.signInWithPassword(input),
      user.email,
      password,
      user.id,
    );
    setBusy(false);
    if (!ok) {
      setError("Password is not correct. You are still signed in.");
      return;
    }
    setPassword("");
    setStage("choice");
  }

  function turnOff() {
    if (!user) return;
    removeAppLock(user.id);
    setRecord(null);
    unlock(null);
  }

  // While the saved session loads, hold private screens if this phone has
  // app lock on. Exempt pages render straight away.
  const checkingLock = loading || Boolean(user && checkedFor !== user.id);
  if (checkingLock && !exempt && hasAnyAppLock()) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-5 text-foreground">
        <div className="text-center">
          <LogoMark className="mx-auto h-20 w-20" />
          <p className="mt-4 font-extrabold">Mamagist is locked</p>
        </div>
      </main>
    );
  }

  if (!locked || exempt || !record || !user) return <>{children}</>;

  const heading =
    stage === "password"
      ? "Enter your Mamagist password."
      : stage === "choice"
        ? "Password confirmed. What do you want to do?"
        : stage === "setPin"
          ? "Choose a new 4 number PIN."
          : stage === "confirmPin"
            ? "Enter the new PIN again."
            : "Enter your 4 number PIN.";

  return (
    <main className="min-h-dvh bg-background px-5 py-10 text-foreground">
      <div className="mx-auto flex min-h-[calc(100dvh-80px)] w-full max-w-[360px] flex-col items-center">
        <LogoMark className="h-20 w-20" />
        <h1 className="mt-5 text-center text-2xl font-black">Mamagist is locked</h1>
        <p className="mt-2 text-center font-semibold text-muted">{heading}</p>
        {error && (
          <p role="alert" className="mt-4 rounded-2xl bg-surface p-3 text-center font-bold">
            {error}
          </p>
        )}
        {stage === "password" ? (
          <div className="mt-7 w-full space-y-4">
            <PasswordInput
              aria-label="Mamagist password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Mamagist password"
            />
            <button
              type="button"
              disabled={busy || !password}
              onClick={() => void verifyPassword()}
              className="h-12 w-full rounded-full bg-primary font-extrabold text-primary-contrast disabled:opacity-40"
            >
              {busy ? "Checking..." : "Confirm password"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStage("pin");
                setError("");
              }}
              className="h-11 w-full font-extrabold text-primary"
            >
              Back to PIN
            </button>
          </div>
        ) : stage === "choice" ? (
          <div className="mt-7 w-full space-y-3">
            <button
              type="button"
              onClick={() => {
                setStage("setPin");
                setPin("");
                setError("");
              }}
              className="h-12 w-full rounded-full bg-primary font-extrabold text-primary-contrast"
            >
              Set a new PIN
            </button>
            <button
              type="button"
              onClick={turnOff}
              className="h-12 w-full rounded-full bg-surface font-extrabold"
            >
              Turn app lock off
            </button>
          </div>
        ) : (
          <>
            <div className="mt-8 w-full">
              <PinPad
                value={pin}
                onChange={setPin}
                disabled={busy || (stage === "pin" && Date.now() < waitUntil)}
              />
            </div>
            {stage === "pin" && canFingerprint && record.fingerprintEnabled && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void unlockWithFingerprint()}
                className="mt-6 flex h-12 items-center gap-2 rounded-full bg-surface px-5 font-extrabold disabled:opacity-40"
              >
                <Fingerprint className="h-6 w-6" aria-hidden /> Use fingerprint
              </button>
            )}
            {stage === "pin" ? (
              <button
                type="button"
                onClick={() => {
                  setStage("password");
                  setError("");
                }}
                className="mt-5 h-11 font-extrabold text-primary"
              >
                Forgot PIN?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setStage("choice");
                  setPin("");
                  setFirstPin("");
                  setError("");
                }}
                className="mt-5 h-11 font-extrabold text-primary"
              >
                Back
              </button>
            )}
          </>
        )}
        <p className="mt-auto pt-8 text-center text-sm font-bold text-muted">
          Emergency? Call your hospital or clinic now. Do not wait to unlock the app.
        </p>
      </div>
    </main>
  );
}

export function AppLockSettings() {
  const { user } = useAuth();
  const [record, setRecord] = useState<AppLockRecord | null>(null);
  const [mode, setMode] = useState<"idle" | "set" | "confirm" | "verify" | "password">("idle");
  const [pin, setPin] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [pendingAction, setPendingAction] = useState<"change" | "off" | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [canFingerprint, setCanFingerprint] = useState(false);

  const settingsUserId = user?.id;
  useEffect(() => {
    if (settingsUserId) setRecord(readAppLock(settingsUserId));
    void fingerprintAvailable().then(setCanFingerprint);
  }, [settingsUserId]);

  function proceedAfterVerify() {
    setError("");
    setPassword("");
    if (pendingAction === "off" && user) {
      removeAppLock(user.id);
      setRecord(null);
      setNotice("App lock is off.");
      setMode("idle");
    } else {
      setMode("set");
    }
    setPendingAction(null);
  }

  async function finishPin(candidate: string) {
    if (!user || busy) return;
    if (mode === "set") {
      setFirstPin(candidate);
      setPin("");
      setMode("confirm");
      return;
    }
    if (mode === "confirm") {
      if (candidate !== firstPin) {
        setError("PINs do not match. Start again.");
        setPin("");
        setFirstPin("");
        setMode("set");
        return;
      }
      setBusy(true);
      try {
        const next = await saveAppLock(
          user.id,
          candidate,
          record?.fingerprintEnabled ?? false,
          record?.credentialId,
        );
        setRecord(next);
        setNotice(
          "App lock is on. A quick refresh will not ask again. Mamagist will ask when you return after leaving it.",
        );
        setMode("idle");
        setPin("");
        setFirstPin("");
      } finally {
        setBusy(false);
      }
      return;
    }
    if (mode === "verify" && record) {
      setBusy(true);
      const ok = await verifyPin(record, candidate);
      setBusy(false);
      setPin("");
      if (!ok) {
        setError("Wrong PIN. Try again or use your password.");
        return;
      }
      proceedAfterVerify();
    }
  }

  useEffect(() => {
    if (pin.length === 4 && mode !== "idle" && mode !== "password") void finishPin(pin);
    // finishPin reads current mode and record.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  async function verifyPassword() {
    if (!user?.email || !password || busy) return;
    setBusy(true);
    setError("");
    const ok = await verifyAccountPassword(
      (input) => supabase.auth.signInWithPassword(input),
      user.email,
      password,
      user.id,
    );
    setBusy(false);
    if (!ok) {
      setError("Password is not correct. You are still signed in.");
      return;
    }
    proceedAfterVerify();
  }

  async function toggleFingerprint() {
    if (!user || !record || busy) return;
    setBusy(true);
    setError("");
    try {
      if (record.fingerprintEnabled) {
        setRecord(updateAppLockFingerprint(record, false, undefined));
        setNotice("Fingerprint unlock is off. PIN still works.");
      } else {
        const credentialId = await registerFingerprint(user.id, user.email ?? "");
        setRecord(updateAppLockFingerprint(record, true, credentialId));
        setNotice("Fingerprint unlock is on. PIN still works if fingerprint fails.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Fingerprint setup did not work.");
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    setMode("idle");
    setPin("");
    setFirstPin("");
    setPassword("");
    setPendingAction(null);
    setError("");
  }

  if (!user) return null;
  return (
    <section aria-label="App lock settings">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-base font-bold text-foreground">
          <Lock className="h-5 w-5" aria-hidden /> App lock
        </span>
        <span className="text-sm font-extrabold text-muted">{record ? "On" : "Off"}</span>
      </div>
      <p className="mt-2 text-[15px] leading-relaxed text-foreground">
        Optional 4 number PIN for this phone. You stay signed in. The PIN stays on this phone.
      </p>
      {notice && <p className="mt-2 font-bold text-foreground">{notice}</p>}
      {error && (
        <p role="alert" className="mt-2 font-bold text-foreground">
          {error}
        </p>
      )}
      {mode === "password" ? (
        <div className="mt-5 space-y-3">
          <p className="text-center font-extrabold">Enter your Mamagist password</p>
          <PasswordInput
            aria-label="Mamagist password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Mamagist password"
          />
          <button
            type="button"
            disabled={busy || !password}
            onClick={() => void verifyPassword()}
            className="h-12 w-full rounded-full bg-primary font-extrabold text-primary-contrast disabled:opacity-40"
          >
            {busy ? "Checking..." : "Confirm password"}
          </button>
          <button
            type="button"
            onClick={() => setMode("verify")}
            className="h-11 w-full font-extrabold text-primary"
          >
            Use PIN instead
          </button>
          <button
            type="button"
            onClick={cancel}
            className="h-11 w-full font-extrabold text-primary"
          >
            Cancel
          </button>
        </div>
      ) : mode !== "idle" ? (
        <div className="mt-5">
          <p className="mb-5 text-center font-extrabold">
            {mode === "verify"
              ? "Enter current PIN"
              : mode === "confirm"
                ? "Enter PIN again"
                : "Choose 4 number PIN"}
          </p>
          <PinPad value={pin} onChange={setPin} disabled={busy} />
          {mode === "verify" && (
            <button
              type="button"
              onClick={() => {
                setMode("password");
                setError("");
              }}
              className="mt-4 h-11 w-full font-extrabold text-primary"
            >
              Use password instead
            </button>
          )}
          <button
            type="button"
            onClick={cancel}
            className="mt-2 h-11 w-full font-extrabold text-primary"
          >
            Cancel
          </button>
        </div>
      ) : record ? (
        <div className="mt-4 space-y-2">
          {canFingerprint && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void toggleFingerprint()}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-surface font-extrabold disabled:opacity-40"
            >
              <Fingerprint className="h-5 w-5" aria-hidden />
              {record.fingerprintEnabled ? "Turn fingerprint off" : "Use fingerprint"}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setPendingAction("change");
              setMode("verify");
              setError("");
              setNotice("");
            }}
            className="h-12 w-full rounded-full border-2 border-primary font-extrabold"
          >
            Change PIN
          </button>
          <button
            type="button"
            onClick={() => {
              setPendingAction("off");
              setMode("verify");
              setError("");
              setNotice("");
            }}
            className="h-12 w-full rounded-full bg-surface font-extrabold"
          >
            Turn app lock off
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setMode("set");
            setError("");
            setNotice("");
          }}
          className="mt-4 h-12 w-full rounded-full bg-primary font-extrabold text-primary-contrast"
        >
          Turn app lock on
        </button>
      )}
    </section>
  );
}
