// Itens da loja que ficam na fazenda: regras de cada um e desenho.
// Os quadros são gravados a partir de modelos 3D, como os da vaca.
import { CONFIG } from "../config.js";
import { sheetOf } from "./sheet.js";
import { GOODS } from "../systems/orders.js";
import { roomOf } from "../systems/storage.js";
import { eggSeconds, isCoop, isScared, layingTime, setLayingTime } from "./coop.js";
import { canDeliver, isBuilding, isBuilt, isUnderWork, stagesDone } from "./buildings.js";
import { isFactory, isWorking, jobsDone } from "./factory.js";
import { houseLight, houseLook, HouseSprites, reforming } from "./houses.js";
import { bedsReady, freeBeds, isGreenhouse, isPlanted } from "./greenhouse.js";
import { eatFromSilo } from "./silo.js";
import { garageLight, GarageSprites, isGarage } from "./garage.js";
import { isMachine, MachineSprites } from "./machines.js";
import { BANDSTAND_LIGHT, isPath, isPlaza, PlazaSprites } from "./plaza.js";
import { isShed, ShedSprites } from "./shed.js";
import { isStall, lotSold, stallSold, stallWaiting } from "./stall.js";
import { isTree, treeLook, TreeSprites } from "./trees.js";

const SHEET_URL = new URL("../../assets/itens-sprites.webp", import.meta.url).href;
const COOLER_URL = new URL("../../assets/resfriador.webp", import.meta.url).href;
const FACTORY_URL = new URL("../../assets/fabrica.webp", import.meta.url).href;
const COOP_URL = new URL("../../assets/galinheiro.webp", import.meta.url).href;
const PETS_URL = new URL("../../assets/casinhas.webp", import.meta.url).href;
const RARE_URL = new URL("../../assets/enfeites-raros.webp", import.meta.url).href;
const HOUSE_URL = new URL("../../assets/casa.webp", import.meta.url).href;
const BARN_URL = new URL("../../assets/celeiro.webp", import.meta.url).href;
const MILL_URL = new URL("../../assets/moinho.webp", import.meta.url).href;
const SAILS_URL = new URL("../../assets/moinho-pas.webp", import.meta.url).href;
const SILO_URL = new URL("../../assets/silo.webp", import.meta.url).href;
const GREENHOUSE_URL = new URL("../../assets/estufa.webp", import.meta.url).href;
const FLOUR_URL = new URL("../../assets/massas.webp", import.meta.url).href;
const STALL_URL = new URL("../../assets/banca.webp", import.meta.url).href;
const GATHERERS_URL = new URL("../../assets/coletores.webp", import.meta.url).href;
const TRADER_URL = new URL("../../assets/enfeites-vendedor.webp", import.meta.url).href;
const COIN_URL = new URL("../../assets/moeda.svg", import.meta.url).href;
const FISH_URL = new URL("../../assets/peixes.webp", import.meta.url).href;
const FRUITS_URL = new URL("../../assets/frutas.webp", import.meta.url).href;
const FRESH_URL = new URL("../../assets/produtos-animais.webp", import.meta.url).href;
const PRODUCTS_URL = new URL("../../assets/produtos.webp", import.meta.url).href;
const FRAME = 320;              // pixels de cada quadro na imagem
const SHEET_COLS = 5;
const SHEET_ROWS = 3;
const BOX = 104.5;              // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.7706 }; // centro da célula, no chão, dentro do quadro
const BUBBLE = { y: -74, radius: 15 };
const FRAMES = { trough: 0, well: 3, scarecrow: 4, coop: 5, beehive: 6, flowers: 7, hay: 8, bench: 9, lamp: 10, gate: 11, cooler: 13, factory: 15, doghouse: 17, catbed: 18, pinwheel: 20, flowercart: 21, gnome: 22, fountain: 23, house: 25, barn: 30, mill: 35, silo: 40, greenhouse: 45, stall: 51, goatmilker: 52, shearer: 53, mushroomer: 54, hammock: 100, flowerarch: 101, lanterns: 102, campfire: 103 };
const FLAMES = 4, FLAME_MS = 130; // quadros da fogueira, a partir do de FRAMES
const GATE_OPEN = 12;
const FACTORY_ON = 16;          // luzes acesas, enquanto produz
const HOUSE_ON = 29;            // as construções têm um quadro para cada etapa, a partir do de FRAMES
const MILL_ON = 39;             // moinho com as janelas acesas e sem as pás, desenhadas à parte
/** Quadros com imagem própria, de definição maior, e a posição deles nela. */
const OWN_IMAGE = { [FRAMES.coop]: ["coop", 0], [FRAMES.cooler]: ["cooler", 0], [FRAMES.factory]: ["factory", 0], [FACTORY_ON]: ["factory", 1], [FRAMES.doghouse]: ["pets", 0], [FRAMES.catbed]: ["pets", 1], [FRAMES.pinwheel]: ["rare", 0], [FRAMES.flowercart]: ["rare", 1], [FRAMES.gnome]: ["rare", 2], [FRAMES.fountain]: ["rare", 3] };
for (let i = 0; i < 5; i++) OWN_IMAGE[FRAMES.house + i] = ["house", i];
for (let i = 0; i < 4; i++) OWN_IMAGE[FRAMES.barn + i] = ["barn", i];
for (let i = 0; i < 5; i++) OWN_IMAGE[FRAMES.mill + i] = ["mill", i];
for (let i = 0; i < 4; i++) OWN_IMAGE[FRAMES.silo + i] = ["silo", i];
for (let i = 0; i < 6; i++) OWN_IMAGE[FRAMES.greenhouse + i] = ["greenhouse", i]; // depois da obra: vazia, plantada e pronta
OWN_IMAGE[FRAMES.stall] = ["stall", 0];
for (let i = 0; i < 3; i++) OWN_IMAGE[FRAMES.goatmilker + i] = ["gatherers", i];
for (let i = 0; i < 3 + FLAMES; i++) OWN_IMAGE[FRAMES.hammock + i] = ["trader", i];
/** As folhas grandes de quadros quadrados, com muita sobra em volta. */
const LARGE = new Set(["factory", "house", "barn", "mill", "silo", "greenhouse", "stall", "gatherers", "trader"]);
const MASK_ROWS = Math.ceil((Math.max(...Object.keys(OWN_IMAGE)) + 1) / SHEET_COLS);
/** Pás do moinho girando: quadros de um quarto de volta, em uma grade, e o lugar deles no quadro do moinho. */
const SAILS = { cols: 6, count: 18, width: 392, height: 363, left: 154, top: 190, side: 700, turn: 6000 };
/** Tamanho da sombra dos itens que ocupam menos chão. */
const SHADOW = { doghouse: 1.15, lamp: 0.5, scarecrow: 0.6, beehive: 0.85, pinwheel: 0.7, gnome: 0.8, fountain: 1.25, planter: 2, harvester: 2, plazafountain: 2.1, bandstand: 2.2, campfire: 1.15 };
/** Itens desenhados maiores que o quadro. O resfriador ocupa a célula de ponta a ponta; os prédios, 2 × 2 células. */
const SIZE = { cooler: 1.5, factory: 2.4, house: 2.4, barn: 2.4, planter: 2.4, harvester: 2.4, mill: 2.4, greenhouse: 2.4, silo: 1.2, stall: 1.3, goatmilker: 1.1, shearer: 1.1, mushroomer: 1.1, plazafountain: 2.1, bandstand: 2.1, shed: 2.1 };
const BUBBLE_LIFT = { cooler: 22, factory: 74, stall: 34, goatmilker: 6, shearer: 16, mushroomer: 14 }; // o balão acompanha a altura do item
/** E, nas construções, a de cada etapa. */
const SITE_LIFT = { house: [-14, -4, 42, 60], barn: [-14, -4, 42, 60], mill: [-14, 6, 62, 90], silo: [-30, -28, 10, 44], greenhouse: [-14, -4, 45, 45] };
const TREE_LIFT = 50;                            // por cima da copa
const bubbleLift = item => isTree(item) ? TREE_LIFT : houseLook(item) ? houseLook(item).lift : isBuilding(item) ? SITE_LIFT[item.type][stagesDone(item)] : BUBBLE_LIFT[item.type] || 0;
/** Boca da chaminé, antes do aumento de SIZE. */
const CHIMNEY = { factory: { x: -2.2, y: -57 }, house: { x: 0.5, y: -47 } };

