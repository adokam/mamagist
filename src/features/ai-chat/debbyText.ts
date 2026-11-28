// Header line and start-screen greeting. Pure functions.
import { homeCard, weeksAndDays } from "@/features/home/homeSummary";
import type { CalendarDate } from "@/features/pregnancy-calculator/calendarDate";
import type { LifeStage, ProfileSummary } from "@/features/profile/privateProfile";

export const MAX_MESSAGE_LENGTH = 1000;
export const SHOW_COUNTER_AFTER = 900;

function isNewMother(stage: LifeStage | null | undefined) {
  return stage === "new_mother" || stage === "breastfeeding";
}

/** "Your pregnancy guide · 26 weeks, 4 days", "Your pregnancy guide", or "Your guide for new mothers". */
export function guideLine(profile: ProfileSummary, today: CalendarDate): string {
  if (isNewMother(profile.stage)) return "Your guide for new mothers";
  const card = homeCard(profile, today);
  return card.kind === "pregnancy"
    ? `Your pregnancy guide · ${weeksAndDays(card.age)}`
    : "Your pregnancy guide";
}

/** Her first name only, for greetings. */
function firstName(fullName: string | null | undefined): string {
  return (fullName ?? "").trim().split(/\s+/)[0] ?? "";
}

/** The hour of the day (0-23) in her time zone. */
export function hourInTimeZone(
  timeZone: string | null | undefined,
  now: Date = new Date(),
): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timeZone ?? undefined,
      hour: "numeric",
      hourCycle: "h23",
    }).format(now),
  );
}

/**
 * The start-screen greeting: "Morning, Ada. How are you feeling?" before
 * 12:00, "Afternoon, ..." before 17:00, "Evening, ..." from 17:00, in her
 * time zone. No name and no comma when there is no name. Not a message and
 * never saved — it only shows while the chat is empty.
 */
export function startGreeting(
  fullName: string | null | undefined,
  timeZone: string | null | undefined,
  now: Date = new Date(),
): string {
  const first = firstName(fullName);
  const hour = hourInTimeZone(timeZone, now);
  const part = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  return first ? `${part}, ${first}. How are you feeling?` : `${part}. How are you feeling?`;
}
