// Loja: uma aba para cada tipo de compra, com todos os itens dela à vista.
//
// Os cartões vêm do config.js. Um animal, semente ou item novo entra sozinho na aba certa;
// só o desenho precisa ser acrescentado em assets/loja.webp e na lista PICTURES
// (os animais mais novos, em assets/loja-animais.webp e ANIMAL_PICTURES).
import { CONFIG } from "../config.js";
import { isBuilt, stagesDone } from "../game/buildings.js";
import { styleOf, styleStock } from "../game/fences.js";
import { houseModel, ownsModel } from "../game/houses.js";
import { gateItem, isGate } from "../game/items.js";
import { formatTime, landPrice } from "../systems/economy.js";
import { isUnlocked, requiredLevel } from "../systems/levels.js";
import { nextTrader, traderHere } from "../systems/trader.js";
import { nextRoom, roomOf, storageReady, tasksDone } from "../systems/storage.js";
import { witheredPlots } from "../systems/wither.js";
import { isWearing, owns, piecesFor, wearer } from "../systems/wardrobe.js";
import { COIN } from "./coin.js";
import { bindDresser, closeDresser, skinSwatches, updateDresser } from "./dresser.js";
import { decorPicture } from "./decorPicture.js";
import { giftPicture } from "./giftPicture.js";

const SHEET_COLS = 5;
/** Ordem dos desenhos em assets/loja.webp, da esquerda para a direita e de cima para baixo. */
const PICTURES = [
  "cow", "sheep", "pig", "dog", "trough",
  "well", "scarecrow", "coop", "beehive", "factory",
  "cooler", "flowers", "hay", "bench", "lamp",
  "soil", "fence", "gate", "land", "cat",
  "hen", "doghouse", "catbed", "house", "barn",
  "bull", "planter", "harvester", "formula"
];
/** Construções com imagem própria, assets/loja-obras.webp, em uma linha só. */
const WORKS = ["silo", "mill", "greenhouse"];
/** Os que vieram depois têm imagem própria, assets/loja-animais.webp, em uma linha só. */
const ANIMAL_PICTURES = ["horse", "goat", "duck", "drake"];
/** Máquinas de coleta, em assets/loja-coletores.webp. */
const GATHERERS = ["goatmilker", "shearer", "mushroomer"];
/** Ordem dos desenhos em assets/loja-enfeites.webp. */
const ORNAMENTS = ["plazafountain", "bandstand", "stonepath", "bridge"];
/** A vaca com o bezerro tem imagem própria, assets/loja-vaca-bezerro.webp. */
const animalPicture = key => key === "cowcalf" ? `<span class="shop-picture shop-cowcalf" aria-hidden="true"></span>` : picture(key);
const SEED_AMOUNTS = [1, 5, 10, 50];

const itemsWhere = test => Object.keys(CONFIG.items).filter(key => test(CONFIG.items[key]));
const CATEGORIES = {
  animals: { name: "Animais", picture: "cow", cards: state => [...Object.keys(CONFIG.animals).filter(key => !CONFIG.animals[key].born).map(key => animalCard(state, key)), ...itemsWhere(item => item.pet).map(key => itemCard(state, key))] },
  seeds: { name: "Sementes", emoji: "🌾", cards: state => [...Object.keys(CONFIG.crops).map(key => seedCard(state, key)), formulaCard(state)] },
  trees: { name: "Árvores", emoji: "🌳", cards: state => itemsWhere(item => item.tree).map(key => treeCard(state, key)) },
  build: { name: "Construir", picture: "house", cards: state => itemsWhere(item => item.stages || item.stall || item.shelter || item.garage).flatMap(key => key === "house" ? houseCards(state) : [itemCard(state, key)]) },
  produce: {
    name: "Produção", picture: "coop",
    cards: state => [...itemsWhere(item => !item.decor && !item.edge && !item.pet && !item.stages && !item.stall && !item.shelter && !item.garage && !item.tree).map(key => itemCard(state, key)), coolerCard(state)]
  },
  decor: { name: "Enfeites", picture: "flowers", cards: state => [...itemsWhere(item => item.decor && !item.rare && !item.trader).map(key => itemCard(state, key)), bridgeCard(state), ...itemsWhere(item => item.trader || item.rare).map(key => itemCard(state, key))] },
  land: {
    name: "Terreno", picture: "fence",
    cards: state => [soilCard(state), landCard(state), ...Object.keys(CONFIG.fences).flatMap(style =>
      // O portão de estilo fixo vem logo depois da cerca dele.
      [fenceCard(state, style), ...itemsWhere(item => item.gate === style).map(key => itemCard(state, key))]), itemCard(state, "gate")]
  },
  clothes: { name: "Roupas", art: () => clothesPicture("strawhat", "woman"), cards: state => piecesFor(slot).map(key => clothesCard(state, key)) }
};
const SLOT_NAMES = { hat: "Chapéus", outfit: "Roupas", boots: "Botas" };

