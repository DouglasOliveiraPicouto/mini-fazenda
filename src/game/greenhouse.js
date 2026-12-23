// Estufa: canteiros próprios, dentro dela, onde a planta cresce mais rápido, não murcha e fica
// longe dos bichos. Cada canteiro guarda só a planta e a hora em que ela fica pronta, então tudo
// cresce também com o jogo fechado. Valores em CONFIG.items.greenhouse.
import { CONFIG } from "../config.js";
import { addXp, buySeed } from "../systems/economy.js";

export const isGreenhouse = item => !!CONFIG.items[item?.type]?.beds;
/** Segundos que a planta leva na estufa. */
export const bedSeconds = (item, crop) => Math.ceil(CONFIG.crops[crop].seconds * CONFIG.items[item.type].growth);

/** Descarta do progresso salvo o que não corresponde a uma planta. */
export function cleanBeds(item) {
  item.beds = (Array.isArray(item.beds) ? item.beds : [])
    .filter(bed => Object.hasOwn(CONFIG.crops, bed?.crop) && Number.isFinite(bed.readyAt))
    .slice(0, CONFIG.items[item.type].beds);
}

export const bedsReady = (item, now = Date.now()) => (item.beds || []).filter(bed => bed.readyAt <= now);
export const isPlanted = item => !!item.beds?.length;
export const freeBeds = item => CONFIG.items[item.type].beds - item.beds.length;
/** Quantas sementes dá para plantar agora, com as guardadas e as que as moedas compram. */
export const canSow = (state, item, crop) =>
  Math.min(freeBeds(item), (state.seeds[crop] || 0) + Math.floor(state.coins / CONFIG.crops[crop].price));

/** Planta até `wanted` sementes; as que faltam são compradas na hora. Devolve quantas entraram. */
export function sowBeds(state, item, crop, wanted = 1, now = Date.now()) {
  const amount = Math.min(wanted, canSow(state, item, crop)), missing = amount - (state.seeds[crop] || 0);
  if (amount < 1) return 0;
  if (missing > 0) buySeed(state, { ...CONFIG.crops[crop], key: crop }, missing);
  state.seeds[crop] -= amount;
  for (let i = 0; i < amount; i++) item.beds.push({ crop, readyAt: now + bedSeconds(item, crop) * 1000 });
  return amount;
}

/** Leva o que ficou pronto para o Armazém. Devolve a quantidade de cada planta e a experiência. */
export function reapBeds(state, item, now = Date.now()) {
  const ready = bedsReady(item, now), crops = {};
  let xp = 0;
  for (const { crop } of ready) {
    crops[crop] = (crops[crop] || 0) + 1;
    state.inventory[crop] = (state.inventory[crop] || 0) + 1;
    xp += CONFIG.crops[crop].xp;
  }
  item.beds = item.beds.filter(bed => !ready.includes(bed));
  if (xp) addXp(state, xp);
  return { crops, xp };
}
