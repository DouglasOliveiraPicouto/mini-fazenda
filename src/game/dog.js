// O cachorro da fazenda: passeia sozinho, senta onde quer, descansa na casinha e se abriga nela
// quando chove. Ao ser chamado para um carinho, espera o personagem chegar e senta ao lado dele.
// Os quadros são gravados de um modelo 3D, em cinco direções; as outras três são espelhadas.
const SHEET_URL = new URL("../../assets/cachorro-sprites.webp", import.meta.url).href;

const FRAME = 192;            // pixels de cada quadro na imagem
const SHEET_COLS = 8;
const BOX = 66;               // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.805 };
const POSE_FRAMES = 8;        // cada direção tem 8 quadros correndo e 8 sentado
const SIT_MS = 95;
export const PET_MS = 1500;
const LONG_PET_MS = 2600;     // com a mão do personagem na cabeça dele

// Distâncias em células, velocidades em células por segundo.
const STROLL_SPEED = 1.3;
const HURRY_SPEED = 3.2;      // fugindo da chuva ou indo receber carinho
const CHASE_SPEED = 7;
const STRIDE = 8;             // quadros por célula andada
const REACH = { least: 1.5, most: 7 }; // tamanho de um passeio
const TRIES = 12;             // lugares sorteados para escolher aonde ir
const OUTINGS = [3, 6];       // passeios entre um descanso e outro na casinha
/** Ao lado do personagem na tela, um pouco atrás, para a mão aparecer na frente dele. */
const PET_SPOTS = [{ col: 0.35, row: -0.39 }, { col: -0.39, row: 0.35 }];

