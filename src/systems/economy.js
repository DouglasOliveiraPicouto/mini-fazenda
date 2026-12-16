export function buySeed(state, crop, quantity = 1) {
  const cost = crop.price * quantity;
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.seeds[crop.key] = (state.seeds[crop.key] || 0) + quantity;
  return true;
}
export function addXp(state, amount) {
  state.xp += amount;
  while (state.xp >= state.level * 50) {
    state.xp -= state.level * 50;
    state.level += 1;
    state.coins += 25;
  }
}