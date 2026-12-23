// Os botões de Selecionar: escolher uma área da fazenda e levar tudo junto (src/game/area.js).
import { describeThings, findBlocked, newArea } from "../game/area.js";

/**
 * prepare(): fecha o que estiver aberto antes de começar.   onPlace(area): muda a escolha de lugar.
 */
export function createAreaMode({ renderer, getState, prepare, onPlace, onEnd }) {
  const bar = document.querySelector("#areaBar"), part = name => bar.querySelector(`[data-area="${name}"]`);
  const show = () => {
    const { area } = renderer;
    bar.hidden = !area;
    if (!area) return;
    const { things: { size }, move } = area, moved = !!move && !!(move.col || move.row);
    area.blocked = findBlocked(getState(), area);
    const [reason] = area.blocked.values();
    part("label").textContent = !move
      ? size ? `${describeThings(getState(), area.things)}. Arraste a escolha ou toque em Mover.` : "Passe o dedo por cima do que quer levar junto. Um toque põe ou tira uma coisa só."
      : reason ? `Não cabe aqui. ${reason}` : moved ? "Cabe aqui! Toque em Pronto." : "Arraste tudo para o novo lugar.";
    for (const name of ["move", "clear", "close"]) part(name).hidden = !!move;
    for (const name of ["place", "back"]) part(name).hidden = !move;
    part("move").disabled = part("clear").disabled = !size;
    part("place").disabled = !moved || !!reason;
  };
  const update = () => { show(); renderer.draw(); };
  const start = () => { prepare(); renderer.area = newArea(); update(); };
  const finish = () => {
    if (!renderer.area) return;
    renderer.area = null;
    update();
    onEnd();
  };
  /** false: de volta à escolha, com tudo onde estava. */
  const carry = on => {
    const { area } = renderer;
    if (!area?.things.size) return;
    area.move = on ? { col: 0, row: 0 } : null;
    update();
  };
  const clear = () => {
    if (!renderer.area) return;
    renderer.area.things.clear();
    renderer.area.zones = [];
    update();
  };
  const place = () => {
    const { area } = renderer;
    // Um animal pode ter nascido ali enquanto o lugar era escolhido.
    show();
    if (part("place").disabled) return;
    finish();
    onPlace(area);
  };
  renderer.onAreaChange = show;
  renderer.onAreaCarry = () => carry(true);
  for (const [name, act] of Object.entries({ move: () => carry(true), back: () => carry(false), clear, close: finish, place })) part(name).addEventListener("click", act);
  return { start, finish, back: () => renderer.area?.move ? carry(false) : finish(), get open() { return !!renderer.area; }, bar };
}
