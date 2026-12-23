// Modelos da casa: a pessoa reforma a que já tem, no mesmo lugar, e a cozinha continua funcionando.
// Nome, nível e material de cada modelo ficam em CONFIG.houses.
//   item.model: modelo em uso (sem ele, a casa caipira)    item.models: os que já foram feitos
//   item.reform: { model, readyAt }, enquanto a reforma está em andamento
import { CONFIG } from "../config.js";
import { addXp } from "../systems/economy.js";
import { isUnlocked } from "../systems/levels.js";
import { isBuilt } from "./buildings.js";

const FIRST = "country";
const known = key => typeof key === "string" && Object.hasOwn(CONFIG.houses, key);

/* ---------- regras ---------- */
export const houseModel = item => item.model || FIRST;
export const ownsModel = (item, key) => key === FIRST || !!item.models?.includes(key);
/** A reforma em andamento, ou null. Ela segue com o jogo fechado. */
export const reforming = (item, now = Date.now()) => item?.reform?.readyAt > now ? item.reform : null;

/** Confere o progresso salvo. */
export function cleanHouse(item) {
  const models = (Array.isArray(item.models) ? item.models : []).filter((key, at, all) => known(key) && key !== FIRST && all.indexOf(key) === at);
  if (models.length) item.models = models; else delete item.models;
  if (!models.includes(item.model)) delete item.model;
  if (!isBuilt(item) || !known(item.reform?.model) || ownsModel(item, item.reform.model) || !Number.isFinite(item.reform.readyAt)) delete item.reform;
}

/** Já dá para entregar tudo o que a reforma pede? */
export function canReform(state, item, key) {
  if (item?.type !== "house" || !known(key) || !isBuilt(item) || item.reform || ownsModel(item, key) || !isUnlocked(state, "houses", key)) return false;
  const { coins, needs } = CONFIG.houses[key];
  return state.coins >= coins && Object.entries(needs).every(([part, amount]) => (state.inventory[part] || 0) >= amount);
}

/** Entrega o material e começa a reforma. */
export function startReform(state, item, key, now = Date.now()) {
  if (!canReform(state, item, key)) return false;
  const { coins, needs, seconds } = CONFIG.houses[key];
  state.coins -= coins;
  for (const [part, amount] of Object.entries(needs)) state.inventory[part] -= amount;
  item.reform = { model: key, readyAt: now + seconds * 1000 };
  return true;
}

/** Fecha as reformas cujo tempo acabou e dá a experiência. Devolve [{ item, model, xp }]. */
export function finishReforms(state, now = Date.now()) {
  return state.items.filter(item => item.reform?.readyAt <= now).map(item => {
    const { model } = item.reform, { xp } = CONFIG.houses[model];
    delete item.reform;
    item.models = [...(item.models || []), model];
    item.model = model;
    addXp(state, xp);
    return { item, model, xp };
  });
}

/** Troca, de graça, por um modelo que já foi feito. */
export function useModel(item, key) {
  if (!known(key) || !ownsModel(item, key) || item.reform || houseModel(item) === key) return false;
  if (key === FIRST) delete item.model; else item.model = key;
  return true;
}

/* ---------- desenho ---------- */
const image = name => new URL(`../../assets/${name}.webp`, import.meta.url).href;
/**
 * Cada imagem tem três quadros: em obras, pronta e com as luzes acesas. Medidas da fazenda, a partir
 * do centro da casa no chão.
 *   lift: altura do balão   chimney: boca da chaminé   bulbs: onde brilha à noite, [x, y, tamanho]
 */
