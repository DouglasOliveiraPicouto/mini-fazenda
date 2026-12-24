// Por onde andam o lobo, o ratinho e, atrás deles, o cachorro e o gato: dão a volta em casas,
// objetos, árvores e animais, e uma cerca eles só passam de frente, pulando por cima.
//
// Diferente de `findLandPath` (src/game/farm.js), que é do personagem e dos passeios, aqui o
// caminho pode começar e terminar na mata, e nenhuma cerca fecha a passagem.
// As posições são em espaços da fazenda e podem cair fora do centro deles.
import { edgeBetween, leapLift, separated } from "./fences.js";
import { edgeKey, gateOpen, isGate } from "./items.js";

const JUMP_COST = 2.5, ROUGH_COST = 1.5;   // em espaços: pular uma cerca e pisar em um canteiro
const LEAP_SPEED = 2.8;                    // no pulo, ninguém passa disso, para dar para ver
const CHECK_MS = 400, CHASE_MS = 150;      // de quanto em quanto tempo o caminho é conferido
const SAMPLE = 0.15;
const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];

const distance = (a, b) => Math.hypot(a.col - b.col, a.row - b.row);
const headingTo = (from, to) => Math.atan2((to.col - from.col) - (to.row - from.row), (to.col - from.col) + (to.row - from.row));
const keyOf = ({ col, row }) => `${col},${row}`;

export class Paths {
  /**
   * state(): a fazenda.  grid(): { cols, rows, left, top }.
   * blocked(col, row): há algo no lugar?  rough(col, row): é um canteiro?
   */
  constructor({ state, grid, blocked, rough }) {
    Object.assign(this, { state, grid, blocked, rough });
    this.trails = new WeakMap();   // quem anda -> { goal, from, points, leap, open, short, at }
  }

  /** Há uma cerca, ou uma porteira fechada, entre os dois pontos? */
  crosses(from, to) {
    const { fences = [], player } = this.state();
    return separated(null, from, to, fences.filter(fence => !(isGate(fence) && gateOpen(fence, player))));
  }

  /** Dá para ir em linha reta, sem encostar em nada? small: pequeno, não se importa com canteiros. */
  clear(from, to, small = false) {
    const steps = Math.max(1, Math.ceil(distance(from, to) / SAMPLE));
    for (let i = 0; i <= steps; i++) {
      const col = from.col + (to.col - from.col) * i / steps, row = from.row + (to.row - from.row) * i / steps;
      if (this.blocked(col, row) || !small && this.rough(col, row)) return false;
    }
    return !separated(this.state(), from, to, this.state().fences || []);
  }

  /** O espaço em que alguém está ou, se há algo no meio dele, o livre mais perto. */
  anchor(point) {
    const base = { col: Math.round(point.col), row: Math.round(point.row) };
    if (!this.blocked(base.col, base.row)) return base;
    const [best] = SIDES.map(([col, row]) => ({ col: base.col + col, row: base.row + row })).filter(({ col, row }) => !this.blocked(col, row))
      .map(cell => ({ cell, cost: distance(point, cell) + (this.clear(point, cell, true) ? 0 : 5) })).sort((a, b) => a.cost - b.cost);
    return best?.cell || base;
  }

  /** Os pontos do caminho. `short`: não há como chegar, e ele termina o mais perto que dá. */
  plan(from, to, small = false) {
    if (this.clear(from, to, small)) return { points: [{ col: to.col, row: to.row }], short: false };
    const start = this.anchor(from), goal = this.anchor(to), cells = this.search(start, goal, small);
    const end = cells.at(-1), { left, top } = this.grid();
    // Quem vai embora termina onde combinou, mesmo atrás de uma árvore da mata.
    const free = to.col < -left - 0.5 || to.row < -top - 0.5 || !this.blocked(to.col, to.row);
    const short = !free || !(end.col === goal.col && end.row === goal.row);
    if (!short) cells.push({ col: to.col, row: to.row });
    // Em campo aberto corta caminho em linha reta, em vez de ir de espaço em espaço.
    const points = [];
    for (let at = from, next = 0; next < cells.length; next++) {
      let far = next;
      for (let i = cells.length - 1; i > next; i--) if (this.clear(at, cells[i], small)) { far = i; break; }
      points.push(at = cells[next = far]);
    }
    return { points, short };
  }