/** Meio de cada caixote da banca, antes do aumento de SIZE, e o tamanho do que aparece nele. */
const CRATES = [[-14.8, -25.1], [-7.4, -21.4], [-0.1, -17.8], [6.1, -14]], GOODS_SIZE = 6.4;

/* ---------- regras ---------- */
/** Quantos espaços o item ocupa de cada lado; se não é quadrado, do lado maior. */
export const itemSize = item => CONFIG.items[item.type]?.size || 1;
/** Quantos espaços ele ocupa em cada direção. O que não é quadrado troca de lado ao girar. */
export function itemSpan(item) {
  const size = itemSize(item), depth = CONFIG.items[item.type]?.depth || size;
  return item.flip ? { cols: size, rows: depth } : { cols: depth, rows: size };
}
/** Centro do item, em células: é onde ele encosta no chão e o que decide quem fica na frente. */
export function itemCenter(item) {
  const { cols, rows } = itemSpan(item);
  return { col: item.col + (cols - 1) / 2, row: item.row + (rows - 1) / 2 };
}
export function itemCells(item) {
  const { cols, rows } = itemSpan(item);
  return Array.from({ length: cols * rows }, (_, i) => ({ col: item.col + i % cols, row: item.row + Math.floor(i / cols) }));
}
export const itemOnCell = (state, col, row, self = null) =>
  (state.items || []).find(item => item !== self && itemCells(item).some(cell => cell.col === col && cell.row === row));

