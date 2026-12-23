// Cogumelos que nascem na beira da mata depois da chuva de verdade, da cidade ou do jogo,
// também com o jogo fechado. Aqui ficam só as regras; o desenho está em src/game/afterRain.js.
import { CONFIG } from "../config.js";
import { addXp } from "./economy.js";
import { isWatering, lastRainEnd } from "./weather.js";

const { product, amount, most, rest, last, xp } = CONFIG.finds;
/**
 * Lugares, na frente das árvores do fundo e fora do terreno, onde nada da fazenda chega.
 * Como as árvores fixas, contam do canto de trás e não mudam quando o terreno cresce.
 */
export const FIND_SPOTS = [
  { col: 0.45, row: -1.1 }, { col: 1.5, row: -1.4 }, { col: 2.65, row: -1.05 }, { col: 3.8, row: -1.4 }, { col: 5, row: -1.1 },
  { col: 6.05, row: -1.4 }, { col: -0.95, row: -0.95 }, { col: -1.35, row: 0.1 }, { col: -1.1, row: 1.1 }
];
export const FIND_LOOKS = 3;

/** state.finds: { rainAt: última chuva vista, checked: chuvas até aqui já contaram, at: quando nasceram, spots: [{ spot, look }] } */
export function prepareFinds(state, now = Date.now()) {
  const saved = state.finds && typeof state.finds === "object" ? state.finds : {};
  // Relógio do aparelho que voltou no tempo: nada fica marcado no futuro.
  const time = value => Number.isFinite(value) ? Math.min(value, now) : 0;
  const spots = (Array.isArray(saved.spots) ? saved.spots : [])
    .filter((find, i, all) => FIND_SPOTS[find?.spot] && all.findIndex(other => other?.spot === find.spot) === i)
    .map(({ spot, look }) => ({ spot, look: Math.abs(Math.floor(Number(look) || 0)) % FIND_LOOKS }));
  state.finds = { rainAt: time(saved.rainAt), checked: time(saved.checked), at: time(saved.at), spots };
}

/** ready: false deixa a chuva passar sem trazer nada, como nos primeiros passos. Devolve quantos nasceram agora. */
export function followFinds(state, ready = true, now = Date.now()) {
  const { finds } = state;
  if (finds.checked > now || finds.at > now || finds.rainAt > now) prepareFinds(state, now);
  if (finds.spots.length && now - finds.at > last * 1000) state.finds.spots = [];
  if (isWatering(now)) { state.finds.rainAt = now; return 0; }
  const end = Math.max(state.finds.rainAt, lastRainEnd(now));
  if (end <= state.finds.checked || now - end > last * 1000) return 0;
  state.finds.checked = now;
  if (!ready || now - state.finds.at < rest * 1000) return 0;
  return growFinds(state, now);
}

export function growFinds(state, now = Date.now()) {
  const { spots } = state.finds, free = FIND_SPOTS.map((_, spot) => spot).filter(spot => !spots.some(find => find.spot === spot));
  const [from, to] = amount, wanted = Math.min(from + Math.floor(Math.random() * (to - from + 1)), most - spots.length);
  for (let i = 0; i < wanted; i++) {
    const [spot] = free.splice(Math.floor(Math.random() * free.length), 1);
    spots.push({ spot, look: Math.floor(Math.random() * FIND_LOOKS) });
  }
  state.finds.at = now;
  return Math.max(0, wanted);
}

export const findThere = (state, spot) => state.finds.spots.some(find => find.spot === spot);
/** Guarda no Armazém o que está neste lugar. Devolve { product, xp }, ou null se já não há nada. */
export function takeFind(state, spot) {
  if (!findThere(state, spot)) return null;
  state.finds.spots = state.finds.spots.filter(find => find.spot !== spot);
  state.inventory[product] = (state.inventory[product] || 0) + 1;
  addXp(state, xp);
  return { product, xp };
}
