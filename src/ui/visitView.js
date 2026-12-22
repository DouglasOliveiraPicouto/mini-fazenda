/**
 * A visita: a fazenda de um amigo na tela inteira, com quem está jogando passeando por ela.
 *
 * Ela tem o próprio desenho (FarmRenderer) e a própria cópia da fazenda. Nada aqui chega ao
 * progresso de quem visita nem ao do amigo; o agrado sai por `onReward`, depois que o servidor
 * confirma a ajuda.
 */
import { CONFIG } from "../config.js";
import { FarmRenderer } from "../game/farm.js";
import { prepareVisit } from "../systems/visit.js";
import { isNaturalNight, isNight } from "../systems/weather.js";
import { setCoinText } from "./coin.js";

const RETRIES = [0, 1500, 4000];
/** Quem aparece na visita: corvos de dia, um ratinho de noite. */
const GUESTS = {
  crow: { coming: name => `Corvos na fazenda! Toque neles para ajudar ${name}. 🐦`, gone: "Xô, corvos! 👏", done: "Corvos espantados!" },
  mouse: { coming: name => `Um ratinho na fazenda! Toque nele para ajudar ${name}. 🐭`, gone: "Xô, ratinho! 👏", done: "Ratinho espantado!" }
};
const wait = time => new Promise(done => setTimeout(done, time));

