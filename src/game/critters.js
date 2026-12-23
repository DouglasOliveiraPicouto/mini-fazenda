// Desenho e andar dos bichos pequenos: corvos, passarinhos, ratinho, lobo, gato e galinhas.
// Os quadros são gravados de modelos 3D, como os do cachorro: cinco direções (as outras três
// são espelhadas), cada uma com 8 quadros em movimento e 8 no lugar.
import { drawHearts, drawShout, PET_MS } from "./dog.js";
import { hensIn, isCoop, isScared } from "./coop.js";
import { distance } from "../systems/dangers.js";

const SHEET_COLS = 16;            // uma linha para cada direção
/**
 * frame: pixels de cada quadro    box: tamanho do quadro na fazenda (uma célula tem 76)
 * feet: apoio no quadro           shadow: sombra no chão    head: altura do aviso
 * step: quadros por espaço andado rest: ms de cada quadro parado
 */
const LOOKS = {
  crow: { file: "corvo-sprites.webp", frame: 160, box: 73, feet: 0.766, shadow: [12, 5], head: 48, fly: 45, rest: 130 },
  bird: { file: "passarinho-sprites.webp", frame: 160, box: 52, feet: 0.766, shadow: [8, 3.5], head: 36, fly: 34, rest: 110 },
  mouse: { file: "ratinho-sprites.webp", frame: 160, box: 47, feet: 0.7148, shadow: [9, 4], head: 34, step: 7, rest: 80 },
  wolf: { file: "lobo-sprites.webp", frame: 224, box: 90, feet: 0.7587, shadow: [21, 8.5], head: 62, step: 6.5, rest: 120 },
  cat: { file: "gato-sprites.webp", frame: 192, box: 55, feet: 0.7784, shadow: [11, 5], head: 40, step: 9, rest: 170 },
  hen: { file: "galinha-sprites.webp", frame: 160, box: 35, feet: 0.7858, shadow: [6.5, 3], head: 26, step: 16, rest: 150 }
};
const POSES = 8;
const Z = 38;                     // altura de voo: pontos por espaço
/** Altura de um pulo, de unidades da fazenda para espaços. */
export const hopSpaces = lift => lift / Z;
const BROWN = "#dd9a62";          // galinhas caipiras, pintadas a partir das brancas
const CUSHION = 8;               // altura da almofada do gato, em unidades da fazenda
const ALERT = { radius: 15, lift: 14 };

export class CritterSprites {
  constructor(onReady) {
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.sheets = {};
    for (const [kind, { file }] of Object.entries(LOOKS)) {
      const sheet = this.sheets[kind] = new Image();
      sheet.onload = () => { if (kind === "hen") this.paintBrownHen(); onReady(); };
      sheet.onerror = () => console.warn(`Não foi possível carregar a imagem ${file}.`);
      sheet.src = new URL(`../../assets/${file}`, import.meta.url).href;
    }
  }

  paintBrownHen() {
    const { hen } = this.sheets, canvas = document.createElement("canvas");
    canvas.width = hen.naturalWidth; canvas.height = hen.naturalHeight;
    const g = canvas.getContext("2d");
    g.drawImage(hen, 0, 0);
    g.globalCompositeOperation = "multiply"; g.fillStyle = BROWN; g.fillRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = "destination-in"; g.drawImage(hen, 0, 0);
    this.brownHen = canvas;
  }

