/**
 * Amigos, em Mais: o nome da fazenda, o código de amigo, os pedidos e a lista de quem dá para
 * visitar. As regras ficam no servidor, em functions/_lib/friends.js.
 *
 * Os nomes são escritos por outras pessoas: entram sempre com textContent, nunca como HTML.
 */
import { ask } from "./ask.js";

const EVERY = 5 * 60_000; // de quanto em quanto tempo procurar novidades, ao voltar ao jogo
const ERRORS = {
  name: "Use de 2 a 20 letras, sem e-mail nem telefone.",
  "friend-code": "Não achei esse código. Confira com seu amigo.",
  self: "Esse é o seu próprio código. 😄",
  already: "Vocês já são amigos!",
  wait: "Muitos códigos seguidos. Tente de novo daqui a uma hora.",
  full: "A lista de amigos ou de pedidos está cheia.",
  gone: "Essa amizade ou esse pedido não existe mais.",
  empty: "Seu amigo ainda não guardou a fazenda na conta.",
  session: "Entre de novo na sua conta.",
  offline: "Sem internet no momento. Tente de novo."
};
const errorText = result => ERRORS[result.error] || "Não deu certo agora. Tente de novo daqui a pouco.";
const showCode = code => `${code.slice(0, 4)}-${code.slice(4)}`;
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/** visit(friend, visita): abre a fazenda. onHelped(): alguém espantou os corvos daqui. */
export function createFriendsPanel({ notify, openLogin, visit, onHelped }) {
  const panel = document.querySelector("#friendsPanel"), badge = document.querySelector("#friendsBadge");
  const part = name => panel.querySelector(`[data-friends="${name}"]`);
  const nameForm = part("name"), addForm = part("add"), message = part("message");
  let cloud, email = null, data = null, failed = false, renaming = false, busy = false, announcing = false, checkedAt = 0;

  function make(tag, text, more = {}) {
    const element = Object.assign(document.createElement(tag), more);
    if (text) element.textContent = text;
    return element;
  }
  const button = (text, action, className = "") => make("button", text, { type: "button", className, onclick: action });
  function row(name, note, ...buttons) {
    const item = make("li"), about = make("div");
    about.append(make("b", name), ...(note ? [make("small", note)] : []));
    item.append(about, ...buttons);
    return item;
  }

  function draw() {
    const step = !email ? "out" : !data ? (failed ? "offline" : "loading") : !data.me || renaming ? "name" : "ready";
    for (const name of ["out", "loading", "offline", "name", "ready"]) part(name).hidden = name !== step;
    const waiting = data?.requests.length || 0;
    badge.hidden = !waiting;
    badge.textContent = waiting;
    badge.setAttribute("aria-label", plural(waiting, "pedido de amizade", "pedidos de amizade"));
    document.querySelector("#friendsNote").textContent = waiting ? `🔔 ${plural(waiting, "pedido de amizade", "pedidos de amizade")}`
      : data?.friends.length ? `Visitar ${plural(data.friends.length, "fazenda", "fazendas")}` : "Visitar outras fazendas";
    if (step !== "ready") return;

    part("code").textContent = showCode(data.me.code);
    part("requests").replaceChildren(...data.requests.map(({ id, name }) => row(name, "quer ser seu amigo",
      button("Aceitar", () => change("POST", "accept", { id }, `${name} agora pode visitar você!`), "primary"),
      button("Recusar", () => change("DELETE", "", { id })))));
    part("list").replaceChildren(...data.friends.map(friend => {
      const notes = [friend.level && `⭐ Nível ${friend.level}`, friend.helped && "você já ajudou hoje", friend.helpedMe && "ajudou você hoje 💚"];
      return row(friend.name, notes.filter(Boolean).join(" · "),
        button("Visitar", () => open(friend), "primary"),
        Object.assign(button("✕", async () => {
          if (await ask(`Desfazer a amizade com ${friend.name}? Vocês deixam de visitar a fazenda um do outro.`, "Desfazer")) change("DELETE", "", { id: friend.id });
        }), { ariaLabel: `Desfazer a amizade com ${friend.name}` }));
    }));
    part("sent").replaceChildren(...data.sent.map(({ id, at }) => row("Pedido enviado",
      `em ${new Date(at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, esperando resposta`,
      button("Cancelar", () => change("DELETE", "", { id })))));
  }

  /** Conta quem ajudou enquanto a pessoa estava fora, depois que as janelas da chegada se fecham. */
  function announce() {
    if (document.hidden || document.querySelector("dialog[open],.character-choice:not([hidden]),.visit:not([hidden])")) { setTimeout(announce, 1000); return; }
    announcing = false;
    if (!data?.news.length) return;
    const { news } = data, names = [...new Set(news.map(({ name }) => name))];
    const who = names.length > 2 ? `${names[0]} e mais ${names.length - 1} amigos` : names.join(" e ");
    notify(`${who} ${names.length > 1 ? "espantaram" : "espantou"} os corvos da sua fazenda! Por um tempo, eles não voltam. 💚`, 5200);
    data.news = [];
    onHelped();
    cloud.friends("POST", "seen", { at: news.at(-1).at });
  }

  /** Guarda a resposta da conta. */
  function receive({ status, ...next }) {
    failed = status !== 200;
    if (!failed) {
      data = next;
      if (data.news.length && !announcing) { announcing = true; setTimeout(announce, 2500); }
    }
    draw();
  }
  async function refresh() {
    if (!email || busy) return;
    const asked = email;
    checkedAt = Date.now();
    const result = await cloud.friends("GET");
    if (asked === email && !busy) receive(result);
  }

  /** Uma mudança por vez, com a lista nova na resposta. Devolve se deu certo. */
  async function change(method, path, body, done) {
    if (busy) return false;
    busy = true;
    message.textContent = "";
    const result = await cloud.friends(method, path, body);
    busy = false;
    if (result.status === 200) { receive(result); if (done) notify(done, 2600); return true; }
    message.textContent = errorText(result);
    if (result.error === "gone") refresh();
    return false;
  }
  async function open(friend) {
    if (busy) return;
    busy = true;
    message.textContent = "";
    notify("Indo até lá… 🚶");
    const result = await cloud.friends("POST", "visit", { id: friend.id });
    busy = false;
    if (result.status === 200) visit(friend, result);
    else { message.textContent = errorText(result); if (result.error === "gone") refresh(); }
  }

  async function share() {
    const code = showCode(data.me.code), url = `${location.origin}/`;
    const text = `Vamos ser amigos na Mini Fazenda? Abra Mais, Amigos e digite meu código: ${code}`;
    if (navigator.share) {
      try { await navigator.share({ text, url }); return; }
      catch (error) { if (error.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); notify("Convite copiado! Cole na conversa com seu amigo."); }
    catch { notify(`Seu código é ${code}.`, 4000); }
  }
  const actions = {
    login: openLogin,
    refresh, share,
    rename() { renaming = true; nameForm.elements.name.value = data.me.name; message.textContent = ""; draw(); nameForm.elements.name.focus(); },
    async newCode() {
      if (await ask("Trocar seu código? O antigo para de funcionar. Quem já é seu amigo continua.", "Trocar")) change("POST", "code", {}, "Código novo pronto!");
    }
  };
  panel.addEventListener("click", event => {
    const target = event.target instanceof Element && event.target.closest("[data-friends-action]");
    if (target) actions[target.dataset.friendsAction]();
  });
  nameForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (await change("PUT", "profile", { name: nameForm.elements.name.value })) { renaming = false; draw(); }
  });
  addForm.addEventListener("submit", async event => {
    event.preventDefault();
    const friends = data.friends.length;
    if (!await change("POST", "", { code: addForm.elements.code.value })) return;
    addForm.reset();
    notify(data.friends.length > friends ? "Vocês agora são amigos! 🤝" : "Pedido enviado! Falta seu amigo aceitar.", 2600);
  });
  panel.addEventListener("toggle", () => { if (panel.open) refresh(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - checkedAt > EVERY) refresh(); });

  return {
    start(nextCloud) { cloud = nextCloud; },
    refresh,
    /** A conta mudou (src/systems/cloud.js). */
    update({ phase, email: nextEmail, sync }) {
      panel.hidden = phase === "off";
      const next = phase === "in" && sync !== "expired" ? nextEmail : null;
      if (next === email && email) return;
      if (next !== email) { data = null; failed = renaming = false; message.textContent = ""; }
      email = next;
      draw();
      refresh();
    }
  };
}