/** Onde o cachorro fica, dentro da casinha, e onde o gato deita, no cesto. */
const PET_SPOT = { doghouse: 0.24, catbed: 0.09 };
export function petSpots(state, type) {
  return (state.items || []).filter(item => item.type === type).map(item => (item.flip
    ? { item, col: item.col + PET_SPOT[type], row: item.row, heading: Math.PI / 4 }
    : { item, col: item.col, row: item.row + PET_SPOT[type], heading: -Math.PI / 4 }));
}
/** O vão da porta da casinha, no plano da parede da frente: meia largura, soleira, começo do arco e a parede. */
const DOOR = { half: 0.315, sill: 0.09, arch: 0.45, wall: -0.265 };
const UNIT = 104.5 / 2.4;        // pontos da fazenda por unidade do modelo da casinha
/** Desenha o contorno da porta em volta do centro da casinha, para recortar o cachorro que está dentro. */
export function traceKennelDoor(c, flip) {
  const { half, sill, arch, wall } = DOOR, side = flip ? -1 : 1;
  const to = (x, z) => c.lineTo(side * UNIT * Math.SQRT1_2 * (x + wall), -UNIT * (Math.SQRT1_2 / 2 * (wall - x) + Math.sqrt(3) / 2 * z));
  c.beginPath();
  to(-half, sill); to(half, sill);
  for (let i = 0; i <= 16; i++) to(half * Math.cos(Math.PI * i / 16), arch + half * Math.sin(Math.PI * i / 16));
  c.closePath();
}
/** O quanto o cachorro já entrou nesta casinha, de 0 a 1. */
export function insideKennel({ item: { col, row, flip } }, pet) {
  const ahead = flip ? pet.col - col : pet.row - row, aside = Math.abs(flip ? pet.row - row : pet.col - col);
  return aside > 0.3 || ahead < 0 ? 0 : Math.max(0, Math.min(1, (0.66 - ahead) / (0.66 - PET_SPOT.doghouse)));
}

/** Há um item deste tipo alcançando o canteiro? */
export function reaches(state, type, col, row) {
  return (state.items || []).some(item => item.type === type &&
    Math.max(Math.abs(item.col - col), Math.abs(item.row - row)) <= CONFIG.items[type].reach);
}

/** O que um item ou animal produz. */
const makesOf = ({ type }) => (CONFIG.items[type] || CONFIG.animals[type])?.makes;

/** Segundos para cada produto. O celeiro apressa os animais (paceAnimals). */
export const makeSeconds = thing => makesOf(thing).seconds * (thing.pace || 1);

