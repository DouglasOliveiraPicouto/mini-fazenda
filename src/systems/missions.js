// Missões do dia: três por dia, uma da plantação, uma dos animais, do lago ou da fábrica, e uma
// dos negócios. Todas são sorteadas entre o que a fazenda já consegue fazer.
//
// Ficam em `state`, com o prêmio combinado na hora do sorteio. O que foi cumprido e não recebido
// é pago quando chegam as do outro dia. Sem internet a data não pode ser conferida: valem as
// de um dia, e as próximas esperam a conexão, como no presente diário (dailyGift.js).
import { CONFIG } from "../config.js";
import { isFactory } from "../game/factory.js";
import { hensIn, isCoop } from "../game/coop.js";
import { growthLeft, isTree } from "../game/trees.js";
import { isDry } from "../game/animals.js";
import { isBuilt } from "../game/buildings.js";
import { today } from "./clock.js";
import { addXp } from "./economy.js";
import { isUnlocked } from "./levels.js";
import { countMedals } from "./medals.js";
import { canProduce, GOODS, isOrder } from "./orders.js";

const { coins: COINS, xp: XP, bonus: BONUS } = CONFIG.missions;
const whole = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp = (value, least, most) => Math.max(least, Math.min(most, Math.round(value)));
/** De 10 em diante, um número redondo. */
const tidy = value => value < 10 ? value : Math.round(value / 5) * 5;

/* ---------- o que pode ser pedido ---------- */
/** Plantas demoradas são pedidas em menor quantidade, e nada pede muitas voltas da plantação. */
function cropGoal(state, { seconds }) {
  const [rounds, most] = seconds <= 60 ? [2.5, 40] : seconds <= 240 ? [1.5, 30] : seconds <= 1800 ? [1, 20] : [0.5, 10];
  return tidy(clamp(state.plots.length * rounds, 3, most));
}
function fieldOptions(state) {
  // Uma semente cara demais para as moedas de agora travaria a missão. Entre as que sobram, as mais novas.
  const crops = Object.entries(CONFIG.crops)
    .filter(([key, { price, trader }]) => !trader && isUnlocked(state, "crops", key) && (price <= 15 || price * 4 <= state.coins)).slice(-5);
  return [
    ...crops.map(([key, crop]) => ({ kind: "harvest", key, goal: cropGoal(state, crop) })),
    { kind: "plant", goal: tidy(clamp(state.plots.length * 1.5, 5, 40)) }
  ];
}
function careOptions(state) {
  const options = [{ kind: "fish", goal: 4 }, { kind: "fish", key: "tilapia", goal: 2 }];
  const cows = state.animals.filter(animal => animal.type === "cow" && !isDry(animal)).length;
  if (cows) options.push({ kind: "milk", goal: tidy(clamp(cows * 5, 5, 30)) });
  // O que os outros animais, as colmeias, o galinheiro e as árvores adultas juntam de uma vez.
  const holds = {};
  for (const thing of [...state.animals, ...state.items]) {
    const makes = (CONFIG.items[thing.type] || CONFIG.animals[thing.type]).makes;
    if (!makes || (isCoop(thing) && !hensIn(thing)) || (isTree(thing) && growthLeft(thing))) continue;
    holds[makes.product] = (holds[makes.product] || 0) + makes.max;
  }
  for (const [key, amount] of Object.entries(holds)) options.push({ kind: "collect", key, goal: tidy(clamp(amount, 3, 15)) });
  for (const { at, needs, makes, seconds } of Object.values(CONFIG.recipes)) {
    const open = state.items.some(item => item.type === at && isFactory(item) && isBuilt(item));
    if (open && Object.keys(needs).every(key => canProduce(state, key))) options.push({ kind: "make", key: makes, goal: seconds <= 120 ? 3 : 2 });
  }
  return options;
}
function tradeOptions(state) {
  const options = [{ kind: "order", goal: 3 }, { kind: "sell", goal: Math.round((100 + state.level * 40) / 50) * 50 }];
  if (isOrder(state.dailyOrder)) options.push({ kind: "special", goal: 1 });
  return options;
}
const GROUPS = [fieldOptions, careOptions, tradeOptions];

