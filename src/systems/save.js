const KEY = "mini-fazenda-save-v1";
export function loadGame(fallback) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return saved && typeof saved.coins === "number" ? { ...fallback, ...saved } : structuredClone(fallback);
  } catch { return structuredClone(fallback); }
}
export function saveGame(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (error) { console.warn("Não foi possível salvar o jogo", error); }
}