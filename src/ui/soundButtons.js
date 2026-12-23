/** Botão de som na fazenda, que cala tudo de uma vez, e as escolhas em Mais, Som. */
const SPEAKER = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>';
const icon = waves => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SPEAKER}${waves}</svg>`;
const ON = icon('<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11"/>'), OFF = icon('<path d="m16 9.5 5 5m0-5-5 5"/>');

/** sound: createSound() */
export function createSoundButtons(sound) {
  const button = document.querySelector("#soundBtn"), note = document.querySelector("#soundNote"), more = document.querySelector("#moreSound");
  const groups = [...document.querySelectorAll("[data-sound]")];
  function update() {
    const { on, music, effects } = sound.prefs;
    const hears = { music: on && music, effects: on && effects }, any = hears.music || hears.effects;
    button.innerHTML = any ? ON : OFF;
    button.setAttribute("aria-pressed", String(any));
    note.textContent = hears.music && hears.effects ? "Música e sons ligados" : hears.music ? "Só a música" : hears.effects ? "Só os sons da fazenda" : "Tudo desligado";
    for (const group of groups) group.querySelectorAll("button").forEach(choice =>
      choice.setAttribute("aria-pressed", String((choice.dataset.choice === "on") === hears[group.dataset.sound])));
  }
  button.hidden = more.hidden = !sound.available;
  button.addEventListener("click", sound.toggle);
  for (const group of groups) group.addEventListener("click", event => {
    const choice = event.target instanceof Element ? event.target.closest("button[data-choice]") : null;
    if (choice) sound.set(group.dataset.sound, choice.dataset.choice === "on");
  });
  update();
  return { update };
}
