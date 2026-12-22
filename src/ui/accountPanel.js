/**
 * Conta: a parte "Minha conta" em Mais, a janela de entrada com o código do e-mail e a
 * escolha entre duas fazendas. A lógica fica em src/systems/cloud.js.
 */
import { ask } from "./ask.js";
import { COIN } from "./coin.js";

const PENDING = "mini-fazenda-codigo-v1", CODE_TIME = 10 * 60_000;
const ERRORS = {
  email: "Confira o endereço de e-mail.",
  wait: "Muitos pedidos seguidos. Espere um minuto e tente de novo.",
  mail: "Não consegui enviar o e-mail. Tente de novo daqui a pouco.",
  code: "Código errado ou vencido. Confira ou peça outro.",
  offline: "Sem internet no momento. Tente de novo.",
  conflict: "A fazenda mudou em outro aparelho. Confira e escolha de novo."
};
const errorText = result => ERRORS[result.error] || "Não deu certo agora. Tente de novo daqui a pouco.";

function formatDate(time) {
  const date = new Date(time), hour = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return date.toDateString() === new Date().toDateString()
    ? `hoje às ${hour}`
    : `${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${hour}`;
}
const count = (list, one, many) => `${list?.length || 0} ${list?.length === 1 ? one : many}`;

export function createAccountPanel({ getState, notify }) {
  let cloud, entered = false, postponed = false, email = "", welcome = false;
  const $ = selector => document.querySelector(selector);
  const panel = $("#accountPanel"), login = $("#loginDialog"), rival = $("#rivalDialog");
  const emailForm = $("#loginEmailForm"), codeForm = $("#loginCodeForm"), message = $("#loginMessage");
  const actions = {
    login: () => openLogin(),
    choose: () => { postponed = false; update(cloud.view); },
    reload: () => location.reload(),
    async swap() {
      if (!await ask("Trocar para a outra fazenda? A que está aberta agora fica guardada no lugar dela.", "Trocar")) return;
      const result = await cloud.swap();
      if (result.status !== 200) notify(errorText(result));
    },
    async logout() {
      if (!await ask("Sair da conta? Sua fazenda fica guardada na conta e sai deste aparelho.", "Sair")) return;
      const result = await cloud.logout();
      if (result.status !== 200) notify("Para sair, a fazenda precisa ser guardada antes. Tente com internet.");
    },
    async remove() {
      if (!await ask("Apagar sua conta e as fazendas guardadas nela? Isso não pode ser desfeito. A fazenda deste aparelho continua aqui.", "Apagar")) return;
      const result = await cloud.remove();
      notify(result.status === 200 ? "Conta apagada." : errorText(result));
    }
  };

  function setPending(value) {
    try {
      if (value) localStorage.setItem(PENDING, JSON.stringify({ email: value, at: Date.now() }));
      else localStorage.removeItem(PENDING);
    } catch { /* só evita digitar o e-mail de novo */ }
  }
  function readPending() {
    try {
      const pending = JSON.parse(localStorage.getItem(PENDING));
      return pending && Date.now() - pending.at < CODE_TIME ? pending.email : null;
    } catch { return null; }
  }

  function showStep(step) {
    const { code, google } = cloud.view.methods;
    emailForm.hidden = step !== "email" || !code;
    $("#loginGoogle").hidden = step !== "email" || !google;
    $("#loginOr").hidden = step !== "email" || !code || !google;
    codeForm.hidden = step !== "code";
    $("#loginIntro").hidden = step !== "email";
    $("#loginTitle").textContent = step === "code" ? "Digite o código" : welcome ? "Bem-vindo à Mini Fazenda!" : "Entrar ou criar conta";
    $("#loginClose").textContent = welcome ? "Jogar sem conta" : "Agora não";
    message.textContent = "";
    if (step === "code") {
      $("#loginSentTo").textContent = email;
      codeForm.elements.code.value = "";
      codeForm.elements.code.focus();
    } else if (google) login.focus(); // sem abrir o teclado por cima nem destacar uma das opções
    else emailForm.elements.email.focus();
  }
  function openLogin(step = "email") {
    // Fazenda ainda sem personagem: é a abertura do jogo, e a conta vem antes da escolha.
    welcome = !getState().character;
    if (!login.open) login.showModal();
    showStep(step);
  }
  async function submit(form, task) {
    const button = form.querySelector("[type=submit]");
    if (button.disabled) return;
    button.disabled = true;
    message.textContent = "";
    try {
      const result = await task();
      if (result.status !== 200) message.textContent = errorText(result);
      return result.status === 200;
    } finally { button.disabled = false; }
  }
  emailForm.addEventListener("submit", async event => {
    event.preventDefault();
    email = emailForm.elements.email.value.trim();
    if (await submit(emailForm, () => cloud.requestCode(email))) { setPending(email); showStep("code"); }
  });
  codeForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!await submit(codeForm, () => cloud.login(email, codeForm.elements.code.value))) return;
    setPending(null);
    login.close();
    if (cloud.view.sync === "saved") notify("Pronto! Sua fazenda está na sua conta. ☁️");
  });
  // Ida ao Google e volta: a página toda muda, porque o iPhone bloqueia janelas separadas no jogo instalado.
  $("#loginGoogle").addEventListener("click", () => { setPending(null); location.assign("./api/google"); });
  $("#loginBack").addEventListener("click", () => { setPending(null); showStep("email"); });
  $("#loginClose").addEventListener("click", () => { setPending(null); login.close(); });
  $("#characterLogin").addEventListener("click", () => openLogin());
  panel.addEventListener("click", event => {
    const button = event.target instanceof Element && event.target.closest("[data-account-action]");
    if (button) actions[button.dataset.accountAction]();
  });

  /* Duas fazendas diferentes. */
  const describe = (state, when) => `<b>⭐ Nível ${Number(state.level) || 1}</b><span>${COIN} ${Number(state.coins) || 0} moedas</span>` +
    `<span>🟫 ${count(state.plots, "canteiro", "canteiros")}</span><span>🐮 ${count(state.animals, "animal", "animais")}</span><small>${when}</small>`;
  async function choose(keep) {
    const buttons = rival.querySelectorAll("button");
    buttons.forEach(button => { button.disabled = true; });
    const result = await cloud.choose(keep);
    buttons.forEach(button => { button.disabled = false; });
    $("#rivalMessage").textContent = result.status === 200 ? "" : errorText(result);
    if (result.status === 200 && keep === "device") notify("Pronto! A outra fazenda ficou guardada na conta.");
  }
  $("#rivalDevice").addEventListener("click", () => choose("device"));
  $("#rivalAccount").addEventListener("click", () => choose("account"));
  function postpone() { postponed = true; rival.close(); notify("Você pode escolher depois, em Mais, Minha conta."); }
  $("#rivalLater").addEventListener("click", postpone);
  rival.addEventListener("cancel", event => { event.preventDefault(); postpone(); });

  const button = (action, label, style = "") => `<button type="button" class="${style}" data-account-action="${action}">${label}</button>`;
  function status({ sync, savedAt }) {
    if (sync === "saving") return "Guardando sua fazenda…";
    if (sync === "saved") return `✅ Fazenda guardada${savedAt ? ` ${formatDate(savedAt)}` : ""}`;
    if (sync === "expired") return "Entre de novo para continuar guardando sua fazenda.";
    if (sync === "conflict") return "Há duas fazendas diferentes. Escolha com qual continuar.";
    if (sync === "update") return "Sua fazenda foi aberta em uma versão mais nova do jogo. Atualize para continuar.";
    return "Sem conexão com a conta. Seu progresso está salvo neste aparelho e vai para a conta depois.";
  }
  /** Resumo que aparece com a parte fechada. */
  const NOTES = { saving: "Guardando sua fazenda…", saved: "Fazenda guardada", expired: "⚠️ Entre de novo", conflict: "⚠️ Escolha uma fazenda", update: "⚠️ Atualize o jogo", offline: "Sem conexão agora" };
  let drawn = "";
  function update(view) {
    const { phase, sync, spare } = view, signedIn = phase === "in";
    panel.hidden = phase === "off";
    $("#characterLogin").hidden = phase !== "out";
    $("#saveNote").textContent = signedIn ? "Seu progresso fica salvo na sua conta." : "Seu progresso fica salvo neste dispositivo.";
    $("#accountNote").textContent = !signedIn ? "Entrar ou criar conta" : NOTES[sync] || NOTES.offline;
    const html = !signedIn
      ? `<p>Entre com o Google ou com seu e-mail para abrir a mesma fazenda em outro celular ou computador. É grátis e não tem senha.</p>${button("login", "Entrar ou criar conta", "primary")} <a class="account-privacy" href="privacidade" target="_blank" rel="noopener">Privacidade</a>`
      : `<p class="account-email"></p><p role="status">${status(view)}</p>` +
        (sync === "expired" ? button("login", "Entrar de novo", "primary") : "") +
        (sync === "conflict" ? button("choose", "Escolher fazenda", "primary") : "") +
        (sync === "update" ? button("reload", "Atualizar o jogo", "primary") : "") +
        (spare && sync !== "conflict" ? `<p class="account-spare">Outra fazenda guardada: nível ${Number(spare.level) || 1}, ${COIN} ${Number(spare.coins) || 0}. ${button("swap", "Trocar para ela")}</p>` : "") +
        (sync !== "expired" ? `<div class="account-links">${button("logout", "Sair da conta", "text-button")}${button("remove", "Apagar conta", "text-button")}<a class="account-privacy" href="privacidade" target="_blank" rel="noopener">Privacidade</a></div>` : "");
    // Redesenha só quando muda, para não atrapalhar um toque em andamento.
    if (html !== drawn) { $("#accountContent").innerHTML = html; drawn = html; }
    if (signedIn) $("#accountContent .account-email").textContent = view.email;

    if (sync === "conflict" && signedIn && !postponed && entered) {
      if (login.open) login.close();
      $("#rivalDeviceInfo").innerHTML = describe(getState(), "Jogada neste aparelho");
      $("#rivalAccountInfo").innerHTML = describe(view.rival.state, `Guardada ${formatDate(view.rival.savedAt)}`);
      $("#rivalSpare").textContent = `A outra fica guardada na conta${spare ? `, no lugar da que já estava guardada (nível ${Number(spare.level) || 1})` : ""}. Para trocar depois, abra Mais, Minha conta.`;
      if (!rival.open) rival.showModal();
    } else if (rival.open) rival.close();
  }

  return {
    update,
    openLogin: () => openLogin(),
    /** Liga a tela à conta. As janelas esperam `opened`, quando a pessoa toca em JOGAR. */
    async start(nextCloud, opened) {
      cloud = nextCloud;
      const back = new URLSearchParams(location.search).get("conta");
      if (back) history.replaceState(null, "", location.pathname);
      // Na abertura, espera a resposta da conta antes de mostrar os personagens, para a tela não trocar
      // debaixo do dedo. Sem internet ou com sinal ruim, segue sem ela.
      const root = document.documentElement, ready = () => root.classList.remove("account-checking");
      if (!getState().character) { root.classList.add("account-checking"); setTimeout(ready, 2500); }
      await cloud.start();
      ready();
      await opened;
      entered = true;
      update(cloud.view);
      if (back === "entrou" && cloud.view.sync === "saved") notify("Pronto! Sua fazenda está na sua conta. ☁️");
      if (back === "google-erro" && cloud.view.phase !== "off") {
        openLogin();
        message.textContent = cloud.view.methods.code ? "Não deu para entrar com o Google. Tente de novo ou use o código por e-mail." : "Não deu para entrar com o Google. Tente de novo.";
      }
      // No iPhone, ir ao Mail buscar o código pode recarregar o jogo: volta no mesmo passo.
      const pending = readPending();
      if (cloud.view.phase !== "out" || login.open) return;
      if (pending) { email = pending; openLogin("code"); }
      else if (!getState().character) openLogin();
    }
  };
}