  /** x, y: apoio no chão. z: altura do voo, em espaços. stride: quanto já andou, em espaços. perched: no galho, quieto. */
  draw(c, kind, x, y, scale, { heading, moving, stride = 0, z = 0, fade = 1, brown = false, phase = 0, perched = false }, now = performance.now()) {
    const { frame, box, feet, shadow, step, fly, rest } = LOOKS[kind];
    const sheet = brown && this.brownHen || this.sheets[kind];
    const turn = Math.atan2(Math.sin(heading), Math.cos(heading)), direction = Math.round(Math.abs(turn) / (Math.PI / 4));
    const pose = moving
      ? Math.floor(fly ? now / fly + phase : stride * step + phase) % POSES
      : POSES + (this.still || perched ? 0 : Math.floor(now / rest + phase) % POSES);
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.globalAlpha *= Math.max(0, fade);
    // Quanto mais alto o voo, menor e mais fraca a sombra.
    const near = 1 / (1 + z * 0.5);
    c.fillStyle = `rgba(52,78,40,${0.24 * near})`;
    if (!perched) { c.beginPath(); c.ellipse(0, 0, shadow[0] * near, shadow[1] * near, 0, 0, Math.PI * 2); c.fill(); }
    if (sheet.width) {
      if (turn > 0) c.scale(-1, 1);
      c.drawImage(sheet, pose % SHEET_COLS * frame, direction * frame, frame, frame, -box / 2, -box * feet - z * Z, box, box);
    }
    c.restore();
  }

  /** O lobo com uma galinha na boca. */
  drawThief(c, x, y, scale, actor, now = performance.now()) {
    const wolf = { ...actor, moving: true }, side = Math.sin(actor.heading), front = Math.cos(actor.heading);
    const hen = () => this.draw(c, "hen", x + side * 34 * scale, y + front * 15 * scale, scale, { heading: actor.heading + Math.PI / 2, moving: true, stride: now / 90, z: 0.5, fade: actor.fade, brown: actor.carrying.brown }, now);
    // De costas, o corpo do lobo fica na frente da galinha.
    if (front < -0.1) hen();
    this.draw(c, "wolf", x, y, scale, wolf, now);
    if (front >= -0.1) hen();
    if (actor.fade === 1 && Math.floor(now / 350) % 2 === 0) {
      c.save(); c.translate(x, y); c.scale(scale, scale);
      drawShout(c, "Có có!", side * 34, front * 15 - 52);
      c.restore();
    }
  }

  /** Aviso sobre o bicho: o anel enche até a hora do prejuízo. x, y: centro. */
  drawAlert(c, x, y, scale, actor, now = performance.now()) {
    const { radius } = ALERT, pulse = this.still ? 1 : 1 + 0.07 * Math.sin(now / 130);
    c.save();
    c.translate(x, y);
    c.scale(scale * pulse, scale * pulse);
    c.fillStyle = "rgba(255,255,255,.95)"; c.beginPath(); c.arc(0, 0, radius, 0, Math.PI * 2); c.fill();
    c.lineWidth = 3.4; c.strokeStyle = "#f3d3c4"; c.beginPath(); c.arc(0, 0, radius - 1.7, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = "#e2542f"; c.beginPath(); c.arc(0, 0, radius - 1.7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, actor.done)); c.stroke();
    c.fillStyle = "#e2542f"; c.font = "900 19px Nunito, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("!", 0, 1);
    c.restore();
  }

  /** Altura do centro do aviso acima do chão, em unidades da fazenda. */
  alertHeight({ kind, z }) { return LOOKS[kind].head + ALERT.lift + z * Z; }

  hit(kind, dx, dy, z = 0) {
    const { box, head } = LOOKS[kind];
    dy += z * Z;
    return Math.abs(dx) < box * 0.36 && dy > -head - 4 && dy < 9;
  }
}

/** O gato passeia sozinho, descansa no cantinho dele, se tiver, e corre atrás do ratinho. */
export class Cat {
  constructor() { this.reset(null); }

  reset(cat) {
    this.cat = cat;               // {col, row} dentro do progresso salvo
    this.goal = null;
    this.inBed = false;
    this.restUntil = 0;
    this.moving = false;
    this.heading = Math.PI / 4;
    this.stride = 0;
    this.pettedAt = -Infinity;
  }

