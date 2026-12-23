// Boi, gestação e bezerros. Os tempos e a chance ficam em CONFIG.breeding.
//   vaca.pregnantUntil: hora do nascimento    vaca.restUntil: até quando ela não fica prenhe de novo
//   vaca.birthWaiting: passou da hora, mas não há espaço livre perto dela
//   bezerro.growsAt: hora em que ele vira vaca ou boi    raised: nasceu e cresceu na fazenda
import { CONFIG } from "../config.js";
import { animalCellFree, facesRight, tendingCell } from "./animals.js";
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
  const { gestation, growth } = CONFIG.breeding;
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
    if (animal.type === "calf") animal.growsAt ??= now + ms(growth);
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

/**
 * Faz andar as gestações e o crescimento, também do tempo com o jogo fechado.
 * Devolve as novidades, na ordem: { kind: "born" | "waiting" | "grown" | "pregnant", type }.
 */
export function followHerd(state, grid, { milkTime, now = Date.now(), random = Math.random }) {
  const { gestation, growth, femaleChance } = CONFIG.breeding, news = [];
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
    state.animals.push({ type: "calf", ...cell, growsAt: cow.restUntil });
    news.push({ kind: "born" });
  }
  for (const calf of state.animals.filter(animal => animal.type === "calf" && animal.growsAt <= now)) {
    delete calf.growsAt;
    calf.raised = true;
    calf.type = random() < femaleChance ? "cow" : "bull";
    if (calf.type === "cow") calf.milkReadyAt = now + milkTime;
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
  return news;
}

/** Quanto pagam por este animal. */
export function salePrice({ type, raised }) {
  const { sell, raisedSell } = CONFIG.animals[type];
  return raised && raisedSell || sell;
}

/** Balão sobre a vaca: corações quando ela fica prenhe, mamadeira se falta espaço para nascer. */
export function herdSign(animal, now = Date.now()) {
  if (animal.birthWaiting) return "🍼";
  return animal.pregnantUntil - ms(CONFIG.breeding.gestation) > now - 6000 ? "💕" : null;
}
