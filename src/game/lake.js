// O lago atrás da fazenda: onde ele fica, a água em movimento, os peixes e a linha de pesca.
//
// Tudo aqui é em unidades de cenário (src/game/scenery.js), contadas do centro do lago. A
// imagem é gravada de um modelo 3D em duas camadas: a de baixo, com a margem e a água, e a de
// cima, com o que fica sobre ela (píer, barco, taboas e vitórias-régias). Entre as duas passam
// as sombras dos peixes e o brilho da água.
import { CONFIG } from "../config.js";

const TAU = Math.PI * 2;
const LAKE_URL = new URL("../../assets/lago.webp", import.meta.url).href;
const BRIDGE_URL = new URL("../../assets/lago-ponte.webp", import.meta.url).href;
const SHINE_URL = new URL("../../assets/agua.webp", import.meta.url).href;
const FISH_URL = new URL("../../assets/peixes.webp", import.meta.url).href;

/** Raio da água, e o quadro da imagem em volta do centro. */
export const LAKE = { rx: 126, ry: 56, width: 344, height: 200, left: -172, top: -112 };
/** Centro do lago no cenário, em espaços. O terreno só cresce para a frente e nunca chega aqui. */
export const LAKE_SPOT = { col: -3.3947, row: 3.1842, fixed: true };
/** O píer segue esta linha da fazenda. Lugares em espaços, contados do canto de trás. */
export const PIER = { row: 3, shore: -0.75, tip: -2.67 };
const DECK = 7;                  // altura do piso
const LANTERN = { x: 63.2, y: -24.8 };
/** Onde a boia cai e por onde os peixes nadam: a parte aberta da água. */
export const CAST = { x: -52, y: 4 };
const FISH_FRAMES = 6;

/** O mesmo contorno do modelo (lago-blender.py). */
const outline = a => 1 + 0.05 * Math.sin(2 * a + 0.6) + 0.045 * Math.sin(3 * a + 2) + 0.025 * Math.sin(5 * a + 1);
function waterPath(c, grow = 1) {
  c.beginPath();
  for (let i = 0; i < 48; i++) {
    const a = i / 48 * TAU, r = outline(a) * grow;
    c.lineTo(LAKE.rx * r * Math.cos(a), LAKE.ry * r * Math.sin(a));
  }
  c.closePath();
}
/** O ponto está no lago ou no píer? `grow` maior inclui a margem. */
export function inLake(x, y, grow = 1.12) {
  const a = Math.atan2(y / LAKE.ry, x / LAKE.rx);
  return Math.hypot(x / LAKE.rx, y / LAKE.ry) <= outline(a) * grow;
}
/** Quanto o personagem sobe ao andar no píer, pela coluna em que está. */
export const pierLift = col => DECK * Math.max(0, Math.min(1, (PIER.shore + 0.25 - col) / 0.35));

const noise = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const load = (url, onReady) => {
  const image = new Image();
  image.onload = onReady;
  image.onerror = () => console.warn(`Não foi possível carregar a imagem ${url.split("/").pop()}.`);
  image.src = url;
  return image;
};
const loaded = image => image.complete && image.naturalWidth > 0;

