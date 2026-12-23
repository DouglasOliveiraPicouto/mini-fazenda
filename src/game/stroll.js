// O passeio das vacas, dos bois e dos bezerros: andam um pouco em volta do lugar deles, pastam e
// voltam. Com chuva, procuram abrigo embaixo do telheiro ou junto da casa, do celeiro, da fábrica ou de uma árvore.
//
// O lugar do animal (animal.col e animal.row, que a pessoa escolhe e que é salvo) não muda: é
// para lá que ele volta, e é o que vale para o boi e a vaca estarem juntos (src/game/herd.js).
// Os patos têm os próprios caminhos, em src/game/ducks.js.
// Onde ele está agora fica só aqui, e o resto do jogo pergunta em `of`.
import { CONFIG } from "../config.js";
import { facesRight, headUp, walks } from "./animals.js";
import { isDuck } from "./brood.js";
import { Ducks } from "./ducks.js";
import { isBuilding, isBuilt } from "./buildings.js";
import { edgeBetween } from "./fences.js";
import { isFactory } from "./factory.js";
import { edgeKey, itemCells, itemSize } from "./items.js";
import { isShed } from "./shed.js";
import { isTree, treeLook } from "./trees.js";

const REACH = 2;                  // até quantos espaços do lugar dele o animal vai
const SPEED = 0.42, HURRY = 0.8;  // espaços por segundo passeando e fugindo da chuva
const TURN_MS = 110;              // tempo de cada oitavo de volta
const FAR = 40;                   // caminho mais longo até um abrigo; um canteiro conta como 5 espaços
const PLOT_COST = 5;
/** Lados para onde se anda e para onde o corpo aponta em cada um, em oitavos de volta: 0 de frente, 2 para a esquerda. */
const SIDES = [{ col: 0, row: 1, face: 1 }, { col: -1, row: 0, face: 3 }, { col: 0, row: -1, face: 5 }, { col: 1, row: 0, face: 7 }];

const between = (least, most) => least + Math.random() * (most - least);
const keyOf = ({ col, row }) => `${col},${row}`;
const same = (a, b) => a.col === b.col && a.row === b.row;
const homeOf = animal => ({ col: Math.round(animal.col), row: Math.round(animal.row) });
const sideTo = (from, to) => SIDES.find(({ col, row }) => col === to.col - from.col && row === to.row - from.row);
const restingFace = right => right ? 7 : 1;

export class Strolls {
  /** still: com movimento reduzido, ninguém anda; com chuva, já aparecem no abrigo. grid e onReady: de Ducks. */
  constructor({ still = false, grid, onReady }) {
    this.ducks = new Ducks({ still, grid, onReady });
    this.still = still;
    this.places = new WeakMap();
    this.farm = null;
    this.moving = false;
  }

  /**
   * Onde o animal está: { col, row, right, face, ... }. `right`: parado, olha para a direita.
   *   to: espaço para onde está indo    path: os que faltam depois dele    stride: quanto já andou
   *   face: para onde o corpo aponta    since: desde quando está parado depois de andar
   */
  of(animal, index) {
    const right = facesRight(animal, index);
    if (isDuck(animal)) return this.ducks.spot(animal, index);
    if (!walks(animal)) return { ...homeOf(animal), right, face: restingFace(right) };
    const home = homeOf(animal);
    let place = this.places.get(animal);
    // Novo, ou levado pela pessoa para outro lugar.
    if (!place || !same(place.home, home)) {
      place = { ...home, home, right, facing: right, face: restingFace(right), to: null, path: [], stride: 0, since: null, until: 0, tries: 0, trips: 0 };
      this.places.set(animal, place);
    }
    place.index = index;
    // A pessoa girou o animal.
    if (place.facing !== right) { place.facing = place.right = right; if (!place.to) place.face = restingFace(right); }
    return place;
  }

  /** A pessoa pôs o animal no chão: ele fica onde foi solto, mesmo que já fosse o lugar dele. */
  settle(animal) { this.places.delete(animal); this.ducks.settle(animal); }

  /** Parado, do lado que a pessoa escolheu: é como ele aparece ao ser arrastado. */
  resting(animal, index) { const right = facesRight(animal, index); return { right, face: restingFace(right), to: null, since: null }; }

  /** Onde fica o que ele tem pronto: sobre ele ou, para os patos, no ninho. */
  yieldPlace(animal, index) { return isDuck(animal) ? { ...homeOf(animal), ...this.resting(animal, index) } : this.of(animal, index); }

