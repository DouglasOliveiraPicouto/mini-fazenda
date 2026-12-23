// Pesca no lago: quantos peixes há, qual morde e o cabo de guerra até tirá-lo da água.
// Aqui ficam só as regras; o desenho está em src/game/lake.js e a tela, em src/ui/fishingPanel.js.
import { CONFIG } from "../config.js";
import { addXp } from "./economy.js";
import { isUnlocked } from "./levels.js";
import { rainBetween } from "./weather.js";

const { capacity, every, rainGrowth, wait, rainWait, bite, offTime, stars, fish: FISH } = CONFIG.fishing;
export const FISH_KEYS = Object.keys(FISH);
const between = ([from, to]) => from + Math.random() * (to - from);

/* ---------- o lago, salvo em state.lake ---------- */
/** fish: peixes agora. since: de quando se conta o próximo. records: o maior de cada tipo, em kg. */
export function prepareLake(state, now = Date.now()) {
  const saved = state.lake && typeof state.lake === "object" ? state.lake : {};
  const fish = Number.isFinite(saved.fish) ? Math.max(0, Math.min(capacity, Math.floor(saved.fish))) : capacity;
  const records = {};
  for (const key of FISH_KEYS) if (saved.records?.[key] > 0) records[key] = Number(saved.records[key]);
  state.lake = { fish, since: Number.isFinite(saved.since) ? Math.min(saved.since, now) : now, records };
}

/** Segundos que contam para os peixes voltarem: na chuva, valem em dobro. */
const counted = (from, to) => (to - from) / 1000 + rainBetween(from, to) * (rainGrowth - 1);

/** Traz os peixes que já voltaram, também com o jogo fechado. */
export function refreshLake(state, now = Date.now()) {
  const { lake } = state;
  if (lake.fish >= capacity || lake.since > now) { lake.since = now; return; }
  const back = Math.floor(counted(lake.since, now) / every);
  if (!back) return;
  lake.fish = Math.min(capacity, lake.fish + back);
  // O que passou do último peixe continua contando para o próximo.
  lake.since = lake.fish >= capacity ? now : Math.round(now - (counted(lake.since, now) % every) * 1000 / (rainBetween(now - 1000, now) > 0 ? rainGrowth : 1));
}
/** Segundos até o próximo peixe, no ritmo de agora. */
export function nextFishIn(state, raining, now = Date.now()) {
  return Math.max(1, (every - counted(state.lake.since, now)) / (raining ? rainGrowth : 1));
}

/** Este é o momento de que o peixe gosta? */
const inSeason = ({ when }, { night, rain }) => !when || (when === "night" ? night : when === "rain" ? rain : !night);
export function chooseFish(state, conditions) {
  const options = FISH_KEYS.filter(key => isUnlocked(state, "products", key))
    .map(key => ({ key, chance: FISH[key].chance * (inSeason(FISH[key], conditions) ? 1 : offTime) }));
  let draw = Math.random() * options.reduce((sum, { chance }) => sum + chance, 0);
  return (options.find(({ chance }) => (draw -= chance) < 0) || options[0]).key;
}

/** O álbum: quem já foi pescado tem o tamanho do maior guardado. */
export const knowsFish = (state, key) => state.lake.records[key] > 0;
export const knownFish = state => FISH_KEYS.filter(key => knowsFish(state, key));
/** De 1 a 3 estrelas, pelo tamanho entre o menor e o maior que o peixe pode ter. */
export function fishStars(key, kilos) {
  const [from, to] = FISH[key].kilos, size = (kilos - from) / (to - from);
  return 1 + stars.filter(least => size >= least).length;
}

/** Guarda o peixe no Armazém. Devolve o que há de especial nele. */
export function keepFish(state, key, kilos, now = Date.now()) {
  const { lake } = state, isNew = !knowsFish(state, key), record = !isNew && kilos > (lake.records[key] || 0);
  if (lake.fish >= capacity) lake.since = now;
  lake.fish = Math.max(0, lake.fish - 1);
  lake.records[key] = Math.max(kilos, lake.records[key] || 0);
  state.inventory[key] = (state.inventory[key] || 0) + 1;
  addXp(state, FISH[key].xp);
  return { isNew, record };
}

