import { CONFIG } from "../config.js";

export function buySeed(state, crop, quantity = 1) {
  if (crop.trader) return false; // só o vendedor viajante vende (src/systems/trader.js)
  const cost = crop.price * quantity;
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.seeds[crop.key] = (state.seeds[crop.key] || 0) + quantity;
  return true;
}
/** Quantas sementes dá para plantar agora: as guardadas e as que as moedas compram na Loja. */
export function seedSupply(state, key) {
  const { price, trader } = CONFIG.crops[key];
  return (state.seeds[key] || 0) + (trader ? 0 : Math.floor(state.coins / price));
}
/** Experiência para passar do nível atual para o próximo. */
export const xpToNext = level => level * 50;
export const LEVEL_COINS = 25;

export function addXp(state, amount) {
  state.xp += amount;
  while (state.xp >= xpToNext(state.level)) {
    state.xp -= xpToNext(state.level);
    state.level += 1;
    state.coins += LEVEL_COINS;
  }
}

/** Tempo desta plantação. `plot.seconds` só existe quando havia um poço perto ao plantar. */
export const plotSeconds = plot => plot.seconds || CONFIG.crops[plot.crop].seconds;
export const plotAge = plot => (Date.now() - plot.plantedAt) / 1000;
/** Passou do prazo de colher (src/systems/wither.js). */
export const plotWithered = plot => !!plot.crop && !!plot.withered;
export const plotReady = plot => !!plot.crop && !plot.withered && plotAge(plot) >= plotSeconds(plot);
/** Deixa o canteiro vazio. Tudo o que é da planta, e não da terra, sai aqui. */
export function clearPlot(plot) {
  plot.crop = null; plot.plantedAt = null;
  delete plot.seconds; delete plot.withered; delete plot.id; delete plot.golden; delete plot.rained;
}

/** 45 → "45s", 240 → "4 min", 5400 → "1h 30min" */
export function formatTime(seconds) {
  if (seconds < 60) return `${Math.max(1, Math.ceil(seconds))}s`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  if (minutes >= 24 * 60) {
    const hours = Math.ceil(minutes / 60), days = Math.floor(hours / 24);
    return `${days} ${days === 1 ? "dia" : "dias"}${hours % 24 ? ` e ${hours % 24}h` : ""}`;
  }
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)}h${rest ? ` ${rest}min` : ""}`;
}
/** Preço do próximo terreno: 80 moedas a mais a cada compra. */
export function landPrice(state) {
  return 80 + Object.values(state.landExpansionsBySide || {}).reduce((sum, value) => sum + value, 0) * 80;
}