/** Quantos produtos estão prontos (galinheiro, colmeia, ovelha, cabra, porco, pato, fábrica e máquinas de coleta) ou, na banca, vendidos. */
export function itemReady(item, now = Date.now()) {
  if (isFactory(item)) return jobsDone(item, now).length;
  if (isGreenhouse(item)) return bedsReady(item, now).length;
  if (isStall(item)) return stallSold(item, now);
  if (CONFIG.items[item.type]?.gathers) return item.kept || 0;
  const makes = makesOf(item);
  if (!makes) return 0;
  if (isCoop(item)) return Math.min(makes.max, Math.floor(layingTime(item, now) / (eggSeconds(item) * 1000)));
  return Math.max(0, Math.min(makes.max, Math.floor((now - item.since) / (makeSeconds(item) * 1000))));
}

/**
 * Luz do item à noite, ou null. Medidas da fazenda, a partir do centro do item no chão.
 *   radius/power: alcance e força da luz no chão; bulbs: onde brilha, [x, y, tamanho]
 */
export function itemLight(item) {
  if (item.type === "lamp") return { radius: 150, power: 1, bulbs: [[0, -45, 34]] };
  if (houseLook(item)) return houseLight(item);
  if (item.type === "bandstand") return BANDSTAND_LIGHT;
  if (isGarage(item)) return garageLight(item);
  if (item.type === "campfire") return { radius: 160, power: 1, bulbs: [[0, -16, 44]] };
  if (item.type === "lanterns") return { radius: 120, power: 0.75, bulbs: [[-22, -38, 15], [-7, -35, 16], [8, -35, 15], [23, -38, 14], [-15, -19, 12], [0, -18, 13], [15, -19, 12]] };
  if (item.type === "house" && isBuilt(item)) {
    const side = item.flip ? -1 : 1;
    return { radius: 135, power: 0.7, bulbs: [[6 * side, -13, 20], [39 * side, -18, 22], [39 * side, -43, 10]] };
  }
  if (item.type === "barn" && isBuilt(item)) return { radius: 115, power: 0.6, bulbs: [[item.flip ? 13 : -13, -14, 20]] };
  if (item.type === "mill" && isBuilt(item) && isWorking(item)) {
    const side = item.flip ? -1 : 1;
    return { radius: 115, power: 0.55, bulbs: [[17 * side, -32, 18], [15 * side, -57, 15]] };
  }
  if (isGreenhouse(item) && isBuilt(item) && isPlanted(item)) return { radius: 110, power: 0.45, bulbs: [[-14, -32, 26], [16, -26, 26]] };
  if (isStall(item)) return { radius: 80, power: 0.6, bulbs: [[item.flip ? -5 : 5, -26, 18]] };
  if (item.type !== "factory" || !isWorking(item)) return null;
  const side = item.flip ? -1 : 1;
  return { radius: 125, power: 0.6, bulbs: [[33 * side, -41, 20], [-24 * side, -33, 22]] };
}

/** Recolhe o que está pronto e recomeça a contagem. */
export function takeProducts(state, item, now = Date.now()) {
  const { product, max } = makesOf(item);
  const amount = itemReady(item, now);
  if (!amount) return 0;
  // Cheio, o item estava parado; senão, o próximo produto continua de onde estava.
  if (isCoop(item)) setLayingTime(item, amount === max ? 0 : layingTime(item, now) - amount * eggSeconds(item) * 1000, now);
  else item.since = amount === max ? now : item.since + amount * makeSeconds(item) * 1000;
  state.inventory[product] = (state.inventory[product] || 0) + amount;
  return amount;
}

/** Enche o cocho com o que foi colhido, sem desperdício. Devolve quanto usou de cada planta. */
export function fillTrough(state, item) {
  const { feed, capacity } = CONFIG.items.trough;
  const used = {};
  for (const [crop, rations] of Object.entries(feed)) {
    const amount = Math.min(state.inventory[crop] || 0, Math.floor((capacity - item.feed) / rations));
    if (amount <= 0) continue;
    state.inventory[crop] -= amount;
    item.feed += amount * rations;
    used[crop] = amount;
  }
  return used;
}

/** Cada leite tirado com ração no cocho ou no silo rende mais um. Devolve o leite extra. */
export function feedCows(state, milk) {
  let extra = 0;
  for (const item of state.items || []) {
    if (item.type !== "trough" || extra >= milk) continue;
    const eaten = Math.min(item.feed, milk - extra);
    item.feed -= eaten;
    extra += eaten;
  }
  return extra + eatFromSilo(state, "milk", milk - extra);
}

