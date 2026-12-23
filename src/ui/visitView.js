/**
 * A visita: a fazenda de um amigo na tela inteira, com quem está jogando passeando por ela.
 *
 * Ela tem o próprio desenho (FarmRenderer) e a própria cópia da fazenda. Nada aqui chega ao
 * progresso de quem visita nem ao do amigo; o agrado sai por `onReward`, depois que o servidor
 * confirma a ajuda. As plantas colhidas vão para o servidor em grupos, e de lá para o dono.
 */
import { CONFIG } from "../config.js";
import { FarmRenderer } from "../game/farm.js";
import { prepareVisit } from "../systems/visit.js";
import { clearPlot, plotReady, plotWithered } from "../systems/economy.js";
import { isNaturalNight, isNight } from "../systems/weather.js";
import { setCoinText } from "./coin.js";

const RETRIES = [0, 1500, 4000];
const GROUP = 40, GROUP_WAIT = 700; // plantas por pedido, e quanto esperar por mais uma
const HASTE = 0.4; // passo de quem tem mais de uma coisa para fazer
const GUESTS_TASK = "guests"; // na fila, o lugar dos canteiros é também o dos bichos
/** Quem aparece na visita: corvos de dia, um ratinho de noite. */
const GUESTS = {
  crow: { coming: name => `Corvos na fazenda! Toque neles para ajudar ${name}. 🐦`, gone: "Xô, corvos! 👏", done: "Corvos espantados!" },
  mouse: { coming: name => `Um ratinho na fazenda! Toque nele para ajudar ${name}. 🐭`, gone: "Xô, ratinho! 👏", done: "Ratinho espantado!" }
};
const wait = time => new Promise(done => setTimeout(done, time));
const plants = count => `${count} ${count === 1 ? "planta" : "plantas"}`;
/** Com sinal ruim, tenta de novo: o servidor reconhece o mesmo pedido. */
async function insist(request) {
  let result;
  for (const pause of RETRIES) {
    await wait(pause);
    result = await request();
    if (result.status && result.status < 500) break;
  }
  return result;
}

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
    renderer.sweepTask = plot => plotReady(plot) ? "harvest" : null;
    renderer.onPlotSweep = pick;
    renderer.onPlotClick = (col, row) => {
      const plot = renderer.state.plots.find(plot => plot.col === col && plot.row === row);
      if (plot && plotReady(plot)) pick(plot);
      else {
        if (plot && plotWithered(plot)) say(`Essa planta murchou. Só ${current.name} pode cuidar dela.`);
        stopWork();
        renderer.movePlayerTo(col, row);
      }
    };
    renderer.onGroundTap = stopWork;
    renderer.onDogTap = () => { renderer.dog.pet(); notify("Au au! 🐶"); };
    renderer.onCatTap = () => { renderer.cat.pet(); notify("Miau! 🐱"); };
    renderer.onThreatTap = () => addTask(GUESTS_TASK);
    renderer.onDanger = (name, { by }) => { if (name === "scared" && by === "player") help(); };
    window.addEventListener("farm:player-moved", ({ detail }) => {
      if (detail === renderer && current?.task) arrive();
    });
    window.addEventListener("farm:planting-finished", ({ detail }) => { if (detail === renderer && current?.task) gather(); });
    document.addEventListener("visibilitychange", () => { if (document.hidden && current) deliver(current); });
    return renderer;
  }

  /* O personagem faz uma coisa por vez, na ordem dos toques: colher um canteiro ou espantar os bichos. */
  function addTask(task) {
    const { tasks } = current;
    if (current.task === task || tasks.includes(task)) return;
    if (task === GUESTS_TASK) tasks.unshift(task); else tasks.push(task);
    if (current.task || tasks.length > 1) renderer.pace = HASTE;
    work();
  }
  /** Tocar em outro lugar desiste do que estava na fila. */
  function stopWork() {
    current.tasks.length = 0;
    if (renderer.playerMove) current.task = null;
    showTasks();
  }
  function showTasks() {
    renderer.queuedPlots = new Map([current.task, ...current.tasks].filter(task => task?.crop).map(plot => [`${plot.col}:${plot.row}`, null]));
    renderer.draw();
  }
  function work() {
    if (current.task) { showTasks(); return; }
    const task = current.task = current.tasks.shift() || null;
    showTasks();
    if (!task) { renderer.pace = 1; return; }
    const [threat] = renderer.dangers.threats, place = task === GUESTS_TASK ? threat?.plot : plotReady(task) && task;
    if (!place) { next(); return; }
    if (renderer.playerReached(place)) { arrive(); return; }
    renderer.playerMove = null;
    renderer.movePlayerTo(place.col, place.row);
    if (renderer.playerMove) return;
    // Sem caminho livre, os bichos são espantados de longe mesmo.
    if (task === GUESTS_TASK) { arrive(); return; }
    say("Não há caminho livre até essa planta.");
    next();
  }
  function next() {
    current.task = null;
    work();
  }
  function arrive() {
    if (current.task !== GUESTS_TASK) { renderer.playPlantingAnimation("harvesting"); return; }
    renderer.greet();
    renderer.dangers.shoo();
    next();
  }

  function pick(plot) {
    // O dedo também passa por canteiros vazios, crescendo ou murchos.
    if (!plotReady(plot)) return;
    // Sem `id`, a fazenda foi guardada por uma versão do jogo anterior à colheita dos amigos.
    if (!plot.id) say(`Para você colher aqui, ${current.name} precisa abrir o jogo mais uma vez.`);
    else addTask(plot);
  }
  /** Tira a planta do pé e a põe no próximo grupo que vai para o dono. */
  function gather() {
    const visit = current, plot = visit.task;
    visit.basket.push({ plot, was: { ...plot } });
    clearPlot(plot);
    visit.onPick();
    say(`${CONFIG.crops[visit.basket.at(-1).was.crop].emoji} Colhendo para ${visit.name}…`);
    clearTimeout(visit.waiting);
    if (visit.basket.length >= GROUP) deliver(visit);
    else visit.waiting = setTimeout(deliver, GROUP_WAIT, visit);
    next();
  }
  /** Um grupo de cada vez. Se a colheita não chegar ao servidor, as plantas voltam para o pé. */
  async function deliver(visit) {
    clearTimeout(visit.waiting);
    if (visit.delivering || !visit.basket.length) return;
    visit.delivering = true;
    const group = visit.basket.splice(0, GROUP), { status, picked, rewarded } = await insist(() => visit.harvest(group.map(({ was }) => was.id)));
    visit.delivering = false;
    const { coins, xp } = CONFIG.visits.harvest, open = current === visit, tell = text => { if (open) say(text); else notify(text, 3600); };
    if (status !== 200) {
      for (const { plot, was } of [...group, ...visit.basket.splice(0)]) Object.assign(plot, was);
      if (open) renderer.draw();
      tell(`Sem conexão: a colheita não chegou a ${visit.name}.`);
      return;
    }
    if (rewarded) visit.onReward({ coins: rewarded * coins, xp: rewarded * xp });
    visit.picked += picked;
    visit.rewarded += rewarded;
    if (visit.basket.length) { deliver(visit); return; }
    if (open && visit.task) return;
    if (!visit.picked) tell("Essas plantas já tinham sido colhidas.");
    else tell(`Você colheu ${plants(visit.picked)} para ${visit.name}! ${visit.rewarded
      ? `+${visit.rewarded * coins} 🪙 +${visit.rewarded * xp} XP` : "O agrado de hoje já acabou, amanhã tem mais."}`);
    visit.picked = visit.rewarded = 0;
  }

  /** Conta a ajuda com os bichos. */
  async function help() {
    const visit = current;
    if (!visit || visit.helped) return;
    visit.helped = true;
    say(GUESTS[visit.guest].gone);
    const result = await insist(() => visit.help(visit.token));
    const { coins, xp } = CONFIG.visits, done = result.status === 200;
    if (done && result.rewarded) visit.onReward({ coins, xp, helped: true });
    if (current !== visit) return;
    if (done && result.rewarded) say(`Você ajudou ${visit.name}! +${coins} 🪙 +${xp} XP`);
    else if (done) say(`Você ajudou ${visit.name}! O agrado de hoje já acabou, amanhã tem mais.`);
    else if (result.error === "helped") say("Você já tinha ajudado aqui hoje. Volte amanhã!");
    else say(`${GUESTS[visit.guest].done} Sem conexão, o agrado não pôde ser contado.`);
    setTimeout(() => { if (current === visit && !visit.task && !visit.basket.length) invite(); }, 5000);
  }
  /** Conta que há o que colher. Devolve false se não há. */
  function invite() {
    const ready = renderer.state.plots.filter(plot => plot.id && plotReady(plot)).length;
    if (ready) say(`${plants(ready)} no ponto! Toque ou passe o dedo para colher para ${current.name}.`);
    return !!ready;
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
    deliver(current);
    current = null;
    clearInterval(timer);
    view.hidden = true;
    behind.forEach(element => { element.inert = false; });
    // O personagem 3D volta para a fazenda de quem joga.
    renderer.farmer3D = null;
    renderer.playerMove = renderer.playerAction = null;
    renderer.queuedPlots.clear();
    renderer.pace = 1;
    renderer.state = null;
    onClose();
  }
  $("#visitBack").addEventListener("click", close);

  return {
    get open() { return !!current; },
    /**
     * name, farm, helped: do servidor. scenery: árvores e lagoa. farmer: o desenho da própria
     * fazenda, que empresta o personagem. help(token) e harvest(ids) avisam o servidor;
     * onPick() toca o som da colheita; onReward({ coins, xp }) paga o agrado.
     */
    show({ name, farm, helped, scenery, character, farmer, help: sendHelp, harvest, onPick, onReward }) {
      const state = prepareVisit(farm, scenery);
      current = {
        name, helped, help: sendHelp, harvest, onPick, onReward, token: crypto.randomUUID(),
        task: null, tasks: [], basket: [], picked: 0, rewarded: 0
      };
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
        if (helped) invite();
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
