// Presente diário: um por dia, em voltas de sete. No sétimo vem um enfeite raro.
//
// Quem falta um dia continua de onde parou. O controle fica em `state`, junto com o que foi
// ganho: a fazenda passa inteira de um aparelho para outro, então o presente nunca sai em dobro.
//
// Sem internet a data não pode ser conferida: vale um presente, e o próximo espera a conexão.
// Se a data estava adiantada, aquele presente passa a contar como o primeiro dia que ainda
// não tinha sido usado. Adiantar o relógio só antecipa um presente, sem ganhar nenhum a mais.
import { CONFIG } from "../config.js";
import { today } from "./clock.js";
import { isUnlocked } from "./levels.js";
import { isNewGame } from "./save.js";

const { days, coins: COINS, rares } = CONFIG.dailyGift;
export const GIFT_DAYS = days.length;
const whole = value => Number.isSafeInteger(value) && value > 0 ? value : 0;

/**
 * state.dailyGift
 *   count: quantos já foram abertos nesta fazenda
 *   day: dia do último (veja clock.js); before: o do anterior a ele
 *   checked: o dia do último foi conferido com a hora do site
 */
export function prepareGift(state) {
  const { count, day, before, checked } = state.dailyGift || {};
  state.dailyGift = { count: whole(count), day: whole(day), before: whole(before), checked: checked !== false };
}

/** Confere o presente aberto sem internet assim que a hora do site é conhecida. */
function review(gift, now) {
  if (gift.checked || !now.verified) return;
  gift.day = Math.min(gift.day, Math.max(now.day, gift.before + 1));
  gift.checked = gift.day <= now.day;
}

/** "new" (antes da primeira colheita), "ready", "taken" (já abriu hoje) ou "offline" (precisa de internet). */
export function giftStatus(state) {
  if (isNewGame(state, CONFIG.startingCoins)) return "new";
  const gift = state.dailyGift, now = today();
  review(gift, now);
  if (!now.verified && !gift.checked) return "offline";
  return now.day > gift.day ? "ready" : "taken";
}

function seedGift(state, rank) {
  const best = Object.keys(CONFIG.crops).filter(key => !CONFIG.crops[key].trader && isUnlocked(state, "crops", key))
    .sort((a, b) => CONFIG.crops[b].price - CONFIG.crops[a].price);
  const key = best[Math.min(rank, best.length) - 1];
  return { kind: "seeds", key, amount: CONFIG.crops[key].seconds >= 3600 ? 3 : 5 };
}
function rewardAt(state, index) {
  const { coins, seeds, rare } = days[index % GIFT_DAYS];
  if (rare) return { kind: "rare", key: rares[Math.floor(index / GIFT_DAYS) % rares.length] };
  if (seeds) return seedGift(state, seeds);
  return { kind: "coins", amount: Math.round((COINS.base + COINS.perLevel * state.level) * coins / 5) * 5 };
}

/** Posição do próximo presente na volta, de 0 a 6. */
export const nextGift = state => state.dailyGift.count % GIFT_DAYS;
/** Os sete presentes da volta em que está o presente `count`. */
export function giftWeek(state, count = state.dailyGift.count) {
  const first = count - count % GIFT_DAYS;
  return days.map((_, i) => rewardAt(state, first + i));
}

/** Entrega o presente de hoje e devolve o que veio, ou null se não há nenhum esperando. */
export function takeGift(state) {
  if (giftStatus(state) !== "ready") return null;
  const gift = state.dailyGift, now = today(), reward = rewardAt(state, gift.count);
  if (reward.kind === "coins") state.coins += reward.amount;
  else if (reward.kind === "seeds") state.seeds[reward.key] = (state.seeds[reward.key] || 0) + reward.amount;
  else state.itemStock[reward.key] = (state.itemStock[reward.key] || 0) + 1;
  state.dailyGift = { count: gift.count + 1, day: now.day, before: gift.day, checked: now.verified };
  return reward;
}
