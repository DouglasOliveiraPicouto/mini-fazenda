// Desenho e andar dos bichos pequenos: corvos, passarinhos, ratinho, lobo, gato e galinhas.
// Os quadros são gravados de modelos 3D, como os do cachorro: cinco direções (as outras três
// são espelhadas), cada uma com 8 quadros em movimento e 8 no lugar.
import { drawHearts, drawShout, LONG_PET_MS, Pet } from "./pet.js";
import { hensIn, isCoop, isScared } from "./coop.js";
import { distance } from "../systems/dangers.js";
import { sheetOf } from "./sheet.js";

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
    for (const [kind, { file, frame }] of Object.entries(LOOKS)) {
      this.sheets[kind] = sheetOf(new URL(`../../assets/${file}`, import.meta.url).href, () => { if (kind === "hen") this.brownHen = null; onReady(); }, { cell: frame });
    }
  }

  /** As galinhas caipiras, pintadas quando a primeira aparece. */
  paintBrownHen() {
    const hen = this.sheets.hen.picture, canvas = document.createElement("canvas");
    canvas.width = hen.width; canvas.height = hen.height;
    const g = canvas.getContext("2d");
    g.drawImage(hen, 0, 0);
    g.globalCompositeOperation = "multiply"; g.fillStyle = BROWN; g.fillRect(0, 0, canvas.width, canvas.height);
    g.globalCompositeOperation = "destination-in"; g.drawImage(hen, 0, 0);
    this.brownHen = canvas;
  }

  /** x, y: apoio no chão. z: altura do voo, em espaços. stride: quanto já andou, em espaços. perched: no galho, quieto. */
  draw(c, kind, x, y, scale, { heading, moving, stride = 0, z = 0, fade = 1, brown = false, phase = 0, perched = false }, now = performance.now()) {
    const { frame, box, feet, shadow, step, fly, rest } = LOOKS[kind];
    const sheet = this.sheets[kind], ready = sheet.want();
    if (ready && brown && !this.brownHen) this.paintBrownHen();
    const turn = Math.atan2(Math.sin(heading), Math.cos(heading)), direction = Math.round(Math.abs(turn) / (Math.PI / 4));
    const pose = moving
      ? (fly ? Math.floor(now / fly + phase) % POSES
        : POSES - 1 - Math.floor(stride * step + phase) % POSES) // na imagem, o andar está gravado de trás para a frente
      : POSES + (this.still || perched ? 0 : Math.floor(now / rest + phase) % POSES);
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.globalAlpha *= Math.max(0, fade);
    // Quanto mais alto o voo, menor e mais fraca a sombra.
    const near = 1 / (1 + z * 0.5);
    c.fillStyle = `rgba(52,78,40,${0.24 * near})`;
    if (!perched) { c.beginPath(); c.ellipse(0, 0, shadow[0] * near, shadow[1] * near, 0, 0, Math.PI * 2); c.fill(); }
    if (ready) {
      if (turn > 0) c.scale(-1, 1);
      sheet.drawFrom(brown ? this.brownHen : sheet.picture, c, pose % SHEET_COLS * frame, direction * frame, frame, frame, -box / 2, -box * feet - z * Z, box, box);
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

/** O gato: o passeio, o descanso no cantinho e o carinho estão em src/game/pet.js. Ele corre atrás do ratinho. */
export class Cat extends Pet {
  constructor() { super({ stroll: 1.25, hurry: 3, flee: 4.8, chase: 6, stopShort: 0.6, stride: 1, chaseStride: 6, outings: [2, 5], beside: 0.37 }); }

  /** Altura da almofada, quando está nela. */
  get lift() { return this.home ? CUSHION : 0; }

  /** hop: altura do pulo sobre uma cerca baixa, em unidades da fazenda. */
  draw(c, sprites, x, y, scale, hop = 0, now = performance.now()) {
    y -= this.lift * scale;
    sprites.draw(c, "cat", x, y, scale, { heading: this.heading, moving: this.moving, stride: this.stride, z: hopSpaces(hop) }, now);
    const petted = this.petted(now);
    if (petted >= 1 && !this.quarry) return;
    c.save();
    c.translate(x, y); c.scale(scale, scale);
    if (petted < 1) drawHearts(c, this.petMs === LONG_PET_MS ? petted * 2 % 1 : petted, 38); else drawShout(c, "Miau!", 12, -44);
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

