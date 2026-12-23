/**
 * Primeiros passos: quem começa uma fazenda aprende nela mesma a plantar, colher e vender.
 *
 * Um cartão diz o que fazer e uma mão aponta onde tocar. Nada fica bloqueado: a pessoa joga
 * à vontade e o guia acompanha. O andamento fica em `state.guide`, então continua de onde
 * parou e vai junto com a fazenda para outros aparelhos.
 */
import { CONFIG } from "../config.js";
import { formatTime, plotAge, plotReady, plotSeconds, plotWithered } from "../systems/economy.js";
import { isNewGame } from "../systems/save.js";
import { isWatering } from "../systems/weather.js";

const STEPS = ["plant", "harvest", "sell"];
const ENOUGH = 3;            // canteiros plantados para passar à colheita sem fechar as sementes
const SOON = 15;             // segundos
const SWEEP_TIME = 2600;     // a mão passando pelos canteiros, em milissegundos
const start = () => ({ step: "plant", planted: 0, harvested: 0 });
const whole = value => Number.isSafeInteger(value) && value > 0 ? value : 0;

/** Só uma fazenda que ainda não foi jogada começa com o guia. */
export function prepareGuide(state) {
  const { step, planted, harvested } = state.guide || {};
  if (step === "done" || STEPS.includes(step)) state.guide = { step, planted: whole(planted), harvested: whole(harvested) };
  else {
    const untouched = isNewGame(state, CONFIG.startingCoins) && !Object.values(state.inventory).some(amount => amount > 0);
    state.guide = untouched ? start() : { step: "done" };
  }
}

/**
 * armedSeed(): semente em uso. queued(plot): o canteiro já está na fila do personagem.
 * paused(): há uma janela ou outro modo na frente. save(): guarda o andamento.
 * gift(): há um presente esperando. onEnd(openGift): a pessoa fechou o último cartão.
 */
