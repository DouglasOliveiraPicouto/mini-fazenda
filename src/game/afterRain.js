// O que a chuva traz: poças, arco-íris, raios, borboletas e cogumelos. Só o desenho.
// Tudo aqui é em unidades de cenário, as mesmas de src/game/scenery.js.
import { isStormy, lightning, sinceRain } from "../systems/weather.js";
import { HORIZON } from "./scenery.js";

const TAU = Math.PI * 2;
const MUSHROOMS_URL = new URL("../../assets/cogumelos.webp", import.meta.url).href;
const MUSHROOM = { frame: 192, box: 46, feet: 0.7706 };
const FILL_SECONDS = 25, DRY_SECONDS = 240;         // as poças enchem e secam
const LIGHT = { share: 0.45, size: 0.45 };          // na chuva comum: parte das poças e tamanho delas
const RAINBOW = { wait: 3, rise: 5, stay: 300, fade: 30, x: 62, y: -HORIZON + 4, radius: 112, width: 21 };
const RAINBOW_COLORS = ["255,92,92", "255,160,72", "255,226,96", "120,214,120", "96,176,255", "160,124,236"];
const BUTTERFLIES = ["#ff9f43", "#5aa9f0", "#fff3b0", "#f07fae", "#b48ae8"];
const FLASH_SECONDS = 0.6;

const clamp = value => Math.max(0, Math.min(1, value));
/** Número fixo de 0 a 1 para cada poça, borboleta ou raio. */
const noise = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
/** Centro de uma célula, contada do canto de trás da fazenda. */
const center = (col, row) => ({ x: (col - row) * 38, y: (col + row + 1) * 19 });

/** O arco pronto para usar, com os pés sumindo aos poucos. */
function paintRainbow() {
  const { radius, width } = RAINBOW, half = radius + width, span = width + 12, canvas = document.createElement("canvas");
  canvas.width = half * 4; canvas.height = half * 2;
  const c = canvas.getContext("2d");
  c.scale(2, 2);
  const arc = c.createRadialGradient(half, half, radius - span / 2, half, half, radius + span / 2);
  arc.addColorStop(0, `rgba(${RAINBOW_COLORS.at(-1)},0)`);
  RAINBOW_COLORS.forEach((color, i) => arc.addColorStop((6 + width * (1 - (i + 0.5) / RAINBOW_COLORS.length)) / span, `rgba(${color},.85)`));
  arc.addColorStop(1, `rgba(${RAINBOW_COLORS[0]},0)`);
  c.strokeStyle = arc; c.lineWidth = span;
  c.beginPath(); c.arc(half, half, radius, Math.PI, TAU); c.stroke();
  const fade = c.createLinearGradient(0, half - 48, 0, half);
  fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "#000");
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = fade; c.fillRect(0, half - 48, half * 2, 48);
  return canvas;
}

