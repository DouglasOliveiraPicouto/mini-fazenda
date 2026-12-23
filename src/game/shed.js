// Telheiro: um telhado sobre quatro esteios, para os animais do curral se abrigarem da chuva.
//
// Ele não ocupa o chão (`shelter`, em CONFIG.items): os animais moram e passeiam embaixo dele, e o
// personagem passa. Por isso é desenhado em duas partes, com quem está embaixo entre elas.
import { CONFIG } from "../config.js";

const SHED_URL = new URL("../../assets/telheiro.webp", import.meta.url).href;
const FRAMES = 3;                    // na imagem: o chão com o esteio de trás, o resto e o desenho da Loja
const BOX = 182.9;                   // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.7706 };  // centro do telheiro, no chão, dentro do quadro
const EAVES = -40;                   // daqui para cima é telhado; para baixo, os esteios e quem está entre eles

export const isShed = item => !!CONFIG.items[item?.type]?.shelter;

/** O lugar, em espaços da fazenda, fica embaixo deste telheiro? */
export function underShed(shed, { col, row }) {
  const { size } = CONFIG.items[shed.type];
  return col > shed.col - 0.5 && col < shed.col + size - 0.5 && row > shed.row - 0.5 && row < shed.row + size - 0.5;
}

export class ShedSprites {
  constructor(onReady) {
    this.mask = null;
    this.sheet = new Image();
    this.sheet.onload = () => { this.buildMask(); onReady(); };
    this.sheet.onerror = () => console.warn(`Não foi possível carregar a imagem: ${SHED_URL}`);
    this.sheet.src = SHED_URL;
  }

  // Silhuetas reduzidas, para o toque valer só em cima do desenho.
  buildMask() {
    const size = 64, canvas = document.createElement("canvas");
    canvas.width = size * FRAMES; canvas.height = size;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(this.sheet, 0, 0, canvas.width, size);
    this.mask = { size, width: canvas.width, alpha: g.getImageData(0, 0, canvas.width, size).data };
  }

  /** x, y: centro do telheiro, no chão. `part`: "back", "front" ou, sem ela, inteiro. */
  draw(c, x, y, scale, item, part) {
    const { sheet } = this, frame = sheet.naturalHeight;
    if (!frame) return;
    c.save();
    c.translate(x, y);
    c.scale(item.flip ? -scale : scale, scale);
    for (const [at, name] of ["back", "front"].entries()) {
      if (!part || part === name) c.drawImage(sheet, at * frame, 0, frame, frame, -BOX * FEET.x, -BOX * FEET.y, BOX, BOX);
    }
    c.restore();
  }

  /** dx, dy: distância do toque até o centro do telheiro, em unidades da fazenda. */
  hit(dx, dy, item) {
    if (!this.mask) return Math.abs(dx) < 70 && dy > -90 && dy < 35;
    const { size, width, alpha } = this.mask;
    const px = Math.floor(((item.flip ? -dx : dx) / BOX + FEET.x) * size), py = Math.floor((dy / BOX + FEET.y) * size);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    return [0, 1].some(at => alpha[(py * width + at * size + px) * 4 + 3] > 60);
  }

  /** O toque é no telhado, e não em quem está embaixo dele? */
  hitRoof(dx, dy, item) { return dy < EAVES && this.hit(dx, dy, item); }
}
