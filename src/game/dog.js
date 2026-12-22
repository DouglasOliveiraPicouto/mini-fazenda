// O cachorro da fazenda: anda atrás do personagem, senta por perto e gosta de carinho.
// Com uma casinha, descansa nela quando o personagem fica parado.
// Os quadros são gravados de um modelo 3D, em cinco direções; as outras três são espelhadas.
const SHEET_URL = new URL("../../assets/cachorro-sprites.webp", import.meta.url).href;

const FRAME = 192;            // pixels de cada quadro na imagem
const SHEET_COLS = 8;
const BOX = 66;               // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.805 };
const POSE_FRAMES = 8;        // cada direção tem 8 quadros correndo e 8 sentado
const SIT_MS = 95;
export const PET_MS = 1500;

// Distâncias em células, velocidades em células por segundo.
const FOLLOW_FROM = 1.15;     // mais longe que isso, ele vem atrás
const FOLLOW_UNTIL = 0.8;
const SETTLE_MS = 500;        // tempo do personagem parado até ele escolher onde sentar
const HOME_MS = 8000;         // tempo do personagem parado até ele ir para a casinha
const MIN_SPEED = 2.6;
const MAX_SPEED = 9;
const CHASE_SPEED = 7;
/** Lugares ao lado e à frente do personagem, onde um não esconde o outro. */
const SPOTS = [[0.55, -0.55], [-0.55, 0.55], [0.95, -0.15], [-0.15, 0.95], [0.9, 0.9]];

const distance = (a, b) => Math.hypot(a.col - b.col, a.row - b.row);
/** Ângulo na tela: 0 = de frente, positivo = para a direita. */
const headingTo = (from, to) => Math.atan2((to.col - from.col) - (to.row - from.row), (to.col - from.col) + (to.row - from.row));

/** Balãozinho de fala, como o latido. */
export function drawShout(c, text, x, y) {
  c.save();
  c.font = "900 11px Nunito, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
  c.lineWidth = 3.5; c.strokeStyle = "#fff"; c.strokeText(text, x, y);
  c.fillStyle = "#b4442c"; c.fillText(text, x, y);
  c.restore();
}

/** Corações de quem ganhou carinho. progress: de 0 a 1. */
export function drawHearts(c, progress, height = 44) {
  c.save();
  c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "#e5484d";
  [[-11, 0, 11], [9, 0.12, 14], [0, 0.26, 10]].forEach(([dx, delay, size]) => {
    const t = (progress - delay) / (1 - delay);
    if (t <= 0) return;
    c.globalAlpha = Math.min(1, (1 - t) * 2.5);
    c.font = `${size}px serif`;
    c.fillText("❤️", dx, -height - t * 24);
  });
  c.restore();
}

