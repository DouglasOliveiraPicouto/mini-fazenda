// Perigos da fazenda: corvos e ratinho atacam a lavoura, o lobo ronda o galinheiro.
// Aqui ficam as regras e o caminho de cada bicho; o desenho está em src/game/critters.js.
//
// Nada acontece com o jogo fechado ou com a fazenda fora da tela: quem chama `update` é o
// desenho da fazenda. A visita em andamento não vai para o progresso salvo; só a espera vai.
import { CONFIG } from "../config.js";
import { clearPlot, plotReady, plotWithered } from "./economy.js";
import { reaches } from "../game/items.js";
import { hensIn, isScared, loseHen, scareHens } from "../game/coop.js";

export const distance = (a, b) => Math.hypot(a.col - b.col, a.row - b.row);
const pick = list => list[Math.floor(Math.random() * list.length)];
/** Distância, em espaços, em que cada um espanta. */
const PLAYER_REACH = 1.7, CAT_REACH = 0.8, DOG_REACH = 1.5;
/** Velocidades em espaços por segundo. */
const SPEED = { crow: 4.2, mouse: 3.4, wolf: 2.6 }, FLEE = { crow: 6, mouse: 6.5, wolf: 5.6 };
const CARRYING = 2.2;              // com a galinha na boca, o lobo corre menos e dá para ver
const FLIGHT = 3.4;               // altura de voo dos corvos, em espaços
const CLIMB = 5;                  // espaços por segundo, para subir e descer
/** Lugar do corvo e do ratinho no canteiro: na frente da planta, um de cada lado. */
const BESIDE = [{ col: 0.36, row: -0.1 }, { col: -0.1, row: 0.36 }];
export const KINDS = ["crow", "mouse", "wolf"];

export class Dangers {
  /**
   * grid(): {cols, rows, left, top} da fazenda.  blocked(col, row): o lugar está ocupado?
   * paths: por onde os que andam no chão dão a volta em tudo e pulam as cercas (src/game/paths.js).
   * wildlife: os bichos da mata (src/systems/wildlife.js), de onde cada um sai e para onde volta.
   * onEvent(nome, dados): "coming", "eaten", "hens" e "scared". Chega fora do desenho.
   */
  constructor({ grid, blocked, paths, wildlife, onEvent }) {
    this.paths = paths;
    this.grid = grid;
    this.wildlife = wildlife;
    this.blocked = blocked;
    this.tell = (name, data) => queueMicrotask(() => onEvent(name, data));
    this.visit = null;            // { kind, actors, warned }
    this.calm = false;            // na fazenda de um amigo, ninguém ataca por conta própria
  }

  get actors() { return this.visit?.actors || []; }
  /** Quem ainda está atacando, e não indo embora. */
  get threats() { return this.actors.filter(actor => actor.mode !== "leaving"); }

  reset() { this.visit = null; this.wildlife.reset(); }

  /* ---------- quem vem, e quando ---------- */
  plotsFor(state, kind) {
    return state.plots.filter(plot => plot.crop && !plotWithered(plot) && CONFIG.dangers[kind].crops.includes(plot.crop));
  }
  coopsWithHens(state) {
    return state.items.filter(item => item.type === "coop" && hensIn(item) > 0 && !isScared(item));
  }
  canSend(state, kind) {
    return (kind === "wolf" ? this.coopsWithHens(state) : this.plotsFor(state, kind)).length > 0;
  }

