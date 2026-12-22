const CACHE_NAME = "mini-fazenda-shell-v204";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/farm-icon.svg",
  "./assets/fazendeiro-sprites.webp",
  "./assets/fazendeiro.glb",
  "./assets/vaca-sprites.webp",
  "./styles/game.css",
  "./src/main.js",
  "./src/config.js",
  "./src/systems/save.js",
  "./src/systems/economy.js",
  "./src/game/farm.js",
  "./src/game/cow.js",
  "./src/game/farmer3d.js",
  "./src/game/scenery.js",
  "./src/game/tiles.js",
  "./src/vendor/three-fazendeiro.min.js",
  "./src/ui/interface.js",
  "./src/ui/screen.js",
  "./src/ui/seedPicker.js"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key.startsWith("mini-fazenda-shell-") && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put("./index.html", copy));
          }
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
      }
      return response;
    }))
  );
});