let category = "animals", seedAmount = 10;
/** No provador: o tipo de peça à mostra e as que a pessoa está só provando, { hat: "cap" }. */
let slot = "hat", trying = {};

/* ---------- peças dos cartões ---------- */
export function picture(name) {
  const work = WORKS.indexOf(name);
  if (work >= 0) return `<span class="shop-picture shop-work" style="--col:${work}" aria-hidden="true"></span>`;
  const own = ANIMAL_PICTURES.indexOf(name);
  if (own >= 0) return `<span class="shop-picture shop-animal" style="--col:${own}" aria-hidden="true"></span>`;
  const gatherer = GATHERERS.indexOf(name);
  if (gatherer >= 0) return `<span class="shop-picture shop-gatherer" style="--col:${gatherer}" aria-hidden="true"></span>`;
  const ornament = ORNAMENTS.indexOf(name);
  if (ornament >= 0) return `<span class="shop-picture shop-ornament" style="--col:${ornament}" aria-hidden="true"></span>`;
  const at = PICTURES.indexOf(name);
  return `<span class="shop-picture" style="--col:${at % SHEET_COLS};--row:${Math.floor(at / SHEET_COLS)}" aria-hidden="true"></span>`;
}
const emoji = symbol => `<span class="shop-emoji" aria-hidden="true">${symbol}</span>`;
/** `action` é o nome da ação em `handlers`; `value` é o que ela recebe. */
function button(action, value, label, { disabled = false, kind = "buy", aria = "" } = {}) {
  return `<button type="button" class="shop-${kind}" data-action="${action}" data-value="${value}"${aria ? ` aria-label="${aria}"` : ""}${disabled ? " disabled" : ""}>${label}</button>`;
}
function priceButton(state, action, value, price, aria, prefix = "") {
  return button(action, value, `${prefix}${COIN} ${price}`, { disabled: state.coins < price, aria: `${aria} por ${price} moedas` });
}
const lockedLabel = (group, key) => `<span class="shop-status">🔒 Nível ${requiredLevel(group, key)}</span>`;
/** Onde se compra o que não está à venda aqui, e quando. */
function traderLabel(state) {
  if (!isUnlocked(state, "visitors", "trader")) return lockedLabel("visitors", "trader");
  if (traderHere(state)) return `<span class="shop-status trader">🧳 Com o vendedor, na fazenda</span>`;
  const { when, from } = nextTrader(state);
  return `<span class="shop-status trader">🧳 Vendedor: ${when}, ${from}h</span>`;
}
const doneLabel = text => `<span class="shop-status done">✓ ${text}</span>`;
const placeButton = (action, value, stock, name) =>
  stock > 0 ? button(action, value, `Colocar (${stock})`, { kind: "use", aria: `Colocar na fazenda: ${name}. ${stock} em estoque` }) : "";
/** `owned` é quantos já existem na fazenda, no canto do cartão. */
function card({ art, name, text, owned = 0, locked = false, actions }) {
  return `<li class="shop-card${locked ? " locked" : ""}">${owned ? `<span class="shop-owned">Tem ${owned}</span>` : ""}${art}<b>${name}</b><small>${text}</small><span class="shop-actions">${actions}</span></li>`;
}

/** A banca, o telheiro e o galpão têm imagem própria: assets/banca.webp, assets/telheiro.webp e assets/loja-galpao.webp. */
const itemPicture = key => CONFIG.items[key].stall ? `<span class="shop-picture shop-stall" aria-hidden="true"></span>`
  : CONFIG.items[key].shelter ? `<span class="shop-picture shop-shed" aria-hidden="true"></span>`
  : CONFIG.items[key].garage ? `<span class="shop-picture shop-garage" aria-hidden="true"></span>`
  : CONFIG.items[key].gate ? `<span class="shop-picture shop-meshgate" aria-hidden="true"></span>` : picture(key);
