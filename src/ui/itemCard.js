// A tarjetinha que abre ao tocar em um item da fazenda ou no resfriador: desenho, nome, como está
// e, para o que guarda produtos ou ração, uma barra com quanto do espaço já foi usado.
// O HTML fica em index.html (.item-card), e os botões são ligados em src/main.js.
import { thingPicture } from "./shop.js";

/** Só troca o que mudou: a contagem anda a cada segundo e não pode atrapalhar um toque. */
function setText(element, text) { if (element.textContent !== text) element.textContent = text; }

/**
 * key: o tipo do item, ou "cooler".   text: "Nome · como está", ou só o nome.
 * fill: { count, room }, para mostrar a barra.
 */
export function fillItemCard(card, { key, name, text, fill = null }) {
  const part = name => card.querySelector(`[data-card="${name}"]`), art = part("art"), bar = part("bar");
  if (art.dataset.key !== key) { art.dataset.key = key; art.innerHTML = thingPicture(key); }
  const rest = text.startsWith(name) ? text.slice(name.length).replace(/^[\s·]+/, "") : text;
  setText(part("name"), name);
  setText(part("status"), rest.charAt(0).toUpperCase() + rest.slice(1));
  part("status").hidden = !rest;
  bar.hidden = !fill;
  if (!fill) return;
  const count = Math.min(fill.count, fill.room);
  bar.classList.toggle("full", count >= fill.room);
  bar.firstElementChild.style.width = `${count / fill.room * 100}%`;
  bar.setAttribute("aria-valuemax", fill.room);
  bar.setAttribute("aria-valuenow", count);
}

/** O botão do espaço. Com as missões cumpridas, ele já aumenta; antes disso, conta quantas foram. */
export function fillRoomButton(button, { next, ready, done, total }) {
  const html = ready ? `<b>↑ Aumentar para ${next}</b>` : `<b>🎯 Aumentar para ${next}</b><small>${done} de ${total} missões ›</small>`;
  if (button.shownHtml !== html) { button.shownHtml = html; button.innerHTML = html; }
  button.classList.toggle("primary", ready);
  button.setAttribute("aria-label", ready ? `Aumentar o espaço para ${next}` : `Ver as missões para caber ${next}. ${done} de ${total} cumpridas`);
}
