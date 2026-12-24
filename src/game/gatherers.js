// Máquinas que coletam sozinhas dos animais: ordenhadeira de cabras, casa de tosquia e coletor de cogumelos.
//
// Valores em CONFIG.items (`gathers`). Como o resfriador das vacas, cada uma serve para todos os
// animais do tipo dela, em qualquer lugar da fazenda, e a pessoa recolhe tudo de uma vez.
//   item.kept: quantos produtos esperam na máquina (o espaço dela está em src/systems/storage.js)
//   item.running: já fez a primeira coleta neste lugar
import { CONFIG } from "../config.js";
import { makeSeconds } from "./items.js";
import { eatFromSilo } from "./silo.js";
import { cleanTier, roomOf } from "../systems/storage.js";

export const isGatherer = item => !!CONFIG.items[item?.type]?.gathers;
const animalsOf = (state, item) => state.animals.filter(({ type }) => type === CONFIG.items[item.type].gathers);
export const gathererFull = item => item.kept >= roomOf(item);
/** A máquina que cuida deste animal, ou undefined. */
export const gathererFor = (state, animal) => state.items.find(item => isGatherer(item) && CONFIG.items[item.type].gathers === animal.type);

/** Confere o progresso salvo. */
export function cleanGatherer(item) {
  cleanTier(item);
  item.kept = Math.max(0, Math.min(roomOf(item), Math.floor(item.kept) || 0));
}

/** Leva para as máquinas o que os animais produziram, também com o jogo fechado. Devolve quantos entraram. */
export function runGatherers(state, now = Date.now()) {
  let total = 0;
  for (const item of state.items.filter(isGatherer)) {
    const { gathers } = CONFIG.items[item.type], capacity = roomOf(item), { max, product } = CONFIG.animals[gathers].makes;
    // Sem a máquina, ou com ela cheia, cada animal para ao juntar o máximo dele. Com ela, não para.
    const waited = !item.running || gathererFull(item);
    let taken = 0;
    for (const animal of animalsOf(state, item)) {
      const step = makeSeconds(animal) * 1000;
      if (waited) animal.since = Math.max(animal.since, now - max * step);
      const amount = Math.max(0, Math.min(capacity - item.kept - taken, Math.floor((now - animal.since) / step)));
      animal.since += amount * step;
      taken += amount;
    }
    item.running = true;
    if (!taken) continue;
    // Com ração no silo cada um vem em dobro, até encher a máquina.
    const added = taken + eatFromSilo(state, product, Math.min(taken, capacity - item.kept - taken));
    item.kept += added;
    total += added;
  }
  return total;
}

/** Leva o que está guardado para o Armazém. Devolve a quantidade. */
export function emptyGatherer(state, item) {
  const { product } = CONFIG.animals[CONFIG.items[item.type].gathers].makes, amount = item.kept;
  item.kept = 0;
  state.inventory[product] = (state.inventory[product] || 0) + amount;
  return amount;
}

/** Segundos até o próximo produto chegar, ou null sem nenhum animal do tipo. */
export function nextGathered(state, item, now = Date.now()) {
  const waits = animalsOf(state, item).map(animal => makeSeconds(animal) - (now - animal.since) / 1000);
  return waits.length ? Math.max(1, Math.min(...waits)) : null;
}

/** Tempos de antes de 24/12/2026, para as fazendas que ainda não guardam os delas. */
const OLD_TIMES = { sheep: 180, goat: 300, pig: 240 };
/**
 * Quando o tempo de um animal muda no config.js, o que ele já tinha pronto e a parte já andada
 * do próximo continuam valendo. `state.makeTimes` guarda os tempos em uso.
 */
export function retimeAnimals(state, now = Date.now()) {
  const known = state.makeTimes && typeof state.makeTimes === "object" ? state.makeTimes : OLD_TIMES;
  for (const animal of state.animals) {
    const makes = CONFIG.animals[animal.type].makes, before = known[animal.type];
    if (!makes || !(before > 0) || before === makes.seconds || !Number.isFinite(animal.since)) continue;
    const made = Math.min(makes.max, madeBefore(animal, before, now));
    animal.since = now - made * makeSeconds(animal) * 1000;
  }
  state.makeTimes = Object.fromEntries(Object.entries(CONFIG.animals).filter(([, { makes }]) => makes).map(([type, { makes }]) => [type, makes.seconds]));
}
/** Quantos produtos, com a parte do próximo, no tempo antigo. */
const madeBefore = (animal, seconds, now) => Math.max(0, (now - animal.since) / (seconds * (animal.pace || 1) * 1000));