const treePicture = key => `<span class="shop-tree" style="--row:${itemsWhere(item => item.tree).indexOf(key)}" aria-hidden="true"></span>`;
/** O desenho de qualquer item da fazenda ou do resfriador ("cooler"), para a tarjetinha dele. */
export function thingPicture(key) {
  const item = CONFIG.items[key];
  return !item ? picture(key) : item.tree ? treePicture(key) : item.rare ? giftPicture(key) : item.trader ? decorPicture(key) : itemPicture(key);
}

/* ---------- cartões ---------- */
function animalCard(state, key) {
  const animal = CONFIG.animals[key], name = animal.shopName || animal.name, locked = !isUnlocked(state, "animals", key);
  const owned = animal.unique ? Number(!!state[key])
    : key === "hen" ? state.items.reduce((sum, item) => sum + (item.hens || 0), 0)
    : state.animals.filter(({ type }) => type === key).length;
  const done = animal.unique && owned > 0;
  return card({
    art: animalPicture(key), name, text: animal.text, locked: locked && !done, owned: done ? 0 : owned,
    actions: done ? doneLabel("Na fazenda") : locked ? lockedLabel("animals", key) : priceButton(state, "buyAnimal", key, animal.price, `Comprar ${name}`)
  });
}
function seedCard(state, key) {
  const crop = CONFIG.crops[key], locked = !isUnlocked(state, "crops", key), stock = state.seeds[key] || 0;
  if (crop.trader) return card({
    art: emoji(crop.emoji), name: crop.name, locked: !stock,
    text: `Cresce em ${formatTime(crop.seconds)}<br>Vende por ${crop.sell}`,
    actions: stock ? button("plantSeeds", key, `Plantar (${stock})`, { kind: "use", aria: `Plantar ${crop.name}. ${stock} em estoque` }) : traderLabel(state)
  });
  return card({
    art: emoji(crop.emoji), name: crop.name, locked,
    text: `Cresce em ${formatTime(crop.seconds)}<br>Vende por ${crop.sell}`,
    actions: (stock && !locked ? button("plantSeeds", key, `Plantar (${stock})`, { kind: "use", aria: `Plantar ${crop.name}. ${stock} em estoque` }) : "") +
      (locked ? lockedLabel("crops", key) : priceButton(state, "buySeeds", key, crop.price * seedAmount, `Comprar ${seedAmount} de ${crop.name}`))
  });
}
function formulaCard(state) {
  const { formulaPrice } = CONFIG.withering, stock = state.formulas || 0;
  return card({
    art: picture("formula"), name: "Fórmula Reviver", owned: stock,
    text: "Revive todas as plantas murchas de uma vez.",
    actions: (stock && witheredPlots(state).length ? button("useFormula", "", "Usar", { kind: "use", aria: "Usar a Fórmula Reviver" }) : "") +
      priceButton(state, "buyFormula", "", formulaPrice, "Comprar Fórmula Reviver")
  });
}
function itemCard(state, key) {
  const item = CONFIG.items[key], locked = !isUnlocked(state, "items", key);
  const owned = item.edge
    ? (state.fences || []).filter(fence => isGate(fence) && gateItem(fence) === key).length
    : (state.items || []).filter(({ type }) => type === key).length;
  if (item.rare || item.trader) {
    const stock = state.itemStock?.[key] || 0;
    return card({
      art: `<span class="shop-rare">${item.rare ? giftPicture(key) : decorPicture(key)}</span>`, name: item.name, text: item.text, locked: !stock && !owned, owned,
      actions: placeButton("useStoredItem", key, stock, item.name) || (owned ? doneLabel("Na fazenda") : item.rare ? `<span class="shop-status">🎁 No 7º presente</span>` : traderLabel(state))
    });
  }
  if (item.unique && owned) {
    const own = state.items.find(({ type }) => type === key);
    if (item.gathers) return card({ art: picture(key), name: item.name, text: roomText(own), actions: roomActions(state, key, own, item.name) });
    return card({
      art: itemPicture(key), name: item.name, text: item.text,
      actions: isBuilt(own) ? doneLabel("Na fazenda") : `<span class="shop-status">🔨 Obra: ${stagesDone(own)} de ${item.stages.length}</span>`
    });
  }
  const stock = state.itemStock?.[key] || 0;
  if (item.paving) return card({
    art: picture(key), name: item.name, text: item.text, locked, owned,
    actions: placeButton("startPaving", key, stock, item.name) +
      (locked ? lockedLabel("items", key) : stock ? "" : button("startPaving", key, `${COIN} ${item.price} cada`, { disabled: state.coins < item.price, aria: `Colocar ${item.name}, ${item.price} moedas por espaço` }))
  });
  if (item.stages) return card({
    art: picture(key), name: item.name, locked,
    text: `${item.text}<br>Você constrói em ${item.stages.length} etapas. Ocupa ${item.size === 1 ? "1 espaço" : `${item.size} × ${item.size} espaços`}.`,
    actions: locked ? lockedLabel("items", key) : placeButton("useStoredItem", key, stock, item.name) || priceButton(state, "buyItem", key, item.price, `Começar a obra: ${item.name},`, "Começar · ")
  });
  return card({
    art: itemPicture(key), name: item.name, text: item.text, locked, owned,
    actions: placeButton("useStoredItem", key, stock, item.name) +
      (locked ? lockedLabel("items", key) : item.unique && stock ? "" : priceButton(state, "buyItem", key, item.price, `Comprar ${item.name}`))
  });
}
/** A casa e os modelos dela. Com outro modelo em uso, o cartão da casa serve para voltar à caipira. */
function houseCards(state) {
  const own = state.items.find(({ type }) => type === "house"), built = !!own && isBuilt(own);
  return [
    built && own.models ? houseCard(state, "country", own) : itemCard(state, "house"),
    ...Object.keys(CONFIG.houses).filter(key => key !== "country").map(key => houseCard(state, key, built ? own : null))
  ];
}
/** `own`: a casa pronta, ou null. */
function houseCard(state, key, own) {
  const { name, text, picture: at, coins, needs } = CONFIG.houses[key], done = !!own && ownsModel(own, key);
  const locked = !done && !isUnlocked(state, "houses", key), works = own?.reform?.model;
  const status = label => `<span class="shop-status">${label}</span>`;
  return card({
    art: at === undefined ? picture("house") : `<span class="shop-picture shop-house" style="--col:${at}" aria-hidden="true"></span>`,
    name, locked, text: done ? text : `${text}<br>Reforma a sua casa, no mesmo lugar. A cozinha fica.`,
    actions: locked ? lockedLabel("houses", key)
      : !own ? status("Construa a casa antes")
      : works === key ? button("openReform", key, "🔨 Ver a reforma", { kind: "use" })
      : done ? (houseModel(own) === key && !works ? doneLabel("Usando") : works ? status("Já é sua") : button("useHouse", key, "Usar", { kind: "use", aria: `Usar: ${name}` }))
      : works ? status("Depois da reforma")
      : button("openReform", key, `Reformar · ${COIN} ${coins}`, { aria: `Reformar: ${name}. ${coins} moedas e ${Object.keys(needs).length} produtos` })
  });
}
/** O desenho é o da árvore carregada, em assets/arvores.webp, na ordem de CONFIG.items. */
function treeCard(state, key) {
  const { name, price, tree, makes } = CONFIG.items[key], fruit = CONFIG.products[makes.product];
  const locked = !isUnlocked(state, "items", key), stock = state.itemStock?.[key] || 0;
  return card({
    art: treePicture(key), name, locked,
    text: `Cresce em ${formatTime(tree.growth)}<br>Depois, 1 ${fruit.name.toLowerCase()} a cada ${formatTime(makes.seconds)}, até juntar ${makes.max}`,
    owned: (state.items || []).filter(({ type }) => type === key).length,
    actions: placeButton("useStoredItem", key, stock, name) +
      (locked ? lockedLabel("items", key) : priceButton(state, "buyItem", key, price, `Comprar uma muda: ${name},`, "Muda · "))
  });
}
/** Quem já tem o resfriador ou a máquina de coleta aumenta o espaço no mesmo cartão. */
function roomText(store) {
  const next = nextRoom(store);
  return `Na sua fazenda, com espaço para ${roomOf(store)}.${next ? `<br>Cumpra as missões para caber ${next}.` : ""}`;
}
function roomActions(state, key, store, name) {
  if (!nextRoom(store)) return doneLabel("Espaço máximo");
  const ready = storageReady(state, key), total = CONFIG.storageTasks[key].length;
  return button("openStorage", key, ready ? "🎯 Aumentar!" : `🎯 Missões ${tasksDone(state, key)}/${total}`, { kind: ready ? "buy" : "use", aria: `Ver as missões para aumentar o espaço: ${name}` });
}
function coolerCard(state) {
  const { name, price } = CONFIG.equipment.cooler, cooler = state.dairyCooler;
  const locked = !cooler && !isUnlocked(state, "equipment", "cooler");
  return card({
    art: picture("cooler"), name, text: cooler ? roomText(cooler) : "Guarda sozinho o leite das vacas. Começa com espaço para 50.", locked,
    actions: cooler ? roomActions(state, "cooler", cooler, name)
      : locked ? lockedLabel("equipment", "cooler") : priceButton(state, "buyDairyCooler", "", price, `Comprar ${name}`)
  });
}
function bridgeCard(state) {
  const { name, price, text } = CONFIG.equipment.bridge, locked = !state.bridge && !isUnlocked(state, "equipment", "bridge");
  return card({
    art: picture("bridge"), name, text, locked,
    actions: state.bridge ? doneLabel("No lago") : locked ? lockedLabel("equipment", "bridge") : priceButton(state, "buyBridge", "", price, `Comprar ${name}`)
  });
}
function soilCard(state) {
  return card({
    art: picture("soil"), name: "Canteiro", text: "Passe o dedo no gramado e prepare quantos quiser.", owned: state.plots.length,
    actions: button("togglePlotMode", "", state.plotMode ? "✓ Preparando" : "Grátis", { aria: "Preparar canteiros, grátis" })
  });
}
function landCard(state) {
  const { left, right, top, bottom } = state.landExpansionsBySide, price = landPrice(state);
  return card({
    art: picture("land"), name: "Mais terreno", text: `A fazenda tem ${7 + (left + right) * 2} × ${6 + (top + bottom) * 2} espaços. Escolha o lado.`,
    actions: priceButton(state, "chooseLand", "right", price, "Comprar terreno à direita", "→ ") +
      priceButton(state, "chooseLand", "bottom", price, "Comprar terreno embaixo", "↓ ")
  });
}
function fenceCard(state, style) {
  const { name, text, price, picture: at } = CONFIG.fences[style];
  const placing = state.fenceMode && state.fenceKind === style;
  const buy = amount => priceButton(state, "buyFences", `${style}:${amount}`, amount * price, `Comprar ${amount} de ${name}`, `${amount} · `);
  return card({
    // Os estilos novos têm imagem própria, em uma linha só.
    art: at === undefined ? picture("fence") : `<span class="shop-picture shop-fence" style="--col:${at}" aria-hidden="true"></span>`,
    name, text, owned: (state.fences || []).filter(fence => !isGate(fence) && styleOf(fence) === style).length,
    actions: (placing ? button("finishFences", "", "✓ Colocando", { kind: "use" }) : placeButton("startFences", style, styleStock(state, style), name)) + buy(1) + buy(5)
  });
}

