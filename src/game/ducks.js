// Os patos: de dia nadam no lago e passeiam pela beira; à noite dormem no ninho, que fica no
// lugar deles na fazenda. Os patinhos seguem a mãe em fila.
//
// O lugar salvo (animal.col e animal.row) é o do ninho, e é lá que os ovos esperam. Onde cada um
// está fica só aqui, em unidades de cenário contadas do centro do lago, como em src/game/lake.js.
import { ducklingsOf } from "./brood.js";
import { animalReady, facesRight } from "./animals.js";
import { CONFIG } from "../config.js";
import { itemCells } from "./items.js";
import { CAST, inLake, LAKE, LAKE_SPOT } from "./lake.js";
import { sheetOf } from "./sheet.js";

const TAU = Math.PI * 2;
/** Lado de cada quadro na imagem. O ninho tem só dois, com pouca sobra. */
const CELLS = { duck: 208, drake: 208, duckling: 144 };
const SHEETS = { duck: "pata.webp", drake: "pato.webp", duckling: "patinho.webp", nest: "ninho.webp" };
/** Quadros: 5 ângulos por linha, da frente às costas; o lado direito é o esquerdo espelhado. */
const COLS = 5;
const POSE = { walk: 0, stand: 8, look: 9, blink: 10, bend: 11, eat: 12, swim: 13, swimLook: 14, swimBlink: 15, swimBend: 16, dive: 17, sleep: 18 };
const WALK_FRAMES = 8;
/** Tamanho do quadro na fazenda e os pés e a linha d'água dentro dele. */
const BOX = 55, KID_BOX = 30, NEST_BOX = 44;
const FEET = 0.731, WATERLINE = 0.5935, NEST_FEET = 0.586;
const STRIDE = 17;                 // quanto uma volta da passada anda, para o pé não escorregar
const WALK = 26, HURRY = 36, SWIM = 15, KID_HURRY = 1.7; // por segundo, no chão
const TURN_MS = 80;
const FILE = [25, 40, 55];         // distância de cada patinho até a mãe
const NEST_SPOTS = [{ x: -19, y: 7 }, { x: 1, y: 13 }, { x: 20, y: 7 }];
const PLOT_COST = 4, BLOCKED_COST = 25;

/** A volta no lago, por terra, a partir da frente e no sentido dos ponteiros do relógio. */
const RING = [
  [15, 72], [-42, 70], [-85, 64], [-118, 52], [-146, 28], [-154, 2], [-150, -26], [-132, -50], [-98, -59], [-58, -63], [-14, -64],
  [8, -63], [58, -62], [98, -55], [128, -38], [148, -15], [154, 6], [144, 28], [124, 50], [100, 60], [62, 64]
].map(([x, y]) => ({ x, y }));
/** Com a ponte, a volta passa por trás dela. */
const BRIDGE_RING = RING.map((point, i) => ({ 6: { x: -157, y: -30 }, 7: { x: -150, y: -66 }, 8: { x: -112, y: -80 }, 9: { x: -60, y: -92 }, 10: { x: -3, y: -68 } })[i] || point);
/** Por onde entram e saem da água, longe do píer e das taboas. `at`: o ponto da volta logo antes. A primeira é a da fazenda. */
const GATES = [{ at: 0, x: 8, y: 41 }, { at: 1, x: -38, y: 39 }, { at: 11, x: 4, y: -38 }, { at: 16, x: 110, y: 10 }];
/** A volta no lago nadando. */
const SWIM_RING = [{ x: 0, y: 40 }, { x: -45, y: 34 }, { x: -76, y: 6 }, { x: -84, y: -18 }, { x: -24, y: -32 }, { x: 24, y: -37 }, { x: 2, y: -10 }];
/** Pontos de passagem para dar a volta no píer e chegar à água atrás dele. */
const HUBS = [{ x: -22, y: 14 }, { x: -12, y: -20 }, { x: 32, y: -12 }, { x: 64, y: 5 }];
/** O que não se atravessa nadando: [x, y, raio no chão]. */
const OBSTACLES = [
  [24, 6, 20], [40, 14, 22], [58, 23, 22], [76, 32, 22], [94, 41, 22],                  // píer
  [54, -25, 20], [72, -20, 22], [90, -15, 20],                                          // barco
  [-88, 21, 20], [-74, 27, 18], [-99, 14, 17], [-66, 20, 17], [48, 37, 20], [62, 32, 17], [35, 42, 16], [-50, -36, 17], [-62, -31, 16], [96, -9, 16], // vitórias-régias
  [-70, 45, 24]                                                                         // taboas da frente
];
/** O que tapa quem passa por trás, na camada de cima do lago: { x, base, half, height }. */
const COVERS = [
  ...Array.from({ length: 10 }, (_, i) => ({ x: 16 + i * 10, base: 13 + i * 5, half: 8, height: 34 })),
  { x: 71, base: -8, half: 28, height: 26 }, { x: -70, base: 47, half: 17, height: 48 },
  { x: -114, base: -20, half: 14, height: 48 }, { x: -121, base: 14, half: 11, height: 40 },
  { x: -88, base: 26, half: 10, height: 12 }, { x: -74, base: 31, half: 8, height: 10 }, { x: 48, base: 41, half: 10, height: 12 }
];

