// Banca de feira: a pessoa deixa produtos do Armazém à venda e eles saem aos poucos, também com
// o jogo fechado, por mais do que o Armazém paga. Valores em CONFIG.items, no campo `stall`.
//   item.lots: um por caixote, { key, amount, since } ou null
//     amount: quantos foram postos e ainda não tiveram o dinheiro recolhido
//     since: hora em que a venda do primeiro deles começou
// O que já saiu é calculado pela hora: nada precisa ser gravado enquanto a banca vende.
import { CONFIG } from "../config.js";
import { GOODS } from "../systems/orders.js";

const stallOf = item => CONFIG.items[item?.type]?.stall;
export const isStall = item => !!stallOf(item);

/** Quanto a banca paga por unidade: mais que o Armazém, e menos que um pedido. */
export const stallPrice = (item, key) => Math.ceil(GOODS[key].sell * stallOf(item).reward);
/** Segundos para sair uma unidade. O que é mais caro demora mais a achar comprador. */
export const stallSeconds = (item, key) => Math.round(stallOf(item).seconds + GOODS[key].sell * stallOf(item).perCoin);

/** Descarta do progresso salvo o que não corresponde a um produto à venda. */
export function cleanStall(item, now = Date.now()) {
  const saved = Array.isArray(item.lots) ? item.lots : [], used = new Set();
  item.lots = Array.from({ length: stallOf(item).slots }, (_, i) => {
    const { key, amount, since } = saved[i] || {};
    if (typeof key !== "string" || !Object.hasOwn(GOODS, key) || used.has(key) || !Number.isSafeInteger(amount) || amount < 1 || !Number.isFinite(since)) return null;
    used.add(key);
    // Uma hora no futuro só acontece se o relógio do aparelho voltou no tempo.
    return { key, amount, since: Math.min(since, now) };
  });
}

const stepOf = (item, lot) => stallSeconds(item, lot.key) * 1000;
/** Quantas unidades do caixote já saíram. */
export const lotSold = (item, lot, now = Date.now()) => Math.max(0, Math.min(lot.amount, Math.floor((now - lot.since) / stepOf(item, lot))));
export const lotCoins = (item, lot, now = Date.now()) => lotSold(item, lot, now) * stallPrice(item, lot.key);
/** Segundos até sair a última. */
export const lotLeft = (item, lot, now = Date.now()) => Math.max(0, (lot.since + lot.amount * stepOf(item, lot) - now) / 1000);
/** De 0 a 1, quanto falta para a próxima sair. */
export const lotProgress = (item, lot, now = Date.now()) => Math.max(0, Math.min(1, (now - lot.since) / stepOf(item, lot) - lotSold(item, lot, now)));

const lotsOf = item => (item.lots || []).filter(Boolean);
export const stallSold = (item, now = Date.now()) => lotsOf(item).reduce((sum, lot) => sum + lotSold(item, lot, now), 0);
export const stallCoins = (item, now = Date.now()) => lotsOf(item).reduce((sum, lot) => sum + lotCoins(item, lot, now), 0);
/** Quantos produtos ainda esperam comprador. */
export const stallWaiting = (item, now = Date.now()) => lotsOf(item).reduce((sum, lot) => sum + lot.amount - lotSold(item, lot, now), 0);
export const stallEmpty = item => !lotsOf(item).length;

/** Quantas unidades do Armazém cabem agora na banca. Cada produto ocupa um caixote só. */
export function canStock(state, item, key, now = Date.now()) {
  const lot = lotsOf(item).find(each => each.key === key);
  if (!lot && !item.lots.includes(null)) return 0;
  const waiting = lot ? lot.amount - lotSold(item, lot, now) : 0;
  return Math.max(0, Math.min(Math.floor(Number(state.inventory[key]) || 0), stallOf(item).lot - waiting));
}

/** Leva do Armazém para a banca. Devolve quantas foram. */
export function stockStall(state, item, key, wanted = 1, now = Date.now()) {
  const amount = Math.min(wanted, canStock(state, item, key, now));
  if (amount < 1) return 0;
  state.inventory[key] -= amount;
  const lot = lotsOf(item).find(each => each.key === key);
  if (!lot) { item.lots[item.lots.indexOf(null)] = { key, amount, since: now }; return amount; }
  // Com tudo vendido, o caixote estava parado: a venda recomeça agora.
  if (lotSold(item, lot, now) === lot.amount) lot.since = now - lot.amount * stepOf(item, lot);
  lot.amount += amount;
  return amount;
}

/** Recolhe o dinheiro do que saiu. Devolve [{ key, amount, coins }]. */
export function takeSales(state, item, now = Date.now(), lots = lotsOf(item)) {
  const sales = [];
  for (const lot of lots) {
    const amount = lotSold(item, lot, now), coins = lotCoins(item, lot, now);
    if (!amount) continue;
    sales.push({ key: lot.key, amount, coins });
    state.coins += coins;
    lot.amount -= amount;
    lot.since += amount * stepOf(item, lot);
    if (!lot.amount) item.lots[item.lots.indexOf(lot)] = null;
  }
  return sales;
}

/** Tira um produto da banca: o que não saiu volta para o Armazém. Devolve { key, back, sales }, ou null. */
export function clearLot(state, item, slot, now = Date.now()) {
  const lot = item.lots[slot];
  if (!lot) return null;
  const { key } = lot, sales = takeSales(state, item, now, [lot]), back = item.lots[slot]?.amount || 0;
  state.inventory[key] = (state.inventory[key] || 0) + back;
  item.lots[slot] = null;
  return { key, back, sales };
}
