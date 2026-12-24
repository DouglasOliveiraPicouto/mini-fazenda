// A fazenda de um amigo, pronta para desenhar.
//
// Ela vem do progresso de outra pessoa, talvez de outra versão do jogo: o que não for conhecido
// ou estiver fora do lugar fica de fora, em vez de atrapalhar a visita.
import { CONFIG } from "../config.js";
import { cleanJobs, isFactory } from "../game/factory.js";
import { cleanBeds, isGreenhouse } from "../game/greenhouse.js";
import { cleanBuilding, isBuilding } from "../game/buildings.js";
import { cleanHouse } from "../game/houses.js";
import { cleanStall, isStall } from "../game/stall.js";
import { cleanGatherer, isGatherer, runGatherers } from "../game/gatherers.js";
import { prepareBroods } from "../game/brood.js";
import { witherPlots } from "./wither.js";
import { isCoop, prepareCoops } from "../game/coop.js";

const MOST_LAND = 40;     // compras de terreno para cada lado
const MOST_THINGS = 4000; // de cada tipo: plantas, cercas, animais e itens
const list = value => (Array.isArray(value) ? value : []).filter(entry => entry && typeof entry === "object");
const known = (group, key) => typeof key === "string" && Object.hasOwn(CONFIG[group], key);
const count = value => Math.max(0, Math.min(MOST_LAND, Math.floor(Number(value)) || 0));

/**
 * farm: o que o servidor mostra a um amigo (functions/_lib/friends.js).
 * scenery: árvores e lagoa, iguais para todos.
 */
export function prepareVisit(farm, scenery) {
  const sides = farm.landExpansionsBySide && typeof farm.landExpansionsBySide === "object"
    ? farm.landExpansionsBySide : { right: farm.landExpansions };
  const land = Object.fromEntries(["left", "right", "top", "bottom"].map(side => [side, count(sides[side])]));
  const cols = CONFIG.grid.cols + 2 * (land.left + land.right), rows = CONFIG.grid.rows + 2 * (land.top + land.bottom);
  /** Só o que está no terreno, com até um espaço de folga para as cercas da borda. */
  const placed = (value, margin = 0) => list(value)
    .filter(({ col, row }) => Number.isFinite(col) && Number.isFinite(row) &&
      col > -2 * land.left - 1 - margin && row > -2 * land.top - 1 - margin &&
      col < cols - 2 * land.left + margin && row < rows - 2 * land.top + margin)
    .slice(0, MOST_THINGS)
    .map(entry => ({ ...entry }));
  const pet = value => placed([value])[0] || null;

  const state = {
    level: Math.max(1, Math.floor(Number(farm.level)) || 1),
    landExpansionsBySide: land,
    landExpansions: land.left + land.right + land.top + land.bottom,
    plots: placed(farm.plots).map(({ id, col, row, crop, plantedAt, seconds, withered, golden }) => known("crops", crop) && Number.isFinite(plantedAt)
      ? { col, row, crop, plantedAt, ...(seconds > 0 && { seconds }), ...(withered === true && { withered }), ...(golden === true && { golden }), ...(typeof id === "string" && { id }) }
      : { col, row, crop: null, plantedAt: null }),
    fences: placed(farm.fences, 1).map(fence => ({ ...fence, side: [0, 1, 2, 3].includes(fence.side) ? fence.side : 0 })),
    animals: placed(farm.animals).filter(animal => known("animals", animal.type)),
    items: placed(farm.items).filter(item => known("items", item.type)),
    dog: pet(farm.dog), cat: pet(farm.cat),
    dairyCooler: pet(farm.dairyCooler),
    bridge: farm.bridge === true,
    itemStock: {}, buildings: {}, ...structuredClone(scenery)
  };
  for (const item of state.items) {
    for (const key of ["since", "feed"]) if (key in item && !Number.isFinite(item[key])) item[key] = 0;
    if (isCoop(item)) item.hens = Math.max(0, Math.min(CONFIG.items.coop.hens, Math.floor(item.hens) || 0));
  }
  state.items.filter(isFactory).forEach(cleanJobs);
  state.items.filter(isGreenhouse).forEach(cleanBeds);
  state.items.filter(isBuilding).forEach(cleanBuilding);
  state.items.filter(item => item.type === "house").forEach(cleanHouse);
  state.items.filter(isStall).forEach(item => cleanStall(item));
  state.items.filter(isGatherer).forEach(cleanGatherer);
  prepareCoops(state);
  prepareBroods(state);
  runGatherers(state);
  // A última cópia pode ser de dias atrás: o que passou do prazo já aparece murcho.
  if (farm.withering === true) witherPlots(state);
  return state;
}
