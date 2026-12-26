const CACHE_NAME = "mini-fazenda-shell-v315";
const APP_SHELL = [
  "./",
  "./manifest.json",
  "./assets/farm-icon.svg",
  "./assets/moeda.svg",
  "./assets/fazendeiro-sprites.webp",
  "./assets/fazendeiro.glb",
  "./assets/fazendeira-sprites.webp",
  "./assets/fazendeira.glb",
  "./assets/fazendeiro-roupas.glb",
  "./assets/fazendeira-roupas.glb",
  "./assets/roupas.webp",
  "./assets/personagens.webp",
  "./assets/vaca-sprites.webp",
  "./assets/vaca-prenhe-1-sprites.webp",
  "./assets/vaca-prenhe-2-sprites.webp",
  "./assets/vaca-prenhe-3-sprites.webp",
  "./assets/vaca-prenhe-sprites.webp",
  "./assets/boi-sprites.webp",
  "./assets/bezerro-sprites.webp",
  "./assets/vaca-andando.webp",
  "./assets/vaca-prenhe-1-andando.webp",
  "./assets/vaca-prenhe-2-andando.webp",
  "./assets/vaca-prenhe-3-andando.webp",
  "./assets/vaca-prenhe-andando.webp",
  "./assets/boi-andando.webp",
  "./assets/bezerro-andando.webp",
  "./assets/ovelha-sprites.webp",
  "./assets/porco-sprites.webp",
  "./assets/cabra-sprites.webp",
  "./assets/pata.webp",
  "./assets/pato.webp",
  "./assets/patinho.webp",
  "./assets/ninho.webp",
  "./assets/cavalo-sprites.webp",
  "./assets/cachorro-sprites.webp",
  "./assets/corvo-sprites.webp",
  "./assets/passarinho-sprites.webp",
  "./assets/ratinho-sprites.webp",
  "./assets/lobo-sprites.webp",
  "./assets/gato-sprites.webp",
  "./assets/galinha-sprites.webp",
  "./assets/galinheiro.webp",
  "./assets/casinhas.webp",
  "./assets/itens-sprites.webp",
  "./assets/loja.webp",
  "./assets/enfeites-raros.webp",
  "./assets/presentes.webp",
  "./assets/loja-cercas.webp",
  "./assets/loja-portao-tela.webp",
  "./assets/loja-animais.webp",
  "./assets/loja-vaca-bezerro.webp",
  "./assets/cercas.webp",
  "./assets/resfriador.webp",
  "./assets/fabrica.webp",
  "./assets/casa.webp",
  "./assets/casa-madeira.webp",
  "./assets/casa-sobrado.webp",
  "./assets/casa-casarao.webp",
  "./assets/loja-casas.webp",
  "./assets/celeiro.webp",
  "./assets/moinho.webp",
  "./assets/moinho-pas.webp",
  "./assets/silo.webp",
  "./assets/estufa.webp",
  "./assets/massas.webp",
  "./assets/loja-obras.webp",
  "./assets/banca.webp",
  "./assets/coletores.webp",
  "./assets/loja-coletores.webp",
  "./assets/telheiro.webp",
  "./assets/galpao.webp",
  "./assets/loja-galpao.webp",
  "./assets/enfeites-vendedor.webp",
  "./assets/vendedor-carroca.webp",
  "./assets/vendedor.webp",
  "./assets/produtos.webp",
  "./assets/produtos-animais.webp",
  "./assets/arvores.webp",
  "./assets/maquinas.webp",
  "./assets/frutas.webp",
  "./assets/plantas-sprites.webp",
  "./assets/plantas-murchas.webp",
  "./assets/lago.webp",
  "./assets/lago-ponte.webp",
  "./assets/praca.webp",
  "./assets/caminho.webp",
  "./assets/loja-enfeites.webp",
  "./assets/agua.webp",
  "./assets/cogumelos.webp",
  "./assets/peixes.webp",
  "./assets/sons/agua.mp3",
  "./assets/sons/buzina.mp3",
  "./assets/sons/cabra.mp3",
  "./assets/sons/cachorro.mp3",
  "./assets/sons/cavalo.mp3",
  "./assets/sons/chuva.mp3",
  "./assets/sons/colher.mp3",
  "./assets/sons/colocar.mp3",
  "./assets/sons/corvo.mp3",
  "./assets/sons/dia.mp3",
  "./assets/sons/fisgada.mp3",
  "./assets/sons/galinha.mp3",
  "./assets/sons/gato.mp3",
  "./assets/sons/lobo.mp3",
  "./assets/sons/martelo.mp3",
  "./assets/sons/moedas.mp3",
  "./assets/sons/motor.mp3",
  "./assets/sons/musica.mp3",
  "./assets/sons/nivel.mp3",
  "./assets/sons/noite.mp3",
  "./assets/sons/ovelha.mp3",
  "./assets/sons/pagar.mp3",
  "./assets/sons/pato.mp3",
  "./assets/sons/plantar.mp3",
  "./assets/sons/porco.mp3",
  "./assets/sons/presente.mp3",
  "./assets/sons/pronto.mp3",
  "./assets/sons/ratinho.mp3",
  "./assets/sons/recolher.mp3",
  "./assets/sons/toque.mp3",
  "./assets/sons/trovao.mp3",
  "./assets/sons/vaca.mp3",
  "./styles/game.css",
  "./src/main.js",
  "./src/config.js",
  "./src/systems/save.js",
  "./src/systems/clock.js",
  "./src/systems/cloud.js",
  "./src/systems/dailyGift.js",
  "./src/systems/economy.js",
  "./src/systems/levels.js",
  "./src/systems/orders.js",
  "./src/systems/missions.js",
  "./src/systems/medals.js",
  "./src/systems/dangers.js",
  "./src/systems/wildlife.js",
  "./src/systems/fishing.js",
  "./src/systems/finds.js",
  "./src/systems/golden.js",
  "./src/systems/visit.js",
  "./src/systems/trader.js",
  "./src/systems/sound.js",
  "./src/systems/sowPlan.js",
  "./src/systems/storage.js",
  "./src/systems/wardrobe.js",
  "./src/systems/weather.js",
  "./src/systems/wither.js",
  "./src/systems/localWeather.js",
  "./src/systems/weatherSources.js",
  "./src/systems/rainSatellite.js",
  "./src/systems/cities.js",
  "./src/game/farm.js",
  "./src/game/animals.js",
  "./src/game/herd.js",
  "./src/game/brood.js",
  "./src/game/ducks.js",
  "./src/game/stroll.js",
  "./src/game/dog.js",
  "./src/game/pet.js",
  "./src/game/dodge.js",
  "./src/game/paths.js",
  "./src/game/critters.js",
  "./src/game/coop.js",
  "./src/game/plants.js",
  "./src/game/items.js",
  "./src/game/trees.js",
  "./src/game/machines.js",
  "./src/game/fences.js",
  "./src/game/factory.js",
  "./src/game/greenhouse.js",
  "./src/game/silo.js",
  "./src/game/gatherers.js",
  "./src/game/buildings.js",
  "./src/game/houses.js",
  "./src/game/stall.js",
  "./src/game/shed.js",
  "./src/game/garage.js",
  "./src/game/sheet.js",
  "./src/game/trader.js",
  "./src/game/farmer3d.js",
  "./src/game/lake.js",
  "./src/game/plaza.js",
  "./src/game/scenery.js",
  "./src/game/sky.js",
  "./src/game/afterRain.js",
  "./src/game/area.js",
  "./src/game/tiles.js",
  "./src/vendor/three-fazendeiro.min.js",
  "./src/ui/accountPanel.js",
  "./src/ui/ask.js",
  "./src/ui/areaBar.js",
  "./src/ui/coin.js",
  "./src/ui/characterPicker.js",
  "./src/ui/dresser.js",
  "./src/ui/giftPanel.js",
  "./src/ui/giftPicture.js",
  "./src/ui/goalsPanel.js",
  "./src/ui/guide.js",
  "./src/ui/interface.js",
  "./src/ui/itemCard.js",
  "./src/ui/factoryPanel.js",
  "./src/ui/greenhousePanel.js",
  "./src/ui/buildPanel.js",
  "./src/ui/stallPanel.js",
  "./src/ui/traderPanel.js",
  "./src/ui/decorPicture.js",
  "./src/ui/fishingPanel.js",
  "./src/ui/fishAlbum.js",
  "./src/ui/friendsPanel.js",
  "./src/ui/moreMenu.js",
  "./src/ui/opening.js",
  "./src/ui/productPicture.js",
  "./src/ui/ordersPanel.js",
  "./src/ui/screen.js",
  "./src/ui/seedPicker.js",
  "./src/ui/shop.js",
  "./src/ui/soundButtons.js",
  "./src/ui/warehouse.js",
  "./src/ui/visitView.js",
  "./src/ui/weatherPanel.js"
];

