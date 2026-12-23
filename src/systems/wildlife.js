// Os bichos da mata atrás da fazenda: lobo, ratinho, corvos e passarinhos.
// Ela fica vazia quase sempre; de vez em quando um deles, um por vez, passa por ali e some.
// Quando um ataca, `take` diz a src/systems/dangers.js de onde ele parte, e `refuge`, para
// onde ele foge.
//
// As posições são em espaços, contados do canto de trás da fazenda: não mudam quando o
// terreno cresce. A mata fica onde coluna + linha é negativo.
const COL = 38, ROW = 19;         // meia célula, em unidades de cenário
const POND = { x: 150, y: 70 };   // volta que se dá na lagoa
const EDGE = { left: -300, right: 340 };
const MARGIN = 50;               // folga além da beirada da tela, para o bicho inteiro sumir
const PATH = -18;                 // por onde andam os que chegam, à frente das árvores do fundo
const PERCH = 2.05;               // altura da copa das árvores pequenas, em espaços
const WALK = { wolf: 1.5, mouse: 2.9 }, FLY = { crow: 3, bird: 3.4 };
/** Segundos entre uma aparição e outra, e quanto cada um para no meio do passeio. */
const EVERY = [25, 60], FIRST = [8, 16];
const REST = { wolf: [3, 5], mouse: [0.8, 2], crow: [3, 6], bird: [3, 6] };
/** Quem aparece mais. De noite, só os que andam no chão. */
const CHANCES = { bird: 4, crow: 2, mouse: 2, wolf: 2 };
const SKY = 3.4;                  // altura de quem só passa voando, em espaços
const SKY_BAND = [-70, -25];      // por onde voam, atrás da fazenda

const between = ([from, to]) => from + Math.random() * (to - from);
const pick = list => list[Math.floor(Math.random() * list.length)];
const flies = kind => kind === "crow" || kind === "bird";
const distance = (a, b) => Math.hypot(a.col - b.col, a.row - b.row);
const headingTo = (from, to) => Math.atan2((to.col - from.col) - (to.row - from.row), (to.col - from.col) + (to.row - from.row));
/** Entre espaços e unidades de cenário, as mesmas de src/game/scenery.js. */
export const toScene = ({ col, row }) => ({ x: (col - row) * COL, y: (col + row + 1) * ROW });
export const toCell = ({ x, y }) => ({ col: (x / COL + y / ROW - 1) / 2, row: (y / ROW - 1 - x / COL) / 2 });
/** Mais perto do horizonte, menor. Na fazenda, sempre o tamanho normal. */
export const farScale = spot => Math.max(0.7, Math.min(1, 1 + toScene(spot).y * 0.0032));

/** Para onde ir agora, a pé, para chegar a `target` dando a volta na lagoa. */
export function aroundPond(from, target, pond) {
  if (!pond) return target;
  const center = toScene(pond), flat = spot => { const { x, y } = toScene(spot); return [(x - center.x) / POND.x, (y - center.y) / POND.y]; };
  const [ax, ay] = flat(from), [bx, by] = flat(target), dx = bx - ax, dy = by - ay, length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
  let x = ax + dx * t, y = ay + dy * t, near = Math.hypot(x, y);
  if (t <= 0 || t >= 1 || near >= 1) return target;
  if (near < 0.01) { x = -dy; y = dx; near = Math.hypot(x, y); }
  return toCell({ x: center.x + x / near * POND.x * 1.25, y: center.y + y / near * POND.y * 1.25 });
}

/** De um lado ao outro da mata, passa por trás do canto da fazenda, sem cortar por dentro. */
function aroundFarm(from, target) {
  const a = toScene(from), b = toScene(target);
  if (Math.abs(a.x) < 3 || a.x * b.x >= 0) return target;
  const y = a.y + (b.y - a.y) * a.x / (a.x - b.x);
  return y > -14 ? toCell({ x: 0, y: -24 }) : target;
}

export class Wildlife {
  /** still: com movimento reduzido, ninguém passeia. */
  constructor({ still = false } = {}) {
    this.still = still;
    this.reset();
  }

  reset() {
    this.guest = null;            // quem está passando agora
    this.last = null;
    this.wait = between(FIRST);
    this.trees = []; this.pond = null;
  }

