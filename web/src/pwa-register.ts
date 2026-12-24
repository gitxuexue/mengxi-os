// Browser-native installation only: no banner, prompts, or learning-save access.
if ("serviceWorker" in navigator && window.isSecureContext) {
  const workers = navigator.serviceWorker;
  const idle = (callback: () => void) => {
    if ("requestIdleCallback" in window) window.requestIdleCallback(callback, { timeout: 2000 });
    else setTimeout(callback, 0);
  };
  const register = () => {
    const firstVisit = !workers.controller;
    void workers.register("./sw.js", { scope: "./", updateViaCache: "none" })
      .then(async () => {
        if (!firstVisit) return;
        const registration = await workers.ready;
        // Capture only resources the reader has already fetched; subsequent
        // fetches are intercepted normally by the active service worker.
        idle(() => {
          const urls = [...new Set(performance.getEntriesByType("resource")
            .map(entry => entry.name).filter(name => {
              const url = new URL(name);
              return url.origin === location.origin && url.href.startsWith(registration.scope)
                && /\.(?:js|css|json|woff2|png|jpg|jpeg|webp|svg|ico)$/.test(url.pathname);
            }))];
          const channel = new MessageChannel();
          channel.port1.onmessage = () => {
            performance.mark("mengxi-offline-warm-complete");
            channel.port1.close();
          };
          registration.active?.postMessage({ type: "WARM_VISITED", urls }, [channel.port2]);
        });
      })
      .catch(() => { /* Browser privacy policy or offline installation must not block the app. */ });
  };
  const schedule = () => {
    // First paint and the independently loaded gallery take precedence over
    // background caching. On a slow or failed route, installation still runs.
    const start = performance.now();
    const settled = () => {
      const busy = document.documentElement.dataset.routeBoot
        || document.querySelector("main .journey-loading[aria-busy=true]");
      if (busy && performance.now() - start < 10_000) setTimeout(settled, 250);
      else setTimeout(() => idle(register), 1250);
    };
    settled();
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
}
