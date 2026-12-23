import { CONFIG, goldenKey } from "../config.js";
import { xpToNext } from "../systems/economy.js";
import { neededForOrders } from "../systems/orders.js";
import { COIN } from "./coin.js";
import { renderShop } from "./shop.js";
import { productPicture } from "./productPicture.js";

/** Avisa no Armazém quanto os vizinhos estão pedindo, para não vender sem querer. */
const orderNote=(needed,key)=>needed[key]?`<small class="order-note">📋 ${needed[key]} em pedidos</small>`:"";
export function renderUI(state, handlers) {
  document.querySelector("#coins").textContent=state.coins.toLocaleString("pt-BR");
  document.querySelector("#level").textContent=state.level;
  const xpGoal=xpToNext(state.level);
  document.querySelector("#xpText").textContent=`${state.xp} / ${xpGoal}`;
  document.querySelector("#xpBar").style.width=`${Math.min(100,state.xp/xpGoal*100)}%`;
  renderShop(state,handlers);
  const inventory=document.querySelector("#inventoryList");
  if(!inventory.dataset.actionsBound){
    inventory.addEventListener("click",event=>{
      const button=event.target instanceof Element?event.target.closest("button[data-action^='sell-']"):null;
      if(!button || !inventory.contains(button) || button.disabled)return;
      if(button.dataset.action==="sell-milk")handlers.sellMilk();
      else if(button.dataset.action.startsWith("sell-crop-"))handlers.sellCrop(button.dataset.action.slice("sell-crop-".length));
      else if(button.dataset.action.startsWith("sell-product-"))handlers.sellProduct(button.dataset.action.slice("sell-product-".length));
    });
    inventory.dataset.actionsBound="true";
  }
  inventory.innerHTML="";
  const needed=neededForOrders(state);
  const addProduct=(key,note="")=>{
    const product=CONFIG.products[key],count=state.inventory[key]||0;
    const row=document.createElement("div");row.className="inventory-row";
    row.innerHTML=`<span>${productPicture(key)} ${product.name} <small>${product.sell} moedas/un.${note}</small>${orderNote(needed,key)}</span><b>${count}</b><button class="crop-sell-button" data-action="sell-product-${key}" type="button" ${count===0?"disabled":""}>Vender · ${COIN} ${count*product.sell}</button>`;
    inventory.append(row);
  };
  Object.entries(CONFIG.crops).forEach(([key,crop])=>{
    const count=Math.max(0,Math.floor(Number(state.inventory[key])||0));
    if(crop.trader&&!count)return; // só aparece para quem colheu
    const row=document.createElement("div");row.className="inventory-row crop-inventory-row";
    row.innerHTML=`<span>${crop.emoji} ${crop.name} <small>${crop.sell} moedas/un.</small>${orderNote(needed,key)}</span><b>${count}</b><button class="crop-sell-button" data-action="sell-crop-${key}" type="button" ${count===0?"disabled":""}>Vender · ${COIN} ${count*crop.sell}</button>`;inventory.append(row);
    // A dourada só aparece para quem tem uma.
    if(state.inventory[goldenKey(key)]>=1)addProduct(goldenKey(key)," Rara, nasce mais na chuva.");
  });
  const milkCount=Math.max(0,Math.floor(Number(state.inventory.milk)||0));
  const milkTotal=milkCount*CONFIG.milkSell;
  const milkRow=document.createElement("div");milkRow.className="inventory-row milk-inventory-row";
  milkRow.innerHTML=`<span>🥛 Leite <small>(${CONFIG.milkSell} moedas/un.)</small>${orderNote(needed,"milk")}</span><b>${milkCount}</b><button class="milk-sell-button" data-action="sell-milk" type="button" ${milkCount===0?"disabled":""}>Vender tudo · ${COIN} ${milkTotal}</button>`;
  inventory.append(milkRow);
  for(const [key,{golden}] of Object.entries(CONFIG.products))if(!golden)addProduct(key);
}
