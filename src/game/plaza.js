// Enfeites da praça: a fonte com água correndo, o coreto e o caminho de pedra.
//
// O caminho é chão (`paving`, em CONFIG.items): é desenhado antes de tudo o que está de pé, e as
// pedras se encaixam nas do espaço vizinho. A ponte do lago fica em src/game/lake.js.
import { CONFIG } from "../config.js";

const TAU = Math.PI * 2;
const PLAZA_URL = new URL("../../assets/praca.webp", import.meta.url).href;
const PATH_URL = new URL("../../assets/caminho.webp", import.meta.url).href;
const FRAMES = ["plazafountain", "bandstand"];   // ordem em praca.webp
const BOX = 182.9;                               // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.7706 };              // centro do item, no chão, dentro do quadro
const PATH = { width: 104.5, height: 41.8, feet: 23.05, looks: 4 };
/** Unidades do modelo na tela: para os lados, para o fundo e para cima. */
const UNIT = { x: 43.54, y: 21.77, z: 37.7 };

export const isPath = item => !!CONFIG.items[item?.type]?.paving;
export const isPlaza = item => FRAMES.includes(item?.type);

/** Lâmpadas do beiral do coreto, em medidas da fazenda. */
export const BANDSTAND_LIGHT = { radius: 150, power: 0.85, bulbs: [[-19, -30, 15], [19, -30, 15], [-45, -43, 14], [45, -43, 14]] };

/** Os fios de água: de um prato (raio e altura) até a água de baixo. `turn` gira os fios. */
const FALLS = [
  { from: [0.27, 1.42], to: [0.42, 0.99], count: 8, turn: 0.2 },
  { from: [0.56, 1.01], to: [0.73, 0.33], count: 14, turn: 0 }
];
const spot = (radius, angle, z) => [UNIT.x * radius * Math.cos(angle), UNIT.y * radius * Math.sin(angle) - UNIT.z * z];

export class PlazaSprites {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.mask = null;
    const load = (url, ready) => {
      const image = new Image();
      image.onload = () => { ready?.(); onReady(); };
      image.onerror = () => console.warn(`Não foi possível carregar a imagem: ${url}`);
      image.src = url;
      return image;
    };
    this.sheet = load(PLAZA_URL, () => this.buildMask());
    this.paths = load(PATH_URL);
  }

  // Silhuetas reduzidas, para o toque valer só em cima do desenho.
  buildMask() {
    const size = 64, canvas = document.createElement("canvas");
    canvas.width = size * FRAMES.length; canvas.height = size;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(this.sheet, 0, 0, canvas.width, size);
    this.mask = { size, width: canvas.width, alpha: g.getImageData(0, 0, canvas.width, size).data };
  }

  /** x, y: centro do item, no chão. */
  draw(c, x, y, scale, item) {
    const { sheet } = this, frame = sheet.naturalHeight;
    if (!frame) return;
    c.save();
    c.translate(x, y);
    c.scale(item.flip ? -scale : scale, scale);
    c.drawImage(sheet, FRAMES.indexOf(item.type) * frame, 0, frame, frame, -BOX * FEET.x, -BOX * FEET.y, BOX, BOX);
    if (item.type === "plazafountain") this.drawWater(c, this.still ? 0 : performance.now() / 1000);
    c.restore();
  }

  drawWater(c, time) {
    c.save();
    c.lineCap = "round";
    const alpha = c.globalAlpha;
    for (const { from, to, count, turn } of FALLS) {
      for (let i = 0; i < count; i++) {
        const angle = turn + i / count * TAU;
        if (Math.sin(angle) < -0.45) continue;     // os de trás ficam escondidos pelo prato
        const [x0, y0] = spot(from[0], angle, from[1]), [x1, y1] = spot(to[0], angle, to[1]);
        const [bendX] = spot(to[0], angle, 0);
        // Onde o fio cai, a água abre em anéis.
        for (const shift of [0, 0.5]) {
          const age = (time * 0.9 + i * 0.37 + shift) % 1;
          c.globalAlpha = alpha * 0.6 * (1 - age);
          c.strokeStyle = "#f4fdff"; c.lineWidth = 0.7;
          c.beginPath(); c.ellipse(x1, y1, 1 + age * 5, 0.5 + age * 2.5, 0, 0, TAU); c.stroke();
        }
        const fall = () => { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(bendX, y0 - 0.5, x1, y1); c.stroke(); };
        c.globalAlpha = alpha * 0.5;
        c.strokeStyle = "#c9f1fb"; c.lineWidth = 1.7; c.setLineDash([]); fall();
        c.globalAlpha = alpha * 0.95;
        c.strokeStyle = "#ffffff"; c.lineWidth = 0.95; c.setLineDash([3.2, 3.6]); c.lineDashOffset = -(time * 26 + i * 2.7); fall();
        c.setLineDash([]);
      }
    }
    // Gotas que sobem da pinha e caem no prato de cima.
    c.fillStyle = "#ffffff";
    for (let i = 0; i < 18; i++) {
      const age = (time * 1.25 + i / 18) % 1, angle = i * 2.4, [x, y] = spot(0.2 * age, angle, 1.62 + 1.25 * age - 1.46 * age * age);
      c.globalAlpha = alpha * (0.95 - age * 0.35);
      c.beginPath(); c.arc(x, y, 1.15 - age * 0.4, 0, TAU); c.fill();
    }
    c.restore();
  }

  /** O tom das pedras muda de um espaço para o outro, sempre igual no mesmo lugar. */
  drawPath(c, x, y, scale, { col, row }) {
    const { paths } = this, frame = paths.naturalHeight;
    if (!frame) return;
    const look = Math.abs(col * 7 + row * 13 + col * row * 3) % PATH.looks, width = paths.naturalWidth / PATH.looks;
    c.drawImage(paths, look * width, 0, width, frame, x - PATH.width / 2 * scale, y - PATH.feet * scale, PATH.width * scale, PATH.height * scale);
  }

  /** dx, dy: distância do toque até o centro do item, em unidades da fazenda. */
  hit(dx, dy, item) {
    if (isPath(item)) return Math.abs(dx) / 38 + Math.abs(dy) / 19 <= 1;
    if (!this.mask) return Math.abs(dx) < 50 && dy > -80 && dy < 25;
    const { size, width, alpha } = this.mask;
    const px = Math.floor(((item.flip ? -dx : dx) / BOX + FEET.x) * size), py = Math.floor((dy / BOX + FEET.y) * size);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    return alpha[(py * width + FRAMES.indexOf(item.type) * size + px) * 4 + 3] > 60;
  }
}
