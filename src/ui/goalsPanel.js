/**
 * Missões do dia e medalhas, nas abas da tela de Pedidos, com o botão 🎯 da fazenda e o aviso de
 * missão cumprida ou medalha nova. As regras estão em src/systems/missions.js e medals.js.
 */
import { CONFIG } from "../config.js";
import { formatTime } from "../systems/economy.js";
import { medalCount, medalNews, medalPrize, medalReady, medalTaken, medalTier, MEDALS, readyMedals, tellMedals, TIERS } from "../systems/medals.js";
import { bonusPrize, bonusReady, missionDone, missionNews, missionsDone, missionsWaiting, readyMissions } from "../systems/missions.js";
import { growingStores, nextRoom, readyStores, roomOf, storageNews, storageReady, storageTasks, storeOf } from "../systems/storage.js";
import { COIN, setCoinText } from "./coin.js";
import { productPicture } from "./productPicture.js";
import { picture } from "./shop.js";

const NEWS_TIME = 5500;
const TITLES = {
  orders: ["📋", "Pedidos dos vizinhos", "Pagam mais que a venda no Armazém"],
  missions: ["🎯", "Missões do dia", "Três por dia, com prêmio em cada uma"],
  medals: ["🏅", "Medalhas", "Os grandes feitos da sua fazenda"]
};
const number = value => value.toLocaleString("pt-BR");
const amountOf = ({ name, plural }, amount) => `${amount} ${amount === 1 ? name.toLowerCase() : plural}`;

/** Texto, desenho e onde se faz cada missão. */
function describe({ kind, key, goal }) {
  const crop = CONFIG.crops[key], product = CONFIG.products[key];
  switch (kind) {
    case "harvest": return { text: `Colha ${crop ? amountOf(crop, goal) : `${goal} plantas`}`, art: crop ? crop.emoji : "🌾", where: "Nos seus canteiros" };
    case "plant": return { text: `Plante ${goal} sementes`, art: "🌱", where: "A que você quiser" };
    case "fish": return { text: product ? `Pesque ${amountOf(product, goal)}` : `Pesque ${goal} peixes`, art: product ? productPicture(key) : "🎣", where: product ? "No lago" : "No lago, de qualquer tipo" };
    case "milk": return { text: `Recolha ${goal} leites`, art: "🥛", where: "Das suas vacas" };
    case "collect": return { text: `${product.fruit === undefined ? "Recolha" : "Colha"} ${amountOf(product, goal)}`, art: productPicture(key), where: product.fruit === undefined ? "Na sua fazenda" : "Nas suas árvores" };
    case "make": {
      const { at } = Object.values(CONFIG.recipes).find(({ makes }) => makes === key);
      return { text: `Faça ${amountOf(product, goal)}`, art: productPicture(key), where: { house: "Na cozinha da casa", mill: "No moinho" }[at] || "Na fábrica" };
    }
    case "order": return { text: `Entregue ${goal} pedidos`, art: "📋", where: "Aos vizinhos" };
    case "special": return { text: "Entregue o pedido especial", art: "⭐", where: "O do dia, em Pedidos" };
    default: return { text: `Ganhe ${number(goal)} moedas vendendo${key ? ` ${(key === "milk" ? "leite" : product.plural)}` : ""}`, art: COIN, where: "No Armazém ou na banca" };
  }
}
const medalText = (id, goal) => {
  const { one, text } = CONFIG.medals[id];
  return goal === 1 && one ? one : text.replace("#", number(goal));
};
const pay = ({ coins, xp }) => `${COIN} ${number(coins)} · ⭐ ${xp} XP`;
const bar = (count, goal, label) => `<div class="goal-bar" role="progressbar" aria-label="${label}" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(count, goal)}"><i style="width:${Math.min(100, count / goal * 100)}%"></i></div>`;

