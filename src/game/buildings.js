// Construções erguidas por etapas (casa e celeiro). As etapas ficam em CONFIG.items, no campo
// `stages`: a pessoa entrega as moedas e os produtos, espera, e a obra sobe para a próxima.
//   item.stage: etapas concluídas    item.readyAt: hora em que a etapa em andamento termina
import { CONFIG } from "../config.js";
import { addXp } from "../systems/economy.js";

const stagesOf = item => CONFIG.items[item?.type]?.stages;
export const isBuilding = item => !!stagesOf(item);
/** Etapas concluídas até agora. A obra segue com o jogo fechado. */
export const stagesDone = (item, now = Date.now()) =>
  Math.min(stagesOf(item).length, (item.stage || 0) + (item.readyAt <= now ? 1 : 0));
export const isBuilt = (item, now = Date.now()) => !isBuilding(item) || stagesDone(item, now) >= stagesOf(item).length;
export const isUnderWork = (item, now = Date.now()) => isBuilding(item) && item.readyAt > now;
export const hasBuilt = (state, type) => (state.items || []).some(item => item.type === type && isBuilt(item));

/** A etapa que falta fazer, ou null com a construção pronta. */
export const nextStage = item => isBuilt(item) ? null : stagesOf(item)[stagesDone(item)];

/** Confere o progresso salvo. */
export function cleanBuilding(item) {
  item.stage = Math.max(0, Math.min(stagesOf(item).length, Math.floor(item.stage) || 0));
  if (!Number.isFinite(item.readyAt) || item.stage >= stagesOf(item).length) delete item.readyAt;
}

/** Já dá para entregar tudo o que a etapa pede? */
export function canDeliver(state, item) {
  const stage = nextStage(item);
  return !!stage && !isUnderWork(item) && state.coins >= stage.coins &&
    Object.entries(stage.needs).every(([key, amount]) => (state.inventory[key] || 0) >= amount);
}

/** Entrega o material e começa a etapa. */
export function startStage(state, item, now = Date.now()) {
  if (!canDeliver(state, item)) return false;
  const { coins, needs, seconds } = nextStage(item);
  state.coins -= coins;
  for (const [key, amount] of Object.entries(needs)) state.inventory[key] -= amount;
  item.stage = stagesDone(item, now);
  item.readyAt = now + seconds * 1000;
  return true;
}

/** Fecha as etapas cujo tempo acabou e dá a experiência. Devolve [{ item, stage, xp }]. */
export function finishStages(state, now = Date.now()) {
  return state.items.filter(item => isBuilding(item) && item.readyAt <= now).map(item => {
    const stage = stagesOf(item)[item.stage];
    item.stage += 1;
    delete item.readyAt;
    addXp(state, stage.xp);
    return { item, stage: stage.name, xp: stage.xp };
  });
}

/* Celeiro pronto: os animais produzem mais rápido. */
const barnPace = state => hasBuilt(state, "barn") ? CONFIG.items.barn.animalPace : 1;
const MILK_SECONDS = 60;
/** Tempo de uma vaca para dar cada leite, em ms. */
export const milkTime = state => MILK_SECONDS * 1000 * barnPace(state);

/** Leva o ritmo do celeiro para ovelhas e porcos, sem perder o que já andou da produção. */
export function paceAnimals(state, now = Date.now()) {
  const pace = barnPace(state);
  for (const animal of state.animals) {
    if (!CONFIG.animals[animal.type].makes || (animal.pace || 1) === pace) continue;
    animal.since = now - (now - animal.since) * pace / (animal.pace || 1);
    if (pace === 1) delete animal.pace; else animal.pace = pace;
  }
}
