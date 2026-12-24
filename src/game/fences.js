// Estilos de cerca (CONFIG.fences): estoque, porteira que combina, passar por cima e desenho.
//
// Uma cerca salva é {col, row, side, style}; sem `style` é a de madeira, que já existia. A
// porteira é {…, kind: "gate", style} e usa o desenho da cerca do mesmo estilo.
// O portão de tela é uma porteira com item: "meshgate", que não muda de estilo.
// Nenhuma cerca ocupa a célula, só a borda: o personagem dá a volta ou usa a porteira. As baixas,
// sem outro caminho, ele pula. As galinhas não passam por elas.
import { CONFIG } from "../config.js";
import { edgeKey, gateOpen, isGate } from "./items.js";
import { sheetOf } from "./sheet.js";

const SHEET_URL = new URL("../../assets/cercas.webp", import.meta.url).href;
/** Uma linha para cada estilo (campo `picture`): cerca, porteira fechada e porteira aberta. */
const FRAME = { width: 480, height: 360 };
const BOX = { width: 104.5, height: 78.375 };   // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.6941 };              // meio da borda, no chão, dentro do quadro
const STRIPS = 3;                                // fatias, cada uma com a própria profundidade
const HOP = 24, HOP_REACH = 0.34;                // altura do pulo e onde ele começa, em espaços
const LEAP = 36, LEAP_REACH = 0.5;              // o pulo dos bichos, por cima até da cerca de madeira
const FLUTTER = 30, FLUTTER_REACH = 0.5;         // o voo baixo dos patos
const NEAR = 0.26;                               // distância em que ninguém para, para não encostar

/* ---------- estilos e estoque ---------- */
export const styleOf = fence => Object.hasOwn(CONFIG.fences, fence?.style ?? "") ? fence.style : "wood";
export const fenceLook = fence => CONFIG.fences[styleOf(fence)];
export const isLow = fence => !!fenceLook(fence).low;
/** `style` só é gravado nas cercas novas; a de madeira continua como sempre foi. */
export const styled = (fence, style) => {
  const { style: _, ...rest } = fence;
  return style === "wood" ? rest : { ...rest, style };
};
export const styleStock = (state, style) => (style === "wood" ? state.fenceInventory : state.itemStock?.[style]) || 0;
export function addStock(state, style, amount) {
  if (style === "wood") state.fenceInventory = styleStock(state, style) + amount;
  else state.itemStock[style] = styleStock(state, style) + amount;
}

/* ---------- geometria, em células ---------- */
/** A borda como linha: `at` no eixo `across`, de `from` a `to` no outro. */
function lineOf({ col, row, side }) {
  return side % 2 ? { across: "col", along: "row", at: col + (side === 1 ? 0.5 : -0.5), from: row - 0.5, to: row + 0.5 }
    : { across: "row", along: "col", at: row + (side === 2 ? 0.5 : -0.5), from: col - 0.5, to: col + 0.5 };
}
const cornersOf = fence => {
  const { across, at, from, to } = lineOf(fence);
  return [from, to].map(end => across === "col" ? `${at}:${end}` : `${end}:${at}`);
};
export const lowFences = state => (state.fences || []).filter(isLow);

/** Há uma cerca baixa, ou a porteira dela, na linha reta entre os dois pontos? `fences` troca as que contam. */
export function separated(state, a, b, fences = lowFences(state)) {
  return fences.some(fence => {
    const { across, along, at, from, to } = lineOf(fence);
    const before = a[across] - at, after = b[across] - at;
    if (before === after || before * after > 0) return false;
    const crossing = a[along] + (b[along] - a[along]) * before / (before - after);
    return crossing >= from - 0.05 && crossing <= to + 0.05;
  });
}

/** Distância até a cerca, ou Infinity para quem passa além das pontas dela. */
function distanceTo(fence, point) {
  const { across, along, at, from, to } = lineOf(fence);
  return point[along] < from - 0.1 || point[along] > to + 0.1 ? Infinity : Math.abs(point[across] - at);
}
export const nearFence = (state, col, row) => (state.fences || []).some(fence => distanceTo(fence, { col, row }) < NEAR);

/** Altura de quem está passando por cima de uma cerca baixa, em unidades da fazenda. */
export function hopLift(state, point) {
  let lift = 0;
  for (const fence of lowFences(state)) {
    if (isGate(fence) && gateOpen(fence, state.player)) continue;
    const near = distanceTo(fence, point) / HOP_REACH;
    if (near < 1) lift = Math.max(lift, HOP * (1 - near * near));
  }
  return lift;
}

