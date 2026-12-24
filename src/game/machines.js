// Plantadeira e colheitadeira: o caminho pelos canteiros e o desenho.
//
// São itens da loja com `machine` ("plant" ou "harvest") em CONFIG.items. O personagem vai até a
// máquina, ela percorre a fazenda cuidando de três fileiras por vez e volta para onde estava.
// Nada do trabalho fica guardado: cada canteiro muda na hora em que ela passa.
import { CONFIG } from "../config.js";
import { sheetOf } from "./sheet.js";
import { edgeBetween } from "./fences.js";
import { edgeKey, isGate, itemCells, itemCenter } from "./items.js";
import { garageOf, wallOf } from "./garage.js";
import { isShed } from "./shed.js";

const SHEET_URL = new URL("../../assets/maquinas.webp", import.meta.url).href;
const ROWS = ["planter", "harvester"]; // ordem das linhas da imagem
const FRAME = 560, COLS = 9;           // parada, quatro quadros de frente e quatro de costas
const TURN = 4, FRONT = 1, BACK = 5;
const BOX = 177.65;                    // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.6426 };    // meio da máquina, no chão, dentro do quadro
const FRAME_MS = 70;
const STEP_MS = 260;                   // tempo de um espaço ao outro
const TRAIL = 2;                       // a semeadeira vem atrás: planta dois espaços depois
const SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export const isMachine = item => !!CONFIG.items[item?.type]?.machine;

/* ---------- caminho ---------- */
/** Espaços e bordas por onde a máquina não passa. Porteiras e flores deixam passar. */
function obstacles(state, machine) {
  const cells = new Set(), add = (col, row) => cells.add(`${col}:${row}`);
  for (const item of state.items) if (item !== machine && (!CONFIG.items[item.type].walkable || isShed(item))) itemCells(item).forEach(({ col, row }) => add(col, row));
  // Do galpão em que ela está, a vaga dela é livre e só a parede do fundo não deixa passar.
  const garage = garageOf(state, machine);
  if (garage) itemCells(machine).forEach(({ col, row }) => cells.delete(`${col}:${row}`));
  for (const { col, row } of state.animals) add(Math.round(col), Math.round(row));
  if (state.dairyCooler) add(Math.round(state.dairyCooler.col), Math.round(state.dairyCooler.row));
  return { cells, edges: new Set([...state.fences.filter(fence => !isGate(fence)), ...(garage ? wallOf(garage) : [])].map(edgeKey)) };
}

/**
 * Caminho para cuidar dos canteiros de `targets` e voltar.
 *   grid: { cols, rows, left, top }, de FarmRenderer.gridSize
 * Devolve { points, jobs, missed }: por onde passa, começando e terminando no meio da vaga;
 * jobs[i] = { at, plot }, o ponto em que o canteiro é alcançado, em ordem; e os que ficaram sem caminho.
 */
