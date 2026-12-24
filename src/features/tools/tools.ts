// Pure logic and device-only storage for the mother tools.
//
// Privacy: entries live only in this phone's localStorage, under a key that
// includes her user id. Nothing here is sent anywhere or logged. When there
// is no signed-in user id, nothing is read or written at all, so one mother
// can never see another mother's entries on a shared phone.

export const TOOL_IDS = [
  "kick-counter",
  "contraction-counter",
  "weight-tracker",
  "danger-signs",
  "feeding-tracker",
] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export function isToolId(value: string): value is ToolId {
  return (TOOL_IDS as readonly string[]).includes(value);
}

export type ToolMeta = { id: ToolId; title: string; subtitle: string };

export const TOOLS: ToolMeta[] = [
  {
    id: "kick-counter",
    title: "Kick counter",
    subtitle: "Count baby movements and save each session.",
  },
  {
    id: "contraction-counter",
    title: "Contraction counter",
    subtitle: "Time contractions and the gap between them.",
  },
  {
    id: "weight-tracker",
    title: "Weight tracker",
    subtitle: "Record your weight and see the change over time.",
  },
  {
    id: "danger-signs",
    title: "Danger signs checker",
    subtitle: "Check warning signs and know when to get care fast.",
  },
  {
    id: "feeding-tracker",
    title: "Feeding tracker",
    subtitle: "Time feeds from the left, right or bottle.",
  },
];

export function toolMeta(id: ToolId): ToolMeta {
  return TOOLS.find((tool) => tool.id === id) ?? TOOLS[0]!;
}

/* ------------------------------------------------------------------ types */

export type KickSession = {
  id: string;
  count: number;
  startedAt: string; // ISO
  endedAt: string; // ISO
  durationSec: number;
};

export type Contraction = {
  id: string;
  startedAt: string; // ISO
  endedAt: string; // ISO
};

export type WeightEntry = {
  id: string;
  kg: number;
  date: string; // YYYY-MM-DD
};

export type FeedingSide = "left" | "right" | "bottle";

export type Feeding = {
  id: string;
  side: FeedingSide;
  startedAt: string; // ISO
  endedAt: string; // ISO
};

export type StoredKind = "kicks" | "contractions" | "weights" | "feedings";

const HISTORY_LIMIT: Record<StoredKind, number> = {
  kicks: 50,
  contractions: 100,
  weights: 200,
  feedings: 200,
};

/* --------------------------------------------------------------- storage */

export function toolsStorageKey(userId: string, kind: StoredKind): string {
  return `mamagist:tools:${encodeURIComponent(userId)}:${kind}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isIso(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function parseKickSessions(value: unknown): KickSession[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is KickSession =>
      isRecord(item) &&
      typeof item.id === "string" &&
      typeof item.count === "number" &&
      Number.isFinite(item.count) &&
      item.count >= 0 &&
      isIso(item.startedAt) &&
      isIso(item.endedAt) &&
      typeof item.durationSec === "number" &&
      Number.isFinite(item.durationSec) &&
      item.durationSec >= 0,
  );
}

export function parseContractions(value: unknown): Contraction[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Contraction =>
      isRecord(item) &&
      typeof item.id === "string" &&
      isIso(item.startedAt) &&
      isIso(item.endedAt),
  );
}

export function parseWeightEntries(value: unknown): WeightEntry[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is WeightEntry =>
      isRecord(item) &&
      typeof item.id === "string" &&
      typeof item.kg === "number" &&
      Number.isFinite(item.kg) &&
      typeof item.date === "string" &&
      isValidDateKey(item.date),
  );
}

export function parseFeedings(value: unknown): Feeding[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Feeding =>
      isRecord(item) &&
      typeof item.id === "string" &&
      (item.side === "left" || item.side === "right" || item.side === "bottle") &&
      isIso(item.startedAt) &&
      isIso(item.endedAt),
  );
}

/** Read her saved entries for one tool. No user id means no storage access. */
export function loadToolEntries<T>(
  userId: string,
  kind: StoredKind,
  parse: (value: unknown) => T[],
): T[] {
  if (!userId || typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(toolsStorageKey(userId, kind));
    if (!raw) return [];
    return parse(JSON.parse(raw) as unknown).slice(0, HISTORY_LIMIT[kind]);
  } catch {
    return [];
  }
}

/** Save her entries for one tool on this phone only. */
export function saveToolEntries<T>(userId: string, kind: StoredKind, entries: T[]): void {
  if (!userId || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      toolsStorageKey(userId, kind),
      JSON.stringify(entries.slice(0, HISTORY_LIMIT[kind])),
    );
  } catch {
    // Phone storage blocked or full. The entry still shows on screen.
  }
}

/* ------------------------------------------------------------ formatting */

/** "0:45", "12:05" or "1:02:30" from a number of seconds. */
export function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;
  const mm = hours > 0 ? String(minutes).padStart(2, "0") : String(minutes);
  const ss = String(seconds).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Short words for a duration, e.g. "45 sec", "3 min", "1 hr 5 min". */
export function formatDurationWords(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return `${sec} sec`;
  const minutes = Math.floor(sec / 60);
  const seconds = sec % 60;
  if (minutes < 60) return seconds > 0 ? `${minutes} min ${seconds} sec` : `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest > 0 ? `${hours} hr ${rest} min` : `${hours} hr`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit" }).format(date);
}

