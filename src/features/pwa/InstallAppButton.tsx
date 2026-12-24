import { Link } from "@tanstack/react-router";
import { Check, ChevronRight, Download, RefreshCw } from "lucide-react";
import { useState } from "react";

import { LineCard } from "@/components/Cards";
import { cn } from "@/lib/utils";

import { installButtonLabel, installButtonState } from "./pwaState";
import { useInstallPrompt } from "./useInstallPrompt";

/**
 * Real Install app button for Profile and Settings. One tap starts install
 * where the browser allows it. A waiting update shows Update app instead.
 * Already installed shows Installed. Short steps on /install are only the
 * fallback when the browser gives no install prompt.
 */
export function InstallAppButton({ variant }: { variant: "profile" | "settings" }) {
  const { canInstall, installed, updateReady, install, applyUpdate } = useInstallPrompt();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const state = installButtonState({ updateReady, canInstall, installed });
  const label = installButtonLabel(state);
  const Icon = state === "update" ? RefreshCw : state === "installed" ? Check : Download;

  async function onTap() {
    if (state === "update") {
      setBusy(true);
      setNote("Updating Mamagist…");
      applyUpdate();
      return;
    }
    if (state === "install") {
      setBusy(true);
      const accepted = await install();
      setBusy(false);
      setNote(
        accepted
          ? "Thank you. Mamagist is installing."
          : "Install was cancelled. Tap Install app for short steps.",
      );
    }
  }

  const row = (
    <>
      {variant === "profile" ? (
        <span
          aria-hidden
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface text-foreground"
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-base font-bold text-foreground">{label}</span>
      {state === "fallback" ? (
        <ChevronRight className="h-6 w-6 shrink-0 text-foreground" aria-hidden />
      ) : null}
    </>
  );

  const profileClass =
    "flex w-full items-center gap-3 border-b border-line py-3 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";
  const settingsClass =
    "block w-full rounded-[20px] text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

  return (
    <div className={variant === "profile" ? undefined : "space-y-2"}>
      {state === "fallback" ? (
        <Link to="/install" className={variant === "profile" ? profileClass : settingsClass}>
          {variant === "settings" ? (
            <LineCard className="flex items-center justify-between gap-3">{row}</LineCard>
          ) : (
            row
          )}
        </Link>
      ) : (
        <button
          type="button"
          disabled={busy || state === "installed"}
          aria-disabled={state === "installed"}
          onClick={() => void onTap()}
          className={cn(
            variant === "profile" ? profileClass : settingsClass,
            "disabled:opacity-100",
          )}
        >
          {variant === "settings" ? (
            <LineCard className="flex items-center justify-between gap-3">{row}</LineCard>
          ) : (
            row
          )}
        </button>
      )}
      {note ? (
        <p className="px-1 pt-2 text-[15px] font-semibold text-foreground" aria-live="polite">
          {note}
        </p>
      ) : null}
    </div>
  );
}
