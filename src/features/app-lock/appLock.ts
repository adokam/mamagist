export type AppLockRecord = {
  version: 1;
  userId: string;
  salt: string;
  hash: string;
  fingerprintEnabled: boolean;
  credentialId?: string | undefined;
};

const KEY_PREFIX = "mamagist:app-lock:v1:";
const SESSION_KEY_PREFIX = "mamagist:app-lock-session:v1:";
export const APP_LOCK_HIDDEN_MS = 30_000;
export const APP_LOCK_INACTIVITY_MS = 5 * 60_000;

export type AppLockSession = {
  version: 1;
  userId: string;
  settingsKey: string;
  unlockedAt: number;
  lastActiveAt: number;
  hiddenAt: number | null;
};

/**
 * Public and recovery pages never sit behind the PIN. A mother who forgot
 * her PIN must always reach log in and password reset pages.
 */
export const APP_LOCK_EXEMPT_PREFIXES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/invite",
  "/privacy",
  "/terms",
  "/install",
] as const;

export function isAppLockExemptPath(pathname: string): boolean {
  const path = pathname.split(/[?#]/)[0] || "/";
  return APP_LOCK_EXEMPT_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(`${prefix}/`),
  );
}

/** True when any account on this phone has app lock on. Used to hold the
 * app shell while the saved session is still loading, so private screens
 * never flash before the PIN screen. */
export function hasAnyAppLock(): boolean {
  const store = storage();
  if (!store) return false;
  try {
    for (let index = 0; index < store.length; index += 1) {
      if (store.key(index)?.startsWith(KEY_PREFIX)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

export type PasswordSignIn = (input: {
  email: string;
  password: string;
}) => Promise<{ data: { user: { id: string } | null }; error: unknown }>;

/**
 * Check the account password for forgot PIN and settings changes. A failed
 * sign in attempt does not clear the session she already has, so she stays
 * signed in when the password is wrong.
 */
export async function verifyAccountPassword(
  signIn: PasswordSignIn,
  email: string,
  password: string,
  userId: string,
): Promise<boolean> {
  if (!email || !password || !userId) return false;
  try {
    const { data, error } = await signIn({ email, password });
    return !error && data.user?.id === userId;
  } catch {
    return false;
  }
}

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function hashPin(pin: string, salt: string): Promise<string> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: base64ToBytes(salt),
      iterations: 120_000,
    },
    material,
    256,
  );
  return bytesToBase64(new Uint8Array(bits));
}

export function readAppLock(userId: string): AppLockRecord | null {
  if (!userId) return null;
  try {
    const raw = storage()?.getItem(`${KEY_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppLockRecord;
    return parsed.version === 1 && parsed.userId === userId && parsed.salt && parsed.hash
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export async function saveAppLock(
  userId: string,
  pin: string,
  fingerprintEnabled = false,
  credentialId?: string,
): Promise<AppLockRecord> {
  if (!/^\d{4}$/.test(pin)) throw new Error("PIN must be 4 numbers.");
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const salt = bytesToBase64(saltBytes);
  const record: AppLockRecord = {
    version: 1,
    userId,
    salt,
    hash: await hashPin(pin, salt),
    fingerprintEnabled,
    credentialId,
  };
  storage()?.setItem(`${KEY_PREFIX}${userId}`, JSON.stringify(record));
  clearAppLockSession(userId);
  return record;
}

export function updateAppLockFingerprint(
  record: AppLockRecord,
  fingerprintEnabled: boolean,
  credentialId?: string,
): AppLockRecord {
  const next = { ...record, fingerprintEnabled, credentialId };
  storage()?.setItem(`${KEY_PREFIX}${record.userId}`, JSON.stringify(next));
  clearAppLockSession(record.userId);
  return next;
}

export function removeAppLock(userId: string): void {
  storage()?.removeItem(`${KEY_PREFIX}${userId}`);
  clearAppLockSession(userId);
}

function appLockSettingsKey(record: AppLockRecord): string {
  return [
    record.salt,
    record.hash,
    record.fingerprintEnabled ? "fingerprint-on" : "fingerprint-off",
    record.credentialId ?? "",
  ].join(".");
}

function writeAppLockSession(session: AppLockSession): void {
  try {
    storage()?.setItem(`${SESSION_KEY_PREFIX}${session.userId}`, JSON.stringify(session));
  } catch {
    // A refresh will simply ask for the PIN if the phone refuses storage.
  }
}

export function readAppLockSession(userId: string): AppLockSession | null {
  if (!userId) return null;
  try {
    const raw = storage()?.getItem(`${SESSION_KEY_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppLockSession;
    return parsed.version === 1 &&
      parsed.userId === userId &&
      typeof parsed.settingsKey === "string" &&
      Number.isFinite(parsed.unlockedAt) &&
      Number.isFinite(parsed.lastActiveAt) &&
      (parsed.hiddenAt === null || Number.isFinite(parsed.hiddenAt))
      ? parsed
      : null;
  } catch {
    return null;
  }
}

export function clearAppLockSession(userId: string): void {
  if (!userId) return;
  try {
    storage()?.removeItem(`${SESSION_KEY_PREFIX}${userId}`);
  } catch {
    // Nothing else can be done if browser storage is unavailable.
  }
}

/**
 * Remember only that this account unlocked recently. No PIN is stored.
 * The settings key ties the unlock to the current PIN and fingerprint
 * setup, so changing either one makes the next load ask again.
 */
export function markAppLockUnlocked(record: AppLockRecord, now = Date.now()): AppLockSession {
  const session: AppLockSession = {
    version: 1,
    userId: record.userId,
    settingsKey: appLockSettingsKey(record),
    unlockedAt: now,
    lastActiveAt: now,
    hiddenAt: null,
  };
  writeAppLockSession(session);
  return session;
}

export function isAppLockSessionValid(
  record: AppLockRecord,
  session: AppLockSession | null,
  now = Date.now(),
): boolean {
  if (!session) return false;
  if (session.userId !== record.userId) return false;
  if (session.settingsKey !== appLockSettingsKey(record)) return false;
  if (session.unlockedAt > session.lastActiveAt) return false;
  if (session.lastActiveAt > now) return false;
  if (now - session.lastActiveAt >= APP_LOCK_INACTIVITY_MS) return false;
  if (shouldLockAfterHidden(session.hiddenAt, now)) return false;
  return true;
}

export function touchAppLockSession(
  record: AppLockRecord,
  now = Date.now(),
): AppLockSession | null {
  const session = readAppLockSession(record.userId);
  if (!isAppLockSessionValid(record, session, now)) return null;
  const next = { ...session!, lastActiveAt: now, hiddenAt: null };
  writeAppLockSession(next);
  return next;
}

export function markAppLockHidden(record: AppLockRecord, now = Date.now()): AppLockSession | null {
  const session = readAppLockSession(record.userId);
  if (!session || session.settingsKey !== appLockSettingsKey(record)) return null;
  const next = { ...session, hiddenAt: session.hiddenAt ?? now };
  writeAppLockSession(next);
  return next;
}

export async function verifyPin(record: AppLockRecord, pin: string): Promise<boolean> {
  if (!/^\d{4}$/.test(pin)) return false;
  const candidate = await hashPin(pin, record.salt);
  if (candidate.length !== record.hash.length) return false;
  let diff = 0;
  for (let index = 0; index < candidate.length; index += 1) {
    diff |= candidate.charCodeAt(index) ^ record.hash.charCodeAt(index);
  }
  return diff === 0;
}

export function shouldLockAfterHidden(hiddenAt: number | null, now: number): boolean {
  return hiddenAt !== null && now - hiddenAt >= APP_LOCK_HIDDEN_MS;
}

export function wrongPinDelayMs(failures: number): number {
  if (failures < 3) return 0;
  return Math.min(30_000, 2 ** (failures - 3) * 2_000);
}

export async function fingerprintAvailable(): Promise<boolean> {
  try {
    return Boolean(
      window.PublicKeyCredential &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()),
    );
  } catch {
    return false;
  }
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  return base64ToBytes(padded);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function registerFingerprint(userId: string, email: string): Promise<string> {
  if (!(await fingerprintAvailable()))
    throw new Error("Fingerprint is not available on this phone.");
  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Mamagist", id: window.location.hostname },
      user: {
        id: new TextEncoder().encode(userId),
        name: email || "Mamagist mother",
        displayName: "Mamagist mother",
      },
      pubKeyCredParams: [
        { type: "public-key", alg: -7 },
        { type: "public-key", alg: -257 },
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred",
      },
      timeout: 60_000,
      attestation: "none",
    },
  })) as PublicKeyCredential | null;
  if (!credential) throw new Error("Fingerprint setup was cancelled.");
  return bytesToBase64Url(new Uint8Array(credential.rawId));
}

export async function verifyFingerprint(credentialId: string): Promise<boolean> {
  if (!(await fingerprintAvailable()) || !credentialId) return false;
  try {
    const credential = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        rpId: window.location.hostname,
        allowCredentials: [
          { type: "public-key", id: base64UrlToBytes(credentialId), transports: ["internal"] },
        ],
        userVerification: "required",
        timeout: 60_000,
      },
    });
    return Boolean(credential);
  } catch {
    return false;
  }
}