/** Local YYYY-MM-DD for a Date, matching how her phone sees the day. */
export function toDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function isValidDateKey(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function formatDateKey(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey;
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(year!, month! - 1, day!));
}

function durationSecBetween(startedAt: string, endedAt: string): number {
  return Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(startedAt)) / 1000));
}

/* ----------------------------------------------------------------- kicks */

export function createKickSession(input: {
  id: string;
  count: number;
  startedAt: string;
  endedAt: string;
  durationSec: number;
}): KickSession {
  return {
    id: input.id,
    count: Math.max(0, Math.floor(input.count)),
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    durationSec: Math.max(0, Math.round(input.durationSec)),
  };
}

/** Newest first, capped so phone storage stays small. */
export function addKickSession(sessions: KickSession[], session: KickSession): KickSession[] {
  return [session, ...sessions].slice(0, HISTORY_LIMIT.kicks);
}

/* ----------------------------------------------------------- contractions */

export type ContractionRow = {
  contraction: Contraction;
  durationSec: number;
  /** Seconds from the start of the previous contraction to this start. */
  gapFromPreviousStartSec: number | null;
  /** Seconds of rest between the end of the previous one and this start. */
  restBeforeSec: number | null;
};

/** Rows newest first, with duration and gaps worked out from the one before. */
export function contractionRows(contractions: Contraction[]): ContractionRow[] {
  const sorted = [...contractions].sort(
    (a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt),
  );
  const rows = sorted.map((contraction, index) => {
    const previous = index > 0 ? sorted[index - 1]! : null;
    return {
      contraction,
      durationSec: durationSecBetween(contraction.startedAt, contraction.endedAt),
      gapFromPreviousStartSec: previous
        ? durationSecBetween(previous.startedAt, contraction.startedAt)
        : null,
      restBeforeSec: previous
        ? durationSecBetween(previous.endedAt, contraction.startedAt)
        : null,
    };
  });
  return rows.reverse();
}

export function addContraction(list: Contraction[], item: Contraction): Contraction[] {
  return [item, ...list].slice(0, HISTORY_LIMIT.contractions);
}

/* ---------------------------------------------------------------- weight */

export const WEIGHT_MIN_KG = 30;
export const WEIGHT_MAX_KG = 250;

export type WeightValidation =
  | { ok: true; kg: number; date: string }
  | { ok: false; error: string };

export function validateWeight(
  kgInput: string,
  date: string,
  todayKey: string,
): WeightValidation {
  const cleaned = kgInput.trim().replace(",", ".");
  if (!cleaned) return { ok: false, error: "Enter your weight in kg." };
  const kg = Number(cleaned);
  if (!Number.isFinite(kg)) return { ok: false, error: "Weight must be a number, like 68.5." };
  if (kg < WEIGHT_MIN_KG || kg > WEIGHT_MAX_KG) {
    return {
      ok: false,
      error: `Check the weight. It should be between ${WEIGHT_MIN_KG} kg and ${WEIGHT_MAX_KG} kg.`,
    };
  }
  if (!date) return { ok: false, error: "Choose the date." };
  if (!isValidDateKey(date)) return { ok: false, error: "Choose a correct date." };
  if (date > todayKey) return { ok: false, error: "The date cannot be in the future." };
  return { ok: true, kg: Math.round(kg * 10) / 10, date };
}

/** One entry per day: adding the same date again replaces that day. Newest first. */
export function addWeightEntry(entries: WeightEntry[], entry: WeightEntry): WeightEntry[] {
  const rest = entries.filter((item) => item.date !== entry.date);
  return [entry, ...rest]
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, HISTORY_LIMIT.weights);
}

export type WeightSummary = {
  latest: WeightEntry | null;
  /** Change from the earliest entry to the latest, in kg. Null with under 2. */
  changeFromFirstKg: number | null;
  /** Change from the entry before the latest to the latest, in kg. */
  changeFromPreviousKg: number | null;
};

export function weightSummary(entries: WeightEntry[]): WeightSummary {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const latest = sorted.length > 0 ? sorted[sorted.length - 1]! : null;
  if (!latest || sorted.length < 2) {
    return { latest, changeFromFirstKg: null, changeFromPreviousKg: null };
  }
  const first = sorted[0]!;
  const previous = sorted[sorted.length - 2]!;
  const round = (value: number) => Math.round(value * 10) / 10;
  return {
    latest,
    changeFromFirstKg: round(latest.kg - first.kg),
    changeFromPreviousKg: round(latest.kg - previous.kg),
  };
}

export type WeightChartPoint = { x: number; y: number; entry: WeightEntry };

