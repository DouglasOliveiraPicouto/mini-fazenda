import { CONFIG } from "../config.js";
export function renderUI(state, selected, handlers) {
  document.querySelector("#coins").textContent=state.coins;
  document.querySelector("#level").textContent=state.level;
  const needed=state.level*50;
  document.querySelector("#xpText").textContent=`${state.xp} / ${needed}`;
  document.querySelector("#xpBar").style.width=`${Math.min(100,state.xp/needed*100)}%`;
  const seedList=document.querySelector("#seedList");seedList.innerHTML="";
  Object.entries(CONFIG.crops).forEach(([key,crop])=>{
    const count=state.seeds[key]||0,button=document.createElement("button");
    button.className=`seed-option ${selected===key?"active":""}`;
    button.innerHTML=`<span class="seed-emoji">${crop.emoji}</span><span class="seed-info"><b>${crop.name}</b><small>${crop.seconds}s para crescer · ${count} sementes</small></span><span class="seed-price">🪙 ${crop.price}</span>`;
    button.addEventListener("click",()=>handlers.select(key));seedList.append(button);
  });
  const inventory=document.querySelector("#inventoryList");inventory.innerHTML="";
  Object.entries(CONFIG.crops).forEach(([key,crop])=>{
    const row=document.createElement("div");row.className="inventory-row";
    row.innerHTML=`<span>${crop.emoji} ${crop.name}</span><b>${state.inventory[key]||0}</b>`;inventory.append(row);
  });
}