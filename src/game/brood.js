// Patinhos: com um pato macho na fazenda, cada pata tem uma ninhada de tempos em tempos.
// Os tempos e os limites ficam em CONFIG.brood.
//   pata.hatchAt: hora em que a ninhada nasce    pata.broodRest: até quando ela não tem outra
//   pata.ducklings: quantos patinhos a seguem    pata.fledgeAt: hora em que eles viram adultos
//   pata.fledgeWaiting: passou da hora, mas não há espaço livre na fazenda
// Os patinhos ficam na mãe, sem ocupar espaço; só ao crescer viram animais em state.animals.
import { CONFIG } from "../config.js";
import { animalCellFree } from "./animals.js";

const ms = seconds => seconds * 1000;
const TIMES = { hatchAt: "hatch", fledgeAt: "growth", broodRest: "rest" };
export const isDuck = animal => animal?.type === "duck" || animal?.type === "drake";
export const ducklingsOf = animal => animal.type === "duck" && animal.ducklings || 0;

/** Confere o que foi salvo, na própria fazenda ou na de um amigo. */
export function prepareBroods(state, now = Date.now()) {
  for (const animal of state.animals.filter(isDuck)) {
    // Um prazo maior que o máximo só acontece se o relógio do aparelho voltou no tempo.
    for (const [key, time] of Object.entries(TIMES)) {
      if (!(key in animal)) continue;
      if (Number.isFinite(animal[key])) animal[key] = Math.min(animal[key], now + ms(CONFIG.brood[time]));
      else delete animal[key];
    }
    if (!("ducklings" in animal)) continue;
    animal.ducklings = Math.max(0, Math.min(CONFIG.brood.size, Math.floor(Number(animal.ducklings)) || 0));
    if (animal.ducklings) animal.fledgeAt ??= now + ms(CONFIG.brood.growth);
    else delete animal.ducklings;
  }
}

/** Espaço livre mais perto da mãe, de preferência sem tampar um canteiro, ou null. */
function cellNear(state, grid, mother) {
  let best = null, least = Infinity;
  for (let row = -grid.top; row < grid.rows - grid.top; row++) for (let col = -grid.left; col < grid.cols - grid.left; col++) {
    if (!animalCellFree(state, grid, col, row)) continue;
    if (state.player && Math.round(state.player.col) === col && Math.round(state.player.row) === row) continue;
    const hides = state.plots.filter(plot => col - plot.col >= 0 && col - plot.col <= 1 && row - plot.row >= 0 && row - plot.row <= 1).length;
    const far = Math.hypot(col - mother.col, row - mother.row) + hides * 2;
    if (far < least) { least = far; best = { col, row }; }
  }
  return best;
}

/**
 * Faz andar as ninhadas, também do tempo com o jogo fechado. Devolve as novidades, na ordem:
 * { kind: "laid" | "hatched" | "grown" | "waiting", mother, animal? }.
 */
export function followBroods(state, grid, { now = Date.now(), random = Math.random } = {}) {
  const { hatch, size, growth, rest, maleChance, most } = CONFIG.brood, news = [];
  const ducks = state.animals.filter(isDuck);
  if (!ducks.length) return news;
  for (const mother of ducks) {
    if (mother.hatchAt <= now) {
      mother.ducklings = size;
      mother.fledgeAt = mother.hatchAt + ms(growth);
      delete mother.hatchAt;
      news.push({ kind: "hatched", mother });
    }
    if (!mother.ducklings || !(mother.fledgeAt <= now)) continue;
    while (mother.ducklings) {
      const cell = cellNear(state, grid, mother);
      if (!cell) break;
      const animal = { type: random() < maleChance ? "drake" : "duck", ...cell };
      if (animal.type === "duck") animal.since = now;
      state.animals.push(animal);
      mother.ducklings--;
      news.push({ kind: "grown", mother, animal });
    }
    if (mother.ducklings) {
      if (!mother.fledgeWaiting) news.push({ kind: "waiting", mother });
      mother.fledgeWaiting = true;
      continue;
    }
    for (const key of ["ducklings", "fledgeAt", "fledgeWaiting"]) delete mother[key];
    mother.broodRest = now + ms(rest);
  }
  const all = state.animals.filter(isDuck);
  if (!all.some(({ type }) => type === "drake")) return news;
  // O lago tem um limite: contam os adultos, os patinhos e os que vão nascer.
  let count = all.reduce((sum, duck) => sum + 1 + (duck.ducklings || 0) + (duck.hatchAt ? size : 0), 0);
  for (const mother of all) {
    if (mother.type !== "duck" || mother.hatchAt || mother.ducklings || mother.broodRest > now || count + size > most) continue;
    delete mother.broodRest;
    mother.hatchAt = now + ms(hatch);
    count += size;
    news.push({ kind: "laid", mother });
  }
  return news;
}
