// Silo: guarda ração para todos os animais. Com ela, leite, lã, cogumelos e ovos de pata vêm em dobro.
// Valores em CONFIG.items.silo; o cocho, só das vacas, fica em src/game/items.js.
import { CONFIG } from "../config.js";
import { isBuilt } from "./buildings.js";

export const isSilo = item => item?.type === "silo";
const working = state => (state.items || []).filter(item => isSilo(item) && isBuilt(item) && item.feed > 0);

/** Confere o progresso salvo. */
export function cleanSilo(item) {
  item.feed = Math.max(0, Math.min(CONFIG.items.silo.capacity, Math.floor(item.feed) || 0));
}

/** Quantas plantas cabem agora, até `step` por vez. */
export function siloRoom(state, item, crop) {
  const { feed, capacity, step } = CONFIG.items.silo;
  return Math.max(0, Math.min(step, state.inventory[crop] || 0, Math.floor((capacity - item.feed) / feed[crop])));
}
/** Guarda a colheita como ração. Devolve quantas plantas usou. */
export function fillSilo(state, item, crop) {
  const amount = siloRoom(state, item, crop);
  if (!amount) return 0;
  state.inventory[crop] -= amount;
  item.feed += amount * CONFIG.items.silo.feed[crop];
  return amount;
}

/** Cada produto (os de `rations`) recolhido com ração rende mais um. Devolve os extras. */
export function eatFromSilo(state, product, amount) {
  const each = CONFIG.items.silo.rations[product];
  if (!each) return 0;
  let extra = 0;
  for (const item of working(state)) {
    const fed = Math.min(amount - extra, Math.floor(item.feed / each));
    item.feed -= fed * each;
    extra += fed;
  }
  return extra;
}
