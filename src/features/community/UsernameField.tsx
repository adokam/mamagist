import { useEffect, useRef, useState } from "react";

import {
  normalizeUsername,
  usernameSuggestionVariant,
  validateUsername,
} from "./username";

export type UsernameAvailability = "available" | "taken" | "reserved" | "invalid" | "unknown";

export function UsernameField({
  id,
  value,
  onChange,
  checkAvailability,
  currentUsername,
  disabled = false,
  helper,
  onStatusChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  checkAvailability?: (username: string) => Promise<UsernameAvailability>;
  currentUsername?: string | null | undefined;
  disabled?: boolean;
  helper?: string;
  onStatusChange?: (status: "idle" | "checking" | UsernameAvailability) => void;
}) {
  const [status, setStatus] = useState<"idle" | "checking" | UsernameAvailability>("idle");
  const requestRef = useRef(0);
  const checkRef = useRef(checkAvailability);
  checkRef.current = checkAvailability;
  const statusRef = useRef(onStatusChange);
  statusRef.current = onStatusChange;
  const normalized = normalizeUsername(value);
  const localError = value ? validateUsername(value) : null;
  const isCurrent = Boolean(currentUsername && normalized === normalizeUsername(currentUsername));

  useEffect(() => {
    if (!checkRef.current || disabled || isCurrent || !normalized || localError) {
      setStatus(isCurrent ? "available" : "idle");
      return;
    }
    const request = ++requestRef.current;
    setStatus("checking");
    const timer = window.setTimeout(() => {
      void checkRef.current?.(normalized)
        .then((result) => {
          if (requestRef.current === request) setStatus(result);
        })
        .catch(() => {
          if (requestRef.current === request) setStatus("unknown");
        });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [disabled, isCurrent, localError, normalized]);

  useEffect(() => { statusRef.current?.(status); }, [status]);

  const message = localError
    ? localError
    : status === "checking"
      ? "Checking username..."
      : status === "taken"
        ? "That username is already taken."
        : status === "reserved"
          ? "That username is reserved for Mamagist."
          : status === "invalid"
            ? "That username cannot be used."
            : status === "available" && normalized && !disabled
              ? `@${normalized} is available.`
              : helper;

  return (
    <div>
      <label htmlFor={id} className="text-sm font-extrabold">
        Username
      </label>
      <div className="mt-2 flex h-12 items-center rounded-2xl border border-black/15 bg-white px-4 focus-within:border-[#7b1e2b] dark:border-white/20 dark:bg-[#111111]">
        <span aria-hidden className="font-extrabold text-black/55 dark:text-white/60">@</span>
        <input
          id={id}
          value={value.replace(/^@+/, "")}
          disabled={disabled}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => onChange(normalizeUsername(event.target.value))}
          placeholder="yourname or nickname"
          aria-describedby={`${id}-help`}
          className="min-w-0 flex-1 bg-transparent px-1 text-base outline-none disabled:opacity-50"
        />
      </div>
      {message && (
        <p
          id={`${id}-help`}
          role={localError || status === "taken" || status === "reserved" || status === "invalid" ? "alert" : undefined}
          className={`mt-1.5 text-sm font-bold ${
            status === "available" && !localError
              ? "text-[#7b1e2b] dark:text-[#ffb59d]"
              : localError || status === "taken" || status === "reserved" || status === "invalid"
                ? "text-[#7b1e2b]"
                : "text-black/60 dark:text-white/65"
          }`}
        >
          {message}
        </p>
      )}
      {status === "taken" && !disabled && (
        <button
          type="button"
          onClick={() => onChange(usernameSuggestionVariant(normalized))}
          className="mt-1 text-sm font-extrabold text-[#7b1e2b] underline dark:text-[#ffb59d]"
        >
          Try @{usernameSuggestionVariant(normalized)}
        </button>
      )}
    </div>
  );
}

export function usernameFieldReady(
  value: string,
  statusKnown = true,
): boolean {
  return statusKnown && !validateUsername(value);
}