  /**
   * seconds: tempo desde o último quadro.  player, cat, dog: posições, ou null.
   * night: é noite de verdade? Sem relógio (undefined), o lobo vem a qualquer hora.
   * dark: a fazenda aparece escura? Os corvos dormem, e os que estavam nela vão embora.
   */
  update(state, seconds, { player, cat, dog, night, dark }) {
    if (dark && this.visit?.kind === "crow") this.threats.forEach(actor => this.leave(actor));
    if (!this.visit) {
      if (this.calm) return;
      state.dangerWait = Number.isFinite(state.dangerWait) ? state.dangerWait - seconds : this.nextWait();
      if (state.dangerWait > 0) return;
      const options = KINDS.filter(kind => state.level >= CONFIG.dangers[kind].level && this.canSend(state, kind) && !(dark && kind === "crow"));
      // O lobo prefere a noite, mas de dia também aparece às vezes: há quem só jogue de dia.
      const weighted = options.flatMap(kind => Array(kind !== "wolf" || night === undefined ? 2 : night ? 5 : 1).fill(kind));
      if (weighted.length) this.send(state, pick(weighted), player);
      else state.dangerWait = 20;
      return;
    }
    for (const actor of this.actors) this.move(state, actor, seconds, { player, cat, dog });
    this.visit.actors = this.actors.filter(actor => !actor.gone);
    if (!this.visit.actors.length) {
      this.visit = null;
      state.dangerWait = this.nextWait();
    }
  }

  nextWait() {
    const [from, to] = CONFIG.dangers.every;
    return from + Math.random() * (to - from);
  }

  /** Começa uma visita. Devolve false se não houver o que atacar. */
  send(state, kind, player = null) {
    if (this.visit || !this.canSend(state, kind)) return false;
    this.visit = { kind, actors: [], warned: false, eaten: {} };
    if (kind === "wolf") {
      const coop = pick(this.coopsWithHens(state));
      const actor = this.newActor(kind, { coop, spot: this.besideCoop(coop) });
      this.visit.actors.push(actor);
    } else {
      const targets = this.choosePlots(state, kind, player);
      // Os corvos vêm um para cada planta; o ratinho é um só e vai de uma planta à outra.
      const first = kind === "crow" ? targets : targets.slice(0, 1);
      first.forEach((plot, index) => {
        const actor = this.newActor(kind, { plot, index, spot: this.besidePlot(plot, index), next: kind === "mouse" ? targets.slice(1) : [] });
        actor.guarded = kind === "crow" && reaches(state, "scarecrow", plot.col, plot.row);
        actor.delay = index * 0.7;
        this.visit.actors.push(actor);
      });
    }
    return true;
  }

  /**
   * Bichos na fazenda de um amigo: corvos de dia ou, com ela escura (`dark`), um ratinho. Ficam
   * nos canteiros, de preferência plantados, até alguém espantar, e não comem nada.
   * Devolve quem veio, ou null.
   */
  sendHarmless(state, player, dark = false) {
    if (this.visit) return null;
    const kind = dark ? "mouse" : "crow";
    const planted = state.plots.filter(plot => plot.crop), plots = planted.length ? planted : state.plots;
    const far = plot => Math.random() * 2 + (player && distance(player, plot) < 2.5 ? 5 : 0);
    const targets = plots.map(plot => ({ plot, score: far(plot) })).sort((a, b) => a.score - b.score).slice(0, dark ? 1 : 3);
    if (!targets.length) return null;
    this.visit = { kind, actors: [], warned: false, eaten: {}, harmless: true };
    targets.forEach(({ plot }, index) => {
      const actor = this.newActor(kind, { plot, index, spot: this.besidePlot(plot, index) });
      actor.delay = 0.8 + index * 0.7;
      this.visit.actors.push(actor);
    });
    return kind;
  }

  /** Uma ou duas plantas vizinhas, de preferência já crescidas e longe do personagem. */
  choosePlots(state, kind, player) {
    const all = this.plotsFor(state, kind);
    const open = kind === "crow" ? all.filter(plot => !reaches(state, "scarecrow", plot.col, plot.row)) : all;
    const plots = open.length ? open : all;
    const score = plot => Math.random() * 3 + (plotReady(plot) ? 0 : 2) + (player && distance(player, plot) < 2 ? 3 : 0);
    const first = plots.map(plot => ({ plot, score: score(plot) })).sort((a, b) => a.score - b.score)[0].plot;
    // Quem plantou pouco perde no máximo uma.
    const most = all.length < 4 ? 1 : 1 + Math.floor(Math.random() * CONFIG.dangers[kind].most);
    return [first, ...plots.filter(plot => plot !== first).sort((a, b) => distance(a, first) - distance(b, first))].slice(0, most);
  }

