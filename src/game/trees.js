// Árvores frutíferas: a pessoa planta a muda, ela cresce e, adulta, dá frutas sem replantar.
//
// Cada árvore é um item da fazenda com `tree` em CONFIG.items, então mudar de lugar, visitar e
// recolher seguem as regras dos itens. `item.since` é a hora em que ela fica adulta e, dali em
// diante, a hora em que a próxima fruta começou a crescer. Tudo anda com o jogo fechado.
import { CONFIG } from "../config.js";

const SHEET_URL = new URL("../../assets/arvores.webp", import.meta.url).href;
const FRAME = 384;                  // pixels de cada quadro na imagem
const COLS = 5;
/** Linha de cada árvore na imagem. As colunas são as fases: muda, arvorezinha, jovem, em flor e carregada. */
const ROWS = ["appletree", "bananatree", "orangetree", "mangotree", "jabuticabatree", "cashewtree"];
const BOX = 148;                    // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.8311 }; // pé do tronco, no chão, dentro do quadro
/** Parte do crescimento em que começa cada fase antes de ficar adulta. */
const STAGE_STARTS = [0, 0.25, 0.6, 1];
const FLOWERING = 3, LOADED = 4;
/** Raio da sombra em cada fase. */
const SHADOW = [0.5, 0.7, 0.95, 1.2, 1.2];

export const isTree = item => !!CONFIG.items[item?.type]?.tree;
/** Segundos até ficar adulta; zero para quem já é. */
export const growthLeft = (item, now = Date.now()) => Math.max(0, (item.since - now) / 1000);

/** Fase e tamanho do desenho: ela cresce um pouco também dentro de cada fase. `ready`: frutas prontas. */
export function treeLook(item, ready, now = Date.now()) {
  // Ainda sem lugar na fazenda, é a muda que a pessoa está segurando.
  if (!Number.isFinite(item.since)) return { stage: 0, size: 1 };
  const left = growthLeft(item, now);
  if (!left) return { stage: ready ? LOADED : FLOWERING, size: 1 };
  const progress = Math.max(0, 1 - left / CONFIG.items[item.type].tree.growth);
  let stage = FLOWERING - 1;
  while (progress < STAGE_STARTS[stage]) stage--;
  const within = (progress - STAGE_STARTS[stage]) / (STAGE_STARTS[stage + 1] - STAGE_STARTS[stage]);
  return { stage, size: 0.88 + 0.12 * Math.min(1, within) };
}

export class TreeSprites {
  constructor(onReady) {
    this.mask = null;
    this.sheet = new Image();
    this.sheet.onload = () => { this.buildMask(); onReady(); };
    this.sheet.onerror = () => console.warn("Não foi possível carregar a imagem das árvores.");
    this.sheet.src = SHEET_URL;
  }

  // Silhuetas reduzidas, para o toque valer só em cima do desenho.
  buildMask() {
    const size = 48, canvas = document.createElement("canvas");
    canvas.width = size * COLS; canvas.height = size * ROWS.length;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(this.sheet, 0, 0, canvas.width, canvas.height);
    this.mask = { size, width: canvas.width, alpha: g.getImageData(0, 0, canvas.width, canvas.height).data };
  }

  /** x, y: pé do tronco. look: de treeLook. */
  draw(c, x, y, scale, item, { stage, size }) {
    if (!this.mask) return;
    const box = BOX * scale * size;
    c.save();
    c.translate(x, y);
    if (item.flip) c.scale(-1, 1);
    c.drawImage(this.sheet, stage * FRAME, ROWS.indexOf(item.type) * FRAME, FRAME, FRAME, -box * FEET.x, -box * FEET.y, box, box);
    c.restore();
  }

  shadow({ stage, size }) { return SHADOW[stage] * size; }

  /** dx, dy: distância do toque até o pé do tronco, em unidades da fazenda. */
  hit(dx, dy, item, { stage, size: drawn }) {
    if (!this.mask) return false;
    const { size, width, alpha } = this.mask, row = ROWS.indexOf(item.type);
    const px = Math.floor(((item.flip ? -dx : dx) / drawn / BOX + FEET.x) * size), py = Math.floor((dy / drawn / BOX + FEET.y) * size);
    // Uma folga de um ponto deixa a muda fácil de tocar.
    for (let y = Math.max(0, py - 1); y <= Math.min(size - 1, py + 1); y++) {
      for (let x = Math.max(0, px - 1); x <= Math.min(size - 1, px + 1); x++) {
        if (alpha[((row * size + y) * width + stage * size + x) * 4 + 3] > 60) return true;
      }
    }
    return false;
  }
}