export function createGuide({ getState, renderer, armedSeed, queued, paused, save, gift, onEnd }) {
  const layer = document.querySelector("#guide"), card = layer.querySelector(".guide-card"), hand = layer.querySelector(".guide-hand"), ring = layer.querySelector(".guide-ring");
  const part = name => layer.querySelector(`[data-guide="${name}"]`);
  const text = part("text"), time = part("time"), skip = part("skip"), next = part("next");
  const picker = document.querySelector("#seedPicker");
  const still = matchMedia("(prefers-reduced-motion:reduce)");
  let running = false, ending = false, recenter = true, shown = "", chosen = null, scrolled = false;

  const guide = () => getState().guide;
  const active = () => ending || guide().step !== "done";
  const viewIs = name => document.body.classList.contains(`mobile-view-${name}`);
  const visible = element => element?.offsetParent ? element : null;
  /** Botão do menu; com o celular deitado ele fica recolhido no ☰. */
  const menu = view => visible(document.querySelector(`.mobile-nav-item[data-view="${view}"]`)) || document.querySelector("#menuToggle");

  function go(step) {
    Object.assign(guide(), { step }, step === "harvest" && { harvested: 0 });
    recenter = true; chosen = null; scrolled = false;
    save();
  }
  function finish() {
    getState().guide = { step: "done" };
    ending = true;
    save();
  }

  /* Onde a mão aponta */
  function onScreen(plot) {
    const { left, top } = renderer.gridSize(), { camera } = renderer, box = renderer.canvas.getBoundingClientRect();
    const ground = renderer.tileGround(plot.col + left, plot.row + top);
    return { x: box.left + ground.x * camera.zoom + camera.x, y: box.top + ground.y * camera.zoom + camera.y };
  }
  function reachable({ x, y }) {
    const box = renderer.canvas.getBoundingClientRect(), floor = visible(picker) ? picker.getBoundingClientRect().top : box.bottom - renderer.insets.bottom;
    const ceiling = card.getBoundingClientRect().bottom;
    return x > box.left + 24 && x < box.right - 24 && y > ceiling + 6 && y < floor - 6;
  }
  /** Um canteiro, sempre o mesmo enquanto servir: o mais perto do meio da tela. */
  function onePlot(plots) {
    if (!plots.includes(chosen) || !reachable(onScreen(chosen))) {
      const away = plot => { const { x, y } = onScreen(plot); return Math.hypot(x - innerWidth / 2, y - innerHeight * 0.55); };
      chosen = plots.reduce((best, plot) => !best || away(plot) < away(best) ? plot : best, null);
    }
    return chosen && { points: [onScreen(chosen)] };
  }
  /** Canteiros vizinhos na mesma linha, para mostrar que dá para passar o dedo. */
  function manyPlots(plots) {
    let best = [];
    for (const first of plots) {
      const run = [first];
      for (let near; run.length < 4 && (near = plots.find(plot => plot.row === first.row && plot.col === run.at(-1).col + 1));) run.push(near);
      if (run.length > best.length && run.every(plot => reachable(onScreen(plot)))) best = run;
    }
    return best.length > 1 ? { points: [onScreen(best[0]), onScreen(best.at(-1))] } : onePlot(plots);
  }
  const element = target => target && { element: target };

  /** O que mostrar agora: { text, time, target }. Também passa para o próximo passo quando for a hora. */
  function plan() {
    const state = getState(), progress = state.guide, farm = viewIs("farm");
    const crops = state.plots.filter(plot => plot.crop && !plotWithered(plot)), ready = crops.filter(plotReady);
    if (progress.step === "plant") {
      const empty = state.plots.filter(plot => !plot.crop && !queued(plot)), choosing = !!visible(picker);
      if (progress.planted >= ENOUGH || (progress.planted && (!choosing || !empty.length || ready.length)) || (!empty.length && crops.length)) { go("harvest"); return plan(); }
      if (!state.plots.length) return { text: "Prepare um canteiro: abra a Loja e toque em Terreno.", target: viewIs("shop") ? null : element(menu("shop")) };
      if (!farm) return { text: "Volte para a fazenda para plantar.", target: element(menu("farm")) };
      if (!empty.length && state.plots.some(plotWithered)) return { text: "Estas plantas murcharam. Toque em uma para limpar os canteiros.", target: onePlot(state.plots.filter(plot => plotWithered(plot) && !queued(plot))) };
      if (armedSeed()) return { text: "Passe o dedo nos canteiros para plantar em vários.", target: manyPlots(empty) };
      if (choosing) {
        const seed = picker.querySelector(".seed-pick:not(:disabled)"), name = CONFIG.crops[seed?.dataset.pickSeed]?.name.toLowerCase();
        return { text: name ? `Escolha a semente. A de ${name} cresce mais rápido.` : "Escolha uma semente.", target: element(seed) };
      }
      return { text: "Vamos plantar? Toque em um canteiro.", target: onePlot(empty) };
    }
    if (progress.step === "harvest") {
      const waiting = ready.filter(plot => !queued(plot));
      const left = plot => (plotSeconds(plot) - plotAge(plot)) / (isWatering() ? CONFIG.weather.rainGrowth : 1);
      // Se o resto da mesma leva está quase pronto, vale esperar para vender mais.
      if (progress.harvested && !ready.length && (progress.harvested >= ENOUGH || !crops.some(plot => left(plot) < SOON))) { go("sell"); return plan(); }
      if (ready.length) {
        if (!farm) return { text: "Está na hora de colher! Volte para a fazenda.", target: element(menu("farm")) };
        return { text: "Está pronto! Toque ou passe o dedo para colher.", target: waiting.length ? manyPlots(waiting) : null };
      }
      if (!crops.length) { Object.assign(progress, start()); go("plant"); return plan(); }
      const first = crops.reduce((best, plot) => left(plot) < left(best) ? plot : best);
      return { text: `${CONFIG.crops[first.crop].name} crescendo. Enquanto espera, toque na grama para passear.`, time: formatTime(left(first)) };
    }
    const goods = Object.keys(CONFIG.crops).filter(key => state.inventory[key] >= 1);
    if (!goods.length) { finish(); return null; }
    if (!viewIs("warehouse")) return { text: "A colheita foi para o Armazém. Abra para vender.", target: element(menu("warehouse")) };
    const button = document.querySelector(`#inventoryList [data-action="sell-crop-${goods[0]}"]`);
    if (button && !scrolled) { scrolled = true; button.scrollIntoView({ block: "center" }); }
    return { text: "Toque em Vender para ganhar moedas.", target: element(button) };
  }
  function goodbye() {
    return { text: "Muito bem! Você já sabe cuidar da fazenda. Em Pedidos, os vizinhos pagam mais, e o resto está em Mais, Como jogar.", done: true };
  }

  /* Desenho */
  function point(target, now) {
    let x, y, up = true, box = null;
    if (target?.points) {
      const [from, to = from] = target.points, t = still.matches ? 0 : Math.min(1, now % SWEEP_TIME / (SWEEP_TIME * 0.75)), ease = t * t * (3 - 2 * t);
      x = from.x + (to.x - from.x) * ease; y = from.y + (to.y - from.y) * ease;
      if (!reachable({ x, y })) x = undefined;
    } else if (target?.element) {
      box = target.element.getBoundingClientRect();
      if (box.width) { up = box.top < 90; x = box.left + box.width / 2; y = up ? box.bottom - 6 : box.top + 6; }
    }
    hand.hidden = x === undefined;
    ring.hidden = hand.hidden || !box;
    if (hand.hidden) return;
    hand.classList.toggle("up", up);
    hand.classList.toggle("sweep", target.points?.length > 1);
    hand.style.transform = `translate(${x}px,${y}px)`;
    if (box) Object.assign(ring.style, { transform: `translate(${box.left}px,${box.top}px)`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: getComputedStyle(target.element).borderRadius });
  }
  function write(view) {
    const step = view.done ? STEPS.length : STEPS.indexOf(guide().step), openGift = !!view.done && gift();
    const key = JSON.stringify([view.text, step, openGift]);
    time.hidden = !view.time;
    if (view.time && time.textContent !== view.time) time.textContent = view.time;
    if (key === shown) return;
    shown = key;
    text.textContent = view.text;
    layer.querySelectorAll(".guide-steps li").forEach((item, index) => {
      item.classList.toggle("done", index < step);
      if (index === step) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
    });
    skip.hidden = !!view.done;
    next.hidden = !view.done;
    next.textContent = openGift ? "Abrir meu presente" : "Continuar";
  }
  function frame(now) {
    if (!active()) { running = false; hide(); return; }
    requestAnimationFrame(frame);
    if (paused()) { hide(); return; }
    const view = ending ? goodbye() : plan() || goodbye();
    layer.hidden = false;
    document.body.classList.add("guiding");
    write(view);
    document.body.style.setProperty("--guide", `${card.offsetHeight + 8}px`);
    // Ao começar um passo, traz os canteiros de volta se a pessoa andou com a tela.
    if (recenter && view.target?.points) {
      recenter = false;
      if (!view.target.points.every(reachable) && !visible(picker) && !renderer.pointers.size) renderer.glide(() => renderer.resetCamera());
    }
    point(view.target, now);
  }
  function hide() {
    if (layer.hidden) return;
    layer.hidden = true;
    document.body.classList.remove("guiding");
  }
  function run() {
    if (running || !active()) return;
    running = true;
    requestAnimationFrame(frame);
  }

  function close(openGift = false) {
    getState().guide = { step: "done" };
    ending = false;
    hide();
    save();
    onEnd(openGift);
  }
  skip.addEventListener("click", () => close());
  next.addEventListener("click", () => close(gift()));

  run();
  return {
    get active() { return active(); },
    /** Uma ação terminou: "plant", "harvest" ou "sell" (vender ou entregar a um vizinho). */
    did(action) {
      const progress = guide();
      if (progress.step === "done") return;
      if (action === "plant") progress.planted++;
      else if (action === "harvest") progress.harvested++;
      else if (progress.step === "sell" || (progress.step === "harvest" && progress.harvested)) finish();
    },
    /** De novo, a pedido, em qualquer fazenda. */
    restart() { getState().guide = start(); ending = false; recenter = true; chosen = null; shown = ""; save(); run(); },
    /** A fazenda foi trocada por outra (recomeçar). */
    follow() { ending = false; recenter = true; chosen = null; shown = ""; run(); }
  };
}
