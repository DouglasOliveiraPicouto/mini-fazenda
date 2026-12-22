/** Janela do presente diário: a caixa do dia e os sete presentes da volta. */
import { CONFIG } from "../config.js";
import { giftStatus, giftWeek, nextGift } from "../systems/dailyGift.js";
import { COIN } from "./coin.js";
import { giftPicture } from "./giftPicture.js";

const CONFETTI = 18;
const names = ({ kind, key, amount }) => kind === "coins" ? `${amount} moedas`
  : kind === "seeds" ? `${amount} sementes de ${CONFIG.crops[key].name}` : CONFIG.items[key].name;
const art = ({ kind, key }) => kind === "coins" ? COIN : kind === "seeds" ? CONFIG.crops[key].emoji : giftPicture(key);

/** onTake(): entrega o presente e devolve o que veio, ou null. onPlace(key): leva o enfeite para a fazenda. */
export function createGiftPanel({ onTake, onPlace }) {
  const dialog = document.querySelector("#giftDialog"), openButton = document.querySelector("#giftBtn");
  const behind = document.querySelectorAll(".app, .mobile-nav");
  const part = name => dialog.querySelector(`[data-gift="${name}"]`);
  const title = part("title"), text = part("text"), box = part("box"), prize = part("prize"), list = part("days"), main = part("main"), close = part("close");
  let farm = null, busy = false, won = null, drawn = "";

  function day(reward, index, next, status) {
    const done = index < next, today = index === next && status === "ready";
    const label = done ? "aberto" : today ? "de hoje" : "";
    return `<li class="${reward.kind}${done ? " done" : ""}${today ? " today" : ""}"${today ? ` aria-current="true"` : ""}><b>Dia ${index + 1}</b>` +
      `<span class="gift-art" aria-hidden="true">${art(reward)}</span><small><span class="gift-spoken">${names(reward)}${label && `, ${label}`}</span>` +
      `<span aria-hidden="true">${reward.kind === "rare" ? CONFIG.items[reward.key].name : reward.kind === "coins" ? reward.amount : `${reward.amount} sementes`}</span></small></li>`;
  }
  function draw() {
    const status = giftStatus(farm);
    // Depois de abrir, a lista continua na mesma volta, mesmo que o sétimo tenha acabado de sair.
    const inWeek = status === "taken" && farm.dailyGift.count > 0 && nextGift(farm) === 0;
    const next = inWeek ? CONFIG.dailyGift.days.length : nextGift(farm);
    const week = giftWeek(farm, inWeek ? farm.dailyGift.count - 1 : undefined);
    const upcoming = giftWeek(farm)[nextGift(farm)];
    const view = won
      ? { title: won.kind === "rare" ? "Um enfeite raro!" : "Presente aberto!", text: won.kind === "rare" ? "Não dá para comprar na Loja. É todo seu!" : won.kind === "seeds" ? "Já estão com você, prontas para plantar." : "Já estão com você.", main: won.kind === "rare" ? "Colocar na fazenda" : "Oba!" }
      : status === "ready" ? { title: "Seu presente chegou!", text: "Tem um novo todo dia. Se faltar um dia, você continua de onde parou.", main: busy ? "Abrindo…" : "Abrir presente" }
      : status === "new" ? { title: "Presente diário", text: "Faça sua primeira colheita para receber o primeiro presente.", main: "Vamos lá" }
      : status === "offline" ? { title: "Falta a internet", text: "O próximo presente está guardado. Conecte à internet para abrir.", main: "Entendi" }
      : { title: "Até amanhã!", text: `Você já abriu o de hoje. Amanhã tem ${names(upcoming)}.`, main: "Combinado" };
    const html = week.map((reward, index) => day(reward, index, next, status)).join("");
    const shown = JSON.stringify([view, html, won]);
    if (shown === drawn) return; // sem redesenhar no meio de um toque
    drawn = shown;
    title.textContent = view.title;
    text.textContent = view.text;
    main.textContent = view.main;
    main.disabled = busy;
    close.hidden = !won || won.kind !== "rare";
    list.innerHTML = html;
    box.innerHTML = giftPicture(won ? "open" : "closed");
    box.className = `gift-box${won ? " open" : status === "ready" ? " ready" : ""}`;
    prize.hidden = !won;
    prize.innerHTML = won ? `<span class="gift-art" aria-hidden="true">${art(won)}</span><b>${names(won)}</b>` : "";
    prize.classList.toggle("rare", won?.kind === "rare");
    if (won) box.insertAdjacentHTML("beforeend", Array.from({ length: CONFETTI }, (_, i) =>
      `<i style="--turn:${Math.round(i * 360 / CONFETTI)}deg;--far:${80 + i * 37 % 60}px;--color:${["#e8505b", "#f6c437", "#6fae48", "#4fb3de"][i % 4]}"></i>`).join(""));
  }
  function setOpen(open) {
    dialog.hidden = !open;
    behind.forEach(element => { element.inert = open; });
    if (open) { won = null; draw(); dialog.focus(); }
  }
  async function press() {
    if (busy) return;
    if (won?.kind === "rare") { const { key } = won; setOpen(false); onPlace(key); return; }
    if (won || giftStatus(farm) !== "ready") { setOpen(false); return; }
    busy = true; draw();
    try { won = await onTake(); } finally { busy = false; }
    draw();
  }
  main.addEventListener("click", press);
  box.addEventListener("click", () => { if (!won && giftStatus(farm) === "ready") press(); });
  close.addEventListener("click", () => setOpen(false));
  openButton.addEventListener("click", () => setOpen(true));
  dialog.addEventListener("click", event => { if (event.target === dialog && !busy) setOpen(false); });
  dialog.addEventListener("keydown", event => { if (event.key === "Escape" && !busy) setOpen(false); });

  return {
    open: () => setOpen(true),
    close: () => setOpen(false),
    update(state) {
      farm = state;
      const ready = giftStatus(state) === "ready";
      openButton.classList.toggle("ready", ready);
      openButton.setAttribute("aria-label", ready ? "Presente diário: tem um esperando" : "Presente diário");
      if (!dialog.hidden) draw();
    }
  };
}
