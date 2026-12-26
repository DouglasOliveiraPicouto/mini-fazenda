import { xpToNext } from "../systems/economy.js";
import { renderShop } from "./shop.js";
import { renderWarehouse } from "./warehouse.js";

export function renderUI(state, handlers) {
  document.querySelector("#coins").textContent=state.coins.toLocaleString("pt-BR");
  document.querySelector("#level").textContent=state.level;
  const xpGoal=xpToNext(state.level);
  document.querySelector("#xpText").textContent=`${state.xp} / ${xpGoal}`;
  document.querySelector("#xpBar").style.width=`${Math.min(100,state.xp/xpGoal*100)}%`;
  renderShop(state,handlers);
  renderWarehouse(state,handlers);
}