/* ---------- bordas: cercas e porteiras ---------- */
export const isGate = fence => fence?.kind === "gate";
/** Item da Loja de uma porteira: a comum não grava `item`; o portão de tela grava "meshgate". */
export const gateItem = gate => CONFIG.items[gate?.item]?.gate ? gate.item : "gate";
/** A mesma borda pode ser descrita pelas duas células vizinhas. */
export function edgeKey({ col, row, side }) {
  if (side === 2) return `${col}:${row + 1}:0`;
  if (side === 3) return `${col - 1}:${row}:1`;
  return `${col}:${row}:${side}`;
}

/** A porteira está aberta para quem está perto dela? */
export function gateOpen(gate, player) {
  if (!player) return false;
  const [col, row] = [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]][gate.side];
  return Math.hypot(player.col - gate.col - col, player.row - gate.row - row) < 1.05;
}

/* ---------- desenho ---------- */
const STILL = !!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
function itemFrame(item) {
  if (item.type === "house" && isBuilt(item) && isWorking(item)) return HOUSE_ON;
  if (item.type === "mill" && isBuilt(item) && isWorking(item)) return MILL_ON;
  if (isGreenhouse(item) && isBuilt(item) && isPlanted(item)) return FRAMES.greenhouse + stagesDone(item) + (itemReady(item) ? 2 : 1);
  if (isBuilding(item)) return FRAMES[item.type] + stagesDone(item);
  if (item.type === "factory" && isWorking(item)) return FACTORY_ON;
  if (item.type === "campfire" && !STILL) return FRAMES.campfire + Math.floor(performance.now() / FLAME_MS) % FLAMES;
  if (item.type !== "trough" || !item.feed) return FRAMES[item.type];
  return item.feed > CONFIG.items.trough.capacity / 2 ? 2 : 1;
}

/** Balão de uma obra: o martelo, trabalhando, ou os tijolos, quando já dá para fazer a próxima etapa. */
export const siteSign = (state, item) => isUnderWork(item) || reforming(item) ? "🔨" : isBuilding(item) && canDeliver(state, item) ? "🧱" : null;

/** Balão com um emoji e a quantidade. x, y: centro do balão. `whole`: imagem inteira no lugar do emoji. */
export function drawBadge(c, x, y, scale, { emoji, picture, fruit, fresh, flour }, amount, full, { products, fruits, freshes, flours, whole } = {}) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = "rgba(255,255,255,.92)"; c.strokeStyle = "rgba(88,122,66,.35)"; c.lineWidth = 1;
  c.beginPath(); c.arc(0, 0, BUBBLE.radius, 0, Math.PI * 2); c.fill(); c.stroke();
  c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff";
  c.font = "16px serif";
  const [sheet, at] = flour !== undefined ? [flours, flour] : fresh !== undefined ? [freshes, fresh] : fruit !== undefined ? [fruits, fruit] : [products, picture];
  if (whole?.naturalWidth) c.drawImage(whole, -10, -10, 20, 20);
  else if (at !== undefined && sheet?.want()) sheet.draw(c, at * sheet.height, 0, sheet.height, sheet.height, -11, -11, 22, 22);
  else c.fillText(emoji, 0, 1);
  if (amount > 1) {
    c.fillStyle = full ? "#d9772b" : "#5f9140"; c.beginPath(); c.arc(11, -10, 7.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#fff"; c.font = `900 ${amount > 99 ? 7 : 9}px Nunito, sans-serif`; c.fillText(String(amount), 11, -9.5);
  }
  c.restore();
}

export class ItemSprites {
  constructor(onReady) {
    this.masks = null;
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.sheet = sheetOf(SHEET_URL, () => { this.buildMasks(); onReady(); }, { cell: FRAME });
    this.trees = new TreeSprites(onReady);
    this.machines = new MachineSprites(onReady);
    this.houses = new HouseSprites(onReady);
    this.plaza = new PlazaSprites(onReady);
    this.sheds = new ShedSprites(onReady);
    this.garages = new GarageSprites(onReady);
    // Até a imagem própria do resfriador chegar vale o quadro da folha.
    this.own = {};
    for (const [name, url] of [["cooler", COOLER_URL], ["factory", FACTORY_URL], ["coop", COOP_URL], ["pets", PETS_URL], ["rare", RARE_URL], ["house", HOUSE_URL], ["barn", BARN_URL], ["mill", MILL_URL], ["sails", SAILS_URL], ["silo", SILO_URL], ["greenhouse", GREENHOUSE_URL], ["stall", STALL_URL], ["gatherers", GATHERERS_URL], ["trader", TRADER_URL], ["fish", FISH_URL], ["freshes", FRESH_URL], ["flours", FLOUR_URL], ["products", PRODUCTS_URL], ["fruits", FRUITS_URL]]) {
      this.own[name] = sheetOf(url, () => { if (this.masks) this.buildMasks(name); onReady(); }, { cell: LARGE.has(name) });
    }
    this.own.coin = new Image();
    this.own.coin.onload = onReady;
    this.own.coin.src = COIN_URL;
  }