  /** O espaço onde ele está ou onde vai parar se for chamado; dos patos, o do ninho. */
  stopOf(animal, index) {
    if (isDuck(animal)) return this.yieldPlace(animal, index);
    const place = this.of(animal, index);
    if (!place.to) return { col: place.col, row: place.row, right: place.right };
    // Andando, ele para virado para o lado em que já vai; no lugar dele, para o que a pessoa escolheu.
    return { ...place.to, right: same(place.to, place.home) ? place.facing : sideTo(place.from, place.to).face > 4 };
  }

  /** Os espaços ocupados agora pelos animais. De um pato, só o do ninho. */
  *taken(state) {
    for (const [index, animal] of (state.animals || []).entries()) {
      const place = this.yieldPlace(animal, index);
      yield { col: Math.round(place.col), row: Math.round(place.row) };
      if (place.to) yield place.to;
    }
  }

  /** Na chuva: "in" abrigado, "none" sem abrigo que ele alcance, ou null. */
  shelterNote(animal) { return this.raining ? this.places.get(animal)?.shelter || null : null; }

  /**
   * raining: hora de se abrigar?    home: chama todos para o lugar deles, como ao montar cercas
   * held(animal, index): este deve esperar parado?
   * night, fishing, bridge, view: de Ducks.update
   * solid(col, row): há algo do cenário ali?    people: espaços do personagem e do caminho dele
   */
  update(state, grid, seconds, { raining, home = false, held, solid, people = [], ...lake }, now = performance.now()) {
    this.ducks.update(state, (state.animals || []).map((animal, index) => ({ animal, index })).filter(({ animal }) => isDuck(animal)), seconds, { held, solid, ...lake }, now);
    this.moving = this.ducks.moving;
    const opening = this.farm !== state, changed = this.raining !== raining;
    this.farm = state;
    this.raining = raining;
    const herd = (state.animals || []).map((animal, index) => ({ animal, index })).filter(({ animal }) => walks(animal))
      .map(({ animal, index }) => ({ animal, place: this.of(animal, index), held: held(animal, index) }));
    if (!herd.length) return;
    let ground = null;
    const world = () => ground ??= new Ground(state, grid, herd, solid, people);
    for (const { animal, place, held: waiting } of herd) {
      if (this.still || opening) {
        // Quem abre o jogo no meio da chuva já encontra todos abrigados.
        if (opening || changed) {
          const spot = raining && !home ? world().wayToShelter(place)?.at(-1) : null;
          Object.assign(place, spot || place.home, { to: null, path: [], right: spot ? place.right : place.facing });
          place.face = restingFace(place.right);
          world().claim(place, place);
          place.shelter = !raining ? null : world().isShelter(place) ? "in" : "none";
          place.until = now + between(3000, 20000);
        }
        if (this.still) continue;
      }
      if (changed && !opening) {
        place.path = [];
        place.shelter = null;
        place.tries = 0;
        place.until = now + (raining ? between(200, 2500) : between(1500, 9000));
      }
      if (waiting) { place.path = []; place.until = Math.max(place.until, now + 1500); }
      else if (home && !same(place, place.home)) place.until = Math.min(place.until, now);
      // Algo foi colocado em cima do espaço em que ele está.
      if (!place.to && !place.path.length && now > (place.checkAt || 0)) {
        place.checkAt = now + 1000;
        if (!same(place, place.home) && !world().canStop(place, place)) place.until = Math.min(place.until, now);
      }
      if (!place.to && !waiting && !place.path.length && now >= place.until && headUp(place, place.index, now)) this.decide(place, animal, world(), home, now);
      this.move(place, animal, seconds, world, now);
      this.moving ||= !!place.to || place.face !== restingFace(place.right);
    }
  }

  /** Escolhe o que fazer agora que está parado. */
  decide(place, animal, world, home, now) {
    const atHome = same(place, place.home);
    const go = (path, hurry = false) => {
      place.path = path;
      place.hurry = hurry;
      // Se precisou aceitar passar pelos outros, continua aceitando até chegar.
      if (place.tries <= 3) place.tries = 0;
      return true;
    };
    const goHome = hurry => {
      const path = world.wayHome(place);
      if (path) { place.trips = 0; return go(path, hurry); }
      // Preso por outros, por canteiros ou por uma cerca nova: aos poucos, aceita passar por eles.
      place.tries++;
      place.until = now + 1500;
      return false;
    };
    if (this.raining && !home) {
      if (world.isShelter(place) && world.canStop(place, place)) { place.shelter = "in"; place.until = now + 3000; return; }
      const path = world.wayToShelter(place);
      if (path?.length) { place.shelter = null; go(path, true); return; }
      place.shelter = "none";
      if (atHome) place.until = now + 4000; else goHome(true);
      return;
    }
    if (home) { if (atHome) place.until = now + 1000; else goHome(true); return; }
    if (atHome || place.trips < 3 && Math.random() < 0.45) {
      const path = world.outing(place);
      if (path) { place.trips++; go(path); return; }
      if (atHome) { place.until = now + between(8000, 16000); return; }
    }
    goHome(false);
  }

