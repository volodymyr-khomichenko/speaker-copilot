type UpdateSW = (reloadPage?: boolean) => Promise<void>;

let updateSW: UpdateSW = async () => {
  window.location.reload();
};

/** Reload into the service worker that is already waiting. */
export function applyAppUpdate(): void {
  void updateSW(true);
}

export function listenForAppUpdate(onReady: () => void): () => void {
  const handler = () => onReady();
  window.addEventListener("scl:pwa-update", handler);
  return () => window.removeEventListener("scl:pwa-update", handler);
}

let started = false;

/** Check for a new shell on launch, when the app is foregrounded, and hourly. */
export function startPwaUpdates(): void {
  if (__OFFLINE_PREVIEW__ || started) return;
  started = true;
  void import("virtual:pwa-register").then(({ registerSW }) => {
    updateSW = registerSW({
      immediate: true,
      onNeedRefresh() {
        window.dispatchEvent(new Event("scl:pwa-update"));
      },
      onRegisteredSW(_url, registration) {
        if (!registration) return;
        const check = () => {
          void registration.update();
        };
        check();
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") check();
        });
        window.setInterval(check, 60 * 60 * 1000);
      }
    });
  });
}