export function planRoute(state, machine, targets, { cols, rows, left, top }) {
  const { cells, edges } = obstacles(state, machine);
  // Do que está à volta de cada espaço, só o que dá para atravessar.
  const at = (col, row) => (row + top) * cols + col + left;
  const spots = Array.from({ length: cols * rows }, (_, i) => ({ col: i % cols - left, row: Math.floor(i / cols) - top }));
  const near = spots.map(spot => cells.has(`${spot.col}:${spot.row}`) ? [] : SIDES.map(([dx, dy]) => ({ col: spot.col + dx, row: spot.row + dy }))
    .filter(next => next.col >= -left && next.row >= -top && next.col < cols - left && next.row < rows - top &&
      !cells.has(`${next.col}:${next.row}`) && !(edges.size && edges.has(edgeBetween(spot, next))))
    .map(next => at(next.col, next.row)));
  const home = itemCells(machine).map(({ col, row }) => at(col, row));
  const within = (spot, plot) => Math.max(Math.abs(spot.col - plot.col), Math.abs(spot.row - plot.row)) <= 1;

  /** Espaços até o mais perto que sirva, ou null. */
  function walk(from, wanted) {
    const came = new Int32Array(cols * rows).fill(-1), queue = [...from];
    for (const start of from) came[start] = start;
    for (let i = 0; i < queue.length; i++) {
      const here = queue[i];
      if (wanted(spots[here], here)) {
        const path = [here];
        while (came[path[0]] !== path[0]) path.unshift(came[path[0]]);
        return path;
      }
      for (const next of near[here]) if (came[next] === -1) { came[next] = here; queue.push(next); }
    }
    return null;
  }

  /** Faixas de três fileiras, uma depois da outra. `along`: eixo em que ela anda; `down`: por qual lado começa. */
  function sweep(along, down) {
    const across = along === "col" ? "row" : "col", side = down ? 1 : -1;
    const path = [], jobs = [], left = new Set(targets), missed = [];
    let here = home;
    const go = wanted => {
      const leg = walk(here, wanted);
      if (!leg) return false;
      for (const spot of here === home ? leg : leg.slice(1)) {
        path.push(spot);
        for (const plot of left) if (within(spots[spot], plot)) { left.delete(plot); jobs.push({ at: path.length, plot }); }
      }
      here = [here === home ? leg.at(-1) : path.at(-1)];
      return true;
    };
    while (left.size) {
      const first = Math.min(...[...left].map(plot => plot[across] * side)) * side;
      const band = [...left].filter(plot => (plot[across] - first) * side <= 2);
      const middle = band.some(plot => plot[across] !== first) ? first + side : first;
      const ends = [Math.min, Math.max].map(pick => pick(...band.map(plot => plot[along])));
      // Entra pela ponta mais perto de onde está.
      const now = spots[here[0]][along];
      if (Math.abs(now - ends[1]) < Math.abs(now - ends[0])) ends.reverse();
      for (const end of ends) go(spot => spot[along] === end && spot[across] === middle);
      // O que sobrou da faixa, atrás de uma cerca ou de um item.
      for (let rest; (rest = band.filter(plot => left.has(plot))).length;) {
        if (go(spot => rest.some(plot => within(spot, plot)))) continue;
        for (const plot of rest) { left.delete(plot); missed.push(plot); }
      }
    }
    return { path, jobs, missed, here };
  }

  const best = [["col", true], ["col", false], ["row", true], ["row", false]].map(([along, down]) => sweep(along, down))
    .sort((a, b) => a.missed.length - b.missed.length || a.path.length - b.path.length)[0];
  const center = itemCenter(machine), back = best.path.length ? walk(best.here, (_, spot) => home.includes(spot)) : null;
  return { points: [center, ...best.path.map(spot => spots[spot]), ...(back || []).slice(1).map(spot => spots[spot]), center], jobs: best.jobs, missed: best.missed };
}

/** Uma saída da máquina, do começo ao fim. A hora vem de quem desenha. */
export class Drive {
  /** onWork(plots): canteiros que ela alcançou agora. wait: por quanto tempo só liga o motor antes de sair, em ms. */
  constructor(item, { points, jobs }, now, onWork, wait = 0) {
    const trail = CONFIG.items[item.type].machine === "plant" ? TRAIL : 0;
    Object.assign(this, { item, points, onWork, started: now + wait, now, done: false });
    this.jobs = jobs.map(({ at, plot }) => ({ at: Math.min(at + trail, points.length - 1), plot }));
    // Começa com o lado em que estava parada.
    this.place = { ...points[0] };
    this.look = { back: false, flip: !!item.flip };
  }
  /** Onde ela vai estar daqui a `seconds`. */
  ahead(seconds) {
    const { points } = this, last = points.length - 1, progress = Math.min(last, Math.max(0, (this.now + seconds * 1000 - this.started) / STEP_MS));
    const step = Math.floor(progress), from = points[step], to = points[Math.min(last, step + 1)], part = progress - step;
    return { col: from.col + (to.col - from.col) * part, row: from.row + (to.row - from.row) * part };
  }
  update(now) {
    const { points } = this, last = points.length - 1, progress = Math.max(0, (now - this.started) / STEP_MS);
    this.now = now;
    const step = Math.min(last, Math.floor(progress)), from = points[step], to = points[Math.min(last, step + 1)], part = Math.min(1, progress - step);
    this.place = { col: from.col + (to.col - from.col) * part, row: from.row + (to.row - from.row) * part };
    // Da vaga para o primeiro espaço ela anda de lado: já vai virada para onde segue.
    const [a, b] = step === 0 && last > 2 ? [points[1], points[2]] : step === last - 1 && last > 2 ? [points[last - 2], points[last - 1]] : [from, to];
    const dx = b.col - a.col, dy = b.row - a.row;
    if (dx || dy) this.look = { back: dx + dy < 0, flip: Math.abs(dy) > Math.abs(dx) };
    const due = [];
    while (this.jobs.length && this.jobs[0].at <= progress) due.push(this.jobs.shift().plot);
    if (due.length) this.onWork(due);
    this.done = progress >= last;
  }
}