  /** Vira e anda. Ele só ocupa um espaço por vez, e o próximo é conferido na hora. */
  move(place, animal, seconds, world, now) {
    if (!place.to && place.path.length) {
      const [next] = place.path;
      if (!world().canEnter(place, next)) {
        place.blockedAt ??= now;
        // Alguém parou no caminho: escolhe outro.
        if (now - place.blockedAt > 1200) { place.path = []; place.blockedAt = null; place.tries = Math.min(place.tries + 1, 4); place.until = now; }
      } else {
        place.blockedAt = null;
        place.to = place.path.shift();
        place.from = { col: place.col, row: place.row };
        world().claim(place, place.to);
      }
    }
    const heading = place.to && sideTo(place.from, place.to);
    if (!heading) {
      if (place.path.length) return;             // esperando a vez de passar
      // Parou: fica de frente. No lugar dele, volta para o lado que a pessoa escolheu.
      const right = same(place, place.home) ? place.facing : place.right;
      place.right = right;
      if (place.face !== restingFace(right)) { this.turn(place, restingFace(right), now); return; }
      if (!place.walked) return;
      place.walked = false;
      place.tries = 0;
      place.since = now;
      place.until = this.raining ? now : now + (same(place, place.home) ? between(12000, 35000) : between(8000, 20000));
      return;
    }
    place.walked = true;
    if (place.face !== heading.face) { this.turn(place, heading.face, now); return; }
    place.right = heading.face > 4;
    const left = Math.abs(place.to.col - place.col) + Math.abs(place.to.row - place.row);
    const step = Math.min(left, (place.hurry ? HURRY : SPEED) * seconds);
    place.col += heading.col * step;
    place.row += heading.row * step;
    place.stride += step;
    if (left - step < 0.001) { Object.assign(place, place.to); place.to = null; }
  }

  /** Um oitavo de volta por vez, pelo lado mais curto; de um lado ao outro, sempre pela frente. */
  turn(place, face, now) {
    if (now - (place.turnedAt ?? -Infinity) < TURN_MS) return;
    place.turnedAt = now;
    const ahead = (face - place.face + 8) % 8, onward = ahead === 4 ? place.face > 4 : ahead < 4;
    place.face = (place.face + (onward ? 1 : 7)) % 8;
  }
}

/** O chão da fazenda como os animais o veem, em um instante. */
class Ground {
  constructor(state, grid, herd, solid, people) {
    Object.assign(this, { state, grid, solid });
    this.blocked = new Set();
    this.plots = new Set(state.plots.map(keyOf));
    this.fences = new Set((state.fences || []).map(edgeKey));
    this.people = new Set(people.map(keyOf));
    this.places = herd.map(({ place }) => place);
    this.homes = new Map(this.places.map(place => [keyOf(place.home), place]));
    this.paths = new Set();
    for (const item of state.items || []) if (!isShed(item)) for (const cell of itemCells(item)) (CONFIG.items[item.type].paving ? this.paths : this.blocked).add(keyOf(cell));
    if (state.dairyCooler) this.blocked.add(keyOf(homeOf(state.dairyCooler)));
    for (const animal of state.animals) if (!walks(animal)) this.blocked.add(keyOf(homeOf(animal)));
    this.standing = new Map();
    for (const place of this.places) { this.claim(place, homeOf(place)); if (place.to) this.claim(place, place.to); }
  }

  claim(place, cell) { this.standing.set(keyOf(cell), place); }
  occupied(place, key) { return this.standing.has(key) && this.standing.get(key) !== place; }
  inside({ col, row }) {
    const { cols, rows, left, top } = this.grid;
    return col >= -left && row >= -top && col < cols - left && row < rows - top;
  }
  open(cell) { return this.inside(cell) && !this.blocked.has(keyOf(cell)) && !this.solid(cell.col, cell.row); }

  /** Pode dar o próximo passo para ali? */
  canEnter(place, cell) {
    const key = keyOf(cell);
    return this.open(cell) && !this.people.has(key) && (place.tries > 3 || !this.occupied(place, key));
  }
  /** Pode ficar parado ali? O lugar de outro animal precisa estar livre para a volta dele. */
  canStop(place, cell) {
    const key = keyOf(cell);
    if (!this.open(cell) || this.plots.has(key) || this.paths.has(key) || this.occupied(place, key)) return false;
    // Se o dono do lugar já se abrigou em outro, este fica livre até a chuva passar.
    const owner = this.homes.get(key);
    if (owner && owner !== place && owner.shelter !== "in") return false;
    return !this.places.some(other => other !== place && other.path.length && same(other.path.at(-1), cell));
  }

