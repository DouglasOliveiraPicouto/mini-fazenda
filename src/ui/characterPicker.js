/**
 * Escolha do personagem: a janela que aparece ao começar uma fazenda e os mesmos
 * botões em Mais, Personagem, para trocar quando quiser.
 */
export function createCharacterPicker(characters, onPick) {
  const dialog = document.querySelector("#characterChoice");
  const behind = document.querySelectorAll(".app, .mobile-nav");
  const note = document.querySelector("#characterNote");
  const buttons = [];
  document.querySelectorAll("[data-character-list]").forEach(list => {
    for (const [key, { name, portrait }] of Object.entries(characters)) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "character-option";
      button.dataset.character = key;
      button.innerHTML = `<span class="character-portrait" style="--portrait:${portrait}" aria-hidden="true"></span><b>${name}</b>`;
      button.addEventListener("click", () => onPick(key));
      list.append(button);
      buttons.push(button);
    }
  });
  function setOpen(open) {
    dialog.hidden = !open;
    // Com a janela aberta, o teclado e o leitor de tela não alcançam o jogo atrás dela.
    behind.forEach(element => { element.inert = open; });
    if (open) dialog.focus();
  }
  return {
    /** current: personagem em uso, ou null para pedir a escolha. */
    update(current) {
      buttons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.character === current)));
      note.textContent = characters[current]?.name || "";
      if (dialog.hidden === !current) setOpen(!current);
    }
  };
}
