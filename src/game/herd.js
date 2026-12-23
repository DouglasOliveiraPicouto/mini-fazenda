// Boi, gestação e bezerros. Os tempos e a chance ficam em CONFIG.breeding.
//   vaca.pregnantUntil: hora do nascimento    vaca.restUntil: até quando ela não fica prenhe de novo
//   vaca.birthWaiting: passou da hora, mas não há espaço livre perto dela
//   vaca.milkUntil: até quando ela dá leite; 0 é uma vaca que ainda não teve bezerro ou já secou
//   bezerro.growsAt: hora em que ele vira vaca ou boi    raised: nasceu e cresceu na fazenda
//   bezerro.bought: veio com a mãe da Loja, então não vale como criado na fazenda
import { CONFIG } from "../config.js";
import { animalCellFree, facesRight, findAnimalCell, isDry, milkWaiting, tendingCell } from "./animals.js";
import { separated } from "./fences.js";

const ms = seconds => seconds * 1000;
const cellOf = ({ col, row }) => ({ col: Math.round(col), row: Math.round(row) });
const steps = (a, b) => Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row));
const fencedOff = (state, a, b) => separated(state, a, b, state.fences || []);

/** Os dois estão juntos: em espaços vizinhos e sem cerca no meio. */
function together(state, one, other) {
  const a = cellOf(one), b = cellOf(other);
  return steps(a, b) <= CONFIG.breeding.reach && !fencedOff(state, a, b);
}

/** Confere o que foi salvo. */
export function prepareHerd(state, now = Date.now()) {
  const { gestation, growth, milkAfter, oldCowsMilk } = CONFIG.breeding;
  // Um prazo maior que o máximo só acontece se o relógio do aparelho voltou no tempo.
  const limit = (animal, key, seconds) => {
    if (!(key in animal)) return;
    if (Number.isFinite(animal[key])) animal[key] = Math.min(animal[key], now + ms(seconds));
    else delete animal[key];
  };
  for (const animal of state.animals) {
    limit(animal, "pregnantUntil", gestation);
    limit(animal, "restUntil", growth);
    limit(animal, "growsAt", growth);
    limit(animal, "milkUntil", Math.max(growth + milkAfter, oldCowsMilk));
    if (animal.type === "calf") animal.growsAt ??= now + ms(growth);
    // As vacas de antes da regra do bezerro continuam dando leite por um tempo.
    if (animal.type === "cow" && !("milkUntil" in animal)) {
      animal.milkUntil = now + ms(oldCowsMilk);
      state.milkNews = true;
    }
  }
}

/** Espaço livre para o bezerro, do mesmo lado da cerca em que está a mãe, ou null. */
function birthCell(state, grid, mother) {
  const home = cellOf(mother), tending = tendingCell({ ...home, right: facesRight(mother, state.animals.indexOf(mother)) });
  let best = null, bestScore = Infinity;
  for (let row = home.row - 2; row <= home.row + 2; row++) for (let col = home.col - 2; col <= home.col + 2; col++) {
    const cell = { col, row };
    if (!animalCellFree(state, grid, col, row) || fencedOff(state, home, cell)) continue;
    if (state.player && steps(cellOf(state.player), cell) === 0) continue;
    let score = Math.hypot(col - home.col, row - home.row);
    // Atrás da mãe ele ficaria escondido.
    if (col + row < home.col + home.row) score += 1.5;
    // Deixa livre o lugar de tirar o leite e, se der, não tampa os canteiros de trás.
    if (col === tending.col && row === tending.row) score += 3;
    score += (state.plots || []).filter(plot => col - plot.col >= 0 && col - plot.col <= 1 && row - plot.row >= 0 && row - plot.row <= 1).length;
    if (score < bestScore) { bestScore = score; best = cell; }
  }
  return best;
}

/** Mãe e bezerro comprados juntos. Devolve false, sem mudar nada, se não houver lugar para os dois. */
export function addCowWithCalf(state, grid, { milkTime, now = Date.now() }) {
  const { growth, milkAfter } = CONFIG.breeding, home = findAnimalCell(state, grid);
  if (!home) return false;
  const growsAt = now + ms(growth);
  const cow = { type: "cow", ...home, milkReadyAt: now + milkTime, milkUntil: growsAt + ms(milkAfter), restUntil: growsAt };
  state.animals.push(cow);
  const cell = birthCell(state, grid, cow) || findAnimalCell(state, grid);
  if (!cell) { state.animals.pop(); return false; }
  state.animals.push({ type: "calf", ...cell, growsAt, bought: true });
  return true;
}

