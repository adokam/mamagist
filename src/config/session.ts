// Sign out after inactivity. Plain helpers and phone storage, no screen code.
// The limits live here so Settings, the watcher and the message all agree.
export const INACTIVITY_LIMIT_MINUTES = 20;
export const WARNING_SECONDS = 60;

/** How often the watcher checks while the app is open. */
export const CHECK_EVERY_MS = 15_000;

const STORAGE_KEY = "mamagist:last-activity";
const SAVE_AT_MOST_EVERY_MS = 10_000;

const INACTIVITY_LIMIT_MS = INACTIVITY_LIMIT_MINUTES * 60_000;

/** "You were signed out after 20 minutes without activity." — uses the constant, not a fixed number. */
export function signOutMessage(): string {
  return `You were signed out after ${INACTIVITY_LIMIT_MINUTES} minutes without activity.`;
}

/** True when the time since the last activity is longer than the limit. No saved time means active now. */
export function isInactive(lastActivityMs: number | null, nowMs: number): boolean {
  if (lastActivityMs === null) return false;
  return nowMs - lastActivityMs > INACTIVITY_LIMIT_MS;
}

/** Whole seconds left until sign out. Never below zero. No saved time means the full limit. */
export function remainingSeconds(lastActivityMs: number | null, nowMs: number): number {
  if (lastActivityMs === null) return INACTIVITY_LIMIT_MINUTES * 60;
  return Math.max(0, Math.ceil((INACTIVITY_LIMIT_MS - (nowMs - lastActivityMs)) / 1000));
}

/** True in the last WARNING_SECONDS before the limit. */
export function shouldWarn(lastActivityMs: number | null, nowMs: number): boolean {
  if (lastActivityMs === null) return false;
  const remaining = remainingSeconds(lastActivityMs, nowMs);
  return remaining > 0 && remaining <= WARNING_SECONDS;
}

/** The saved time of the last activity, or null when nothing is saved. */
export function readLastActivity(): number | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return null;
    const value = Number(saved);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    // Storage blocked: treat as active now.
    return null;
  }
}

/** Save the time of the last activity, at most once every 10 seconds. */
export function touchActivity(nowMs: number = Date.now()): void {
  const last = readLastActivity();
  if (last !== null && nowMs - last < SAVE_AT_MOST_EVERY_MS) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, String(nowMs));
  } catch {
    // Activity tracking is a nice-to-have when storage is blocked.
  }
}

/** Forget the saved activity time (on sign out). */
export function clearLastActivity(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to do when storage is blocked.
  }
}
