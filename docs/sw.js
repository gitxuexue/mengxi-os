// DreamPool OS: keep just the public resources a reader has actually opened.
const RELEASE = "6.1.0"; // Synced from web/package.json by the build.
const scope = new URL(self.registration.scope);
const PREFIX = "mengxi-cache-" + encodeURIComponent(scope.pathname) + "-";
const CACHE = PREFIX + RELEASE;
const withinScope = url => url.origin === scope.origin && url.pathname.startsWith(scope.pathname);
const pathOf = url => url.pathname.slice(scope.pathname.length);
const immutable = path => /^assets\/(?:fonts\/.*\.(?:woff2|css)|v4\/.+-[\w-]+\.js|(?:chapter-)?thumbs\/.+\.webp)$/.test(path);
const content = path => /^data\/(?:[\w.-]+\/)*[\w.-]+\.json$/.test(path)
  || /^(?:[\w.-]+\.css|assets\/(?:[\w.-]+\/)*[\w.-]+\.(?:png|jpg|jpeg|webp|svg|ico|css))$/.test(path);
const cacheable = response => response.status === 200 && response.type === "basic" && withinScope(new URL(response.url));
const get = key => caches.open(CACHE).then(cache => cache.match(key)).catch(() => undefined);
const put = (key, response) => caches.open(CACHE).then(cache => cache.put(key, response)).catch(() => {});
const keyFor = url => ["", "index.html"].includes(pathOf(url)) ? scope.href : url.href;

// Cache the shell, not every gallery, book, image or font. Wait for existing
// tabs to close before activating upgrades; never hot-swap their lazy chunks.
self.addEventListener("install", event => event.waitUntil(
  fetch(scope.href, { cache: "reload" }).then(async response => {
    if (!cacheable(response)) throw Error("Unable to install the current DreamPool shell");
    await (await caches.open(CACHE)).put(scope.href, response);
  })
));
self.addEventListener("activate", event => event.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim())
));

// A first-time reader can open content before the worker takes control. Warm
// only those already-requested public files, using the HTTP cache when possible.
self.addEventListener("message", event => {
  if (event.data?.type !== "WARM_VISITED" || !event.source?.url || !withinScope(new URL(event.source.url))
      || !Array.isArray(event.data.urls)) return;
  event.waitUntil(Promise.all(event.data.urls.slice(0, 256).map(async value => {
    try {
      const url = new URL(value);
      if (!withinScope(url) || !(immutable(pathOf(url)) || content(pathOf(url))) || await get(url.href)) return;
      const response = await fetch(url.href, { cache: "force-cache" });
      if (cacheable(response)) await put(url.href, response);
    } catch { /* Offline or full cache; reading must still work. */ }
  })).then(() => event.ports[0]?.postMessage("WARM_COMPLETE")));
});

async function offlineDocument(url, hit) {
  if (hit) return hit;
  // A canonical share may have redirected before installation. Recover only a
  // known, locally cached article/directory; never turn a real online 404 into 200.
  const match = /^chronicles\/(en\/)?(?:([a-z0-9-]+)\/?)?(?:index\.html)?$/.exec(pathOf(url));
  if (match) {
    const saved = match[2] ? "./data/chronicles/" + match[2] + ".json" : "./data/chronicles-index.json";
    if (await get(new URL(saved, scope).href))
      return Response.redirect(new URL("?lang=" + (match[1] || url.searchParams.get("lang") === "en" ? "en" : "zh")
        + "#/chronicles" + (match[2] ? "/" + match[2] : ""), scope).href, 302);
  }
  return new Response("当前离线，请恢复网络后打开未缓存的页面。\nYou are offline. Reconnect to open a page that has not been saved.", {
    status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

self.addEventListener("fetch", event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== "GET" || !withinScope(url) || request.headers.has("range")) return;
  const navigation = request.mode === "navigate", path = pathOf(url);
  const fixed = !navigation && (immutable(path) || (/^[\w.-]+\.css$/.test(path) && /^\d+\.\d+\.\d+.*-[a-f\d]{12}$/.test(url.searchParams.get("v") || "")));
  if (!navigation && !fixed && !content(path)) return;
  const key = navigation ? keyFor(url) : url.href, cached = get(key);
  const load = async () => {
    const response = await fetch(request, { cache: fixed ? "default" : "no-cache" });
    return { response, stored: cacheable(response) ? put(key, response.clone()) : undefined };
  };
  const network = fixed ? cached.then(hit => hit ? { response: hit } : load()) : load();
  event.waitUntil(network.then(value => value.stored).catch(() => {}));
  event.respondWith(navigation ? network.then(value => value.response).catch(async () => offlineDocument(url, await cached))
    : cached.then(hit => hit || network.then(value => value.response)));
});
