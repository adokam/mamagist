import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Baby,
  CalendarDays,
  Check,
  ChevronRight,
  Frown,
  HeartHandshake,
  Lightbulb,
  ListChecks,
  Moon,
  Settings,
  Smile,
  Footprints,
  HeartPulse,
  Milk,
  Scale,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";

import { PrimaryButton } from "@/components/Buttons";
import { SurfaceCard, LineCard } from "@/components/Cards";
import { LoadError } from "@/components/LoadError";
import { ProgressRing } from "@/components/ProgressRing";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/AuthProvider";
import { useOpenDebby } from "@/features/ai-chat/useOpenDebby";
import { doneText } from "@/features/daily-checklist/checklistText";
import { useDailyChecklist } from "@/features/daily-checklist/useDailyChecklist";
import {
  formatCalendarDate,
  formatDateLine,
  todayInLocalTimeZone,
  type CalendarDate,
} from "@/features/pregnancy-calculator/calendarDate";
import { profileSummaryQuery } from "@/features/profile/privateProfile";
import { InstallCard } from "@/features/pwa/InstallCard";
import { readLastWeeklyTip, saveLastWeeklyTip } from "@/features/pwa/offlineCache";
import { supabase } from "@/integrations/supabase/client";
import { toIsoDate } from "@/features/pregnancy-calculator/calendarDate";
import { cn } from "@/lib/utils";

import {
  babyAgeText,
  daysToGoText,
  greeting,
  homeCard,
  trimesterName,
  weeksAndDays,
  type HomeCard,
} from "./homeSummary";
import {
  FEELINGS,
  FEELING_LABEL,
  FEELING_RESPONSE,
  readCheckIn,
  saveCheckIn,
  type Feeling,
} from "./dailyCheckIn";

function weeklyTipQuery(week: number | null) {
  return {
    queryKey: ["weekly-content", week] as const,
    enabled: week !== null,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("weekly_content")
        .select("title, body, tip")
        .eq("week", week ?? 0)
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data && (data.tip?.trim() || data.body?.trim()) ? { title: data.title?.trim() || null, body: data.body?.trim() || null, tip: data.tip?.trim() || null } : null;
    },
  };
}

export function HomePage() {
  const { user } = useAuth();
  // Her phone's date and hour, read once per visit.
  const [now] = useState(() => new Date());
  const today = todayInLocalTimeZone(now);

  const profile = useQuery(profileSummaryQuery(user?.id ?? ""));
  const card = profile.data ? homeCard(profile.data, today) : null;
  const tipWeek = card?.kind === "pregnancy" ? card.tipWeek : null;
  const tip = useQuery(weeklyTipQuery(tipWeek));
  // Last-loaded tip text, kept on the device only, so Home can show it offline.
  const [savedTip] = useState(() => readLastWeeklyTip());
  useEffect(() => {
    if (tip.data?.tip) saveLastWeeklyTip(tip.data.tip);
  }, [tip.data]);

  const failed = profile.isError;
  const loading = profile.isPending || (tipWeek !== null && tip.isPending);
  const timeZone = profile.data?.timezone ?? null;

  return (
    <main className="page-shell">
      {failed ? (
        <div className="space-y-6">
          <HomeHeader hours={now.getHours()} name={null} timeZone={null} now={now} />
          <LoadError
            onRetry={() => {
              if (profile.isError) void profile.refetch();
              if (tip.isError) void tip.refetch();
            }}
          />
        </div>
      ) : loading || !card ? (
        <HomeSkeleton />
      ) : (
        <div className="space-y-3.5">
          <HomeHeader
            hours={now.getHours()}
            name={profile.data?.full_name ?? null}
            timeZone={timeZone}
            now={now}
          />
          <div className="card-in" style={{ animationDelay: "0ms" }}>
            <StageCard card={card} today={today} />
          </div>
          <div className="card-in" style={{ animationDelay: "30ms" }}>
            <ChecklistCard />
          </div>
          <div className="card-in" style={{ animationDelay: "60ms" }}>
            <AskDebbyCard />
          </div>
          <div className="card-in" style={{ animationDelay: "80ms" }}>
            <DailyCheckInCard userId={user?.id ?? ""} dateKey={toIsoDate(today)} />
          </div>
          <div className="card-in" style={{ animationDelay: "100ms" }}>
            <ToolsGrid stage={profile.data?.stage ?? null} />
          </div>
          <div className="card-in" style={{ animationDelay: "120ms" }}>
            <InstallCard />
          </div>
          {card.kind === "pregnancy" && tip.data ? (
            <div className="card-in" style={{ animationDelay: "160ms" }}>
              <TipCard tip={tip.data.tip ?? ""} title={tip.data.title} body={tip.data.body} />
            </div>
          ) : card.kind === "pregnancy" && tip.isError && savedTip ? (
            <div className="card-in" style={{ animationDelay: "160ms" }}>
              <TipCard tip={savedTip} saved />
            </div>
          ) : null}
        </div>
      )}
    </main>
  );
}

