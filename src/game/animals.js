// Desenho, movimentos e lugar das vacas, bois, bezerros, ovelhas, cabras, porcos e cavalos.
// Os patos têm os próprios, em src/game/ducks.js.
// Os quadros são gravados a partir de modelos 3D, então vários animais na tela custam pouco até em celular.
import { CONFIG } from "../config.js";
import { sheetOf } from "./sheet.js";
import { isDuck } from "./brood.js";
import { drawBadge, itemOnCell, itemReady } from "./items.js";
import { isShed } from "./shed.js";

/**
 * Todos usam a mesma rotina de quadros e a mesma escala.
 *   frame: pixels de cada quadro na imagem    cols: quadros por linha
 *   box: tamanho do quadro na fazenda (uma célula tem 76)
 *   feet: ponto de apoio dentro do quadro     shadow: sombra no chão
 *   bubble: onde flutua o que está pronto, em relação aos pés: sobre o lombo, longe do rosto
 *   emptyFrom: primeiro quadro sem produto pronto (a ovelha tosada)
 */
const LOOKS = {
  cow: { file: "vaca-sprites.webp", frame: 320, cols: 6, box: 88, feet: { x: 0.5615, y: 0.769 }, shadow: [29, 10.5], bubble: { x: 14, y: -62 } },
  sheep: { file: "ovelha-sprites.webp", frame: 256, cols: 8, box: 80, feet: { x: 0.54, y: 0.8 }, shadow: [23, 9], bubble: { x: 12, y: -62 }, emptyFrom: 33 },
  pig: { file: "porco-sprites.webp", frame: 256, cols: 6, box: 75, feet: { x: 0.55, y: 0.738 }, shadow: [23, 9], bubble: { x: 12, y: -52 } },
  goat: { file: "cabra-sprites.webp", frame: 256, cols: 6, box: 80, feet: { x: 0.56, y: 0.797 }, shadow: [22, 8.5], bubble: { x: 14, y: -58 } },
  horse: { file: "cavalo-sprites.webp", frame: 320, cols: 6, box: 104, feet: { x: 0.56, y: 0.78 }, shadow: [31, 11], bubble: { x: 14, y: -72 } },
  bull: { file: "boi-sprites.webp", frame: 320, cols: 6, box: 96, feet: { x: 0.5615, y: 0.769 }, shadow: [33, 12], bubble: { x: 14, y: -70 } },
  calf: { file: "bezerro-sprites.webp", frame: 256, cols: 6, box: 62, feet: { x: 0.5615, y: 0.769 }, shadow: [19, 7], bubble: { x: 10, y: -46 } }
};
// A vaca prenhe só muda de desenho: o resto é igual ao da vaca. A barriga cresce em quatro fases
// iguais ao longo da gestação, da menor para a maior.
const BELLIES = ["pregnant1", "pregnant2", "pregnant3", "pregnant"];
["vaca-prenhe-1", "vaca-prenhe-2", "vaca-prenhe-3", "vaca-prenhe"].forEach((name, i) => { LOOKS[BELLIES[i]] = { ...LOOKS.cow, file: `${name}-sprites.webp` }; });
/** Se falta espaço para nascer, o prazo já passou e a barriga continua na maior. */
function bellyOf({ pregnantUntil }, now = Date.now()) {
  const grown = 1 - (pregnantUntil - now) / (CONFIG.breeding.gestation * 1000);
  return BELLIES[Math.max(0, Math.min(BELLIES.length - 1, Math.floor(grown * BELLIES.length)))];
}
const lookOf = animal => animal.type === "cow" && animal.pregnantUntil ? bellyOf(animal) : animal.type;
/** Os ovos esperam no ninho. */
const NEST_BUBBLE = { x: 0, y: -46 };
const bubbleOf = animal => isDuck(animal) ? NEST_BUBBLE : LOOKS[lookOf(animal)].bubble;
const BUCKET_FRAME = 33;
const BUCKET_BOX = 31;
/** Raio do balão do balde, em unidades da fazenda. O toque em src/game/farm.js usa o mesmo. */
export const BUCKET_RADIUS = 20;