  /**
   * spotCost(col, row): quanto o lugar é ruim para sentar; Infinity se não dá para passar.
   * beds: onde ficam as almofadas dos cantinhos do gato.
   */
  update(cat, seconds, mouse, land, spotCost, beds = [], now = performance.now()) {
    if (cat !== this.cat) this.reset(cat);
    if (!cat) return;
    // Já deitado, continua no cantinho mesmo depois de fechar e abrir o jogo.
    const bed = beds.find(spot => distance(spot, cat) < 0.06);
    if (bed && !this.inBed && !this.goal) this.restUntil = Math.max(this.restUntil, now + 15000);
    this.inBed = !!bed && !mouse && !this.goal;
    this.hunting = !!mouse;
    if (mouse) {
      this.goal = null; this.restUntil = 0;
      this.step(mouse, 6 * seconds, 0.6);
      return;
    }
    if (!this.goal && now > this.restUntil) {
      this.goal = !bed && beds.length && Math.random() < 0.5 ? this.reachable(beds[Math.floor(Math.random() * beds.length)], spotCost, 0.75) : null;
      this.goal ||= this.chooseGoal(land, spotCost);
      if (!this.goal) this.restUntil = now + 3000;
    }
    if (this.goal && this.step(this.goal, 1.25 * seconds) < 0.03) {
      const home = beds.includes(this.goal) || beds.some(spot => distance(spot, cat) < 0.06);
      this.goal = null;
      this.restUntil = now + (home ? 20000 + Math.random() * 20000 : 5000 + Math.random() * 9000);
    }
    this.moving = !!this.goal;
    if (!this.moving && Math.cos(this.heading) < 0.5) this.heading = Math.sign(this.heading || 1) * Math.PI / 4; // sentado, olha para quem joga
  }

  step(target, most, stopAt = 0) {
    const left = distance(this.cat, target), step = Math.min(Math.max(0, left - stopAt), most);
    this.moving = step > 0.0005;
    if (!this.moving) return left;
    this.heading = Math.atan2((target.col - this.cat.col) - (target.row - this.cat.row), (target.col - this.cat.col) + (target.row - this.cat.row));
    this.cat.col += (target.col - this.cat.col) * step / left;
    this.cat.row += (target.row - this.cat.row) * step / left;
    this.stride += step;
    return left - step;
  }

  /** Um lugar livre, com caminho reto livre até ele. */
  chooseGoal({ cols, rows, left, top }, spotCost) {
    for (let i = 0; i < 12; i++) {
      const goal = { col: Math.random() * (cols - 1) - left, row: Math.random() * (rows - 1) - top };
      if (spotCost(goal.col, goal.row) > 0 || distance(this.cat, goal) <= 1) continue;
      if (this.reachable(goal, spotCost)) return goal;
    }
    return null;
  }

  /** Devolve o lugar se o caminho reto até ele está livre. `margin`: final do caminho que não conta. */
  reachable(goal, spotCost, margin = 0) {
    // Preso em cima de algo que chegou depois, ele pode sair por qualquer lado.
    if (spotCost(this.cat.col, this.cat.row) === Infinity) return goal;
    const length = distance(this.cat, goal), steps = Math.ceil(length / 0.35);
    for (let s = 1; s < steps && length * (1 - s / steps) > margin; s++) {
      if (spotCost(this.cat.col + (goal.col - this.cat.col) * s / steps, this.cat.row + (goal.row - this.cat.row) * s / steps) === Infinity) return null;
    }
    return goal;
  }

  /** Altura da almofada, quando está nela. */
  get lift() { return this.inBed ? CUSHION : 0; }

  pet(now = performance.now()) { this.pettedAt = now; }

  /** hop: altura do pulo sobre uma cerca baixa, em unidades da fazenda. */
  draw(c, sprites, x, y, scale, hop = 0, now = performance.now()) {
    y -= this.lift * scale;
    sprites.draw(c, "cat", x, y, scale, { heading: this.heading, moving: this.moving, stride: this.stride, z: hopSpaces(hop) }, now);
    const petted = (now - this.pettedAt) / PET_MS;
    if (petted >= 1 && !this.hunting) return;
    c.save();
    c.translate(x, y); c.scale(scale, scale);
    if (petted < 1) drawHearts(c, petted, 38); else drawShout(c, "Miau!", 12, -44);
    c.restore();
  }
}