function missionCard(mission, slot) {
  const { text, art, where } = describe(mission), done = missionDone(mission), { goal, count, paid } = mission;
  return `<div class="order-card ${paid ? "paid" : done ? "ready" : ""}">
    <div class="order-head"><span class="order-face" aria-hidden="true">${art}</span><div><b>${text}</b><small>${where}</small></div><span class="goal-count">${number(count)}/${number(goal)}</span></div>
    ${bar(count, goal, text)}
    <div class="order-foot"><span class="order-pay">${pay(mission)}</span>${paid ? `<span class="goal-paid">✓ Recebido</span>` : `<button type="button" class="primary" data-mission="${slot}" ${done ? "" : "disabled"}>Receber</button>`}</div>
  </div>`;
}
function bonusCard(state) {
  const done = missionsDone(state), goal = state.missions.list.length, ready = bonusReady(state), paid = state.missions.bonusPaid;
  return `<div class="order-card daily ${paid ? "paid" : ""}">
    <div class="order-head"><span class="order-face" aria-hidden="true">🎁</span><div><b>Cumpra as três</b><small>Um prêmio a mais, em dobro</small></div><span class="goal-count">${done}/${goal}</span></div>
    ${bar(done, goal, "Cumpra as três missões")}
    <div class="order-foot"><span class="order-pay">${pay(bonusPrize(state))}</span>${paid ? `<span class="goal-paid">✓ Recebido</span>` : `<button type="button" class="primary" data-mission="bonus" ${ready ? "" : "disabled"}>Receber</button>`}</div>
  </div>`;
}
const storeName = key => key === "cooler" ? CONFIG.equipment.cooler.name : CONFIG.items[key].name;
/** As missões que aumentam o espaço de uma máquina. */
function storageCard(state, key) {
  const store = storeOf(state, key), next = nextRoom(store), ready = storageReady(state, key);
  const tasks = storageTasks(state, key).map(task => {
    const { text } = describe(task), done = task.count >= task.goal;
    return `<li class="${done ? "done" : ""}"><span>${done ? "✓ " : ""}${text}</span><span class="goal-count">${number(task.count)}/${number(task.goal)}</span>${bar(task.count, task.goal, text)}</li>`;
  }).join("");
  return `<div class="order-card storage-card ${ready ? "ready" : ""}" data-store="${key}">
    <div class="order-head">${picture(key)}<div><b>${storeName(key)}</b><small>Cabem ${roomOf(store)}. Cumpra as três para caber ${next}.</small></div></div>
    <ul>${tasks}</ul>
    <div class="order-foot"><button type="button" class="primary" data-grow="${key}" ${ready ? "" : "disabled"}>Aumentar para ${next}</button></div>
  </div>`;
}
/** Quanto falta para a meia-noite do aparelho. */
function untilTomorrow() {
  const next = new Date();
  next.setHours(24, 0, 0, 0);
  return formatTime((next - Date.now()) / 1000);
}
function medalCard(state, id) {
  const { name, emoji, goals } = CONFIG.medals[id], count = medalCount(state, id), tier = medalTier(state, id), ready = medalReady(state, id);
  const goal = goals[Math.min(tier, goals.length - 1)], full = tier === goals.length, shown = medalTaken(state, id);
  const foot = ready ? `<button type="button" class="primary" data-medal="${id}" aria-label="Receber a medalha ${name}">Receber ${COIN} ${number(medalPrize(state, id).coins)}</button>`
    : full ? `<span class="goal-paid">✓ Completa</span>` : `${bar(count, goal, medalText(id, goal))}<span class="goal-count">${number(count)}/${number(goal)}</span>`;
  const pips = TIERS.map((metal, i) => `<i class="${metal}${i < tier ? " won" : ""}"></i>`).join("");
  return `<li class="medal-card ${ready ? "ready" : ""}">
    <span class="medal ${TIERS[(ready ? tier : shown) - 1] || "none"}" aria-hidden="true"><span>${emoji}</span></span>
    <b>${name}</b><span class="medal-pips" role="img" aria-label="${tier ? `Medalha de ${TIERS[tier - 1]}` : "Ainda sem medalha"}">${pips}</span>
    <small>${medalText(id, ready ? goals[tier - 1] : goal)}</small><div class="medal-foot">${foot}</div></li>`;
}
/** Só troca o que mudou, para não atrapalhar um toque. */
function setHtml(element, html) {
  if (element.shownHtml === html) return;
  element.shownHtml = html;
  element.innerHTML = html;
}

/**
 * onGrow(key): aumenta o espaço de uma máquina. onOpen(tab): abre a tela de Pedidos nesta aba. onMission(slots) e onMedal(ids): recebem os prêmios.
 * onNews(): apareceu um aviso.
 */