/** O que está em pé na margem do fundo e tapa quem anda atrás. */
const SHORE_COVERS = [{ x: 87, base: -34, half: 22, height: 44 }, { x: 45, base: -42, half: 18, height: 16 }, { x: -120, base: -20, half: 18, height: 48 }];
const REED_COVER = { x: -64, base: -45, half: 14, height: 48 };
const BRIDGE_COVERS = [{ x: -133, base: -6, half: 14, height: 32 }, { x: -112, base: -28, half: 12, height: 32 }, { x: -88, base: -46, half: 14, height: 34 }, { x: -44, base: -55, half: 30, height: 34 }];

const between = (least, most) => least + Math.random() * (most - least);
/** Distância no chão: na tela, o fundo aparece pela metade. */
const far = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 2);
const afloat = ({ x, y }) => inLake(x, y, 0.95);
const faceTo = (dx, dy) => (Math.round(Math.atan2(-dx, dy * 2) / TAU * 8) + 8) % 8;
const hides = (covers, { x, y }) => covers.some(({ x: at, base, half, height }) => base > y && Math.abs(at - x) < half + 15 && base - height < y);
const restingFace = right => right ? 7 : 1;

export class Ducks {
  /** grid: devolve o tamanho do terreno (gridSize). still: com movimento reduzido, ninguém anda. */
  constructor({ grid, still = false, onReady }) {
    Object.assign(this, { grid, still, onReady });
    this.places = new WeakMap();
    this.sheets = {};
    this.farm = null;
    this.moving = false;
  }

  /* ---------- lugares ---------- */
  toLake({ col, row }) {
    const { left, top } = this.grid(), dc = col + left - LAKE_SPOT.col, dr = row + top - LAKE_SPOT.row;
    return { x: (dc - dr) * 38, y: (dc + dr) * 19 };
  }
  toFarm({ x, y }) {
    const { left, top } = this.grid(), across = x / 38, deep = y / 19;
    return { col: (deep + across) / 2 + LAKE_SPOT.col - left, row: (deep - across) / 2 + LAKE_SPOT.row - top };
  }

  /** Onde o pato está. Novo, ou levado pela pessoa para outro lugar, ele começa no ninho. */
  of(animal, index) {
    const home = this.toLake({ col: Math.round(animal.col), row: Math.round(animal.row) }), right = facesRight(animal, index);
    let place = this.places.get(animal);
    if (!place || place.home.x !== home.x || place.home.y !== home.y) {
      const { seed = Math.random() * 7000 } = place || {};
      place = { ...home, home, seed, face: restingFace(right), path: [], stride: 0, since: 0, trips: 0, tour: 0, until: performance.now() + between(2500, 6000), kids: [] };
      this.startTrail(place);
      this.places.set(animal, place);
    }
    place.right = right;
    return place;
  }
  /** Para o resto do jogo, em espaços da fazenda. */
  spot(animal, index) { return { ...this.toFarm(this.of(animal, index)), right: facesRight(animal, index), face: restingFace(facesRight(animal, index)) }; }
  settle(animal) { this.places.delete(animal); }

  /** Um patinho que cresceu continua de onde estava. */
  grow(mother, animal) {
    const kid = this.places.get(mother)?.kids.pop();
    if (!kid) return;
    const place = this.of(animal, 0);
    Object.assign(place, { x: kid.x, y: kid.y, face: kid.face });
    this.startTrail(place);
  }