export function createVisitView({ notify, onClose }) {
  const $ = selector => document.querySelector(selector);
  const view = $("#visitView"), note = $("#visitNote"), bar = view.querySelector(".visit-bar");
  const behind = document.querySelectorAll(".app, .mobile-nav");
  let renderer = null, current = null, timer = null;

  /** O desenho só é criado na primeira visita. */
  function getRenderer() {
    if (renderer) return renderer;
    renderer = new FarmRenderer($("#visitCanvas"));
    renderer.visiting = true;
    renderer.dangers.calm = true;
    renderer.isNight = isNight;
    renderer.isNaturalNight = isNaturalNight;
    renderer.measureInsets = canvas => ({ top: bar.getBoundingClientRect().bottom - canvas.top, bottom: canvas.bottom - note.getBoundingClientRect().top, left: 0 });
    renderer.onPlotClick = (col, row) => renderer.movePlayerTo(col, row);
    renderer.onDogTap = () => notify("Au au! 🐶");
    renderer.onCatTap = () => notify("Miau! 🐱");
    renderer.onThreatTap = goShoo;
    renderer.onDanger = (name, { by }) => { if (name === "scared" && by === "player") help(); };
    window.addEventListener("farm:player-moved", ({ detail }) => {
      if (detail !== renderer || !current?.chasing) return;
      current.chasing = false;
      shoo();
    });
    return renderer;
  }

  function shoo() {
    renderer.greet();
    renderer.dangers.shoo();
  }
  /** Corre até o bicho. Se não houver caminho, espanta de longe mesmo. */
  function goShoo() {
    const [threat] = renderer.dangers.threats;
    if (!threat || current.chasing) return;
    renderer.movePlayerTo(threat.plot.col, threat.plot.row);
    if (renderer.playerMove) current.chasing = true;
    else shoo();
  }

  /** Conta a ajuda. Com sinal ruim, tenta de novo: o servidor reconhece a mesma visita. */
  async function help() {
    const visit = current;
    if (!visit || visit.helped) return;
    visit.helped = true;
    say(GUESTS[visit.guest].gone);
    let result;
    for (const pause of RETRIES) {
      await wait(pause);
      result = await visit.help(visit.token);
      if (result.status && result.status < 500) break;
    }
    const { coins, xp } = CONFIG.visits, done = result.status === 200;
    if (done && result.rewarded) visit.onReward();
    if (current !== visit) return;
    if (done && result.rewarded) say(`Você ajudou ${visit.name}! +${coins} 🪙 +${xp} XP`);
    else if (done) say(`Você ajudou ${visit.name}! O agrado de hoje já acabou, amanhã tem mais.`);
    else if (result.error === "helped") say("Você já tinha ajudado aqui hoje. Volte amanhã!");
    else say(`${GUESTS[visit.guest].done} Sem conexão, o agrado não pôde ser contado.`);
  }

  const say = text => setCoinText(note, text);

  /** Onde quem visita aparece: um espaço livre à frente dos canteiros, à vista, sem espantar os bichos de cara. */
  function enterFarm(state) {
    const { cols, rows, left, top } = renderer.gridSize();
    const { plots } = state, middle = key => plots.length ? plots.reduce((sum, plot) => sum + plot[key], 0) / plots.length : 1;
    const front = { col: middle("col") + 2.5, row: middle("row") + 2.5 };
    let best = null, bestScore = Infinity;
    for (let row = 0; row < Math.min(rows, top + 16); row++) for (let col = 0; col < Math.min(cols, left + 16); col++) {
      const cell = { col: col - left, row: row - top };
      if (renderer.playerCellBlocked(cell.col, cell.row, left, top)) continue;
      const nearest = Math.min(3, ...plots.map(plot => Math.hypot(plot.col - cell.col, plot.row - cell.row)));
      const score = Math.hypot(cell.col - front.col, cell.row - front.row) + (3 - nearest) * 3;
      if (score < bestScore) { best = cell; bestScore = score; }
    }
    return best || { col: 0, row: 4 };
  }

  /** Chama os bichos, se ainda falta ajudar. Os corvos vão embora ao anoitecer, e vem o ratinho. */
  function callGuests() {
    if (!current || current.helped || renderer.dangers.visit) return;
    const kind = renderer.dangers.sendHarmless(renderer.state, renderer.state.player, isNight());
    if (!kind) return;
    current.guest = kind;
    say(GUESTS[kind].coming(current.name));
  }

  function close() {
    if (!current) return;
    current = null;
    clearInterval(timer);
    view.hidden = true;
    behind.forEach(element => { element.inert = false; });
    // O personagem 3D volta para a fazenda de quem joga.
    renderer.farmer3D = null;
    renderer.playerMove = null;
    renderer.state = null;
    onClose();
  }
  $("#visitBack").addEventListener("click", close);

  return {
    get open() { return !!current; },
    /**
     * name, farm, helped: do servidor. scenery: árvores e lagoa. farmer: o desenho da própria
     * fazenda, que empresta o personagem. help(token) avisa o servidor; onReward() paga o agrado.
     */
    show({ name, farm, helped, scenery, character, farmer, help: sendHelp, onReward }) {
      const state = prepareVisit(farm, scenery);
      current = { name, helped, help: sendHelp, onReward, token: crypto.randomUUID(), chasing: false };
      $("#visitName").textContent = name;
      $("#visitLevel").textContent = `⭐ Nível ${state.level}`;
      say(helped ? "Você já ajudou aqui hoje. Aproveite o passeio!" : "Um passeio pela fazenda. Olhe à vontade!");
      view.hidden = false;
      behind.forEach(element => { element.inert = true; });
      try {
        getRenderer();
        renderer.dangers.reset();
        renderer.landscape = null;
        // Um personagem 3D só: dois ao mesmo tempo pesam no celular.
        renderer.farmer3D = farmer.farmer3D;
        renderer.farmerFootLine = farmer.farmerFootLine;
        renderer.farmerSprite.src = `./assets/${CONFIG.characters[character].sprites}`;
        renderer.state = state;
        state.player = enterFarm(state);
        renderer.setState(state);
        renderer.resize();
        renderer.resetCamera();
        renderer.startAmbientAnimation();
        renderer.greet();
      } catch (error) {
        console.error("Visita:", error);
        close();
        notify("Não foi possível mostrar essa fazenda agora.");
        return;
      }
      callGuests();
      timer = setInterval(() => { renderer.draw(); callGuests(); }, 1000);
      $("#visitBack").focus({ preventScroll: true });
    }
  };
}
