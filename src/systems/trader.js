// Vendedor viajante: quando ele vem, até quando fica e o que ainda tem para vender.
//
// Vem em dias certos da semana e, às vezes, logo depois de uma chuva. As sementes e os enfeites
// dele não estão na Loja: têm `trader` em src/config.js. O que sobrou de cada visita fica em
// `state`, então fechar e abrir o jogo não enche a carroça de novo.
import { CONFIG } from "../config.js";
import { today } from "./clock.js";
import { isUnlocked } from "./levels.js";
import { isWatering, rainBetween } from "./weather.js";

const { weekdays, from: FROM, to: TO, rain: RAIN, decors: DECORS } = CONFIG.visitors.trader;
const LONGEST = Math.max((TO - FROM) * 3600, RAIN.stay) * 1000;
const whole = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const GOODBYE = 6000; // depois de vender tudo, o tempo de acenar
const keysOf = group => Object.keys(CONFIG[group]).filter(key => CONFIG[group][key].trader);
const SEEDS = keysOf("crops"), ORNAMENTS = keysOf("items");

/**
 * state.trader
 *   day: dia da última visita (veja clock.js)   until: hora em que ele vai embora
 *   left: { chave: quanto resta }               met: a pessoa já abriu a carroça nesta visita
 *   sold: vendeu tudo; até o próximo dia marcado, não vem nem depois da chuva
 */
export function prepareTrader(state) {
  const { day, until, left, met, sold } = state.trader || {};
  // Visita maior que as de hoje: é de quando ele ficava o dia todo. Não vale, e ele pode vir na hora certa.
  const old = whole(until) - Date.now() > LONGEST;
  state.trader = {
    day: old ? 0 : whole(day), until: old ? 0 : whole(until), met: met === true, sold: sold === true,
    left: Object.fromEntries([...SEEDS, ...ORNAMENTS].filter(key => Number.isSafeInteger(left?.[key]) && left[key] >= 0).map(key => [key, left[key]]))
  };
}

export const traderHere = (state, now = Date.now()) =>
  state.trader.until > now && state.trader.until - now <= LONGEST && isUnlocked(state, "visitors", "trader");

/** 0 é domingo. O dia 0 da contagem foi uma quinta-feira. */
const weekday = day => (day + 4) % 7;
/** Sorteio fixo de cada dia, de 0 a 1. */
function luck(day) {
  const t = Math.imul(day ^ 0x3c6ef3, 0x9e3779b1);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
}
const hourOf = (at, hour) => new Date(at).setHours(hour, 0, 0, 0);

/** Começa uma visita. Os enfeites se revezam: quem perdeu um encontra de novo em outra. */
export function welcomeTrader(state, day, until) {
  const first = day % ORNAMENTS.length;
  const decors = Array.from({ length: DECORS }, (_, i) => ORNAMENTS[(first + i) % ORNAMENTS.length]);
  state.trader = {
    day, until, met: false, sold: false,
    left: Object.fromEntries([...SEEDS.map(key => [key, CONFIG.crops[key].trader]), ...decors.map(key => [key, CONFIG.items[key].trader])])
  };
}

/** Traz o vendedor quando é a hora. Devolve true se ele acabou de chegar. */
export function followTrader(state, now = Date.now()) {
  if (!isUnlocked(state, "visitors", "trader")) return false;
  const { at, day } = today();
  // Um relógio que estava adiantado não segura as próximas visitas, só a de hoje.
  const last = state.trader.day = Math.min(state.trader.day, day);
  if (weekdays.includes(weekday(day))) {
    const leaves = hourOf(at, TO);
    if (last === day || at < hourOf(at, FROM) || at >= leaves) return false;
    welcomeTrader(state, day, now + leaves - at);
    return true;
  }
  if (state.trader.sold || traderHere(state, now) || day - last < RAIN.gap || luck(day) >= RAIN.chance) return false;
  if (isWatering(now) || !rainBetween(now - RAIN.within * 1000, now)) return false;
  welcomeTrader(state, day, now + RAIN.stay * 1000);
  return true;
}

const NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
/** Próxima visita de hora marcada: { when: "hoje", "amanhã" ou o dia da semana, from, to }. */
export function nextTrader(state) {
  const { at, day } = today();
  let ahead = state.trader.day === day || at >= hourOf(at, TO) ? 1 : 0;
  while (!weekdays.includes(weekday(day + ahead))) ahead++;
  return { when: ["hoje", "amanhã"][ahead] || NAMES[weekday(day + ahead)], from: FROM, to: TO };
}

/** O que há na carroça: [{ group, key, entry, left }], as sementes primeiro. */
export const traderGoods = state => [["crops", SEEDS], ["items", ORNAMENTS]].flatMap(([group, keys]) =>
  keys.filter(key => key in state.trader.left).map(key => ({ group, key, entry: CONFIG[group][key], left: state.trader.left[key] })));

/** Compra até `wanted`. Devolve quantos vieram: menos, se falta estoque ou moeda. Quem leva o último faz ele se despedir. */
export function buyFromTrader(state, key, wanted = 1, now = Date.now()) {
  const good = traderHere(state, now) && traderGoods(state).find(entry => entry.key === key);
  if (!good) return 0;
  const amount = Math.min(wanted, good.left, Math.floor(state.coins / good.entry.price));
  if (amount < 1) return 0;
  state.coins -= amount * good.entry.price;
  state.trader.left[key] -= amount;
  const stock = good.group === "crops" ? state.seeds : state.itemStock;
  stock[key] = (stock[key] || 0) + amount;
  if (Object.values(state.trader.left).every(left => left === 0)) {
    state.trader.sold = true;
    state.trader.until = Math.min(state.trader.until, now + GOODBYE);
  }
  return amount;
}
