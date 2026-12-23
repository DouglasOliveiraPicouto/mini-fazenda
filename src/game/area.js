// Selecionar uma área: marcar com o dedo um pedaço da fazenda, como um curral, e levar tudo o que
// está nele de uma vez, do jeito que está. Aqui ficam as contas; o toque e o desenho estão em
// src/game/farm.js, e os botões, em src/ui/areaBar.js.
//
// A escolha é { things: Set, zones, move, blocked } e não é guardada na fazenda.
//   things: canteiros, itens, animais, cercas e o resfriador, os próprios objetos de `state`
//   zones: os pedaços já marcados, { from, to }. Um arrasto que começa neles leva a escolha
//   move: quantos espaços ela está sendo levada, { col, row }, ou null enquanto a pessoa escolhe
//   blocked: Map do que não cabe no lugar novo -> o motivo
import { CONFIG } from "../config.js";
import { edgeKey, isGate, itemCells } from "./items.js";
import { isShed } from "./shed.js";

const keyOf = ({ col, row }) => `${col}:${row}`;
const cellOf = ({ col, row }) => ({ col: Math.round(col), row: Math.round(row) });
const isFence = thing => "side" in thing;
export const newArea = () => ({ things: new Set(), zones: [], move: null, blocked: new Map() });

/** Os dois espaços que a cerca separa: o primeiro é o de trás ou da esquerda. */
function besideFence({ col, row, side }) {
  return side === 0 ? [{ col, row: row - 1 }, { col, row }] : side === 1 ? [{ col, row }, { col: col + 1, row }]
    : side === 2 ? [{ col, row }, { col, row: row + 1 }] : [{ col: col - 1, row }, { col, row }];
}

/** Tudo o que se pode levar: [{ thing, kind }]. `busy`: a máquina que está trabalhando fica. */
export function movable(state, busy = null) {
  const all = (list, kind) => (list || []).map(thing => ({ thing, kind }));
  return [...all(state.plots, "plot"), ...all((state.items || []).filter(item => item !== busy), "item"), ...all(state.animals, "animal"),
    ...all(state.dairyCooler ? [state.dairyCooler] : [], "cooler"), ...all(state.fences, "fence")];
}
/** Os espaços que uma coisa ocupa; da cerca, os dois lados dela. */
export const cellsOf = (state, thing) => isFence(thing) ? besideFence(thing) : state.items?.includes(thing) ? itemCells(thing) : [cellOf(thing)];

const within = ({ from, to }, { col, row }) => col >= Math.min(from.col, to.col) && col <= Math.max(from.col, to.col) &&
  row >= Math.min(from.row, to.row) && row <= Math.max(from.row, to.row);
/** O que está no pedaço marcado. As cercas em volta dele também vêm. */
export const thingsIn = (state, zone, busy) => movable(state, busy).map(({ thing }) => thing).filter(thing => cellsOf(state, thing).some(cell => within(zone, cell)));
/** O espaço é da escolha? */
export const holds = (state, area, cell) => area.zones.some(zone => within(zone, cell)) ||
  [...area.things].some(thing => !isFence(thing) && cellsOf(state, thing).some(own => keyOf(own) === keyOf(cell)));

/** Até onde a escolha pode ir sem sair do terreno: { col: [menos, mais], row: [menos, mais] }. */
export function travel(state, { things }, { cols, rows, left, top }) {
  const least = { col: Infinity, row: Infinity }, most = { col: -Infinity, row: -Infinity };
  for (const thing of things) {
    const cells = cellsOf(state, thing);
    // Uma cerca pode ficar bem na borda do terreno: basta um dos lados dela estar dentro.
    const [low, high] = isFence(thing) ? [cells[1], cells[0]] : [cells[0], cells.at(-1)];
    for (const key of ["col", "row"]) { least[key] = Math.min(least[key], low[key]); most[key] = Math.max(most[key], high[key]); }
  }
  return { col: [-left - least.col, cols - left - 1 - most.col], row: [-top - least.row, rows - top - 1 - most.row] };
}

/** O que não cabe no lugar novo e por quê. O telheiro só divide o espaço com animais. */
export function findBlocked(state, { things, move }) {
  const blocked = new Map(), ground = new Map();
  if (!move) return blocked;
  const layer = thing => state.animals.includes(thing) ? "animal" : isShed(thing) ? "roof" : "ground";
  const nameOf = thing => state.plots.includes(thing) ? "um canteiro" : thing === state.dairyCooler ? "o resfriador"
    : (CONFIG.animals[thing.type]?.one || CONFIG.items[thing.type].name.toLowerCase());
  for (const { thing, kind } of movable(state)) {
    if (kind === "fence" || things.has(thing)) continue;
    for (const cell of cellsOf(state, thing)) ground.set(keyOf(cell), [...(ground.get(keyOf(cell)) || []), thing]);
  }
  for (const thing of things) {
    if (isFence(thing)) continue;
    for (const { col, row } of cellsOf(state, thing)) {
      const under = (ground.get(keyOf({ col: col + move.col, row: row + move.row })) || [])
        .find(other => ![layer(thing), layer(other)].includes("roof") || ![layer(thing), layer(other)].includes("animal"));
      if (under) blocked.set(thing, `Já tem ${nameOf(under)} ali.`);
    }
  }
  return blocked;
}

/** Desenha com a escolha já no lugar para onde está sendo levada, sem mudar a fazenda de verdade. */
export function shownMoved(area, draw) {
  if (!area?.move) { draw(); return; }
  const before = [...area.things].map(thing => [thing, thing.col, thing.row]);
  for (const [thing, col, row] of before) { thing.col = col + area.move.col; thing.row = row + area.move.row; }
  try { draw(); } finally { for (const [thing, col, row] of before) { thing.col = col; thing.row = row; } }
}

/** Muda a escolha de lugar. Devolve as cercas que já estavam nas mesmas bordas e saíram da fazenda. */
export function moveArea(state, { things, move }, { cols, rows, left, top }) {
  const inside = ({ col, row }) => col >= -left && row >= -top && col < cols - left && row < rows - top;
  for (const thing of things) {
    thing.col += move.col;
    thing.row += move.row;
    // A mesma borda, contada pelo lado de dentro do terreno.
    if (isFence(thing) && !inside(thing)) Object.assign(thing, besideFence(thing).find(inside), { side: (thing.side + 2) % 4 });
  }
  const edges = new Set([...things].filter(isFence).map(edgeKey)), replaced = state.fences.filter(fence => !things.has(fence) && edges.has(edgeKey(fence)));
  state.fences = state.fences.filter(fence => !replaced.includes(fence));
  return replaced;
}

/** "8 cercas, 1 porteira, 3 animais e 2 objetos". */
export function describeThings(state, things) {
  const count = { plot: 0, fence: 0, gate: 0, animal: 0, item: 0 };
  for (const thing of things) count[isFence(thing) ? isGate(thing) ? "gate" : "fence" : state.plots.includes(thing) ? "plot" : state.animals.includes(thing) ? "animal" : "item"]++;
  const names = { fence: ["cerca", "cercas"], gate: ["porteira", "porteiras"], animal: ["animal", "animais"], item: ["objeto", "objetos"], plot: ["canteiro", "canteiros"] };
  const parts = Object.entries(names).filter(([kind]) => count[kind]).map(([kind, [one, many]]) => `${count[kind]} ${count[kind] === 1 ? one : many}`);
  return parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}`;
}
