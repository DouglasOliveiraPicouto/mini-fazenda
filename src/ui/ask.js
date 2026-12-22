/**
 * Pergunta de sim ou não dentro do jogo. O confirm() do navegador mostra o endereço do site
 * e tira o jogo da tela cheia.
 */
const dialog = document.querySelector("#askDialog");
const yes = dialog.querySelector("[data-ask=yes]"), no = dialog.querySelector("[data-ask=no]");

export function ask(text, action) {
  if (dialog.open) return Promise.resolve(false);
  dialog.querySelector("#askText").textContent = text;
  yes.textContent = action;
  dialog.returnValue = "";
  dialog.showModal();
  no.focus();
  return new Promise(resolve => dialog.addEventListener("close", () => resolve(dialog.returnValue === "yes"), { once: true }));
}
yes.addEventListener("click", () => dialog.close("yes"));
no.addEventListener("click", () => dialog.close());