  search(start, goal, small) {
    const { cols, rows, left, top } = this.grid(), edges = new Set((this.state().fences || []).map(edgeKey));
    const from = { col: Math.min(-left, start.col, goal.col) - 2, row: Math.min(-top, start.row, goal.row) - 2 };
    const to = { col: Math.max(cols - left, start.col, goal.col) + 2, row: Math.max(rows - top, start.row, goal.row) + 2 };
    const fenced = (a, b) => edges.has(edgeBetween(a, b)), known = new Map(), goalKey = keyOf(goal);
    const blocked = cell => {
      const key = keyOf(cell);
      if (!known.has(key)) known.set(key, key !== goalKey && this.blocked(cell.col, cell.row));
      return known.get(key);
    };
    const nodes = new Map([[keyOf(start), { ...start, cost: 0, guess: distance(start, goal), back: null }]]), open = new Set(nodes.values());
    let best = nodes.get(keyOf(start));
    while (open.size) {
      let current = null;
      for (const node of open) if (!current || node.guess < current.guess) current = node;
      open.delete(current); current.done = true;
      if (distance(current, goal) < distance(best, goal)) best = current;
      if (best === current && keyOf(current) === goalKey) break;
      for (const [col, row] of SIDES) {
        const next = { col: current.col + col, row: current.row + row }, key = keyOf(next);
        if (next.col < from.col || next.row < from.row || next.col > to.col || next.row > to.row || nodes.get(key)?.done || blocked(next)) continue;
        let cost = current.cost + Math.hypot(col, row) + (!small && this.rough(next.col, next.row) ? ROUGH_COST : 0);
        if (col && row) {
          // Nem na quina de um objeto, nem na ponta de uma cerca.
          const a = { col: next.col, row: current.row }, b = { col: current.col, row: next.row };
          if (blocked(a) || blocked(b) || fenced(current, a) || fenced(current, b) || fenced(a, next) || fenced(b, next)) continue;
        } else if (fenced(current, next)) cost += JUMP_COST;
        if (cost >= (nodes.get(key)?.cost ?? Infinity)) continue;
        open.delete(nodes.get(key));
        const node = { ...next, cost, guess: cost + distance(next, goal), back: current };
        nodes.set(key, node); open.add(node);
      }
    }
    const cells = [];
    for (let node = best; node; node = node.back) cells.unshift({ col: node.col, row: node.row });
    return cells;
  }

  /**
   * Anda até `goal`, que pode estar se movendo. Quem está no meio de um pulo termina o pulo antes
   * de mudar de rumo.
   * must: sem caminho, vai em linha reta, para nunca ficar preso.
   * Devolve { left, moved, heading, short }: heading é null se não andou.
   */
  follow(body, goal, speed, seconds, { small = false, must = false } = {}, now = performance.now()) {
    let trail = this.trails.get(body);
    // Foi levado para outro lugar, ou andou por conta própria.
    if (trail && distance(trail.last, body) > 0.01) trail = null;
    const moved = trail ? distance(trail.goal, goal) : 0;
    const again = !trail || !trail.leap && (moved > 0.6 || moved > 0.02 && now - trail.at > CHASE_MS
      || now - trail.at > CHECK_MS && trail.open && !this.clear(trail.from, trail.points[0], small));
    if (again) {
      const plan = this.plan(body, goal, small);
      if (plan.short && must) plan.points = [goal];
      trail = { goal: { col: goal.col, row: goal.row }, points: plan.points, short: plan.short, at: now };
      this.trails.set(body, trail);
      this.begin(trail, body, small);
    }
    let budget = speed * seconds, walked = 0, heading = null;
    while (trail.points.length && budget > 0) {
      const [target] = trail.points, left = distance(body, target);
      if (trail.leap) budget = Math.min(budget, LEAP_SPEED * seconds);
      const step = Math.min(left, budget);
      if (left > 0.02) heading = headingTo(body, target);
      if (left > 0) { body.col += (target.col - body.col) * step / left; body.row += (target.row - body.row) * step / left; }
      walked += step; budget -= step;
      if (left - step < 0.001) { trail.points.shift(); this.begin(trail, body, small); if (trail.leap) break; }
    }
    trail.last = { col: body.col, row: body.row };
    let left = 0, at = body;
    for (const point of trail.points) { left += distance(at, point); at = point; }
    // Chegou aonde o alvo estava, e não aonde ele está agora.
    if (!trail.points.length && !trail.short) left = distance(body, goal);
    return { left, moved: walked, heading, short: trail.short };
  }

  begin(trail, body, small) {
    trail.from = { col: body.col, row: body.row };
    trail.last = trail.from;
    trail.leap = trail.points.length > 0 && this.crosses(trail.from, trail.points[0]);
    // Livre agora: se algo aparecer no meio deste trecho, o caminho é refeito.
    trail.open = trail.points.length > 0 && this.clear(trail.from, trail.points[0], small);
  }

  /** Altura do pulo de quem anda por `follow`, em unidades da fazenda. small: passa por baixo das cercas altas. */
  lift(body, small = false) {
    const trail = this.trails.get(body);
    return trail?.leap && trail.points.length ? leapLift(this.state(), trail.from, trail.points[0], body, small) : 0;
  }

  /** No meio de um pulo: { from, to }. Senão, null. */
  leapOf(body) {
    const trail = this.trails.get(body);
    return trail?.leap && trail.points.length && distance(trail.last, body) < 0.01 ? { from: trail.from, to: trail.points[0] } : null;
  }
}
