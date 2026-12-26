// Armazém: o que a pessoa tem guardado, separado por tipo, com uma aba para cada um.
//
// Os grupos saem do config.js: um produto novo entra sozinho no grupo certo.
import { CONFIG, goldenKey } from "../config.js";
import { GOODS, neededForOrders } from "../systems/orders.js";
import { COIN } from "./coin.js";
import { productPicture } from "./productPicture.js";

const fruits = new Set(Object.values(CONFIG.items).filter(item => item.tree).map(item => item.makes.product));
const cooked = new Set(Object.values(CONFIG.recipes).map(recipe => recipe.makes));
const groupOf = key => CONFIG.crops[key] || CONFIG.products[key]?.golden ? "plants"
  : fruits.has(key) ? "fruits" : cooked.has(key) ? "kitchen" : CONFIG.fishing.fish[key] ? "fish" : "animals";

const GROUPS = {
  plants: { name: "Plantas", emoji: "🌾", empty: "Nenhuma planta guardada. Colha nos canteiros." },
  fruits: { name: "Frutas", emoji: "🍎", empty: "Nenhuma fruta guardada. Elas nascem nas árvores da Loja." },
  animals: { name: "Animais", emoji: "🥚", empty: "Nada dos animais por aqui. Recolha leite, ovos, lã e mel na fazenda." },
  kitchen: { name: "Cozinha", emoji: "🍞", empty: "Nada pronto por aqui. Faça receitas na fábrica, no moinho ou na cozinha da casa." },
  fish: { name: "Peixes", emoji: "🐟", empty: "Nenhum peixe guardado. Pesque no lago." }
};
const TABS = { all: { name: "Tudo", emoji: "🧺" }, ...GROUPS };

/** Todas as chaves na ordem da tela: cada planta seguida da dourada dela, e o leite antes dos outros produtos. */
const ORDER = [
  ...Object.keys(CONFIG.crops).flatMap(key => [key, goldenKey(key)]),
  "milk",
  ...Object.keys(CONFIG.products).filter(key => !CONFIG.products[key].golden)
];

let tab = "all";
/** O Armazém sempre abre mostrando tudo. */
export function resetWarehouse() { tab = "all"; }

const stock = (state, key) => Math.max(0, Math.floor(Number(state.inventory[key]) || 0));
const number = value => value.toLocaleString("pt-BR");
/** Só troca o conteúdo quando ele muda, para um toque no meio da atualização não se perder. */
function fill(element, html) {
  if (element.shown === html) return;
  element.shown = html;
  element.innerHTML = html;
}

const sellAction = key => key === "milk" ? "sell-milk" : `sell-${CONFIG.crops[key] ? "crop" : "product"}-${key}`;
function card(state, key, needed) {
  const { name, emoji, sell } = GOODS[key], count = stock(state, key), total = number(count * sell);
  const art = CONFIG.products[key] ? productPicture(key) : emoji;
  return `<li class="shop-card goods-card"><span class="shop-owned">${number(count)}</span><span class="goods-art" aria-hidden="true">${art}</span><b>${name}</b>` +
    `<small>${COIN} ${number(sell)} cada${needed[key] ? `<span class="order-note">📋 ${needed[key]} em pedidos</span>` : ""}</small>` +
    `<span class="shop-actions"><button class="shop-buy" data-action="${sellAction(key)}" type="button" aria-label="Vender tudo de ${name}: ${number(count)} por ${total} moedas"><span>Vender tudo</span><span>${COIN} ${total}</span></button></span></li>`;
}

export function renderWarehouse(state, handlers) {
  const root = document.querySelector("#warehousePanel"), list = root.querySelector("#inventoryList");
  // `handlers` e `state` ficam guardados porque recomeçar a fazenda troca o estado.
  root.warehouse = { state, handlers };
  if (!root.dataset.actionsBound) {
    root.dataset.actionsBound = "true";
    root.addEventListener("click", event => {
      const button = event.target instanceof Element ? event.target.closest("button[data-action]") : null;
      if (!button) return;
      const { action, value } = button.dataset, { state, handlers } = root.warehouse;
      if (action === "group") {
        tab = value;
        renderWarehouse(state, handlers);
        handlers.shopCategoryChanged();
      } else if (action === "sell-milk") handlers.sellMilk();
      else if (action.startsWith("sell-crop-")) handlers.sellCrop(action.slice("sell-crop-".length));
      else if (action.startsWith("sell-product-")) handlers.sellProduct(action.slice("sell-product-".length));
    });
  }
  fill(root.querySelector("#warehouseTabs"), Object.entries(TABS).map(([key, { name, emoji }]) =>
    `<button type="button" data-action="group" data-value="${key}" aria-pressed="${key === tab}"><span class="shop-emoji" aria-hidden="true">${emoji}</span><span>${name}</span></button>`).join(""));

  const needed = neededForOrders(state), owned = ORDER.filter(key => stock(state, key) > 0);
  const section = key => {
    const goods = owned.filter(good => groupOf(good) === key), { name, emoji, empty } = GROUPS[key];
    if (!goods.length) return tab === "all" ? "" : `<p class="goods-empty">${empty}</p>`;
    const worth = goods.reduce((sum, good) => sum + stock(state, good) * GOODS[good].sell, 0);
    return `<section class="goods-group"><h3><span aria-hidden="true">${emoji}</span> ${name}<small>Vale ${COIN} ${number(worth)}</small></h3>` +
      `<ul class="shop-list goods-list">${goods.map(good => card(state, good, needed)).join("")}</ul></section>`;
  };
  fill(list, tab !== "all" ? section(tab) : Object.keys(GROUPS).map(section).join("") ||
    `<p class="goods-empty">O Armazém está vazio. O que você colher, recolher, pescar ou cozinhar aparece aqui.</p>`);
}
