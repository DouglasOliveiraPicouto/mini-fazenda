// Itens da loja que ficam na fazenda: regras de cada um e desenho.
// Os quadros são gravados a partir de modelos 3D, como os da vaca.
import { CONFIG } from "../config.js";

const SHEET_URL = new URL("../../assets/itens-sprites.webp", import.meta.url).href;
const COOLER_URL = new URL("../../assets/resfriador.webp", import.meta.url).href;
const FRAME = 320;              // pixels de cada quadro na imagem
const SHEET_COLS = 5;
const SHEET_ROWS = 3;
const BOX = 104.5;              // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.7706 }; // centro da célula, no chão, dentro do quadro
const BUBBLE = { y: -74, radius: 15 };
const FRAMES = { trough: 0, well: 3, scarecrow: 4, coop: 5, beehive: 6, flowers: 7, hay: 8, bench: 9, lamp: 10, gate: 11, cooler: 13 };
const GATE_OPEN = 12;
/** Tamanho da sombra dos itens que ocupam menos chão. */
const SHADOW = { lamp: 0.5, scarecrow: 0.6, beehive: 0.85 };
/** Itens desenhados maiores que o quadro. O resfriador ocupa a célula de ponta a ponta. */
const SIZE = { cooler: 1.5 };
const COOLER_BUBBLE_LIFT = 22; // o balão acompanha a altura do resfriador

/** Quadro mostrado na loja; o cocho aparece cheio. */
const shopFrame = type => type === "trough" ? 2 : FRAMES[type];
export function shopPicture(type) {
  const frame = shopFrame(type);
  return `--col:${frame % SHEET_COLS};--row:${Math.floor(frame / SHEET_COLS)}`;
}

/* ---------- regras ---------- */
export const itemOnCell = (state, col, row, self = null) =>
  (state.items || []).find(item => item !== self && item.col === col && item.row === row);

/** Há um item deste tipo alcançando o canteiro? */
export function reaches(state, type, col, row) {
  return (state.items || []).some(item => item.type === type &&
    Math.max(Math.abs(item.col - col), Math.abs(item.row - row)) <= CONFIG.itemReach);
}

/** O que um item ou animal produz. */
const makesOf = ({ type }) => (CONFIG.items[type] || CONFIG.animals[type])?.makes;

/** Quantos produtos estão prontos (galinheiro, colmeia, ovelha e porco). */
export function itemReady(item, now = Date.now()) {
  const makes = makesOf(item);
  if (!makes) return 0;
  return Math.max(0, Math.min(makes.max, Math.floor((now - item.since) / (makes.seconds * 1000))));
}

