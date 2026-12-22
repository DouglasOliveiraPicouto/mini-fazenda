/**
 * O provador da Loja: o personagem em 3D com o que está vestindo ou provando, e as cores de pele.
 * As cores aparecem também em Mais, Personagem.
 */
import { CONFIG } from "../config.js";
import { lookOf, wearer } from "../systems/wardrobe.js";

const SIZE = 420;      // pontos do desenho
const MARGIN = 0.07;   // sobra cortada de cada lado do desenho
const FRONT = 0.3;     // um pouco de lado, para a roupa aparecer melhor
const TURN = 0.012;    // giro por ponto arrastado
let drawing = null;    // { state, look, renderer }, o que está na tela
let heading = FRONT;

const canvas = () => document.querySelector("#dresserCanvas");

export const skinSwatches = state => Object.entries(CONFIG.skins).map(([key, { name, color }]) =>
  `<button type="button" class="skin-swatch" data-action="setSkin" data-value="${key}" style="--skin:${color}" aria-pressed="${lookOf(state).skin === key}" aria-label="Pele ${name}"></button>`).join("");

async function draw() {
  const wanted = drawing, target = canvas();
  if (!wanted || !target) return;
  let picture = null;
  try { picture = await wanted.renderer.portrait(wanted.look, heading, SIZE); }
  catch (error) { console.warn("Provador sem 3D.", error); }
  if (wanted !== drawing) return;
  target.closest(".dresser").classList.toggle("no-preview", !picture);
  if (!picture) return;
  target.width = target.height = SIZE;
  // Sem as sobras em volta, que na fazenda dão lugar aos movimentos.
  const side = SIZE * (1 - 2 * MARGIN);
  target.getContext("2d").drawImage(picture, SIZE * MARGIN, SIZE * MARGIN, side, side, 0, 0, SIZE, SIZE);
}

/** Mostra `trying` por cima do que o personagem veste. Só redesenha quando algo muda. */
export function updateDresser(state, trying, renderer) {
  const look = { ...lookOf(state), ...trying }, id = JSON.stringify([wearer(state), look, renderer.farmer3D?.model.uuid]);
  if (drawing?.id === id) return;
  drawing = { id, look, renderer };
  draw();
}
/** Na próxima vez, o personagem volta a olhar para a frente. */
export function closeDresser() {
  drawing = null;
  heading = FRONT;
}

/** Arrastar gira o personagem; no teclado, as setas. */
export function bindDresser() {
  const target = canvas();
  let from = null, waiting = false;
  const turn = by => {
    heading += by;
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; draw(); });
  };
  target.addEventListener("pointerdown", event => { from = event.clientX; target.setPointerCapture(event.pointerId); });
  target.addEventListener("pointermove", event => {
    if (from === null) return;
    turn((event.clientX - from) * TURN);
    from = event.clientX;
  });
  for (const name of ["pointerup", "pointercancel"]) target.addEventListener(name, () => { from = null; });
  target.addEventListener("keydown", event => {
    const by = { ArrowLeft: -0.4, ArrowRight: 0.4 }[event.key];
    if (!by) return;
    event.preventDefault();
    turn(by);
  });
}
