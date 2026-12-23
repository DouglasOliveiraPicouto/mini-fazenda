/** Janela do clima: conta como está o tempo e deixa escolher a cidade, pelo nome ou pela localização. */
const PROBLEMS = {
  denied: "A localização está bloqueada para o jogo. Escolha a cidade pelo nome ou libere nos ajustes do aparelho.",
  unavailable: "Não consegui descobrir onde você está. Escolha a cidade pelo nome ou veja se a localização do aparelho está ligada.",
  offline: "Sua cidade foi guardada, mas o serviço de clima não respondeu. O jogo tenta de novo sozinho.",
  locked: "Você já escolheu a cidade hoje. Amanhã dá para trocar de novo."
};

const SOURCES = { airport: "visto no aeroporto", satellite: "chuva conferida por satélite" };
/** "Região de Cuiabá · visto no aeroporto às 18:00" ou, escolhida pelo nome, "Cuiabá, MT · previsão às 18:00" */
function describeNews(local, city) {
  const { source, at } = local.news || {};
  const where = local.place?.name || (city ? `Região de ${city}` : "Sua região");
  if (!local.known || !at) return `${where} · o serviço de clima não respondeu`;
  const time = new Date(at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${where} · ${SOURCES[source] || "previsão"} às ${time}`;
}

/** local: createLocalWeather(). current(): { icon, text } do momento. isForced(): escolhido em Mais, Clima. onChange(): algo mudou. */
export function createWeatherPanel(local, { current, isForced, onChange }) {
  const dialog = document.querySelector("#weatherChoice");
  const behind = document.querySelectorAll(".app, .mobile-nav");
  const part = name => dialog.querySelector(`[data-weather-part="${name}"]`);
  const use = part("use"), stop = part("stop"), close = part("close"), problem = part("problem"), limit = part("limit");
  const main = part("main"), picker = part("picker"), search = part("search"), results = part("results"), empty = part("empty"), locate = part("locate"), back = part("back");
  let busy = false, named = null, city = null;

  // O nome sai de uma lista do próprio jogo, baixada só quando a janela abre.
  async function nameCity() {
    const { place } = local;
    if (named === place) return;
    named = place; city = null;
    if (!place || place.name) return;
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
    const locked = local.locked, resume = locked && local.canResume;
    use.textContent = busy ? "Consultando o clima…" : resume ? "Voltar à minha cidade" : local.on ? "Trocar de cidade" : "Escolher minha cidade";
    use.disabled = busy || (locked && !resume);
    limit.hidden = !locked;
    use.classList.toggle("primary", !local.on);
    stop.hidden = !local.on;
    close.textContent = local.on ? "Fechar" : "Agora não";
  }
  function setOpen(open) {
    dialog.hidden = !open;
    behind.forEach(element => { element.inert = open; });
    showPicker(false);
    if (open) { problem.hidden = true; update(); dialog.focus(); }
    else local.markAsked();
  }
  function showPicker(open) {
    main.hidden = open; picker.hidden = !open;
    dialog.classList.toggle("picking", open);
    dialog.setAttribute("aria-labelledby", open ? "weatherPickerTitle" : "weatherChoiceTitle");
    search.value = "";
    showCities([]);
  }
  function showCities(cities, message = "") {
    results.replaceChildren(...cities.map(city => {
      const item = document.createElement("li"), button = document.createElement("button"), state = document.createElement("small");
      button.type = "button";
      state.textContent = city.state;
      button.append(city.name, " ", state);
      button.addEventListener("click", () => start(() => local.chooseCity(city)));
      item.append(button);
      return item;
    }));
    results.hidden = !cities.length;
    empty.textContent = message;
  }
  async function find() {
    const typed = search.value;
    try {
      const { findCities } = await import("../systems/cities.js");
      if (typed !== search.value) return;
      const cities = findCities(typed);
      showCities(cities, cities.length || typed.trim().length < 3 ? "" : "Não achei essa cidade. Confira o nome ou escolha uma vizinha.");
    } catch { showCities([], "Não consegui abrir a lista de cidades. Veja a internet e tente de novo."); }
  }
  /** Volta à janela principal e espera `action`, que devolve "ok" ou o nome do problema. */
  async function start(action) {
    showPicker(false);
    dialog.focus();
    busy = true; problem.hidden = true; update();
    const result = await action();
    busy = false;
    problem.hidden = result === "ok";
    problem.textContent = PROBLEMS[result] || "";
    onChange();
    update();
  }
  use.addEventListener("click", () => {
    if (local.locked && local.canResume) return start(() => local.resume());
    problem.hidden = true;
    showPicker(true);
    search.focus(); // no toque, para o teclado do celular abrir
  });
  search.addEventListener("input", find);
  picker.addEventListener("submit", event => { event.preventDefault(); results.querySelector("button")?.click(); });
  locate.addEventListener("click", () => start(() => local.turnOn()));
  back.addEventListener("click", () => { showPicker(false); update(); dialog.focus(); });
  stop.addEventListener("click", () => { local.turnOff(); onChange(); update(); });
  close.addEventListener("click", () => setOpen(false));
  dialog.addEventListener("click", event => { if (event.target === dialog && picker.hidden) setOpen(false); });
  dialog.addEventListener("keydown", event => { if (event.key === "Escape") picker.hidden ? setOpen(false) : back.click(); });
  return { update, open: () => setOpen(true) };
}