export function createGoalsPanel({ onOpen, onMission, onMedal, onGrow, onNews }) {
  const panel = document.querySelector("#ordersPanel"), tabs = document.querySelector("#goalTabs");
  const missionList = document.querySelector("#missionList"), missionNote = document.querySelector("#missionNote");
  const storageTitle = document.querySelector("#storageTitle"), storageList = document.querySelector("#storageList"), storageCards = new Map();
  const medalList = document.querySelector("#medalList"), medalNote = document.querySelector("#medalNote"), takeAll = document.querySelector("#medalTakeAll");
  const button = document.querySelector("#missionBtn"), buttonBadge = button.querySelector(".nav-badge"), news = document.querySelector("#goalNews");
  const cards = Array.from({ length: 4 }, () => missionList.appendChild(document.createElement("div")));
  let farm = null, tab = "orders", newsTab = "missions", newsStore = null, newsTimer;

  function show(next) {
    tab = next;
    const [icon, title, text] = TITLES[tab], head = panel.querySelector(".panel-title");
    head.querySelector("span").textContent = icon;
    head.querySelector("h2").textContent = title;
    head.querySelector("p").textContent = text;
    panel.querySelectorAll("[data-goals]").forEach(part => { part.hidden = part.dataset.goals !== tab; });
    tabs.querySelectorAll("button").forEach(item => item.setAttribute("aria-pressed", String(item.dataset.tab === tab)));
  }
  function setBadge(element, amount) {
    element.hidden = !amount;
    element.textContent = amount || "";
  }
  function hideNews() { clearTimeout(newsTimer); news.hidden = true; }

  tabs.addEventListener("click", event => {
    const item = event.target.closest("button[data-tab]");
    if (item) show(item.dataset.tab);
  });
  missionList.addEventListener("click", event => {
    const slot = event.target.closest("button[data-mission]")?.dataset.mission;
    if (slot) onMission(slot === "bonus" ? slot : Number(slot));
  });
  storageList.addEventListener("click", event => {
    const key = event.target.closest("button[data-grow]")?.dataset.grow;
    if (key) onGrow(key);
  });
  medalList.addEventListener("click", event => {
    const id = event.target.closest("button[data-medal]")?.dataset.medal;
    if (id) onMedal([id]);
  });
  takeAll.addEventListener("click", () => onMedal(readyMedals(farm)));
  // Sem missão a receber, mas com medalha nova, vai direto para ela.
  button.addEventListener("click", () => onOpen(!readyMissions(farm).length && !readyStores(farm).length && readyMedals(farm).length ? "medals" : "missions"));
  news.addEventListener("click", () => {
    hideNews();
    onOpen(newsTab);
    if (newsStore) storageCards.get(newsStore)?.scrollIntoView({ block: "center" });
  });

  return {
    show,
    hideNews,
    /** Leva até as missões de uma máquina. */
    showStore(key) {
      show("missions");
      storageCards.get(key)?.scrollIntoView({ block: "center" });
    },
    update(state) {
      farm = state;
      const { list } = state.missions, missions = readyMissions(state).length + readyStores(state).length, medals = readyMedals(state);
      cards.forEach((card, i) => setHtml(card, i < list.length ? missionCard(list[i], i) : i === 3 && list.length ? bonusCard(state) : ""));
      setHtml(missionNote, missionsWaiting(state) ? "Conecte à internet para receber as missões de hoje." : `Novas missões em ${untilTomorrow()}. O que você cumprir e não receber é pago sozinho.`);
      const stores = growingStores(state);
      storageTitle.hidden = !stores.length;
      for (const key of Object.keys(CONFIG.storageTasks)) {
        if (!storageCards.has(key)) storageCards.set(key, storageList.appendChild(document.createElement("div")));
        setHtml(storageCards.get(key), stores.includes(key) ? storageCard(state, key) : "");
      }
      // As que têm prêmio esperando vêm primeiro.
      setHtml(medalList, [...medals, ...MEDALS.filter(id => !medals.includes(id))].map(id => medalCard(state, id)).join(""));
      const won = MEDALS.reduce((sum, id) => sum + medalTier(state, id), 0);
      setHtml(medalNote, `<b>${won} de ${MEDALS.length * TIERS.length}</b> medalhas. Cada uma tem bronze, prata e ouro.`);
      takeAll.hidden = medals.length < 2;
      setBadge(buttonBadge, missions + medals.length);
      button.setAttribute("aria-label", missions + medals.length ? "Missões e medalhas: tem prêmio esperando" : "Missões e medalhas");
      setBadge(tabs.querySelector("[data-tab=missions] .nav-badge"), missions);
      setBadge(tabs.querySelector("[data-tab=medals] .nav-badge"), medals.length);
    },
    /** Mostra o próximo aviso, um de cada vez: a missão cumprida e, depois, as medalhas. */
    tellNews(state) {
      if (!news.hidden) return;
      const [mission] = missionNews(state), [store] = storageNews(state), medals = medalNews(state);
      if (!mission && !store && !medals.length) return;
      newsStore = mission ? null : store || null;
      if (mission) {
        mission.told = true;
        newsTab = "missions";
        const { text } = describe(mission);
        setCoinText(news.querySelector("small"), text);
        news.querySelector("b").textContent = "Missão cumprida!";
        news.querySelector("span").textContent = "🎯";
      } else if (store) {
        state.storageTasks[store].told = true;
        newsTab = "missions";
        news.querySelector("small").textContent = `${storeName(store)}: já dá para aumentar`;
        news.querySelector("b").textContent = "Missões cumpridas!";
        news.querySelector("span").textContent = "🎯";
      } else {
        tellMedals(state, medals);
        newsTab = "medals";
        const [{ id, tier }] = medals, one = medals.length === 1;
        news.querySelector("small").textContent = one ? CONFIG.medals[id].name : "Os feitos da sua fazenda valem prêmios";
        news.querySelector("b").textContent = one ? `Medalha de ${TIERS[tier - 1]}!` : `${medals.length} medalhas para receber!`;
        news.querySelector("span").textContent = "🏅";
      }
      news.hidden = false;
      newsTimer = setTimeout(hideNews, NEWS_TIME);
      onNews();
    }
  };
}
