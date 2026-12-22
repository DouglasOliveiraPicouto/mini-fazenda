// Tela deitada no celular.
//
// Com a rotação do aparelho liberada, basta virar o celular: o navegador gira a
// página. Com ela travada, o iPhone não deixa um site girar a tela, então o jogo
// gira o próprio conteúdo por CSS (html.turned, em game.css). Nesse caso o toque
// continua chegando nas coordenadas do aparelho em pé, e as funções abaixo
// convertem tudo para as coordenadas de quem está vendo o jogo deitado.

const KEY = "mini-fazenda-tela-deitada";
const portrait = window.matchMedia("(orientation:portrait) and (max-width:650px)");
const landscape = window.matchMedia("(orientation:landscape) and (max-height:500px)");
const root = document.documentElement;
let wanted = false;
try { wanted = localStorage.getItem(KEY) === "1"; } catch { /* sem armazenamento, começa em pé */ }

export const isTurned = () => root.classList.contains("turned");

/** Aplica o giro só enquanto o aparelho está em pé; virado de verdade, não precisa. */
export function applyTurn() {
  root.classList.toggle("turned", wanted && portrait.matches);
  root.classList.toggle("wide", isTurned() || landscape.matches);
}

export function toggleTurn() {
  wanted = !wanted;
  try { localStorage.setItem(KEY, wanted ? "1" : "0"); } catch { /* vale só até fechar */ }
  applyTurn();
  return isTurned();
}

export function screenPoint({ clientX, clientY }) {
  return isTurned() ? { x: clientY, y: root.clientWidth - clientX } : { x: clientX, y: clientY };
}

export function screenRect(element) {
  const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
  if (!isTurned()) return { left, top, right, bottom, width, height };
  const wide = root.clientWidth;
  return { left: top, top: wide - right, right: bottom, bottom: wide - left, width: height, height: width };
}

/** Avisa quando o aparelho vira; o iPhone às vezes só muda a orientação depois do resize. */
export function onScreenShape(callback) {
  portrait.addEventListener("change", callback);
  landscape.addEventListener("change", callback);
}

applyTurn();
