import { CONFIG } from "../config.js";
export function renderUI(state, selected, handlers) {
  document.querySelector("#coins").textContent=state.coins;
  document.querySelector("#level").textContent=state.level;
  const needed=state.level*50;
  document.querySelector("#xpText").textContent=`${state.xp} / ${needed}`;
  document.querySelector("#xpBar").style.width=`${Math.min(100,state.xp/needed*100)}%`;
  const sides=state.landExpansionsBySide||{left:0,right:Number(state.landExpansions)||0,top:0,bottom:0};
  const total=Object.values(sides).reduce((sum,value)=>sum+(Number(value)||0),0);
  const landCost=80+total*80;
  const landCount=document.querySelector("#landCount");if(landCount)landCount.textContent=`${7+(sides.left+sides.right)*2} × ${6+(sides.top+sides.bottom)*2}`;
  const landPrice=document.querySelector("#landPrice");if(landPrice)landPrice.textContent=landCost;
  document.querySelectorAll("[data-land-side]").forEach(button=>{
    button.disabled=state.coins<landCost;
    button.onclick=()=>handlers.buyLand(button.dataset.landSide);
  });
  const fenceCount=document.querySelector("#fenceCount");
  if(fenceCount)fenceCount.textContent=state.fenceInventory||0;
  const buyFenceOne=document.querySelector("#buyFenceOne");
  if(buyFenceOne){buyFenceOne.disabled=state.coins<5;buyFenceOne.onclick=()=>handlers.buyFences(1);}
  const buyFenceFive=document.querySelector("#buyFenceFive");
  if(buyFenceFive){buyFenceFive.disabled=state.coins<25;buyFenceFive.onclick=()=>handlers.buyFences(5);}
  const fenceMode=document.querySelector("#fenceMode");
  if(fenceMode){fenceMode.disabled=(state.fenceInventory||0)<=0;fenceMode.classList.toggle("active",!!state.fenceMode);fenceMode.textContent=state.fenceMode?"✓ Posicionando cerca":"＋ Posicionar cerca";fenceMode.onclick=handlers.toggleFenceMode;}
  const rotateFence=document.querySelector("#rotateFence");
  if(rotateFence){rotateFence.disabled=!state.fenceMode;rotateFence.onclick=handlers.rotateFence;}

  const plotCount=document.querySelector("#plotCount");if(plotCount)plotCount.textContent=(state.plots||[]).length;
  const plotMode=document.querySelector("#plotMode");
  if(plotMode){plotMode.disabled=state.coins<20;plotMode.classList.toggle("active",!!state.plotMode);plotMode.textContent=state.plotMode?"✓ Posicionando canteiro":"＋ Comprar canteiro · 🪙 20";plotMode.onclick=handlers.togglePlotMode;}
  const cowCount=document.querySelector("#cowCount");
  if(cowCount) cowCount.textContent=(state.animals||[]).filter(animal=>animal.type==="cow").length;
  const buyCow=document.querySelector("#buyCow");
  if(buyCow){buyCow.disabled=state.coins<80;buyCow.onclick=handlers.buyCow;}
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