  /** Silhuetas reduzidas, para o toque valer só em cima do desenho. `only`: a imagem própria que chegou. */
  buildMasks(only = null) {
    if (!only && (this.masks || !this.sheet.ready)) return;
    const size = 40, canvas = this.maskCanvas ??= document.createElement("canvas");
    if (!only) { canvas.width = size * SHEET_COLS; canvas.height = size * MASK_ROWS; }
    const g = canvas.getContext("2d", { willReadFrequently: true });
    if (!only) this.sheet.draw(g, 0, 0, canvas.width, size * SHEET_ROWS);
    // As imagens próprias entram no lugar do quadro da folha, quando ele existe.
    for (const [frame, [name, at]] of Object.entries(OWN_IMAGE)) {
      const image = this.own[name], side = image.height, x = frame % SHEET_COLS * size, y = Math.floor(frame / SHEET_COLS) * size;
      if (only && name !== only || !image.ready) continue;
      g.clearRect(x, y, size, size);
      image.draw(g, at * side, 0, side, side, x, y, size, size);
    }
    this.masks = { size, width: canvas.width, alpha: g.getImageData(0, 0, canvas.width, canvas.height).data };
  }

  /** x, y: centro da célula (ou da borda, para a porteira), no chão. */
  drawFrame(c, frame, x, y, scale, flip) {
    if (!this.masks) { this.sheet.want(); return; }
    c.save();
    c.translate(x, y);
    c.scale(flip ? -scale : scale, scale);
    const [name, at] = OWN_IMAGE[frame] || [], image = this.own[name];
    if (image?.want()) image.draw(c, at * image.height, 0, image.height, image.height, -BOX * FEET.x, -BOX * FEET.y, BOX, BOX);
    else if (frame < SHEET_COLS * SHEET_ROWS) this.sheet.draw(c, (frame % SHEET_COLS) * FRAME, Math.floor(frame / SHEET_COLS) * FRAME, FRAME, FRAME, -BOX * FEET.x, -BOX * FEET.y, BOX, BOX);
    c.restore();
  }

  /** O modelo de casa a desenhar, ou null quando o quadro está na folha. */
  houseLook(item) {
    const look = houseLook(item);
    return look && !this.houses.failed(look) ? look : null;
  }

  /** `part`: do telheiro, só o fundo ("back") ou só a frente ("front"). */
  draw(c, x, y, scale, item, { selected = false, preview = false, drive = null, part = null } = {}) {
    if (part === "front") { this.sheds.draw(c, x, y, scale, item, part); return; }
    if (isPath(item)) { this.drawPath(c, x, y, scale, item, { selected, preview }); return; }
    const tree = isTree(item) && treeLook(item, itemReady(item) > 0);
    const house = this.houseLook(item);
    const size = SIZE[item.type] || 1, shadow = (tree ? this.trees.shadow(tree) : SHADOW[item.type] || size) * scale;
    c.save();
    c.fillStyle = "rgba(52,78,40,.22)";
    c.beginPath(); c.ellipse(x, y + scale, 25 * shadow, 11 * shadow, 0, 0, Math.PI * 2); c.fill();
    if (selected) {
      c.strokeStyle = "#fff6a8"; c.lineWidth = 2.5 * scale;
      c.beginPath(); c.ellipse(x, y, 35 * size * scale, 17 * size * scale, 0, 0, Math.PI * 2); c.stroke();
    }
    if (preview) c.globalAlpha = 0.85;
    if (tree) this.trees.draw(c, x, y, scale, item, tree);
    else if (isMachine(item)) this.machines.draw(c, x, y, scale, item, drive);
    else if (house) this.houses.draw(c, x, y, scale, item, house, isWorking(item));
    else if (isPlaza(item)) this.plaza.draw(c, x, y, scale, item);
    else if (isShed(item)) this.sheds.draw(c, x, y, scale, item, part);
    else {
      const frame = itemFrame(item);
      this.drawFrame(c, frame, x, y, scale * size, item.flip);
      if (frame === MILL_ON) this.drawSails(c, x, y, scale * size, item.flip);
    }
    if (isStall(item) && item.lots) this.drawGoods(c, x, y, scale * size, item);
    c.restore();
    const chimney = house?.chimney || CHIMNEY[item.type], tall = house ? 1 : size;
    if (chimney && !preview && isWorking(item)) this.drawSmoke(c, x + (item.flip ? -1 : 1) * chimney.x * tall * scale, y + chimney.y * tall * scale, scale * 1.6);
  }

