// Pure PWA install and update decisions. No browser calls here.

export type InstallButtonState = "update" | "install" | "installed" | "fallback";

/**
 * What the Profile and Settings row shows. A waiting update wins, then a
 * direct install prompt, then Installed. Short steps are only the fallback
 * when the browser gives no prompt.
 */
export function installButtonState(input: {
  updateReady: boolean;
  canInstall: boolean;
  installed: boolean;
}): InstallButtonState {
  if (input.updateReady) return "update";
  if (input.canInstall && !input.installed) return "install";
  if (input.installed) return "installed";
  return "fallback";
}

export function installButtonLabel(state: InstallButtonState): string {
  switch (state) {
    case "update":
      return "Update app";
    case "installed":
      return "Installed";
    case "install":
    case "fallback":
      return "Install app";
  }
}

/** Short fallback steps, only when no direct install prompt is available. */
export function installFallbackSteps(platform: "ios" | "android" | "other"): string[] {
  if (platform === "ios") {
    return [
      "Tap the Share button at the bottom of Safari.",
      "Tap “Add to Home Screen”.",
      "Tap “Add” at the top right.",
    ];
  }
  if (platform === "android") {
    return [
      "Tap the three dots at the top right of Chrome.",
      "Tap “Install app” or “Add to Home screen”.",
      "Tap “Install”.",
    ];
  }
  return ["Open Mamagist in Chrome or Edge, then tap the install icon in the address bar."];
}
