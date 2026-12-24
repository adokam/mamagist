import { Download } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { SurfaceCard } from "@/components/Cards";

import { installButtonState } from "./pwaState";
import { useInstallPrompt } from "./useInstallPrompt";

/**
 * Small card on Home. Direct install or update button where possible,
 * short steps only as fallback. Hidden once installed or dismissed,
 * unless an update is waiting.
 */
export function InstallCard() {
  const { canInstall, installed, dismissed, updateReady, install, applyUpdate, dismiss } =
    useInstallPrompt();
  const [note, setNote] = useState<string | null>(null);
  const state = installButtonState({ updateReady, canInstall, installed });
  if (state !== "update" && (installed || dismissed)) return null;

  const buttonClass =
    "mt-3 inline-flex h-[52px] items-center justify-center rounded-full bg-primary px-6 text-base font-bold text-primary-contrast focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

  return (
    <SurfaceCard>
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-ink"
        >
          <Download className="h-5 w-5" />
        </span>
        <div className="flex-1">
          <h2 className="text-[20px] leading-tight font-extrabold text-foreground">
            {state === "update" ? "Update Mamagist" : "Install Mamagist"}
          </h2>
          <p className="mt-1 text-base text-foreground">
            {state === "update"
              ? "A new version is ready."
              : "Add it to your home screen so it opens like an app."}
          </p>
          {state === "update" ? (
            <button
              type="button"
              className={buttonClass}
              onClick={() => {
                setNote("Updating Mamagist…");
                applyUpdate();
              }}
            >
              Update app
            </button>
          ) : state === "install" ? (
            <button
              type="button"
              className={buttonClass}
              onClick={() => {
                void install().then((accepted) =>
                  setNote(
                    accepted
                      ? "Thank you. Mamagist is installing."
                      : "Install was cancelled. You can try again from Profile.",
                  ),
                );
              }}
            >
              Install app
            </button>
          ) : (
            <Link to="/install" className={buttonClass}>
              How to install
            </Link>
          )}
          {note ? (
            <p className="mt-2 text-[15px] font-semibold text-foreground" aria-live="polite">
              {note}
            </p>
          ) : null}
        </div>
        {state !== "update" ? (
          <button
            type="button"
            onClick={dismiss}
            aria-label="Hide install card"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-base font-bold text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            ✕
          </button>
        ) : null}
      </div>
    </SurfaceCard>
  );
}
