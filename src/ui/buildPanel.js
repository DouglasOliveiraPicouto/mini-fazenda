import { CONFIG } from "../config.js";
import { canDeliver, isUnderWork, nextStage, stagesDone } from "../game/buildings.js";
import { ingredient } from "../game/factory.js";
import { formatTime } from "../systems/economy.js";
import { COIN } from "./coin.js";
import { productPicture } from "./productPicture.js";

const picture = key => CONFIG.products[key] ? productPicture(key) : ingredient(key).emoji;
const number = value => value.toLocaleString("pt-BR");

/** Janela da obra: as etapas em cima, o que falta entregar no meio e o botão de construir. */
export function createBuildPanel(root, { onDeliver, onMove, onClose }) {
  const find = name => root.querySelector(`[data-build="${name}"]`);
  const title = find("title"), status = find("status"), steps = find("steps"), needs = find("needs"), deliver = find("deliver"), gain = find("gain");
  deliver.addEventListener("click", onDeliver);
  find("move").addEventListener("click", onMove);
  find("close").addEventListener("click", onClose);
  // A janela é atualizada a cada segundo: só troca o que mudou, para não perder um toque.
  const fill = (element, html) => { if (element.buildHtml !== html) element.innerHTML = element.buildHtml = html; };

  function need(label, art, have, amount) {
    const enough = have >= amount;
    return `<li class="${enough ? "enough" : ""}" aria-label="${label}: precisa de ${amount}, você tem ${have}"><span aria-hidden="true">${art}</span><b>${number(Math.min(have, amount))}/${number(amount)}</b><small>${enough ? "✓ " : ""}${label}</small></li>`;
  }

  return {
    get open() { return !root.hidden; },
    show() { root.hidden = false; },
    hide() { root.hidden = true; },
    /** `queued`: o personagem já está a caminho com o material. */
    update(state, item, queued = false) {
      const stage = nextStage(item);
      if (!stage) return;
      const { name, stages, text } = CONFIG.items[item.type], done = stagesDone(item), working = isUnderWork(item);
      const left = working ? (item.readyAt - Date.now()) / 1000 : 0;
      title.textContent = `Obra: ${name}`;
      status.textContent = `Etapa ${done + 1} de ${stages.length}`;
      fill(steps, stages.map((each, index) => {
        const now = index === done, percent = index < done ? 100 : now && working ? Math.round(100 - left / each.seconds * 100) : 0;
        return `<li class="${index < done ? "done" : now ? "now" : ""}" style="--done:${percent}%"><i></i>${index < done ? "✓ " : ""}${each.name}</li>`;
      }).join(""));
      fill(needs, working ? `<li class="build-wait"><span aria-hidden="true">🔨</span><b>${stage.name} em obras</b><small>Pronto em ${formatTime(left)}. Pode cuidar da fazenda enquanto isso.</small></li>`
        : need("Moedas", COIN, state.coins, stage.coins) +
          Object.entries(stage.needs).map(([key, amount]) => need(ingredient(key).name, picture(key), state.inventory[key] || 0, amount)).join(""));
      gain.textContent = `Quando ficar pronto: ${text}`;
      deliver.hidden = working;
      deliver.disabled = queued || !canDeliver(state, item);
      deliver.textContent = queued ? "Levando o material…" : canDeliver(state, item) ? `🔨 Construir · ${formatTime(stage.seconds)}` : "Falta material";
    }
  };
}