const between = (least, most) => least + Math.random() * (most - least);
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
    this.goal = null;
    this.path = [];             // os pontos que faltam até onde ele vai
    this.hurry = false;
    this.until = 0;             // até quando fica parado
    this.checkAt = 0;
    this.home = null;           // a casinha onde ele está
    this.trips = 0;
    this.outings = Math.round(between(...OUTINGS));
    this.raining = false;
    this.coming = false;         // indo sentar ao lado do personagem
    this.moving = false;
    this.heading = 0;
    this.stride = 0;
    this.pettedAt = -Infinity;
    this.petMs = PET_MS;
    this.quarry = null;          // o lobo que ele está espantando
    this.lastUpdate = null;
  }

  /**
   * dog e player: posições na fazenda.
   * called: o personagem está indo fazer carinho, e ele espera.
   * homes: o tapete na frente de cada casinha, {col, row, heading}.
   * shelters(): sem casinha, onde se abrigar: [{col, row, cost}].
   * land: { cols, rows, left, top }.   spotCost(col, row): quanto o lugar é ruim para sentar; Infinity se não der.
   * route(from, to): os espaços do caminho, ou null se não houver.
   */
  update(dog, player, { raining, called, homes, shelters, land, spotCost, route }, now = performance.now()) {
    const opening = dog !== this.dog;
    if (opening) this.reset(dog);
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

    this.home = homes.find(home => distance(home, dog) < 0.06) || null;
    if (opening) {
      this.until = now + between(2000, 6000);
      // Quem abre o jogo no meio da chuva já o encontra abrigado.
      if (raining) {
        this.path = this.wayToShelter(homes, shelters, spotCost, route) || [];
        this.arrive();
      }
    } else if (raining !== this.raining) {
      if (!this.coming) this.stop();
      this.until = now + (raining ? between(200, 1200) : between(2000, 8000));
    }
    this.raining = raining;

    if (called && !this.coming) {
      this.stop();
      this.until = now + 1500;
      this.heading = this.home ? this.home.heading : this.facing(player);
    }
    // Algo foi colocado em cima do lugar em que ele está.
    if (!this.path.length && !this.home && now > this.checkAt) {
      this.checkAt = now + 1000;
      if (spotCost(dog.col, dog.row) === Infinity) this.until = Math.min(this.until, now);
    }
    if (!this.path.length && !called && now >= this.until) this.decide({ homes, shelters, land, spotCost, route }, player, now);
    // Com movimento reduzido, ele aparece direto no lugar.
    if (this.still && this.path.length) this.arrive();
    this.walk((this.hurry ? HURRY_SPEED : STROLL_SPEED) * seconds, player, now);
  }

  /** Anda pelo caminho. Ao chegar, decide quanto tempo fica. */
  walk(budget, player, now) {
    const { dog } = this;
    const going = this.moving || this.coming;
    this.moving = this.path.length > 0;
    while (this.path.length && budget > 0) {
      const [target] = this.path, left = distance(dog, target), step = Math.min(left, budget);
      if (left > 0.02) this.heading = headingTo(dog, target);
      if (left > 0) {
        dog.col += (target.col - dog.col) * step / left;
        dog.row += (target.row - dog.row) * step / left;
        this.stride += step * STRIDE;
      }
      budget -= step;
      if (left - step < 0.001) this.path.shift();
    }
    if (this.path.length || !going) return;
    this.moving = false;
    if (this.coming) {
      this.coming = false;
      this.pet(LONG_PET_MS, now);
      this.heading = headingTo(dog, player);
      this.until = now + LONG_PET_MS + 1500;
      return;
    }
    const mat = this.goal?.heading !== undefined && distance(dog, this.goal) < 0.01;
    if (mat) { this.trips = 0; this.outings = Math.round(between(...OUTINGS)); }
    this.heading = mat ? this.goal.heading : this.facing(player);
    this.until = now + (mat ? between(25000, 45000) : between(4000, 11000));
  }

  /** Aparece direto no fim do caminho. */
  arrive() {
    if (this.path.length) Object.assign(this.dog, { col: this.path.at(-1).col, row: this.path.at(-1).row });
    this.path = [];
    this.moving = true; // `walk` completa a chegada
  }

  /** Escolhe o que fazer agora que está parado. */
  decide({ homes, shelters, land, spotCost, route }, player, now) {
    if (this.raining) {
      const way = this.wayToShelter(homes, shelters, spotCost, route);
      if (way?.length) this.go(way, true); else this.until = now + 3000;
      return;
    }
    if (this.trips >= this.outings && !this.home) {
      const way = this.wayHome(homes, route);
      if (way) { this.go(way); return; }
    }
    const way = this.outing(land, player, spotCost, route);
    if (way) { this.trips++; this.go(way); } else this.until = now + 3000;
  }

  stop() { this.path = []; this.moving = false; }
  go(path, hurry = false) { this.path = path; this.goal = path.at(-1); this.hurry = hurry; }

  /** O espaço na frente de uma casinha: o tapete fica um pouco para o lado dele. */
  static doorOf(home) { return { col: Math.ceil(home.col), row: Math.ceil(home.row) }; }

  /** O da casinha onde ele está, ou null. */
  get door() { return this.home && Dog.doorOf(this.home); }

  /** O caminho até um espaço. Da casinha, ele sai pela frente. */
  wayTo(goal, route) {
    const { door } = this;
    if (!door) return route(this.dog, goal);
    const way = route(door, goal);
    return way && [door, ...way];
  }

  /** O caminho até o tapete da casinha mais perto que ele alcança. */
  wayHome(homes, route) {
    for (const home of [...homes].sort((a, b) => distance(a, this.dog) - distance(b, this.dog))) {
      const way = this.wayTo(Dog.doorOf(home), route);
      if (way) return [...way, home];
    }
    return null;
  }

  /** Na chuva: a casinha ou, sem ela, o abrigo mais perto. Vazio se já está abrigado; null se não há. */
  wayToShelter(homes, shelters, spotCost, route) {
    if (this.home) return [];
    const way = this.wayHome(homes, route);
    if (way) return way;
    const spots = shelters().map(spot => ({ spot, cost: spot.cost + distance(spot, this.dog) })).sort((a, b) => a.cost - b.cost);
    for (const { spot } of spots) {
      if (distance(spot, this.dog) < 0.1) return [];
      const path = spotCost(spot.col, spot.row) < Infinity && this.wayTo(spot, route);
      if (path) return path;
    }
    return null;
  }

  /** Um passeio até um lugar livre, de preferência longe dos canteiros e das cercas. */
  outing({ cols, rows, left, top }, player, spotCost, route) {
    const spots = [];
    for (let i = 0; i < TRIES; i++) {
      const spot = { col: Math.floor(Math.random() * cols) - left, row: Math.floor(Math.random() * rows) - top };
      const far = distance(spot, this.dog), cost = spotCost(spot.col, spot.row);
      if (far < REACH.least || far > REACH.most || cost === Infinity || distance(spot, player) < 1) continue;
      spots.push({ spot, cost });
    }
    for (const { spot } of spots.sort((a, b) => a.cost - b.cost).slice(0, 3)) {
      const way = this.wayTo(spot, route);
      if (way?.length) return way;
    }
    return null;
  }

  /** O personagem chegou: ele vem sentar ao lado para receber o carinho. Devolve o lugar. */
  comeTo(player, spotCost) {
    const [spot] = PET_SPOTS.map(({ col, row }) => ({ col: player.col + col, row: player.row + row }))
      .map(spot => ({ spot, cost: Math.min(9, spotCost(spot.col, spot.row)) + distance(spot, this.dog) }))
      .sort((a, b) => a.cost - b.cost).map(({ spot }) => spot);
    this.go([spot], true);
    this.coming = true;
    return spot;
  }

  /** Sentado, olha para quem joga, um pouco virado para o personagem. */
  facing(player) {
    const side = (this.dog.col - player.col) - (this.dog.row - player.row);
    return Math.abs(side) < 0.4 ? 0 : -Math.sign(side) * Math.PI / 4;
  }

  /** Corre atrás do lobo; com null, volta a passear. */
  chase(quarry) {
    if (quarry === this.quarry) return;
    this.quarry = quarry;
    this.stop();
    this.coming = false;
    this.until = 0;
  }

  /** ms: quanto dura. */
  pet(ms = PET_MS, now = performance.now()) { this.pettedAt = now; this.petMs = ms; this.until = Math.max(this.until, now + ms); }
  /** Quanto do carinho já passou, de 0 a 1. */
  petted(now = performance.now()) { return Math.min(1, (now - this.pettedAt) / this.petMs); }

  get ready() { return this.sheet.complete && this.sheet.naturalWidth > 0; }

  /** x, y: ponto de apoio no chão. scale: escala da fazenda. */
  /** lift: altura do pulo sobre uma cerca baixa. */
  draw(c, x, y, scale, lift = 0, now = performance.now()) {
    const turn = Math.atan2(Math.sin(this.heading), Math.cos(this.heading));
    const direction = Math.round(Math.abs(turn) / (Math.PI / 4));
    const pose = this.moving
      ? Math.floor(this.stride) % POSE_FRAMES
      : POSE_FRAMES + (this.still ? 0 : Math.floor(now / SIT_MS) % POSE_FRAMES);
    const frame = direction * POSE_FRAMES * 2 + pose;
    const petted = this.petted(now), happy = petted < 1, held = this.petMs === LONG_PET_MS;
    // Com a mão do personagem na cabeça, ele fica quietinho.
    const hop = happy && !held && !this.still ? Math.abs(Math.sin(petted * Math.PI * 4)) * 5 * (1 - petted) : 0;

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
    if (happy) drawHearts(c, held ? petted * 2 % 1 : petted);
    if (this.quarry && Math.floor(now / 350) % 2 === 0) drawShout(c, "Au!", 14, -46);
    c.restore();
  }

  /** dx, dy: distância do toque até os pés, em unidades da fazenda. */
  hit(dx, dy) { return Math.abs(dx) < 17 && dy > -42 && dy < 7; }
}
