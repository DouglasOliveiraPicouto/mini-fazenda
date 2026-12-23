// Plantas douradas: raras, valem mais no Armazém e nascem mais quando chove.
//
// O sorteio acontece ao plantar e, uma vez só, na primeira chuva que a planta pega antes de ficar
// pronta. A colheita dourada é um produto à parte (`products`, em src/config.js), que fica no
// Armazém até a pessoa vender. Valores em CONFIG.golden.
//   plot.golden: esta planta é dourada   plot.rained: já teve o sorteio da chuva
import { CONFIG, goldenKey } from "../config.js";

const { chance, rainChance } = CONFIG.golden;
// Sorteada seca e depois de novo na chuva, a planta chega a `rainChance` no total.
const RAIN_DRAW = (rainChance - chance) / (1 - chance);
/** Nos primeiros passos, a pessoa aprende com a colheita comum. */
const learning = state => state.guide?.step !== "done";

export function sowGolden(state, plot) {
  if (!learning(state) && Math.random() < chance) plot.golden = true;
}
/** A planta pegou chuva enquanto crescia. */
export function rainGolden(state, plot) {
  if (plot.rained || learning(state)) return;
  plot.rained = true;
  if (Math.random() < RAIN_DRAW) plot.golden = true;
}

/** O que a planta deixa no Armazém: a chave em state.inventory e o que ela é. */
export const harvestKey = plot => plot.golden ? goldenKey(plot.crop) : plot.crop;
export const harvestGood = plot => plot.golden ? CONFIG.products[goldenKey(plot.crop)] : CONFIG.crops[plot.crop];
/** Colheita em poucas letras, para os avisos: "3 🌾 1 ✨🌾". */
export const harvestList = amounts => Object.entries(amounts)
  .map(([key, amount]) => `${amount} ${CONFIG.crops[key]?.emoji || `✨${CONFIG.products[key].emoji}`}`).join(" ");
