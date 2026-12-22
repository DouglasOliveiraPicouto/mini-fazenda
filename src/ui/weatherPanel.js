/** Janela do clima: conta como está o tempo e explica a localização antes de o aparelho pedir. */
const PROBLEMS = {
  denied: "A localização está bloqueada para o jogo. Libere nos ajustes do aparelho ou do navegador e tente de novo.",
  unavailable: "Não consegui descobrir onde você está. Veja se a localização do aparelho está ligada e tente de novo.",
  offline: "Sua região foi guardada, mas o serviço de clima não respondeu. O jogo tenta de novo sozinho."
};

/** "Região de Cuiabá · visto no aeroporto às 18:00" */
function describeNews(local, city) {
  const { source, at } = local.news || {};
  const where = city ? `Região de ${city}` : "Sua região";
  if (!local.known || !at) return `${where} · o serviço de clima não respondeu, este é o tempo do jogo`;
  const time = new Date(at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${where} · ${source === "airport" ? "visto no aeroporto" : "previsão"} às ${time}`;
}

/** local: createLocalWeather(). current(): { icon, text } do momento. isForced(): escolhido em Mais, Clima. onChange(): algo mudou. */
export function createWeatherPanel(local, { current, isForced, onChange }) {
  const dialog = document.querySelector("#weatherChoice");
  const behind = document.querySelectorAll(".app, .mobile-nav");
  const part = name => dialog.querySelector(`[data-weather-part="${name}"]`);
  const use = part("use"), stop = part("stop"), close = part("close"), problem = part("problem");
  let busy = false, named = null, city = null;

  // O nome sai de uma lista do próprio jogo, baixada só quando a janela abre.
  async function nameCity() {
    const { place } = local;
    if (named === place) return;
    named = place; city = null;
    if (!place) return;
    try {
      const { cityNear } = await import("../systems/cities.js");
      if (named === place) { city = cityNear(place); update(); }
    } catch { named = null; }
  }

  function update() {
    if (dialog.hidden) return;
    nameCity();
    const { icon, text } = current(), degrees = local.temperature;
    part("icon").textContent = icon;
    part("now").textContent = Number.isFinite(degrees) ? `${text}, ${degrees}°` : text;
    part("source").textContent = isForced() ? "Escolhido em Mais, Clima, só para ver" : local.on ? describeNews(local, city) : "Hora do seu aparelho e chuva do jogo";
    use.textContent = busy ? "Procurando sua região…" : local.on ? "Mudei de cidade" : "Usar o clima da minha cidade";
    use.disabled = busy;
    use.classList.toggle("primary", !local.on);
    stop.hidden = !local.on;
    close.textContent = local.on ? "Fechar" : "Agora não";
  }
  function setOpen(open) {
    dialog.hidden = !open;
    behind.forEach(element => { element.inert = open; });
    if (open) { problem.hidden = true; update(); dialog.focus(); }
    else local.markAsked();
  }
  use.addEventListener("click", async () => {
    busy = true; problem.hidden = true; update();
    const result = await local.turnOn();
    busy = false;
    problem.hidden = result === "ok";
    problem.textContent = PROBLEMS[result] || "";
    onChange();
    update();
  });
  stop.addEventListener("click", () => { local.turnOff(); onChange(); update(); });
  close.addEventListener("click", () => setOpen(false));
  dialog.addEventListener("click", event => { if (event.target === dialog) setOpen(false); });
  dialog.addEventListener("keydown", event => { if (event.key === "Escape") setOpen(false); });
  return { update, open: () => setOpen(true) };
}