  /** Pás do moinho, girando enquanto ele mói. */
  drawSails(c, x, y, scale, flip) {
    const image = this.own.sails, { cols, count, width, height, left, top, side, turn } = SAILS;
    if (!image.want()) return;
    const at = this.still ? 0 : Math.floor(performance.now() / turn * 4 * count) % count, unit = BOX / side;
    c.save();
    c.translate(x, y);
    c.scale(flip ? -scale : scale, scale);
    image.draw(c, at % cols * width, Math.floor(at / cols) * height, width, height,
      left * unit - BOX * FEET.x, top * unit - BOX * FEET.y, width * unit, height * unit);
    c.restore();
  }

  /** O caminho é chão: não tem sombra, e a marca de escolhido segue o espaço. */
  drawPath(c, x, y, scale, item, { selected, preview }) {
    c.save();
    if (preview) c.globalAlpha = 0.85;
    this.plaza.drawPath(c, x, y, scale, item);
    if (selected) {
      c.strokeStyle = "#fff6a8"; c.lineWidth = 2.5 * scale; c.lineJoin = "round";
      c.beginPath(); c.moveTo(x, y - 18 * scale); c.lineTo(x + 36 * scale, y); c.lineTo(x, y + 18 * scale); c.lineTo(x - 36 * scale, y); c.closePath(); c.stroke();
    }
    c.restore();
  }

  /** O que está à venda, nos caixotes da banca: vão se esvaziando conforme os produtos saem. */
  drawGoods(c, x, y, scale, item) {
    if (!this.own.stall.ready) return;
    const now = Date.now(), most = CONFIG.items[item.type].stall.lot, size = GOODS_SIZE * scale, side = item.flip ? -1 : 1;
    item.lots.forEach((lot, slot) => {
      const waiting = lot ? lot.amount - lotSold(item, lot, now) : 0;
      if (!waiting) return;
      const [cx, cy] = CRATES[slot], count = Math.min(waiting, Math.ceil(waiting / most * 4));
      // De trás para a frente, na inclinação do caixote.
      for (let i = 0; i < count; i++) this.drawGood(c, lot.key, x + side * (cx + [2.4, -0.6, 1, -2.4][i]) * scale, y + (cy + [-3, -1.6, 1, 2.2][i]) * scale, size);
    });
  }

  /** Um produto pequeno, com o desenho dele ou o emoji. */
  drawGood(c, key, x, y, size) {
    const { picture, fruit, fish, fresh, flour, emoji } = GOODS[key];
    const [sheet, at] = flour !== undefined ? [this.own.flours, flour] : fresh !== undefined ? [this.own.freshes, fresh] : fruit !== undefined ? [this.own.fruits, fruit] : fish !== undefined ? [this.own.fish, fish] : [this.own.products, picture];
    const frame = sheet?.height;
    if (at !== undefined && sheet?.want()) { sheet.draw(c, at * frame, 0, frame, frame, x - size / 2, y - size / 2, size, size); return; }
    c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff"; c.font = `${size * 0.86}px serif`;
    c.fillText(emoji, x, y);
  }

