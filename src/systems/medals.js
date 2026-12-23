// Medalhas: feitos que se somam enquanto a fazenda existe, em bronze, prata e ouro.
//
// Nomes, metas e prêmios ficam em CONFIG.medals. Aqui está o que cada uma conta: o que a pessoa
// faz (EVENTS) ou como a fazenda está (MEASURES). Fazendas de antes das medalhas já ganham pelo
// que se vê nelas; o que só se conta fazendo começa do zero.
import { CONFIG } from "../config.js";
import { isBuilding } from "../game/buildings.js";
import { hensIn, isCoop } from "../game/coop.js";
import { addXp } from "./economy.js";

export const MEDALS = Object.keys(CONFIG.medals);
export const TIERS = ["bronze", "prata", "ouro"];
const PRIZES = CONFIG.medalPrizes;
const whole = value => Number.isSafeInteger(value) && value > 0 ? value : 0;

/** O que soma em cada medalha, entre os feitos que src/main.js conta (`did`). */
const EVENTS = {
  harvest: kind => kind === "harvest",
  order: kind => kind === "order",
  mission: kind => kind === "mission",
  fish: kind => kind === "fish",
  pirarucu: (kind, key) => kind === "fish" && key === "pirarucu",
  milk: kind => kind === "milk",
  calf: kind => kind === "born",
  fruit: (kind, key) => kind === "collect" && CONFIG.products[key].fruit !== undefined,
  make: kind => kind === "make",
  sell: kind => kind === "sell",
  shoo: kind => kind === "shoo",
  friend: kind => kind === "friend"
};
/** O que se vê na fazenda. Vale o maior número a que ela já chegou: vender um animal não tira nada. */
const MEASURES = {
  gift: state => state.dailyGift.count,
  fishKinds: state => Object.keys(state.lake.records).length,
  pirarucu: state => state.lake.records.pirarucu ? 1 : 0,
  animals: state => state.animals.length + ["dog", "cat"].filter(pet => state[pet]).length +
    state.items.filter(isCoop).reduce((sum, coop) => sum + hensIn(coop), 0),
  build: state => state.items.filter(isBuilding).reduce((sum, item) => sum + (item.stage || 0), 0),
  land: state => state.landExpansions,
  level: state => state.level
};

/**
 * state.medals, tudo pela chave da medalha
 *   counts: quanto já foi feito   taken: quantas das três já foram recebidas
 *   told: quantas já tiveram o aviso
 */
export function prepareMedals(state) {
  const saved = state.medals && typeof state.medals === "object" ? state.medals : {};
  const clean = (name, most = Infinity) => Object.fromEntries(MEDALS.map(id => [id, Math.min(most, whole(saved[name]?.[id]))]).filter(([, value]) => value));
  state.medals = { counts: clean("counts"), taken: clean("taken", TIERS.length), told: clean("told", TIERS.length) };
  measureMedals(state);
}
/** Confere o que se vê na fazenda agora. */
export function measureMedals(state) {
  const { counts } = state.medals;
  for (const [id, measure] of Object.entries(MEASURES)) {
    const value = whole(measure(state));
    if (value > medalCount(state, id)) counts[id] = value;
  }
}
export function countMedals(state, kind, key, amount) {
  for (const [id, counts] of Object.entries(EVENTS)) if (counts(kind, key)) state.medals.counts[id] = medalCount(state, id) + amount;
}

export const medalCount = (state, id) => state.medals.counts[id] || 0;
/** Quantas das três a pessoa já alcançou, e quantas já recebeu. */
export const medalTier = (state, id) => CONFIG.medals[id].goals.filter(goal => medalCount(state, id) >= goal).length;
export const medalTaken = (state, id) => state.medals.taken[id] || 0;
export const medalReady = (state, id) => medalTier(state, id) > medalTaken(state, id);
export const readyMedals = state => MEDALS.filter(id => medalReady(state, id));

/** O que uma medalha paga agora: a soma das alcançadas e ainda não recebidas. */
export function medalPrize(state, id) {
  const won = PRIZES.slice(medalTaken(state, id), medalTier(state, id));
  return { coins: won.reduce((sum, { coins }) => sum + coins, 0), xp: won.reduce((sum, { xp }) => sum + xp, 0) };
}
/** Entrega o prêmio e devolve { coins, xp, tier }, ou null se não há nenhum esperando. */
export function takeMedal(state, id) {
  if (!Object.hasOwn(CONFIG.medals, id) || !medalReady(state, id)) return null;
  const prize = medalPrize(state, id), tier = medalTier(state, id);
  state.medals.taken[id] = tier;
  state.coins += prize.coins;
  addXp(state, prize.xp);
  return { ...prize, tier };
}

/** Medalhas alcançadas que ainda não foram avisadas: [{ id, tier }]. */
export function medalNews(state) {
  return MEDALS.map(id => ({ id, tier: medalTier(state, id) }))
    .filter(({ id, tier }) => tier > Math.max(state.medals.told[id] || 0, medalTaken(state, id)));
}
export function tellMedals(state, news) { for (const { id, tier } of news) state.medals.told[id] = tier; }