/** Galinhas ciscando em volta do galinheiro. O lugar delas não vai para o progresso salvo. */
export class HenFlock {
  constructor() { this.flocks = new WeakMap(); }

  /**
   * wolf: tem lobo por perto? Assustadas, elas correm para dentro.
   * shelter: chove ou é noite? Elas se recolhem sem pressa e saem aos poucos quando passa.
   * separated(a, b): há uma cerca baixa entre os dois lugares? Elas ficam do lado do galinheiro.
   */
  update(state, seconds, { wolf, shelter }, spotCost, now = performance.now(), separated = () => false) {
    this.shown = [];
    for (const coop of state.items || []) {
      if (!isCoop(coop)) continue;
      const door = { col: coop.col + (coop.flip ? 0.55 : -0.02), row: coop.row + (coop.flip ? -0.02 : 0.55) };
      let flock = this.flocks.get(coop);
      if (!flock) this.flocks.set(coop, flock = []);
      while (flock.length < hensIn(coop)) flock.push({ ...door, inside: true, restUntil: now + flock.length * 500, heading: 0, stride: 0, phase: flock.length * 3, brown: flock.length % 3 === 1 });
      flock.length = hensIn(coop);
      const scared = wolf || isScared(coop), hide = scared || shelter;
      for (const hen of flock) {
        // O galinheiro mudou de lugar: elas vão junto.
        if (distance(hen, coop) > 2.6) Object.assign(hen, door, { inside: true, goal: null });
        if (hide && !hen.inside) hen.goal = door;
        else if (hide) hen.restUntil = now + 500 + hen.phase * 400;
        else if (!hide && !hen.goal && now > hen.restUntil) {
          // Quem ficou do lado de fora de uma cerca nova bate as asas e volta para casa.
          hen.goal = separated(hen, door) ? door : this.chooseGoal(coop, flock, hen, spotCost, goal => separated(door, goal) || separated(hen, goal));
        }
        if (!hide && !hen.goal && now > hen.restUntil) hen.restUntil = now + 2500;
        hen.moving = false;
        if (hen.goal) {
          hen.inside = false;
          const left = distance(hen, hen.goal), step = Math.min(left, (scared ? 2.4 : hide ? 1.2 : 0.55) * seconds);
          if (left > 0.02) hen.heading = Math.atan2((hen.goal.col - hen.col) - (hen.goal.row - hen.row), (hen.goal.col - hen.col) + (hen.goal.row - hen.row));
          if (left > 0) { hen.col += (hen.goal.col - hen.col) * step / left; hen.row += (hen.goal.row - hen.row) * step / left; }
          hen.stride += step; hen.moving = true;
          if (left - step < 0.02) {
            hen.inside = hide; hen.goal = null; hen.moving = false;
            hen.restUntil = now + 2500 + Math.random() * 6000;
          }
        }
        if (!hen.inside) this.shown.push(hen);
      }
    }
    return this.shown;
  }

  /** Na frente e dos lados do galinheiro, sem pisar nos canteiros nem umas nas outras. */
  chooseGoal(coop, flock, hen, spotCost, fenced) {
    for (let i = 0; i < 10; i++) {
      const angle = -0.9 + Math.random() * (Math.PI / 2 + 1.8), reach = 0.72 + Math.random() * 0.75;
      const goal = { col: coop.col + Math.cos(angle) * reach, row: coop.row + Math.sin(angle) * reach };
      if (spotCost(goal.col, goal.row, coop) > 0 || fenced(goal)) continue;
      if (flock.some(other => other !== hen && distance(other.goal || other, goal) < 0.32)) continue;
      return goal;
    }
    return null;
  }
}

