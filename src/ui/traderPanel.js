import { formatTime } from "../systems/economy.js";
import { nextTrader, traderGoods } from "../systems/trader.js";
import { COIN } from "./coin.js";
import { decorPicture } from "./decorPicture.js";

const MANY = 5; // sementes por toque no botão maior

/** Carroça do vendedor viajante. Usa o visual da janela da fábrica. */
export function createTraderPanel(root, { onBuy, onClose }) {
  const find = name => root.querySelector(`[data-trader="${name}"]`);
  const status = find("status"), goods = find("goods"), note = find("note");
  find("close").addEventListener("click", onClose);
  goods.addEventListener("click", event => {
    const button = event.target instanceof Element ? event.target.closest("button[data-buy]") : null;
    if (button) onBuy(button.dataset.buy, Number(button.dataset.amount));
  });

  function card(state, { group, key, entry, left }) {
    const { name, price, emoji, seconds, sell, text } = entry, seed = group === "crops", own = seed && state.seeds[key] || 0;
    const many = left > 1 ? Math.min(MANY, left) : MANY;
    const buy = (amount, label) => `<button type="button" data-buy="${key}" data-amount="${amount}" aria-label="Comprar ${seed ? `${amount} de ` : ""}${name} por ${price * amount} moedas"${left < amount || state.coins < price * amount ? " disabled" : ""}>${label}</button>`;
    return `<div class="recipe"><span class="${seed ? "recipe-emoji" : "trader-art"}" aria-hidden="true">${seed ? emoji : decorPicture(key)}</span><b>${name}</b>
      <small>${seed ? `Cresce em ${formatTime(seconds).replace(" ", "\u00a0")}<br>Vende por ${sell}` : text}</small>
      <small class="stall-note">${left ? seed ? `Restam ${left}${own ? ` · tem\u00a0${own}` : ""}` : "Só 1 nesta visita" : "Acabou"}</small>
      <span class="recipe-buttons${seed ? "" : " one"}">${buy(1, `${COIN} ${price}`)}${seed ? buy(many, `+${many}`) : ""}</span></div>`;
  }

  return {
    get open() { return !root.hidden; },
    show() { goods.scrollTop = 0; root.hidden = false; },
    hide() { root.hidden = true; },
    update(state) {
      status.textContent = `Vai embora em ${formatTime(Math.max(1, (state.trader.until - Date.now()) / 1000))}`;
      const { when, from, to } = nextTrader(state);
      note.textContent = `Nada disto tem na Loja. Ele volta ${when}, das ${from}h às ${to}h, e às vezes depois da chuva.`;
      // Só troca o que mudou, para não perder um toque nem o foco.
      const html = traderGoods(state).map(good => card(state, good)).join("");
      if (goods.shownHtml === html) return;
      const { buy, amount } = goods.contains(document.activeElement) ? document.activeElement.dataset : {};
      goods.innerHTML = goods.shownHtml = html;
      if (buy) goods.querySelector(`[data-buy="${buy}"][data-amount="${amount}"]`)?.focus({ preventScroll: true });
    }
  };
}
