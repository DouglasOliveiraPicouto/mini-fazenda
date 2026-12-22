const CACHE_NAME = "mini-fazenda-shell-v205";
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
      // "reload" busca do site, e não de cópias antigas guardadas pelo navegador.
      .then(cache => cache.addAll(APP_SHELL.map(path => new Request(path, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith("mini-fazenda-shell-") && key !== CACHE_NAME);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
    // Quem estava com a versão anterior aberta passa para a nova inteira. O
    // progresso fica salvo a cada segundo, então nada se perde. Sem esperar: a
    // página só recarrega depois que esta ativação termina.
    if (old.length) {
      const pages = await self.clients.matchAll({ type: "window" });
      pages.forEach(page => page.navigate(page.url).catch(() => {}));
    }
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Página, estilos e código saem sempre do mesmo cache. Buscar só a página na
  // rede misturava a tela nova com o estilo antigo na primeira abertura após uma
  // atualização. A versão nova chega pelo próprio service worker.
  const wanted = request.mode === "navigate" ? "./index.html" : request;
  event.respondWith(
    caches.open(CACHE_NAME).then(async cache => {
      const cached = await cache.match(wanted);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && request.mode !== "navigate") cache.put(request, response.clone());
      return response;
    })
  );
});