/* ---------- desenho ---------- */
export class MachineSprites {
  constructor(onReady) {
    this.mask = null;
    this.sheet = sheetOf(SHEET_URL, sheet => { if (sheet.ready) this.buildMask(); onReady(); }, { cell: FRAME });
  }

  // Silhuetas reduzidas da máquina parada, para o toque valer só em cima do desenho.
  buildMask() {
    const size = 56, canvas = document.createElement("canvas");
    canvas.width = size; canvas.height = size * ROWS.length;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    this.sheet.draw(g, 0, 0, FRAME, FRAME * ROWS.length, 0, 0, canvas.width, canvas.height);
    this.mask = { size, alpha: g.getImageData(0, 0, canvas.width, canvas.height).data };
  }

  /** x, y: meio da máquina, no chão. `drive`: a saída dela, ou nada quando está parada. */
  draw(c, x, y, scale, item, drive = null) {
    if (!this.sheet.want()) return;
    const { back, flip } = drive ? drive.look : { back: false, flip: item.flip };
    const frame = drive ? (back ? BACK : FRONT) + Math.floor(drive.now / FRAME_MS) % TURN : 0;
    const box = BOX * scale;
    c.save();
    c.translate(x, y);
    if (drive) this.drawDust(c, scale, drive);
    // O motor ligado treme um pouquinho.
    if (drive) c.translate(0, Math.sin(drive.now / 38) * 0.5 * scale);
    if (flip) c.scale(-1, 1);
    this.sheet.draw(c, frame * FRAME, ROWS.indexOf(item.type) * FRAME, FRAME, FRAME, -box * FEET.x, -box * FEET.y, box, box);
    c.restore();
  }

  /** Poeira da terra, atrás das rodas; na colheitadeira, também a palha. */
  drawDust(c, scale, { now, look, item }) {
    const x = (look.flip ? 1 : -1) * (look.back ? -1 : 1), y = look.back ? 0.5 : -0.5, puffs = 7;
    c.save();
    for (let i = 0; i < puffs; i++) {
      const age = (now / 900 + i / puffs) % 1, spread = ((i * 37) % 11 / 11 - 0.5) * 46;
      const px = (x * (30 + age * 26) - x * spread * 0.5) * scale, py = (y * (30 + age * 26) + spread * 0.25 - age * 10) * scale;
      c.globalAlpha = 0.42 * (1 - age);
      c.fillStyle = "#cdb48a";
      c.beginPath(); c.arc(px, py, (4 + age * 9) * scale, 0, Math.PI * 2); c.fill();
      if (item.type !== "harvester") continue;
      c.globalAlpha = 0.9 * (1 - age);
      c.fillStyle = "#f0cf62";
      c.fillRect(px + Math.sin(i * 5 + age * 4) * 7 * scale, py - (12 - age * 16) * scale, 4 * scale, 1.4 * scale);
    }
    c.restore();
  }

  /** dx, dy: distância do toque até o meio da máquina, em unidades da fazenda. */
  hit(dx, dy, item) {
    if (!this.mask) return false;
    const { size, alpha } = this.mask;
    const px = Math.floor(((item.flip ? -dx : dx) / BOX + FEET.x) * size), py = Math.floor((dy / BOX + FEET.y) * size);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    return alpha[((ROWS.indexOf(item.type) * size + py) * size + px) * 4 + 3] > 60;
  }
}

/** Faróis, à noite, como em itemLight: medidas a partir do meio da máquina. */
export function machineLight({ look }) {
  const x = look.flip === look.back ? 1 : -1, y = look.back ? -1 : 1;
  return { radius: 130, power: 0.8, bulbs: look.back ? [] : [[x * 30, y * 2, 16], [x * 44, y * 8 - 14, 14]] };
}
