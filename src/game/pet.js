// O jeito dos bichos de estimação, o cachorro (src/game/dog.js) e o gato (src/game/critters.js):
// passeiam sozinhos, sentam onde querem, descansam no lugar deles e se abrigam nele quando chove.
// Chamados para um carinho, esperam o personagem chegar e sentam ao lado dele.
import { inTheWay, wayAside } from "./dodge.js";

export const PET_MS = 1500;
export const LONG_PET_MS = 2600;     // com a mão do personagem na cabeça dele

const REACH = { least: 1.5, most: 7 }; // tamanho de um passeio
const TRIES = 12;             // lugares sorteados para escolher aonde ir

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

/** Cada um tem o seu jeito em `style`. */
export class Pet {
  /**
   * stroll, hurry, chase: células por segundo passeando, com pressa e atrás de quem ataca
   * flee: o mesmo, saindo da frente de uma máquina
   * stopShort: a que distância para dele   stride, chaseStride: passos por célula e, na perseguição, por segundo
   * outings: [de, até] passeios entre um descanso e outro
   * beside: a que distância do personagem senta para o carinho, em cada eixo
   */
  constructor(style) {
    this.style = style;
    this.paths = null;           // src/game/paths.js, posto por src/game/farm.js
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.reset(null);
  }

  reset(animal) {
    this.animal = animal;       // {col, row} dentro do progresso salvo
    this.goal = null;
    this.path = [];             // os pontos que faltam até onde ele vai
    this.leg = null;            // o trecho em que está: { from, to, leap }, leap: passa por cima de uma cerca
    this.hurry = false;
    this.dodging = false;        // saindo da frente de uma máquina
    this.dodgedAt = -Infinity;
    this.until = 0;             // até quando fica parado
    this.checkAt = 0;
    this.home = null;           // a casinha onde ele está
    this.trips = 0;
    this.outings = Math.round(between(...this.style.outings));
    this.raining = false;
    this.coming = false;         // indo sentar ao lado do personagem
    this.moving = false;
    this.heading = 0;
    this.stride = 0;
    this.pettedAt = -Infinity;
    this.petMs = PET_MS;
    this.quarry = null;          // quem ele está espantando: o lobo ou o ratinho
    this.lastUpdate = null;
  }