// Quadros de cada movimento.
const IDLE = Array.from({ length: 20 }, (_, i) => i);
const LOWER = [20, 21, 22, 23, 24];
const GRAZE = Array.from({ length: 8 }, (_, i) => 25 + i);
const ROUTINE = [
  ...IDLE, ...IDLE, ...IDLE,
  ...LOWER, ...GRAZE, ...GRAZE, ...GRAZE, ...GRAZE, ...[...LOWER].reverse()
];
const FRAME_MS = 100;

/**
 * As vacas, os bois e os bezerros também andam (src/game/stroll.js), com desenhos próprios:
 * 10 quadros andando de frente, 10 de costas e 5 parados, virando da frente para as costas.
 *   scale: o quadro mostra mais espaço em volta que o do animal parado
 *   steps: quadros da passada em cada espaço andado, para o casco não escorregar
 */
const WALK = { cols: 5, count: 10, turning: 20, scale: 2.3 / 2.02 };
const WALKS = {
  cow: { file: "vaca-andando.webp", frame: 360, steps: 24 },
  pregnant1: { file: "vaca-prenhe-1-andando.webp", frame: 360, steps: 24 },
  pregnant2: { file: "vaca-prenhe-2-andando.webp", frame: 360, steps: 24 },
  pregnant3: { file: "vaca-prenhe-3-andando.webp", frame: 360, steps: 24 },
  pregnant: { file: "vaca-prenhe-andando.webp", frame: 360, steps: 24 },
  bull: { file: "boi-andando.webp", frame: 360, steps: 22 },
  calf: { file: "bezerro-andando.webp", frame: 288, steps: 34 }
};
export const walks = animal => !!WALKS[animal.type];
/** Pés em cada quadro andando: a câmera dá a volta no animal. angle: em graus, 0 de frente. */
const walkFeet = angle => ({ x: 0.5 + 0.0739 * Math.sin(angle * Math.PI / 180), y: 0.7886 - 0.0336 * Math.cos(angle * Math.PI / 180) });
const ANGLES = [0, 47, 90, 133, 180];

/** Em que ponto da rotina ele está. Depois de andar, olha um instante e abaixa para pastar. */
function routineFrame({ since }, index, now) {
  const step = since == null ? Math.floor(now / FRAME_MS) + index * 37 : Math.floor((now - since) / FRAME_MS) + 45;
  return ROUTINE[step % ROUTINE.length];
}
/** Só sai andando de cabeça erguida; senão o desenho daria um salto. */
export const headUp = (place, index, now) => routineFrame(place, index, now) < IDLE.length;

/* A vaca só dá leite até cow.milkUntil, que cada bezerro renova (src/game/herd.js). */
const milkEnd = cow => cow.milkUntil ?? Infinity;
/** Quantos leites a vaca tem esperando. `pace`: tempo de cada um, em ms (`milkTime`). */
export function milkWaiting(cow, pace, now = Date.now()) {
  const readyAt = Number(cow.milkReadyAt) || Infinity, last = Math.min(now, milkEnd(cow));
  return readyAt <= last ? Math.floor((last - readyAt) / pace) + 1 : 0;
}
/** Sem leite esperando nem por vir, até ter outro bezerro. */
export const isDry = cow => (Number(cow.milkReadyAt) || 0) > milkEnd(cow);

/** Tem leite, lã, cogumelo ou ovo esperando? */
export const animalReady = (animal, now = Date.now()) =>
  (animal.type === "cow" ? milkWaiting(animal, 1, now) : itemReady(animal, now)) > 0;

/**
 * O jogador escolhe o lado ao girar o animal (animal.facing). Sem escolha, elas se
 * alternam: uma olha para a esquerda, a seguinte para a direita.
 */
export const facesRight = (animal, index) => animal?.facing ? animal.facing === "right" : index % 2 === 1;

/** Onde flutua o que está pronto, em relação aos pés. face: de Strolls.of. */
export function bubbleOffset(animal, { face }) {
  const { x, y } = bubbleOf(animal);
  return { x: face % 4 === 0 ? 0 : face > 4 ? -x : x, y };
}

/** Célula ao lado do corpo do animal, longe da cabeça, de onde se cuida dele. right: ele olha para a direita? */
export function tendingCell({ col, row, right }) {
  return right ? { col, row: row + 1 } : { col: col + 1, row };
}