/** Date line in her time zone above the bold greeting, settings button on the right. */
function HomeHeader({
  hours,
  name,
  timeZone,
  now,
}: {
  hours: number;
  name: string | null;
  timeZone: string | null;
  now: Date;
}) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold text-muted">{formatDateLine(now, timeZone)}</p>
        <h1 className="mt-1 text-[28px] leading-tight font-extrabold text-foreground">
          {greeting(hours, name)}
        </h1>
      </div>
      <Link
        to="/settings"
        aria-label="Settings"
        className="mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-card text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Settings className="h-5 w-5" aria-hidden />
      </Link>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="mb-6 space-y-3">
        <Skeleton className="h-5 w-24 rounded-full" />
        <Skeleton className="h-7 w-64 rounded-full" />
      </div>
      <Skeleton className="h-36 w-full rounded-[20px]" />
      <Skeleton className="h-24 w-full rounded-[20px]" />
      <Skeleton className="h-32 w-full rounded-[20px]" />
      <Skeleton className="h-24 w-full rounded-[20px]" />
    </div>
  );
}

function StageCard({ card, today }: { card: HomeCard; today: CalendarDate }) {
  const navigate = useNavigate();

  if (card.kind === "no_date") {
    return (
      <SurfaceCard>
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-ink"
          >
            <CalendarDays className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[20px] leading-tight font-extrabold text-foreground">
              Add your due date
            </h2>
            <p className="mt-1 text-base leading-relaxed text-foreground">
              Add your last period or due date to see your week.
            </p>
            <PrimaryButton
              type="button"
              className="mt-4"
              onClick={() => void navigate({ to: "/pregnancy-date" })}
            >
              Add date
            </PrimaryButton>
          </div>
        </div>
      </SurfaceCard>
    );
  }

  if (card.kind === "baby") {
    return (
      <SurfaceCard>
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-ink"
          >
            <Baby className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold text-foreground">Your baby</p>
            {card.babyAge ? (
              <p className="mt-2 text-[32px] leading-tight font-extrabold tracking-tight text-foreground">
                {babyAgeText(card.babyAge)}
              </p>
            ) : (
              <p className="mt-2 text-base leading-relaxed text-foreground">
                Welcome. We are here for you and your baby.
              </p>
            )}
          </div>
        </div>
      </SurfaceCard>
    );
  }

  const trimester = card.age.trimester;
  return (
    <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-primary to-primary-dark p-4 text-primary-contrast">
      {/* Soft round shapes behind the card. */}
      <div
        aria-hidden
        className="absolute -top-10 -right-10 h-32 w-32 rounded-full bg-primary-contrast/10"
      />
      <div
        aria-hidden
        className="absolute -bottom-12 -left-6 h-28 w-28 rounded-full bg-primary-contrast/10"
      />
      <div className="relative flex items-center gap-4">
        <ProgressRing
          size={112}
          stroke={10}
          fraction={card.progress / 100}
          trackClassName="stroke-primary-contrast/25"
          progressClassName="stroke-primary-contrast"
          label={`${card.age.weeks} weeks complete`}
        >
          <div className="text-center">
            <p className="text-[28px] leading-none font-extrabold">{card.age.weeks}</p>
            <p className="mt-1 text-[13px] font-semibold">weeks</p>
          </div>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <span className="inline-flex rounded-full bg-primary-contrast/25 px-3 py-1 text-[13px] font-bold">
            {trimesterName(trimester)}
          </span>
          <p className="mt-2 text-base font-bold">{weeksAndDays(card.age)}</p>
          <p className="mt-1 text-base">Due {formatCalendarDate(card.dueDate)}</p>
          <p className="mt-1 text-base font-bold">{daysToGoText(card.dueDate, today)}</p>
        </div>
      </div>
      <div className="relative mt-4">
        <div className="flex gap-2">
          {[1, 2, 3].map((t) => (
            <div
              key={t}
              className={`h-2 flex-1 rounded-full ${
                t < trimester
                  ? "bg-primary-contrast/70"
                  : t === trimester
                    ? "bg-primary-contrast"
                    : "bg-primary-contrast/25"
              }`}
            />
          ))}
        </div>
        <div className="mt-1 flex gap-2">
          {["1st", "2nd", "3rd"].map((label) => (
            <p key={label} className="flex-1 text-center text-[13px] font-semibold">
              {label}
            </p>
          ))}
        </div>
      </div>
      {card.pastFortyTwoWeeks ? (
        <p className="relative mt-4 text-base font-semibold">
          Please talk to your clinic about your next steps.
        </p>
      ) : null}
    </div>
  );
}

