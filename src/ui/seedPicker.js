import { formatTime } from "../systems/economy.js";
import { isUnlocked, requiredLevel } from "../systems/levels.js";
import { setCoinText } from "./coin.js";

/**
 * Escolha de sementes sobre a própria fazenda.
 *
 * Tocar em uma semente chama `onPick`; arrastá-la chama `onDragStart` e depois
 * `onDragOver` com a posição do dedo, para plantar nos canteiros por onde passa.
 * Deslizar para os lados rola a lista. A rolagem é feita aqui, e não pelo navegador,
 * para funcionar também com a tela girada pelo jogo.
 */
export function createSeedPicker(root, crops, { onPick, onDragStart, onDragOver, onClose }) {
  const title = root.querySelector(".seed-picker-title");
  const list = root.querySelector(".seed-picker-list");
  const where = root.querySelector(".sow-where"), plan = root.querySelector(".sow-plan");
  const buttons = new Map();

  for (const [key, crop] of Object.entries(crops)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "seed-pick";
    button.dataset.pickSeed = key;
    button.innerHTML = `<span class="seed-pick-emoji">${crop.emoji}</span><b>${crop.name}</b><small></small>`;
    list.append(button);
    buttons.set(key, button);
    bindDrag(button, key, crop);
  }
  root.querySelector(".seed-picker-close").addEventListener("click", onClose);

  let speed = 0, lastScroll = 0, glide = 0;
  function scrollTo(left, time) {
    const before = list.scrollLeft;
    list.scrollLeft = left;
    speed = (list.scrollLeft - before) / Math.max(1, time - lastScroll);
    lastScroll = time;
  }
  /** Solta a lista com o embalo do dedo. */
  function coast() {
    let last = performance.now();
    const step = now => {
      list.scrollLeft += speed * (now - last);
      speed *= 0.95 ** ((now - last) / 16);
      last = now;
      if (Math.abs(speed) > 0.03) glide = requestAnimationFrame(step);
    };
    glide = requestAnimationFrame(step);
  }
  list.addEventListener("wheel", event => {
    event.preventDefault();
    list.scrollLeft += event.deltaY + event.deltaX;
  }, { passive: false });

  function bindDrag(button, key, crop) {
    let start = null, ghost = null, dragged = false, scrollFrom = null;
    const finish = () => {
      start = null;
      scrollFrom = null;
      ghost?.remove();
      ghost = null;
    };
    button.addEventListener("pointerdown", event => {
      dragged = false;
      cancelAnimationFrame(glide);
      start = { id: event.pointerId, x: event.clientX, y: event.clientY };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", event => {
      if (start?.id !== event.pointerId) return;
      const x = event.clientX, y = event.clientY;
      if (!ghost) {
        if (Math.hypot(x - start.x, y - start.y) < 12) return;
        dragged = true;
        // Para os lados, rola; para cima, ou ao sair da lista, leva a semente.
        const above = y < root.getBoundingClientRect().top;
        if (scrollFrom === null && Math.abs(x - start.x) > Math.abs(y - start.y)) scrollFrom = list.scrollLeft;
        if (button.disabled || (scrollFrom !== null && !above)) {
          scrollTo((scrollFrom ?? list.scrollLeft) + start.x - x, event.timeStamp);
          return;
        }
        ghost = document.createElement("span");
        ghost.className = "seed-ghost";
        ghost.textContent = crop.emoji;
        document.body.append(ghost);
        onDragStart(key);
      }
      ghost.style.transform = `translate(${x}px,${y}px)`;
      onDragOver(x, y);
    });
    button.addEventListener("pointerup", event => {
      if (scrollFrom !== null && !ghost && event.timeStamp - lastScroll < 60) coast();
      finish();
    });
    button.addEventListener("pointercancel", finish);
    button.addEventListener("click", () => {
      // Soltar o dedo depois de arrastar também gera um clique.
      if (!dragged) onPick(key);
      dragged = false;
    });
  }

  return {
    get open() { return !root.hidden; },
    show() { root.hidden = false; },
    /** Traz a semente para a parte visível da lista. */
    reveal(key) {
      const button = buttons.get(key);
      if (!button) return;
      const { offsetLeft: left, offsetWidth: width } = button;
      if (left < list.scrollLeft || left + width > list.scrollLeft + list.clientWidth) list.scrollLeft = left - (list.clientWidth - width) / 2;
    },
    hide() { root.hidden = true; },
    /** Plantadeira: "where" pergunta onde plantar e "parts" mostra o plano junto das sementes. */
    setStep(step) {
      root.classList.toggle("parts", step === "parts");
      where.hidden = step !== "where";
      list.hidden = step === "where";
      plan.hidden = step !== "parts";
    },
    showPlan({ amounts, cost }, canUndo) {
      const sown = Object.entries(amounts).map(([key, amount]) => `${crops[key].emoji} ${amount}`);
      setCoinText(plan.querySelector("span"), sown.length ? `${sown.join("  ")}${cost ? `  ·  🪙 ${cost}` : ""}` : "Nada marcado");
      plan.querySelector("[data-sow=undo]").disabled = !canUndo;
      plan.querySelector("[data-sow=go]").disabled = !sown.length;
    },
    /** `ask`: outra pergunta no lugar da de sempre. */
    update(state, active, ask) {
      title.textContent = ask ? ask : active ? "Toque ou passe o dedo nos canteiros" : "O que você quer plantar?";
      for (const [key, button] of buttons) {
        const crop = crops[key], stock = state.seeds[key] || 0;
        button.classList.toggle("active", key === active);
        button.setAttribute("aria-pressed", String(key === active));
        const unlocked = isUnlocked(state, "crops", key);
        // As do vendedor viajante só aparecem para quem tem alguma, no começo da lista.
        button.hidden = !!crop.trader && stock <= 0;
        button.classList.toggle("special", !!crop.trader);
        button.disabled = !unlocked || (stock <= 0 && state.coins < crop.price);
        setCoinText(button.querySelector("small"), !unlocked ? `🔒 Nível ${requiredLevel("crops", key)}` : `${stock > 0 ? `Tem ${stock}` : `🪙 ${crop.price}`} · ${formatTime(crop.seconds)}`);
      }
    }
  };
}
