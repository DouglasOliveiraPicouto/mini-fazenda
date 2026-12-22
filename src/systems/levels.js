// O que cada nível libera. Tudo vem dos campos `level` do config.js: um item novo com
// `name` e `level`, em qualquer grupo, aparece aqui sem mudar este arquivo.
import { CONFIG } from "../config.js";

export const requiredLevel = (group, key) => CONFIG[group]?.[key]?.level || 1;

/** Liberado pelo nível, ou porque a fazenda já usava isto antes de existirem níveis. */
export const isUnlocked = (state, group, key) =>
  state.level >= requiredLevel(group, key) || !!state.unlocked?.includes(`${group}.${key}`);

/** [{ group, key, entry }] que têm um nível próprio, do menor para o maior. */
const leveled = Object.entries(CONFIG)
  .flatMap(([group, entries]) => Object.entries(entries || {})
    .filter(([, entry]) => entry?.name && entry.level > 1)
    .map(([key, entry]) => ({ group, key, entry })))
  .sort((a, b) => a.entry.level - b.entry.level);

export const unlockedAt = level => leveled.filter(({ entry }) => entry.level === level);
export const unlockLevels = [...new Set(leveled.map(({ entry }) => entry.level))];

/**
 * Fazendas de antes dos níveis continuam com tudo o que já tinham ou já usaram, mesmo que
 * o nível delas ainda não libere: sementes, colheitas, itens, animais e equipamentos.
 */
export function prepareLevels(state) {
  if (Array.isArray(state.unlocked)) return;
  const used = new Set();
  const add = (group, keys) => keys.forEach(key => used.add(`${group}.${key}`));
  add("crops", Object.keys(state.seeds || {}));
  add("crops", Object.keys(state.inventory || {}));
  add("crops", (state.plots || []).map(plot => plot.crop));
  add("items", (state.items || []).map(item => item.type));
  add("items", Object.keys(state.itemStock || {}));
  add("animals", (state.animals || []).map(animal => animal.type));
  if (state.dog) used.add("animals.dog");
  if (state.dairyCooler) used.add("equipment.cooler");
  state.unlocked = leveled
    .filter(({ entry }) => entry.level > state.level)
    .map(({ group, key }) => `${group}.${key}`)
    .filter(id => used.has(id));
}