function DailyCheckInCard({ userId, dateKey }: { userId: string; dateKey: string }) {
  const [feeling, setFeeling] = useState<Feeling | null>(() => readCheckIn(userId, dateKey));
  const { openDebby, opening } = useOpenDebby("/home");
  const icons: Record<Feeling, typeof Smile> = { good: Smile, tired: Moon, nauseous: Frown, worried: HeartHandshake };
  return (
    <SurfaceCard>
      <h2 className="text-[20px] leading-tight font-extrabold text-foreground">How are you feeling today?</h2>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {FEELINGS.map((item) => {
          const Icon = icons[item];
          const selected = feeling === item;
          return (
            <button key={item} type="button" aria-pressed={selected}
              onClick={() => { setFeeling(item); saveCheckIn(userId, dateKey, item); }}
              className={cn("flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-[16px] border px-1 text-[13px] font-bold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none", selected ? "border-primary bg-primary text-primary-contrast" : "border-line bg-card text-foreground")}>
              <Icon className="h-5 w-5" aria-hidden />
              {FEELING_LABEL[item]}
            </button>
          );
        })}
      </div>
      {feeling ? (
        <div className="mt-3">
          <p className="text-base leading-relaxed text-foreground">{FEELING_RESPONSE[feeling]}</p>
          <button type="button" disabled={opening} onClick={openDebby}
            className="mt-3 flex h-[48px] w-full items-center justify-center rounded-full bg-accent px-4 text-base font-bold text-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            Ask Debby about this
          </button>
        </div>
      ) : <p className="mt-3 text-[15px] text-muted">Tap one. It stays on your phone.</p>}
    </SurfaceCard>
  );
}