/* ---------- as três do dia ---------- */
const same = (a, b) => a.kind === b.kind && a.key === b.key;
function createMissions(state, before = []) {
  const prize = ({ base, perLevel }) => base + perLevel * state.level;
  return GROUPS.map(optionsFor => {
    const options = optionsFor(state), fresh = options.filter(option => !before.some(old => same(old, option)));
    return { ...pick(fresh.length ? fresh : options), count: 0, coins: prize(COINS), xp: prize(XP) };
  });
}
const KINDS = ["harvest", "plant", "fish", "milk", "collect", "make", "order", "sell", "special"];
const NEED_KEY = { harvest: CONFIG.crops, collect: CONFIG.products, make: CONFIG.products };
const validMission = mission => KINDS.includes(mission?.kind) && whole(mission.goal) && whole(mission.coins) && whole(mission.xp) &&
  (mission.key === undefined ? !NEED_KEY[mission.kind] : typeof mission.key === "string" && Object.hasOwn(NEED_KEY[mission.kind] || GOODS, mission.key));

/**
 * state.missions
 *   list: [{ kind, key, goal, count, coins, xp, paid, told }]   bonusPaid: recebeu o das três
 *   day: dia delas (veja clock.js)   checked: esse dia foi conferido com a hora do site
 */
export function prepareMissions(state) {
  const { list, day, checked, bonusPaid } = state.missions || {};
  const good = Array.isArray(list) && list.length === GROUPS.length && list.every(validMission);
  state.missions = good
    ? { list: list.map(mission => ({ ...mission, count: Math.min(mission.goal, whole(mission.count)) })), day: whole(day), checked: checked !== false, bonusPaid: !!bonusPaid }
    : { list: [], day: 0, checked: true, bonusPaid: false };
}

/** Traz as do dia. Devolve o que as de ontem ainda tinham a pagar, { coins, xp }, ou null. */
export function refreshMissions(state) {
  const now = today(), { missions } = state;
  if (now.verified && !missions.checked) {
    // O relógio podia estar adiantado quando elas chegaram.
    missions.day = Math.min(missions.day, now.day);
    missions.checked = true;
  }
  if (missions.list.length && (now.day <= missions.day || !missions.checked)) return null;
  let late = null;
  for (const slot of readyMissions(state)) {
    const { coins, xp } = takeMission(state, slot);
    late = { coins: (late?.coins || 0) + coins, xp: (late?.xp || 0) + xp };
  }
  state.missions = { list: createMissions(state, missions.list), day: now.day, checked: now.verified, bonusPaid: false };
  return late;
}
/** As próximas estão esperando a internet para chegar. */
export const missionsWaiting = state => { const now = today(); return !now.verified && !state.missions.checked && now.day > state.missions.day; };

/** Conta o que a pessoa fez. */
export function countMissions(state, kind, key, amount) {
  for (const mission of state.missions.list) {
    if (mission.kind === kind && (mission.key === undefined || mission.key === key)) mission.count = Math.min(mission.goal, mission.count + amount);
  }
}

export const missionDone = mission => mission.count >= mission.goal;
export const missionsDone = state => state.missions.list.filter(missionDone).length;
/** O prêmio de cumprir as três. */
export function bonusPrize(state) {
  const [{ coins, xp }] = state.missions.list;
  return { coins: coins * BONUS, xp: xp * BONUS };
}
const allDone = state => state.missions.list.length > 0 && state.missions.list.every(missionDone);
export const bonusReady = state => allDone(state) && !state.missions.bonusPaid;
/** O que espera ser recebido: posições na lista e, por último, "bonus". */
export const readyMissions = state => [
  ...state.missions.list.flatMap((mission, i) => missionDone(mission) && !mission.paid ? [i] : []),
  ...(bonusReady(state) ? ["bonus"] : [])
];

/** slot: posição na lista ou "bonus". Entrega o prêmio e devolve { coins, xp }, ou null. */
export function takeMission(state, slot) {
  if (!readyMissions(state).includes(slot)) return null;
  let prize;
  if (slot === "bonus") { prize = bonusPrize(state); state.missions.bonusPaid = true; }
  else {
    const mission = state.missions.list[slot];
    prize = { coins: mission.coins, xp: mission.xp };
    mission.paid = true;
    countMedals(state, "mission", undefined, 1);
  }
  state.coins += prize.coins;
  addXp(state, prize.xp);
  return prize;
}

/** Missões cumpridas que ainda não tiveram o aviso. */
export const missionNews = state => state.missions.list.filter(mission => missionDone(mission) && !mission.told && !mission.paid);