/* ---------- uma pescaria ---------- */
const CAST_SECONDS = 0.75, SHOW_AFTER = 0.95;
const REACTION = 0.35;
const START = 0.3;               // quanto da linha já vem recolhido ao fisgar
/**
 * Fases: "ready", "cast" (linha no ar), "wait", "bite" (hora de fisgar), "reel" (puxando),
 * "caught" e "lost". Tudo com um dedo: tocar joga a linha e fisga; segurar puxa e soltar alivia.
 */
export class FishingSession {
  /**
   * cast: onde a boia cai, em unidades de cenário.  conditions(): { night, rain }.
   * canCast(): há peixes?  pick(): qual vai morder.  onCatch(key, kilos): tirou da água.
   * onPhase(fase): mudou de fase.
   */
  constructor({ cast, conditions, canCast, pick, onCatch, onPhase }) {
    Object.assign(this, { cast, conditions, canCast, pick, onCatch, onPhase });
    this.clock = 0;
    this.holding = false;
    this.lastHand = null;
    this.lostBy = null;
    this.clear();
    this.phase = "ready";
    this.since = 0;
  }

  clear() {
    this.bobber = null; this.fishAt = null; this.catching = null; this.key = null;
    this.tension = 0; this.progress = 0; this.burst = false; this.splashes = [];
  }
  go(phase) {
    this.phase = phase;
    this.since = this.clock;
    queueMicrotask(() => this.onPhase?.(phase));
  }
  get age() { return this.clock - this.since; }

  press() {
    this.holding = true;
    if (this.phase === "bite") this.hook();
    // Um instante de folga: o dedo que puxava o peixe não joga a linha de novo sem querer.
    else if (this.phase === "ready" || ((this.phase === "caught" || this.phase === "lost") && this.age > SHOW_AFTER)) this.throwLine();
  }
  release() { this.holding = false; }

  throwLine() {
    if (!this.canCast()) return;
    this.clear();
    this.target = { x: this.cast.x + (Math.random() - 0.5) * 34, y: this.cast.y + (Math.random() - 0.5) * 16 };
    this.go("cast");
  }
  hook() {
    this.progress = START;
    this.tension = 0.15;
    this.nextBurst = this.clock + 0.9 + Math.random() * 0.8;
    this.splash(1.2);
    this.go("reel");
  }
  splash(size = 1) { if (this.bobber) this.splashes = [...this.splashes.slice(-4), { x: this.bobber.x, y: this.bobber.y, at: this.clock, size }]; }
  lose(why) { this.lostBy = why; this.splash(1.1); this.fishAt = null; this.go("lost"); }

  /** Ponta da vara: aponta para o lado, recua no arremesso e verga com o peixe. */
  rodTip(hand) {
    this.lastHand = hand;
    let x = -46, y = -50;
    if (this.phase === "cast") {
      const t = Math.min(1, this.age / 0.4), swing = t < 0.45 ? -t / 0.45 : -1 + (t - 0.45) / 0.55;
      x += -swing * 74; y += swing * 14;
    } else if (this.phase === "bite") { x -= 5; y += 13 + Math.sin(this.clock * 34) * 2.5; }
    else if (this.phase === "reel") {
      const pull = this.tension;
      x += this.holding ? 9 : 0; y += 5 + pull * 24 + (this.burst ? Math.sin(this.clock * 40) * 2.2 : 0);
    } else if (this.phase === "caught") { x += 13; y -= 4; }
    return { x: hand.x + x, y: hand.y + y };
  }