/** A mãe deste bezerro: ela descansa até a hora em que ele cresce. */
export const motherOf = (state, calf) =>
  calf.type === "calf" && state.animals.find(animal => animal.type === "cow" && animal.restUntil === calf.growsAt) || null;

/** Sem o bezerro, a mãe logo para de dar leite. */
export function weanMother(state, calf, now = Date.now()) {
  const mother = motherOf(state, calf);
  if (mother) mother.milkUntil = Math.min(mother.milkUntil, now + ms(CONFIG.breeding.milkAfter));
}

/**
 * Faz andar as gestações e o crescimento, também do tempo com o jogo fechado.
 * Devolve as novidades, na ordem: { kind: "born" | "waiting" | "grown" | "pregnant" | "dry", type }.
 */
export function followHerd(state, grid, { milkTime, now = Date.now(), random = Math.random }) {
  const { gestation, growth, femaleChance, milkAfter } = CONFIG.breeding, news = [];
  for (const cow of state.animals.filter(animal => animal.type === "cow" && animal.pregnantUntil <= now)) {
    const cell = birthCell(state, grid, cow);
    if (!cell) {
      if (!cow.birthWaiting) news.push({ kind: "waiting" });
      cow.birthWaiting = true;
      continue;
    }
    const bornAt = cow.birthWaiting ? now : cow.pregnantUntil;
    delete cow.pregnantUntil;
    delete cow.birthWaiting;
    // Ela só fica prenhe de novo depois que este bezerro cresce.
    cow.restUntil = bornAt + ms(growth);
    // Quem estava seca volta a dar leite a partir de agora, sem perder o que ainda esperava.
    if (cow.milkUntil < bornAt) cow.milkReadyAt = bornAt - (milkWaiting(cow, milkTime, bornAt) - 1) * milkTime;
    cow.milkUntil = Math.max(cow.milkUntil, cow.restUntil + ms(milkAfter));
    state.animals.push({ type: "calf", ...cell, growsAt: cow.restUntil });
    news.push({ kind: "born" });
  }
  for (const calf of state.animals.filter(animal => animal.type === "calf" && animal.growsAt <= now)) {
    delete calf.growsAt;
    if (calf.bought) delete calf.bought;
    else calf.raised = true;
    calf.type = random() < femaleChance ? "cow" : "bull";
    if (calf.type === "cow") Object.assign(calf, { milkReadyAt: now + milkTime, milkUntil: 0 });
    news.push({ kind: "grown", type: calf.type });
  }
  const bulls = state.animals.filter(animal => animal.type === "bull");
  for (const cow of state.animals) {
    if (cow.type !== "cow" || cow.pregnantUntil || cow.restUntil > now) continue;
    delete cow.restUntil;
    if (!bulls.some(bull => together(state, bull, cow))) continue;
    cow.pregnantUntil = now + ms(gestation);
    news.push({ kind: "pregnant" });
  }
  // O aviso espera a pessoa recolher o último leite.
  for (const cow of state.animals) {
    if (cow.type !== "cow" || !cow.milkUntil || cow.milkUntil > now || !isDry(cow)) continue;
    cow.milkUntil = 0;
    news.push({ kind: "dry" });
  }
  return news;
}

/** Quanto pagam por este animal. */
export function salePrice({ type, raised }) {
  const { sell, raisedSell } = CONFIG.animals[type];
  return raised && raisedSell || sell;
}

/** Balão sobre a vaca: corações quando ela fica prenhe, mamadeira se falta espaço para nascer.
 * O mesmo coração aparece no ninho quando a pata vai ter uma ninhada (src/game/brood.js). */
export function herdSign(animal, now = Date.now()) {
  if (animal.birthWaiting) return "🍼";
  return animal.pregnantUntil - ms(CONFIG.breeding.gestation) > now - 6000 || animal.hatchAt - ms(CONFIG.brood.hatch) > now - 6000 ? "💕" : null;
}
