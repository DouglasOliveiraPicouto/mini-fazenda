// Fábrica: transforma o que está no Armazém em produtos que valem mais.
// As receitas ficam em CONFIG.recipes; qualquer item da loja com `slots` pode ter as suas.
import { CONFIG } from "../config.js";
import { addXp } from "../systems/economy.js";

export const isFactory = item => !!CONFIG.items[item?.type]?.slots;
export const recipesFor = type => Object.entries(CONFIG.recipes).filter(([, recipe]) => recipe.at === type);

/** Nome, emoji e valor de um ingrediente: planta, leite ou produto. */
export function ingredient(key) {
  if (key === "milk") return { name: "Leite", emoji: "🥛", sell: CONFIG.milkSell };
  return CONFIG.crops[key] || CONFIG.products[key];
}

/** Descarta do progresso salvo o que não corresponde a uma receita. */
export function cleanJobs(item) {
  item.jobs = (Array.isArray(item.jobs) ? item.jobs : [])
    .filter(job => CONFIG.recipes[job?.recipe]?.at === item.type && Number.isFinite(job.readyAt))
    .slice(0, CONFIG.items[item.type].slots);
}

/* Cada pedido guarda só a hora em que fica pronto, então a produção segue com o jogo fechado. */
export const jobsDone = (item, now = Date.now()) => (item.jobs || []).filter(job => job.readyAt <= now);
export const isWorking = (item, now = Date.now()) => (item.jobs || []).some(job => job.readyAt > now);

/** Quantas vezes dá para fazer a receita agora, pelos ingredientes e pelos lugares livres. */
export function canMake(state, item, key) {
  const { needs } = CONFIG.recipes[key];
  const free = CONFIG.items[item.type].slots - item.jobs.length;
  return Math.max(0, Math.min(free, ...Object.entries(needs).map(([part, amount]) => Math.floor((state.inventory[part] || 0) / amount))));
}

/** Gasta os ingredientes e põe a receita no fim da fila. Devolve quantas entraram. */
export function startJobs(state, item, key, wanted = 1, now = Date.now()) {
  const { needs, seconds } = CONFIG.recipes[key];
  const amount = Math.min(wanted, canMake(state, item, key));
  for (let i = 0; i < amount; i++) {
    for (const [part, used] of Object.entries(needs)) state.inventory[part] -= used;
    const start = Math.max(now, item.jobs.at(-1)?.readyAt || 0);
    item.jobs.push({ recipe: key, readyAt: start + seconds * 1000 });
  }
  return amount;
}

/** Leva o que ficou pronto para o Armazém. Devolve a quantidade de cada produto e a experiência. */
export function takeJobs(state, item, now = Date.now()) {
  const done = jobsDone(item, now), made = {};
  let xp = 0;
  for (const { recipe } of done) {
    const { makes } = CONFIG.recipes[recipe];
    made[makes] = (made[makes] || 0) + 1;
    state.inventory[makes] = (state.inventory[makes] || 0) + 1;
    xp += CONFIG.recipes[recipe].xp;
  }
  item.jobs = item.jobs.filter(job => !done.includes(job));
  if (xp) addXp(state, xp);
  return { made, xp };
}
