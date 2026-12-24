// Desenho das plantas nos canteiros. Cada cultura tem cinco fases próprias, gravadas
// de modelos 3D: um canteiro cheio custa um único drawImage, mesmo com a fazenda toda plantada.
import { plotAge, plotReady, plotSeconds, plotWithered } from "../systems/economy.js";
import { isWilting } from "../systems/wither.js";
import { sheetOf } from "./sheet.js";

const SHEET_URL = new URL("../../assets/plantas-sprites.webp", import.meta.url).href;
const DEAD_URL = new URL("../../assets/plantas-murchas.webp", import.meta.url).href; // uma coluna só
const FRAME = 256;                  // pixels de cada quadro na imagem
const BOX = 83.6;                   // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.7075 }; // centro do canteiro, no chão, dentro do quadro
/** Linha de cada cultura na imagem. As colunas são as fases, do broto à colheita. */
const ROWS = ["wheat", "corn", "carrot", "potato", "tomato", "strawberry", "sunflower", "eggplant", "watermelon", "pineapple", "grape", "pepper", "tulip", "pumpkin"];
/** Parte do tempo de crescimento em que começa cada fase: muda, planta, flor ou fruto verde, pronta. */
const STAGE_STARTS = [0, 0.15, 0.4, 0.7, 1];
const RIPE = STAGE_STARTS.length - 1;
const DEAD = RIPE + 1;
const WILTING = "rgba(176, 128, 38, .5)"; // a planta pronta que está para murchar amarela
/** Brilhos da planta pronta: posição em relação ao centro do canteiro e tamanho. */
const SPARKLES = [[-17, -20, 5], [14, -32, 6], [20, -7, 4.5]];
const SPARKLE_MS = 2400;
/** Os da dourada: mais, maiores, e desde que ela muda de cor. */
const GOLDEN_SPARKLES = [[-19, -16, 7], [15, -34, 8], [22, -8, 6], [-7, -38, 6.5], [3, -10, 6]];
/** Fase em que a dourada se mostra. Antes, é um broto como os outros. */
const GOLDEN_FROM = 2;
/** Do escuro ao claro, as cores que as folhas e os frutos dela ganham. */
const GOLD = [[0, [96, 52, 6]], [0.3, [196, 122, 8]], [0.55, [250, 190, 24]], [0.85, [255, 222, 78]], [1, [255, 246, 176]]];

/** O milho é o mais alto: um pouco menor, não cobre o canteiro de trás. */
const CROP_SIZE = { corn: 0.86 };

/** Fase da planta e tamanho do desenho: ela cresce um pouco também dentro de cada fase. */
export function plantLook(plot) {
  const full = CROP_SIZE[plot.crop] || 1;
  if (plotWithered(plot)) return { stage: DEAD, size: full };
  if (plotReady(plot)) return { stage: RIPE, size: full };
  const progress = Math.max(0, plotAge(plot) / plotSeconds(plot));
  let stage = RIPE - 1;
  while (progress < STAGE_STARTS[stage]) stage--;
  const within = (progress - STAGE_STARTS[stage]) / (STAGE_STARTS[stage + 1] - STAGE_STARTS[stage]);
  return { stage, size: full * (0.88 + 0.12 * Math.min(1, within)) };
}

/** A planta já aparece dourada? */
export const looksGolden = plot => !!plot.golden && plantLook(plot).stage >= GOLDEN_FROM && !plotWithered(plot);

