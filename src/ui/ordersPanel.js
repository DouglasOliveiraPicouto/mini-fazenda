import { CONFIG } from "../config.js";
import { formatTime, LEVEL_COINS, xpToNext } from "../systems/economy.js";
import { unlockedAt, unlockLevels } from "../systems/levels.js";
import { GOODS, orderPay, orderReady, orderWants, readyCount } from "../systems/orders.js";
import { COIN } from "./coin.js";
import { productPicture } from "./productPicture.js";

const unlockNames = level => unlockedAt(level)
  .map(({ entry }) => entry.emoji ? `${entry.emoji} ${entry.name}` : entry.name).join(", ");

function orderCard(state, slot, order) {
  const daily = slot === "daily";
  if (!order?.wants) {
    return daily
      ? `<div class="order-card daily waiting"><span class="order-face" aria-hidden="true">⭐</span>Pedido especial entregue! Amanhã tem outro.</div>`
      : `<div class="order-card waiting"><span class="order-face" aria-hidden="true">⏳</span>Próximo pedido em ${formatTime((order.nextAt - Date.now()) / 1000)}</div>`;
  }
  const { name, emoji, text } = CONFIG.neighbors[order.who];
  const ready = orderReady(state, order), pay = orderPay(state, order);
  const wants = orderWants(state, order).map(({ key, amount, have }) =>
    `<span class="order-want ${have >= amount ? "ok" : ""}">${CONFIG.products[key] ? productPicture(key) : GOODS[key].emoji} ${GOODS[key].name} ${have}/${amount}${have >= amount ? " ✓" : ""}</span>`).join("");
  return `<div class="order-card ${daily ? "daily" : ""} ${ready ? "ready" : ""}">
    <div class="order-head"><span class="order-face" aria-hidden="true">${emoji}</span><div><b>${name}${daily ? `<span class="order-tag">Especial do dia</span>` : ""}</b><small>${text}</small></div>${daily ? "" : `<button type="button" class="order-dismiss" data-dismiss="${slot}" aria-label="Dispensar o pedido de ${name}">✕</button>`}</div>
    <div class="order-wants">${wants}</div>
    <div class="order-foot"><span class="order-pay">${COIN} ${pay}${pay > order.coins ? ` <span role="img" aria-label="com o cavalo">🐴</span>` : ""} · ⭐ ${order.xp} XP</span><button type="button" class="primary" data-deliver="${slot}" ${ready ? "" : "disabled"}>Entregar</button></div>
  </div>`;
}

/** Só troca o que mudou: a contagem de um pedido não atrapalha o toque nos outros. */
function setHtml(element, html) {
  if (element.shownHtml === html) return;
  element.shownHtml = html;
  element.innerHTML = html;
}

export function createOrdersPanel(state, { deliver, dismiss }) {
  const list = document.querySelector("#orderList"), badge = document.querySelector("#ordersBadge");
  const next = document.querySelector("#levelNext"), levels = document.querySelector("#levelList");
  const levelUp = document.querySelector("#levelUp");
  const slots = ["daily", ...state.orders.keys()].map(slot => ({ slot, element: list.appendChild(document.createElement("div")) }));
  let shownLevel = state.level, hideTimer;

  const slotOf = value => value === "daily" ? value : Number(value);
  list.addEventListener("click", event => {
    const button = event.target instanceof Element ? event.target.closest("button") : null;
    if (button?.dataset.deliver) deliver(slotOf(button.dataset.deliver));
    else if (button?.dataset.dismiss) dismiss(slotOf(button.dataset.dismiss));
  });
  const hideLevelUp = () => { levelUp.hidden = true; };
  levelUp.addEventListener("click", hideLevelUp);

  /** Aviso que some sozinho, para não interromper a colheita. */
  function celebrate(from, to) {
    const names = [];
    for (let level = from + 1; level <= to; level++) if (unlockNames(level)) names.push(unlockNames(level));
    levelUp.innerHTML = `<strong>🎉 Nível ${to}!</strong>${names.length ? `Você liberou: ${names.join(", ")}.` : "Sua fazenda está crescendo!"}<em>+${(to - from) * LEVEL_COINS} ${COIN} de presente</em>`;
    levelUp.hidden = false;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hideLevelUp, 6000);
  }

  return {
    update(state) {
      for (const { slot, element } of slots) setHtml(element, orderCard(state, slot, slot === "daily" ? state.dailyOrder : state.orders[slot]));
      const ready = readyCount(state);
      badge.hidden = !ready;
      badge.textContent = ready || "";
      const upcoming = unlockLevels.find(level => level > state.level);
      setHtml(next, `<b>⭐ Nível ${state.level} · faltam ${xpToNext(state.level) - state.xp} XP para o ${state.level + 1}</b>${upcoming ? `O nível ${upcoming} libera: ${unlockNames(upcoming)}.` : "Você já liberou tudo!"}`);
      setHtml(levels, unlockLevels.map(level => `<li class="${level <= state.level ? "done" : ""}"><b>Nível ${level}</b><span>${unlockNames(level)}${level <= state.level ? " ✓" : ""}</span></li>`).join(""));
      if (state.level > shownLevel) celebrate(shownLevel, state.level);
      shownLevel = state.level;
    },
    /** Fazenda recomeçada. */
    restart(state) { shownLevel = state.level; hideLevelUp(); }
  };
}
