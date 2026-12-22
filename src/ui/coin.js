/**
 * Moeda do jogo. O emoji 🪙 muda de desenho em cada aparelho e fica escuro em
 * alguns celulares, então a tela mostra sempre a imagem de assets/moeda.svg.
 */
export const COIN = `<i class="coin" aria-hidden="true"></i>`;

/** Escreve um texto simples no elemento, trocando cada 🪙 pela imagem da moeda. */
export function setCoinText(element, text) {
  const parts = String(text).split("🪙").flatMap((part, index) => {
    if (!index) return [part];
    const coin = document.createElement("i");
    coin.className = "coin";
    coin.setAttribute("aria-hidden", "true");
    return [coin, part];
  });
  element.replaceChildren(...parts);
}