export class AnimalSprites {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.sheets = {};
    this.masks = {};
    this.walking = {};
    this.onReady = onReady;
    for (const [type, { file, frame }] of Object.entries(LOOKS)) {
      this.sheets[type] = sheetOf(new URL(`../../assets/${file}`, import.meta.url).href, sheet => { if (sheet.ready) this.buildMask(type); onReady(); }, { cell: frame });
    }
  }

  // Silhueta reduzida do animal parado, para o toque valer só em cima dele.
  buildMask(type) {
    const size = 40, canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    const { frame } = LOOKS[type];
    this.sheets[type].draw(g, 0, 0, frame, frame, 0, 0, size, size);
    this.masks[type] = { size, alpha: g.getImageData(0, 0, size, size).data };
  }

  drawFrame(c, type, index, x, y, box) {
    const { frame, cols } = LOOKS[type];
    this.sheets[type].draw(c, (index % cols) * frame, Math.floor(index / cols) * frame, frame, frame, x, y, box, box);
  }

  /** Folha do animal andando, baixada quando ele anda pela primeira vez; null enquanto não chega. */
  walkSheet(look) {
    let sheet = this.walking[look];
    if (!sheet) {
      const { file, frame } = WALKS[look];
      sheet = this.walking[look] = sheetOf(new URL(`../../assets/${file}`, import.meta.url).href, this.onReady, { cell: frame });
    }
    return sheet.want() ? sheet : null;
  }

  /** Andando ou virando. Devolve false se ainda não há desenho para isso. */
  drawWalk(c, look, { face, to, right, stride }) {
    const sheet = this.walkSheet(look);
    if (!sheet || !to && face === (right ? 7 : 1)) return false;
    // Do lado direito, o desenho é o do esquerdo espelhado.
    const turned = face > 4 ? 8 - face : face, { frame, steps } = WALKS[look], box = LOOKS[look].box * WALK.scale, feet = walkFeet(ANGLES[turned]);
    const stepping = to && turned % 2 === 1;
    const index = stepping ? (turned === 3 ? WALK.count : 0) + Math.floor(stride * steps) % WALK.count : WALK.turning + turned;
    sheet.draw(c, index % WALK.cols * frame, Math.floor(index / WALK.cols) * frame, frame, frame, -box * feet.x, -box * feet.y, box, box);
    return true;
  }

  /** x, y: ponto de apoio no chão. scale: escala da fazenda. place: de Strolls.of. */
  draw(c, x, y, scale, animal, index, place, { selected = false, preview = false, now = performance.now() } = {}) {
    const look = lookOf(animal), { box, feet, shadow: [width, height], emptyFrom = 0 } = LOOKS[look], { face } = place;
    // A sombra acompanha o corpo: deitada de lado e mais curta de frente.
    const tilt = face % 4 === 1 || face === 7 ? -0.3 : face % 2 ? 0.3 : 0, length = face % 4 === 0 ? 0.72 : 1;
    c.save();
    c.translate(x, y);
    c.scale(face > 4 ? -scale : scale, scale);
    if (preview) c.globalAlpha = 0.78;

    // Sombra no chão, acompanhando a direção do corpo.
    c.fillStyle = "rgba(52,78,40,.24)";
    c.beginPath(); c.ellipse(-1, 0, width * length, height, tilt, 0, Math.PI * 2); c.fill();
    if (selected) {
      c.strokeStyle = "#fff6a8"; c.lineWidth = 2;
      c.beginPath(); c.ellipse(-1, 0, width * length + 5, height + 4, tilt, 0, Math.PI * 2); c.stroke();
    }
    if (!walks(animal) || !this.drawWalk(c, look, place)) {
      // Cada animal está em um ponto diferente da rotina.
      const first = animalReady(animal) ? 0 : emptyFrom;
      this.drawFrame(c, look, first + (this.still || place.to ? 0 : routineFrame(place, index, now)), -box * feet.x, -box * feet.y, box);
    }
    c.restore();
  }

  drawBucket(c, x, y, scale, animal, index, place, now = performance.now()) {
    const bob = this.still ? 0 : Math.sin(now / 420 + index) * 1.6;
    const offset = bubbleOffset(animal, place);
    c.save();
    c.translate(x + offset.x * scale, y + (offset.y + bob) * scale);
    c.scale(scale, scale);
    c.fillStyle = "rgba(255,255,255,.88)"; c.strokeStyle = "rgba(88,122,66,.35)"; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, BUCKET_RADIUS, 0, Math.PI * 2); c.fill(); c.stroke();
    this.drawFrame(c, "cow", BUCKET_FRAME, -BUCKET_BOX / 2, -BUCKET_BOX / 2, BUCKET_BOX);
    c.restore();
  }

  /** O que os outros animais têm pronto, no mesmo balão dos ovos e do mel. `pictures`: imagens dos produtos (drawBadge). */
  drawProducts(c, x, y, scale, animal, index, place, pictures, now = performance.now()) {
    const bob = this.still ? 0 : Math.sin(now / 420 + index) * 1.6;
    const offset = bubbleOffset(animal, place), { product, max } = CONFIG.animals[animal.type].makes, amount = itemReady(animal);
    drawBadge(c, x + offset.x * scale, y + (offset.y + bob) * scale, scale, CONFIG.products[product], amount, amount >= max, pictures);
  }

  /** Aviso sobre a gestação ou a ninhada (src/game/herd.js), acima do balão do leite. */
  drawSign(c, x, y, scale, animal, emoji, now = performance.now()) {
    const bob = this.still ? 0 : Math.sin(now / 300) * 2;
    drawBadge(c, x, y + (bubbleOf(animal).y - 38 + bob) * scale, scale, { emoji }, 1);
  }

  /** dx, dy: distância do toque até os pés, em unidades da fazenda. */
  hit(dx, dy, animal, { face }) {
    const look = lookOf(animal), { box, feet } = LOOKS[look], mask = this.masks[look];
    if (!mask) return Math.abs(dx) < box / 3 && dy > -box * 0.64 && dy < 8;
    const { size, alpha } = mask;
    const px = Math.floor(((face > 4 ? -dx : dx) / box + feet.x) * size);
    const py = Math.floor((dy / box + feet.y) * size);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    return alpha[(py * size + px) * 4 + 3] > 60;
  }
}

