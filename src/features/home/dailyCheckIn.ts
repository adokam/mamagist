// Daily feeling check-in. Phone only, never sent anywhere by itself.
export const FEELINGS = ["good", "tired", "nauseous", "worried"] as const;
export type Feeling = (typeof FEELINGS)[number];

export const FEELING_LABEL: Record<Feeling, string> = {
  good: "Good",
  tired: "Tired",
  nauseous: "Nauseous",
  worried: "Worried",
};

export const FEELING_RESPONSE: Record<Feeling, string> = {
  good: "Lovely. Keep taking care of yourself today.",
  tired: "Rest when you can. Small rest still helps.",
  nauseous: "Try small sips of water and small food when you can.",
  worried: "You are not alone. Tell Debby what is on your mind. If you feel very unwell, go to your clinic.",
};

export function checkInKey(userId: string, dateKey: string): string {
  return `mamagist:daily-checkin:${userId}:${dateKey}`;
}

export function isFeeling(value: string | null): value is Feeling {
  return value !== null && (FEELINGS as readonly string[]).includes(value);
}

export function readCheckIn(userId: string, dateKey: string): Feeling | null {
  if (!userId) return null;
  try {
    const value = window.localStorage.getItem(checkInKey(userId, dateKey));
    return isFeeling(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveCheckIn(userId: string, dateKey: string, feeling: Feeling): void {
  if (!userId) return;
  try {
    window.localStorage.setItem(checkInKey(userId, dateKey), feeling);
  } catch {
    // Phone storage blocked. The tap still shows on screen.
  }
}