/** Points for a small SVG line graph, oldest to newest. */
export function weightChartPoints(
  entries: WeightEntry[],
  width = 320,
  height = 120,
  padding = 16,
): WeightChartPoint[] {
  const sorted = [...entries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  if (sorted.length === 0) return [];
  const weights = sorted.map((entry) => entry.kg);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const span = max - min;
  return sorted.map((entry, index) => {
    const x =
      sorted.length === 1
        ? width / 2
        : padding + (index / (sorted.length - 1)) * (width - padding * 2);
    const y =
      span === 0
        ? height / 2
        : height - padding - ((entry.kg - min) / span) * (height - padding * 2);
    return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, entry };
  });
}

export function formatKgChange(changeKg: number): string {
  if (changeKg === 0) return "No change";
  const sign = changeKg > 0 ? "+" : "−";
  return `${sign}${Math.abs(changeKg).toFixed(1)} kg`;
}

/* ----------------------------------------------------------- danger signs */

export type DangerLevel = "red" | "yellow" | "green";

export type DangerSymptom = {
  id: string;
  label: string;
  level: Exclude<DangerLevel, "green">;
};

export const DANGER_SYMPTOMS: DangerSymptom[] = [
  { id: "bleeding", label: "Bleeding from the vagina", level: "red" },
  {
    id: "severe-headache-vision",
    label: "Severe headache or eyes seeing blurry or flashing lights",
    level: "red",
  },
  { id: "swelling", label: "Face or hands suddenly swollen", level: "yellow" },
  {
    id: "baby-movement",
    label: "Baby moving less than usual, or baby has stopped moving",
    level: "red",
  },
  { id: "fever", label: "Fever or body feeling very hot", level: "yellow" },
  { id: "leaking-water", label: "Water leaking from the vagina", level: "red" },
  { id: "severe-belly-pain", label: "Severe belly pain", level: "red" },
  { id: "fits", label: "Fits or convulsions", level: "red" },
  {
    id: "vomiting",
    label: "Vomiting again and again and cannot keep water down",
    level: "red",
  },
  { id: "burning-urine", label: "Burning or pain when passing urine", level: "yellow" },
  {
    id: "breast-pain-fever",
    label: "Breast pain or redness with fever",
    level: "yellow",
  },
  { id: "baby-not-feeding", label: "Baby is not feeding well or refuses the breast", level: "red" },
];

export type DangerResult = {
  level: DangerLevel;
  title: string;
  message: string;
  matched: DangerSymptom[];
};

/**
 * Simple safety sorting, not a diagnosis. Any red flag means hospital now.
 * Yellow signs mean clinic today. None selected means keep watching, and
 * she can ask Debby about mild discomfort.
 */
export function evaluateDangerSigns(selectedIds: Iterable<string>): DangerResult {
  const selected = new Set(selectedIds);
  const matched = DANGER_SYMPTOMS.filter((symptom) => selected.has(symptom.id));

  if (matched.some((symptom) => symptom.level === "red")) {
    return {
      level: "red",
      title: "Go to hospital now",
      message:
        "What you picked can be a danger sign. Please go to the nearest hospital now, or call for help to take you. Do not wait until tomorrow. If you cannot move, call someone near you at once.",
      matched,
    };
  }
  if (matched.length > 0) {
    return {
      level: "yellow",
      title: "Go to clinic today",
      message:
        "What you picked needs to be checked today. Please go to your clinic or hospital today. If it gets worse, or you feel very unwell, go to hospital at once.",
      matched,
    };
  }
  return {
    level: "green",
    title: "No danger sign picked",
    message:
      "You did not pick any danger sign. Keep watching how you feel. If the discomfort is mild, you can ask Debby about it. If anything on this list starts, check again and get care fast.",
    matched,
  };
}

/* ---------------------------------------------------------------- feeding */

export const FEEDING_SIDE_LABEL: Record<FeedingSide, string> = {
  left: "Left breast",
  right: "Right breast",
  bottle: "Bottle",
};

export function addFeeding(list: Feeding[], item: Feeding): Feeding[] {
  return [item, ...list].slice(0, HISTORY_LIMIT.feedings);
}

export type FeedingSummary = {
  lastFeed: Feeding | null;
  todayCount: number;
  todayDurationSec: number;
};

export function feedingSummary(feedings: Feeding[], now: Date): FeedingSummary {
  const sorted = [...feedings].sort(
    (a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt),
  );
  const todayKey = toDateKey(now);
  const today = sorted.filter((feed) => toDateKey(new Date(feed.startedAt)) === todayKey);
  return {
    lastFeed: sorted.length > 0 ? sorted[0]! : null,
    todayCount: today.length,
    todayDurationSec: today.reduce(
      (sum, feed) => sum + durationSecBetween(feed.startedAt, feed.endedAt),
      0,
    ),
  };
}

export function feedingDurationSec(feed: Feeding): number {
  return durationSecBetween(feed.startedAt, feed.endedAt);
}
