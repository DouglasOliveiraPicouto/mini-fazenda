import { CONFIG } from "../config.js";
import { FISH_KEYS, fishStars, knownFish, knowsFish } from "../systems/fishing.js";
import { isUnlocked, requiredLevel } from "../systems/levels.js";
import { COIN } from "./coin.js";
import { fishHabit, kilosText } from "./fishingPanel.js";
import { productPicture } from "./productPicture.js";

const STARS = 3;
const starsText = stars => stars === 1 ? "1 estrela" : `${stars} estrelas`;

function fishCard(state, key) {
  const { name, sell } = CONFIG.products[key], { kilos: [from, to] } = CONFIG.fishing.fish[key];
  const habit = isUnlocked(state, "products", key) ? fishHabit(key) : `🔒 nível ${requiredLevel("products", key)}`;
  if (!knowsFish(state, key)) {
    return `<li class="album-card unknown"><div class="album-water">${productPicture(key)}</div><b>${name}</b><small>${habit}</small><p>Ainda não pescado</p></li>`;
  }
  const record = state.lake.records[key], stars = fishStars(key, record);
  return `<li class="album-card"><div class="album-water">${productPicture(key)}</div><b>${name}</b><small>${habit} · ${COIN} ${sell}</small>
    <span class="album-stars" role="img" aria-label="${starsText(stars)} de ${STARS}">${"<i class=\"won\">★</i>".repeat(stars)}${"<i>★</i>".repeat(STARS - stars)}</span>
    <p>Seu maior: <strong>${kilosText(record)}</strong><small>De ${kilosText(from)} a ${kilosText(to)}</small></p></li>`;
}

/**
 * Álbum de peixes: os que a pessoa já pescou, com o maior de cada um, e a sombra dos que faltam.
 * Abre pelos botões com data-fish-album, no lago e no Armazém.
 */
export function createFishAlbum({ getState }) {
  const dialog = document.querySelector("#fishAlbum");
  const buttons = document.querySelectorAll("[data-fish-album]"), list = dialog.querySelector("ul"), note = dialog.querySelector("p");

  function open() {
    if (dialog.open) return;
    const state = getState(), known = knownFish(state).length, total = FISH_KEYS.length;
    note.textContent = known === total
      ? "Álbum completo! Agora tente as três estrelas de cada peixe."
      : `${known} de ${total} descobertos. Quanto maior o peixe, mais estrelas.`;
    list.innerHTML = FISH_KEYS.map(key => fishCard(state, key)).join("");
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  buttons.forEach(button => button.addEventListener("click", open));
  dialog.querySelector("button").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });

  return {
    /** Quantos já foram descobertos, nos botões que abrem o álbum. */
    update(state) {
      const count = `${knownFish(state).length}/${FISH_KEYS.length}`;
      buttons.forEach(button => { button.querySelector("[data-album-count]").textContent = count; });
    }
  };
}
