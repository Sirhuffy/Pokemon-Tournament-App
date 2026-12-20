/* Pokémon Tournament Companion — service worker
   Bump CACHE_VERSION after any code or data change so installed copies refresh. */

const CACHE_VERSION = "ptc-v16";
const CORE_ASSETS = [
  "./", "./index.html", "./style.css", "./manifest.json",
  "./js/core.js", "./js/shell.js", "./js/home.js", "./js/team.js", "./js/run.js",
  "./js/dex.js", "./js/maps.js", "./js/reference.js", "./js/tools.js", "./js/results.js", "./js/randomizer.js",
  "./fonts/pixelify-sans-latin-500-normal.woff2", "./fonts/pixelify-sans-latin-700-normal.woff2",
  "./fonts/atkinson-hyperlegible-latin-400-normal.woff2", "./fonts/atkinson-hyperlegible-mono-latin-700-normal.woff2", "./fonts/atkinson-hyperlegible-latin-700-normal.woff2",
  "./icons/icon-192.png", "./icons/icon-512.png",
  "./icons/maps/johto_kanto.png", "./icons/maps/hoenn.png",
  "./data/tournament-rules.json", "./data/pokemon-core.json", "./data/moves.json", "./data/learnsets.json",
  "./data/encounters.json", "./data/natures.json", "./data/items.json", "./data/machines.json",
  "./data/ev-yields.json", "./data/rare-candies.json", "./data/in-game-trades.json",
  "./data/pokedex-availability.json", "./data/egg-moves.json", "./data/trainers.json", "./data/tutor-moves.json",
];

// Every bundled sprite, so the app works fully offline on tournament day.
function spriteUrls() {
  const out = [];
  for (let n = 1; n <= 251; n++) out.push(`./icons/sprites/gsc/${n}.png`);
  for (let n = 1; n <= 386; n++) { out.push(`./icons/sprites/frlg/${n}.png`); out.push(`./icons/sprites/rse/${n}.png`); }
  return out;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => Promise.all(
      CORE_ASSETS.map((url) => cache.add(url).catch((err) => console.warn("[SW] skipping", url, err.message)))
    ))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
  // Warm the sprite cache in the background (doesn't block activation).
  caches.open(CACHE_VERSION).then(async (cache) => {
    const urls = spriteUrls();
    for (let i = 0; i < urls.length; i += 24) {
      await Promise.all(urls.slice(i, i + 24).map(async (u) => {
        if (!(await cache.match(u))) await cache.add(u).catch(() => {});
      }));
    }
  });
});

// Network-first for pages and data (so updates show up), cache-first for everything else.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const isDynamic = req.destination === "document" || url.pathname.endsWith(".json");
  if (isDynamic) {
    event.respondWith(
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
        return res;
      }).catch(() => caches.match(req).then((m) => m || caches.match("./index.html")))
    );
  } else {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
        return res;
      }))
    );
  }
});