/** Uma linha de desenhos para cada personagem, na ordem de CONFIG.characters. */
const clothesPicture = (key, who) =>
  `<span class="shop-picture shop-clothes" style="--col:${CONFIG.clothes[key].picture};--row:${CONFIG.characters[who].portrait}" aria-hidden="true"></span>`;
function clothesCard(state, key) {
  const { name, text, price } = CONFIG.clothes[key], own = owns(state, key), locked = !own && !isUnlocked(state, "clothes", key);
  const trial = trying[slot] === key;
  return card({
    art: clothesPicture(key, wearer(state)), name, text, locked,
    actions: own
      ? (isWearing(state, key) ? doneLabel("Usando") : button("wearClothes", key, "Usar", { kind: "use", aria: `Usar: ${name}` }))
      : button("tryClothes", key, trial ? "✓ Provando" : "Provar", { kind: "use", aria: trial ? `Parar de provar: ${name}` : `Provar: ${name}` }) +
        (locked ? lockedLabel("clothes", key) : priceButton(state, "buyClothes", key, price, `Comprar ${name}`))
  });
}

/* ---------- tela ---------- */
/** Troca o conteúdo só quando ele muda, para não perder um toque nem o foco no meio do caminho. */
function fill(element, html) {
  if (element.shopHtml === html) return;
  const { action, value } = element.contains(document.activeElement) ? document.activeElement.dataset : {};
  element.innerHTML = html;
  element.shopHtml = html;
  if (action) element.querySelector(`[data-action="${action}"][data-value="${value}"]`)?.focus({ preventScroll: true });
}

