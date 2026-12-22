import { CONFIG } from "../config.js";
import { shopPicture } from "../game/items.js";
import { formatTime, xpToNext } from "../systems/economy.js";
import { isUnlocked, requiredLevel } from "../systems/levels.js";
import { neededForOrders } from "../systems/orders.js";
import { COIN, setCoinText } from "./coin.js";
import { productPicture } from "./productPicture.js";

const priceButton=(attributes,label,disabled)=>`<button type="button" ${attributes} ${disabled?"disabled":""}>${label}</button>`;
const lockLabel=(group,key)=>`🔒 Nível ${requiredLevel(group,key)}`;
/** Avisa no Armazém quanto os vizinhos estão pedindo, para não vender sem querer. */
const orderNote=(needed,key)=>needed[key]?`<small class="order-note">📋 ${needed[key]} em pedidos</small>`:"";
/** Itens da loja: os que ajudam a produzir e os enfeites, em listas separadas. */
function renderItemShop(state,handlers){
  for(const list of document.querySelectorAll("[data-item-shop]")){
    if(!list.dataset.actionsBound){
      list.addEventListener("click",event=>{
        const button=event.target instanceof Element?event.target.closest("button"):null;
        if(button?.dataset.buyItem)handlers.buyItem(button.dataset.buyItem);
        else if(button?.dataset.useItem)handlers.useStoredItem(button.dataset.useItem);
      });
      list.dataset.actionsBound="true";
    }
    list.innerHTML=Object.entries(CONFIG.items).filter(([,item])=>!!item.decor===(list.dataset.itemShop==="decor")).map(([type,item])=>{
      const stock=state.itemStock?.[type]||0;
      return `<div class="animal-shop-item"><span class="item-picture" style="${shopPicture(type)}" aria-hidden="true"></span><span class="animal-shop-info"><b>${item.name}</b><small>${item.text}</small></span><span class="item-buttons">${stock?priceButton(`class="use" data-use-item="${type}"`,`Colocar (${stock})`):""}${isUnlocked(state,"items",type)?priceButton(`data-buy-item="${type}" aria-label="Comprar ${item.name} por ${item.price} moedas"`,`${COIN} ${item.price}`,state.coins<item.price):priceButton("",lockLabel("items",type),true)}</span></div>`;
    }).join("");
  }
}
/** A posição na lista é também a do retrato em assets/animais-loja.webp. */
function renderAnimalShop(state,handlers){
  const list=document.querySelector("#animalShop");
  if(!list.dataset.actionsBound){
    list.addEventListener("click",event=>{
      const button=event.target instanceof Element?event.target.closest("button[data-buy-animal]"):null;
      if(button)handlers.buyAnimal(button.dataset.buyAnimal);
    });
    list.dataset.actionsBound="true";
  }
  const owned=type=>type==="dog"?Number(!!state.dog):state.animals.filter(animal=>animal.type===type).length;
  document.querySelector("#animalCount").textContent=Object.keys(CONFIG.animals).reduce((sum,type)=>sum+owned(type),0);
  list.innerHTML=Object.entries(CONFIG.animals).map(([type,animal],index)=>{
    const count=owned(type),done=animal.unique&&count>0;
    return `<div class="animal-shop-item"><span class="animal-picture" style="--animal:${index}" aria-hidden="true"></span><span class="animal-shop-info"><b>${animal.name}${count&&!animal.unique?` · ${count}`:""}</b><small>${animal.text}</small></span>${done?priceButton("","Na fazenda",true):!isUnlocked(state,"animals",type)?priceButton("",lockLabel("animals",type),true):priceButton(`data-buy-animal="${type}" aria-label="Comprar ${animal.name} por ${animal.price} moedas"`,`${COIN} ${animal.price}`,state.coins<animal.price)}</div>`;
  }).join("");
}
export function renderUI(state, selected, handlers) {
  document.querySelector("#coins").textContent=state.coins;
  document.querySelector("#level").textContent=state.level;
  const xpGoal=xpToNext(state.level);
  document.querySelector("#xpText").textContent=`${state.xp} / ${xpGoal}`;
  document.querySelector("#xpBar").style.width=`${Math.min(100,state.xp/xpGoal*100)}%`;
  const sides=state.landExpansionsBySide||{left:0,right:Number(state.landExpansions)||0,top:0,bottom:0};
  const landCount=document.querySelector("#landCount");if(landCount)landCount.textContent=`${7+(sides.left+sides.right)*2} × ${6+(sides.top+sides.bottom)*2}`;

  renderItemShop(state,handlers);
  const fenceCount=document.querySelector("#fenceCount");
  if(fenceCount)fenceCount.textContent=state.fenceInventory||0;
  const buyFenceOne=document.querySelector("#buyFenceOne");
  if(buyFenceOne){buyFenceOne.disabled=state.coins<5;buyFenceOne.onclick=()=>handlers.buyFences(1);}
  const buyFenceFive=document.querySelector("#buyFenceFive");
  if(buyFenceFive){buyFenceFive.disabled=state.coins<25;buyFenceFive.onclick=()=>handlers.buyFences(5);}
  const fenceMode=document.querySelector("#fenceMode");
  if(fenceMode){fenceMode.disabled=(state.fenceInventory||0)<=0;const placing=state.fenceMode&&state.fenceKind!=="gate";fenceMode.classList.toggle("active",placing);fenceMode.textContent=placing?"✓ Posicionando cerca":"＋ Posicionar cerca";fenceMode.onclick=handlers.toggleFenceMode;}
  const rotateFence=document.querySelector("#rotateFence");
  if(rotateFence){rotateFence.disabled=!state.fenceMode;rotateFence.onclick=handlers.rotateFence;}

  const plotCount=document.querySelector("#plotCount");if(plotCount)plotCount.textContent=(state.plots||[]).length;
  const plotMode=document.querySelector("#plotMode");
  if(plotMode){plotMode.disabled=false;plotMode.classList.toggle("active",!!state.plotMode);plotMode.textContent=state.plotMode?"✓ Preparando terra":"＋ Preparar terra · Grátis";plotMode.onclick=handlers.togglePlotMode;}
  renderAnimalShop(state,handlers);
  const coolerCount=document.querySelector("#coolerCount");
  if(coolerCount)coolerCount.textContent=state.dairyCooler?(state.dairyCooler.installed?"Instalado":"Aguardando instalação"):"Não comprado";
  const buyCooler=document.querySelector("#buyCooler");
  if(buyCooler){const unlocked=isUnlocked(state,"equipment","cooler"),{price}=CONFIG.equipment.cooler;buyCooler.disabled=!!state.dairyCooler||!unlocked||state.coins<price;setCoinText(buyCooler,state.dairyCooler?"Comprado":unlocked?`Comprar · 🪙 ${price}`:lockLabel("equipment","cooler"));buyCooler.onclick=handlers.buyDairyCooler;}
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
