// Espaço do resfriador e das máquinas de coleta, que cresce por níveis (CONFIG.storage).
//   store.tier: nível do espaço, a partir de 0. Sem ele, vale o primeiro.
import { CONFIG } from "../config.js";

/** Confere o progresso salvo. */
export function cleanTier(store) {
  const tier = Math.max(0, Math.min(CONFIG.storage.length - 1, Math.floor(store.tier) || 0));
  if (tier) store.tier = tier; else delete store.tier;
}
/** Quantos produtos cabem. */
export const roomOf = store => CONFIG.storage[store.tier || 0].size;
/** O próximo nível, { size, price }, ou null no último. */
export const nextRoom = store => CONFIG.storage[(store.tier || 0) + 1] || null;

/** Compra o próximo nível. Devolve quanto passou a caber, ou 0 se não deu. */
export function growRoom(state, store) {
  const next = nextRoom(store);
  if (!next || state.coins < next.price) return 0;
  state.coins -= next.price;
  store.tier = (store.tier || 0) + 1;
  return next.size;
}