  update(seconds) {
    this.clock += seconds;
    const { target } = this, sway = Math.sin(this.clock * 2.1);
    if (this.phase === "cast") {
      const t = Math.max(0, (this.age - 0.32) / (CAST_SECONDS - 0.32)), from = this.lastHand ? { x: this.lastHand.x - 40, y: this.lastHand.y - 45 } : { x: target.x + 50, y: target.y - 40 };
      if (!t) return;
      this.bobber = { x: from.x + (target.x - from.x) * t, y: target.y, z: (target.y - from.y) * (1 - t) + Math.sin(Math.PI * t) * 20, tilt: (1 - t) * -1.2 };
      if (this.age < CAST_SECONDS) return;
      this.bobber = { ...target, z: 0, tilt: 0 };
      this.splash();
      const { rain } = this.conditions();
      this.biteAt = between(wait) * (rain ? rainWait : 1);
      this.key = this.pick();
      this.from = { angle: Math.random() * Math.PI * 2, far: 46 };
      this.go("wait");
    } else if (this.phase === "wait") {
      // O vulto ronda a boia e chega perto pouco antes de morder; dá uns toques de aviso.
      const left = this.biteAt - this.age, near = Math.max(0.2, Math.min(1, left / 2.4)), a = this.from.angle + this.clock * 0.8;
      const far = this.from.far * near, x = target.x + Math.cos(a) * far, y = target.y + 4 + Math.sin(a) * far * 0.42;
      const nibble = left < 1.1 && left > 0.25 ? Math.max(0, Math.sin(left * 13)) * 1.3 : 0;
      this.fishAt = { x, y, angle: Math.atan2((target.y - y) * 1.6, target.x - x), size: this.shadowSize };
      this.bobber = { ...target, z: sway * 0.5 - nibble, tilt: sway * 0.08 + nibble * 0.12 };
      if (left <= 0) { this.splash(0.9); this.go("bite"); }
    } else if (this.phase === "bite") {
      this.bobber = { ...target, z: -5 + Math.sin(this.clock * 30) * 0.8, tilt: 0.3 };
      this.fishAt = { x: target.x - 5, y: target.y + 4, angle: 0, size: this.shadowSize };
      if (this.age > bite) this.lose("late");
    } else if (this.phase === "reel") this.reel(seconds);
    else if (this.phase === "caught") this.catching.t = this.age / 0.8;
    else if (this.phase === "lost" && this.bobber) this.bobber = { ...this.bobber, z: sway * 0.5, tilt: sway * 0.08 };
  }

  get shadowSize() { return 8 + FISH[this.key].strength * 9; }

  reel(seconds) {
    const { strength, pull } = FISH[this.key];
    // Peixes fortes dão arrancadas: é a hora de soltar.
    if (strength > 0.2 && this.clock > this.nextBurst) {
      this.burst = !this.burst;
      this.burstAt = this.clock;
      this.nextBurst = this.clock + (this.burst ? 0.8 + strength * 0.5 : 1.3 + Math.random() * 1.1);
      if (this.burst) this.splash(1.2);
    }
    if (this.holding) {
      // Na arrancada há um instante de folga, para dar tempo de ver o aviso e soltar.
      const rushing = this.burst && this.clock - this.burstAt > REACTION;
      this.tension += seconds * (rushing ? 0.4 + strength * 0.5 : 0.10 + strength * 0.16);
      this.progress += seconds / pull * (this.burst ? 0.35 : 1) * (1 - START);
    } else {
      this.tension -= seconds * 1.1;
      this.progress -= seconds * (0.05 + strength * 0.05);
    }
    this.tension = Math.max(0, this.tension);
    // A boia vem para o píer enquanto a linha é recolhida.
    const near = Math.max(0, (this.progress - START) / (1 - START)), fight = Math.sin(this.clock * (this.burst ? 9 : 4)) * (2 + strength * 5) * (this.burst ? 1.5 : 0.7);
    const x = this.target.x + near * 40, y = this.target.y + near * 7 + fight * 0.5;
    this.bobber = { x: x + fight, y, z: this.holding ? -1 : -3.4, tilt: fight * 0.05 };
    this.fishAt = { x: x + fight - 7, y: y + 4, angle: Math.PI + fight * 0.05, size: this.shadowSize };
    if (this.clock - (this.splashes.at(-1)?.at ?? 0) > (this.burst ? 0.28 : 0.75)) this.splash(this.burst ? 1.1 : 0.6);
    if (this.tension >= 1) this.lose("snapped");
    else if (this.progress <= 0) this.lose("escaped");
    else if (this.progress >= 1) {
      const [from, to] = FISH[this.key].kilos;
      // Os grandes são mais raros.
      this.kilos = Math.max(0.01, Number((from + (to - from) * Math.random() ** 1.8).toFixed(to < 1 ? 2 : 1)));
      this.fishAt = null;
      this.catching = { key: this.key, t: 0, size: 20 + FISH[this.key].strength * 24 };
      // Muda de fase antes de avisar: guardar o peixe redesenha a fazenda, que chama `update`.
      this.go("caught");
      this.result = this.onCatch(this.key, this.kilos);
    }
  }
}