/** Recolhe o que está pronto e recomeça a contagem. */
export function takeProducts(state, item, now = Date.now()) {
  const { product, seconds, max } = makesOf(item);
  const amount = itemReady(item, now);
  if (!amount) return 0;
  // Cheio, o item estava parado; senão, o próximo produto continua de onde estava.
  item.since = amount === max ? now : item.since + amount * seconds * 1000;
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

/** Cada leite tirado com ração no cocho rende mais um. Devolve o leite extra. */
export function feedCows(state, milk) {
  let extra = 0;
  for (const item of state.items || []) {
    if (item.type !== "trough" || extra >= milk) continue;
    const eaten = Math.min(item.feed, milk - extra);
    item.feed -= eaten;
    extra += eaten;
  }
  return extra;
}

/* ---------- bordas: cercas e porteiras ---------- */
export const isGate = fence => fence?.kind === "gate";
/** A peça que está sendo posicionada ainda tem estoque? */
export const fenceStock = state => (state.fenceKind === "gate" ? state.itemStock?.gate : state.fenceInventory) || 0;

/** A mesma borda pode ser descrita pelas duas células vizinhas. */
export function edgeKey({ col, row, side }) {
  if (side === 2) return `${col}:${row + 1}:0`;
  if (side === 3) return `${col - 1}:${row}:1`;
  return `${col}:${row}:${side}`;
}

function gateOpen(gate, player) {
  if (!player) return false;
  const [col, row] = [[0, -0.5], [0.5, 0], [0, 0.5], [-0.5, 0]][gate.side];
  return Math.hypot(player.col - gate.col - col, player.row - gate.row - row) < 1.05;
}

/* ---------- desenho ---------- */
function itemFrame(item) {
  if (item.type !== "trough" || !item.feed) return FRAMES[item.type];
  return item.feed > CONFIG.items.trough.capacity / 2 ? 2 : 1;
}

/** Balão com um emoji e a quantidade. x, y: centro do balão. */
export function drawBadge(c, x, y, scale, emoji, amount, full) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = "rgba(255,255,255,.92)"; c.strokeStyle = "rgba(88,122,66,.35)"; c.lineWidth = 1;
  c.beginPath(); c.arc(0, 0, BUBBLE.radius, 0, Math.PI * 2); c.fill(); c.stroke();
  c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#fff";
  c.font = "16px serif";
  c.fillText(emoji, 0, 1);
  if (amount > 1) {
    c.fillStyle = full ? "#d9772b" : "#5f9140"; c.beginPath(); c.arc(11, -10, 7.5, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#fff"; c.font = "900 9px Nunito, sans-serif"; c.fillText(String(amount), 11, -9.5);
  }
  c.restore();
}

export class ItemSprites {
  constructor(onReady) {
    this.masks = null;
    this.sheet = new Image();
    this.sheet.onload = () => { this.buildMasks(); onReady(); };
    this.sheet.onerror = () => console.warn("Não foi possível carregar a imagem dos itens.");
    this.sheet.src = SHEET_URL;
    // Imagem própria, com o dobro da definição; até ela chegar vale o quadro da folha.
    this.cooler = new Image();
    this.cooler.onload = onReady;
    this.cooler.onerror = () => console.warn("Não foi possível carregar a imagem do resfriador.");
    this.cooler.src = COOLER_URL;
  }

  // Silhuetas reduzidas, para o toque valer só em cima do desenho.
  buildMasks() {
    const size = 40, canvas = document.createElement("canvas");
    canvas.width = size * SHEET_COLS; canvas.height = size * SHEET_ROWS;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(this.sheet, 0, 0, canvas.width, canvas.height);
    this.masks = { size, width: canvas.width, alpha: g.getImageData(0, 0, canvas.width, canvas.height).data };
  }

  /** x, y: centro da célula (ou da borda, para a porteira), no chão. */
  drawFrame(c, frame, x, y, scale, flip) {
    if (!this.masks) return;
    c.save();
    c.translate(x, y);
    c.scale(flip ? -scale : scale, scale);
    if (frame === FRAMES.cooler && this.cooler.naturalWidth) c.drawImage(this.cooler, -BOX * FEET.x, -BOX * FEET.y, BOX, BOX);
    else c.drawImage(this.sheet, (frame % SHEET_COLS) * FRAME, Math.floor(frame / SHEET_COLS) * FRAME, FRAME, FRAME, -BOX * FEET.x, -BOX * FEET.y, BOX, BOX);
    c.restore();
  }

  draw(c, x, y, scale, item, { selected = false, preview = false } = {}) {
    const size = SIZE[item.type] || 1, shadow = (SHADOW[item.type] || size) * scale;
    c.save();
    c.fillStyle = "rgba(52,78,40,.22)";
    c.beginPath(); c.ellipse(x, y + scale, 25 * shadow, 11 * shadow, 0, 0, Math.PI * 2); c.fill();
    if (selected) {
      c.strokeStyle = "#fff6a8"; c.lineWidth = 2.5 * scale;
      c.beginPath(); c.ellipse(x, y, 35 * size * scale, 17 * size * scale, 0, 0, Math.PI * 2); c.stroke();
    }
    if (preview) c.globalAlpha = 0.85;
    this.drawFrame(c, itemFrame(item), x, y, scale * size, item.flip);
    c.restore();
  }

  drawGate(c, x, y, scale, gate, player) {
    this.drawFrame(c, gateOpen(gate, player) ? GATE_OPEN : FRAMES.gate, x, y, scale, gate.side % 2 === 1);
  }

  /** Balão com o que já pode ser recolhido; o número fica laranja quando está cheio. */
  drawBubble(c, x, y, scale, item) {
    const amount = itemReady(item);
    if (!amount) return;
    const { product, max } = CONFIG.items[item.type].makes;
    drawBadge(c, x, y + BUBBLE.y * scale, scale, CONFIG.products[product].emoji, amount, amount >= max);
  }

  drawCoolerBubble(c, x, y, scale, milk, full) {
    drawBadge(c, x, y + (BUBBLE.y - COOLER_BUBBLE_LIFT) * scale, scale, "🥛", milk, full);
  }

  hitCoolerBubble(dx, dy, radius) { return this.hitBubble(dx, dy + COOLER_BUBBLE_LIFT, radius); }

  /** dx, dy: distância do toque até o centro da célula, em unidades da fazenda. */
  hitBubble(dx, dy, radius) { return Math.abs(dx) <= radius && Math.abs(dy - BUBBLE.y) <= radius; }

  hit(dx, dy, item) {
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