  besidePlot(plot, index = 0) {
    const { col, row } = BESIDE[index % 2];
    return { col: plot.col + col, row: plot.row + row };
  }
  besideCoop(coop) {
    // De preferência na frente do galinheiro, à vista.
    const spots = [[1.15, 0.25], [0.25, 1.15], [1, 1], [-1.1, 0.2], [0.2, -1.1]].map(([col, row]) => ({ col: coop.col + col, row: coop.row + row }));
    return spots.find(spot => !this.blocked(spot.col, spot.row)) || spots[0];
  }

  newActor(kind, data) {
    const { col, row, ...start } = this.wildlife.take(kind);
    return { kind, index: 0, heading: 0, ...data, ...start, ...this.fromForest({ col, row }), mode: "coming", done: 0, stride: 0, delay: 0 };
  }

  /** A mata conta os espaços do canto de trás; a fazenda, do canteiro inicial. */
  fromForest({ col, row }) { const { left, top } = this.grid(); return { col: col - left, row: row - top }; }
  toForest({ col, row }) { const { left, top } = this.grid(); return { col: col + left, row: row + top }; }

  /* ---------- cada quadro ---------- */
  move(state, actor, seconds, { player, cat, dog }) {
    actor.time = (actor.time || 0) + seconds;
    if (actor.delay > 0) { actor.delay -= seconds; return; }
    if (actor.mode === "leaving") {
      const left = this.walk(actor, actor.exit, actor.carrying ? CARRYING : FLEE[actor.kind], seconds);
      if (actor.kind === "crow") this.fly(actor, actor.exit.z + left * 0.6, seconds);
      if (left >= 0.05) return;
      // Se a câmera mudou e ele ainda aparece, continua até sair da tela.
      if (this.wildlife.inView(this.toForest(actor))) this.leave(actor);
      else actor.gone = true;
      return;
    }
    if (!this.visit.warned && this.onLand(actor, 1)) {
      this.visit.warned = true;
      this.tell("coming", { kind: actor.kind, crop: actor.plot?.crop, count: this.actors.length, guarded: !!actor.guarded });
    }
    // Alguém por perto põe o bicho para correr.
    const near = (who, reach) => who && distance(who, actor) < reach && actor.z < 1.2 && this.onLand(actor, 0.8);
    // Vindo da mata, o lobo cruza a fazenda: só o personagem perto do galinheiro o assusta.
    // Na fazenda de um amigo, os bichos chegam ao canteiro antes de fugir: quem visita é que vai até eles.
    const passing = actor.mode === "coming" && (this.visit.harmless || actor.kind === "wolf" && distance(actor, actor.spot) > 2.5);
    if (!passing && near(player, PLAYER_REACH)) return this.scare(actor, "player");
    if (actor.kind === "mouse" && !this.visit.harmless && near(cat, CAT_REACH)) return this.scare(actor, "cat");
    if (actor.kind === "wolf" && near(dog, DOG_REACH)) return this.scare(actor, "dog");

    if (actor.mode === "coming") {
      const left = this.walk(actor, actor.spot, SPEED[actor.kind], seconds);
      if (actor.kind === "crow") this.fly(actor, left * 0.6, seconds);
      if (actor.guarded && left < 2.2) return this.scare(actor, "scarecrow");
      // Um galinheiro todo fechado por construções: ele desiste.
      if (actor.coop && actor.short && left < 0.02 && distance(actor, actor.coop) > 2.5) return this.leave(actor);
      if (left < 0.02) { actor.mode = "busy"; actor.z = 0; actor.heading = this.restHeading(actor); }
      return;
    }
    if (this.visit.harmless) return;
    // Colhida, murcha ou removida antes da hora, a planta deixa de interessar.
    if (actor.plot && (!actor.plot.crop || plotWithered(actor.plot) || !state.plots.includes(actor.plot))) return this.nextPlant(state, actor);
    if (actor.coop && !state.items.includes(actor.coop)) return this.leave(actor);
    actor.done += seconds / CONFIG.dangers[actor.kind].seconds;
    if (actor.done < 1) return;
    if (actor.coop) {
      const { harm } = CONFIG.dangers.wolf;
      const taken = harm === "take" && loseHen(actor.coop);
      // A que sai é a última da fila do galinheiro (HenFlock); as caipiras são uma em cada três.
      if (taken) actor.carrying = { brown: hensIn(actor.coop) % 3 === 1 };
      scareHens(actor.coop, CONFIG.dangers.wolf.scareSeconds);
      this.tell("hens", { taken });
      return this.leave(actor);
    }
    const crop = actor.plot.crop;
    clearPlot(actor.plot);
    this.visit.eaten[crop] = (this.visit.eaten[crop] || 0) + 1;
    this.tell("eaten", { kind: actor.kind, crop, plot: actor.plot });
    this.nextPlant(state, actor);
  }

