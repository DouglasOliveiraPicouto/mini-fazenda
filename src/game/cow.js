// Desenho, movimentos e lugar das vacas. Os quadros são gravados a partir de um
// modelo 3D, então várias vacas na tela custam pouco até em celular.
const SHEET_URL = new URL("../../assets/vaca-sprites.webp", import.meta.url).href;

const FRAME = 320;            // pixels de cada quadro na imagem
const SHEET_COLS = 6;
const BOX = 88;               // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5615, y: 0.769 }; // ponto de apoio dentro do quadro
const BUCKET_FRAME = 33;
const BUCKET_BOX = 24;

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
 * O jogador escolhe o lado ao girar a vaca (animal.facing). Sem escolha, elas se
 * alternam: uma olha para a esquerda, a seguinte para a direita.
 */
export const facesRight = (animal, index) => animal?.facing ? animal.facing === "right" : index % 2 === 1;

/** Onde o balde de leite pronto flutua, em relação aos pés: sobre o lombo, longe do rosto. */
export const bucketOffset = (animal, index) => ({ x: facesRight(animal, index) ? -14 : 14, y: -58 });

/** Célula ao lado do corpo da vaca, longe da cabeça, onde o fazendeiro ordenha. */
export function milkingCell(animal, index) {
  const col = Math.round(animal.col), row = Math.round(animal.row);
  return facesRight(animal, index) ? { col, row: row + 1 } : { col: col + 1, row };
}

export class CowSprites {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.mask = null;
    this.sheet = new Image();
    this.sheet.onload = () => { this.buildMask(); onReady(); };
    this.sheet.onerror = () => console.warn("Não foi possível carregar a imagem da vaca.");
    this.sheet.src = SHEET_URL;
  }

  get ready() { return this.sheet.complete && this.sheet.naturalWidth > 0; }

  // Silhueta reduzida da vaca parada, para o toque valer só em cima dela.
  buildMask() {
    const size = 40, canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(this.sheet, 0, 0, FRAME, FRAME, 0, 0, size, size);
    this.mask = { size, alpha: g.getImageData(0, 0, size, size).data };
  }

  drawFrame(c, frame, x, y, box) {
    c.drawImage(this.sheet, (frame % SHEET_COLS) * FRAME, Math.floor(frame / SHEET_COLS) * FRAME, FRAME, FRAME, x, y, box, box);
  }

  /** x, y: ponto de apoio no chão. scale: escala da fazenda. */
  draw(c, x, y, scale, animal, index, { selected = false, preview = false, now = performance.now() } = {}) {
    c.save();
    c.translate(x, y);
    c.scale(facesRight(animal, index) ? -scale : scale, scale);
    if (preview) c.globalAlpha = 0.78;

    // Sombra no chão, acompanhando a direção do corpo.
    c.fillStyle = "rgba(52,78,40,.24)";
    c.beginPath(); c.ellipse(-1, 0, 29, 10.5, -0.3, 0, Math.PI * 2); c.fill();
    if (selected) {
      c.strokeStyle = "#fff6a8"; c.lineWidth = 2;
      c.beginPath(); c.ellipse(-1, 0, 34, 14.5, -0.3, 0, Math.PI * 2); c.stroke();
    }
    if (this.ready) {
      // Cada vaca está em um ponto diferente da rotina.
      const step = this.still ? 0 : Math.floor(now / FRAME_MS) + index * 37;
      this.drawFrame(c, ROUTINE[step % ROUTINE.length], -BOX * FEET.x, -BOX * FEET.y, BOX);
    }
    c.restore();
  }

  drawBucket(c, x, y, scale, animal, index, now = performance.now()) {
    if (!this.ready) return;
    const bob = this.still ? 0 : Math.sin(now / 420 + index) * 1.6;
    const offset = bucketOffset(animal, index);
    c.save();
    c.translate(x + offset.x * scale, y + (offset.y + bob) * scale);
    c.scale(scale, scale);
    c.fillStyle = "rgba(255,255,255,.88)"; c.strokeStyle = "rgba(88,122,66,.35)"; c.lineWidth = 1;
    c.beginPath(); c.arc(0, 0, 15, 0, Math.PI * 2); c.fill(); c.stroke();
    this.drawFrame(c, BUCKET_FRAME, -BUCKET_BOX / 2, -BUCKET_BOX / 2, BUCKET_BOX);
    c.restore();
  }

  /** dx, dy: distância do toque até os pés, em unidades da fazenda. */
  hit(dx, dy, animal, index) {
    if (!this.mask) return Math.abs(dx) < 30 && dy > -56 && dy < 8;
    const { size, alpha } = this.mask;
    const px = Math.floor(((facesRight(animal, index) ? -dx : dx) / BOX + FEET.x) * size);
    const py = Math.floor((dy / BOX + FEET.y) * size);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    return alpha[(py * size + px) * 4 + 3] > 60;
  }
}

/** A vaca cabe na célula? Precisa estar no terreno, sem canteiro, resfriador, item ou outra vaca. */
export function cowCellFree(state, grid, col, row, self = null) {
  if (col < -grid.left || row < -grid.top || col >= grid.cols - grid.left || row >= grid.rows - grid.top) return false;
  const here = item => Math.round(item.col) === col && Math.round(item.row) === row;
  if ((state.plots || []).some(here)) return false;
  if (state.dairyCooler && here(state.dairyCooler)) return false;
  if ((state.items || []).some(here)) return false;
  return !(state.animals || []).some(animal => animal !== self && here(animal));
}

/** Melhor célula para uma vaca nova, ou null se a fazenda estiver cheia. */
export function findCowCell(state, grid, self = null) {
  let best = null, bestScore = Infinity;
  for (let row = -grid.top; row < grid.rows - grid.top; row++) {
    for (let col = -grid.left; col < grid.cols - grid.left; col++) {
      if (!cowCellFree(state, grid, col, row, self)) continue;
      const near = item => Math.max(Math.abs(Math.round(item.col) - col), Math.abs(Math.round(item.row) - row)) <= 1;
      let score = Math.hypot(col - 5, row - 4) * 0.5;
      // Espaço entre as vacas, sem tampar os canteiros que ficam atrás.
      score += (state.animals || []).filter(animal => animal !== self && near(animal)).length * 3;
      score += (state.plots || []).filter(plot => col - plot.col >= 0 && col - plot.col <= 1 && row - plot.row >= 0 && row - plot.row <= 1).length * 4;
      if ((state.fences || []).some(fence => fence.col === col && fence.row === row)) score += 6;
      if (state.player && near(state.player)) score += 2;
      if (score < bestScore) { bestScore = score; best = { col, row }; }
    }
  }
  return best;
}