  /** Todos os caminhos a partir do animal: chave do espaço -> { cell, cost, from }. */
  explore(place, most, { plots = false } = {}) {
    const start = { col: place.col, row: place.row }, found = new Map([[keyOf(start), { cell: start, cost: 0, from: null }]]);
    const open = [found.get(keyOf(start))], done = new Set();
    const crowd = place.tries > 3, fences = place.tries > 6;
    while (open.length) {
      let nearest = 0;
      for (let i = 1; i < open.length; i++) if (open[i].cost < open[nearest].cost) nearest = i;
      const [here] = open.splice(nearest, 1), key = keyOf(here.cell);
      if (done.has(key)) continue;
      done.add(key);
      for (const side of SIDES) {
        const cell = { col: here.cell.col + side.col, row: here.cell.row + side.row }, next = keyOf(cell);
        if (done.has(next) || !this.open(cell)) continue;
        if (this.plots.has(next) && !plots && !crowd) continue;
        if (!crowd && this.occupied(place, next)) continue;
        if (!fences && this.fences.has(edgeBetween(here.cell, cell))) continue;
        const cost = here.cost + (this.plots.has(next) ? PLOT_COST : 1) + (this.people.has(next) ? 2 : 0);
        if (cost > most || cost >= (found.get(next)?.cost ?? Infinity)) continue;
        const entry = { cell, cost, from: here };
        found.set(next, entry);
        open.push(entry);
      }
    }
    return found;
  }
  static pathTo(entry) {
    const path = [];
    for (let step = entry; step.from; step = step.from) path.unshift(step.cell);
    return path;
  }

  wayHome(place) {
    const entry = this.explore(place, Infinity, { plots: true }).get(keyOf(place.home));
    return entry ? Ground.pathTo(entry) : null;
  }

  /** Um passeio curto, de preferência até onde ele não esconda um canteiro. */
  outing(place) {
    const options = [...this.explore(place, REACH * 2 + 1).values()].filter(({ cell, from }) => from && !same(cell, place.home) &&
      Math.max(Math.abs(cell.col - place.home.col), Math.abs(cell.row - place.home.row)) <= REACH && !this.people.has(keyOf(cell)) && this.canStop(place, cell));
    const hides = ({ cell: { col, row } }) => [[1, 0], [0, 1], [1, 1]].some(([x, y]) => this.plots.has(keyOf({ col: col - x, row: row - y })));
    const clear = options.filter(option => !hides(option)), from = clear.length ? clear : options;
    return from.length ? Ground.pathTo(from[Math.floor(Math.random() * from.length)]) : null;
  }

  /** Espaços abrigados: chave -> quanto é pior que os outros, em espaços de caminho. */
  get shelters() {
    if (this.shelterCells) return this.shelterCells;
    const cells = this.shelterCells = new Map();
    const add = (col, row, cost) => { const key = keyOf({ col, row }); cells.set(key, Math.min(cost, cells.get(key) ?? Infinity)); };
    for (const item of this.state.items || []) {
      const { col, row } = item;
      if (isShed(item)) for (const cell of itemCells(item)) add(cell.col, cell.row, 0);
      else if (isBuilding(item) ? isBuilt(item) : isFactory(item)) {
        // Nos dois lados da frente: atrás do prédio ninguém os veria.
        const size = itemSize(item), cost = item.type === "barn" ? 0 : 3;
        for (let i = 0; i < size; i++) { add(col + size, row + i, cost); add(col + i, row + size, cost); }
      } else if (isTree(item) && treeLook(item, false).stage >= 2) {
        add(col + 1, row, 3); add(col, row + 1, 3); add(col - 1, row, 5); add(col, row - 1, 5);
      }
    }
    return cells;
  }
  isShelter(cell) { return this.shelters.has(keyOf(cell)); }

  /** Caminho até o melhor abrigo livre, ou null. */
  wayToShelter(place) {
    if (!this.shelters.size) return null;
    let best = null, least = Infinity;
    const found = this.explore(place, FAR, { plots: true });
    for (const [key, worse] of this.shelters) {
      const entry = found.get(key);
      if (!entry || entry.cost + worse >= least || !this.canStop(place, entry.cell)) continue;
      best = entry;
      least = entry.cost + worse;
    }
    return best && Ground.pathTo(best);
  }
}
