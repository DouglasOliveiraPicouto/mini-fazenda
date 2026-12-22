import { screenPoint } from "./screen.js";

/**
 * Escolha de sementes sobre a própria fazenda.
 *
 * Tocar em uma semente chama `onPick`; arrastá-la chama `onDragStart` e depois
 * `onDragOver` com a posição do dedo, para plantar nos canteiros por onde passa.
 */
export function createSeedPicker(root, crops, { onPick, onDragStart, onDragOver, onClose }) {
  const title = root.querySelector(".seed-picker-title");
  const list = root.querySelector(".seed-picker-list");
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

  function bindDrag(button, key, crop) {
    let start = null, ghost = null, dragged = false;
    const finish = () => {
      start = null;
      ghost?.remove();
      ghost = null;
    };
    button.addEventListener("pointerdown", event => {
      dragged = false;
      if (button.disabled) return;
      start = { id: event.pointerId, ...screenPoint(event) };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", event => {
      if (start?.id !== event.pointerId) return;
      const { x, y } = screenPoint(event);
      if (!ghost) {
        if (Math.hypot(x - start.x, y - start.y) < 12) return;
        dragged = true;
        ghost = document.createElement("span");
        ghost.className = "seed-ghost";
        ghost.textContent = crop.emoji;
        document.body.append(ghost);
        onDragStart(key);
      }
      ghost.style.transform = `translate(${x}px,${y}px)`;
      onDragOver(x, y);
    });
    button.addEventListener("pointerup", finish);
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
    hide() { root.hidden = true; },
    update(state, active) {
      title.textContent = active ? "Toque ou passe o dedo nos canteiros" : "O que você quer plantar?";
      for (const [key, button] of buttons) {
        const crop = crops[key], stock = state.seeds[key] || 0;
        button.classList.toggle("active", key === active);
        button.setAttribute("aria-pressed", String(key === active));
        button.disabled = stock <= 0 && state.coins < crop.price;
        button.querySelector("small").textContent = `${stock > 0 ? `Tem ${stock}` : `🪙 ${crop.price}`} · ${crop.seconds}s`;
      }
    }
  };
}