export class AfterRain {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.sheet = new Image();
    this.sheet.onload = onReady;
    this.sheet.onerror = () => console.warn("Não foi possível carregar a imagem dos cogumelos.");
    this.sheet.src = MUSHROOMS_URL;
    const dry = sinceRain();
    this.water = clamp(1 - dry / DRY_SECONDS);      // quanto há de água nas poças
    // Só a tempestade enche o terreno de poças grandes. A que caiu com o jogo fechado também conta.
    this.flood = isStormy() || (dry < DRY_SECONDS && isStormy(Date.now() - dry * 1000 - 1000)) ? this.water : 0;
    this.updatedAt = null;
  }

  update(raining, now = performance.now()) {
    const seconds = this.updatedAt === null ? 0 : Math.min(1, (now - this.updatedAt) / 1000);
    this.updatedAt = now;
    this.water = clamp(this.water + (raining ? seconds / FILL_SECONDS : -seconds / DRY_SECONDS));
    this.flood = clamp(this.flood + (raining && isStormy() ? seconds / FILL_SECONDS : -seconds / DRY_SECONDS));
    const strike = this.still ? null : lightning();
    this.strike = strike && strike.age < FLASH_SECONDS ? strike : null;
  }

  /** Há um clarão acontecendo? Ele precisa de todos os quadros. */
  get flashing() { return !!this.strike; }

  /** cells: [{ col, row }] livres do terreno, contadas do canto de trás. sky: o clima do momento. */
  drawPuddles(c, cells, sky) {
    if (this.water < 0.02) return;
    const { water } = this, dark = Math.max(sky.night, sky.grey * 0.4);
    c.save();
    for (const { col, row } of cells) {
      const seed = col * 17.3 + row * 5.9, { x, y } = center(col, row);
      // As menores secam antes.
      const light = noise(seed + 9) < LIGHT.share ? LIGHT.size : 0, full = light + (1 - light) * this.flood;
      const size = full * (0.8 + noise(seed + 2) * 0.5) * clamp((water - noise(seed + 4) * 0.3) / 0.5);
      if (size < 0.08) continue;
      const px = x + (noise(seed + 5) - 0.5) * 20, py = y + (noise(seed + 6) - 0.5) * 9, side = noise(seed + 7) < 0.5 ? -1 : 1;
      const shape = grow => {
        c.beginPath();
        for (const [dx, dy, r] of [[0, 0, 17], [side * 12, 2.6, 10], [side * -11, -2.2, 8.5]]) {
          const rx = r * size + grow, ry = r * 0.43 * size + grow * 0.6;
          c.moveTo(px + dx * size + rx, py + dy * size);
          c.ellipse(px + dx * size, py + dy * size, rx, ry, 0, 0, TAU);
        }
        c.fill();
      };
      c.fillStyle = "rgba(74,104,48,.42)"; shape(1.8);
      const mirror = c.createLinearGradient(px, py - 8 * size, px, py + 8 * size);
      mirror.addColorStop(0, dark > 0.5 ? "#8fa9c4" : "#a9d3e6");
      mirror.addColorStop(1, dark > 0.5 ? "#b9cadb" : "#dcf1f6");
      c.fillStyle = mirror; shape(0);
      c.fillStyle = "rgba(255,255,255,.6)";
      c.beginPath(); c.ellipse(px - side * 4 * size, py - 2.6 * size, 5.5 * size, 1.1 * size, 0, 0, TAU); c.fill();
    }
    c.restore();
  }

  /** Na frente dos morros, até a linha do campo. Aparece de dia, do lado oposto ao sol, e some aos poucos. */
  drawRainbow(c, sky) {
    const age = sinceRain(), { wait, rise, stay, fade, x, y, radius, width } = RAINBOW;
    if (age <= wait || age >= stay + fade) return;
    const strength = clamp((age - wait) / rise) * clamp((stay + fade - age) / fade) * clamp(1 - sky.night * 2.5) * (1 - sky.rain) * 0.6;
    if (strength < 0.01) return;
    this.rainbow ??= paintRainbow();
    const half = radius + width;
    c.save();
    c.globalAlpha *= strength;
    c.drawImage(this.rainbow, x - half, y - half, half * 2, half);
    c.restore();
  }

  /** Força do clarão: dois pulsos rápidos e fracos. */
  get flash() {
    if (!this.strike) return 0;
    const { age } = this.strike;
    return Math.max(Math.exp(-age * 12), age > 0.17 ? 0.7 * Math.exp(-(age - 0.17) * 9) : 0);
  }

  /** O risco do raio, que cai nos morros. */
  drawBolt(c, view) {
    const { flash } = this;
    if (flash < 0.05) return;
    const { id } = this.strike, bottom = -HORIZON - 12, top = Math.max(view.top - 10, bottom - 210);
    const middle = (view.left + view.right) / 2, reach = Math.min(260, (view.right - view.left) * 0.4);
    let x = middle + (noise(id) * 2 - 1) * reach, y = top;
    const path = [[x, y]], branch = [];
    for (let i = 1; y < bottom; i++) {
      y += 13 + noise(id + i * 3.1) * 12;
      x += (noise(id + i * 7.7) - 0.5) * 30;
      path.push([x, y]);
      if (i === 3) for (let k = 0, bx = x, by = y; k < 4; k++) { branch.push([bx, by]); bx += 9 + noise(id + k) * 12; by += 11; }
    }
    c.save();
    c.globalAlpha = Math.min(1, flash * 1.3);
    c.lineCap = c.lineJoin = "round";
    for (const [points, size] of [[path, 1], [branch, 0.55]]) for (const [color, width] of [["rgba(196,214,255,.35)", 9], ["#fbfcff", 2.4]]) {
      c.strokeStyle = color; c.lineWidth = width * size;
      c.beginPath(); points.forEach(([px, py]) => c.lineTo(px, py)); c.stroke();
    }
    c.restore();
  }

  drawFlash(c, view) {
    const { flash } = this;
    if (flash < 0.02) return;
    c.save();
    c.globalAlpha = flash * 0.34;
    c.fillStyle = "#e8efff";
    c.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
    c.restore();
  }

  /** De dia e sem chuva. anchors: [{ x, y }], as flores que elas rondam. */
  drawButterflies(c, anchors, sky, now = performance.now()) {
    const strength = clamp(1 - sky.night * 2.5) * clamp(1 - sky.rain * 3);
    if (strength < 0.02) return;
    const time = this.still ? 0 : now / 1000;
    c.save();
    c.globalAlpha *= strength;
    anchors.forEach((anchor, i) => {
      const t = time + i * 13.7, x = anchor.x + Math.sin(t * 0.37) * 24 + Math.sin(t * 1.13) * 8, lift = 17 + Math.sin(t * 0.83) * 7 + Math.sin(t * 2.3) * 2.5;
      const y = anchor.y + Math.sin(t * 0.29 + 1) * 8;
      // Bate as asas algumas vezes e plana um pouco.
      const flap = this.still || Math.sin(t * 0.9) > 0.75 ? 0.9 : 0.25 + 0.75 * Math.abs(Math.sin(t * 8.3));
      const heading = Math.cos(t * 0.37) < 0 ? -1 : 1;
      c.fillStyle = "rgba(52,78,40,.2)";
      c.beginPath(); c.ellipse(x, y, 3.4 * flap + 0.8, 1.3, 0, 0, TAU); c.fill();
      c.save();
      c.translate(x, y - lift);
      c.rotate(heading * 0.45);
      const color = BUTTERFLIES[i % BUTTERFLIES.length];
      c.strokeStyle = "rgba(70,44,30,.75)"; c.lineWidth = 0.7;
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side * flap, 1);
        c.fillStyle = color;
        c.beginPath(); c.ellipse(3.9, -2.2, 4.1, 3.1, -0.55, 0, TAU); c.fill(); c.stroke();
        c.beginPath(); c.ellipse(3, 2.3, 2.9, 2.4, 0.5, 0, TAU); c.fill(); c.stroke();
        c.fillStyle = "rgba(255,255,255,.75)";
        c.beginPath(); c.arc(5, -2.7, 1.05, 0, TAU); c.fill();
        c.restore();
      }
      c.fillStyle = "#4a3226";
      c.beginPath(); c.ellipse(0, 0, 0.95, 3.6, 0, 0, TAU); c.fill();
      c.restore();
    });
    c.restore();
  }

  /** x, y: apoio no chão, na tela. since: há quantos segundos nasceu; ele cresce ao aparecer. */
  drawMushroom(c, x, y, scale, look, since) {
    if (!this.sheet.naturalWidth) return;
    const { frame, box, feet } = MUSHROOM, t = this.still ? 1 : clamp(since / 0.9), size = t < 1 ? 1 - (1 - t) ** 3 * Math.cos(t * 7) : 1;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.fillStyle = "rgba(52,78,40,.24)";
    c.beginPath(); c.ellipse(0, 0, 15 * size, 6 * size, 0, 0, TAU); c.fill();
    c.scale(size, size);
    c.drawImage(this.sheet, look * frame, 0, frame, frame, -box / 2, -box * feet, box, box);
    c.restore();
  }

  /** Um brilho que chama a atenção para o cogumelo, também de noite. */
  drawTwinkle(c, x, y, scale, seed, now = performance.now()) {
    const turn = this.still ? 0.28 : (now / 2600 + seed * 0.37) % 1, glow = Math.sin(Math.PI * Math.min(1, turn * 1.8));
    if (glow < 0.03) return;
    const r = 5.5 * (0.5 + 0.5 * glow), w = r * 0.2;
    c.save();
    c.translate(x + (seed % 2 ? 9 : -9) * scale, y - 27 * scale);
    c.scale(scale, scale);
    c.globalAlpha *= glow;
    c.fillStyle = "#fffbe0"; c.strokeStyle = "rgba(240,176,40,.75)"; c.lineWidth = 0.8;
    c.beginPath();
    for (const [px, py] of [[0, -r], [w, -w], [r, 0], [w, w], [0, r], [-w, w], [-r, 0], [-w, -w]]) c.lineTo(px, py);
    c.closePath(); c.stroke(); c.fill();
    c.restore();
  }
}

/** Lugares das poças no terreno: sempre os mesmos, onde nada foi posto. taken(col, row): há algo ali? */
export function puddleCells(cols, rows, taken) {
  const cells = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    if (noise(col * 12.9 + row * 78.2) < 0.24 && !taken(col, row)) cells.push({ col, row });
  }
  return cells;
}
