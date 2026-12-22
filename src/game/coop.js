// Galinheiro: as galinhas são compradas uma a uma, e quanto mais galinhas, mais ovos.
import { CONFIG } from "../config.js";

const LEGACY_HENS = 2; // galinheiros de antes das galinhas: a mesma produção de ovos que tinham

export const isCoop = item => item?.type === "coop";
export const hensIn = item => item.hens || 0;
export const isScared = (item, now = Date.now()) => !!item.scare && now < item.scare.until;

/** Segundos para cada ovo, ou Infinity sem galinhas. */
export const eggSeconds = item => hensIn(item) ? CONFIG.items.coop.makes.seconds / hensIn(item) : Infinity;

/** Tempo de produção acumulado, em ms. Com as galinhas assustadas, ele fica parado. */
export function layingTime(item, now = Date.now()) {
  const paused = item.scare ? Math.max(0, Math.min(now, item.scare.until) - item.scare.at) : 0;
  return Math.max(0, now - item.since - paused);
}

/** Recomeça a contagem com `time` ms já acumulados e, se for o caso, o susto pela frente. */
export function setLayingTime(item, time, now = Date.now()) {
  item.since = now - Math.ceil(time);
  if (item.scare) item.scare = isScared(item, now) ? { at: now, until: item.scare.until } : undefined;
  if (!item.scare) delete item.scare;
}

/** Muda o número de galinhas sem perder os ovos prontos nem o que já andou do próximo. */
function changeHens(item, hens, now = Date.now()) {
  const eggs = hensIn(item) ? layingTime(item, now) / (eggSeconds(item) * 1000) : 0;
  item.hens = hens;
  setLayingTime(item, Math.min(eggs, CONFIG.items.coop.makes.max) * eggSeconds(item) * 1000 || 0, now);
}

export const freePerches = item => CONFIG.items.coop.hens - hensIn(item);

/** Põe até `amount` galinhas no galinheiro. Devolve quantas couberam. */
export function addHens(item, amount) {
  const added = Math.min(amount, freePerches(item));
  if (added > 0) changeHens(item, hensIn(item) + added);
  return added;
}

export function scareHens(item, seconds, now = Date.now()) {
  setLayingTime(item, layingTime(item, now), now);
  item.scare = { at: now, until: now + seconds * 1000 };
}

/** O lobo leva uma, mas nunca a última. */
export function loseHen(item) {
  if (hensIn(item) < 2) return false;
  changeHens(item, hensIn(item) - 1);
  return true;
}

/** Quem já tinha galinheiro ganha as galinhas que mantêm a produção; os guardados também. */
export function prepareCoops(state) {
  if (!Number.isFinite(state.spareHens)) state.spareHens = LEGACY_HENS * (state.itemStock.coop || 0);
  // Quem já usava o galinheiro antes de existirem níveis também pode comprar galinhas.
  if (state.unlocked?.includes("items.coop") && !state.unlocked.includes("animals.hen")) state.unlocked.push("animals.hen");
  for (const item of state.items.filter(isCoop)) {
    if (!Number.isFinite(item.hens)) item.hens = LEGACY_HENS;
    if (item.scare && !Number.isFinite(item.scare.until)) delete item.scare;
  }
}
