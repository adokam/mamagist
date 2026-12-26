import { useState, type MouseEvent } from "react";

const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;
const TRAILING_PUNCTUATION = /[.,!?;:)\]}]+$/;

export type SafeTextPart = { kind: "text" | "link"; value: string };

/** Split plain text into text and http or https links. Nothing else links. */
export function splitSafeText(text: string): SafeTextPart[] {
  const parts: SafeTextPart[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const raw = match[0];
    const url = raw.replace(TRAILING_PUNCTUATION, "");
    if (!url || match.index === undefined) continue;
    const start = match.index;
    if (start > lastIndex) parts.push({ kind: "text", value: text.slice(lastIndex, start) });
    parts.push({ kind: "link", value: url });
    lastIndex = start + url.length;
  }
  if (lastIndex < text.length) parts.push({ kind: "text", value: text.slice(lastIndex) });
  return parts.length ? parts : [{ kind: "text", value: text }];
}

export function parseSafeUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** Mamagist links open straight away. Every other site warns first. */
export function isInternalMamagistUrl(value: string): boolean {
  const url = parseSafeUrl(value);
  return url?.hostname === "mamagist.vercel.app";
}

/**
 * Plain text with safe links. Text is rendered as text only, never as
 * HTML, so a post cannot inject markup. Outside links show a warning
 * with the full address before anything opens.
 */
export function SafeText({ text, className }: { text: string; className?: string }) {
  const [leaving, setLeaving] = useState<URL | null>(null);
  const parts = splitSafeText(text);

  function onLinkClick(event: MouseEvent<HTMLAnchorElement>, value: string) {
    if (isInternalMamagistUrl(value)) return;
    const url = parseSafeUrl(value);
    if (!url) return;
    event.preventDefault();
    setLeaving(url);
  }

  function continueLeaving() {
    if (!leaving) return;
    window.open(leaving.href, "_blank", "noopener,noreferrer");
    setLeaving(null);
  }

  return (
    <span className={`whitespace-pre-wrap break-words ${className ?? ""}`}>
      {parts.map((part, index) =>
        part.kind === "link" ? (
          <a
            key={index}
            href={part.value}
            onClick={(event) => onLinkClick(event, part.value)}
            className="font-bold text-primary underline underline-offset-2"
          >
            {part.value}
          </a>
        ) : (
          <span key={index}>{part.value}</span>
        ),
      )}
      {leaving && (
        <span
          className="fixed inset-0 z-50 grid place-items-center bg-black/40 px-6"
          onKeyDown={(event) => {
            if (event.key === "Escape") setLeaving(null);
          }}
        >
          <span
            role="dialog"
            aria-modal="true"
            aria-label="You are leaving Mamagist"
            className="block w-full max-w-[340px] rounded-[20px] bg-card p-5 text-left shadow-xl"
          >
            <span className="block text-[18px] font-extrabold text-ink">
              You are leaving Mamagist
            </span>
            <span className="mt-2 block text-[15px] leading-relaxed text-foreground">
              This link goes to another website. Check the address before you continue.
            </span>
            <span className="mt-3 block rounded-2xl bg-surface p-3">
              <span className="block font-extrabold break-all text-foreground">
                {leaving.hostname}
              </span>
              <span className="mt-1 block text-sm break-all text-muted">{leaving.href}</span>
            </span>
            <span className="mt-4 flex gap-2">
              <button
                type="button"
                autoFocus
                onClick={() => setLeaving(null)}
                className="flex h-11 flex-1 items-center justify-center rounded-full border-2 border-primary text-base font-bold text-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={continueLeaving}
                className="flex h-11 flex-1 items-center justify-center rounded-full bg-primary text-base font-bold text-primary-contrast"
              >
                Continue
              </button>
            </span>
          </span>
        </span>
      )}
    </span>
  );
}