  /** Fumaça da chaminé enquanto a fábrica ou a cozinha trabalha. */
  drawSmoke(c, x, y, scale) {
    const puffs = 4, time = performance.now() / 2600;
    c.save();
    c.fillStyle = "#f4f4f0";
    for (let i = 0; i < puffs; i++) {
      const age = (time + i / puffs) % 1;
      c.globalAlpha = 0.6 * Math.min(1, age * 6) * (1 - age);
      c.beginPath();
      c.arc(x + (age * 9 + Math.sin(age * 5 + i) * 2) * scale, y - age * 30 * scale, (2.5 + age * 6) * scale, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  drawGate(c, x, y, scale, gate, player) {
    this.drawFrame(c, gateOpen(gate, player) ? GATE_OPEN : FRAMES.gate, x, y, scale, gate.side % 2 === 1);
  }

  /** Balão com o que já pode ser recolhido; o número fica laranja quando está cheio. */
  drawBubble(c, x, y, scale, item, state) {
    const amount = itemReady(item), site = siteSign(state, item);
    if (site && !amount) drawBadge(c, x, y + (BUBBLE.y - bubbleLift(item)) * scale, scale, { emoji: site }, 1);
    if (isCoop(item) && isScared(item) && !amount) drawBadge(c, x, y + BUBBLE.y * scale, scale, { emoji: "😨" }, 1);
    if (!amount) return;
    if (isGreenhouse(item)) {
      drawBadge(c, x, y + (BUBBLE.y - bubbleLift(item)) * scale, scale, CONFIG.crops[bedsReady(item)[0].crop], amount, amount === item.beds.length && !freeBeds(item));
      return;
    }
    if (isStall(item)) {
      drawBadge(c, x, y + (BUBBLE.y - bubbleLift(item)) * scale, scale, { emoji: "🪙" }, amount, !stallWaiting(item), { whole: this.own.coin });
      return;
    }
    const { makes, slots, gathers } = CONFIG.items[item.type];
    if (gathers) {
      drawBadge(c, x, y + (BUBBLE.y - bubbleLift(item)) * scale, scale, CONFIG.products[CONFIG.animals[gathers].makes.product], amount, amount >= roomOf(item), this.own);
      return;
    }
    const product = makes ? makes.product : CONFIG.recipes[jobsDone(item)[0].recipe].makes;
    drawBadge(c, x, y + (BUBBLE.y - bubbleLift(item)) * scale, scale, CONFIG.products[product], amount, amount >= (makes ? makes.max : slots), this.own);
  }

  drawCoolerBubble(c, x, y, scale, milk, full) {
    drawBadge(c, x, y + (BUBBLE.y - BUBBLE_LIFT.cooler) * scale, scale, { emoji: "🥛" }, milk, full);
  }

  hitCoolerBubble(dx, dy, radius) { return this.hitBubble(dx, dy, radius, { type: "cooler" }); }

  /** dx, dy: distância do toque até o centro da célula, em unidades da fazenda. */
  hitBubble(dx, dy, radius, item) { return Math.abs(dx) <= radius && Math.abs(dy + bubbleLift(item) - BUBBLE.y) <= radius; }

  hit(dx, dy, item) {
    if (isTree(item)) return this.trees.hit(dx, dy, item, treeLook(item, itemReady(item) > 0));
    if (isMachine(item)) return this.machines.hit(dx, dy, item);
    const house = this.houseLook(item);
    if (house) return this.houses.hit(dx, dy, item, house);
    if (isPath(item) || isPlaza(item)) return this.plaza.hit(dx, dy, item);
    if (isShed(item)) return this.sheds.hit(dx, dy, item);
    if (isGarage(item)) return this.garages.hit(dx, dy, item);
    const drawn = SIZE[item.type] || 1;
    dx /= drawn; dy /= drawn;
    if (!this.masks) return Math.abs(dx) < 25 && dy > -50 && dy < 12;
    const { size, width, alpha } = this.masks, frame = itemFrame(item);
    const px = Math.floor(((item.flip ? -dx : dx) / BOX + FEET.x) * size);
    const py = Math.floor((dy / BOX + FEET.y) * size);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    // Uma folga de um ponto deixa os itens finos, como o lampião, fáceis de tocar.
    for (let y = Math.max(0, py - 1); y <= Math.min(size - 1, py + 1); y++) {
      for (let x = Math.max(0, px - 1); x <= Math.min(size - 1, px + 1); x++) {
        const at = (Math.floor(frame / SHEET_COLS) * size + y) * width + (frame % SHEET_COLS) * size + x;
        if (alpha[at * 4 + 3] > 60) return true;
      }
    }
    return false;
  }
}
