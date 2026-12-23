// Plantação que murcha quando ninguém colhe, e a fórmula que a revive.
//
// O prazo conta do momento em que a planta fica pronta, também com o jogo fechado. Murcha, ela
// não dá colheita: ou uma fórmula revive todas de uma vez, ou a pessoa limpa os canteiros e
// planta de novo. As árvores frutíferas ficam de fora. Valores em CONFIG.withering.
import { CONFIG } from "../config.js";
import { plotReady, plotSeconds, plotWithered } from "./economy.js";
import { harvestGood } from "./golden.js";

const { after, warnBefore, formulaPrice } = CONFIG.withering;
const ripeAt = plot => plot.plantedAt + plotSeconds(plot) * 1000;
/** Pronta a partir de agora, com o prazo inteiro pela frente. */
const freshen = (plot, now) => { plot.plantedAt = now - plotSeconds(plot) * 1000; };

/** Segundos até murchar, para uma planta pronta. */
export const witherLeft = (plot, now = Date.now()) => after - (now - ripeAt(plot)) / 1000;
/** Pronta e perto de murchar? */
export const isWilting = plot => plotReady(plot) && witherLeft(plot) <= warnBefore;
export const witheredPlots = state => state.plots.filter(plotWithered);
/** Quanto as plantas murchas renderiam no Armazém, se revividas e colhidas. */
export const witheredWorth = state => witheredPlots(state).reduce((sum, plot) => sum + harvestGood(plot).sell, 0);

/**
 * state.withering: false em fazenda de antes desta regra. O que já estava pronto nela ganha o
 * prazo inteiro, para ninguém perder a plantação por causa da atualização.
 */
export function prepareWithering(state, now = Date.now()) {
  state.formulas = Number.isSafeInteger(state.formulas) && state.formulas > 0 ? state.formulas : 0;
  if (state.withering === true) return;
  state.withering = true;
  state.plots.filter(plotReady).forEach(plot => freshen(plot, now));
}

/** Murcha o que passou do prazo e devolve quantas foram. `spare`: ainda não, só renova o prazo. */
export function witherPlots(state, spare = false, now = Date.now()) {
  const late = state.plots.filter(plot => plotReady(plot) && witherLeft(plot, now) <= 0);
  for (const plot of late) if (spare) freshen(plot, now); else plot.withered = true;
  return spare ? 0 : late.length;
}

export function buyFormula(state) {
  if (state.coins < formulaPrice) return false;
  state.coins -= formulaPrice;
  state.formulas++;
  return true;
}

/** Gasta uma fórmula e devolve quantas plantas voltaram, prontas para colher. */
export function revivePlots(state, now = Date.now()) {
  const plots = witheredPlots(state);
  if (!plots.length || state.formulas < 1) return 0;
  state.formulas--;
  for (const plot of plots) { delete plot.withered; freshen(plot, now); }
  return plots.length;
}