  /**
   * view: o que a câmera mostra, em unidades de cenário; `clear` é onde acaba a barra do alto.
   * widest: a largura com o zoom todo aberto.
   * night: já é noite? busy: há um ataque.
   */
  update(seconds, { trees, pond, view, widest, night, busy }) {
    this.trees = trees; this.pond = pond; this.view = view; this.widest = widest;
    if (this.still) return;
    const { guest } = this;
    if (!guest) {
      if (busy || (this.wait -= seconds) > 0) return;
      const kinds = Object.keys(CHANCES).filter(kind => kind !== this.last && !(night && flies(kind)) && (night || flies(kind) || this.forestInView()));
      this.show(pick(kinds.flatMap(kind => Array(CHANCES[kind]).fill(kind))));
    } else if (guest.rest > 0 && !(night && flies(guest.kind))) { // anoiteceu: o pássaro deixa o galho
      guest.rest -= seconds;
      guest.moving = false;
    } else if (guest.stops.length) {
      this.travel(guest, seconds);
    } else {
      this.guest = null;
      this.wait = between(EVERY);
    }
  }

  /* ---------- lugares ---------- */
  /** Faixa da mata que está na tela, ou a mata toda se nada dela aparece. */
  band() {
    const { left, right } = EDGE, from = Math.max(left, (this.view?.left ?? left) + 25), to = Math.min(right, (this.view?.right ?? right) - 25);
    return to - from > 80 ? [from, to] : [left, right];
  }
  inBand(spot) { const { x } = toScene(spot), [from, to] = this.band(); return x > from && x < to; }

  free({ x, y }) {
    if (y > Math.abs(x) / 2 - 26) return false;      // já é a fazenda
    if (!this.pond) return true;
    const center = toScene(this.pond);
    return Math.hypot((x - center.x) / POND.x, (y - center.y) / POND.y) > 1.05;
  }
  groundSpot() {
    const band = this.band();
    for (let i = 0; i < 20; i++) {
      const x = between(band), spot = { x, y: -60 + Math.random() * (Math.abs(x) / 2 + 60) };
      if (this.free(spot)) return toCell(spot);
    }
    return toCell({ x: band[0], y: -70 });
  }
  treesInBand() { return this.trees.filter(tree => (tree.type || "tree") === "tree" && this.inBand(tree)); }
  /** Os galhos que dá para ver, abaixo da barra do alto. */
  perches() { return this.treesInBand().filter(tree => toScene(tree).y - PERCH * COL > this.clearTop()); }
  clearTop() { return this.view?.clear ?? -Infinity; }
  /** Em uma fazenda grande, a mata fica acima da tela: quem anda no chão passaria sem ser visto. */
  forestInView() { return this.clearTop() < PATH - 20; }
  /**
   * Altura do voo na tela. Sem a mata à vista, os pássaros passam por cima da fazenda, na
   * parte de cima do que a câmera mostra.
   */
  skyLine() {
    const [from, to] = SKY_BAND, highest = this.clearTop() + SKY * COL + 75; // o voo faz curva e sobe um pouco
    return Math.max(from, highest) + Math.random() * (to - from);
  }
  /** Atrás de uma árvore, espiando pelo lado do tronco. */
  hidingSpot() {
    const trees = this.treesInBand();
    if (!trees.length) return this.groundSpot();
    const { x, y } = toScene(pick(trees)), spot = { x: x + (Math.random() < 0.5 ? -24 : 24), y: y - 6 };
    return this.free(spot) ? toCell(spot) : this.groundSpot();
  }
  /**
   * Fora da tela, de um lado (-1) ou do outro (1): é por ali que todos chegam e vão embora.
   * Os pássaros partem de além do que caberia na tela com o zoom todo aberto, para
   * atravessar a mata inteira mesmo se o zoom mudar no meio do voo.
   */
  outside(kind, side = pick([-1, 1])) {
    const { left, right } = this.view || EDGE, width = flies(kind) ? this.widest || 0 : 0;
    let x = side < 0 ? Math.min(left, right - width) - MARGIN : Math.max(right, left + width) + MARGIN;
    if (flies(kind)) return { ...toCell({ x, y: this.skyLine() }), z: SKY };
    while (!this.free({ x, y: PATH })) x += side * 20;
    return { ...toCell({ x, y: PATH }), z: 0 };
  }
  /** Ainda dá para ver quem está ali? */
  inView(spot) {
    const { x } = toScene(spot);
    return !!this.view && x > this.view.left - MARGIN + 5 && x < this.view.right + MARGIN - 5;
  }
  nearestSide(spot) {
    const { left, right } = this.view || EDGE;
    return toScene(spot).x < (left + right) / 2 ? -1 : 1;
  }

