// Pedidos dos vizinhos: três comuns, que se renovam em minutos, e um especial por dia.
import { CONFIG } from "../config.js";
import { isDry } from "../game/animals.js";
import { addXp } from "./economy.js";
import { isUnlocked } from "./levels.js";

/** Tudo o que pode ser pedido, pela chave usada em state.inventory. */
export const GOODS = {
  ...CONFIG.crops,
  milk: { name: "Leite", emoji: "🥛", sell: CONFIG.milkSell },
  ...CONFIG.products
};

const pick = list => list[Math.floor(Math.random() * list.length)];
const stock = (state, key) => Math.max(0, Math.floor(Number(state.inventory[key]) || 0));
const today = () => new Date().toLocaleDateString("sv"); // AAAA-MM-DD, no fuso do aparelho

/** Os vizinhos só pedem o que a fazenda consegue produzir. */
export function canProduce(state, key) {
  if (CONFIG.crops[key]) return !CONFIG.crops[key].trader && isUnlocked(state, "crops", key);
  if (key === "milk") return stock(state, key) > 0 || state.animals.some(animal => animal.type === "cow" && !isDry(animal));
  if (CONFIG.products[key]?.golden) return false; // rara demais para alguém encomendar
  // Cogumelo achado depois da chuva não garante outro: sem porco, só o que já está guardado.
  if (key === "mushroom") return stock(state, key) > 0 || state.animals.some(animal => animal.type === "pig");
  // Ovo, mel e os próximos produtos: depois da primeira vez que passaram pelo Armazém.
  return Object.hasOwn(state.inventory, key);
}

/** Plantas demoradas são pedidas em menor quantidade. */
function mostWanted(key) {
  if (CONFIG.fishing.fish[key]) return 3;
  const seconds = CONFIG.crops[key]?.seconds;
  if (!seconds) return 5;
  return seconds <= 120 ? 10 : seconds <= 900 ? 6 : 3;
}

export const isOrder = slot => !!slot?.wants;
const activeOrders = state => [...state.orders, state.dailyOrder].filter(isOrder);

function createOrder(state, daily = false) {
  const { reward, dailyReward, xpRate } = CONFIG.orders;
  // O especial pede só plantas: ele não pode ser dispensado, então precisa ser sempre possível.
  const target = (50 + state.level * 30) * (0.7 + Math.random() * 0.6) * (daily ? 1.6 : 1);
  // Uma planta cara demais para o nível (de quem já a usava antes dos níveis) daria vários níveis de uma vez.
  const options = Object.keys(GOODS).filter(key => canProduce(state, key) && (!daily || CONFIG.crops[key]) && GOODS[key].sell <= target);
  const kinds = Math.min(options.length, daily ? 3 : pick([1, 2, 2, 3]));
  const wants = {};
  let value = 0;
  for (let i = 0; i < kinds; i++) {
    const [key] = options.splice(Math.floor(Math.random() * options.length), 1);
    const amount = Math.max(1, Math.min(mostWanted(key), Math.round(target / kinds / GOODS[key].sell)));
    wants[key] = amount;
    value += amount * GOODS[key].sell;
  }
  const busy = new Set(activeOrders(state).map(order => order.who));
  return {
    who: pick(Object.keys(CONFIG.neighbors).filter(key => !busy.has(key))),
    wants,
    coins: Math.ceil(value * (daily ? dailyReward : reward) / 5) * 5,
    xp: Math.max(5, Math.round(value * xpRate * (daily ? 2 : 1)))
  };
}

const validOrder = order => isOrder(order) && Object.hasOwn(CONFIG.neighbors, order.who) &&
  Object.keys(order.wants).every(key => Object.hasOwn(GOODS, key));

/** Confere os pedidos salvos. Cada lugar guarda um pedido ou `{ nextAt }`, a hora do próximo. */
export function prepareOrders(state) {
  const saved = Array.isArray(state.orders) ? state.orders : [];
  state.orders = Array.from({ length: CONFIG.orders.slots }, (_, i) =>
    validOrder(saved[i]) || Number.isFinite(saved[i]?.nextAt) ? saved[i] : { nextAt: 0 });
  if (!validOrder(state.dailyOrder) && !state.dailyOrder?.doneOn) state.dailyOrder = null;
  refreshOrders(state);
}

/** Traz os pedidos que já chegaram. */
export function refreshOrders(state) {
  const now = Date.now(), longest = CONFIG.orders.dismissedAfter * 1000;
  state.orders.forEach((slot, i) => {
    // Uma espera maior que a máxima só acontece se o relógio do aparelho voltou no tempo.
    if (!isOrder(slot) && (now >= slot.nextAt || slot.nextAt - now > longest)) state.orders[i] = createOrder(state);
  });
  // O especial espera até ser entregue; o próximo chega no outro dia.
  if (!isOrder(state.dailyOrder) && state.dailyOrder?.doneOn !== today()) state.dailyOrder = createOrder(state, true);
}

/** slot: posição em state.orders, ou "daily". */
const orderAt = (state, slot) => slot === "daily" ? state.dailyOrder : state.orders[slot];
export const orderWants = (state, order) => Object.entries(order.wants)
  .map(([key, amount]) => ({ key, amount, have: Math.min(amount, stock(state, key)) }));
export const orderReady = (state, order) => isOrder(order) && orderWants(state, order).every(({ amount, have }) => have >= amount);
export const readyCount = state => activeOrders(state).filter(order => orderReady(state, order)).length;

/** O que o vizinho paga: com um cavalo para levar as entregas, um pouco mais. */
export function orderPay(state, order) {
  const bonus = Math.max(0, ...state.animals.map(({ type }) => CONFIG.animals[type].orderBonus || 0));
  return Math.round(order.coins * (1 + bonus));
}

/** Entrega e devolve o pedido, com o que foi pago em `coins`, ou null se faltar alguma coisa. */
export function deliverOrder(state, slot) {
  const order = orderAt(state, slot);
  if (!orderReady(state, order)) return null;
  for (const [key, amount] of Object.entries(order.wants)) state.inventory[key] = stock(state, key) - amount;
  if (slot === "daily") state.dailyOrder = { doneOn: today() };
  else state.orders[slot] = { nextAt: Date.now() + CONFIG.orders.nextAfter * 1000 };
  const coins = orderPay(state, order);
  state.coins += coins;
  addXp(state, order.xp);
  return { ...order, coins };
}

export function dismissOrder(state, slot) {
  if (slot === "daily" || !isOrder(state.orders[slot])) return false;
  state.orders[slot] = { nextAt: Date.now() + CONFIG.orders.dismissedAfter * 1000 };
  return true;
}

/** Quanto de cada produto os pedidos abertos somam. */
export function neededForOrders(state) {
  const needed = {};
  for (const order of activeOrders(state)) {
    for (const [key, amount] of Object.entries(order.wants)) needed[key] = (needed[key] || 0) + amount;
  }
  return needed;
}
