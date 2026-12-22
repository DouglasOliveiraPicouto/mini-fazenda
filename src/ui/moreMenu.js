/**
 * Aba Mais: uma lista de partes fechadas, que abrem ao toque, uma de cada vez.
 * Para criar outra, basta um <details class="more-item"> em index.html.
 */
import { isTurned } from "./screen.js";

export function createMoreMenu() {
  const items = [...document.querySelectorAll("#moreMenu details")];
  const topbar = document.querySelector(".topbar");
  items.forEach(item => item.addEventListener("toggle", () => {
    if (!item.open) return;
    items.forEach(other => { if (other !== item) other.open = false; });
    // Fechar uma parte comprida acima empurra a que abriu para fora da tela: traz o título de volta.
    item.style.scrollMarginTop = `${topbar.offsetHeight + 8}px`;
    const space = isTurned() ? innerWidth : innerHeight;
    item.scrollIntoView({ block: item.offsetHeight > space / 2 ? "start" : "nearest" });
  }));
  return { close() { items.forEach(item => { item.open = false; }); } };
}
