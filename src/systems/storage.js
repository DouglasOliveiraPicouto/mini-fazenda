// Espaço do resfriador e das máquinas de coleta, que cresce por níveis (CONFIG.storage).
// Para subir um nível, a pessoa cumpre as missões daquela máquina (CONFIG.storageTasks).
//   store.tier: nível do espaço, a partir de 0. Sem ele, vale o primeiro.
//   state.storageTasks: por máquina ("cooler" ou o tipo do item), { counts, told }: quanto já foi
//     feito de cada missão do nível atual e se o aviso já apareceu
import { CONFIG } from "../config.js";

const KEYS = Object.keys(CONFIG.storageTasks);
const whole = value => Number.isSafeInteger(value) && value > 0 ? value : 0;

/** Confere o progresso salvo. */
export function cleanTier(store) {
  const tier = Math.max(0, Math.min(CONFIG.storage.length - 1, Math.floor(store.tier) || 0));
  if (tier) store.tier = tier; else delete store.tier;
}
/** Quantos produtos cabem. */
export const roomOf = store => CONFIG.storage[store.tier || 0];
/** Quanto cabe no próximo nível, ou null no último. */
export const nextRoom = store => CONFIG.storage[(store.tier || 0) + 1] || null;

/** Confere as missões salvas. Antes de conferir as máquinas: aqui os níveis antigos são acertados. */
export function prepareStorage(state) {
  const saved = state.storageTasks && typeof state.storageTasks === "object" ? state.storageTasks : null;
  if (!saved) {
    // Quando o espaço custava moedas (v300 a v302), não havia o nível de 250: do quarto em diante, anda um.
    const move = tier => tier >= 4 ? tier + 1 : tier;
    for (const store of [state.dairyCooler, ...state.items]) if (store?.tier) store.tier = move(store.tier);
    for (const key of Object.keys(state.storedTiers || {})) state.storedTiers[key] = move(state.storedTiers[key]);
  }
  state.storageTasks = Object.fromEntries(KEYS.map(key => [key, {
    counts: CONFIG.storageTasks[key].map((_, i) => whole(saved?.[key]?.counts?.[i])), told: !!saved?.[key]?.told
  }]));
}

export const storeOf = (state, key) => (key === "cooler" ? state.dairyCooler : state.items.find(item => item.type === key)) || null;
/** As máquinas da fazenda que ainda podem crescer. */
export const growingStores = state => KEYS.filter(key => { const store = storeOf(state, key); return store && nextRoom(store); });
/** As missões do nível atual: [{ kind, key, goal, count }]. */
export function storageTasks(state, key) {
  const { tier = 0 } = storeOf(state, key), { counts } = state.storageTasks[key];
  return CONFIG.storageTasks[key].map(({ kind, key: product, goals }, i) => ({ kind, key: product, goal: goals[tier], count: Math.min(goals[tier], counts[i]) }));
}
const met = task => task.count >= task.goal;
export const tasksDone = (state, key) => storageTasks(state, key).filter(met).length;
/** Já cumpriu tudo e pode aumentar? */
export const storageReady = (state, key) => storageTasks(state, key).every(met);
export const readyStores = state => growingStores(state).filter(key => storageReady(state, key));

/** Conta o que a pessoa fez, para as máquinas que estão na fazenda. */
export function countStorage(state, kind, product, amount) {
  for (const key of growingStores(state)) {
    CONFIG.storageTasks[key].forEach((task, i) => {
      if (task.kind === kind && (task.key === undefined || task.key === product)) state.storageTasks[key].counts[i] += amount;
    });
  }
}

/** Sobe um nível e começa as missões do próximo. Devolve quanto passou a caber, ou 0 se falta missão. */
export function growRoom(state, key) {
  if (!readyStores(state).includes(key)) return 0;
  const store = storeOf(state, key);
  store.tier = (store.tier || 0) + 1;
  state.storageTasks[key] = { counts: CONFIG.storageTasks[key].map(() => 0), told: false };
  return roomOf(store);
}
/** Máquinas prontas para crescer que ainda não tiveram o aviso. */
export const storageNews = state => readyStores(state).filter(key => !state.storageTasks[key].told);
