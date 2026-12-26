import { Check } from "lucide-react";

import { passwordChecks } from "./validation";

/** 0 to 4. The three plain rules plus a longer password. */
export function passwordStrengthScore(password: string): number {
  if (!password) return 0;
  const checks = passwordChecks(password);
  let score = 0;
  if (checks.longEnough) score += 1;
  if (checks.hasLetter) score += 1;
  if (checks.hasNumber) score += 1;
  if (password.length >= 12) score += 1;
  return score;
}

const LABELS = ["", "Weak", "Weak", "Good", "Strong"] as const;

/**
 * Simple meter with plain hints under a new password field. It never
 * blocks typing. The shared rule in validation.ts decides if she can go on.
 */
export function PasswordStrength({ password }: { password: string }) {
  const checks = passwordChecks(password);
  const score = passwordStrengthScore(password);
  const hints = [
    { ok: checks.longEnough, text: "At least 8 characters" },
    { ok: checks.hasLetter, text: "One letter" },
    { ok: checks.hasNumber, text: "One number" },
  ];
  return (
    <div className="mt-3">
      <div
        role="meter"
        aria-label="Password strength"
        aria-valuemin={0}
        aria-valuemax={4}
        aria-valuenow={score}
        aria-valuetext={password ? LABELS[score] : "No password yet"}
        className="flex gap-1.5"
      >
        {[1, 2, 3, 4].map((step) => (
          <span
            key={step}
            className={`h-2 flex-1 rounded-full ${score >= step ? "bg-primary" : "bg-line"}`}
          />
        ))}
      </div>
      <p aria-live="polite" className="mt-2 text-[15px] font-semibold text-foreground">
        {password ? `Password strength: ${LABELS[score]}` : "Use at least 8 characters."}
      </p>
      <ul className="mt-1 space-y-1">
        {hints.map((hint) => (
          <li
            key={hint.text}
            className={`flex items-center gap-2 text-[15px] ${
              hint.ok ? "font-bold text-foreground" : "text-muted"
            }`}
          >
            <Check className={`h-4 w-4 ${hint.ok ? "" : "opacity-30"}`} aria-hidden />
            {hint.text}
            <span className="sr-only">{hint.ok ? "done" : "not yet"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
