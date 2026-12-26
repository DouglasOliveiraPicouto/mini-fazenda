// Galpão dos tratores: um telhado grande com duas vagas, uma para a plantadeira e outra para a colheitadeira.
//
// Ele só divide o chão com as máquinas, e cada uma fica bem em cima de uma vaga, virada para a saída.
// Não guarda quem está nele: a máquina está no galpão quando o lugar dela é o de uma vaga.
// Cada vaga é desenhada em duas partes, com a máquina entre elas, e entra na fila do desenho como um
// item de 2 × 2 espaços: assim o que está em volta fica na frente ou atrás do pedaço certo.
import { CONFIG } from "../config.js";
import { sheetOf } from "./sheet.js";

const SHEET_URL = new URL("../../assets/galpao.webp", import.meta.url).href;
const FRAME = 1040;                  // quadros de 2 × 2: vaga de trás e da frente; o fundo em cima e o telhado embaixo
const BOX = 269.96;                  // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.6257 };  // centro do galpão, no chão, dentro do quadro
const PARTS = ["back", "front"];
const SPAN = 2;                      // cada vaga tem 2 × 2 espaços

export const isGarage = item => !!CONFIG.items[item?.type]?.garage;

/** O canto de cada vaga, da que fica mais atrás na tela para a da frente. */
export const stallsOf = ({ col, row, flip }) => [0, SPAN].map(step => flip ? { col: col + step, row } : { col, row: row + step });
/** O lugar, em espaços da fazenda, fica nesta vaga? */
export const inStall = (stall, { col, row }) =>
  col > stall.col - 0.5 && col < stall.col + SPAN - 0.5 && row > stall.row - 0.5 && row < stall.row + SPAN - 0.5;
export const stallCenter = ({ col, row }) => ({ col: col + (SPAN - 1) / 2, row: row + (SPAN - 1) / 2 });

const sameSpot = (a, b) => a.col === b.col && a.row === b.row;
/** O galpão que tem uma vaga com o canto neste espaço, ou nada. */
export const garageAt = (state, spot) => (state.items || []).find(item => isGarage(item) && stallsOf(item).some(stall => sameSpot(stall, spot)));
/** O galpão em que a máquina está guardada, ou nada. */
export const garageOf = (state, item) => CONFIG.items[item.type]?.machine ? garageAt(state, item) : undefined;
/** Quem está em cada vaga: [máquina ou null, máquina ou null]. */
export const parkedIn = (state, garage) => stallsOf(garage).map(stall =>
  state.items.find(item => CONFIG.items[item.type].machine && sameSpot(item, stall)) || null);
/** Quem entra em cada vaga de um galpão novo. A semeadeira é larga atrás e cabe melhor na vaga da frente. */
export const guestsFor = machines => ["harvest", "plant"].map(work => machines.find(item => CONFIG.items[item.type].machine === work) || null);
/** O fundo é uma parede: o lado de cada espaço por onde nada passa. */
export const wallOf = garage => [0, 1, 2, 3].map(step => garage.flip
  ? { col: garage.col + step, row: garage.row, side: 0 } : { col: garage.col, row: garage.row + step, side: 3 });

export class GarageSprites {
  constructor(onReady) {
    this.mask = null;
    this.sheet = sheetOf(SHEET_URL, sheet => { if (sheet.ready) this.buildMask(); onReady(); }, { cell: FRAME });
  }

  // Silhuetas reduzidas, para o toque valer só em cima do desenho.
  buildMask() {
    const size = 90, canvas = document.createElement("canvas");
    canvas.width = canvas.height = size * 2;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    this.sheet.draw(g, 0, 0, canvas.width, canvas.height);
    this.mask = { size, alpha: g.getImageData(0, 0, canvas.width, canvas.height).data };
  }

  /** x, y: centro do galpão, no chão. `stall`: 0 ou 1; `part`: "back" ou "front". */
  draw(c, x, y, scale, { flip }, stall, part) {
    if (!this.sheet.want()) return;
    c.save();
    c.translate(x, y);
    c.scale(flip ? -scale : scale, scale);
    this.sheet.draw(c, stall * FRAME, PARTS.indexOf(part) * FRAME, FRAME, FRAME, -BOX * FEET.x, -BOX * FEET.y, BOX, BOX);
    c.restore();
  }

  /** O contorno do chão, quando ele está escolhido. */
  drawMark(c, x, y, scale, { flip }) {
    const side = flip ? -scale : scale;
    c.save();
    c.strokeStyle = "#fff6a8"; c.lineWidth = 2.5 * scale; c.lineJoin = "round";
    c.beginPath();
    for (const [dx, dy] of [[39, -59], [116, -20], [-39, 59], [-116, 20]]) c.lineTo(x + dx * side, y + dy * scale);
    c.closePath(); c.stroke();
    c.restore();
  }

  /** dx, dy: distância do toque até o centro do galpão, em unidades da fazenda. `roof`: só o telhado e os esteios da frente. */
  hit(dx, dy, { flip }, roof = false) {
    if (!this.mask) return Math.abs(dx) < 110 && dy > -130 && dy < 50;
    const { size, alpha } = this.mask;
    const px = Math.floor(((flip ? -dx : dx) / BOX + FEET.x) * size), py = Math.floor((dy / BOX + FEET.y) * size);
    if (px < 0 || py < 0 || px >= size || py >= size) return false;
    return (roof ? [1] : [0, 1]).some(row => [0, 1].some(col => alpha[((row * size + py) * size * 2 + col * size + px) * 4 + 3] > 60));
  }
}

/** Uma luminária na beirada de cada vaga, à noite, como em itemLight. */
export const garageLight = ({ flip }) => ({ radius: 150, power: 0.65, bulbs: [[79, -82, 13], [-1, -42, 13]].map(([x, y, size]) => [flip ? -x : x, y, size]) });