const LOOKS = {
  cabin: {
    url: image("casa-madeira"), lift: 60, chimney: { x: 47, y: -95 }, radius: 135,
    bulbs: [[-9, -17, 18], [-30, -29, 16], [2, -13, 16], [27, -13, 20], [-14, -53, 14]]
  },
  townhouse: {
    url: image("casa-sobrado"), lift: 86, chimney: { x: 0, y: -135 }, radius: 145,
    bulbs: [[-33, -21, 18], [-16, -12, 18], [-38, -62, 14], [-4, -45, 14], [22, -10, 18], [43, -20, 18], [22, -47, 14], [43, -57, 14]]
  },
  mansion: {
    url: image("casa-casarao"), lift: 98, chimney: { x: -2, y: -141 }, radius: 160,
    bulbs: [[-35, -22, 18], [-20, -14, 18], [-30, -69, 14], [11, -48, 14], [31, -13, 18], [50, -22, 18], [31, -49, 14], [50, -58, 14], [4, -113, 12], [23, -113, 12]]
  }
};
const WORKS = 0, DONE = 1, LIT = 2, FRAMES = 3;
const BOX = 250.8;                  // tamanho do quadro na fazenda: o mesmo da casa caipira
const FEET = { x: 0.5, y: 0.7706 }; // centro da casa, no chão, dentro do quadro

/** O desenho do modelo à mostra, ou null para a casa caipira e a obra dela (src/game/items.js). */
export function houseLook(item, now = Date.now()) {
  if (item?.type !== "house") return null;
  const look = LOOKS[item.reform?.model || houseModel(item)];
  return look ? { ...look, works: !!reforming(item, now) } : null;
}

/** Luz da casa à noite, como em itemLight. */
export function houseLight(item) {
  const look = houseLook(item);
  if (!look) return null;
  if (look.works) return { radius: 0, power: 0, bulbs: [] };
  return { radius: look.radius, power: 0.75, bulbs: look.bulbs.map(([x, y, size]) => [item.flip ? -x : x, y, size]) };
}

export class HouseSprites {
  constructor(onReady) {
    this.onReady = onReady;
    this.sheets = {};
  }

  /** Cada imagem só é buscada quando uma casa daquele modelo aparece. */
  sheet({ url }) {
    if (this.sheets[url]) return this.sheets[url];
    const sheet = this.sheets[url] = { image: new Image(), mask: null, failed: false };
    sheet.image.onload = () => { sheet.mask = this.buildMask(sheet.image); this.onReady(); };
    sheet.image.onerror = () => { sheet.failed = true; console.warn(`Não foi possível carregar a imagem: ${url}`); this.onReady(); };
    sheet.image.src = url;
    return sheet;
  }

  // Silhuetas reduzidas, para o toque valer só em cima do desenho.
  buildMask(source) {
    const size = 80, canvas = document.createElement("canvas");
    canvas.width = size * FRAMES; canvas.height = size;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(source, 0, 0, canvas.width, size);
    return { size, alpha: g.getImageData(0, 0, canvas.width, size).data };
  }

  /** A imagem não veio: vale o desenho da casa caipira. */
  failed(look) { return this.sheet(look).failed; }

  /** x, y: centro da casa, no chão. lit: a cozinha está trabalhando. */
  draw(c, x, y, scale, item, look, lit) {
    const { image, mask } = this.sheet(look), box = BOX * scale, size = image.naturalHeight;
    if (!mask) return;
    c.save();
    c.translate(x, y);
    if (item.flip) c.scale(-1, 1);
    c.drawImage(image, (look.works ? WORKS : lit ? LIT : DONE) * size, 0, size, size, -box * FEET.x, -box * FEET.y, box, box);
    c.restore();
  }

  /** dx, dy: distância do toque até o centro da casa, em unidades da fazenda. */
  hit(dx, dy, item, look) {
    const { mask } = this.sheet(look);
    if (!mask) return Math.abs(dx) < 60 && dy > -120 && dy < 30;
    const px = Math.floor(((item.flip ? -dx : dx) / BOX + FEET.x) * mask.size), py = Math.floor((dy / BOX + FEET.y) * mask.size);
    if (px < 0 || py < 0 || px >= mask.size || py >= mask.size) return false;
    return mask.alpha[(py * mask.size * FRAMES + (look.works ? WORKS : DONE) * mask.size + px) * 4 + 3] > 60;
  }
}
