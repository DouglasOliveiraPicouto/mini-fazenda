import { CONFIG } from "../config.js";
import { canMake, ingredient, isWorking, jobsDone, recipesFor } from "../game/factory.js";
import { reforming } from "../game/houses.js";
import { formatTime } from "../systems/economy.js";
import { COIN } from "./coin.js";
import { productPicture } from "./productPicture.js";

/** Janela da fábrica: a fila de produção em cima e as receitas embaixo. */
export function createFactoryPanel(root, { onMake, onCollect, onReform, onMove, onStore, onClose }) {
  const find = name => root.querySelector(`[data-factory="${name}"]`);
  const title = find("title"), status = find("status"), queue = find("queue"), recipes = find("recipes"), collect = find("collect");
  collect.addEventListener("click", onCollect);
  find("reform").addEventListener("click", onReform);
  find("move").addEventListener("click", onMove);
  find("store").addEventListener("click", onStore);
  find("close").addEventListener("click", onClose);
  recipes.addEventListener("click", event => {
    const button = event.target instanceof Element ? event.target.closest("button[data-make]") : null;
    if (button) onMake(button.dataset.make, button.dataset.amount === "max" ? Infinity : 1);
  });

  function build(type) {
    title.textContent = CONFIG.items[type].stages ? `Cozinha da ${CONFIG.items[type].name.toLowerCase()}` : CONFIG.items[type].name;
    root.setAttribute("aria-label", title.textContent);
    recipes.innerHTML = recipesFor(type).map(([key, recipe]) => {
      const product = CONFIG.products[recipe.makes];
      const needs = Object.entries(recipe.needs).map(([part, amount]) =>
        `<span data-need="${part}"><b></b> ${CONFIG.products[part] ? productPicture(part) : ingredient(part).emoji}</span>`).join(" ");
      return `<div class="recipe" data-recipe="${key}">${productPicture(recipe.makes)}<b>${product.name}</b>
        <small class="recipe-needs">${needs}</small><small class="recipe-time">${formatTime(recipe.seconds)} · ${COIN} ${product.sell}</small>
        <span class="recipe-buttons"><button type="button" data-make="${key}" aria-label="Fazer 1 ${product.name}">Fazer</button><button type="button" data-make="${key}" data-amount="max" aria-label="Fazer o máximo de ${product.name}">Máx.</button></span></div>`;
    }).join("");
  }

  function slot(job, index, item, now) {
    if (!job) return `<li class="job" aria-label="Lugar livre"></li>`;
    const { makes, seconds } = CONFIG.recipes[job.recipe], name = CONFIG.products[makes].name;
    const left = (job.readyAt - now) / 1000;
    const state = left <= 0 ? "done" : left <= seconds ? "working" : "waiting";
    const label = { done: "pronto", working: `pronto em ${formatTime(left)}`, waiting: "na fila" }[state];
    return `<li class="job ${state}" style="--done:${Math.round(Math.min(1, Math.max(0, 1 - left / seconds)) * 100)}%" aria-label="${name}, ${label}">${productPicture(makes)}</li>`;
  }

  return {
    get open() { return !root.hidden; },
    show(item) { build(item.type); recipes.scrollTop = 0; root.hidden = false; },
    hide() { root.hidden = true; },
    update(state, item) {
      const now = Date.now(), done = jobsDone(item, now).length, { slots } = CONFIG.items[item.type];
      const next = item.jobs.find(job => job.readyAt > now);
      status.textContent = next ? `${CONFIG.products[CONFIG.recipes[next.recipe].makes].name} em ${formatTime((next.readyAt - now) / 1000)}`
        : done >= slots ? "Cheia: recolha para continuar" : done ? "Tudo pronto" : "Escolha o que fazer";
      queue.innerHTML = Array.from({ length: slots }, (_, index) => slot(item.jobs[index], index, item, now)).join("");
      collect.hidden = !done;
      collect.textContent = `Recolher ${done}`;
      const works = reforming(item, now);
      find("reform").hidden = item.type !== "house";
      find("reform").textContent = works ? `🔨 ${formatTime((works.readyAt - now) / 1000)}` : "🏡 Reformar";
      find("reform").setAttribute("aria-label", works ? "Ver a reforma em andamento" : "Escolher outro modelo de casa");
      find("store").hidden = !!CONFIG.items[item.type].stages || !!done || isWorking(item, now);
      for (const card of recipes.children) {
        const { needs } = CONFIG.recipes[card.dataset.recipe], possible = canMake(state, item, card.dataset.recipe);
        for (const part of card.querySelectorAll("[data-need]")) {
          const key = part.dataset.need, have = state.inventory[key] || 0;
          part.classList.toggle("missing", have < needs[key]);
          part.firstChild.textContent = `${have}/${needs[key]}`;
          part.setAttribute("aria-label", `${ingredient(key).name}: precisa de ${needs[key]}, você tem ${have}`);
        }
        const [one, max] = card.querySelectorAll("button");
        one.disabled = possible < 1;
        max.disabled = possible < 2;
        max.textContent = possible > 1 ? `+${possible}` : "Máx.";
      }
    }
  };
}
