// O cachorro da fazenda. O passeio, o descanso e o carinho estão em src/game/pet.js.
// Os quadros são gravados de um modelo 3D, em cinco direções; as outras três são espelhadas.
import { traceKennelDoor } from "./items.js";
import { drawHearts, drawShout, LONG_PET_MS, Pet } from "./pet.js";

const SHEET_URL = new URL("../../assets/cachorro-sprites.webp", import.meta.url).href;

const FRAME = 192;            // pixels de cada quadro na imagem
const SHEET_COLS = 8;
const BOX = 66;               // tamanho do quadro na fazenda (uma célula tem 76)
const FEET = { x: 0.5, y: 0.805 };
const POSE_FRAMES = 8;        // cada direção tem 8 quadros correndo e 8 sentado
const SIT_MS = 95;
/** Dentro da casinha ele fica deitado: só a cabeça e o peito aparecem na porta. */
const DEN = { aside: 12, down: 13 };

export class Dog extends Pet {
  constructor(onReady) {
    super({ stroll: 1.3, hurry: 3.2, chase: 7, stopShort: 0.9, stride: 8, chaseStride: 24, outings: [3, 6], beside: 0.37 });
    this.sheet = new Image();
    this.sheet.onload = onReady;
    this.sheet.onerror = () => console.warn("Não foi possível carregar a imagem do cachorro.");
    this.sheet.src = SHEET_URL;
  }

  get ready() { return this.sheet.complete && this.sheet.naturalWidth > 0; }

  /**
   * x, y: ponto de apoio no chão. scale: escala da fazenda. lift: altura do pulo sobre uma cerca baixa.
   * kennel: a casinha em que ele está ou está entrando, de `kennelOf`, em src/game/farm.js.
   */
  draw(c, x, y, scale, lift = 0, kennel = null, now = performance.now()) {
    const turn = Math.atan2(Math.sin(this.heading), Math.cos(this.heading));
    const direction = Math.round(Math.abs(turn) / (Math.PI / 4));
    const pose = this.moving
      ? Math.floor(this.stride) % POSE_FRAMES
      : POSE_FRAMES + (this.still ? 0 : Math.floor(now / SIT_MS) % POSE_FRAMES);
    const frame = direction * POSE_FRAMES * 2 + pose;
    const petted = this.petted(now), happy = petted < 1, held = this.petMs === LONG_PET_MS;
    // Com a mão do personagem na cabeça, ele fica quietinho.
    const hop = happy && !held && !this.still ? Math.abs(Math.sin(petted * Math.PI * 4)) * 5 * (1 - petted) : 0;

    const body = () => {
      if (!this.ready) return;
      c.save();
      if (turn > 0) c.scale(-1, 1);
      c.drawImage(this.sheet, (frame % SHEET_COLS) * FRAME, Math.floor(frame / SHEET_COLS) * FRAME, FRAME, FRAME, -BOX * FEET.x, -BOX * FEET.y - hop, BOX, BOX);
      c.restore();
    };
    const inside = kennel?.inside || 0;

    if (inside) {
      c.save();
      c.translate(kennel.x, kennel.y);
      c.scale(scale, scale);
      traceKennelDoor(c, kennel.flip);
      c.clip();
      c.translate((x - kennel.x) / scale + (kennel.flip ? -1 : 1) * DEN.aside * inside, (y - kennel.y) / scale + DEN.down * inside);
      body();
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    c.save();
    // Entrando ou saindo, o corpo do lado de fora some ou aparece aos poucos.
    c.globalAlpha *= 1 - inside;
    c.fillStyle = "rgba(52,78,40,.24)";
    c.beginPath(); c.ellipse(0, 0, 15, 6.5, 0, 0, Math.PI * 2); c.fill();
    c.translate(0, -lift);
    if (inside < 1) body();
    c.restore();
    if (happy) drawHearts(c, held ? petted * 2 % 1 : petted);
    if (this.quarry && Math.floor(now / 350) % 2 === 0) drawShout(c, "Au!", 14, -46);
    c.restore();
  }

  /** dx, dy: distância do toque até os pés, em unidades da fazenda. */
  hit(dx, dy) { return Math.abs(dx) < 17 && dy > -42 && dy < 7; }
}