  /* ---------- andar ---------- */
  /** night: hora de dormir?   held(animal, index): espera parado?   solid(col, row): há algo do cenário ali?   view: parte à mostra */
  update(state, animals, seconds, { night, held, solid, fishing, bridge, view }, now = performance.now()) {
    const opening = this.farm !== state, changed = this.night !== night;
    Object.assign(this, { farm: state, night, solid, fishing, bridge });
    this.moving = false;
    this.all = animals.map(({ animal, index }) => this.of(animal, index));
    animals.forEach(({ animal, index }, i) => {
      const place = this.all[i];
      this.gatherKids(place, ducklingsOf(animal));
      if (opening || this.still && changed) this.appear(place, now);
      if (this.still) return;
      if (changed && !opening) { place.path = []; place.until = now + between(500, 9000); place.trips = 0; place.tour = 0; }
      if (held(animal, index)) { place.path = []; place.until = Math.max(place.until, now + 1500); }
      if (fishing && !place.path.length && far(place, CAST) < 62) place.until = Math.min(place.until, now);
      if (!place.path.length && !place.walked && now >= place.until && this.headUp(place, now)) this.decide(place, now);
      const walking = this.move(place, seconds, now), following = this.moveKids(place, seconds, now);
      if ((walking || following) && (!view || place.x > view.left - 70 && place.x < view.right + 70 && place.y > view.top - 70 && place.y < view.bottom + 70)) this.moving = true;
    });
  }

  /** Quem abre o jogo de dia já encontra os patos no lago e, alguns, em volta dele; à noite, no ninho. */
  appear(place, now) {
    Object.assign(place, { path: [], since: now - Math.random() * 9000, until: now + between(1500, 9000), trips: 0, tour: 0 });
    const at = Math.floor(Math.random() * RING.length);
    if (!this.night && !this.still && !this.fishing && Math.random() < 0.3 && this.free(place, this.ring[at])) { this.appearAshore(place, at); return; }
    const spot = !this.night && this.swimSpot(place, false);
    Object.assign(place, spot || place.home);
    place.face = spot ? Math.floor(Math.random() * 8) : restingFace(place.right);
    this.startTrail(place, !!spot);
    place.kids.forEach((kid, i) => Object.assign(kid, this.kidGoal(place, i), { face: place.face }));
  }

  /** Em terra, no meio da volta, com os patinhos já em fila. */
  appearAshore(place, at) {
    place.way = Math.random() < 0.5 ? 1 : -1;
    const [last, before, here] = [2, 1, 0].map(back => this.ringPoint(at - back * place.way));
    Object.assign(place, here, { face: faceTo(here.x - before.x, here.y - before.y), tour: 1 });
    const middle = far(last, before);
    place.trail = [{ ...last, at: 0 }, { ...before, at: middle }, { ...here, at: middle + far(before, here) }];
    place.kids.forEach((kid, i) => Object.assign(kid, this.kidGoal(place, i), { face: place.face }));
  }

  atHome(place) { return far(place, place.home) < 1; }
  asleep(place) { return this.night && !place.path.length && this.atHome(place); }