/**
 * Baixa um arquivo do site, e não de cópias antigas guardadas pelo navegador.
 * O Safari não abre uma página que o service worker recebeu por redirecionamento
 * (o Cloudflare Pages redireciona /index.html para /), então guarda só o conteúdo.
 * Logo depois de uma publicação, um arquivo novo pode ainda não ter chegado a todos os
 * servidores, e o Cloudflare responde com a própria página no lugar dele. Guardar isso
 * deixaria a tela vazia: a instalação para aqui, a versão anterior segue valendo e o
 * navegador tenta de novo na próxima abertura.
 */
async function download(path) {
  const response = await fetch(new Request(path, { cache: "reload" }));
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  const isPage = (response.headers.get("Content-Type") || "").includes("text/html");
  if (isPage && path !== "./") throw new Error(`${path}: ainda não publicado`);
  if (!response.redirected) return response;
  return new Response(await response.blob(), { status: response.status, headers: { "Content-Type": response.headers.get("Content-Type") } });
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(APP_SHELL.map(async path => cache.put(path, await download(path))));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith("mini-fazenda-shell-") && key !== CACHE_NAME);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
    // Quem está com o jogo aberto é avisado, e ele recarrega sozinho em uma boa hora
    // (src/main.js). Até a v238 a página não conhecia o aviso, então recarrega na hora.
    // Sem esperar: a página só recarrega depois que esta ativação termina.
    if (old.length) {
      const deaf = old.some(key => Number(key.split("-v")[1]) < 239);
      const pages = await self.clients.matchAll({ type: "window" });
      pages.forEach(page => deaf ? page.navigate(page.url).catch(() => {}) : page.postMessage("mini-fazenda-nova-versao"));
    }
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  // A conta fala sempre com a internet: uma resposta guardada mostraria a fazenda antiga.
  if (url.pathname.startsWith("/api/")) return;
  // Outras páginas do site, como a de privacidade: não são o jogo.
  if (request.mode === "navigate" && !["/", "/index.html"].includes(url.pathname)) return;

  // Página, estilos e código saem sempre do mesmo cache. Buscar só a página na
  // rede misturava a tela nova com o estilo antigo na primeira abertura após uma
  // atualização. A versão nova chega pelo próprio service worker.
  const wanted = request.mode === "navigate" ? "./" : request;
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
