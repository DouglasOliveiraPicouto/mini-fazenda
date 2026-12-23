import { CONFIG } from "../config.js";
import { bedSeconds, bedsReady, canSow, freeBeds } from "../game/greenhouse.js";
import { formatTime } from "../systems/economy.js";
import { isUnlocked } from "../systems/levels.js";
import { COIN } from "./coin.js";

/** Janela da estufa: os canteiros em cima e as sementes embaixo. Usa o visual da janela da fábrica. */
export function createGreenhousePanel(root, { onSow, onHarvest, onMove, onClose }) {
  const find = name => root.querySelector(`[data-greenhouse="${name}"]`);
  const title = find("title"), status = find("status"), beds = find("beds"), seeds = find("seeds"), harvest = find("harvest");
  harvest.addEventListener("click", onHarvest);
  find("move").addEventListener("click", onMove);
  find("close").addEventListener("click", onClose);
  seeds.addEventListener("click", event => {
    const button = event.target instanceof Element ? event.target.closest("button[data-sow]") : null;
    if (button) onSow(button.dataset.sow, button.dataset.amount === "max" ? Infinity : 1);
  });

  function build(state, item) {
    seeds.innerHTML = Object.entries(CONFIG.crops).filter(([key, { trader }]) => isUnlocked(state, "crops", key) && (!trader || state.seeds[key] > 0)).map(([key, { name, emoji, sell }]) =>
      `<div class="recipe" data-crop="${key}"><span class="recipe-emoji" aria-hidden="true">${emoji}</span><b>${name}</b>
        <small class="recipe-needs"></small><small>${formatTime(bedSeconds(item, key))} · ${COIN} ${sell}</small>
        <span class="recipe-buttons"><button type="button" data-sow="${key}" aria-label="Plantar 1 ${name}">Plantar</button><button type="button" data-sow="${key}" data-amount="max" aria-label="Plantar ${name} em todos os canteiros livres">Máx.</button></span></div>`).join("");
  }
  function bed(planted, item, now) {
    if (!planted) return `<li class="job" aria-label="Canteiro livre"></li>`;
    const { name, emoji } = CONFIG.crops[planted.crop], left = (planted.readyAt - now) / 1000;
    const done = Math.round(Math.min(1, Math.max(0, 1 - left / bedSeconds(item, planted.crop))) * 100);
    return `<li class="job ${left <= 0 ? "done" : "working"}" style="--done:${done}%" aria-label="${name}, ${left <= 0 ? "pronto" : `pronto em ${formatTime(left)}`}"><span aria-hidden="true">${emoji}</span></li>`;
  }

  return {
    get open() { return !root.hidden; },
    show(state, item) { build(state, item); seeds.scrollTop = 0; root.hidden = false; },
    hide() { root.hidden = true; },
    update(state, item) {
      const now = Date.now(), ready = bedsReady(item, now).length, { name, beds: size } = CONFIG.items[item.type];
      const next = Math.min(...item.beds.map(({ readyAt }) => readyAt).filter(time => time > now));
      title.textContent = name;
      status.textContent = next < Infinity ? `Próxima em ${formatTime((next - now) / 1000)}` : ready ? "Tudo pronto para colher" : "Escolha o que plantar";
      // Só troca o que mudou, para não perder um toque.
      const html = Array.from({ length: size }, (_, index) => bed(item.beds[index], item, now)).join("");
      if (beds.shownHtml !== html) beds.innerHTML = beds.shownHtml = html;
      harvest.hidden = !ready;
      harvest.textContent = `Colher ${ready}`;
      const free = freeBeds(item);
      for (const card of seeds.children) {
        const key = card.dataset.crop, stock = state.seeds[key] || 0, possible = canSow(state, item, key);
        const note = stock ? `${stock} ${stock === 1 ? "semente" : "sementes"}` : `${CONFIG.crops[key].trader ? "Acabaram as sementes" : `${COIN} ${CONFIG.crops[key].price} a semente`}`, small = card.querySelector(".recipe-needs");
        if (small.shownHtml !== note) small.innerHTML = small.shownHtml = note;
        small.classList.toggle("missing", !!free && possible < 1);
        const [one, all] = card.querySelectorAll("button");
        one.disabled = possible < 1;
        all.disabled = possible < 2;
        all.textContent = possible > 1 ? `+${possible}` : "Máx.";
      }
    }
  };
}
