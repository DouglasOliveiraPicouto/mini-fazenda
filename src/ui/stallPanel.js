import { CONFIG } from "../config.js";
import { canStock, lotCoins, lotLeft, lotProgress, lotSold, stallCoins, stallEmpty, stallPrice, stallWaiting } from "../game/stall.js";
import { formatTime } from "../systems/economy.js";
import { GOODS, neededForOrders } from "../systems/orders.js";
import { COIN } from "./coin.js";
import { productPicture } from "./productPicture.js";

const picture = key => CONFIG.products[key] ? productPicture(key) : GOODS[key].emoji;
const number = value => value.toLocaleString("pt-BR");

/** Janela da banca: os caixotes em cima e, embaixo, o que há no Armazém para pôr à venda. */
export function createStallPanel(root, { onStock, onClear, onCollect, onMove, onStore, onClose }) {
  const find = name => root.querySelector(`[data-stall="${name}"]`);
  const status = find("status"), lots = find("lots"), goods = find("goods"), collect = find("collect"), store = find("store");
  collect.addEventListener("click", onCollect);
  find("move").addEventListener("click", onMove);
  store.addEventListener("click", onStore);
  find("close").addEventListener("click", onClose);
  const pressed = (event, name) => event.target instanceof Element ? event.target.closest(`button[data-${name}]`) : null;
  lots.addEventListener("click", event => {
    const button = pressed(event, "slot");
    if (button) onClear(Number(button.dataset.slot));
  });
  goods.addEventListener("click", event => {
    const button = pressed(event, "stock");
    if (button) onStock(button.dataset.stock, button.dataset.amount === "max" ? Infinity : 1);
  });
  // A janela é atualizada a cada segundo: só troca o que mudou, para não perder um toque nem o foco.
  function fill(element, html) {
    if (element.stallHtml === html) return;
    const { stock, amount } = element.contains(document.activeElement) ? document.activeElement.dataset : {};
    element.innerHTML = element.stallHtml = html;
    if (stock) element.querySelector(`[data-stock="${stock}"]${amount ? `[data-amount="${amount}"]` : ":not([data-amount])"}`)?.focus({ preventScroll: true });
  }

  /** Um botão fixo para cada caixote; só o que está dentro dele muda. */
  function showLot(button, item, lot, now) {
    const sold = lot ? lotSold(item, lot, now) : 0, waiting = lot ? lot.amount - sold : 0;
    button.className = `stall-lot ${lot ? waiting ? "selling" : "sold" : ""}`;
    button.disabled = !lot;
    button.style.setProperty("--done", `${lot && waiting ? Math.round(lotProgress(item, lot, now) * 100) : 0}%`);
    const { name } = lot ? GOODS[lot.key] : {}, coins = lot ? lotCoins(item, lot, now) : 0;
    button.setAttribute("aria-label", !lot ? "Caixote livre" : waiting
      ? `${name}: ${waiting} à venda, acaba em ${formatTime(lotLeft(item, lot, now))}. ${sold} vendidos por ${coins} moedas. Toque para tirar da banca`
      : `${name}: tudo vendido por ${coins} moedas. Toque para receber`);
    fill(button, !lot ? `<small>Livre</small>` : `<span aria-hidden="true">${picture(lot.key)}</span><b>${waiting ? `${waiting} à venda` : "Vendido!"}</b>` +
      `<small>${coins ? `${COIN} ${number(coins)}` : `⏳ ${formatTime(lotLeft(item, lot, now))}`}</small>`);
  }
  function goodsCard(state, item, key, needed, now) {
    const { name } = GOODS[key], have = Math.floor(state.inventory[key]), possible = canStock(state, item, key, now);
    return `<div class="recipe"><span class="stall-art" aria-hidden="true">${picture(key)}</span><b>${name}</b>
      <small>${COIN} ${number(stallPrice(item, key))} cada</small><small>Tem ${have}</small>${needed[key] ? `<small class="stall-note">📋 ${needed[key]} em pedidos</small>` : ""}
      <span class="recipe-buttons"><button type="button" data-stock="${key}" aria-label="Pôr 1 à venda: ${name}"${possible < 1 ? " disabled" : ""}>Pôr</button><button type="button" data-stock="${key}" data-amount="max" aria-label="Pôr ${possible} à venda: ${name}"${possible < 2 ? " disabled" : ""}>${possible > 1 ? `+${possible}` : "Máx."}</button></span></div>`;
  }

  return {
    get open() { return !root.hidden; },
    show(item) {
      lots.innerHTML = item.lots.map((_, slot) => `<li><button type="button" data-slot="${slot}"></button></li>`).join("");
      goods.scrollTop = 0;
      root.hidden = false;
    },
    hide() { root.hidden = true; },
    update(state, item) {
      const now = Date.now(), coins = stallCoins(item, now), waiting = stallWaiting(item, now);
      status.textContent = waiting ? "Vende também com o jogo fechado" : coins ? "Tudo vendido!" : "Escolha o que pôr à venda";
      [...lots.children].forEach((li, slot) => showLot(li.firstChild, item, item.lots[slot], now));
      const needed = neededForOrders(state), stock = Object.keys(GOODS).filter(key => state.inventory[key] >= 1);
      fill(goods, stock.length ? stock.map(key => goodsCard(state, item, key, needed, now)).join("")
        : `<p>O Armazém está vazio. Colha ou recolha alguma coisa para pôr à venda.</p>`);
      collect.hidden = !coins;
      fill(collect, `Receber ${COIN} ${number(coins)}`);
      store.hidden = !stallEmpty(item);
    }
  };
}