/** O animal cabe na célula? Precisa estar no terreno, sem canteiro, resfriador, item ou outro animal. Embaixo do telheiro, cabe. */
export function animalCellFree(state, grid, col, row, self = null) {
  if (col < -grid.left || row < -grid.top || col >= grid.cols - grid.left || row >= grid.rows - grid.top) return false;
  const here = item => Math.round(item.col) === col && Math.round(item.row) === row;
  if ((state.plots || []).some(here)) return false;
  if (state.dairyCooler && here(state.dairyCooler)) return false;
  const item = itemOnCell(state, col, row);
  if (item && !isShed(item)) return false;
  return !(state.animals || []).some(animal => animal !== self && here(animal));
}

/** Melhor célula para um animal novo, ou null se a fazenda estiver cheia. */
export function findAnimalCell(state, grid, self = null) {
  let best = null, bestScore = Infinity;
  for (let row = -grid.top; row < grid.rows - grid.top; row++) {
    for (let col = -grid.left; col < grid.cols - grid.left; col++) {
      if (!animalCellFree(state, grid, col, row, self)) continue;
      const near = item => Math.max(Math.abs(Math.round(item.col) - col), Math.abs(Math.round(item.row) - row)) <= 1;
      let score = Math.hypot(col - 5, row - 4) * 0.5;
      // Espaço entre os animais, sem tampar os canteiros que ficam atrás.
      score += (state.animals || []).filter(animal => animal !== self && near(animal)).length * 3;
      score += (state.plots || []).filter(plot => col - plot.col >= 0 && col - plot.col <= 1 && row - plot.row >= 0 && row - plot.row <= 1).length * 4;
      if ((state.fences || []).some(fence => fence.col === col && fence.row === row)) score += 6;
      if (state.player && near(state.player)) score += 2;
      if (score < bestScore) { bestScore = score; best = { col, row }; }
    }
  }
  return best;
}
