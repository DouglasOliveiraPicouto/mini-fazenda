import { CONFIG } from "../config.js";
import { formatTime } from "../systems/economy.js";
import { isUnlocked, requiredLevel } from "../systems/levels.js";
import { FISH_KEYS, knowsFish, nextFishIn } from "../systems/fishing.js";
import { COIN } from "./coin.js";
import { productPicture } from "./productPicture.js";

const WHEN = { day: "☀️ de dia", night: "🌙 à noite", rain: "🌧️ na chuva" };
const LOST = {
  late: "O peixe comeu a isca e foi embora. Toque assim que a boia afundar!",
  snapped: "A linha arrebentou! Solte quando o botão ficar vermelho.",
  escaped: "O peixe escapou. Segure o botão para puxar a linha."
};
/** Quando o peixe aparece mais. */
export const fishHabit = key => WHEN[CONFIG.fishing.fish[key].when] || (CONFIG.fishing.fish[key].chance < 10 ? "✨ raro" : "sempre");
export const kilosText = kilos => kilos < 1 ? `${Math.round(kilos * 1000)}\u00a0g` : `${kilos.toLocaleString("pt-BR")}\u00a0kg`;

/**
 * Painel da pescaria, embaixo da fazenda. Um botão só faz tudo: jogar a linha, fisgar e puxar.
 * onPress/onRelease: o dedo no botão. onClose: parar de pescar.
 */
export function createFishingPanel(root, { onPress, onRelease, onClose }) {
  const part = name => root.querySelector(`[data-fishing="${name}"]`);
  const stock = part("stock"), info = part("info"), list = part("list"), album = part("album"), meters = part("meters"), button = part("button");
  const line = part("line"), tension = part("tension");
  let shownList = "";

  part("close").addEventListener("click", onClose);
  const press = event => {
    event.preventDefault();
    if (event.pointerId !== undefined) button.setPointerCapture(event.pointerId);
    onPress();
  };
  button.addEventListener("pointerdown", press);
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(name, onRelease);
  // Segurar o botão no iPhone não pode selecionar texto nem abrir menu.
  root.addEventListener("contextmenu", event => event.preventDefault());
  button.addEventListener("touchstart", event => event.preventDefault(), { passive: false });
  button.addEventListener("keydown", event => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    if (!event.repeat) onPress();
  });
  button.addEventListener("keyup", event => { if (event.key === " " || event.key === "Enter") onRelease(); });

  function fishList(state) {
    return FISH_KEYS.map(key => {
      const { name } = CONFIG.products[key], open = isUnlocked(state, "products", key), known = knowsFish(state, key);
      const note = open ? fishHabit(key) : `🔒 nível ${requiredLevel("products", key)}`;
      return `<li class="${known ? "" : "unknown"} ${open ? "" : "locked"}">${productPicture(key)}<b>${name}</b><small>${note}</small></li>`;
    }).join("");
  }

  const say = (text, label, kind = "") => {
    if (info.innerHTML !== text) info.innerHTML = text;
    if (button.textContent !== label) button.textContent = label;
    button.dataset.kind = kind;
  };

  return {
    get open() { return !root.hidden; },
    show() { root.hidden = false; root.parentElement.classList.add("fishing"); },
    hide() { root.hidden = true; root.parentElement.classList.remove("fishing"); },
    /** Uma vez por mudança de fase e a cada segundo. */
    update(state, session, { raining, night }) {
      const { phase } = session, { fish } = state.lake, { capacity } = CONFIG.fishing, resting = ["ready", "caught", "lost"].includes(phase);
      stock.textContent = `${fish} de ${capacity} peixes`;
      root.dataset.phase = phase;
      list.hidden = phase !== "ready";
      // Com a linha na água, abrir o álbum faria perder o peixe.
      album.hidden = !resting;
      meters.hidden = phase !== "reel";
      if (phase === "ready") { const html = fishList(state); if (html !== shownList) list.innerHTML = shownList = html; }
      const empty = !fish;
      button.disabled = resting && empty;
      const wait = `O lago está descansando. Próximo peixe em ${formatTime(nextFishIn(state, raining))}.`;
      if (phase === "caught") {
        const { key } = session.catching, { isNew, record } = session.result, { name, sell } = CONFIG.products[key];
        say(`<span class="fishing-catch">${productPicture(key)}<span><b>${name} de ${kilosText(session.kilos)}!</b><small>${isNew ? "✨ Novo no álbum! " : record ? "🏆 Seu maior até agora! " : ""}Vale ${COIN} ${sell} · +${CONFIG.fishing.fish[key].xp} XP</small></span></span>${empty ? wait : ""}`, empty ? "Sem peixes agora" : "Pescar outro");
      } else if (phase === "lost") say(empty ? wait : LOST[session.lostBy], empty ? "Sem peixes agora" : "Tentar de novo");
      else if (phase === "ready") say(empty ? wait : raining ? "🌧️ Com chuva os peixes mordem mais rápido." : night ? "🌙 À noite aparecem outros peixes." : "Jogue a linha e toque quando a boia afundar.", empty ? "Sem peixes agora" : "Jogar a linha");
      else if (phase === "cast" || phase === "wait") say("Espere a boia afundar…", "Aguarde…", "wait");
      else if (phase === "bite") say("<b>Mordeu!</b>", "FISGAR!", "bite");
      else this.frame(session);
    },
    /** A cada quadro, enquanto puxa. */
    frame(session) {
      if (session.phase !== "reel") return;
      const danger = session.burst || session.tension > 0.72;
      say(danger ? "<b>Ele está puxando! Solte um pouco.</b>" : "Segure para puxar.", danger ? "SOLTE!" : "SEGURE", danger ? "danger" : "pull");
      line.style.transform = `scaleX(${Math.min(1, session.progress).toFixed(3)})`;
      tension.style.transform = `scaleX(${Math.min(1, session.tension).toFixed(3)})`;
      tension.classList.toggle("high", session.tension > 0.6);
    }
  };
}