export class Lake {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.onReady = onReady;
    this.image = load(LAKE_URL, onReady);
    this.bridged = null;         // o mesmo lago com a ponte, carregado quando a fazenda tem uma
    this.shine = load(SHINE_URL, onReady);
    this.fish = load(FISH_URL, onReady);
    this.jump = null;            // um peixe que salta de vez em quando
    this.nextJump = 0;
  }

  layer(c, index, image) {
    const height = image.naturalHeight / 2;
    c.drawImage(image, 0, index * height, image.naturalWidth, height, LAKE.left, LAKE.top, LAKE.width, LAKE.height);
  }

  /**
   * O contexto está no centro do lago, em unidades de cenário.
   * stock: quantos peixes há (null: não se sabe, como na fazenda de outra pessoa).
   * session: a pescaria em andamento, ou null.
   * bridge: a fazenda tem a ponte.
   * swimmers(front): desenha os patos que nadam por trás (false) ou pela frente (true) do que está sobre a água.
   */
  draw(c, { bridge = false, stock = null, rain = 0, night = 0, session = null, swimmers = null, now = performance.now() } = {}) {
    const time = this.still ? 0 : now / 1000;
    if (bridge) this.bridged ||= load(BRIDGE_URL, this.onReady);
    const image = bridge && loaded(this.bridged) ? this.bridged : this.image;
    if (!loaded(image)) {
      // Até a imagem chegar, só a água.
      waterPath(c); c.fillStyle = "#3f9fb2"; c.fill();
      swimmers?.(false); swimmers?.(true);
      return;
    }
    this.layer(c, 0, image);
    c.save();
    waterPath(c, 0.985);
    c.clip();
    this.drawShoal(c, stock ?? CONFIG.fishing.capacity / 2, time, session);
    this.drawShine(c, time, night);
    if (rain > 0.05) this.drawRain(c, rain, now);
    c.restore();
    swimmers?.(false);
    this.layer(c, 1, image);
    swimmers?.(true);
    if (!session) this.drawJump(c, stock ?? 1, rain, now);
  }

  /** Vultos dos peixes, rodando devagar pela água aberta. */
  drawShoal(c, stock, time, session) {
    const count = Math.min(7, Math.ceil(stock * 0.6));
    for (let i = 0; i < count; i++) {
      // Na pescaria, o primeiro vulto é o do peixe que está vindo.
      if (!i && session?.fishAt) continue;
      const speed = 0.10 + noise(i) * 0.09, way = i % 2 ? 1 : -1, a = way * time * speed * 2 + i * 2.4;
      const rx = 34 + noise(i * 3) * 44, ry = 13 + noise(i * 5) * 15, cx = -30 + noise(i * 7) * 26;
      const x = cx + rx * Math.cos(a), y = 2 + ry * Math.sin(a) + Math.sin(time * 0.7 + i) * 2;
      this.drawShadow(c, x, y, Math.atan2(ry * Math.cos(a) * way, -rx * Math.sin(a) * way), 6.5 + noise(i * 11) * 4, time * 5 + i, 0.3);
    }
    if (session?.fishAt) {
      const { x, y, angle, size } = session.fishAt;
      this.drawShadow(c, x, y, angle, size, time * 11, 0.42);
    }
  }

  drawShadow(c, x, y, angle, size, wag, alpha) {
    const bend = Math.sin(wag) * 0.28;
    c.save();
    c.translate(x, y);
    c.scale(1, 0.62);            // o vulto está deitado na água
    c.rotate(angle);
    c.fillStyle = `rgba(8,42,56,${alpha})`;
    for (const grow of [1.18, 1]) {
      c.beginPath();
      c.moveTo(size * grow, 0);
      c.quadraticCurveTo(size * 0.3, -size * 0.56 * grow, -size * 0.7, size * bend * 0.3);
      c.lineTo(-size * 1.25, size * (bend - 0.32 * grow));
      c.lineTo(-size * 1.05, size * bend * 0.8);
      c.lineTo(-size * 1.25, size * (bend + 0.32 * grow));
      c.lineTo(-size * 0.7, size * bend * 0.3);
      c.quadraticCurveTo(size * 0.3, size * 0.56 * grow, size * grow, 0);
      c.fill();
    }
    c.restore();
  }

  /** Dois véus de luz que deslizam em sentidos diferentes: onde se cruzam, a água cintila. */
  drawShine(c, time, night) {
    if (!loaded(this.shine)) return;
    this.pattern ||= c.createPattern(this.shine, "repeat");
    const unit = 150 / this.shine.naturalWidth;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const [size, dx, dy, alpha] of [[1, 3.1, 1.1, 0.25], [1.55, -2.2, 0.7, 0.2]]) {
      const breath = 0.86 + 0.14 * Math.sin(time * 0.9 + size * 3);
      this.pattern.setTransform(new DOMMatrix().translate((dx * time) % (150 * size), (dy * time) % (75 * size)).scale(unit * size, unit * size * 0.5));
      c.globalAlpha = alpha * breath * (1 - night * 0.45);
      c.fillStyle = this.pattern;
      c.fillRect(-LAKE.rx * 1.15, -LAKE.ry * 1.15, LAKE.rx * 2.3, LAKE.ry * 2.3);
    }
    c.restore();
  }

  /** Anéis das gotas na água, mais fortes que os do chão. */
  drawRain(c, rain, now) {
    c.strokeStyle = "#eefbff";
    c.lineWidth = 0.8;
    for (let i = 0; i < 46 * rain; i++) {
      const time = this.still ? i / 46 : now / 800 + noise(i * 2.1), turn = Math.floor(time), age = time - turn;
      const a = noise(i * 3.7 + turn * 1.9) * TAU, r = Math.sqrt(noise(i * 5.3 + turn * 2.3)) * 0.95;
      const x = LAKE.rx * r * Math.cos(a), y = LAKE.ry * r * Math.sin(a);
      c.globalAlpha = 0.75 * (1 - age);
      c.beginPath(); c.ellipse(x, y, 1 + age * 6.5, 0.5 + age * 3.2, 0, 0, TAU); c.stroke();
      if (age < 0.16) { c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 4 * (1 - age * 5)); c.stroke(); }
    }
    c.globalAlpha = 1;
  }

  /** Quadro de um peixe, virado para a esquerda, com o centro em x, y. */
  drawFish(c, key, x, y, size, angle = 0, mirror = false) {
    if (!loaded(this.fish)) return;
    const frame = this.fish.naturalHeight, index = CONFIG.products[key].fish;
    c.save();
    c.translate(x, y);
    if (mirror) c.scale(-1, 1);
    c.rotate(angle);
    c.drawImage(this.fish, index * frame, 0, frame, frame, -size / 2, -size / 2, size, size);
    c.restore();
  }

  splash(c, x, y, age, size = 1) {
    if (age < 0 || age > 1) return;
    c.save();
    c.strokeStyle = "#f2fdff"; c.fillStyle = "#f2fdff"; c.lineWidth = 1.1;
    c.globalAlpha = 0.85 * (1 - age);
    for (const k of [1, 0.55]) { c.beginPath(); c.ellipse(x, y, (3 + age * 17 * k) * size, (1.5 + age * 8.5 * k) * size, 0, 0, TAU); c.stroke(); }
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU + 0.3, far = (4 + noise(i) * 8) * age * size, up = (11 + noise(i * 3) * 9) * (age - age * age) * 4 * 0.7 * size;
      c.beginPath(); c.arc(x + Math.cos(a) * far, y + Math.sin(a) * far * 0.5 - up, (1.3 - age * 0.7) * size, 0, TAU); c.fill();
    }
    c.restore();
  }

  drawJump(c, stock, rain, now) {
    if (this.still || !stock) return;
    if (!this.jump) {
      // A primeira espera é curta; na chuva eles saltam mais.
      if (!this.nextJump) this.nextJump = now + 2500;
      if (now < this.nextJump) return;
      const seen = Object.keys(CONFIG.fishing.fish).slice(0, 3);
      this.jump = { at: now, x: -78 + Math.random() * 60, y: -8 + Math.random() * 22, key: seen[Math.floor(Math.random() * seen.length)], way: Math.random() < 0.5 ? -1 : 1 };
    }
    const { at, x, y, key, way } = this.jump, t = (now - at) / 850;
    if (t < 1) {
      const px = x + way * (t - 0.5) * 30, py = y - Math.sin(Math.PI * t) * 24;
      this.drawFish(c, key, px, py, 21, -(0.5 - t) * -2.1, way > 0);
    }
    this.splash(c, x - way * 15, y, t * 1.1);
    this.splash(c, x + way * 15, y, (t - 0.92) * 1.1);
    if (t > 2) { this.jump = null; this.nextJump = now + (6000 + Math.random() * 11000) * (rain > 0.3 ? 0.5 : 1); }
  }

  /**
   * Vara, linha e boia. tip: ponta da vara; hand: mão; os dois em unidades de cenário, do
   * centro do lago. Desenhado na frente do personagem.
   */
  drawTackle(c, session, hand, now = performance.now()) {
    const tip = session.rodTip(hand), { bobber, phase, catching } = session, time = this.still ? 0 : now / 1000;
    // Vara: mais grossa no cabo, curvada pelo peso do peixe.
    const bend = { x: hand.x + (tip.x - hand.x) * 0.42, y: hand.y + (tip.y - hand.y) * 0.72 };
    const at = t => ({ x: (1 - t) ** 2 * hand.x + 2 * (1 - t) * t * bend.x + t * t * tip.x, y: (1 - t) ** 2 * hand.y + 2 * (1 - t) * t * bend.y + t * t * tip.y });
    const grip = { x: hand.x - (at(0.08).x - hand.x) * 1.5, y: hand.y - (at(0.08).y - hand.y) * 1.5 };
    c.save();
    c.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const a = at(i / 12), b = at((i + 1) / 12);
      for (const [color, width] of [["#5a3a1f", 2.1 - i * 0.13], ["#b98046", 1.1 - i * 0.075]]) {
        c.strokeStyle = color; c.lineWidth = Math.max(0.35, width);
        c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      }
    }
    c.strokeStyle = "#3a2a20"; c.lineWidth = 3;
    c.beginPath(); c.moveTo(grip.x, grip.y); c.lineTo(hand.x, hand.y); c.stroke();
    const reel = at(0.07);
    c.fillStyle = "#46525c"; c.beginPath(); c.arc(reel.x, reel.y + 2.4, 2.3, 0, TAU); c.fill();
    c.fillStyle = "#c9d2d6"; c.beginPath(); c.arc(reel.x - 0.4, reel.y + 2, 1.1, 0, TAU); c.fill();

    if (catching) {
      // O peixe sai da água e vem até a mão.
      const { key, t, size } = catching, end = { x: hand.x - 17, y: hand.y - 4 }, u = Math.min(1, t);
      const ease = u * u * (3 - 2 * u), x = bobber.x + (end.x - bobber.x) * ease, y = bobber.y + (end.y - bobber.y) * ease - Math.sin(Math.PI * u) * 26;
      const swing = u < 1 ? 0 : Math.sin(time * 5) * 0.10;
      this.line(c, tip, { x, y: y - size * 0.3 }, 0, "rgba(255,255,255,.85)");
      this.splash(c, bobber.x, bobber.y, t * 1.1, 1.5);
      this.drawFish(c, key, x, y, size, 1.25 + swing);
      c.restore();
      return;
    }
    if (bobber) {
      const pull = phase === "reel" ? 1 : 0;
      this.line(c, tip, { x: bobber.x, y: bobber.y - bobber.z - 3 }, pull ? 1.5 : phase === "cast" ? 5 : 15, session.tension > 0.75 ? "#ff8b70" : "rgba(255,255,255,.88)");
      if (phase !== "cast") {
        c.strokeStyle = "rgba(240,253,255,.75)"; c.lineWidth = 0.8;
        const quick = phase === "bite" || pull;
        for (let i = 0; i < 2; i++) {
          const age = this.still ? 0.4 : (time * (quick ? 1.9 : 0.55) + i / 2) % 1;
          c.globalAlpha = (1 - age) * (quick ? 0.95 : 0.6);
          c.beginPath(); c.ellipse(bobber.x, bobber.y, 3 + age * (quick ? 15 : 10), 1.5 + age * (quick ? 7.5 : 5), 0, 0, TAU); c.stroke();
        }
        c.globalAlpha = 1;
      }
      for (const { x, y, at: when, size } of session.splashes) this.splash(c, x, y, (session.clock - when) / 0.7, size);
      this.drawBobber(c, bobber);
    }
    c.restore();
  }

  line(c, from, to, sag, color) {
    c.strokeStyle = color; c.lineWidth = 0.55;
    c.beginPath(); c.moveTo(from.x, from.y);
    c.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 + sag, to.x, to.y);
    c.stroke();
  }

  /** z: altura no ar (na hora do arremesso) ou, negativa, quanto afundou. */
  drawBobber(c, { x, y, z, tilt = 0 }) {
    c.save();
    if (z <= 0) { c.beginPath(); c.rect(x - 12, y - 24, 24, 25); c.clip(); }
    c.translate(x, y - z); c.rotate(tilt); c.scale(1.25, 1.25);
    const ball = c.createRadialGradient(-1, -3.4, 0.3, 0, -2.4, 3.2);
    ball.addColorStop(0, "#ff9a86"); ball.addColorStop(0.45, "#e8402c"); ball.addColorStop(1, "#a82318");
    c.fillStyle = "#f7f4ea"; c.beginPath(); c.arc(0, -2.2, 3, 0, Math.PI); c.fill();
    c.fillStyle = ball; c.beginPath(); c.arc(0, -2.2, 3, Math.PI, TAU); c.fill();
    c.strokeStyle = "#5a1a12"; c.lineWidth = 0.35; c.beginPath(); c.moveTo(-3, -2.2); c.lineTo(3, -2.2); c.stroke();
    c.strokeStyle = "#f2b632"; c.lineWidth = 0.9; c.lineCap = "round"; c.beginPath(); c.moveTo(0, -5.2); c.lineTo(0, -8.4); c.stroke();
    c.restore();
  }

  /** Aviso da mordida, claro também de noite. */
  drawBite(c, { x, y }, now = performance.now()) {
    const pulse = this.still ? 1 : 1 + 0.09 * Math.sin(now / 70);
    c.save();
    c.translate(x, y - 30); c.scale(pulse, pulse);
    c.fillStyle = "#fff"; c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill();
    c.strokeStyle = "#e2542f"; c.lineWidth = 2; c.stroke();
    c.fillStyle = "#e2542f"; c.font = "900 15px Nunito, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("!", 0, 0.8);
    c.restore();
  }

  /** De noite, por cima da camada escura: reflexo da lua, ponta da boia acesa. */
  drawNight(c, night, cover, session, halo, now = performance.now()) {
    const time = this.still ? 0 : now / 1000;
    c.save();
    c.globalCompositeOperation = "lighter";
    const moon = night * (1 - cover);
    if (moon > 0.03) {
      for (let i = 0; i < 11; i++) {
        const y = -30 + i * 5.2, half = (5 + i * 1.1) * (0.6 + 0.4 * Math.sin(time * 1.3 + i * 1.9));
        c.globalAlpha = moon * (0.34 - i * 0.018);
        c.fillStyle = "#dfe9ff";
        c.beginPath(); c.ellipse(-86 + Math.sin(time * 0.8 + i * 1.3) * 3, y, half, 0.85, 0, 0, TAU); c.fill();
      }
    }
    if (session?.bobber && !session.catching) {
      const { x, y, z } = session.bobber;
      c.globalAlpha = night * (z < -3 ? 0.35 : 0.9);
      c.drawImage(halo, x - 11, y - z - 21, 22, 22);
    }
    c.restore();
  }

  /** Lampião do píer, no formato de itemLight (src/game/items.js). */
  static light = { radius: 118, power: 0.9, x: LANTERN.x, y: LANTERN.y + 38, bulbs: [[0, -38, 30]] };
}
