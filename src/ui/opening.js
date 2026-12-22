/**
 * Abertura do jogo no navegador: o toque em JOGAR é o que permite entrar em tela cheia.
 * Instalado, o jogo pula a abertura (html.opening-on é decidido em index.html).
 * Também cuida da instalação: o convite do Android e do computador e o passo a passo do iPhone.
 */
import { canFullscreen, enterFullscreen } from "./screen.js";

const GUIDE_SEEN = "mini-fazenda-guia-iphone-v1";
const root = document.documentElement;
const iphone = /iPhone|iPod/.test(navigator.userAgent);

/** account(): { phase, started }: a conta e se já existe uma fazenda neste navegador. */
export function createOpening({ account, openLogin }) {
  const view = document.querySelector("#opening");
  const part = name => view.querySelector(`[data-opening="${name}"]`);
  const play = part("play"), install = part("install"), guide = part("guide"), login = part("login");
  const more = document.querySelector("#moreInstall"), moreButton = more.querySelector('[data-install="button"]');
  const installed = !root.classList.contains("opening-on");
  let enter;
  const entered = new Promise(resolve => { enter = resolve; });

  function start() {
    root.classList.remove("opening-on");
    view.hidden = true;
    enter();
  }
  function seen() { try { return localStorage.getItem(GUIDE_SEEN) === "1"; } catch { return true; } }
  /** No iPhone, o ícone guarda uma fazenda separada da do Safari. */
  function explainFarm() {
    const { phase, started } = account();
    const text = phase === "in" ? "Ao abrir pelo ícone, entre na mesma conta para continuar esta fazenda."
      : !started ? ""
      : phase === "out" ? "Sua fazenda fica neste navegador. Para ela ir para o ícone, entre em uma conta aqui e depois lá."
      : "A fazenda deste navegador não passa para o ícone: lá, você começa uma nova.";
    document.querySelectorAll('[data-install="farm"]').forEach(element => { element.textContent = text; });
    login.hidden = !(started && phase === "out");
  }
  function showGuide() {
    explainFarm();
    try { localStorage.setItem(GUIDE_SEEN, "1"); } catch { /* aparece de novo na próxima vez */ }
    part("start").hidden = true;
    guide.hidden = false;
    guide.focus();
  }

  play.addEventListener("click", () => {
    if (iphone && !canFullscreen && !seen()) return showGuide();
    enterFullscreen();
    start();
  });
  part("skip").addEventListener("click", start);
  login.addEventListener("click", () => { start(); openLogin(); });

  /* Instalar */
  async function invite() {
    const event = window.installInvite;
    if (!event) return;
    window.installInvite = null; // cada convite só vale uma vez
    await event.prompt();
    showInstall();
  }
  function showInstall() {
    const ready = !!window.installInvite, steps = iphone && !installed;
    install.hidden = !ready && !steps;
    install.textContent = steps ? "📲 Colocar na Tela de Início" : "📲 Instalar o jogo";
    more.hidden = !ready && !steps;
    moreButton.hidden = !ready;
    more.querySelector('[data-install="iphone"]').hidden = !steps;
  }
  install.addEventListener("click", () => iphone ? showGuide() : invite());
  moreButton.addEventListener("click", invite);
  more.addEventListener("toggle", explainFarm);
  addEventListener("farm:installable", showInstall);
  addEventListener("appinstalled", () => { window.installInvite = null; showInstall(); });
  showInstall();

  if (installed) {
    view.hidden = true;
    enter();
    // Instalado em janela (no computador), o primeiro toque leva à tela cheia.
    addEventListener("pointerup", enterFullscreen, { once: true, capture: true });
    // Pede ao aparelho para não apagar a fazenda quando faltar espaço.
    navigator.storage?.persist?.().catch(() => {});
  }
  // Segurar o dedo ou clicar com o botão direito não abre o menu de página.
  document.addEventListener("contextmenu", event => { if (!event.target.closest?.("input")) event.preventDefault(); });

  return {
    entered,
    /** O jogo terminou de carregar. */
    ready() {
      play.disabled = false;
      play.textContent = "JOGAR";
    }
  };
}
