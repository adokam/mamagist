import { cn } from "@/lib/utils";

// Official Mamagist mark: mother holding her baby inside a white heart on
// wine, with small dots. Same shapes as public/icon.svg, which is the
// source for the app icon and favicon. Shapes use currentColor so the
// onPrimary variant inverts cleanly on the wine hero.
function MotherBabyMark({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-[16px] bg-primary text-primary-contrast",
        className,
      )}
    >
      <svg viewBox="48 48 416 416" fill="currentColor" className="h-full w-full">
        <circle cx="404" cy="96" r="11" />
        <circle cx="436" cy="134" r="7" />
        <circle cx="84" cy="404" r="8" />
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="34"
          strokeLinejoin="round"
          d="M256 420 C 184 354 104 290 104 202 C 104 142 148 106 196 106 C 228 106 250 126 256 148 C 262 126 284 106 316 106 C 364 106 408 142 408 202 C 408 290 328 354 256 420 Z"
        />
        <circle cx="212" cy="192" r="32" />
        <path d="M188 224 C 172 236 162 262 164 292 C 166 326 184 352 210 366 L 244 344 C 212 320 202 274 222 236 C 210 226 198 222 188 224 Z" />
        <circle cx="316" cy="226" r="26" />
        <ellipse cx="292" cy="282" rx="48" ry="27" transform="rotate(-22 292 282)" />
        <path
          fill="none"
          stroke="currentColor"
          strokeWidth="22"
          strokeLinecap="round"
          d="M228 344 C 266 368 314 364 340 334"
        />
      </svg>
    </div>
  );
}

/** Mamagist logo mark: mother and baby inside a heart on a wine square. */
export function LogoMark({
  onPrimary = false,
  className,
}: {
  onPrimary?: boolean;
  className?: string;
}) {
  return (
    <MotherBabyMark
      className={cn(
        onPrimary ? "bg-primary-contrast text-primary" : undefined,
        className,
      )}
    />
  );
}

/**
 * Mamagist logo: the mark with the word Mamagist next to it in weight 800.
 * Use variant "onPrimary" on the primary hero, where the mark is inverted
 * so it stays visible on the primary gradient.
 */
export function Logo({ onPrimary = false }: { onPrimary?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark onPrimary={onPrimary} />
      <span
        className={cn(
          "text-[22px] leading-none font-extrabold tracking-tight",
          onPrimary ? "text-primary-contrast" : "text-ink",
        )}
      >
        Mamagist
      </span>
    </div>
  );
}