  decide(place, now) {
    if (this.night) {
      if (!this.atHome(place)) place.path = this.wayHome(place); else place.until = now + 4000;
      return;
    }
    place.path = (afloat(place) ? this.fromWater(place) : this.inFarm(place) ? this.fromFarm(place) : this.fromShore(place)) || [];
    if (!place.path.length) place.until = now + 2500;
  }
  /** Nada de um lado para o outro, dá a volta nadando ou sai para passear em terra. */
  fromWater(place) {
    if (place.trips > 0 && !this.fishing && Math.random() < 0.3 + place.trips * 0.15) {
      const gate = this.pickGate(place);
      if (gate) {
        place.trips = 0;
        place.way = Math.random() < 0.5 ? 1 : -1;
        // Uma volta inteira ou só um pedaço dela, com uma ou duas paradas para comer.
        const whole = place.outing !== "whole" && Math.random() < 0.45;
        place.outing = whole ? "whole" : "part";
        place.tour = whole ? 0 : Math.floor(between(1, 3));
        return [...gate.way, ...this.along(gate.at, whole ? RING.length : Math.floor(between(3, 9)), place.way)];
      }
    }
    place.trips++;
    if (!place.lapped && Math.random() < 0.3) {
      const lap = this.swimLap(place);
      if (lap) { place.lapped = true; return lap; }
    }
    place.lapped = false;
    const spot = this.swimSpot(place);
    return spot && this.swimWay(place, spot);
  }
  /** Em terra, em volta do lago: segue o passeio, vai ver a grama da frente ou volta para a água. */
  fromShore(place) {
    const at = this.nearestRing(place);
    if (place.tour > 0) {
      place.tour--;
      const meadow = (at < 3 || at === RING.length - 1) && Math.random() < 0.5 && this.meadowSpot(place);
      return meadow ? [meadow] : this.along(at, Math.floor(between(2, 7)), place.way || 1);
    }
    place.trips = 0;
    // Entra pela entrada mais perto, sem dar meia-volta no meio da volta inteira.
    const gates = GATES.map(gate => ({ gate, path: this.shoreWay(at, gate.at) })).sort((a, b) => a.path.length - b.path.length);
    const { gate, path } = gates[Math.random() < 0.7 ? 0 : 1];
    return [...path, this.waterOf(gate)];
  }
  /** Do terreno para o lago. */
  fromFarm(place) {
    place.trips = 0;
    place.tour = 0;
    const land = this.ringPoint(0);
    return [...this.wayHome(land, place).reverse().slice(1), land, this.waterOf(GATES[0])];
  }
  inFarm(place) { return this.toFarm(place).col > -this.grid().left - 0.42; }

  /** Passo a passo pelo caminho. Devolve true enquanto se mexe. */
  move(place, seconds, now) {
    const [next] = place.path;
    if (!next) {
      if (place.walked) {
        place.walked = false;
        place.since = now;
        place.until = now + (afloat(place) ? between(1500, 5000) : between(3000, 7000));
      }
      // Em casa, volta para o lado que a pessoa escolheu.
      return this.atHome(place) && this.turn(place, restingFace(place.right), now);
    }
    place.walked = true;
    const water = afloat(place), left = far(place, next), step = Math.min(left, (water ? SWIM : this.night ? HURRY : WALK) * seconds);
    if (left > 0.01) {
      const dx = next.x - place.x, dy = next.y - place.y;
      this.turn(place, faceTo(dx, dy), now);
      place.x += dx * step / left;
      place.y += dy * step / left;
      place.stride += step;
    }
    if (left - step < 0.01) { Object.assign(place, { x: next.x, y: next.y }); place.path.shift(); }
    this.markTrail(place);
    return true;
  }
  /** Um oitavo de volta por vez, pelo lado mais curto. */
  turn(one, face, now) {
    if (one.face === face) return false;
    if (now - (one.turnedAt ?? -Infinity) < TURN_MS) return true;
    one.turnedAt = now;
    one.face = (one.face + ((face - one.face + 8) % 8 <= 4 ? 1 : 7)) % 8;
    return true;
  }

