import { useState } from "react";

import { PrimaryButton } from "@/components/Buttons";
import { Logo } from "@/components/Logo";
import { PageHeader } from "@/components/PageHeader";

import { installButtonState, installFallbackSteps } from "./pwaState";
import { installPlatform, useInstallPrompt } from "./useInstallPrompt";

/**
 * Install or update Mamagist. Direct button first where the browser allows
 * it. Short steps only when no install prompt is available.
 */
export function InstallPage() {
  const { canInstall, installed, updateReady, install, applyUpdate } = useInstallPrompt();
  const [message, setMessage] = useState<string | null>(null);
  const state = installButtonState({ updateReady, canInstall, installed });
  const steps = installFallbackSteps(installPlatform());

  async function onInstall() {
    const accepted = await install();
    setMessage(
      accepted
        ? "Thank you. Mamagist is installing."
        : "No problem. You can install it later from Profile or Settings.",
    );
  }

  return (
    <main className="page-shell">
      <Logo />
      <div className="mt-4">
        <PageHeader title="Install Mamagist" />
      </div>
      <p className="mt-3 text-base leading-relaxed text-foreground">
        Add Mamagist to your home screen so it opens like an app, even when your connection is slow.
      </p>

      <div className="mt-5 rounded-[20px] border border-border bg-surface p-4">
        {state === "update" ? (
          <>
            <p className="text-base font-bold text-foreground">A new version is ready.</p>
            <PrimaryButton
              type="button"
              className="mt-4"
              onClick={() => {
                setMessage("Updating Mamagist…");
                applyUpdate();
              }}
            >
              Update app
            </PrimaryButton>
          </>
        ) : state === "installed" ? (
          <>
            <p className="text-base font-bold text-foreground">Installed</p>
            <p className="mt-1 text-base text-foreground">You are using the installed app now.</p>
          </>
        ) : state === "install" ? (
          <>
            <p className="text-base leading-relaxed text-foreground">
              Tap the button and then “Install” in the box that appears.
            </p>
            <PrimaryButton type="button" className="mt-4" onClick={() => void onInstall()}>
              Install app
            </PrimaryButton>
          </>
        ) : (
          <ol className="list-decimal space-y-2 pl-5 text-base leading-relaxed text-foreground">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}
        {message ? (
          <p className="mt-3 text-base font-semibold text-foreground" aria-live="polite">
            {message}
          </p>
        ) : null}
      </div>
    </main>
  );
}