  /* ---------- passeios ---------- */
  /** Começa uma aparição. */
  show(kind) {
    this.last = kind;
    // Entra por um lado e sai pelo outro.
    const side = pick([-1, 1]), away = this.outside(kind, -side);
    const guest = this.guest = { kind, side: -side, ...this.outside(kind, side), heading: 0, stride: 0, moving: true, rest: 0, fade: 1, tree: null };
    if (flies(kind)) {
      const trees = this.perches();
      guest.stops = [away];
      // Metade só passa voando; a outra metade pousa um pouco em uma árvore.
      if (trees.length && Math.random() < 0.5) {
        const tree = pick(trees);
        guest.stops.unshift({ col: tree.col + 0.04, row: tree.row + 0.04, z: PERCH, tree });
      }
    } else {
      // Longe do meio, segue pela frente das árvores do fundo até a mata.
      const by = one => { const { x } = toScene(one); return x < EDGE.left || x > EDGE.right ? [{ ...toCell({ x: x < 0 ? EDGE.left : EDGE.right, y: PATH }), passing: true }].filter(stop => this.free(toScene(stop))) : []; };
      const visits = kind === "wolf" ? [this.hidingSpot()] : [this.groundSpot(), this.hidingSpot()];
      guest.stops = [...by(guest), ...visits, ...by(away), away];
    }
  }

  travel(guest, seconds) {
    guest.moving = true;
    const { kind } = guest, stop = guest.stops[0], last = guest.stops.length === 1;
    if (flies(kind)) this.fly(guest, stop, seconds);
    else {
      const goal = aroundPond(guest, aroundFarm(guest, stop), this.pond), way = distance(guest, goal), step = Math.min(way, WALK[kind] * seconds);
      if (way > 0.001) {
        guest.heading = headingTo(guest, goal);
        guest.col += (goal.col - guest.col) * step / way;
        guest.row += (goal.row - guest.row) * step / way;
      }
      guest.stride += step;
    }
    if (distance(guest, stop) > 0.03) return;
    guest.stops.shift();
    guest.trip = null;
    // A câmera mudou e ele ainda aparece: continua até sair da tela.
    if (last && this.inView(guest)) guest.stops.push(this.outside(kind, guest.side));
    if (last || stop.passing) return;
    guest.moving = false;
    guest.rest = between(REST[kind]);
    guest.heading = flies(kind) ? Math.sign(guest.heading || 1) * Math.PI / 4 : toScene(guest).x > 60 ? -Math.PI / 4 : Math.PI / 4; // o lobo olha para a fazenda
  }

  /** Voa em curva suave até a parada. */
  fly(guest, to, seconds) {
    if (!guest.trip) {
      const from = { col: guest.col, row: guest.row, z: guest.z }, bend = (Math.random() - 0.3) * 3;
      const via = { col: (from.col + to.col) / 2 + bend, row: (from.row + to.row) / 2 + bend };
      guest.trip = { from, via, at: 0, length: Math.max(0.5, (distance(from, to) + distance(from, via) + distance(via, to)) / 2) };
      guest.tree = to.tree || null;
    }
    const { from, via, length } = guest.trip, t = guest.trip.at = Math.min(1, guest.trip.at + FLY[guest.kind] * seconds / length), u = 1 - t;
    const next = { col: u * u * from.col + 2 * u * t * via.col + t * t * to.col, row: u * u * from.row + 2 * u * t * via.row + t * t * to.row };
    if (distance(guest, next) > 0.001) guest.heading = headingTo(guest, next);
    guest.col = next.col; guest.row = next.row;
    guest.z = u * from.z + t * to.z + Math.sin(Math.PI * t) * 0.5;
  }

  /* ---------- ataques ---------- */
  /** De onde um bicho parte para atacar: do lugar em que está à vista ou, se não está, de fora. */
  take(kind) {
    const { guest } = this;
    if (guest?.kind !== kind) return this.outside(kind);
    this.guest = null;
    this.wait = between(EVERY);
    const { col, row, z, heading } = guest;
    return { col, row, z, heading };
  }

  /** Para onde ele foge: o lado mais perto. */
  refuge(kind, spot) { return this.outside(kind, this.nearestSide(spot)); }
}
