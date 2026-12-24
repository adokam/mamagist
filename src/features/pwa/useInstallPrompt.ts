import { useCallback, useEffect, useSyncExternalStore } from "react";

/** The browser's install prompt event. Not in the DOM types yet, so defined here. */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "mamagist:install-dismissed";

/**
 * Tiny script put in the page head by the root route. It captures the
 * install prompt as early as possible, before app code loads, so the
 * Profile and Settings Install app button can start install directly.
 */
export const INSTALL_CAPTURE_SCRIPT =
  "window.__mamagistInstallPrompt=null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__mamagistInstallPrompt=e;});";

type PwaSnapshot = {
  canInstall: boolean;
  installed: boolean;
  dismissed: boolean;
  updateReady: boolean;
};

/** True when the app is already installed (standalone display mode or iOS standalone). */
export function isInstalled(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  return (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

let promptEvent: BeforeInstallPromptEvent | null = null;
let registration: ServiceWorkerRegistration | null = null;
let waitingWorker: ServiceWorker | null = null;
let started = false;
let applyingUpdate = false;
let snapshot: PwaSnapshot = {
  canInstall: false,
  installed: false,
  dismissed: false,
  updateReady: false,
};
const listeners = new Set<() => void>();

function publish(next: Partial<PwaSnapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

function getServerSnapshot(): PwaSnapshot {
  return { canInstall: false, installed: false, dismissed: false, updateReady: false };
}

function noteWaitingWorker(worker: ServiceWorker | null) {
  // A waiting worker only means an update when an older worker controls
  // the page. First install is not an update.
  if (worker && navigator.serviceWorker.controller) {
    waitingWorker = worker;
    publish({ updateReady: true });
  }
}

async function checkForUpdate() {
  if (!registration) return;
  try {
    await registration.update();
  } catch {
    // Offline or no update. The button simply stays as it is.
  }
  noteWaitingWorker(registration.waiting);
}

/**
 * Start PWA capture once from the root route: early install prompt,
 * installed state and service worker registration with update watching.
 * The service worker itself never caches Supabase, auth, chat or health
 * data. See public/sw.js.
 */
export function initPwa() {
  if (started || typeof window === "undefined") return;
  started = true;

  const early = (window as Window & { __mamagistInstallPrompt?: BeforeInstallPromptEvent | null })
    .__mamagistInstallPrompt;
  if (early) {
    promptEvent = early;
    publish({ canInstall: true });
  }
  publish({ installed: isInstalled(), dismissed: wasDismissed() });

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    promptEvent = event as BeforeInstallPromptEvent;
    publish({ canInstall: true });
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    publish({ canInstall: false, installed: true });
  });

  if ("serviceWorker" in navigator) {
    void navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        registration = reg;
        noteWaitingWorker(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed") noteWaitingWorker(reg.waiting ?? installing);
          });
        });
        void checkForUpdate();
      })
      .catch(() => {
        // Installable extras are a nice-to-have; the app works without them.
      });
  }
}

/**
 * Install prompt, installed state, Home card dismissal and waiting update.
 * One shared store, so Profile, Settings, Home and /install agree.
 */
export function useInstallPrompt() {
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    initPwa();
    // Opening a screen with the button is a good moment to look for an
    // update, without checking on every render.
    void checkForUpdate();
  }, []);

  const install = useCallback(async () => {
    if (!promptEvent) return false;
    const event = promptEvent;
    promptEvent = null;
    publish({ canInstall: false });
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === "accepted") publish({ installed: true });
      return choice.outcome === "accepted";
    } catch {
      return false;
    }
  }, []);

  /** Activate the waiting service worker, then reload once it controls. */
  const applyUpdate = useCallback(() => {
    if (applyingUpdate) return;
    applyingUpdate = true;
    const worker = waitingWorker ?? registration?.waiting ?? null;
    if (!worker || !("serviceWorker" in navigator)) {
      window.location.reload();
      return;
    }
    let reloaded = false;
    const reloadOnce = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", reloadOnce, { once: true });
    worker.postMessage({ type: "SKIP_WAITING" });
    // Safety net if controllerchange never comes on this browser.
    window.setTimeout(reloadOnce, 3_000);
  }, []);

  const dismiss = useCallback(() => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, "1");
    } catch {
      // Dismissal is a nice-to-have.
    }
    publish({ dismissed: true });
  }, []);

  return { ...state, install, applyUpdate, dismiss };
}

/** True on iPhone/iPad (Safari has no install prompt; it uses Share > Add to Home Screen). */
export function isIOS(): boolean {
  if (typeof window === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(window.navigator.userAgent) &&
    !(window as Window & { MSStream?: unknown }).MSStream
  );
}

/** Coarse platform for fallback steps only. */
export function installPlatform(): "ios" | "android" | "other" {
  if (typeof window === "undefined") return "other";
  if (isIOS()) return "ios";
  return /Android/i.test(window.navigator.userAgent) ? "android" : "other";
}
