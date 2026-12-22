// O que o personagem veste e a cor de pele dele.
//
// As peças são compradas uma vez e servem para o fazendeiro e a fazendeira, cada um com o seu
// modelo. O que cada um está usando fica separado, para trocar de personagem sem perder o visual.
import { CONFIG } from "../config.js";
import { isUnlocked } from "./levels.js";

export const SLOTS = ["hat", "outfit", "boots"];
const isPiece = key => typeof key === "string" && Object.hasOwn(CONFIG.clothes, key);
/** A peça de sempre de cada lugar, a primeira grátis da lista. */
const START = Object.fromEntries(SLOTS.map(slot => [slot, Object.keys(CONFIG.clothes).find(key => CONFIG.clothes[key].slot === slot && !CONFIG.clothes[key].price)]));

export const piecesFor = slot => Object.keys(CONFIG.clothes).filter(key => CONFIG.clothes[key].slot === slot);
export const wearer = state => state.character || "man";

/** Confere o que veio guardado: peça ou cor desconhecida volta para a de sempre. */
export function prepareWardrobe(state) {
  const saved = state.wardrobe && typeof state.wardrobe === "object" ? state.wardrobe : {};
  const owned = [...new Set(Array.isArray(saved.owned) ? saved.owned : [])].filter(isPiece);
  state.wardrobe = { owned, looks: {} };
  for (const who of Object.keys(CONFIG.characters)) {
    const look = saved.looks?.[who] || {};
    const clean = { skin: typeof look.skin === "string" && Object.hasOwn(CONFIG.skins, look.skin) ? look.skin : "peach" };
    for (const slot of SLOTS) clean[slot] = isPiece(look[slot]) && CONFIG.clothes[look[slot]].slot === slot && owns(state, look[slot]) ? look[slot] : START[slot];
    state.wardrobe.looks[who] = clean;
  }
}

export const owns = (state, key) => !CONFIG.clothes[key].price || state.wardrobe.owned.includes(key);
export const lookOf = (state, who = wearer(state)) => state.wardrobe.looks[who];
export const isWearing = (state, key) => lookOf(state)[CONFIG.clothes[key].slot] === key;

export function wear(state, key) {
  if (!isPiece(key) || !owns(state, key)) return false;
  lookOf(state)[CONFIG.clothes[key].slot] = key;
  return true;
}
/** Compra e já veste. */
export function buyClothes(state, key) {
  if (!isPiece(key) || owns(state, key) || !isUnlocked(state, "clothes", key) || state.coins < CONFIG.clothes[key].price) return false;
  state.coins -= CONFIG.clothes[key].price;
  state.wardrobe.owned.push(key);
  return wear(state, key);
}
export function setSkin(state, key) {
  if (!Object.hasOwn(CONFIG.skins, key) || lookOf(state).skin === key) return false;
  lookOf(state).skin = key;
  return true;
}
