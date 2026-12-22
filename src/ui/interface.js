import { CONFIG } from "../config.js";
import { formatTime, xpToNext } from "../systems/economy.js";
import { isUnlocked, requiredLevel } from "../systems/levels.js";
import { neededForOrders } from "../systems/orders.js";
import { COIN } from "./coin.js";
import { renderShop } from "./shop.js";
import { productPicture } from "./productPicture.js";

const lockLabel=(group,key)=>`🔒 Nível ${requiredLevel(group,key)}`;
/** Avisa no Armazém quanto os vizinhos estão pedindo, para não vender sem querer. */
const orderNote=(needed,key)=>needed[key]?`<small class="order-note">📋 ${needed[key]} em pedidos</small>`:"";
export function renderUI(state, selected, handlers) {
  document.querySelector("#coins").textContent=state.coins;
  document.querySelector("#level").textContent=state.level;
  const xpGoal=xpToNext(state.level);
  document.querySelector("#xpText").textContent=`${state.xp} / ${xpGoal}`;
  document.querySelector("#xpBar").style.width=`${Math.min(100,state.xp/xpGoal*100)}%`;
  renderShop(state,handlers);
  const seedList=document.querySelector("#seedList");
  // Mantém um único listener no elemento permanente; os cartões podem ser
  // recriados sem perder o evento no Safari/mobile.
  if(!seedList.dataset.actionsBound){
    seedList.addEventListener("click",event=>{
      const target=event.target instanceof Element?event.target:null;
      const selectButton=target?.closest("button[data-seed-key]");
      const buyButton=target?.closest("button[data-buy-seed-key]");
      if(selectButton && seedList.contains(selectButton)){
        const key=selectButton.dataset.seedKey;
        seedList.querySelectorAll("button[data-seed-key]").forEach(item=>{
          const active=item.dataset.seedKey===key;
          item.classList.toggle("active",active);
          const label=item.querySelector(".seed-use-label");
          if(label) label.textContent=active?"EM USO":"USAR";
        });
        handlers.select(key);
        return;
      }
      if(buyButton && seedList.contains(buyButton)){
        const key=buyButton.dataset.buySeedKey;
        const quantity=Math.max(1,Math.min(50,Number(buyButton.dataset.quantity)||1));
        handlers.buySeeds(key,quantity);
      }
    });
    seedList.dataset.actionsBound="true";
  }
  seedList.innerHTML="";
  const quantitySelect=document.querySelector("#seedQuantity");
  const quantity=Math.max(1,Math.min(50,Number(quantitySelect?.value)||10));
  if(quantitySelect) quantitySelect.onchange=()=>renderUI(state,selected,handlers);
  Object.entries(CONFIG.crops).forEach(([key,crop])=>{
    const count=state.seeds[key]||0,unlocked=isUnlocked(state,"crops",key);
    const card=document.createElement("div");card.className=`seed-card ${unlocked?"":"locked"}`;
    const selectButton=document.createElement("button");
    selectButton.type="button";
    selectButton.className=`seed-option ${selected===key?"active":""}`;selectButton.dataset.seedKey=key;selectButton.disabled=!unlocked;
    selectButton.innerHTML=`<span class="seed-emoji">${crop.emoji}</span><span class="seed-info"><b>${crop.name}</b><small>Estoque: ${count}<br>Pronto em ${formatTime(crop.seconds)}</small></span>${unlocked?`<span class="seed-use-label">${selected===key?"EM USO":"USAR"}</span>`:""}`;
    const buyButton=document.createElement("button");
    buyButton.type="button";buyButton.className="seed-buy";
    buyButton.innerHTML=unlocked?`Comprar ${quantity}<br>${COIN} ${crop.price*quantity}`:lockLabel("crops",key);
    buyButton.disabled=!unlocked||state.coins<crop.price*quantity;
    buyButton.dataset.buySeedKey=key;
    buyButton.dataset.quantity=String(quantity);
    card.append(selectButton,buyButton);seedList.append(card);
  });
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
  Object.entries(CONFIG.crops).forEach(([key,crop])=>{
    const count=Math.max(0,Math.floor(Number(state.inventory[key])||0));
    const row=document.createElement("div");row.className="inventory-row crop-inventory-row";
    row.innerHTML=`<span>${crop.emoji} ${crop.name} <small>${crop.sell} moedas/un.</small>${orderNote(needed,key)}</span><b>${count}</b><button class="crop-sell-button" data-action="sell-crop-${key}" type="button" ${count===0?"disabled":""}>Vender · ${COIN} ${count*crop.sell}</button>`;inventory.append(row);
  });
  const milkCount=Math.max(0,Math.floor(Number(state.inventory.milk)||0));
  const milkTotal=milkCount*CONFIG.milkSell;
  const milkRow=document.createElement("div");milkRow.className="inventory-row milk-inventory-row";
  milkRow.innerHTML=`<span>🥛 Leite <small>(${CONFIG.milkSell} moedas/un.)</small>${orderNote(needed,"milk")}</span><b>${milkCount}</b><button class="milk-sell-button" data-action="sell-milk" type="button" ${milkCount===0?"disabled":""}>Vender tudo · ${COIN} ${milkTotal}</button>`;
  inventory.append(milkRow);
  for(const [key,product] of Object.entries(CONFIG.products)){
    const count=state.inventory[key]||0;
    const row=document.createElement("div");row.className="inventory-row";
    row.innerHTML=`<span>${productPicture(key)} ${product.name} <small>${product.sell} moedas/un.</small>${orderNote(needed,key)}</span><b>${count}</b><button class="crop-sell-button" data-action="sell-product-${key}" type="button" ${count===0?"disabled":""}>Vender · ${COIN} ${count*product.sell}</button>`;
    inventory.append(row);
  }
}