  /* ---------- patinhos ---------- */
  gatherKids(place, count) {
    while (place.kids.length > count) place.kids.pop();
    while (place.kids.length < count) place.kids.push({ ...this.kidGoal(place, place.kids.length), face: place.face, stride: 0 });
  }
  /** O rastro da mãe: { x, y, at }, com `at` a distância já andada. `behind`: já com espaço para a fila, na água. */
  startTrail(place, behind = false) {
    place.trail = [{ x: place.x, y: place.y, at: 0 }];
    if (!behind) return;
    const length = FILE.at(-1) + 4, ways = Array.from({ length: 16 }, (_, i) => ({ x: place.x + Math.cos(i / 16 * TAU) * length, y: place.y + Math.sin(i / 16 * TAU) * length / 2 }));
    const tail = ways.filter(way => this.clear(place, way)).sort(() => Math.random() - 0.5)[0];
    if (!tail) return;
    place.trail = [{ ...tail, at: 0 }, { x: place.x, y: place.y, at: length }];
    place.face = faceTo(place.x - tail.x, place.y - tail.y);
  }
  markTrail(place) {
    const { trail } = place, last = trail.at(-1), gone = far(place, last);
    if (gone < 2) return;
    trail.push({ x: place.x, y: place.y, at: last.at + gone });
    while (trail.length > 2 && trail[1].at < last.at - FILE.at(-1) - 10) trail.shift();
  }
  kidGoal(place, i) {
    if (this.atHome(place) && !place.path.length) return { x: place.x + NEST_SPOTS[i].x, y: place.y + NEST_SPOTS[i].y };
    const { trail } = place, last = trail.at(-1), at = last.at + far(place, last) - FILE[i];
    for (let k = trail.length - 1; k > 0; k--) {
      const a = trail[k - 1], b = trail[k];
      if (a.at > at) continue;
      const t = Math.max(0, Math.min(1, (at - a.at) / (b.at - a.at || 1)));
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    return { x: trail[0].x, y: trail[0].y };
  }
  moveKids(place, seconds, now) {
    let any = false;
    place.kids.forEach((kid, i) => {
      const goal = this.kidGoal(place, i), left = far(kid, goal);
      // Parado, só volta a andar quando a fila já se afastou um pouco.
      if (left < (kid.moving ? 0.4 : 3)) { kid.moving = false; return; }
      any = kid.moving = true;
      const speed = (afloat(kid) ? SWIM : this.night ? HURRY : WALK) * (left > 8 ? KID_HURRY : 1), step = Math.min(left, speed * seconds);
      this.turn(kid, faceTo(goal.x - kid.x, goal.y - kid.y), now);
      kid.x += (goal.x - kid.x) * step / left;
      kid.y += (goal.y - kid.y) * step / left;
      kid.stride += step;
    });
    return any;
  }

  /* ---------- caminhos ---------- */
  open(point) {
    if (!inLake(point.x, point.y, 0.82)) return false;
    // Com a ponte, eles ficam do lado de cá dos pilares.
    if (this.bridge && point.x < -20 && point.y < -6 - (point.x + 93) * 0.5) return false;
    if (this.fishing && far(point, CAST) < 62) return false;
    return OBSTACLES.every(([x, y, r]) => far(point, { x, y }) > r);
  }
  clear(a, b) {
    const steps = Math.ceil(far(a, b) / 8);
    // O começo não conta: ele pode já estar encostado em algo.
    for (let i = 2; i <= steps; i++) if (!this.open({ x: a.x + (b.x - a.x) * i / steps, y: a.y + (b.y - a.y) * i / steps })) return false;
    return true;
  }
  swimSpot(place, reachable = true) {
    const others = this.all.filter(other => other !== place);
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()), spot = { x: LAKE.rx * r * Math.cos(a), y: LAKE.ry * r * Math.sin(a) };
      const room = i < 28 ? 46 : 26;
      if (!this.open(spot) || reachable && far(place, spot) < 30) continue;
      if (others.some(other => far(other, spot) < room || other.path.length && far(other.path.at(-1), spot) < room)) continue;
      if (!reachable || this.swimWay(place, spot)) return spot;
    }
    return null;
  }
  /** Direto ou, para desviar do píer, pelos pontos de passagem; null se não der. */
  swimWay(from, to) {
    if (this.clear(from, to)) return [to];
    const open = [{ point: from, length: 0, path: [] }], done = new Set();
    while (open.length) {
      open.sort((a, b) => a.length - b.length);
      const { point, length, path } = open.shift();
      if (done.has(point)) continue;
      done.add(point);
      if (point !== from && this.clear(point, to)) return [...path, to];
      for (const hub of HUBS) if (!done.has(hub) && this.clear(point, hub)) open.push({ point: hub, length: length + far(point, hub), path: [...path, hub] });
    }
    return null;
  }
  /** A volta nadando, a partir do ponto mais perto e para um lado qualquer; null se algo atrapalha. */
  swimLap(place) {
    const ring = SWIM_RING.filter(point => this.open(point)), size = ring.length, path = [];
    // Com alguém pescando não sobra água para uma volta.
    if (size < SWIM_RING.length - 1) return null;
    const start = ring.reduce((best, point, i) => far(place, point) < far(place, ring[best]) ? i : best, 0), way = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < size; i++) {
      const point = ring[(start + i * way + size) % size], spot = { x: point.x + between(-5, 5), y: point.y + between(-2, 2) };
      const leg = this.swimWay(path.at(-1) || place, spot);
      if (!leg) return null;
      path.push(...leg);
    }
    return path;
  }

  /* ---------- em volta do lago ---------- */
  get ring() { return this.bridge ? BRIDGE_RING : RING; }
  /** Um ponto da volta, um pouco variado para os rastros não se repetirem. */
  ringPoint(i) {
    const at = (i % RING.length + RING.length) % RING.length, { x, y } = this.ring[at];
    // Perto do píer o espaço é justo.
    if (at > 16) return { x, y };
    const out = between(0, 0.045);
    return { x: x * (1 + out), y: y * (1 + out) };
  }
  nearestRing(place) { return this.ring.reduce((best, point, i) => far(place, point) < far(place, this.ring[best]) ? i : best, 0); }
  /** `count` pontos da volta a partir de `at`, para o lado `way`. */
  along(at, count, way) { return Array.from({ length: count }, (_, i) => this.ringPoint(at + (i + 1) * way)); }
  /** De um ponto da volta a outro, por terra e pelo lado mais curto. */
  shoreWay(from, to) {
    const size = RING.length, ahead = (to - from + size) % size;
    return [this.ringPoint(from), ...(ahead <= size / 2 ? this.along(from, ahead, 1) : this.along(from, size - ahead, -1))];
  }
  waterOf({ x, y }) { return { x: x + between(-6, 6), y: y + between(-2, 2) }; }
  /** Uma saída da água qualquer: { at, way }, com o caminho até a terra. */
  pickGate(place) {
    for (const gate of [...GATES].sort(() => Math.random() - 0.5)) {
      const way = this.swimWay(place, this.waterOf(gate));
      if (way) return { at: gate.at, way: [...way, this.ringPoint(gate.at)] };
    }
    return null;
  }
  free(place, spot) { return this.all.every(other => other === place || far(other, spot) > 40 && !(other.path.length && far(other.path.at(-1), spot) < 40)); }
  /** Um lugar na grama entre o lago e a fazenda. */
  meadowSpot(place) {
    for (let i = 0; i < 10; i++) {
      const spot = { x: between(-85, 5), y: between(78, 98) };
      if (far(place, spot) > 30 && this.free(place, spot)) return spot;
    }
    return null;
  }
  /** Do lago ou da beira até o ninho. Pelo terreno, desvia do que der; cercas ele passa voando baixo. */
  wayHome(from, { home } = from) {
    if (this.inFarm(from) && far(from, home) < 60) return [home];
    const { cols, rows, left, top } = this.grid(), { farm } = this, start = this.toFarm(home);
    const key = (col, row) => `${col},${row}`, costs = new Map();
    for (const { col, row } of farm.plots) costs.set(key(col, row), PLOT_COST);
    const block = ({ col, row }) => costs.set(key(Math.round(col), Math.round(row)), BLOCKED_COST);
    for (const item of farm.items || []) if (!CONFIG.items[item.type].walkable) itemCells(item).forEach(block);
    if (farm.dairyCooler) block(farm.dairyCooler);
    farm.animals.forEach(block);
    // De dentro do terreno ele vai direto; de fora, entra pela beirada da frente, longe do píer.
    const inside = this.inFarm(from), goal = inside ? this.toFarm(from) : null;
    const first = { col: Math.round(start.col), row: Math.round(start.row), cost: 0, from: null }, found = new Map([[key(first.col, first.row), first]]), open = [first], done = new Set();
    let best = null, least = Infinity;
    while (open.length) {
      let at = 0;
      for (let i = 1; i < open.length; i++) if (open[i].cost < open[at].cost) at = i;
      const [here] = open.splice(at, 1);
      if (here.cost >= least) break;
      if (done.has(key(here.col, here.row))) continue;
      done.add(key(here.col, here.row));
      if (inside ? here.col === Math.round(goal.col) && here.row === Math.round(goal.row) : here.col === -left && here.row + top >= Math.min(4, rows - 1)) {
        const total = here.cost + (inside ? 0 : far(this.toLake(here), RING[0]) / 54);
        if (total < least) { least = total; best = here; }
      }
      for (const [dc, dr] of [[0, 1], [-1, 0], [0, -1], [1, 0]]) {
        const col = here.col + dc, row = here.row + dr, id = key(col, row);
        if (col < -left || row < -top || col >= cols - left || row >= rows - top || done.has(id)) continue;
        const cost = here.cost + (this.solid(col, row) ? BLOCKED_COST : costs.get(id) || 1);
        if (cost >= (found.get(id)?.cost ?? Infinity)) continue;
        const entry = { col, row, cost, from: here };
        found.set(id, entry);
        open.push(entry);
      }
    }
    const path = [];
    for (let step = best; step; step = step.from) path.push(this.toLake(step));
    if (inside) return path.length ? path : [home];
    const water = afloat(from) && this.waterOf(GATES[0]);
    return [...(water ? [...(this.swimWay(from, water) || [HUBS[0], water]), this.ringPoint(0)] : this.shoreWay(this.nearestRing(from), 0)), ...path];
  }

  /* ---------- desenho ---------- */
  sheet(kind) {
    let sheet = this.sheets[kind];
    if (!sheet) {
      sheet = this.sheets[kind] = sheetOf(new URL(`../../assets/${SHEETS[kind]}`, import.meta.url).href, this.onReady, { cell: CELLS[kind] });
    }
    return sheet.want() ? sheet : null;
  }

  /** Parado: olha em volta, pisca e, de vez em quando, come ou mergulha a cabeça. */
  restingPose(one, now, water) {
    const t = this.still ? 0 : ((now - (one.since || 0) + (one.seed || 0)) / 1000) % 9;
    if (t > 2.4 && t < 3.7) return water ? POSE.swimLook : POSE.look;
    if (t > 4.6 && t < 4.75) return water ? POSE.swimBlink : POSE.blink;
    if (t > 6 && t < 6.16 || t > 7.5 && t < 7.66) return water ? POSE.swimBend : POSE.bend;
    if (t >= 6.16 && t <= 7.5) return water ? POSE.dive : POSE.eat;
    return water ? POSE.swim : POSE.stand;
  }
  headUp(place, now) { return ![POSE.bend, POSE.eat, POSE.swimBend, POSE.dive].includes(this.restingPose(place, now, afloat(place))); }

  drawSprite(c, kind, x, y, face, pose, box, anchor) {
    const sheet = this.sheet(kind);
    if (!sheet) return;
    const frame = sheet.width / COLS, turned = face > 4 ? 8 - face : face;
    c.save();
    c.translate(x, y);
    if (face > 4) c.scale(-1, 1);
    sheet.draw(c, turned * frame, pose * frame, frame, frame, -box / 2, -box * anchor, box, box);
    c.restore();
  }

  /** x, y: onde ele toca o chão ou a água. `size`: 1 é um adulto. */
  drawOne(c, kind, one, { size = 1, box = BOX, moving, sleeping = false, lift = 0, selected = false, alpha = 1, now }) {
    const { x, y, face, stride } = one, water = afloat(one) && !sleeping;
    c.save();
    c.globalAlpha *= alpha;
    if (water) this.drawRipples(c, one, size, moving, now);
    else { c.fillStyle = "rgba(52,78,40,.24)"; c.beginPath(); c.ellipse(x, y, 13 * size, 5.5 * size, 0, 0, TAU); c.fill(); }
    if (selected) { c.strokeStyle = "#fff6a8"; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 19, 9, 0, 0, TAU); c.stroke(); }
    const pose = sleeping ? POSE.sleep : water ? (moving ? POSE.swim : this.restingPose(one, now, true))
      : moving ? POSE.walk + Math.floor(stride / (STRIDE * size) * WALK_FRAMES) % WALK_FRAMES : this.restingPose(one, now, false);
    const bob = water && !this.still ? Math.sin(now / 520 + (one.seed || 0)) * 0.7 * size : 0;
    this.drawSprite(c, kind, x, y + bob - lift, face, pose, box, water ? WATERLINE : FEET);
    c.restore();
  }

  /** O reflexo escuro, os anéis e, nadando, o rastro em V. */
  drawRipples(c, { x, y, face, seed = 0 }, size, moving, now) {
    const time = this.still ? 0.4 : now / 1000 + seed;
    c.save();
    c.fillStyle = "rgba(10,52,66,.22)";
    c.beginPath(); c.ellipse(x, y + 2 * size, 15 * size, 6 * size, 0, 0, TAU); c.fill();
    c.strokeStyle = "#effcff";
    c.lineWidth = 0.9;
    for (let i = 0; i < 2; i++) {
      const age = (time * (moving ? 0.9 : 0.35) + i / 2) % 1;
      c.globalAlpha = (1 - age) * 0.42;
      c.beginPath(); c.ellipse(x, y + 1, (13 + age * 9) * size, (5.5 + age * 4.5) * size, 0, 0, TAU); c.stroke();
    }
    if (moving) {
      const a = face / 8 * TAU, back = { x: Math.sin(a), y: -Math.cos(a) };          // para trás, no chão
      c.globalAlpha = 0.4;
      for (const side of [-1, 1]) {
        const at = (along, wide) => [x + (back.x * along - back.y * wide * side) * size, y + (back.y * along + back.x * wide * side) / 2 * size];
        c.beginPath(); c.moveTo(...at(4, 9)); c.quadraticCurveTo(...at(18, 12), ...at(34, 19)); c.stroke();
      }
    }
    c.restore();
  }

  /** Todos os corpos de um pato: ele e os patinhos. */
  bodies(animal, index, now) {
    const place = this.of(animal, index), moving = !this.still && !!place.path.length;
    const sleeping = this.asleep(place);
    return [
      { one: place, kind: animal.type, options: { moving, sleeping, now }, main: true },
      ...place.kids.map((kid, i) => ({ one: Object.assign(kid, { seed: place.seed + i * 1700, since: place.since }), kind: "duckling", options: { size: 0.54, box: KID_BOX, moving: !this.still && !!kid.moving, sleeping: sleeping && !kid.moving, now } }))
    ];
  }

  /**
   * Quem está na água é desenhado junto do lago. `front`: a passada por cima do píer, do barco e
   * das plantas; na outra, por baixo, vão os que passam por trás deles, também na margem do fundo.
   */
  drawSwimmers(c, animals, front, selected, now = performance.now()) {
    const swimmers = animals.flatMap(({ animal, index }) => this.bodies(animal, index, now)
      .filter(({ one, options }) => !options.sleeping && (afloat(one) ? hides(COVERS, one) !== front : !front && this.behind(one)))
      .map(body => ({ ...body, selected: body.main && index === selected })));
    for (const { one, kind, options, selected } of swimmers.sort((a, b) => a.one.y - b.one.y)) this.drawOne(c, kind, one, { ...options, selected });
  }
