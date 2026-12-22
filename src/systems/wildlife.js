// Os bichos que vivem na mata atrás da fazenda: lobo, ratinho, corvos e passarinhos.
// Aqui fica só a vida deles por lá. Quando um resolve atacar, `take` entrega o lugar em que
// ele está para src/systems/dangers.js, e `giveBack` o recebe de volta.
//
// As posições são em espaços, contados do canto de trás da fazenda: não mudam quando o
// terreno cresce. A mata fica onde coluna + linha é negativo.
const COL = 38, ROW = 19;         // meia célula, em unidades de cenário
const POND = { x: 100, y: 46 };   // volta que se dá na lagoa
const EDGE = { left: -300, right: 340, back: -84 };
const PERCH = 2.05;               // altura da copa das árvores pequenas, em espaços
const WALK = { wolf: 1.15, mouse: 2.9 }, FLY = { crow: 3.6, bird: 4.2 };
/** Segundos parado em cada lugar, e longe da vista entre um passeio e outro. */
const REST = { wolf: [3, 7], mouse: [0.8, 2.6], crow: [6, 16], bird: [4, 12] };
const AWAY = { wolf: [14, 35], mouse: [7, 18] };
const LIVING = [["wolf", 1], ["mouse", 1], ["crow", 2], ["bird", 3]];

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
  /** still: com movimento reduzido, eles ficam parados no lugar. */
  constructor({ still = false } = {}) {
    this.still = still;
    this.reset();
  }

  reset() { this.living = null; this.trees = []; this.pond = null; }

  /** Começa com os pássaros nas árvores e, em pouco tempo, o ratinho e o lobo aparecem. */
  settle() {
    this.living = LIVING.flatMap(([kind, count]) => Array.from({ length: count }, (_, index) => ({ kind, phase: index * 3, heading: 0, stride: 0, z: 0, fade: 1, moving: false, away: 0, rest: 0 })));
    for (const one of this.living) {
      if (flies(one.kind)) this.perch(one, this.freeTree(one));
      else one.away = this.still ? 0 : one.kind === "mouse" ? 2 : 6;
    }
  }

  /** view: o que a câmera mostra, em unidades de cenário. night: já é noite? */
  update(seconds, { trees, pond, view, night }) {
    this.trees = trees; this.pond = pond; this.view = view; this.night = night;
    if (!this.living) this.settle();
    for (const one of this.living) {
      if (one.attacking) continue;
      if (one.away > 0) { one.away -= seconds; continue; }
      if (one.hidden !== false && !flies(one.kind)) this.appear(one);
      else if (one.trip) this.travel(one, seconds);
      else if (!this.still && this.startled(one)) this.takeOff(one, true);
      else if (!this.still && (one.rest -= seconds) <= 0) this.wander(one);
    }
  }

  /** Quem está à vista na mata. */
  get shown() { return (this.living || []).filter(one => !one.attacking && one.away <= 0 && (flies(one.kind) || one.hidden === false)); }

  /* ---------- lugares ---------- */
  /** Faixa da mata que está na tela, ou a mata toda se nada dela aparece. */
  band() {
    const { left, right } = EDGE, from = Math.max(left, (this.view?.left ?? left) + 25), to = Math.min(right, (this.view?.right ?? right) - 25);
    return to - from > 80 ? [from, to] : [left, right];
  }
  inBand({ col, row }) { const { x } = toScene({ col, row }), [from, to] = this.band(); return x > from && x < to; }

  free({ x, y }) {
    if (y > Math.abs(x) / 2 - 26) return false;      // já é a fazenda
    if (!this.pond) return true;
    const center = toScene(this.pond);
    return Math.hypot((x - center.x) / POND.x, (y - center.y) / POND.y) > 1.05;
  }
  groundSpot(back = -70) {
    const band = this.band();
    for (let i = 0; i < 20; i++) {
      const x = between(band), spot = { x, y: back + Math.random() * (Math.abs(x) / 2 + 10 - back) };
      const taken = this.living.some(other => distance(other.trip?.to || other, toCell(spot)) < 0.7);
      if (this.free(spot) && !taken) return toCell(spot);
    }
    return toCell({ x: band[0], y: EDGE.back });
  }
  /** Atrás de uma árvore, espiando pelo lado do tronco. */
  hidingSpot() {
    const trees = this.trees.filter(tree => (tree.type || "tree") === "tree" && this.inBand(tree));
    if (!trees.length) return this.groundSpot();
    const { x, y } = toScene(pick(trees)), spot = { x: x + (Math.random() < 0.5 ? -24 : 24), y: y - 6 };
    return this.free(spot) ? toCell(spot) : this.groundSpot();
  }
  /** Fundo da mata, por onde eles somem e aparecem. */
  den() { return toCell({ x: between(this.band()), y: EDGE.back }); }

  freeTree(one) {
    const free = this.trees.filter(tree => (tree.type || "tree") === "tree" && !this.living.some(other => other !== one && !other.attacking && other.tree === tree));
    const near = free.filter(tree => this.inBand(tree) && tree !== one.tree);
    return pick(near.length ? near : free) || null;
  }
  /** Onde o pássaro pousa em uma árvore: na copa, um pouco à frente do tronco. */
  branch(tree) { return { col: tree.col + 0.04, row: tree.row + 0.04, z: PERCH }; }
  perch(one, tree) {
    Object.assign(one, tree ? this.branch(tree) : { ...this.groundSpot(), z: 0 }, { tree, trip: null, moving: false, rest: between(REST[one.kind]), heading: pick([-1, 1]) * Math.PI / 4 });
  }

  /* ---------- passeios ---------- */
  appear(one) {
    Object.assign(one, this.still ? this.hidingSpot() : this.den(), { hidden: false, away: 0, z: 0, fade: this.still ? 1 : 0, trip: null, rest: 0, visits: one.kind === "wolf" ? 2 + Math.floor(Math.random() * 3) : 4 + Math.floor(Math.random() * 4) });
    one.home = { col: one.col, row: one.row };
  }

  wander(one) {
    if (flies(one.kind)) return this.takeOff(one);
    if (one.visits-- > 0) one.trip = { to: Math.random() < 0.5 ? this.hidingSpot() : this.groundSpot() };
    else one.trip = { to: one.home = this.den(), last: true };
  }

  /** No chão, o pássaro voa quando o lobo passa perto. */
  startled(one) { return flies(one.kind) && one.z < 0.5 && this.living.some(other => other.kind === "wolf" && other.away <= 0 && other.hidden === false && !other.attacking && distance(other, one) < 1.3); }

  takeOff(one, scared = false) {
    if (this.night && !scared) { one.rest = between(REST[one.kind]); return; }    // de noite, dormem no galho
    const dive = !scared && Math.random() < 0.25, tree = dive ? null : this.freeTree(one);
    const to = tree ? this.branch(tree) : { ...this.groundSpot(-45), z: 0 };
    const from = { col: one.col, row: one.row, z: one.z }, middle = { col: (from.col + to.col) / 2, row: (from.row + to.row) / 2 };
    // Às vezes, antes de pousar, dá uma volta por cima da fazenda.
    const tour = Math.random() < 0.3, bend = tour ? 5 + Math.random() * 5 : (Math.random() - 0.5) * 3;
    const via = { col: middle.col + bend, row: middle.row + bend };
    const length = (distance(from, to) + distance(from, via) + distance(via, to)) / 2;
    one.tree = tree;
    one.trip = { from, to, via, tree, at: 0, length: Math.max(0.5, length), arch: tour ? 2.6 : 0.5 + Math.min(1.4, length * 0.2) };
  }

  travel(one, seconds) {
    one.moving = true;
    if (!flies(one.kind)) {
      const { to, last } = one.trip, left = distance(one, to), step = Math.min(left, WALK[one.kind] * seconds), goal = aroundPond(one, aroundFarm(one, to), this.pond), way = distance(one, goal);
      if (way > 0.001) {
        one.heading = headingTo(one, goal);
        one.col += (goal.col - one.col) * Math.min(1, step / way);
        one.row += (goal.row - one.row) * Math.min(1, step / way);
      }
      one.stride += step;
      one.fade = Math.min(1, last ? distance(one, to) / 0.9 : Math.max(one.fade, distance(one, one.home) / 0.9));
      if (distance(one, to) > 0.03) return;
      one.trip = null; one.moving = false;
      if (last) this.hide(one);
      else {
        one.rest = between(REST[one.kind]);
        // Parado, ele olha para a fazenda.
        one.heading = toScene(one).x > 60 ? -Math.PI / 4 : Math.PI / 4;
      }
      return;
    }
    const { from, to, via, tree, length, arch } = one.trip, t = one.trip.at = Math.min(1, one.trip.at + FLY[one.kind] * seconds / length), u = 1 - t;
    const next = { col: u * u * from.col + 2 * u * t * via.col + t * t * to.col, row: u * u * from.row + 2 * u * t * via.row + t * t * to.row };
    if (distance(one, next) > 0.001) one.heading = headingTo(one, next);
    one.col = next.col; one.row = next.row;
    one.z = u * from.z + t * to.z + Math.sin(Math.PI * t) * arch;
    if (t < 1) return;
    one.trip = null; one.moving = false; one.z = to.z;
    one.rest = between(REST[one.kind]);
    one.heading = Math.sign(one.heading || 1) * Math.PI / 4;
    if (!tree) one.rest = Math.min(one.rest, 6);
  }

  hide(one) {
    one.hidden = true; one.trip = null; one.moving = false;
    one.away = between(AWAY[one.kind]) * (one.kind === "wolf" && this.night ? 0.5 : 1);
  }

  /* ---------- ataques ---------- */
  /** Um bicho sai da mata para atacar. Devolve de onde ele parte; se estava escondido, do fundo. */
  take(kind) {
    if (!this.living) this.settle();
    const one = this.living.find(other => other.kind === kind && !other.attacking && other.away <= 0 && (flies(kind) || other.hidden === false)) || this.living.find(other => other.kind === kind && !other.attacking);
    if (!one) return { ...this.den(), z: 0, fade: 0 };
    if (!flies(kind) && (one.away > 0 || one.hidden !== false)) Object.assign(one, this.den(), { fade: 0, z: 0 });
    one.attacking = true; one.trip = null; one.tree = null;
    return { col: one.col, row: one.row, z: one.z, fade: one.fade, heading: one.heading, one };
  }

  /** Para onde ele foge: uma árvore, voando, ou o fundo da mata. */
  refuge(kind, one) {
    const tree = flies(kind) && this.living ? this.freeTree(one) : null;
    if (tree && one) one.tree = tree;
    return tree ? { ...this.branch(tree), tree } : { ...this.den(), z: 0 };
  }

  giveBack(one, { col, row, heading }, refuge) {
    if (!one) return;
    one.attacking = false;
    if (flies(one.kind)) { this.perch(one, refuge.tree || null); one.heading = Math.sign(heading || 1) * Math.PI / 4; }
    else { one.col = col; one.row = row; this.hide(one); one.away *= 1.6; }
  }
}