/**
 * Altura do pulo de um bicho que vai de `from` a `to`, por cima de qualquer cerca ou porteira
 * fechada no caminho. lowOnly: as altas ele passa por baixo, como o ratinho.
 */
export function leapLift(state, from, to, point, lowOnly = false) {
  let lift = 0;
  for (const fence of state.fences || []) {
    const low = isLow(fence);
    if (lowOnly && !low || isGate(fence) && gateOpen(fence, state.player) || !separated(state, from, to, [fence])) continue;
    const near = distanceTo(fence, point) / LEAP_REACH;
    if (near < 1) lift = Math.max(lift, (low ? HOP : LEAP) * (1 - near * near));
  }
  return lift;
}

/** O mesmo para os patos, que passam batendo as asas por cima de qualquer cerca ou porteira. */
export function flutterLift(state, point) {
  let lift = 0;
  for (const fence of state.fences || []) {
    const near = distanceTo(fence, point) / FLUTTER_REACH;
    if (near < 1) lift = Math.max(lift, FLUTTER * (1 - near * near));
  }
  return lift;
}

/** Bordas que o personagem só atravessa pulando: cercas baixas sem porteira. */
export const jumpEdges = state => new Set(lowFences(state).filter(fence => !isGate(fence)).map(edgeKey));
/** Cercas de madeira, sem as porteiras: ninguém a pé passa por cima delas. */
export const walls = state => (state.fences || []).filter(fence => !isGate(fence) && !isLow(fence));
/** Borda entre duas células vizinhas. */
export const edgeBetween = (a, b) => edgeKey({ ...a, side: b.row < a.row ? 0 : b.col > a.col ? 1 : b.row > a.row ? 2 : 3 });

/** Estilo das cercas que encostam nesta borda, para a porteira combinar; null se não houver. */
export function neighborStyle(state, edge) {
  const corners = cornersOf(edge), own = edgeKey(edge), count = {};
  for (const fence of state.fences) {
    if (edgeKey(fence) === own || !cornersOf(fence).some(corner => corners.includes(corner))) continue;
    count[styleOf(fence)] = (count[styleOf(fence)] || 0) + 1;
  }
  return Object.keys(count).sort((a, b) => count[b] - count[a])[0] || null;
}

/* ---------- desenho ---------- */
export class FenceSprites {
  constructor(onReady) {
    // Inteira: a cerca é desenhada em fatias, e a emenda apareceria.
    this.sheet = sheetOf(SHEET_URL, onReady, { full: true });
  }

  /**
   * As fatias da cerca, de uma ponta à outra: [{ y, draw }], com y no chão. Assim quem está
   * encostado nela fica na frente de uma parte e atrás de outra.
   * a, b: pontas da borda na tela.  player: quem abre a porteira, ou null.
   */
  strips(c, a, b, scale, fence, player) {
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, flip = fence.side % 2 === 1;
    const column = !isGate(fence) ? 0 : gateOpen(fence, player) ? 2 : 1;
    const half = Math.abs(b.x - a.x) / 2 / scale / BOX.width;      // meia cerca, em quadros
    const slope = Math.abs(b.y - a.y) / 2;
    return Array.from({ length: STRIPS }, (_, i) => {
      // As pontas levam também o que passa da borda, como o mourão.
      const from = i === 0 ? 0 : 0.5 - half + 2 * half * i / STRIPS;
      const to = i === STRIPS - 1 ? 1 : 0.5 - half + 2 * half * (i + 1) / STRIPS;
      return { y: y + slope * ((2 * i + 1) / STRIPS - 1), draw: () => this.drawPart(c, x, y, scale, fenceLook(fence).picture, column, from, to, flip) };
    });
  }

  drawPart(c, x, y, scale, row, column, from, to, flip) {
    if (!this.sheet.want()) return;
    const { width, height } = FRAME, over = to < 1 ? 1 : 0;       // um ponto a mais esconde a emenda
    const left = Math.round(from * width), size = Math.round(to * width) - left + over;
    c.save();
    c.translate(x, y);
    c.scale(flip ? -scale : scale, scale);
    this.sheet.draw(c, column * width + left, row * height, size, height,
      BOX.width * (left / width - FEET.x), -BOX.height * FEET.y, BOX.width * size / width, BOX.height);
    c.restore();
  }

  draw(c, a, b, scale, fence, player = null) {
    for (const { draw } of this.strips(c, a, b, scale, fence, player)) draw();
  }
}
