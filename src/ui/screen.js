/** Forma da tela (html.wide com o celular deitado) e tela cheia. */
const landscape = matchMedia("(orientation:landscape) and (max-height:500px)");
const appFullscreen = matchMedia("(display-mode:fullscreen)");
const root = document.documentElement;

export function applyShape() { root.classList.toggle("wide", landscape.matches); }

/** Avisa quando o aparelho vira; o iPhone às vezes só muda a orientação depois do resize. */
export const onScreenShape = callback => landscape.addEventListener("change", callback);

/** No iPhone é falso: o Safari só deixa vídeos. Se a Apple liberar, passa a valer sozinho. */
export const canFullscreen = !!(root.requestFullscreen && document.fullscreenEnabled);
/** Também conta o jogo instalado que já abre em tela cheia (manifest.json) e o F11. */
export const isFullscreen = () => !!document.fullscreenElement || appFullscreen.matches;

/** Só funciona durante um toque ou clique: é regra dos navegadores. */
export async function enterFullscreen() {
  if (!canFullscreen || isFullscreen()) return;
  try {
    await root.requestFullscreen({ navigationUI: "hide" });
    // No Chrome e no Edge, o Esc continua fechando as janelas do jogo; segurar o Esc sai da tela cheia.
    await navigator.keyboard?.lock?.(["Escape"]);
  } catch { /* o navegador não deixou: o jogo segue na janela */ }
}
export function leaveFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
/** Chama na hora e a cada mudança. */
export function onFullscreenChange(callback) {
  document.addEventListener("fullscreenchange", callback);
  appFullscreen.addEventListener("change", callback);
  callback();
}

applyShape();