export class PlantSprites {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.masks = null;
    this.wilting = null;
    this.golden = new Map(); // quadros dourados, feitos na primeira vez que aparecem
    this.sheet = sheetOf(SHEET_URL, () => { this.buildMasks(); onReady(); });
    this.dead = sheetOf(DEAD_URL, () => { this.buildMasks(); onReady(); });
  }

  /** Refaz os quadros amarelados e dourados na próxima vez. */
  forget() { this.wilting = null; this.golden.clear(); }

  // Silhuetas reduzidas, para o toque valer só em cima da planta.
  buildMasks() {
    if (!this.sheet.ready) return;
    const size = 32, canvas = document.createElement("canvas");
    canvas.width = size * (DEAD + 1); canvas.height = size * ROWS.length;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    this.sheet.draw(g, 0, 0, size * DEAD, canvas.height);
    // Sem a imagem das murchas, elas aparecem como prontas e amareladas.
    if (this.dead.ready) this.dead.draw(g, size * DEAD, 0, size, canvas.height);
    else this.sheet.draw(g, RIPE * FRAME, 0, FRAME, FRAME * ROWS.length, size * DEAD, 0, size, canvas.height);
    this.masks = { size, width: canvas.width, alpha: g.getImageData(0, 0, canvas.width, canvas.height).data };
  }

  get hasDead() { return this.dead.want(); }

  /** As plantas prontas, amareladas. Feitas na primeira vez que alguma precisa. */
  get wiltingSheet() {
    if (this.wilting) return this.wilting;
    const canvas = this.wilting = document.createElement("canvas");
    canvas.width = FRAME; canvas.height = FRAME * ROWS.length;
    const g = canvas.getContext("2d");
    this.sheet.draw(g, RIPE * FRAME, 0, FRAME, canvas.height, 0, 0, FRAME, canvas.height);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = WILTING;
    g.fillRect(0, 0, canvas.width, canvas.height);
    return canvas;
  }

  goldenFrame(row, stage) {
    const id = `${row}:${stage}`;
    if (this.golden.has(id)) return this.golden.get(id);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = FRAME;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    this.sheet.draw(g, stage * FRAME, row * FRAME, FRAME, FRAME, 0, 0, FRAME, FRAME);
    const image = g.getImageData(0, 0, FRAME, FRAME), { data } = image;
    // A sombra no chão é meio transparente e continua sombra.
    const solid = i => data[i + 3] >= 150, lightOf = i => data[i] * 0.35 + data[i + 1] * 0.5 + data[i + 2] * 0.15;
    // O trigo já é claro e a berinjela, escura: a parte mais clara de cada uma vira o mesmo dourado.
    const lights = [];
    for (let i = 0; i < data.length; i += 4) if (solid(i)) lights.push(lightOf(i));
    const brightest = lights.sort((p, q) => p - q)[Math.floor(lights.length * 0.97)];
    for (let i = 0; i < data.length; i += 4) {
      if (!solid(i)) continue;
      const light = Math.min(1, lightOf(i) / brightest);
      const at = Math.max(1, GOLD.findIndex(([stop]) => stop >= light)), [from, dark] = GOLD[at - 1], [to, bright] = GOLD[at];
      for (let k = 0; k < 3; k++) data[i + k] = dark[k] + (bright[k] - dark[k]) * (light - from) / (to - from);
    }
    g.putImageData(image, 0, 0);
    this.golden.set(id, canvas);
    return canvas;
  }

  /** Clarão dourado no chão, atrás da planta. */
  drawHalo(c, x, y, scale) {
    c.save();
    c.translate(x, y - 12 * scale);
    c.scale(scale, scale * 0.8);
    const glow = c.createRadialGradient(0, 0, 4, 0, 0, 44);
    glow.addColorStop(0, "rgba(255, 226, 90, .8)"); glow.addColorStop(0.55, "rgba(255, 205, 50, .35)"); glow.addColorStop(1, "rgba(255, 205, 50, 0)");
    c.fillStyle = glow;
    c.fillRect(-44, -44, 88, 88);
    c.restore();
  }

  /** x, y: centro do canteiro, na superfície da terra. */
  drawFrame(c, crop, stage, x, y, scale, wilting = false, golden = false) {
    const row = ROWS.indexOf(crop);
    if (row === -1 || !this.sheet.want()) return;
    const box = BOX * scale;
    if (golden) {
      c.drawImage(this.goldenFrame(row, stage), x - box * FEET.x, y - box * FEET.y, box, box);
      return;
    }
    const single = stage === DEAD && this.hasDead ? this.dead : stage === DEAD || wilting ? this.wiltingSheet : null;
    const to = [x - box * FEET.x, y - box * FEET.y, box, box];
    if (single && single !== this.dead) c.drawImage(single, 0, row * FRAME, FRAME, FRAME, ...to);
    else (single || this.sheet).draw(c, single ? 0 : stage * FRAME, row * FRAME, FRAME, FRAME, ...to);
  }

  draw(c, x, y, scale, plot) {
    const { stage, size } = plantLook(plot);
    const golden = looksGolden(plot), wilting = isWilting(plot);
    if (golden) this.drawHalo(c, x, y, scale);
    // Perto de murchar, ela amarela como as outras: o clarão e os brilhos dizem que é dourada.
    this.drawFrame(c, plot.crop, stage, x, y, scale * size, wilting, golden && !wilting);
  }

  /** Sementes que o personagem ainda vai plantar: o broto, meio transparente. */
  drawPlanned(c, x, y, scale, crop) {
    c.save();
    c.globalAlpha *= 0.6;
    this.drawFrame(c, crop, 0, x, y, scale);
    c.restore();
  }

  /** A planta pronta brilha, e a dourada, desde que aparece. */
  shines(plot) { return plotReady(plot) || looksGolden(plot); }

  /** Avisa que já dá para colher: brilhos que acendem um de cada vez. */
  drawSparkles(c, x, y, scale, plot, now = performance.now()) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.fillStyle = "#fffbe0"; c.strokeStyle = "rgba(240, 176, 40, .75)"; c.lineWidth = 0.8;
    const alpha = c.globalAlpha;
    const sparkles = looksGolden(plot) ? GOLDEN_SPARKLES : SPARKLES;
    sparkles.forEach(([sx, sy, radius], i) => {
      const turn = (now / SPARKLE_MS + i / sparkles.length + (plot.col * 3 + plot.row * 5) * 0.13) % 1;
      const glow = this.still ? 0.9 : Math.sin(Math.PI * Math.min(1, turn * 1.8));
      if (glow <= 0.02) return;
      const r = radius * (0.5 + 0.5 * glow), w = r * 0.2;
      c.globalAlpha = alpha * glow;
      c.beginPath();
      c.moveTo(sx, sy - r); c.lineTo(sx + w, sy - w); c.lineTo(sx + r, sy); c.lineTo(sx + w, sy + w);
      c.lineTo(sx, sy + r); c.lineTo(sx - w, sy + w); c.lineTo(sx - r, sy); c.lineTo(sx - w, sy - w);
      c.closePath(); c.stroke(); c.fill();
    });
    c.restore();
  }

  /** dx, dy: distância do toque até o centro do canteiro, em unidades da fazenda. */
  hit(dx, dy, plot) {
    const row = ROWS.indexOf(plot.crop);
    if (!this.masks || row === -1) return false;
    const { stage, size: drawn } = plantLook(plot), { size, width, alpha } = this.masks;
    const px = Math.floor((dx / drawn / BOX + FEET.x) * size), py = Math.floor((dy / drawn / BOX + FEET.y) * size);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    // Uma folga de um ponto fecha os vãos entre as folhas.
    for (let y = Math.max(0, py - 1); y <= Math.min(size - 1, py + 1); y++) {
      for (let x = Math.max(0, px - 1); x <= Math.min(size - 1, px + 1); x++) {
        if (alpha[((row * size + y) * width + stage * size + x) * 4 + 3] > 110) return true;
      }
    }
    return false;
  }
}
