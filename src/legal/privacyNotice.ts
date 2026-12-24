import { PRIVACY_POLICY_VERSION } from "./legalInfo";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function read(storage: StorageLike | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function write(storage: StorageLike | null, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Notice storage is a convenience. Blocked storage must not block the app.
  }
}

export function privacyNoticeKey(userId: string): string {
  return `mamagist:privacy-seen:${userId}`;
}

export function shouldShowPrivacyNotice(
  storage: StorageLike | null,
  userId: string,
  version: string = PRIVACY_POLICY_VERSION,
): boolean {
  return Boolean(userId) && read(storage, privacyNoticeKey(userId)) !== version;
}

export function dismissPrivacyNotice(
  storage: StorageLike | null,
  userId: string,
  version: string = PRIVACY_POLICY_VERSION,
): void {
  if (userId) write(storage, privacyNoticeKey(userId), version);
}

export function voiceCallConsentKey(userId: string): string {
  return `mamagist:voice-call-consent:${userId}`;
}

export function hasVoiceCallConsent(storage: StorageLike | null, userId: string): boolean {
  return Boolean(userId) && read(storage, voiceCallConsentKey(userId)) === "1";
}

export function saveVoiceCallConsent(storage: StorageLike | null, userId: string): void {
  if (userId) write(storage, voiceCallConsentKey(userId), "1");
}
