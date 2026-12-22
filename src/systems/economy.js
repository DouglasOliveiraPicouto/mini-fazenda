import { CONFIG } from "../config.js";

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

/** Tempo desta plantação. `plot.seconds` só existe quando havia um poço perto ao plantar. */
export const plotSeconds = plot => plot.seconds || CONFIG.crops[plot.crop].seconds;
export const plotAge = plot => (Date.now() - plot.plantedAt) / 1000;
export const plotReady = plot => !!plot.crop && plotAge(plot) >= plotSeconds(plot);

/** 45 → "45s", 240 → "4 min", 5400 → "1h 30min" */
export function formatTime(seconds) {
  if (seconds < 60) return `${Math.max(1, Math.ceil(seconds))}s`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)}h${rest ? ` ${rest}min` : ""}`;
}
