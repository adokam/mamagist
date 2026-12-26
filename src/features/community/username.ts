export const RESERVED_USERNAMES = new Set([
  "mamagist",
  "debby",
  "admin",
  "support",
  "mamagist_official",
  "mamagist_support",
  "official_mamagist",
  "askdebby",
  "debby_official",
  "mamagist_admin",
  "debby_admin",
  "mamagist_team",
  "debby_team",
  "official_debby",
  "mamagist_help",
  "debby_help",
]);

const RESERVED_DISPLAY_KEYS = new Set([
  "mamagist",
  "debby",
  "admin",
  "support",
  "mamagistofficial",
  "debbyofficial",
  "officialmamagist",
  "officialdebby",
  "mamagistsupport",
  "debbysupport",
  "mamagistadmin",
  "debbyadmin",
  "mamagistteam",
  "debbyteam",
  "askdebby",
]);

export function normalizeUsername(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function isReservedUsername(value: string): boolean {
  return RESERVED_USERNAMES.has(normalizeUsername(value));
}

export function validateUsername(value: string): string | null {
  const username = normalizeUsername(value);
  if (!username) return "Choose a username.";
  if (username.length < 3) return "Username is too short. Use at least 3 characters.";
  if (username.length > 20) return "Username is too long. Use 20 characters or less.";
  if (!/^[a-z]/.test(username)) return "Username must start with a letter.";
  if (!/^[a-z0-9._]+$/.test(username)) {
    return "Use only letters, numbers, dot and underscore. No spaces.";
  }
  if (/[._]$/.test(username) || /[._]{2}/.test(username)) {
    return "Dot and underscore cannot be together or at the end.";
  }
  if (isReservedUsername(username)) return "That username is reserved for Mamagist.";
  return null;
}

export function suggestUsername(displayName: string): string {
  const base = displayName
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 20);
  if (base.length >= 3 && !isReservedUsername(base)) return base;
  if (base.length > 0) {
    const padded = `${base}mam`.slice(0, 20);
    if (!isReservedUsername(padded)) return padded;
  }
  return "mamagistmother";
}

export function usernameSuggestionVariant(username: string): string {
  const base = normalizeUsername(username).replace(/[._]+$/g, "").slice(0, 18) || "mother";
  return `${base}2`;
}

function displayKey(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}

export function isReservedDisplayName(value: string): boolean {
  const key = displayKey(value);
  return (
    RESERVED_DISPLAY_KEYS.has(key) ||
    /^(mamagist|debby)(official|support|admin|team|help)$/.test(key) ||
    /^official(mamagist|debby)$/.test(key)
  );
}

export function validateDisplayName(value: string): string | null {
  const name = value.trim();
  if (!name) return "Enter the name other mothers will see.";
  if (name.length > 80) return "Name is too long. Use 80 characters or less.";
  if (isReservedDisplayName(name)) {
    return "That name is reserved for Mamagist. Please use your own name.";
  }
  return null;
}

export function nextUsernameChangeDate(changedAt: string | null | undefined): Date | null {
  if (!changedAt) return null;
  const changed = new Date(changedAt);
  if (Number.isNaN(changed.getTime())) return null;
  return new Date(changed.getTime() + 30 * 24 * 60 * 60 * 1000);
}

export function usernameChangeLocked(
  changedAt: string | null | undefined,
  now = new Date(),
): boolean {
  const next = nextUsernameChangeDate(changedAt);
  return Boolean(next && next.getTime() > now.getTime());
}

export function formatUsernameChangeDate(changedAt: string | null | undefined): string | null {
  const next = nextUsernameChangeDate(changedAt);
  if (!next) return null;
  return next.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
