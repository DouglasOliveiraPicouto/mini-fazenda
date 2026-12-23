// O vendedor viajante na fazenda: a carroça na beira do terreno, a chegada e a partida.
// As regras estão em src/systems/trader.js. Medidas em unidades da fazenda, a partir da carroça no chão.
import { drawBadge } from "./items.js";

const CART_URL = new URL("../../assets/vendedor-carroca.webp", import.meta.url).href;
const PERSON_URL = new URL("../../assets/vendedor.webp", import.meta.url).href;
/** Lugar fixo, atrás da fazenda, onde o terreno não cresce. */
export const TRADER_SPOT = { col: 2.55, row: -1.7 };
const FEET = { x: 0.5, y: 0.7706 };   // o chão, dentro dos quadros
const CART_BOX = 142, PERSON_BOX = 88, PERSON = { x: 16, y: 29 }; // onde ele fica, ao lado da roda da frente
const FRAME = 288, COLS = 6, IDLE = 8, WAVE = 16, IDLE_MS = 380, WAVE_MS = 170;
const WAVE_EVERY = 9000;
const ROLL_MS = 3800, ROLL_CELLS = 3.2; // chega pela direita e vai embora pela esquerda
const BUBBLE = { x: -12, y: -112 };
const LIGHT = { radius: 125, power: 0.8, bulbs: [[-34, -48, 13], [-8, -35, 13]] };

export class TraderSprites {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.here = false;
    this.changed = -Infinity;       // quando começou a chegar ou a ir embora
    this.goodbye = null;            // quando começou a acenar, depois de vender tudo
    this.mask = null;
    this.onReady = onReady;
  }

  /** As imagens só são carregadas quando ele aparece pela primeira vez. */
  load() {
    if (this.cart) return;
    this.cart = new Image(); this.person = new Image();
    this.cart.onload = () => { this.buildMask(); this.onReady(); };
    this.person.onload = () => this.onReady();
    for (const image of [this.cart, this.person]) image.onerror = () => console.warn("Não foi possível carregar o vendedor viajante.");
    this.cart.src = CART_URL; this.person.src = PERSON_URL;
  }

  /** moving: mostra a chegada ou a partida; sem isso, ele já estava ali. */
  set(here, moving) {
    if (here === this.here) return;
    if (here) { this.load(); this.goodbye = null; }
    this.here = here;
    this.changed = moving && !this.still ? performance.now() : -Infinity;
  }

  /** Vendeu tudo: acena sem parar até sumir. */
  wave() { this.goodbye ??= performance.now(); }

  /** De 0, longe, a 1, no lugar. */
  progress(now = performance.now()) {
    const t = Math.max(0, Math.min(1, (now - this.changed) / ROLL_MS));
    return this.here ? t : 1 - t;
  }
  get moving() { const t = this.progress(); return t > 0 && t < 1; }
  get visible() { return !!this.cart?.naturalWidth && this.progress() > 0; }
  /** Já parou e atende quem tocar nele. */
  get ready() { return this.here && this.progress() >= 1; }

  /** Onde a carroça está agora, em espaços. */
  spot() {
    const far = (1 - this.progress()) ** 2 * ROLL_CELLS;
    return { col: TRADER_SPOT.col + (this.here ? far : -far), row: TRADER_SPOT.row };
  }
  /** Luz das lanternas, no formato de itemLight. */
  get light() { const t = this.progress(); return { ...LIGHT, radius: LIGHT.radius * t || 1, power: LIGHT.power * t }; }

  buildMask() {
    const size = 48, canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(this.cart, 0, 0, size, size);
    this.mask = { size, alpha: g.getImageData(0, 0, size, size).data };
  }

  draw(c, x, y, scale, now = performance.now()) {
    const t = this.progress(now), bob = this.moving ? Math.abs(Math.sin(now / 130)) * 1.6 : 0;
    c.save();
    c.globalAlpha *= Math.min(1, t * 2.2);
    c.translate(x, y);
    c.scale(scale, scale);
    c.fillStyle = "rgba(52,78,40,.22)";
    c.beginPath(); c.ellipse(-4, -2, 50, 19, 0.46, 0, Math.PI * 2); c.fill();
    c.drawImage(this.cart, -CART_BOX * FEET.x, -CART_BOX * FEET.y - bob, CART_BOX, CART_BOX);
    if (this.person.naturalWidth) {
      const since = now - this.changed - ROLL_MS, turn = (this.changed === -Infinity ? now : Math.max(0, since)) % WAVE_EVERY;
      const leaving = this.goodbye !== null, waving = !this.still && (leaving || t === 1 && turn < WAVE * WAVE_MS);
      const frame = waving ? IDLE + Math.floor((leaving ? now - this.goodbye : turn) / WAVE_MS) % WAVE : this.still ? 0 : Math.floor(now / IDLE_MS) % IDLE;
      const step = this.moving ? Math.abs(Math.sin(now / 170)) * 2.4 : 0;
      c.fillStyle = "rgba(52,78,40,.22)";
      c.beginPath(); c.ellipse(PERSON.x, PERSON.y - 1, 15, 5, 0, 0, Math.PI * 2); c.fill();
      c.drawImage(this.person, frame % COLS * FRAME, Math.floor(frame / COLS) * FRAME, FRAME, FRAME,
        PERSON.x - PERSON_BOX * FEET.x, PERSON.y - PERSON_BOX * FEET.y - step, PERSON_BOX, PERSON_BOX);
    }
    c.restore();
  }

  /** Balão que chama a atenção até a pessoa ver o que ele trouxe. */
  drawBubble(c, x, y, scale, now = performance.now()) {
    const bob = this.still ? 0 : Math.sin(now / 420) * 1.6;
    drawBadge(c, x + BUBBLE.x * scale, y + (BUBBLE.y + bob) * scale, scale, { emoji: this.goodbye === null ? "🧳" : "👋" }, 1);
  }

  /** dx, dy: distância do toque até a carroça no chão. */
  hit(dx, dy, bubble) {
    if (!this.ready) return false;
    if (bubble && Math.hypot(dx - BUBBLE.x, dy - BUBBLE.y) < 19) return true;
    if (Math.abs(dx - PERSON.x) < 17 && dy < PERSON.y + 5 && dy > PERSON.y - 66) return true;
    if (!this.mask) return false;
    const { size, alpha } = this.mask, px = Math.floor((dx / CART_BOX + FEET.x) * size), py = Math.floor((dy / CART_BOX + FEET.y) * size);
    return px >= 0 && py >= 0 && px < size && py < size && alpha[(py * size + px) * 4 + 3] > 60;
  }
}