  /**
   * animal e player: posições na fazenda.
   * called: o personagem está indo fazer carinho, e ele espera.
   * homes: o lugar dele em cada casinha ou cantinho, {col, row, heading}.
   * shelters(): sem casinha, onde se abrigar: [{col, row, cost}].
   * land: { cols, rows, left, top }.   spotCost(col, row): quanto o lugar é ruim para sentar; Infinity se não der.
   * route(from, to): os espaços do caminho, ou null se não houver.
   * drive: a máquina que está trabalhando (src/game/machines.js), ou null.
   */
  update(animal, player, { raining, called, homes, shelters, land, spotCost, route, drive }, now = performance.now()) {
    const opening = animal !== this.animal;
    if (opening) this.reset(animal);
    if (!animal || !player) return;
    const seconds = Math.min(0.1, (now - (this.lastUpdate ?? now)) / 1000);
    this.lastUpdate = now;

    if (this.quarry) {
      // Primeiro termina o pulo que já tinha começado.
      if (this.path.length) this.walk(this.style.hurry * seconds, player, now);
      else if (this.paths.leapOf(animal) || distance(animal, this.quarry) > this.style.stopShort) {
        this.heading = this.paths.follow(animal, this.quarry, this.style.chase, seconds).heading ?? this.heading;
      } else this.heading = headingTo(animal, this.quarry);
      this.stride += seconds * this.style.chaseStride;
      this.moving = true;
      return;
    }

    this.home = homes.find(home => distance(home, animal) < 0.06) || null;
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
      if (spotCost(animal.col, animal.row) === Infinity) this.until = Math.min(this.until, now);
    }
    if (!this.path.length && !called && now >= this.until) this.decide({ homes, shelters, land, spotCost, route }, player, now);
    if (drive && !this.coming) this.makeWay(drive, spotCost, now);
    // Com movimento reduzido, ele aparece direto no lugar.
    if (this.still && this.path.length) this.arrive();
    this.walk(this.pace * seconds, player, now);
    // Fora do caminho, ele fica olhando a máquina passar.
    if (this.dodging && !this.path.length) {
      if (drive) this.heading = headingTo(animal, drive.place); else this.dodging = false;
      if (raining) this.until = Math.min(this.until, now + 1500);
    }
  }

  get pace() { return this.path.length && this.dodging ? this.style.flee : this.hurry ? this.style.hurry : this.style.stroll; }

  /** Sai da frente da máquina que vem vindo. No lugar dele, na casinha, espera ela passar. */
  makeWay(drive, spotCost, now) {
    if (this.home && !this.path.length || !inTheWay(drive, this.animal, this.path, this.pace)) return;
    if (this.home) { this.stop(); this.until = now + 1000; return; }
    // Já está correndo: dá um tempo antes de mudar de ideia.
    if (this.dodging && this.path.length && now - this.dodgedAt < 300) return;
    // No meio de um pulo, primeiro chega ao chão.
    const landing = this.leaping ? this.path[0] : null;
    const way = wayAside(drive, landing || this.animal, this.style.flee, { paths: this.paths, spotCost });
    if (!way?.length) return;
    this.go(landing ? [landing, ...way] : way);
    this.dodging = true;
    this.dodgedAt = now;
  }

  /** Anda pelo caminho. Ao chegar, decide quanto tempo fica. */
  walk(budget, player, now) {
    const { animal } = this;
    const going = this.moving || this.coming;
    this.moving = this.path.length > 0;
    while (this.path.length && budget > 0) {
      const [target] = this.path;
      if (this.leg?.to !== target) this.leg = { from: { col: animal.col, row: animal.row }, to: target, leap: this.paths.crosses(animal, target) };
      const left = distance(animal, target), step = Math.min(left, budget);
      if (left > 0.02) this.heading = headingTo(animal, target);
      if (left > 0) {
        animal.col += (target.col - animal.col) * step / left;
        animal.row += (target.row - animal.row) * step / left;
        this.stride += step * this.style.stride;
      }
      budget -= step;
      if (left - step < 0.001) this.path.shift();
    }
    if (this.path.length || !going) return;
    this.moving = false;
    if (this.coming) {
      this.coming = false;
      this.pet(LONG_PET_MS, now);
      this.heading = headingTo(animal, player);
      this.until = now + LONG_PET_MS + 1500;
      return;
    }
    const mat = this.goal?.heading !== undefined && distance(animal, this.goal) < 0.01;
    if (mat) { this.trips = 0; this.outings = Math.round(between(...this.style.outings)); }
    this.heading = mat ? this.goal.heading : this.facing(player);
    this.until = now + (mat ? between(25000, 45000) : between(4000, 11000));
  }

  /** Aparece direto no fim do caminho. */
  arrive() {
    if (this.path.length) Object.assign(this.animal, { col: this.path.at(-1).col, row: this.path.at(-1).row });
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

  /** Para onde está ou, no meio de um pulo, assim que chega ao chão. */
  stop() { this.path = this.leaping ? this.path.slice(0, 1) : []; this.moving = false; }
  get leaping() { return this.path.length > 0 && this.leg?.to === this.path[0] && this.leg.leap; }
  go(path, hurry = false) { this.path = path; this.goal = path.at(-1); this.hurry = hurry; this.dodging = false; }

  /** O espaço na frente de uma casinha: o tapete fica um pouco para o lado dele. */
  static doorOf(home) { return { col: Math.ceil(home.col), row: Math.ceil(home.row) }; }

  /** O da casinha onde ele está, ou null. */
  get door() { return this.home && Pet.doorOf(this.home); }

  /** O caminho até um espaço. Da casinha, ele sai pela frente. */
  wayTo(goal, route) {
    const { door } = this;
    if (!door) return route(this.animal, goal);
    const way = route(door, goal);
    return way && [door, ...way];
  }

  /** O caminho até o tapete da casinha mais perto que ele alcança. */
  wayHome(homes, route) {
    for (const home of [...homes].sort((a, b) => distance(a, this.animal) - distance(b, this.animal))) {
      const way = this.wayTo(Pet.doorOf(home), route);
      if (way) return [...way, home];
    }
    return null;
  }

  /** Na chuva: a casinha ou, sem ela, o abrigo mais perto. Vazio se já está abrigado; null se não há. */
  wayToShelter(homes, shelters, spotCost, route) {
    if (this.home) return [];
    const way = this.wayHome(homes, route);
    if (way) return way;
    const spots = shelters().map(spot => ({ spot, cost: spot.cost + distance(spot, this.animal) + spotCost(spot.col, spot.row) })).sort((a, b) => a.cost - b.cost);
    for (const { spot, cost } of spots) {
      if (distance(spot, this.animal) < 0.1) return [];
      const path = cost < Infinity && this.wayTo(spot, route);
      if (path) return path;
    }
    return null;
  }

  /** Um passeio até um lugar livre, de preferência longe dos canteiros e das cercas. */
  outing({ cols, rows, left, top }, player, spotCost, route) {
    const spots = [];
    for (let i = 0; i < TRIES; i++) {
      const spot = { col: Math.floor(Math.random() * cols) - left, row: Math.floor(Math.random() * rows) - top };
      const far = distance(spot, this.animal), cost = spotCost(spot.col, spot.row);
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
    const { beside } = this.style;
    const [spot] = [1, -1].map(way => ({ col: player.col + way * beside - 0.02, row: player.row - way * beside - 0.02 }))
      .map(spot => ({ spot, cost: Math.min(9, spotCost(spot.col, spot.row)) + distance(spot, this.animal) }))
      .sort((a, b) => a.cost - b.cost).map(({ spot }) => spot);
    const { points, short } = this.paths.plan(this.animal, spot, true);
    this.go(short ? [spot] : points, true);
    this.coming = true;
    return spot;
  }

  /** Sentado, olha para quem joga, um pouco virado para o personagem. */
  facing(player) {
    const side = (this.animal.col - player.col) - (this.animal.row - player.row);
    return Math.abs(side) < 0.4 ? 0 : -Math.sign(side) * Math.PI / 4;
  }

  /** Corre atrás de quem ataca a fazenda; com null, volta a passear. */
  chase(quarry) {
    if (quarry === this.quarry) return;
    const leap = this.quarry && this.animal && this.paths.leapOf(this.animal);
    this.quarry = quarry;
    this.stop();
    if (leap) { this.path = [leap.to]; this.goal = leap.to; this.leg = { ...leap, leap: true }; }
    this.home = null;
    this.coming = false;
    this.until = 0;
  }

  /** ms: quanto dura. */
  pet(ms = PET_MS, now = performance.now()) { this.pettedAt = now; this.petMs = ms; this.until = Math.max(this.until, now + ms); }
  /** Quanto do carinho já passou, de 0 a 1. */
  petted(now = performance.now()) { return Math.min(1, (now - this.pettedAt) / this.petMs); }
}
