import { CONFIG } from "../config.js";

/**
 * Plano da plantadeira: que semente vai em cada canteiro. Existe só enquanto a pessoa escolhe
 * as partes e não é guardado na fazenda.
 */
export class SowPlan {
  constructor() {
    this.seeds = new Map(); // canteiro → semente
    this.strokes = [];      // como estava antes de cada gesto, para desfazer
    this.stroke = null;
  }

  /** `seed` vazia tira o canteiro do plano. `stroke` identifica o gesto: um arrasto é desfeito inteiro. */
  mark(plot, seed, stroke = null) {
    if (!stroke || stroke !== this.stroke) this.strokes.push(new Map(this.seeds));
    this.stroke = stroke;
    if (seed) this.seeds.set(plot, seed); else this.seeds.delete(plot);
  }

  undo() {
    if (this.strokes.length) this.seeds = this.strokes.pop();
    this.stroke = null;
  }

  /** Tira os canteiros que não servem mais, como os removidos ou já plantados. */
  keep(fits) {
    for (const plot of [...this.seeds.keys()]) if (!fits(plot)) this.seeds.delete(plot);
  }
}

/** Quanto vai de cada semente, na ordem da escolha, e quanto custam as que faltam. */
export function sowTally(state, seeds) {
  const amounts = {};
  for (const seed of seeds) amounts[seed] = (amounts[seed] || 0) + 1;
  let cost = 0, enough = true;
  for (const [seed, amount] of Object.entries(amounts)) {
    const missing = Math.max(0, amount - (state.seeds[seed] || 0)), { price, trader } = CONFIG.crops[seed];
    if (trader && missing) enough = false; // só o vendedor viajante traz
    cost += missing * price;
  }
  return { amounts, cost, enough: enough && cost <= state.coins };
}

/** Os canteiros, na ordem recebida, para os quais há semente guardada ou moedas para comprar. */
export function affordablePlots(state, plots, seedOf) {
  const stock = { ...state.seeds };
  let { coins } = state;
  return plots.filter(plot => {
    const seed = seedOf(plot), { price, trader } = CONFIG.crops[seed];
    if (stock[seed] > 0) { stock[seed]--; return true; }
    if (trader || coins < price) return false;
    coins -= price;
    return true;
  });
}