function renderDresser(root, state, handlers) {
  const dresser = root.querySelector("#dresser"), open = category === "clothes";
  dresser.hidden = !open;
  root.classList.toggle("dressing", open);
  if (!open) { closeDresser(); return; }
  fill(root.querySelector("#shopSkins"), skinSwatches(state));
  fill(root.querySelector("#dresserSlots"), Object.entries(SLOT_NAMES).map(([key, name]) =>
    `<button type="button" data-action="slot" data-value="${key}" aria-pressed="${key === slot}">${name}</button>`).join(""));
  const names = Object.values(trying).map(key => CONFIG.clothes[key].name);
  root.querySelector("#dresserNote").textContent = names.length ? `Provando: ${names.join(", ")}` : "Arraste para girar. O que você compra serve para os dois personagens.";
  // Com a Loja fechada não há o que desenhar; ela é atualizada ao abrir.
  if (root.offsetParent) updateDresser(state, trying, handlers.farmer());
}

/** Deixa uma aba escolhida para quando a Loja abrir. */
export function chooseCategory(key) { category = key; trying = {}; }

export function renderShop(state, handlers) {
  const root = document.querySelector("#landPanel");
  const tabs = root.querySelector("#shopTabs"), amounts = root.querySelector("#shopAmounts"), list = root.querySelector("#shopList");
  // Os botões são recriados a cada compra; um único toque escutado na loja vale para todos.
  // `handlers` e `state` ficam guardados porque recomeçar a fazenda troca o estado.
  root.shop = { state, handlers };
  if (!root.dataset.actionsBound) {
    root.dataset.actionsBound = "true";
    bindDresser();
    root.addEventListener("click", event => {
      const target = event.target instanceof Element ? event.target.closest("button[data-action]") : null;
      if (!target) return;
      const { action, value } = target.dataset, { state, handlers } = root.shop;
      if (action === "tryClothes") {
        trying = { ...trying, [slot]: trying[slot] === value ? undefined : value };
        if (!trying[slot]) delete trying[slot];
        renderShop(state, handlers);
        // No celular, o provador pode ter ficado para cima da tela.
        if (trying[slot]) handlers.shopCategoryChanged();
      } else if (action === "slot") {
        slot = value;
        renderShop(state, handlers);
      } else if (action === "category" || action === "amount") {
        if (action === "category") { category = value; trying = {}; }
        else seedAmount = Number(value);
        renderShop(state, handlers);
        if (action === "category") handlers.shopCategoryChanged();
      } else if (action === "buySeeds") handlers.buySeeds(value, seedAmount);
      else {
        // Vestir ou comprar encerra a prova daquele tipo de peça.
        if (action === "buyClothes" || action === "wearClothes") delete trying[slot];
        handlers[action](value);
      }
    });
  }
  const current = CATEGORIES[category];
  fill(tabs, Object.entries(CATEGORIES).map(([key, { name, picture: at, emoji: symbol, art }]) =>
    `<button type="button" data-action="category" data-value="${key}" aria-pressed="${key === category}">${art ? art() : symbol ? emoji(symbol) : picture(at)}<span>${name}</span></button>`).join(""));
  amounts.hidden = category !== "seeds";
  fill(amounts, `<span>Quantas por compra?</span>` + SEED_AMOUNTS.map(amount =>
    `<button type="button" data-action="amount" data-value="${amount}" aria-pressed="${amount === seedAmount}" aria-label="${amount} por compra">${amount}</button>`).join(""));
  renderDresser(root, state, handlers);
  list.dataset.category = category;
  list.setAttribute("aria-label", current.name);
  const cards = current.cards(state).join("");
  fill(list, cards);
  root.querySelector("#shopHelp").hidden = !cards.includes("🔒");
}