function ToolsGrid({ stage }: { stage: string | null }) {
  const breastfeeding = stage === "new_mother" || stage === "breastfeeding";
  const tools = breastfeeding
    ? [
        { to: "/tools/$toolId" as const, params: { toolId: "feeding-tracker" }, label: "Feeding Tracker", Icon: Milk, tone: "bg-emerald-100 text-emerald-800" },
        { to: "/tools/$toolId" as const, params: { toolId: "weight-tracker" }, label: "Weight Tracker", Icon: Scale, tone: "bg-rose-100 text-rose-800" },
        { to: "/tools/$toolId" as const, params: { toolId: "danger-signs" }, label: "Danger Signs", Icon: ShieldAlert, tone: "bg-amber-100 text-amber-800" },
        { to: "/daily" as const, params: undefined, label: "Daily Tasks", Icon: ListChecks, tone: "bg-sky-100 text-sky-800" },
      ]
    : [
        { to: "/tools/$toolId" as const, params: { toolId: "kick-counter" }, label: "Kick Counter", Icon: Footprints, tone: "bg-violet-100 text-violet-800" },
        { to: "/tools/$toolId" as const, params: { toolId: "contraction-counter" }, label: "Contraction Counter", Icon: HeartPulse, tone: "bg-indigo-100 text-indigo-800" },
        { to: "/tools/$toolId" as const, params: { toolId: "weight-tracker" }, label: "Weight Tracker", Icon: Scale, tone: "bg-rose-100 text-rose-800" },
        { to: "/tools/$toolId" as const, params: { toolId: "danger-signs" }, label: "Danger Signs", Icon: ShieldAlert, tone: "bg-amber-100 text-amber-800" },
      ];
  return (
    <section aria-label="Tools">
      <h2 className="mb-2 text-[20px] font-extrabold text-foreground">Tools</h2>
      <div className="grid grid-cols-2 gap-2">
        {tools.map(({ to, params, label, Icon, tone }) => (
          <Link key={label} to={to} params={params} className="flex min-h-[96px] flex-col items-start justify-between rounded-[20px] border border-line bg-card p-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
            <span className={cn("grid h-11 w-11 place-items-center rounded-[14px]", tone)}><Icon className="h-6 w-6" aria-hidden /></span>
            <span className="mt-2 text-base font-extrabold leading-tight text-foreground">{label}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

function ChecklistCard() {
  const checklist = useDailyChecklist();
  const hasTasks = checklist.status === "ready" && checklist.total > 0;
  return (
    <LineCard>
      <div className="flex items-center gap-4">
        {hasTasks ? (
          <ProgressRing size={48} stroke={5} fraction={checklist.done / checklist.total} trackClassName="stroke-line" progressClassName="stroke-primary" label={`${checklist.done} of ${checklist.total} done`}>
            <span className="text-[15px] font-extrabold text-foreground">{checklist.done}</span>
          </ProgressRing>
        ) : (
          <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-ink"><ListChecks className="h-5 w-5" /></span>
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] leading-tight font-extrabold text-foreground">Today's checklist</h2>
          {checklist.status === "loading" ? <Skeleton className="mt-2 h-5 w-28 rounded-full" /> : checklist.status === "error" ? <p className="mt-1 text-base text-foreground">See your tasks for today.</p> : checklist.total === 0 ? <p className="mt-1 text-base text-foreground">No tasks for today.</p> : <p className="mt-1 text-base text-foreground">{doneText(checklist.done, checklist.total)}</p>}
        </div>
        <Link to="/daily" aria-label="Open today's checklist" className="shrink-0 rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"><ChevronRight className="h-6 w-6 text-foreground" aria-hidden /></Link>
      </div>
      {checklist.status === "ready" && checklist.tasks.length > 0 ? (
        <ul className="mt-3 space-y-2">
          {checklist.tasks.slice(0, 3).map((task) => {
            const done = checklist.doneIds.has(task.id);
            return (
              <li key={task.id}>
                <button type="button" role="checkbox" aria-checked={done} onClick={() => checklist.toggle(task.id)}
                  className="flex min-h-12 w-full items-center gap-3 rounded-[16px] border border-line bg-surface px-3 py-2 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
                  <span aria-hidden className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-[3px]", done ? "bg-primary text-primary-contrast" : "border-[1.5px] border-muted-foreground bg-card")}>{done ? <Check className="h-5 w-5" strokeWidth={3.5} /> : null}</span>
                  <span className={cn("text-base leading-snug font-medium text-foreground", done && "line-through opacity-70")}>{task.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {checklist.status === "ready" && checklist.saveError ? <p className="mt-2 text-[15px] font-semibold text-foreground">{checklist.saveError}</p> : null}
    </LineCard>
  );
}

function AskDebbyCard() {
  // Same entry as the Debby bottom bar tab: reopen her most recent chat
  // when one exists, a new empty chat when she has none yet.
  const { openDebby, opening } = useOpenDebby("/home");
  return (
    <div className="rounded-[20px] bg-accent p-4 text-ink">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary text-[20px] font-extrabold text-primary-contrast"
        >
          D
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[20px] leading-tight font-extrabold">Ask Debby</h2>
          <p className="mt-1 text-base leading-relaxed">
            Tell Debby how you feel today and get advice for your week.
          </p>
        </div>
      </div>
      <button
        type="button"
        aria-busy={opening}
        disabled={opening}
        onClick={openDebby}
        className="mt-4 flex h-[52px] w-full items-center gap-2 rounded-full bg-card px-4 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span className="min-w-0 flex-1 truncate text-base text-muted">
          Tell Debby how you feel
        </span>
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-contrast"
        >
          <ArrowRight className="h-5 w-5" />
        </span>
      </button>
    </div>
  );
}

function TipCard({ tip, title, body, saved = false }: { tip: string; title?: string | null; body?: string | null; saved?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <SurfaceCard>
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-ink"><Lightbulb className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-bold text-muted">Tip of the week</p>
          {title ? <h2 className="mt-1 text-[18px] leading-tight font-extrabold text-foreground">{title}</h2> : null}
          {tip ? <p className="mt-1 text-base leading-relaxed text-foreground">{tip}</p> : null}
          {open && body ? <p className="mt-2 text-base leading-relaxed text-foreground">{body}</p> : null}
          {body ? (
            <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="mt-3 text-base font-bold text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none">
              {open ? "Show less" : "Read more"}
            </button>
          ) : null}
          {saved ? <p className="mt-2 text-[15px] text-foreground">Saved from your last visit.</p> : null}
        </div>
      </div>
    </SurfaceCard>
  );
}