export class Dog {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.sheet = new Image();
    this.sheet.onload = onReady;
    this.sheet.onerror = () => console.warn("Não foi possível carregar a imagem do cachorro.");
    this.sheet.src = SHEET_URL;
    this.reset(null);
  }

  reset(dog) {
    this.dog = dog;             // {col, row} dentro do progresso salvo
    this.trail = [];            // por onde o personagem passou e ele ainda não
    this.spot = null;
    this.home = null;            // casinha onde ele está descansando
    this.moving = false;
    this.standing = false;       // de pé, pronto para andar
    this.following = false;
    this.heading = 0;
    this.stride = 0;
    this.playerStillSince = null;
    this.pettedAt = -Infinity;
    this.quarry = null;          // o lobo que ele está espantando
    this.lastUpdate = null;
  }

  /**
   * dog e player: posições na fazenda. walking e busy: o personagem está andando; está
   * andando ou trabalhando.
   * spotCost(col, row): quanto o lugar é ruim para sentar; Infinity se não der.
   * homes: o tapete na frente de cada casinha, {col, row, heading}.
   */
  update(dog, player, { walking, busy }, spotCost, homes = [], now = performance.now()) {
    if (dog !== this.dog) this.reset(dog);
    if (!dog || !player) return;
    const seconds = Math.min(0.1, (now - (this.lastUpdate ?? now)) / 1000);
    this.lastUpdate = now;

    if (this.quarry) {
      const left = distance(dog, this.quarry), step = Math.min(Math.max(0, left - 0.9), CHASE_SPEED * seconds);
      if (left > 0.02) this.heading = headingTo(dog, this.quarry);
      dog.col += (this.quarry.col - dog.col) * step / (left || 1);
      dog.row += (this.quarry.row - dog.row) * step / (left || 1);
      this.stride += seconds * 24;
      this.moving = true;
      return;
    }

    const last = this.trail.at(-1);
    if (!last || distance(last, player) > 0.2) this.trail.push({ col: player.col, row: player.row });
    if (busy) { this.playerStillSince = null; this.spot = null; }
    else this.playerStillSince ??= now;

    const away = distance(dog, player);
    if (away > FOLLOW_FROM && !this.spot) this.following = true;
    this.standing = walking;
    if (away < FOLLOW_UNTIL && !walking) { this.following = false; this.trail.length = 0; }

    if (!this.following && !this.spot && this.playerStillSince !== null && now - this.playerStillSince > SETTLE_MS) {
      this.spot = this.chooseSpot(player, spotCost);
    }
    // Parado há mais tempo, vai para a casinha mais perto; quando o personagem anda, ele volta.
    if (this.home && !homes.some(home => distance(home, this.home) < 0.01)) { this.home = null; this.spot = null; }
    if (busy) this.home = null;
    else if (homes.length && !this.home && now - this.playerStillSince > HOME_MS) {
      this.home = homes.map(home => ({ home, away: distance(home, dog) })).sort((a, b) => a.away - b.away)[0].home;
      this.spot = this.home; this.following = false; this.trail.length = 0;
    }
    // Com movimento reduzido, ele aparece direto no lugar.
    if (this.still && this.playerStillSince !== null) {
      const { col, row } = this.home || this.chooseSpot(player, spotCost);
      Object.assign(dog, { col, row });
      this.trail.length = 0; this.following = false; this.moving = false; this.standing = false;
      this.heading = this.restHeading(player);
      return;
    }

    // Andando juntos, ele acerta o passo e mantém distância; depois, chega até o lugar dele.
    const speed = walking ? (away - FOLLOW_UNTIL) * 9 : Math.max(MIN_SPEED, away * 3.2);
    let budget = Math.max(0, Math.min(MAX_SPEED, speed)) * seconds;
    const wanted = this.following || (this.spot && distance(dog, this.spot) > 0.02);
    this.moving = !!wanted;
    while (wanted && budget > 0) {
      const target = this.following ? this.trail[0] || player : this.spot;
      const left = distance(dog, target);
      if (left > 0.02) this.heading = headingTo(dog, target);
      const step = Math.min(left, budget);
      if (left > 0) {
        dog.col += (target.col - dog.col) * step / left;
        dog.row += (target.row - dog.row) * step / left;
        this.stride += Math.min(step * 8, seconds * 28);
      }
      budget -= step;
      if (left - step > 0.001) break;
      if (!this.following || !this.trail.length) break;
      this.trail.shift();
    }
    if (!this.moving && !this.standing) this.heading = this.restHeading(player);
  }

  /** Sentado, olha para quem joga, um pouco virado para o personagem. */
  restHeading(player) {
    if (this.home) return this.home.heading;
    const side = (this.dog.col - player.col) - (this.dog.row - player.row);
    return Math.abs(side) < 0.4 ? 0 : -Math.sign(side) * Math.PI / 4;
  }

  chooseSpot(player, spotCost) {
    let best = { col: this.dog.col, row: this.dog.row }, bestCost = Infinity;
    SPOTS.forEach(([col, row], index) => {
      const spot = { col: player.col + col, row: player.row + row };
      const cost = spotCost(spot.col, spot.row) + index * 0.4 + distance(spot, this.dog) * 0.5;
      if (cost < bestCost) { best = spot; bestCost = cost; }
    });
    return best;
  }

  /** Corre atrás do lobo; com null, volta para perto do personagem. */
  chase(quarry) {
    if (quarry === this.quarry) return;
    this.quarry = quarry;
    this.trail.length = 0;
    this.spot = null;
    this.home = null;
    this.following = !quarry;
  }

  pet(now = performance.now()) { this.pettedAt = now; }

  get ready() { return this.sheet.complete && this.sheet.naturalWidth > 0; }

  /** x, y: ponto de apoio no chão. scale: escala da fazenda. */
  /** lift: altura do pulo sobre uma cerca baixa. */
  draw(c, x, y, scale, lift = 0, now = performance.now()) {
    const turn = Math.atan2(Math.sin(this.heading), Math.cos(this.heading));
    const direction = Math.round(Math.abs(turn) / (Math.PI / 4));
    const pose = this.moving || this.standing
      ? Math.floor(this.stride) % POSE_FRAMES
      : POSE_FRAMES + (this.still ? 0 : Math.floor(now / SIT_MS) % POSE_FRAMES);
    const frame = direction * POSE_FRAMES * 2 + pose;
    const petted = (now - this.pettedAt) / PET_MS, happy = petted < 1;
    const hop = happy && !this.still ? Math.abs(Math.sin(petted * Math.PI * 4)) * 5 * (1 - petted) : 0;

    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.fillStyle = "rgba(52,78,40,.24)";
    c.beginPath(); c.ellipse(0, 0, 15, 6.5, 0, 0, Math.PI * 2); c.fill();
    c.translate(0, -lift);
    if (this.ready) {
      c.save();
      if (turn > 0) c.scale(-1, 1);
      c.drawImage(this.sheet, (frame % SHEET_COLS) * FRAME, Math.floor(frame / SHEET_COLS) * FRAME, FRAME, FRAME, -BOX * FEET.x, -BOX * FEET.y - hop, BOX, BOX);
      c.restore();
    }
    if (happy) drawHearts(c, petted);
    if (this.quarry && Math.floor(now / 350) % 2 === 0) drawShout(c, "Au!", 14, -46);
    c.restore();
  }

  /** dx, dy: distância do toque até os pés, em unidades da fazenda. */
  hit(dx, dy) { return Math.abs(dx) < 17 && dy > -42 && dy < 7; }
}