  nextPlant(state, actor) {
    const plot = actor.next?.shift();
    if (!plot?.crop || !state.plots.includes(plot)) return this.leave(actor);
    Object.assign(actor, { plot, spot: this.besidePlot(plot), mode: "coming", done: 0 });
  }

  scare(actor, by) {
    // Um susto vale para todos os corvos, mas o aviso é um só.
    const all = actor.kind === "crow" && by === "player" ? this.threats : [actor];
    all.forEach(one => this.leave(one));
    if (!this.visit.told) this.tell("scared", { kind: actor.kind, by });
    this.visit.told = true;
  }
  /** O personagem chegou: espanta quem estiver atacando. */
  shoo() { if (this.threats.length) this.scare(this.threats[0], "player"); }

  leave(actor) {
    actor.mode = "leaving";
    const refuge = this.wildlife.refuge(actor.kind, this.toForest(actor));
    actor.exit = { ...refuge, ...this.fromForest(refuge) };
  }

  onLand({ col, row }, margin = 0) {
    const { cols, rows, left, top } = this.grid();
    return col > -left - margin && row > -top - margin && col < cols - left - 1 + margin && row < rows - top - 1 + margin;
  }

  /** Anda até `goal` e devolve quanto falta. Só os corvos vão em linha reta. */
  walk(actor, goal, speed, seconds) {
    if (actor.kind !== "crow") {
      const { left, moved, heading, short } = this.paths.follow(actor, goal, speed, seconds, { small: actor.kind === "mouse", must: actor.mode === "leaving" });
      if (heading !== null) actor.heading = heading;
      actor.stride += moved;
      actor.short = short;
      return left;
    }
    const left = distance(actor, goal), moved = Math.min(left, speed * seconds);
    if (left > 0.02) actor.heading = Math.atan2((goal.col - actor.col) - (goal.row - actor.row), (goal.col - actor.col) + (goal.row - actor.row));
    if (left > 0) {
      actor.col += (goal.col - actor.col) * moved / left;
      actor.row += (goal.row - actor.row) * moved / left;
    }
    actor.stride += moved;
    return left - moved;
  }
  /** Leva o corvo até a altura pedida, sem saltos. */
  fly(actor, height, seconds) {
    const change = Math.min(FLIGHT, height) - actor.z;
    actor.z += Math.sign(change) * Math.min(Math.abs(change), CLIMB * seconds);
  }

  /** Parado, fica de lado, virado para o que veio atacar. */
  restHeading(actor) {
    const target = actor.plot || actor.coop, side = (target.col - actor.col) - (target.row - actor.row);
    return side < 0 ? -Math.PI / 3 : Math.PI / 3;
  }
}