/** Em terra, na margem do fundo, atrás das taboas ou da ponte? */
  behind(one) { return one.y < 0 && !afloat(one) && (hides(SHORE_COVERS, one) || hides(this.bridge ? BRIDGE_COVERS : [REED_COVER], one)); }
  /** Os que estão em terra, para a fila de profundidade: [{ y, col, row, draw(c, lift) }]. */
  walkers(animal, index, selected, now = performance.now()) {
    return this.bodies(animal, index, now).filter(({ one, options }) => options.sleeping || !afloat(one) && !this.behind(one))
      .map(({ one, kind, options, main }) => ({ ...this.toFarm(one), y: one.y, draw: (c, lift = 0) => this.drawOne(c, kind, one, { ...options, lift, selected: selected && main }) }));
  }
  /** O ninho, com os ovos à mostra quando a pata não está em cima deles. x, y: centro do espaço. */
  drawNest(c, x, y, animal, { alpha = 1 } = {}) {
    const sheet = this.sheet("nest");
    if (!sheet) return;
    const frame = sheet.height, eggs = animalReady(animal);
    c.save();
    c.globalAlpha *= alpha;
    sheet.draw(c, eggs ? frame : 0, 0, frame, frame, x - NEST_BOX / 2, y - NEST_BOX * NEST_FEET, NEST_BOX, NEST_BOX);
    c.restore();
  }
  /** Como aparece ao ser arrastado para outro lugar. */
  drawPreview(c, x, y, animal, index) {
    this.drawNest(c, x, y, animal, { alpha: 0.8 });
    this.drawSprite(c, animal.type, x, y, restingFace(facesRight(animal, index)), POSE.sleep, BOX, FEET);
  }

  /** O toque é no pato ou em um patinho ("body"), no ninho ("nest") ou em nada? */
  hit(point, animal, index) {
    const place = this.of(animal, index), on = (one, rx, ry) => ((point.x - one.x) / rx) ** 2 + ((point.y - one.y + ry * 0.85) / ry) ** 2 <= 1;
    if (on(place, 19, 21) || place.kids.some(kid => on(kid, 12, 12))) return "body";
    return Math.abs(point.x - place.home.x) < 21 && Math.abs(point.y - place.home.y + 4) < 13 ? "nest" : null;
  }
}
