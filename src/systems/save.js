const KEY = "mini-fazenda-save-v1";
let frozen = false;
export function loadGame(fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved && typeof saved.coins === "number" ? { ...fallback, ...saved } : structuredClone(fallback);
  } catch { return structuredClone(fallback); }
}
export function saveGame(state) {
  if (frozen) return;
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (error) { console.warn("Não foi possível salvar o jogo", error); }
}
/**
 * Troca a fazenda deste aparelho por outra (ou por nenhuma, com null) e recarrega: ela passa
 * pela mesma conferência de quando o jogo abre. Até recarregar, nada grava por cima.
 */
export function replaceGame(state) {
  if (state) localStorage.setItem(KEY, JSON.stringify(state));
  else localStorage.removeItem(KEY);
  frozen = true;
  location.reload();
}
/** Fazenda recém-criada, sem nada que valha perguntar antes de trocar. */
export const isNewGame = (state, startingCoins) => state.level === 1 && !state.xp && state.coins <= startingCoins &&
  !state.landExpansions && !state.items?.length && !state.animals?.length && !state.fences?.length;
