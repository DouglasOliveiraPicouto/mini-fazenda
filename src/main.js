import { CONFIG } from "./config.js";
import { loadGame, saveGame } from "./systems/save.js";
import { today } from "./systems/clock.js";
import { createCloud } from "./systems/cloud.js";
import { addXp, buySeed, clearPlot, formatTime, landPrice, plotAge, plotReady, plotSeconds, plotWithered, seedSupply as supplyOf, xpToNext } from "./systems/economy.js";
import { buyFormula, isWilting, prepareWithering, revivePlots, witherLeft, witherPlots, witheredPlots, witheredWorth } from "./systems/wither.js";
import { isUnlocked, prepareLevels, requiredLevel } from "./systems/levels.js";
import { deliverOrder, dismissOrder, GOODS, prepareOrders, refreshOrders } from "./systems/orders.js";
import { giftStatus, prepareGift, takeGift } from "./systems/dailyGift.js";
import { countMissions, prepareMissions, refreshMissions, takeMission } from "./systems/missions.js";
import { countMedals, measureMedals, MEDALS, medalCount, prepareMedals, takeMedal, TIERS } from "./systems/medals.js";
import { FarmRenderer } from "./game/farm.js";
import { cellsOf, moveArea } from "./game/area.js";
import { createAreaMode } from "./ui/areaBar.js";
import { animalCellFree, animalReady, facesRight, findAnimalCell, isDry, milkWaiting, tendingCell } from "./game/animals.js";
import { addStock, fenceLook, separated, styled, styleOf, styleStock, walls } from "./game/fences.js";
import { ducklingsOf, followBroods, prepareBroods } from "./game/brood.js";
import { addCowWithCalf, followHerd, motherOf, prepareHerd, salePrice, weanMother } from "./game/herd.js";
import { edgeKey, feedCows, fillTrough, gateItem, isGate, itemCells, itemCenter, itemOnCell, itemReady, itemSize, itemSpan, makeSeconds, reaches, takeProducts } from "./game/items.js";
import { growthLeft, isTree } from "./game/trees.js";
import { looksGolden } from "./game/plants.js";
import { harvestGood, harvestKey, harvestList, sowGolden } from "./systems/golden.js";
import { isMachine, planRoute } from "./game/machines.js";
import { cleanJobs, isFactory, isWorking, startJobs, takeJobs } from "./game/factory.js";
import { bedsReady, canSow, cleanBeds, freeBeds, isGreenhouse, reapBeds, sowBeds } from "./game/greenhouse.js";
import { cleanSilo, eatFromSilo, fillSilo, isSilo, siloRoom } from "./game/silo.js";
import { addHens, freePerches, hensIn, isCoop, isScared, eggSeconds, layingTime, prepareCoops } from "./game/coop.js";
import { cloudiness, forcedWeather, forceWeather, isForced, isNaturalNight, isNight, isRaining, isStormy, isWatering, lightning, setRealWeather, waterPlots } from "./systems/weather.js";
import { renderUI } from "./ui/interface.js";
import { resetWarehouse } from "./ui/warehouse.js";
import { canDeliver, cleanBuilding, finishStages, isBuilding, isBuilt, isUnderWork, milkTime, nextStage, paceAnimals, startStage } from "./game/buildings.js";
import { canReform, cleanHouse, finishReforms, ownsModel, reforming, startReform, useModel } from "./game/houses.js";
import { chooseCategory } from "./ui/shop.js";
import { fillItemCard, fillRoomButton } from "./ui/itemCard.js";
import { createBuildPanel } from "./ui/buildPanel.js";
import { cleanTier, countStorage, growingStores, growRoom, nextRoom, prepareStorage, roomOf, storageReady, tasksDone } from "./systems/storage.js";
import { cleanGatherer, emptyGatherer, gathererFor, gathererFull, isGatherer, nextGathered, retimeAnimals, runGatherers } from "./game/gatherers.js";
import { cleanStall, clearLot, isStall, stallCoins, stallEmpty, stallWaiting, stockStall, takeSales } from "./game/stall.js";
import { createStallPanel } from "./ui/stallPanel.js";
import { buyFromTrader, followTrader, nextTrader, prepareTrader, traderHere, welcomeTrader } from "./systems/trader.js";
import { createTraderPanel } from "./ui/traderPanel.js";
import { createFactoryPanel } from "./ui/factoryPanel.js";
import { createGreenhousePanel } from "./ui/greenhousePanel.js";
import { createFishingPanel } from "./ui/fishingPanel.js";
import { FIND_SPOTS, findThere, followFinds, growFinds, prepareFinds, takeFind } from "./systems/finds.js";
import { createFishAlbum } from "./ui/fishAlbum.js";
import { chooseFish, FishingSession, keepFish, prepareLake, refreshLake } from "./systems/fishing.js";
import { CAST, LAKE_SPOT } from "./game/lake.js";
import { isPath } from "./game/plaza.js";
import { garageAt, garageOf, guestsFor, isGarage, parkedIn, stallsOf } from "./game/garage.js";
import { isShed } from "./game/shed.js";
import { COIN, setCoinText } from "./ui/coin.js";
import { createCharacterPicker } from "./ui/characterPicker.js";
import { skinSwatches } from "./ui/dresser.js";
import { buyClothes, lookOf, owns, prepareWardrobe, setSkin, wear } from "./systems/wardrobe.js";
import { createAccountPanel } from "./ui/accountPanel.js";
import { createOrdersPanel } from "./ui/ordersPanel.js";
import { createGiftPanel } from "./ui/giftPanel.js";
import { createGoalsPanel } from "./ui/goalsPanel.js";
import { createSeedPicker } from "./ui/seedPicker.js";
import { SowPlan, affordablePlots, sowTally } from "./systems/sowPlan.js";
import { createSound } from "./systems/sound.js";
import { createLocalWeather } from "./systems/localWeather.js";
import { createWeatherPanel } from "./ui/weatherPanel.js";
import { createFriendsPanel } from "./ui/friendsPanel.js";
import { createVisitView } from "./ui/visitView.js";
import { createMoreMenu } from "./ui/moreMenu.js";
import { createGuide, prepareGuide } from "./ui/guide.js";
import { createSoundButtons } from "./ui/soundButtons.js";
import { ask } from "./ui/ask.js";
import { createOpening } from "./ui/opening.js";
import { applyShape, enterFullscreen, isFullscreen, leaveFullscreen, onFullscreenChange, onScreenShape, canFullscreen } from "./ui/screen.js";

// Versão nova baixada: troca na abertura ou quando a pessoa sai do jogo. Recarregar no meio
// da partida tiraria da tela cheia.
navigator.serviceWorker?.addEventListener("message", ({ data }) => {
  if (data !== "mini-fazenda-nova-versao") return;
  const change = () => { if (document.hidden || document.querySelector(".opening:not([hidden])")) location.reload(); };
  document.addEventListener("visibilitychange", change);
  change();
});

// Registra o Service Worker para instalação e cache dos arquivos do jogo.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js", { updateViaCache: "none" })
      .then(registration => registration.update())
      .catch(error => console.warn("Não foi possível preparar o modo offline:", error));
  });
}

const SHARED_SCENERY={
  // Posições fora da área para onde o terreno cresce (coluna ou linha negativa).
  trees:[
    {col:-5.368,row:0.895,size:"small",type:"palm",variant:0,fixed:true},
    {col:-3.605,row:-0.868,size:"small",variant:0,fixed:true},
    {col:-2.105,row:-0.684,size:"small",variant:2,fixed:true},
    {col:-1.368,row:-2.368,size:"small",variant:1,fixed:true},
    {col:0.132,row:-2.289,size:"small",type:"banana",variant:0,fixed:true},
    {col:-0.053,row:-4.0,size:"small",variant:0,fixed:true},
    {col:2.053,row:-3.368,size:"small",variant:2,fixed:true},
    {col:1.684,row:-5.211,size:"small",type:"palm",variant:1,fixed:true},
    {col:4.289,row:-2.974,size:"small",variant:1,fixed:true},
    // Estas três ficam em volta do lago.
    {col:-3.21,row:6.95,size:"small",variant:1,fixed:true},
    {col:-6.75,row:2.9,size:"small",variant:2,fixed:true},
    {col:-5.6,row:5.65,size:"small",type:"palm",variant:2,fixed:true},
    {col:-7.789,row:4.053,size:"small",variant:0,fixed:true},
    {col:3.447,row:-5.5,size:"small",variant:0,fixed:true},
    {col:5.842,row:-4.737,size:"small",type:"palm",variant:2,fixed:true},
    {col:4.289,row:-7.711,size:"small",variant:2,fixed:true},
    {col:-6.289,row:7.395,size:"small",variant:1,fixed:true},
    {col:7.0,row:-6.947,size:"small",variant:1,fixed:true}
  ],
  pond:LAKE_SPOT,
  buildings:{}
};

const uiHandlers={chooseLand,shopCategoryChanged,plantSeeds,buySeeds,buyLand,buyFences,buyAnimal,buyDairyCooler,openStorage,buyBridge,startPaving,startFences,finishFences,togglePlotMode,sellMilk,sellCrop,sellProduct,buyItem,useStoredItem,buyFormula:buyFormulaInShop,useFormula,openReform,useHouse,buyClothes:buyPiece,wearClothes,setSkin:pickSkin,farmer:()=>renderer};

const initial={
  coins:CONFIG.startingCoins,level:1,xp:0,landExpansions:0,landExpansionsBySide:{left:0,right:0,top:0,bottom:0},
  seeds:{wheat:5,corn:2,carrot:1},
  inventory:{wheat:0,corn:0,carrot:0,milk:0},
  storedTiers:{}, // nível do espaço das máquinas de coleta guardadas na Loja
  storageTasks:null, // missões que aumentam o espaço das máquinas (src/systems/storage.js)
  makeTimes:null, // tempo de produção de cada animal, quando salvo (src/game/gatherers.js)
  dairyCooler:null,bridge:false, // bridge: a ponte do lago
  fenceInventory:0,fenceMode:false,fences:[],animals:[],dog:null,cat:null,plotMode:false,paving:null, // paving: o caminho que está sendo desenhado, no modo de preparar a terra
  items:[],itemStock:{},
  // spareHens: galinhas de galinheiros guardados (null: fazenda de antes das galinhas).
  // dangerWait: segundos de jogo até a próxima visita de corvos, ratinho ou lobo.
  spareHens:null,dangerWait:null,
  player:{col:1,row:2},
  // null: ainda não escolheu. Fazendas salvas antes da escolha também passam por aqui.
  character:null,
  // Roupas compradas e o que cada personagem veste (src/systems/wardrobe.js).
  wardrobe:null,
  // null: fazenda de antes dos níveis; prepareLevels guarda aqui o que ela já usava.
  unlocked:null,
  orders:[],dailyOrder:null,
  // Peixes no lago e o maior de cada tipo (src/systems/fishing.js).
  lake:null,
  finds:null, // cogumelos depois da chuva (src/systems/finds.js)
  guide:null, // primeiros passos (src/ui/guide.js)
  dailyGift:null, // presente diário (src/systems/dailyGift.js)
  trader:null, // visita do vendedor viajante (src/systems/trader.js)
  missions:null,medals:null, // missões do dia e medalhas (src/systems/missions.js e medals.js)
  // Até quando a chuva já foi contada nas plantas (src/systems/weather.js).
  wateredAt:null,
  // Fórmulas guardadas e se a fazenda já segue a regra de murchar (src/systems/wither.js).
  formulas:0,withering:false,
  // Cenário oficial compartilhado, igual para todas as contas.
  pond:structuredClone(SHARED_SCENERY.pond),
  trees:structuredClone(SHARED_SCENERY.trees),
  buildings:structuredClone(SHARED_SCENERY.buildings),
  plots:Array.from({length:CONFIG.startingPlots},(_,i)=>({col:2+(i%4),row:1+Math.floor(i/4),crop:null,plantedAt:null}))
};
let state=loadGame(initial),selected=state.selectedSeed||null;
// Placas de terreno fazem parte do cenário compartilhado e têm posições fixas no renderizador.
if(!state.landExpansionsBySide || typeof state.landExpansionsBySide!=="object"){
  state.landExpansionsBySide={left:0,right:Math.max(0,Number(state.landExpansions)||0),top:0,bottom:0};
}
for(const side of ["left","right","top","bottom"]) state.landExpansionsBySide[side]=Math.max(0,Number(state.landExpansionsBySide[side])||0);
state.landExpansions=Object.values(state.landExpansionsBySide).reduce((sum,value)=>sum+value,0);
for(const plot of state.plots)if(plot.crop&&!plot.id)plot.id=plantId(); // plantios de antes da colheita dos amigos
state.fenceInventory=Math.max(0,Number(state.fenceInventory)||0);
state.fences=Array.isArray(state.fences)?state.fences:[];
state.animals=(Array.isArray(state.animals)?state.animals:[]).filter(animal=>CONFIG.animals[animal?.type]);
for(const pet of ["dog","cat"])if(!Number.isFinite(state[pet]?.col)||!Number.isFinite(state[pet]?.row))state[pet]=null;
state.items=(Array.isArray(state.items)?state.items:[]).filter(item=>CONFIG.items[item?.type]);
state.items.filter(isFactory).forEach(cleanJobs);
state.items.filter(isBuilding).forEach(cleanBuilding);
state.items.filter(item=>item.type==="house").forEach(cleanHouse);
state.items.filter(isGreenhouse).forEach(cleanBeds);
state.items.filter(isSilo).forEach(cleanSilo);
state.items.filter(isStall).forEach(item=>cleanStall(item));
prepareStorage(state);
state.items.filter(isGatherer).forEach(cleanGatherer);
retimeAnimals(state);
state.itemStock=state.itemStock&&typeof state.itemStock==="object"?state.itemStock:{};
if(!state.player || !Number.isFinite(Number(state.player.col)) || !Number.isFinite(Number(state.player.row))) state.player={col:0,row:4};
state.player={col:Number(state.player.col),row:Number(state.player.row)};
if(!Object.hasOwn(CONFIG.characters,state.character))state.character=null;
prepareWardrobe(state);
state.inventory=state.inventory&&typeof state.inventory==="object"?state.inventory:{};
state.inventory.milk=Math.max(0,Number(state.inventory.milk)||0);
state.dairyCooler=state.dairyCooler&&typeof state.dairyCooler==="object"?state.dairyCooler:null;
if(state.dairyCooler){state.dairyCooler.col=Number.isFinite(Number(state.dairyCooler.col))?Number(state.dairyCooler.col):0;state.dairyCooler.row=Number.isFinite(Number(state.dairyCooler.row))?Number(state.dairyCooler.row):5;const savedCoolerMilk=Math.max(0,Number(state.dairyCooler.milk)||0);cleanTier(state.dairyCooler);const coolerRoom=roomOf(state.dairyCooler);state.dairyCooler.milk=Math.min(coolerRoom,savedCoolerMilk);if(savedCoolerMilk>coolerRoom)state.inventory.milk+=savedCoolerMilk-coolerRoom;state.dairyCooler.installed=!!state.dairyCooler.installed;}
// Vacas antigas recebem o primeiro ciclo de produção ao atualizar o jogo.
state.animals.forEach(animal=>{if(animal.type==="cow"&&!Number.isFinite(Number(animal.milkReadyAt)))animal.milkReadyAt=Date.now()+milkTime(state);});
prepareHerd(state);
prepareBroods(state);
// O cenário decorativo é compartilhado: nenhum save individual pode
// reposicionar ou substituir árvores, coqueiros ou lagoa.
state.trees=structuredClone(SHARED_SCENERY.trees);
state.pond=structuredClone(SHARED_SCENERY.pond);
prepareLevels(state);
prepareCoops(state);
prepareOrders(state);
prepareLake(state);
prepareFinds(state);
prepareTrader(state);
prepareGift(state);
prepareMissions(state);
prepareMedals(state);
prepareGuide(state);
prepareWithering(state);
state.fenceMode=false;
state.fenceKind="wood";
state.plotMode=false;
state.paving=null;
state.bridge=state.bridge===true;
// Construções decorativas removidas do cenário compartilhado.
state.buildings={};
const sound=createSound({onChange:()=>soundButtons.update()}),soundButtons=createSoundButtons(sound);
const hint=document.querySelector("#hint"),toast=document.querySelector("#toast");
let toastTimer;
const diagnosticLog=[];
function recordDiagnostic(entry){diagnosticLog.push({at:new Date().toISOString(),...entry});if(diagnosticLog.length>120)diagnosticLog.splice(0,diagnosticLog.length-120);}
window.addEventListener("farm:diagnostic",event=>recordDiagnostic(event.detail||{}));
window.addEventListener("error",event=>recordDiagnostic({type:"javascript-error",message:String(event.message||"Erro desconhecido"),source:event.filename||"",line:event.lineno||0,column:event.colno||0,stack:event.error?.stack||""}));
window.addEventListener("unhandledrejection",event=>recordDiagnostic({type:"unhandled-rejection",reason:String(event.reason?.stack||event.reason||"Rejeição sem detalhe")}));
function notify(message,duration=1900){setCoinText(toast,message);toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),duration);}
/** Conta para as missões e as medalhas o que a pessoa fez. `key`: a planta ou o produto. */
function did(kind,key,amount=1){countMissions(state,kind,key,amount);countMedals(state,kind,key,amount);countStorage(state,kind,key,amount);}
function persist(){
  refreshOrders(state);
  followGoals();
  sound.follow(state);
  saveGame(state);
  // Uma única renderização central mantém moedas, experiência, estoques,
  // compras e botões sincronizados após qualquer alteração do estado.
  renderUI(state,uiHandlers);
  renderer.setState(state);
  updateSeedPicker();
  if(factoryPanel.open)factoryPanel.update(state,selectedItem);
  if(greenhousePanel.open)greenhousePanel.update(state,selectedItem);
  updateBuildPanel();
  if(stallPanel.open)stallPanel.update(state,selectedItem);
  ordersPanel.update(state);
  goalsPanel.update(state);
  giftPanel.update(state);
  fishAlbum.update(state);
}
/** Avisa e devolve true quando o nível ainda não libera a compra. */
function lockedByLevel(group,key){
  if(isUnlocked(state,group,key))return false;
  notify(`${CONFIG[group][key].name}: libera no nível ${requiredLevel(group,key)}. ⭐`);
  return true;
}
/** Botão Plantar da Loja: leva à fazenda com a semente pronta para passar o dedo. */
function plantSeeds(key){
  if(lockedByLevel("crops",key))return;
  const crop=CONFIG.crops[key];
  selected=key;
  state.selectedSeed=key;
  hint.textContent=(state.seeds[key]||0)>0
    ? `${crop.name} selecionado: toque ou passe o dedo nos canteiros.`
    : `${crop.name} selecionado. Cada semente custa ${crop.price} moedas ao plantar.`;
  persist();
  setMobileView("farm");
  armSeed(key);
  seedPicker.reveal(key);
}
function buySeeds(key,quantity){
  if(lockedByLevel("crops",key))return;
  const crop={...CONFIG.crops[key],key};
  if(crop.trader)return;
  const amount=Math.max(1,Math.min(50,Math.floor(Number(quantity)||1)));
  if(!buySeed(state,crop,amount)){
    notify(`Moedas insuficientes para comprar ${amount} sementes de ${crop.name}.`);
    return;
  }
  selected=key;
  state.selectedSeed=key;
  hint.textContent=`${crop.name} selecionado: toque ou passe o dedo nos canteiros.`;
  armSeed(key);
  persist();
  notify(`${amount} sementes de ${crop.name} compradas! 🌱`);
}
function buyLand(side){
  if(!["right","bottom"].includes(side)){notify("A fazenda só pode ser expandida para a direita ou para a parte de baixo.");return;}
  const total=Object.values(state.landExpansionsBySide).reduce((sum,value)=>sum+value,0);
  const cost=landPrice(state);
  if(state.coins<cost){notify("Moedas insuficientes para comprar terreno.");return;}
  state.coins-=cost;
  state.landExpansionsBySide[side]++;
  state.landExpansions=total+1;
  const labels={right:"direita",bottom:"parte de baixo"};
  notify(`Terreno comprado à ${labels[side]}! 🌱`);
  persist();
}
// Preparar a terra: o modo fica ligado até tocar em Pronto. Cada passada do dedo é
// guardada para poder ser desfeita.
const plotBar=document.querySelector("#plotBar");
let plotStrokes=[],currentStroke=[];
function showPlotBar(){
  const made=plotStrokes.reduce((sum,stroke)=>sum+stroke.length,0)+currentStroke.length;
  const count=document.querySelector("#plotBarCount"),paving=CONFIG.items[state.paving];
  document.querySelector("#plotBarIcon").textContent=paving?"🪨":"🟫";
  plotBar.setAttribute("aria-label",paving?paving.name:"Preparar terra");
  if(paving){
    const stock=state.itemStock[state.paving]||0;
    setCoinText(count,`${made?`${made} no caminho`:"Passe o dedo no gramado"} · ${stock?`${stock} em estoque`:`🪙 ${paving.price} cada`}`);
  }else count.textContent=made
    ? `${made} ${made===1?"canteiro preparado":"canteiros preparados"}`
    : "Passe o dedo no gramado. É grátis!";
  document.querySelector("#plotUndoBtn").disabled=!made;
  plotBar.hidden=!state.plotMode;
  hint.hidden=state.plotMode;
}
function setPlotMode(on,paving=null){
  state.plotMode=on;
  state.paving=on?paving:null;
  renderer.plotPreview=null;
  plotStrokes=[];currentStroke=[];
  showPlotBar();
}
/** `paving`: o caminho a desenhar, em vez de canteiros. */
function togglePlotMode(paving=null){
  finishGroup();
  cancelItemPlacement();
  hideItemActions();
  closeSeedPicker();
  hideAnimalActions();
  finishFences();
  setPlotMode(!state.plotMode,paving||null);
  if(state.plotMode)setMobileView("farm");
  persist();
  renderer.resize();
  if(state.plotMode)renderer.frameLand(plotBar.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-6);
  else renderer.resetCamera();
}
function finishPlotMode(){
  if(!state.plotMode)return;
  setPlotMode(false);
  hint.textContent="Toque em um canteiro para plantar 🌱";
  persist();
  if(renderer.canvas.offsetParent)renderer.resetCamera();
}
/** Caminho de pedra: usa o que está guardado e depois compra, um espaço de cada vez. */
function startPaving(type){
  if(!(state.itemStock[type]>0)&&lockedByLevel("items",type))return;
  finishPlotMode();
  togglePlotMode(type);
}
function placePaving(col,row,how){
  const type=state.paving,{name,price}=CONFIG.items[type],there=itemOnCell(state,col,row);
  if(there?.type===type){
    // Tocar em uma pedra tira; passar o dedo por ela, não.
    if(how!=="tap")return;
    state.items.splice(state.items.indexOf(there),1);
    state.itemStock[type]=(state.itemStock[type]||0)+1;
    plotStrokes=plotStrokes.map(stroke=>stroke.filter(({piece})=>piece!==there)).filter(stroke=>stroke.length);
    sound.play("recolher",{volume:.7});
    persist();
    showPlotBar();
    return;
  }
  const blocker=plotCellBlocker(col,row);
  if(blocker){if(how==="tap")notify(blocker);return;}
  const paid=!(state.itemStock[type]>0);
  if(paid&&state.coins<price){notify(`${name}: cada espaço custa ${price} moedas.`);return;}
  if(paid)state.coins-=price;else state.itemStock[type]--;
  const piece={type,col,row,flip:false};
  state.items.push(piece);
  currentStroke.push({piece,paid});
  sound.play("colocar",{volume:.6});
  showPlotBar();
}
function undoPaving(stroke){
  for(const {piece,paid} of stroke){
    state.items.splice(state.items.indexOf(piece),1);
    if(paid)state.coins+=CONFIG.items[piece.type].price;else state.itemStock[piece.type]=(state.itemStock[piece.type]||0)+1;
  }
}
function undoPlotStroke(){
  const stroke=plotStrokes.pop();
  if(!stroke)return;
  if(state.paving)undoPaving(stroke);
  else state.plots=state.plots.filter(plot=>!stroke.includes(plot));
  persist();
  showPlotBar();
}
function animalAt(col,row){return state.animals.find(animal=>Math.round(animal.col)===col&&Math.round(animal.row)===row);}
function movePlot(plot,from){
  const index=state.plots.indexOf(plot);if(index<0)return;
  const occupied=animalAt(plot.col,plot.row)||itemOnCell(state,plot.col,plot.row)||state.plots.some((other,i)=>i!==index&&other.col===plot.col&&other.row===plot.row);
  const {cols,rows,left,top}=renderer.gridSize();
  if(occupied || plot.col < -left || plot.row < -top || plot.col >= cols-left || plot.row >= rows-top){plot.col=from.col;plot.row=from.row;notify("Não é possível mover: escolha um espaço livre dentro da fazenda.");renderer.setState(state);return;}
  saveGame(state);renderer.setState(state);notify("Canteiro reposicionado!");
}
function insideFarm(col,row){
  const {cols,rows,left,top}=renderer.gridSize();
  return col>=-left&&row>=-top&&col<cols-left&&row<rows-top;
}
/** Por que o espaço não está livre; `self` é o item e `moving`, os canteiros que estão mudando de lugar. `roof`: é para o telheiro, que cobre os animais; `skip`: itens que não atrapalham. */
function plotCellBlocker(col,row,self=null,moving=null,roof=false,skip=[]){
  if(!insideFarm(col,row))return "Escolha um espaço dentro da fazenda.";
  if(state.plots.some(plot=>plot.col===col&&plot.row===row&&!moving?.has(plot)))return "Já existe um canteiro nesse espaço.";
  const animal=!roof&&animalAt(col,row);
  if(animal)return `Tem ${CONFIG.animals[animal.type].one} nesse espaço. Mude de lugar primeiro.`;
  const cooler=state.dairyCooler;
  if(cooler&&cooler!==self&&Math.round(cooler.col)===col&&Math.round(cooler.row)===row)return "O resfriador está nesse espaço.";
  const item=itemOnCell(skip.length?{items:state.items.filter(item=>!skip.includes(item))}:state,col,row,self);
  if(item)return `${CONFIG.items[item.type].name} já está nesse espaço.`;
  return null;
}
function placePlot(col,row,how){
  if(!state.plotMode)return;
  if(state.paving){placePaving(col,row,how);return;}
  const blocker=plotCellBlocker(col,row);
  // Passando o dedo, os espaços ocupados são pulados sem aviso.
  if(blocker){if(how==="tap")notify(blocker);return;}
  const plot={col,row,crop:null,plantedAt:null};
  state.plots.push(plot);
  currentStroke.push(plot);
  sound.play("plantar",{volume:.7});
  showPlotBar();
}
function finishPlotStroke(){
  if(!currentStroke.length)return;
  plotStrokes.push(currentStroke);currentStroke=[];
  persist();
  showPlotBar();
}

function sellCrop(key){
  const crop=CONFIG.crops[key];
  if(!crop || !Object.prototype.hasOwnProperty.call(state.inventory,key))return;
  const amount=Math.max(0,Math.floor(Number(state.inventory[key])||0));
  if(amount<=0){notify(`Você não tem ${crop.name.toLowerCase()} para vender.`);return;}
  const total=amount*crop.sell;
  state.inventory[key]=0;
  state.coins+=total;
  did("sell",key,total);
  guide.did("sell");
  persist();
  notify(`${amount} ${crop.name.toLowerCase()}(s) vendido(s)! +${total} moedas. 🪙`);
}
function sellProduct(key){
  const product=CONFIG.products[key],amount=state.inventory[key]||0;
  if(!product||amount<=0)return;
  const total=amount*product.sell;
  state.inventory[key]=0;
  state.coins+=total;
  did("sell",key,total);
  persist();
  notify(`${amount} ${amount===1?product.name.toLowerCase():product.plural} por ${total} moedas! 🪙`);
}
function sellMilk(){
  const amount=Math.max(0,Math.floor(Number(state.inventory.milk)||0));
  if(amount<=0){notify("Você ainda não tem leite para vender.");return;}
  const total=amount*CONFIG.milkSell;
  state.inventory.milk=0;
  state.coins+=total;
  did("sell","milk",total);
  persist();
  notify(`${amount} leite(s) vendido(s)! +${total} moedas. 🪙`);
}
/** De onde se cuida do animal, que pode estar passeando: ele para e espera. */
function tendingSpot(animal,index){
  const place=renderer.strolls.stopOf(animal,index),usual=tendingCell(place),high=walls(state),{left,top}=renderer.gridSize();
  if(!high.length)return usual;
  // Com uma cerca de madeira no meio ou o animal tapando a passagem, cuida dele de outro lado, se der.
  return [usual,...[[0,1],[1,0],[-1,0],[0,-1]].map(([col,row])=>({col:place.col+col,row:place.row+row}))].find(cell=>{
    if(!insideFarm(cell.col,cell.row)||separated(state,place,cell,high)||renderer.playerCellBlocked(cell.col,cell.row,left,top))return false;
    const end=renderer.findPlayerPath(cell).at(-1)||state.player;
    return Math.round(end.col)===cell.col&&Math.round(end.row)===cell.row;
  })||usual;
}
function queueCowMilk(index){
  const animal=state.animals[index];
  if(!animal||animal.type!=="cow")return;
  if(isDry(animal)){
    notify(animal.pregnantUntil?"Ela vai dar leite quando o bezerro nascer. 🍼":"Esta vaca só dá leite depois de ter um bezerro. Coloque um boi ao lado dela. 🐂",3400);
    return;
  }
  if(state.dairyCooler?.installed){
    transferReadyMilk();
    const kept=Math.floor(state.dairyCooler.milk),room=roomOf(state.dairyCooler);
    notify(kept>=room?`O resfriador está cheio, com ${room} leites. Toque nele para recolher. 🥛`:`O leite vai sozinho para o resfriador, que tem ${kept} de ${room}. O próximo sai em ${formatTime(Math.max(1,(animal.milkReadyAt-Date.now())/1000))}. 🥛`,3400);
    return;
  }
  const now=Date.now(),readyAt=Number(animal.milkReadyAt)||now+milkTime(state);
  if(now<readyAt){notify(`O leite ficará pronto em ${formatTime((readyAt-now)/1000)}. 🥛`);return;}
  queueFarmAction({type:"milk",animalIndex:index,...tendingSpot(animal,index)});
}
/** Lã da ovelha, leite da cabra, cogumelos do porco e ovos da pata, que ficam no ninho. */
function queueAnimalProducts(index){
  const animal=state.animals[index],{waiting,makes}=CONFIG.animals[animal.type],machine=gathererFor(state,animal);
  if(machine&&!itemReady(animal)){
    const {name}=CONFIG.items[machine.type],capacity=roomOf(machine),{emoji}=CONFIG.products[makes.product];
    notify(gathererFull(machine)?`${name}: cheia, com ${capacity} ${emoji}. Toque nela para recolher.`
      :`A coleta já é automática! ${name}: ${machine.kept} de ${capacity} ${emoji}. O próximo sai em ${formatTime(Math.max(1,makeSeconds(animal)-(Date.now()-animal.since)/1000))}.`,3400);
    return;
  }
  if(!itemReady(animal)){
    notify(`${waiting} ${formatTime(makeSeconds(animal)-(Date.now()-animal.since)/1000)}. ${CONFIG.products[makes.product].emoji}`);
    return;
  }
  queueFarmAction({type:"collect",key:`animal:${index}`,item:animal,...tendingSpot(animal,index)});
}

function buyDairyCooler(){
  const cost=CONFIG.equipment.cooler.price;
  if(state.dairyCooler){notify("Você já possui um resfriador de leite.");return;}
  if(lockedByLevel("equipment","cooler"))return;
  if(state.coins<cost){notify("Moedas insuficientes para comprar o resfriador.");return;}
  const cell=freeItemCell("cooler");
  if(!cell){notify("Não há espaço livre para o resfriador. Compre mais terreno.",2600);return;}
  state.coins-=cost;
  state.dairyCooler={...cell,installed:true,milk:0};
  makeRoomForPlayer([state.dairyCooler]);
  renderer.selectCooler(false);
  sound.play("colocar");
  notify("Resfriador na fazenda! O leite das vacas já vai sozinho para ele. Para mudar de lugar, toque nele e em Mover. 🥛",3400);
  persist();
  setMobileView("farm");
}
/** Antes, o resfriador só funcionava depois de arrastado, sem avisar. Os que ficaram esperando passam a funcionar. */
function settleCooler(){
  const cooler=state.dairyCooler;
  if(!cooler||cooler.installed)return;
  state.dairyCooler=null;
  const cell=plotCellBlocker(Math.round(cooler.col),Math.round(cooler.row))&&freeItemCell("cooler");
  state.dairyCooler=Object.assign(cooler,cell||{},{installed:true});
  makeRoomForPlayer([cooler]);
}
/** Por que não há leite para recolher no resfriador. */
function emptyCoolerNote(){
  const next=Math.min(...state.animals.filter(animal=>animal.type==="cow"&&!isDry(animal)).map(cow=>cow.milkReadyAt));
  return Number.isFinite(next)?`O resfriador está vazio. O próximo leite chega em ${formatTime(Math.max(1,(next-Date.now())/1000))}. 🥛`
    :"O resfriador está vazio, porque nenhuma vaca está dando leite. A vaca dá leite quando tem bezerro. 🐂";
}
/** A ponte já tem lugar certo: a tela vai até o lago para mostrar como ficou. */
function buyBridge(){
  const {name,price}=CONFIG.equipment.bridge;
  if(state.bridge||lockedByLevel("equipment","bridge"))return;
  if(state.coins<price){notify(`Faltam ${price-state.coins} moedas para comprar: ${name}.`);return;}
  state.coins-=price;
  state.bridge=true;
  sound.play("colocar");
  persist();
  setMobileView("farm");
  renderer.resize();
  renderer.showLake();
  notify("A ponte já está no lago! 🌉",2600);
}
function transferReadyMilk(){
  const cooler=state.dairyCooler;if(!cooler?.installed)return;
  const now=Date.now(),capacity=roomOf(cooler),current=Math.min(capacity,Math.max(0,Number(cooler.milk)||0));
  if(current>=capacity){for(const animal of state.animals){if(animal.type==="cow")animal.milkReadyAt=now+milkTime(state);}return;}
  let total=0;
  for(const animal of state.animals){if(animal.type!=="cow")continue;const amount=milkWaiting(animal,milkTime(state),now);total+=amount;animal.milkReadyAt+=amount*milkTime(state);}
  let stored=Math.min(total,capacity-current);
  // Com ração no cocho, cada leite vem em dobro, até encher o resfriador.
  stored+=feedCows(state,Math.min(stored,capacity-current-stored));
  if(stored>0){cooler.milk=current+stored;if(cooler.milk>=capacity){for(const animal of state.animals){if(animal.type==="cow")animal.milkReadyAt=now+milkTime(state);}}saveGame(state);}
}
/** As máquinas de coleta trabalham sozinhas, como o resfriador. */
function followGatherers(){if(runGatherers(state))saveGame(state);}
function collectGatherer(item){
  followGatherers();
  const {product}=CONFIG.animals[CONFIG.items[item.type].gathers].makes,{name,plural,emoji}=CONFIG.products[product],amount=emptyGatherer(state,item);
  if(!amount)return;
  // O que não cabia esperava nos animais: já vai entrando.
  followGatherers();
  did("collect",product,amount);
  sound.play("recolher");
  if(item===selectedItem)showItemLabel(item);
  notify(`+${amount} ${amount===1?name.toLowerCase():plural} no Armazém! ${emoji}`);
}
function collectCoolerMilk(){
  const cooler=state.dairyCooler;if(!cooler?.installed)return;
  transferReadyMilk();const amount=Math.max(0,Math.floor(Number(cooler.milk)||0));
  if(!amount){notify(emptyCoolerNote(),3400);return;}
  cooler.milk=0;state.inventory.milk=(state.inventory.milk||0)+amount;did("milk","milk",amount);sound.play("recolher");persist();notify(`${amount} ${amount===1?"leite recolhido":"leites recolhidos"} do resfriador! 🥛`);
}
/** Espaço livre mais perto do fazendeiro, ao lado de um objeto da fazenda. */
function cellBeside(object){
  const {left,top}=renderer.gridSize();
  const corner={col:Math.round(object.col),row:Math.round(object.row)},size=itemSize(object),around=[];
  for(let dy=-1;dy<=size;dy++)for(let dx=-1;dx<=size;dx++)if(dx<0||dy<0||dx===size||dy===size)around.push([dx,dy]);
  let best=null,bestLength=Infinity;
  for(const [dx,dy] of around){
    const cell={col:corner.col+dx,row:corner.row+dy};
    if(!insideFarm(cell.col,cell.row)||renderer.playerCellBlocked(cell.col,cell.row,left,top))continue;
    const alreadyThere=Math.round(state.player.col)===cell.col&&Math.round(state.player.row)===cell.row;
    const path=renderer.findPlayerPath(cell);
    const end=path.at(-1);
    if(!alreadyThere&&(end?.col!==cell.col||end.row!==cell.row))continue;
    if(path.length<bestLength){best=cell;bestLength=path.length;}
  }
  return best;
}
function queueCoolerCollection(){
  const cooler=state.dairyCooler;if(!cooler?.installed)return;
  transferReadyMilk();
  showCoolerBar();
  if(Math.max(0,Math.floor(Number(cooler.milk)||0))<=0){notify(emptyCoolerNote(),3400);return;}
  const destination=cellBeside(cooler);
  if(!destination){notify("Não foi possível chegar até o resfriador.");return;}
  queueFarmAction({type:"cooler",col:destination.col,row:destination.row});
}
function moveCooler(position){
  const cooler=state.dairyCooler;if(!cooler)return;
  const {cols,rows,left,top}=renderer.gridSize();const gridCol=Math.round(position.col),gridRow=Math.round(position.row),col=gridCol-left,row=gridRow-top;
  const blocked=gridCol<0||gridRow<0||gridCol>=cols||gridRow>=rows||state.plots.some(p=>p.col===col&&p.row===row)||itemOnCell(state,col,row)||renderer.playerCellBlocked(gridCol,gridRow,left,top);
  if(blocked){notify("Esse espaço está ocupado. Escolha um local livre.");return;}
  cooler.col=col;cooler.row=row;cooler.installed=true;sound.play("colocar");renderer.selectCooler(false);persist();notify("Resfriador no lugar novo! 🥛");
}
async function buyAnimal(type){
  if(lockedByLevel("animals",type))return;
  if(type==="hen"){buyHen();return;}
  // Sem boi, ela não daria leite: quem está começando precisa saber antes de pagar.
  if(type==="cow"&&state.coins>=CONFIG.animals.cow.price&&!state.animals.some(animal=>animal.type==="bull")){
    const wait=isUnlocked(state,"animals","bull")?"":`, que libera no nível ${requiredLevel("animals","bull")}`;
    if(!await ask(`Esta vaca só dá leite depois de ter um bezerro, e para isso precisa de um boi${wait}. A vaca com bezerro já chega dando leite. Comprar a vaca solteira mesmo assim?`,"Comprar"))return;
  }
  const {name,one,emoji,price,makes,unique}=CONFIG.animals[type];
  if(unique&&state[type])return;
  if(state.coins<price){notify(`Faltam ${price-state.coins} moedas para comprar ${one}.`);return;}
  if(unique){
    state[type]={col:state.player.col+.55,row:state.player.row-.55};
  }else if(type==="cowcalf"){
    if(!addCowWithCalf(state,renderer.gridSize(),{milkTime:milkTime(state)})){notify("Não há espaço livre para a vaca e o bezerro. Compre mais terreno.",2600);return;}
    state.cowsSpaced=true;
  }else{
    const cell=findAnimalCell(state,renderer.gridSize());
    if(!cell){notify(`Não há espaço livre para mais ${one}. Compre mais terreno.`);return;}
    state.cowsSpaced=true;
    // Os que produzem chegam com o primeiro produto pronto.
    state.animals.push({type,...cell,...(makes?{since:Date.now()-makes.seconds*1000}:type==="cow"?{milkReadyAt:Date.now()+milkTime(state),milkUntil:0}:{})});
  }
  state.coins-=price;
  sound.animal(type==="cowcalf"?"cow":type);
  notify(type==="dog"?"O cachorro já está passeando pela fazenda! 🐶":type==="cat"?"O gato já está passeando pela fazenda! 🐱":type==="bull"?"Boi na fazenda! Arraste para o lado de uma vaca. 🐂":type==="horse"?"Cavalo na fazenda! Agora os vizinhos pagam mais nos pedidos. 🐴":type==="duck"?(isNight()?"Pata na fazenda! De manhã ela vai nadar no lago. 🦆":"Pata na fazenda! Ela já vai nadar no lago. 🦆"):type==="drake"?(state.animals.some(animal=>animal.type==="duck")?"Pato macho na fazenda! Logo uma pata tem patinhos. 🐥":"Pato macho na fazenda! Com uma pata, eles têm patinhos. 🐥"):type==="cowcalf"?`Vaca e bezerro na fazenda! O primeiro leite sai em ${formatTime(milkTime(state)/1000)}. 🥛`:type==="cow"?"Vaca na fazenda! Ela dá leite depois de ter um bezerro com o boi. 🐄":`${name} na fazenda! ${emoji}`,["bull","horse","cow","cowcalf","duck","drake"].includes(type)?3400:1900);
  persist();
}
/** A galinha vai para o galinheiro indicado ou para o que tem mais lugar. */
function buyHen(coop=null){
  if(lockedByLevel("animals","hen"))return;
  const {price,emoji}=CONFIG.animals.hen,coops=state.items.filter(isCoop);
  if(!coops.length){notify("Primeiro coloque um galinheiro na fazenda. 🐔");return;}
  const home=coop||coops.sort((a,b)=>freePerches(b)-freePerches(a))[0];
  if(!freePerches(home)){notify(`Cabem ${CONFIG.items.coop.hens} galinhas em cada galinheiro. Compre outro para ter mais.`,2600);return;}
  if(state.coins<price){notify(`Faltam ${price-state.coins} moedas para comprar uma galinha.`);return;}
  state.coins-=price;
  addHens(home,1);
  sound.animal("hen");
  persist();
  notify(`Galinha no galinheiro! ${emoji} ${hensIn(home)} de ${CONFIG.items.coop.hens}.`);
}
/** Uma fábrica salva quando ocupava um espaço só muda de lugar se não couber mais. */
function settleFactories(){
  for(const item of state.items.filter(item=>isFactory(item)&&!isBuilding(item))){
    if(!itemSpotBlocker(item.type,item.col,item.row,{item}))continue;
    const cell=freeItemCell(item.type);
    if(cell){Object.assign(item,cell);continue;}
    state.items.splice(state.items.indexOf(item),1);
    state.itemStock[item.type]=(state.itemStock[item.type]||0)+1;
  }
}
/** Quem fechou o jogo pescando volta na beirada do terreno. */
function settlePlayer(){
  if(insideFarm(Math.round(state.player.col),Math.round(state.player.row)))return;
  state.player={...renderer.dryPlayer(),row:Math.round(state.player.row)};
}
/** Animais salvos fora do terreno ou em cima de algo vão para um espaço livre. */
function settleAnimals(){
  const grid=renderer.gridSize();
  if(!state.cowsSpaced){
    // As vacas antigas nasciam coladas. As que nunca saíram do lugar são espalhadas, uma única vez.
    state.animals.forEach((animal,index)=>{
      if(index>0&&animal.type==="cow"&&animal.col===5+index%2&&animal.row===4+Math.floor(index/2))Object.assign(animal,findAnimalCell(state,grid,animal));
    });
    state.cowsSpaced=true;
  }
  for(const animal of state.animals){
    if(animalCellFree(state,grid,Math.round(animal.col),Math.round(animal.row),animal))continue;
    Object.assign(animal,findAnimalCell(state,grid,animal));
  }
}
/* Cercas: comprar, instalar uma depois da outra e a porteira. Estilos em src/game/fences.js. */
const FENCE_PACK=5;
const fenceBar=document.querySelector("#fenceBar"),fenceBuyBtn=document.querySelector("#fenceBuyBtn"),fenceUndoBtn=document.querySelector("#fenceUndoBtn");
let placedFences=[];      // o que cada toque mudou, para desfazer: {fence, replaced}
/** `order` é o estilo e a quantidade, como "mesh:5". */
function buyFences(order){
  const [style,quantity]=order.split(":"),{name,price}=CONFIG.fences[style];
  const amount=Math.max(1,Math.min(10,Number(quantity)||1)),cost=amount*price;
  if(state.coins<cost){notify(`Faltam ${cost-state.coins} moedas para comprar: ${name}.`);return;}
  state.coins-=cost;
  addStock(state,style,amount);
  persist();
  showFenceBar();
  notify(`${name}: ${amount} ${amount===1?"peça comprada":"peças compradas"}. Você tem ${styleStock(state,style)}.`);
}
function showFenceBar(){
  fenceBar.hidden=!state.fenceMode;
  if(!state.fenceMode)return;
  const gate=!!CONFIG.items[state.fenceKind]?.edge,{name,price}=CONFIG.fences[state.fenceKind]||CONFIG.items[state.fenceKind];
  const stock=gate?state.itemStock[state.fenceKind]||0:styleStock(state,state.fenceKind);
  document.querySelector("#fenceBarLabel").textContent=gate?`${name}: toque na cerca ou na borda do lugar`
    :stock?`${name}: toque nas bordas · ${stock===1?"resta 1":`restam ${stock}`}`:`${name}: acabaram as peças`;
  fenceUndoBtn.hidden=fenceBuyBtn.hidden=gate;
  document.querySelector("#fenceDoneBtn").textContent=gate?"✕ Cancelar":"✓ Pronto";
  fenceUndoBtn.disabled=!placedFences.length;
  fenceBuyBtn.disabled=state.coins<price*FENCE_PACK;
  fenceBuyBtn.innerHTML=`+${FENCE_PACK} · ${COIN} ${price*FENCE_PACK}`;
  fenceBuyBtn.setAttribute("aria-label",`Comprar mais ${FENCE_PACK} por ${price*FENCE_PACK} moedas`);
}
/** `kind` é o estilo da cerca ou o item da porteira ("gate" ou "meshgate"). */
function startFences(kind){
  if(!CONFIG.items[kind]?.edge&&!styleStock(state,kind)){notify("Compre cercas primeiro.");return;}
  finishPlotMode();
  finishGroup();
  cancelItemPlacement();
  closeSeedPicker();
  hideAnimalActions();
  hideItemActions();
  hideFenceActions();
  state.fenceMode=true;state.fenceKind=kind;
  placedFences=[];
  setMobileView("farm");
  hint.hidden=true;
  showFenceBar();
  persist();
  renderer.resize();
  renderer.frameLand(fenceBar.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-6);
}
function finishFences(){
  if(!state.fenceMode)return;
  state.fenceMode=false;
  placedFences=[];
  showFenceBar();
  hint.hidden=false;
  hint.textContent="Toque em um canteiro para plantar 🌱";
  hint.classList.remove("fence-active");
  persist();
  if(renderer.canvas.offsetParent)renderer.resetCamera();
}
/** O que sai da fazenda volta para a Loja. */
function restock(piece){
  if(isGate(piece))state.itemStock[gateItem(piece)]=(state.itemStock[gateItem(piece)]||0)+1;else addStock(state,styleOf(piece),1);
}
function placeFence(col,row,side){
  if(!state.fenceMode)return;
  const kind=state.fenceKind,edge={col,row,side},index=state.fences.findIndex(f=>edgeKey(f)===edgeKey(edge)),existing=state.fences[index];
  if(CONFIG.items[kind]?.edge){
    const {name}=CONFIG.items[kind];
    if(isGate(existing)&&gateItem(existing)===kind){notify(`${name}: já existe nesse lado.`);return;}
    // Entra no lugar da peça que está ali, que volta para o estoque. A porteira fica com o jeito dela.
    const {item:_,...place}=existing||edge;
    const gate=styled({...place,kind:"gate",...(kind!=="gate"&&{item:kind})},renderer.gateStyleAt(edge,null,kind));
    if(existing){state.fences.splice(index,1,gate);restock(existing);}
    else state.fences.push(gate);
    state.itemStock[kind]--;
    sound.play("colocar");
    finishFences();
    notify(existing?`${name} no lugar! A peça que estava ali voltou para a Loja.`:`${name} no lugar! Abre quando você chega perto.`);
    return;
  }
  if(isGate(existing)&&gateItem(existing)!=="gate"){notify(`${CONFIG.items[gateItem(existing)].name}: já existe nesse lado.`);return;}
  if(existing&&styleOf(existing)===kind){notify(isGate(existing)?"Já existe uma porteira nesse lado.":"Já existe uma cerca nesse lado. Escolha outro.");return;}
  if(!isGate(existing)&&!styleStock(state,kind)){notify(`Acabaram as peças. Toque em +${FENCE_PACK} para comprar mais.`);return;}
  // Sobre outro estilo, a cerca é trocada; a porteira só muda de jeito, sem gastar peça.
  const fence=existing?styled(existing,kind):styled(edge,kind);
  if(existing)state.fences.splice(index,1,fence);else state.fences.push(fence);
  if(!isGate(fence)){addStock(state,kind,-1);if(existing)restock(existing);}
  placedFences.push({fence,replaced:existing});
  sound.play("colocar");
  persist();
  showFenceBar();
  if(existing)notify(isGate(fence)?"A porteira agora combina com a cerca.":"Cerca trocada! A outra voltou para o estoque.");
}
function undoFence(){
  const {fence,replaced}=placedFences.pop()||{},index=state.fences.indexOf(fence);
  if(index>=0){
    if(replaced)state.fences.splice(index,1,replaced);else state.fences.splice(index,1);
    if(!isGate(fence)){restock(fence);if(replaced)addStock(state,styleOf(replaced),-1);}
    persist();
  }
  showFenceBar();
}
fenceBuyBtn.addEventListener("click",()=>buyFences(`${state.fenceKind}:${FENCE_PACK}`));
fenceUndoBtn.addEventListener("click",undoFence);
document.querySelector("#fenceDoneBtn").addEventListener("click",finishFences);
function storeSelectedFence(){
  const [piece]=selectedFenceIndex===null?[]:state.fences.splice(selectedFenceIndex,1);
  hideFenceActions();
  if(!piece)return;
  restock(piece);
  persist();
  notify(`${isGate(piece)?CONFIG.items[gateItem(piece)].name:"Cerca"}: de volta na Loja.`);
}
function finishFenceMove(fence){
  // No lugar de outra peça, a que estava ali volta para a Loja.
  const under=state.fences.find(other=>other!==fence&&edgeKey(other)===edgeKey(fence));
  const moved=isGate(fence)?styled(fence,renderer.gateStyleAt(fence,fence)):fence;
  state.fences.splice(state.fences.indexOf(fence),1,moved);
  if(under){state.fences.splice(state.fences.indexOf(under),1);restock(under);}
  hideFenceActions();
  sound.play("colocar");
  hint.classList.remove("fence-active");
  hint.textContent="Toque na cerca para mudar de lugar novamente.";
  persist();
  const name=isGate(moved)?CONFIG.items[gateItem(moved)].name:"Cerca";
  notify(under?`${name} no lugar novo! A peça que estava ali voltou para a Loja.`:`${name} no lugar novo!`);
}
let selectedFenceIndex=null;
const fenceActions=document.querySelector("#fenceActions");
function showFenceActions(index){
  selectedFenceIndex=index;
  renderer.selectFence(index);
  fenceActions.dataset.mode="selected";
  document.querySelector(".fence-selected-label").textContent=isGate(state.fences[index])?CONFIG.items[gateItem(state.fences[index])].name:fenceLook(state.fences[index]).name;
  fenceActions.hidden=false;
}
function hideFenceActions(){
  fenceActions.hidden=true;
  selectedFenceIndex=null;
  renderer.selectFence(null);
  renderer.armFenceMove(null);
}
function moveSelectedFence(){
  if(selectedFenceIndex===null)return;
  const index=selectedFenceIndex;
  fenceActions.hidden=true;
  renderer.armFenceMove(index);
  hint.textContent="MUDANDO CERCA: arraste pelo terreno. A prévia acompanha seu dedo e muda de lado automaticamente. Solte para confirmar.";
  hint.classList.add("fence-active");
  notify("Arraste a cerca pelo terreno e solte no novo local.");
}
const actionQueue=[];
 let activeFarmAction=null;
 const queuedFarmKeys=new Set();
 function farmActionKey(action){return action.type==="milk"?"cow:"+action.animalIndex:action.type==="cooler"||action.type==="shoo"||action.type==="fish"?action.type:action.type==="pet"?"pet:"+action.pet:action.type==="collect"||action.type==="build"||action.type==="drive"||action.type==="find"?action.key:action.col+":"+action.row;}
 const stillOnFarm=thing=>state.items.includes(thing)||state.animals.includes(thing);
 const catalog=thing=>CONFIG.items[thing.type]||CONFIG.animals[thing.type];
 const isPlotAction=action=>action.type==="plant"||action.type==="harvest"||action.type==="clear";
 function animateFarmAction(action){
   if(action.type==="shoo"){renderer.dangers.shoo();renderer.greet();finishFarmAction();return;}
   if(action.type==="fish"){startFishing();return;}
   if(action.type==="pet"){renderer.strokePet(action.pet);return;}
   if(action.type==="drive"){startDrive(action);return;}
   const move=action.type==="plant"?"planting":action.type==="milk"||action.type==="cooler"?"milking":"harvesting";
   const target=action.item||state.animals[action.animalIndex],index=state.animals.indexOf(target);
   renderer.playPlantingAnimation(move,index===-1?target:renderer.strolls.stopOf(target,index));
 }
 /** Tira o leite pronto da vaca, com a ajuda do cocho, e guarda no Armazém. */
 function takeMilk(cow,now){
   const amount=milkWaiting(cow,milkTime(state),now),extra=feedCows(state,amount),total=amount+extra;
   state.inventory.milk=(state.inventory.milk||0)+total;
   cow.milkReadyAt+=amount*milkTime(state);
   did("milk","milk",total);
   return {total,extra};
 }
 /** Recolhe o que um animal, uma árvore ou um item tem pronto, com a ajuda do silo. Devolve quanto veio. */
 function gatherFrom(thing){
   const taken=takeProducts(state,thing);
   if(!taken)return 0;
   const {product}=catalog(thing).makes,amount=taken+(state.animals.includes(thing)?eatFromSilo(state,product,taken):0);
   state.inventory[product]+=amount-taken;
   did("collect",product,amount);
   return amount;
 }
 /** Identifica um plantio, para um amigo poder colher por aqui. `plantedAt` não serve: a chuva o muda. */
 function plantId(){return Math.random().toString(36).slice(2,10);}
 /** Planta uma semente. Sem estoque, ela é comprada na hora: devolve se foi o caso. */
 function sowPlot(plot,seed){
   const crop=CONFIG.crops[seed],bought=(state.seeds[seed]||0)<=0&&buySeed(state,{...crop,key:seed},1);
   state.seeds[seed]--;clearPlot(plot);plot.crop=seed;plot.plantedAt=Date.now();plot.id=plantId();
   sowGolden(state,plot);
   if(reaches(state,"well",plot.col,plot.row))plot.seconds=Math.ceil(crop.seconds*CONFIG.items.well.growth);
   did("plant",seed);
   guide.did("plant");
   return bought;
 }
 /** Guarda a colheita no Armazém. Devolve quantas vieram: com o espantalho, às vezes duas. */
 function reapPlot(plot){
   const amount=reaches(state,"scarecrow",plot.col,plot.row)&&Math.random()<CONFIG.items.scarecrow.bonusHarvest?2:1;
   const key=harvestKey(plot);
   state.inventory[key]=(state.inventory[key]||0)+amount;
   addXp(state,CONFIG.crops[plot.crop].xp);
   did("harvest",plot.crop,amount);
   clearPlot(plot);
   guide.did("harvest");
   return amount;
 }
 function finishFarmAction(){
   const action=activeFarmAction;if(!action)return;
       if(action.type==="fish"){
      // Os peixes já foram para o Armazém, um a um.
    }else if(action.type==="pet"){
      // O carinho já foi feito.
    }else if(action.type==="find"){
      const found=takeFind(state,action.spot);
      if(found){
        did("collect",found.product);
        sound.play("recolher");
        notify(`+1 ${CONFIG.products[found.product].name.toLowerCase()} no Armazém! 🍄 +${found.xp} XP`);
      }
    }else if(action.type==="cooler"){
      collectCoolerMilk();
    }else if(action.type==="build"){
      if(action.model)buildHouse(action.item,action.model);else buildStage(action.item);
    }else if(action.type==="collect"&&isStall(action.item)){
      if(state.items.includes(action.item))collectStall(action.item);
    }else if(action.type==="collect"&&isGatherer(action.item)){
      if(state.items.includes(action.item))collectGatherer(action.item);
    }else if(action.type==="collect"&&isFactory(action.item)){
      if(state.items.includes(action.item))collectFactory(action.item);
    }else if(action.type==="collect"&&isGreenhouse(action.item)){
      if(state.items.includes(action.item))reapGreenhouse(action.item);
    }else if(action.type==="collect"){
      const amount=stillOnFarm(action.item)?gatherFrom(action.item):0;
      if(amount){
        const {makes}=catalog(action.item),product=CONFIG.products[makes.product],xp=amount*(makes.xp||0);
        if(xp)addXp(state,xp);
        sound.play(isTree(action.item)?"colher":"recolher");
        if(action.item===selectedItem)showItemLabel(selectedItem);
        notify(`+${amount} ${amount===1?product.name.toLowerCase():product.plural} no Armazém! ${product.emoji}${xp?` +${xp} XP`:""}`);
      }
    }else if(action.type==="milk"){
      const animal=state.animals[action.animalIndex];
      if(animal?.type==="cow"){
        const now=Date.now();
        if(animalReady(animal,now)){
          const {total,extra}=takeMilk(animal,now);
          sound.play("recolher");
          notify(total+" "+(total===1?"leite recolhido":"leites recolhidos")+"! 🥛"+(extra?` (+${extra} pela ração)`:""));
        }
      }
    }else if(action.type==="drive"){
      tellDrive(action);
    }else{
      const plot=state.plots.find(p=>p.col===action.col&&p.row===action.row);
      if(plot&&action.type==="plant"&&!plot.crop&&seedSupply(action.seed)>0){
        const crop=CONFIG.crops[action.seed],bought=sowPlot(plot,action.seed);
        sound.play("plantar");
        notify(`${crop.name} plantado! ${bought?`−${crop.price} 🪙`:"🌱"}`);
      }else if(plot&&action.type==="harvest"&&plotReady(plot)){
        const crop=CONFIG.crops[plot.crop],golden=plot.golden&&harvestGood(plot),amount=reapPlot(plot);
        sound.play(golden?"presente":"colher");
        notify(golden?`✨ ${golden.name}${amount>1?" em dobro":""}! Vale ${golden.sell*amount} moedas no Armazém. +${crop.xp} XP.`:amount>1?`${crop.emoji} Colheita em dobro! O espantalho ajudou. +${crop.xp} XP.`:`Colheita realizada! ${crop.name} armazenado +${crop.xp} XP.`);
      }else if(plot&&action.type==="clear"&&plotWithered(plot)){
        clearPlot(plot);
        sound.play("plantar",{volume:.7});
        if(!witheredPlots(state).length)notify("Canteiros limpos! Já dá para plantar de novo. 🌱",2600);
      }
    }
    queuedFarmKeys.delete(farmActionKey(action));activeFarmAction=null;persist();processFarmQueue();
    if(!activeFarmAction&&!actionQueue.length)renderer.pace=1;
    showQueuedPlots();
 }
 /** Quantas sementes dá para plantar agora, somando o estoque e o que as moedas compram. */
 function seedSupply(key){return supplyOf(state,key);}
 function pendingPlants(key){return [activeFarmAction,...actionQueue].filter(action=>action?.type==="plant"&&action.seed===key).length;}
 function showQueuedPlots(){
   renderer.queuedPlots=new Map([activeFarmAction,...actionQueue]
     .filter(action=>action&&isPlotAction(action))
     .map(action=>[farmActionKey(action),action.seed||null]));
   renderer.draw();
 }
 function processFarmQueue(){
   if(activeFarmAction||renderer.playerMove||renderer.playerActionFrame||!actionQueue.length)return;
   const action=actionQueue.shift();
        const animal=action.type==="milk"?state.animals[action.animalIndex]:null;
        const plot=!isPlotAction(action)?null:state.plots.find(p=>p.col===action.col&&p.row===action.row);
        if(action.type==="shoo"){
          if(!renderer.dangers.threats.length){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
        }else if(action.type==="fish"){
          if(!lakeTrip){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
        }else if(action.type==="pet"){
          if(!state[action.pet]){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
          Object.assign(action,besidePet(action.pet));
        }else if(action.type==="find"){
          if(!findThere(state,action.spot)){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
        }else if(action.type==="cooler"){
          if(!state.dairyCooler?.installed||Math.max(0,Number(state.dairyCooler.milk)||0)<=0){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
        }else if(action.type==="collect"){
          if(!stillOnFarm(action.item)||!itemReady(action.item)){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
          // O animal pode ter mudado de lugar enquanto esperava a vez.
          if(state.animals.includes(action.item))Object.assign(action,tendingSpot(action.item,state.animals.indexOf(action.item)));
        }else if(action.type==="build"){
          if(!stillOnFarm(action.item)||!(action.model?canReform(state,action.item,action.model):canDeliver(state,action.item))){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
          // A obra pode ter mudado de lugar enquanto esperava a vez.
          Object.assign(action,cellBeside(action.item));
        }else if(action.type==="drive"){
          if(!stillOnFarm(action.item)||!machinePlots(action.item).length){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
          Object.assign(action,cellBeside(action.item));
        }else if(action.type==="milk"){
          if(!animal||animal.type!=="cow"||!animalReady(animal)){queuedFarmKeys.delete(farmActionKey(action));notify("O leite dessa vaca ainda não está pronto.");processFarmQueue();return;}
          Object.assign(action,tendingSpot(animal,action.animalIndex));
        }else{
          if(!plot){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
          if(action.type==="plant"&&(plot.crop||seedSupply(action.seed)<=0)){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
          if(action.type==="clear"&&!plotWithered(plot)){queuedFarmKeys.delete(farmActionKey(action));processFarmQueue();return;}
          if(action.type==="harvest"&&!plotReady(plot)){queuedFarmKeys.delete(farmActionKey(action));notify("Uma colheita da fila ainda não está pronta.");processFarmQueue();return;}
        }
        activeFarmAction=action;
        const alreadyThere=action.type==="fish"?Math.hypot(state.player.col-action.col,state.player.row-action.row)<.05:(Math.round(state.player.col)===action.col&&Math.round(state.player.row)===action.row)||renderer.playerReached(action);
        const path=renderer.findPlayerPath({col:action.col,row:action.row});
        if(!alreadyThere&&!path.length){
          queuedFarmKeys.delete(farmActionKey(action));activeFarmAction=null;
          // Sem caminho até ele, o carinho vai de longe.
          if(action.type==="pet"){renderer[action.pet].pet();processFarmQueue();return;}
          notify(action.type==="shoo"||action.type==="fish"||action.type==="find"?"Não há caminho livre até lá.":action.type==="milk"?"Não foi possível chegar até essa vaca.":action.type==="cooler"?"Não foi possível chegar até o resfriador.":action.type==="collect"||action.type==="build"||action.type==="drive"?`Não foi possível chegar até ${catalog(action.item).name}.`:"Não foi possível chegar a um dos canteiros; seguindo para o próximo.");processFarmQueue();return;
        }
        const destination=path.length?path[path.length-1]:{col:action.col,row:action.row};
        if(alreadyThere){animateFarmAction(action);return;}
   renderer.movePlayerTo(destination.col,destination.row);
   if(!renderer.playerMove){queuedFarmKeys.delete(farmActionKey(action));activeFarmAction=null;processFarmQueue();}
 }
 function queueFarmAction(action){
   const key=farmActionKey(action);if(queuedFarmKeys.has(key))return;
   queuedFarmKeys.add(key);
   // Espantar um bicho e fazer carinho passam na frente das outras tarefas.
   if(action.type==="shoo"||action.type==="pet")actionQueue.unshift(action);else actionQueue.push(action);
   // Com mais de uma tarefa, o fazendeiro aperta o passo.
   if(activeFarmAction||actionQueue.length>1||action.type==="shoo")renderer.pace=.4;
   processFarmQueue();
   showQueuedPlots();
 }
 function performPlotAction(col,row){
   const plot=state.plots.find(p=>p.col===col&&p.row===row);
   if(!plot){notify("Esse espaço ainda não é um canteiro.");return;}
   if(!plot.crop){
     if(queuedFarmKeys.has(`${col}:${row}`))return;
     if(!armedSeed){openSeedPicker({col,row});return;}
     plantSeed(plot);
   }else if(plotWithered(plot)){
     if(!queuedFarmKeys.has(`${col}:${row}`))showWitherBar();
   }else{
     if(!plotReady(plot)){notify(`${looksGolden(plot)?`✨ ${harvestGood(plot).name}`:CONFIG.crops[plot.crop].name}: pronto em ${formatTime((plotSeconds(plot)-plotAge(plot))/(isWatering()?CONFIG.weather.rainGrowth:1))}${isWatering()?", se a chuva continuar. 🌧️":"."}`);return;}
     queueFarmAction({type:"harvest",col,row});
   }
 }

/* Plantio direto na fazenda: tocar em um canteiro vazio abre as sementes ali mesmo. */
let armedSeed=null;       // semente em uso enquanto a escolha está aberta
let pickerTarget=null;    // canteiro que abriu a escolha
let sowingMachine=null;   // plantadeira que abriu a escolha
let sowStep=null;         // dela: "where" (onde plantar?), "all" (terreno todo) ou "parts" (por partes)
const seedPickerElement=document.querySelector("#seedPicker");
const seedPicker=createSeedPicker(seedPickerElement,CONFIG.crops,{
  onPick(key){
    if(sowStep==="parts"){chooseSowSeed(key);return;}
    if(sowingMachine){sowWithMachine(sowingMachine,key);return;}
    const target=pickerTarget&&state.plots.find(plot=>plot.col===pickerTarget.col&&plot.row===pickerTarget.row);
    armSeed(key);
    if(target&&!target.crop)plantSeed(target);
  },
  onDragStart(key){if(sowStep==="parts")chooseSowSeed(key);else armSeed(key);seedDragPoint=null;seedDrag={};},
  onDragOver(x,y){
    const rect=renderer.canvas.getBoundingClientRect(),point={x:x-rect.left,y:y-rect.top};
    // Enquanto o dedo está sobre a escolha, os canteiros atrás dela não contam.
    if(y>=seedPickerElement.getBoundingClientRect().top){seedDragPoint=null;return;}
    renderer.sweep(seedDragPoint||point,point,sowStep==="parts"?"sow":"plant");
    seedDragPoint=point;
  },
  onClose:()=>closeSeedPicker()
});
let seedDragPoint=null,seedDrag=null;
function updateSeedPicker(){
  const plots=sowingMachine?machinePlots(sowingMachine).length:0,crop=CONFIG.crops[armedSeed];
  const ask=!sowingMachine?null:sowStep==="where"?"Onde você quer plantar?":sowStep==="all"?`O que plantar em ${plotCount(plots)}?`:crop?`${crop.emoji} Passe o dedo nos canteiros`:"Escolha uma semente para marcar";
  seedPicker.update(state,armedSeed,ask);
  seedPickerElement.querySelector("[data-sow=all] small").textContent=`${plotCount(plots)} ${plots===1?"vazio":"vazios"}, uma semente`;
  const {sowPlan}=renderer;
  if(!sowPlan)return;
  sowPlan.keep(plotSowable);
  seedPicker.showPlan(sowTally(state,sowPlan.seeds.values()),sowPlan.strokes.length>0);
}
function openSeedPicker(target){
  finishPlotMode();
  cancelItemPlacement();
  hideItemActions();
  hideAnimalActions();
  endSowing();
  pickerTarget=target;
  hint.hidden=true;
  updateSeedPicker();
  seedPicker.show();
  if(!target)return;
  seedPicker.reveal(selected);
  renderer.selectedPlotIndex=state.plots.findIndex(plot=>plot.col===target.col&&plot.row===target.row);
  const limit=seedPickerElement.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-8;
  renderer.revealPlot(target,limit);
}
function closeSeedPicker(){
  armedSeed=null;pickerTarget=null;endSowing();
  seedPicker.hide();
  hint.hidden=false;
  renderer.selectedPlotIndex=null;renderer.draw();
}
function armSeed(key){
  armedSeed=key;selected=key;state.selectedSeed=key;
  openSeedPicker(null);
  renderer.selectedPlotIndex=null;
}
function endSowing(){sowingMachine=sowStep=renderer.sowPlan=null;seedPicker.setStep(null);}
let lastSupplyWarning=0;
/** Passar o dedo por vários canteiros não repete o aviso. */
function warnSupply(text){
  if(Date.now()-lastSupplyWarning>1500)notify(text);
  lastSupplyWarning=Date.now();
}
function warnNoSeed(seed){
  const {name,trader}=CONFIG.crops[seed];
  warnSupply(trader?`Acabaram as sementes de ${name.toLowerCase()}. O vendedor viajante traz mais.`:`Faltam moedas para mais ${name.toLowerCase()}. Venda no Armazém.`);
}
function plantSeed(plot){
  if(plot.crop||!armedSeed||queuedFarmKeys.has(`${plot.col}:${plot.row}`))return;
  if(seedSupply(armedSeed)<=pendingPlants(armedSeed)){
    warnNoSeed(armedSeed);
    return;
  }
  queueFarmAction({type:"plant",col:plot.col,row:plot.row,seed:armedSeed});
}

/* Plantas murchas: tocar em uma abre a escolha entre reviver e limpar, que vale para todas.
   As regras estão em src/systems/wither.js. */
const witherBar=document.querySelector("#witherBar"),reviveBtn=document.querySelector("#reviveBtn");
const {formulaPrice}=CONFIG.withering;
const plantCount=amount=>amount===1?"1 planta":`${amount} plantas`;
function updateWitherBar(){
  if(witherBar.hidden)return;
  const amount=witheredPlots(state).length;
  if(!amount){hideWitherBar();return;}
  document.querySelector("#witherLabel").textContent=`🥀 ${plantCount(amount)} ${amount===1?"murchou":"murcharam"}`;
  const label=state.formulas?`Usar fórmula (${state.formulas})`:`Reviver · 🪙 ${formulaPrice}`;
  if(reviveBtn.dataset.label!==label){reviveBtn.dataset.label=label;setCoinText(reviveBtn,label);}
}
function showWitherBar(){
  closeSeedPicker();
  hideAnimalActions();
  hideItemActions();
  witherBar.hidden=false;
  hint.hidden=true;
  updateWitherBar();
}
function hideWitherBar(){
  if(witherBar.hidden)return;
  witherBar.hidden=true;
  hint.hidden=false;
}
document.addEventListener("pointerdown",event=>{if(!witherBar.contains(event.target)&&!event.target.closest?.("dialog"))hideWitherBar();});
document.querySelector("#witherCloseBtn").addEventListener("click",hideWitherBar);
function payFormula(){
  if(buyFormula(state))return true;
  notify(`Faltam ${formulaPrice-state.coins} moedas para a Fórmula Reviver. Limpar os canteiros é grátis.`,3400);
  return false;
}
function buyFormulaInShop(){
  if(!payFormula())return;
  persist();
  notify("Fórmula Reviver guardada! Use quando a plantação murchar. 🧪",2600);
}
function useFormula(){
  const amount=revivePlots(state);
  if(!amount)return;
  hideWitherBar();
  sound.play("pronto");
  persist();
  setMobileView("farm");
  notify(`${plantCount(amount)} de volta! Colha em até 1 dia. 🧪`,3400);
}
reviveBtn.addEventListener("click",async()=>{
  if(!state.formulas){
    if(state.coins<formulaPrice){payFormula();return;}
    const amount=witheredPlots(state).length;
    if(!await ask(`Comprar uma Fórmula Reviver por ${formulaPrice} moedas e recuperar ${plantCount(amount)}? No Armazém, essa colheita vale ${witheredWorth(state)} moedas.`,"Reviver"))return;
    // A pergunta não para o jogo: pode não haver mais o que reviver.
    if(!witheredPlots(state).length||!payFormula())return;
  }
  useFormula();
});
document.querySelector("#clearWitheredBtn").addEventListener("click",async()=>{
  const amount=witheredPlots(state).length;
  if(!await ask(`Limpar ${amount===1?"o canteiro":`os ${amount} canteiros`} para plantar de novo? É grátis, mas depois não dá mais para reviver ${amount===1?"essa planta":"essas plantas"}.`,"Limpar"))return;
  hideWitherBar();
  // Do mais perto para o mais longe, sempre a partir do último.
  const left=witheredPlots(state);
  for(let here=state.player;left.length;){
    const far=plot=>Math.abs(plot.col-here.col)+Math.abs(plot.row-here.row);
    here=left.reduce((best,plot)=>far(plot)<far(best)?plot:best);
    left.splice(left.indexOf(here),1);
    queueFarmAction({type:"clear",col:here.col,row:here.row});
  }
});
let witherNews=null;           // quantas murcharam desde o último aviso (null: o jogo acabou de abrir)
const wiltWarned=new WeakSet(); // plantas amareladas que já tiveram o aviso
/** Murcha o que passou do prazo e avisa, também do que está perto dele. */
function followWithering(){
  if(!weatherSettled||friendsPanel.waiting)return;
  const amount=witherPlots(state,guide.active);
  if(amount)persist();
  witherNews=(witherNews??witheredPlots(state).length-amount)+amount;
  updateWitherBar();
  if(!opened||visitView.open||document.querySelector(WINDOW_OPEN))return;
  if(witherNews){
    notify(`${plantCount(witherNews)} ${witherNews===1?"murchou":"murcharam"} esperando a colheita. Toque em uma para reviver ou limpar. 🥀`,5200);
    witherNews=0;
    return;
  }
  if(guide.active)return;
  const wilting=state.plots.filter(isWilting),fresh=wilting.filter(plot=>!wiltWarned.has(plot));
  if(!fresh.length)return;
  wilting.forEach(plot=>wiltWarned.add(plot));
  notify(`${plantCount(wilting.length)} ${wilting.length===1?"vai":"vão"} murchar em ${formatTime(Math.max(1,Math.min(...wilting.map(plot=>witherLeft(plot)))))}. Colha logo! 🍂`,5200);
}

const moreMenu=createMoreMenu();
document.querySelector("#addTestCoinsBtn").addEventListener("click",()=>{
  state.coins+=1000000;
  persist();
  notify("1.000.000 de moedas adicionadas! 🪙");
});
document.querySelector("#addTestLevelsBtn").addEventListener("click",()=>{
  for(let i=0;i<5;i++)addXp(state,xpToNext(state.level)-state.xp);
  persist();
});
document.querySelectorAll("[data-test-danger]").forEach(button=>button.addEventListener("click",()=>{
  const kind=button.dataset.testDanger;
  if(renderer.dangers.visit){notify("Espere a visita de agora terminar.");return;}
  if(kind==="crow"&&isNight()){notify("De noite os corvos dormem. Escolha Dia em Mais, Clima.",2600);return;}
  if(!renderer.dangers.canSend(state,kind)){
    notify({crow:"Plante milho, trigo ou girassol primeiro.",mouse:"Plante cenoura ou batata primeiro.",wolf:"Primeiro ponha um galinheiro com galinhas que não estejam assustadas."}[kind],2600);
    return;
  }
  setMobileView("farm");
  renderer.dangers.send(state,kind,state.player);
}));
async function copyDiagnosticText(value){
  if(navigator.clipboard?.writeText && window.isSecureContext){await navigator.clipboard.writeText(value);return;}
  const field=document.createElement("textarea");field.value=value;field.setAttribute("readonly","");field.style.position="fixed";field.style.opacity="0";document.body.appendChild(field);field.select();
  const copied=document.execCommand("copy");field.remove();if(!copied)throw new Error("Não foi possível copiar automaticamente neste navegador.");
}
document.querySelector("#copySceneBtn").addEventListener("click",async()=>{
  const scene={format:"mini-fazenda-scene-v1",trees:structuredClone(state.trees||[]),pond:structuredClone(state.pond??null),buildings:structuredClone(state.buildings||{})};
  try{await copyDiagnosticText(JSON.stringify(scene,null,2));notify("Cenário copiado. Pode colar aqui na conversa.");}catch(error){notify(error.message);}
});
document.querySelector("#copyDiagnosticBtn").addEventListener("click",async()=>{
  const description=window.prompt("O que não funcionou? (opcional)","");
  const rect=renderer.canvas.getBoundingClientRect();
  const report={format:"mini-fazenda-diagnostic-v1",createdAt:new Date().toISOString(),description:description||"",environment:{userAgent:navigator.userAgent,language:navigator.language,online:navigator.onLine,viewport:{width:innerWidth,height:innerHeight,devicePixelRatio},screen:{width:screen.width,height:screen.height}},game:{camera:{...renderer.camera},canvas:{width:rect.width,height:rect.height},pointerCount:renderer.pointers.size,gesture:renderer.gesture?.type||null,modes:{fence:!!state.fenceMode,plot:!!state.plotMode},selected:{plot:renderer.selectedPlotIndex??null,animal:renderer.selectedAnimalIndex??null,fence:renderer.selectedFenceIndex??null,tree:renderer.selectedTreeIndex??null,pond:!!renderer.selectedPond}},recentEvents:diagnosticLog.slice(-120)};
  try{await copyDiagnosticText(JSON.stringify(report,null,2));notify("Relatório copiado. Cole aqui para eu analisar.");}catch(error){notify(error.message);}
});

let selectedPlotPosition=null;
const plotActions=document.querySelector("#plotActions");
document.addEventListener("pointerdown",event=>{
  if(!plotActions.hidden&&!plotActions.contains(event.target)){
    plotActions.hidden=true;
    selectedPlotPosition=null;
  }
});
function showPlotActions(col,row,gesture="hold"){
  if(renderer.sowPlan){tapSowPlot(state.plots.find(item=>item.col===col&&item.row===row));return;}
  if(renderer.plotGroup){togglePicked(state.plots.find(item=>item.col===col&&item.row===row));return;}
  if(gesture==="tap"){
    plotActions.hidden=true;
    selectedPlotPosition=null;
    renderer.selectedPlotIndex=null;
    performPlotAction(col,row);
    return;
  }
  selectedPlotPosition={col,row};
  const plot=state.plots.find(item=>item.col===col&&item.row===row);
  if(!plot){plotActions.hidden=true;return;}
  document.querySelector("#plotSelectedLabel").textContent=plot.crop?"🌱 Plantação selecionada":"🟫 Canteiro selecionado";
  document.querySelector("#plotUseBtn").textContent=plot.crop?"Colher / ver crescimento":"Plantar";
  plotActions.hidden=false;
}
document.querySelector("#plotUseBtn").addEventListener("click",()=>{
  if(!selectedPlotPosition)return;
  const {col,row}=selectedPlotPosition;plotActions.hidden=true;performPlotAction(col,row);
});
document.querySelector("#plotMoveBtn").addEventListener("click",()=>{
  if(!selectedPlotPosition)return;
  const {col,row}=selectedPlotPosition;
  renderer.armedPlotIndex=renderer.selectedPlotIndex=state.plots.findIndex(plot=>plot.col===col&&plot.row===row);
  plotActions.hidden=true;selectedPlotPosition=null;
  renderer.draw();notify("Agora arraste o canteiro até um espaço livre.");
});
document.querySelector("#plotRemoveBtn").addEventListener("click",async()=>{
  if(!selectedPlotPosition)return;
  const {col,row}=selectedPlotPosition;
  const index=state.plots.findIndex(plot=>plot.col===col&&plot.row===row);
  if(index<0){plotActions.hidden=true;return;}
  const plot=state.plots[index];
  if(plot.crop&&!await ask("Este canteiro tem uma plantação, que também será apagada. Remover mesmo assim?","Remover"))return;
  // A pergunta não para o jogo: a lista pode ter mudado enquanto isso.
  if(!state.plots.includes(plot))return;
  state.plots.splice(state.plots.indexOf(plot),1);
  renderer.selectedPlotIndex=null;selectedPlotPosition=null;plotActions.hidden=true;
  persist();notify("Canteiro removido. O espaço voltou a ser gramado.");
});
document.querySelector("#plotCloseBtn").addEventListener("click",()=>{plotActions.hidden=true;selectedPlotPosition=null;renderer.selectedPlotIndex=null;renderer.setState(state);});

/* Vários canteiros de uma vez: a pessoa escolhe com toques ou passando o dedo e depois leva ou
   remove todos juntos. O grupo fica em renderer.plotGroup e não é guardado na fazenda. */
const groupBar=document.querySelector("#groupBar");
const plotCount=amount=>amount===1?"1 canteiro":`${amount} canteiros`;
const groupBlocker=()=>{
  const {plots}=renderer.plotGroup;
  for(const plot of plots){const {col,row}=renderer.shownCell(plot),blocker=plotCellBlocker(col,row,null,plots);if(blocker)return blocker;}
  return null;
};
function showGroupBar(){
  const group=renderer.plotGroup;
  groupBar.hidden=!group;
  hint.hidden=!!group;
  if(!group)return;
  const {plots:{size},move}=group,moved=!!move&&!!(move.col||move.row),blocker=moved?groupBlocker():null;
  document.querySelector("#groupLabel").textContent=!move
    ? size?`${plotCount(size)} ${size===1?"escolhido":"escolhidos"}. Passe o dedo para escolher mais.`:"Toque ou passe o dedo nos canteiros."
    : blocker?`Não cabe aqui. ${blocker}`
    : moved?"Cabe aqui! Toque em Pronto.":`Arraste ${size===1?"o canteiro":`os ${size} canteiros`} para o novo lugar.`;
  for(const id of ["groupMoveBtn","groupRemoveBtn","groupCloseBtn"])document.getElementById(id).hidden=!!move;
  for(const id of ["groupPlaceBtn","groupBackBtn"])document.getElementById(id).hidden=!move;
  document.querySelector("#groupMoveBtn").disabled=document.querySelector("#groupRemoveBtn").disabled=!size;
  document.querySelector("#groupPlaceBtn").disabled=!moved||!!blocker;
}
function startGroup(plot){
  closeSeedPicker();hideAnimalActions();hideItemActions();hideFenceActions();hideWitherBar();
  renderer.selectedPlotIndex=renderer.armedPlotIndex=null;
  renderer.plotGroup={plots:new Set([plot]),move:null};
  showGroupBar();renderer.draw();
}
function finishGroup(){
  areaMode.finish();
  if(!renderer.plotGroup)return;
  renderer.plotGroup=null;
  showGroupBar();renderer.draw();
}
/** Um toque escolhe ou tira da escolha; o dedo que passa só acrescenta. */
function togglePicked(plot){
  const {plots}=renderer.plotGroup;
  if(!plot)return;
  if(!plots.delete(plot))plots.add(plot);
  showGroupBar();renderer.draw();
}
function pickPlot(plot){
  const {plots}=renderer.plotGroup;
  if(plots.has(plot))return;
  plots.add(plot);
  showGroupBar();
}
/** false: de volta à escolha, com os canteiros onde estavam. */
function carryGroup(on){
  if(!renderer.plotGroup)return;
  renderer.plotGroup.move=on?{col:0,row:0}:null;
  showGroupBar();renderer.draw();
}
function placeGroup(){
  const {plots,move}=renderer.plotGroup||{};
  if(!move)return;
  // Um animal pode ter chegado ali enquanto o lugar era escolhido.
  if(groupBlocker()){showGroupBar();return;}
  // As tarefas da fila contam pelo espaço: vão junto com os canteiros.
  const tasks=[activeFarmAction,...actionQueue].filter(Boolean),spots=new Set([...plots].map(plot=>`${plot.col}:${plot.row}`));
  for(const task of tasks)if(isPlotAction(task)&&spots.has(farmActionKey(task))){task.col+=move.col;task.row+=move.row;}
  queuedFarmKeys.clear();
  for(const task of tasks)queuedFarmKeys.add(farmActionKey(task));
  for(const plot of plots){plot.col+=move.col;plot.row+=move.row;}
  finishGroup();showQueuedPlots();
  sound.play("colocar");
  persist();
  notify(plots.size===1?"Canteiro no lugar novo!":`${plots.size} canteiros no lugar novo!`);
}
async function removeGroup(){
  const group=renderer.plotGroup;
  if(!group?.plots.size)return;
  const {size}=group.plots,planted=[...group.plots].filter(plot=>plot.crop).length;
  const loss=!planted?"":size===1?" A plantação dele também será apagada.":planted===size?" As plantações deles também serão apagadas.":` ${planted===1?"1 tem plantação, que também será apagada":`${planted} têm plantação, que também será apagada`}.`;
  if(!await ask(`Remover ${plotCount(size)}?${loss}`,"Remover"))return;
  // A pergunta não para o jogo: a escolha pode ter acabado enquanto isso.
  if(renderer.plotGroup!==group)return;
  state.plots=state.plots.filter(plot=>!group.plots.has(plot));
  finishGroup();
  persist();
  notify(size===1?"Canteiro removido. O espaço voltou a ser gramado.":`${size} canteiros removidos. O espaço voltou a ser gramado.`);
}
document.querySelector("#plotGroupBtn").addEventListener("click",()=>{
  const plot=selectedPlotPosition&&state.plots.find(({col,row})=>col===selectedPlotPosition.col&&row===selectedPlotPosition.row);
  plotActions.hidden=true;selectedPlotPosition=null;
  if(plot)startGroup(plot);
});
document.querySelector("#groupMoveBtn").addEventListener("click",()=>carryGroup(true));
document.querySelector("#groupBackBtn").addEventListener("click",()=>carryGroup(false));
document.querySelector("#groupPlaceBtn").addEventListener("click",placeGroup);
document.querySelector("#groupRemoveBtn").addEventListener("click",removeGroup);
document.querySelector("#groupCloseBtn").addEventListener("click",finishGroup);

document.querySelector("#plotDoneBtn").addEventListener("click",finishPlotMode);
document.querySelector("#plotUndoBtn").addEventListener("click",undoPlotStroke);

// Tocar em um animal mostra o que dá para fazer com ele. Tocar no balde, na lã ou no ovo já recolhe.
const animalActions=document.querySelector("#animalActions"),animalSellBtn=document.querySelector("#animalSellBtn");
const animalCollectBtn=document.querySelector("#animalCollectBtn"),animalTurnBtn=document.querySelector("#animalTurnBtn"),animalMoveBtn=document.querySelector("#animalMoveBtn");
let selectedAnimal=null;
/** Com o resfriador, o leite das vacas vai sozinho para ele. */
const canCollect=animal=>animalReady(animal)&&!(animal.type==="cow"&&state.dairyCooler?.installed);
/** Manda o personagem recolher o que o animal tem pronto ou diz quanto falta. */
function collectFromAnimal(index){
  const animal=state.animals[index];
  if(!animal)return;
  if(animal.type==="cow")queueCowMilk(index);else queueAnimalProducts(index);
}
function showAnimalActions(index){
  closeSeedPicker();
  selectedAnimal=state.animals[index]||null;
  animalActions.hidden=!selectedAnimal;
  hint.hidden=!!selectedAnimal;
  if(!selectedAnimal)return;
  updateAnimalLabel();
  sound.animal(selectedAnimal.type);
  if(selectedAnimal.type==="bull")notify("Ao lado de uma vaca, sem cerca no meio, o boi faz nascer bezerros. 🐂",3000);
  else if(selectedAnimal.type==="calf")notify("Quando crescer, ele vira vaca ou boi. Quase sempre é vaca! 🐮",3000);
  else if(selectedAnimal.type==="horse")notify(`O cavalo leva as entregas: os vizinhos pagam ${Math.round(CONFIG.animals.horse.orderBonus*100)}% a mais nos pedidos. 🐴`,3000);
  else if(selectedAnimal.type==="drake")notify("Com ele na fazenda, as patas têm patinhos de vez em quando. 🐥",3000);
  else if(!canCollect(selectedAnimal))collectFromAnimal(index);
}
/** Nome do animal tocado e quanto falta para o bezerro nascer ou crescer. */
function updateAnimalLabel(){
  if(!selectedAnimal)return;
  const {type,pregnantUntil,birthWaiting,growsAt,milkUntil,hatchAt,fledgeAt,fledgeWaiting}=selectedAnimal,{name,emoji}=CONFIG.animals[type];
  const left=time=>formatTime(Math.max(1,Math.ceil((time-Date.now())/1000)));
  const note=fledgeWaiting?" · patinhos crescidos, falta espaço":ducklingsOf(selectedAnimal)?` · patinhos crescem em ${left(fledgeAt)}`:hatchAt?` · patinhos nascem em ${left(hatchAt)}`:birthWaiting?" prenhe · falta espaço perto dela":pregnantUntil?` prenhe · nasce em ${left(pregnantUntil)}`:growsAt?` · cresce em ${left(growsAt)}`:type!=="cow"?"":isDry(selectedAnimal)?" · sem leite":milkUntil>Date.now()?` · leite por mais ${left(milkUntil)}`:"";
  const shelter={in:" · abrigado da chuva",none:" · sem abrigo por perto"}[renderer.strolls.shelterNote(selectedAnimal)]||"";
  document.querySelector("#animalActionsLabel").textContent=`${emoji} ${name}${note}${shelter.replace("abrigado",type==="cow"?"abrigada":"abrigado")}`;
  setCoinText(animalSellBtn,`Vender · 🪙 ${salePrice(selectedAnimal)}`);
  animalSellBtn.setAttribute("aria-label",`Vender por ${salePrice(selectedAnimal)} moedas`);
  const moving=renderer.armedAnimalIndex!=null;
  if(moving)document.querySelector("#animalActionsLabel").textContent=`${emoji} ${name}: arraste ou toque no lugar novo`;
  animalActions.classList.toggle("moving",moving);
  animalTurnBtn.hidden=animalMoveBtn.hidden=animalSellBtn.hidden=moving;
  animalCollectBtn.hidden=moving||!canCollect(selectedAnimal)||renderer.isTending(selectedAnimal);
  animalCollectBtn.textContent=`${type==="cow"?"🥛":CONFIG.products[CONFIG.animals[type].makes?.product]?.emoji||""} Coletar`;
}
/** Gestações, nascimentos e bezerros que cresceram, também com o jogo fechado. */
function followAnimals(){
  const news=followHerd(state,renderer.gridSize(),{milkTime:milkTime(state)});
  updateAnimalLabel();
  if(!news.length)return;
  if(news.some(({kind})=>kind==="born"))sound.animal("calf");
  persist();
  const {gestation,growth}=CONFIG.breeding,count=kind=>news.filter(entry=>entry.kind===kind).length;
  if(count("born"))did("born","calf",count("born"));
  const cows=news.filter(({type})=>type==="cow").length,bulls=news.filter(({type})=>type==="bull").length;
  const born=count("born"),pregnant=count("pregnant"),lines=[];
  // Vários de uma vez, como ao voltar para o jogo, cabem em um aviso só.
  if(born)lines.push(`${born===1?"Nasceu um bezerro":`Nasceram ${born} bezerros`}! 🍼`+(cows+bulls?"":` Cresce em ${formatTime(growth)}, e a mãe está dando leite.`));
  if(cows)lines.push(cows===1?"Uma bezerra cresceu e virou vaca! 🐄":`${cows} bezerras cresceram e viraram vacas! 🐄`);
  if(bulls)lines.push(bulls===1?"Um bezerro cresceu e virou boi! 🐂":`${bulls} bezerros cresceram e viraram bois! 🐂`);
  if(count("waiting"))lines.push("O bezerro vai nascer, mas falta um espaço livre perto da vaca. 🍼");
  if(count("dry"))lines.push(`${count("dry")===1?"Uma vaca parou":`${count("dry")} vacas pararam`} de dar leite. O leite volta com o próximo bezerro. 🍼`);
  if(pregnant&&!lines.length)lines.push(`${pregnant===1?"A vaca está prenhe! 💕 O bezerro nasce":`${pregnant} vacas prenhes! 💕 Os bezerros nascem`} em ${formatTime(gestation)}.`);
  notify(lines.join(" "),4200);
}
/** Ninhadas dos patos (src/game/brood.js), também com o jogo fechado. */
function followDucks(){
  const news=followBroods(state,renderer.gridSize());
  if(!news.length)return;
  for(const {kind,mother,animal} of news)if(kind==="grown")renderer.strolls.ducks.grow(mother,animal);
  if(news.some(({kind})=>kind==="hatched"))sound.animal("duck");
  persist();
  const {hatch,growth,size}=CONFIG.brood,count=kind=>news.filter(entry=>entry.kind===kind).length;
  const hatched=count("hatched")*size,drakes=news.filter(({animal})=>animal?.type==="drake").length,ducks=count("grown")-drakes,lines=[];
  if(hatched)lines.push(`Nasceram ${hatched} patinhos! 🐥`+(ducks+drakes?"":` Eles seguem a mãe e crescem em ${formatTime(growth)}.`));
  if(ducks+drakes)lines.push(`Os patinhos cresceram: ${[ducks&&`${ducks} ${ducks===1?"pata":"patas"}`,drakes&&`${drakes} ${drakes===1?"pato macho":"patos machos"}`].filter(Boolean).join(" e ")}! 🦆`);
  if(count("waiting"))lines.push("Os patinhos cresceram, mas falta espaço livre na fazenda. 🐥");
  if(count("laid")&&!lines.length)lines.push(`${count("laid")===1?"Uma pata vai ter patinhos":`${count("laid")} patas vão ter patinhos`}! 💕 Eles nascem em ${formatTime(hatch)}.`);
  notify(lines.join(" "),4200);
}
function hideAnimalActions(){
  if(animalActions.hidden)return;
  renderer.armedAnimalIndex=null;
  selectedAnimal=null;
  animalActions.hidden=true;
  hint.hidden=false;
}
document.addEventListener("pointerdown",event=>{if(!animalActions.contains(event.target))hideAnimalActions();});
animalCollectBtn.addEventListener("click",()=>{
  if(!selectedAnimal)return;
  const index=state.animals.indexOf(selectedAnimal);
  hideAnimalActions();
  renderer.selectedAnimalIndex=null;
  collectFromAnimal(index);
  renderer.draw();
});
animalMoveBtn.addEventListener("click",()=>{
  if(!selectedAnimal)return;
  renderer.armedAnimalIndex=renderer.selectedAnimalIndex=state.animals.indexOf(selectedAnimal);
  updateAnimalLabel();
  renderer.draw();
});
animalTurnBtn.addEventListener("click",()=>{
  if(!selectedAnimal)return;
  selectedAnimal.facing=facesRight(selectedAnimal,state.animals.indexOf(selectedAnimal))?"left":"right";
  persist();
});
/** O que a pessoa precisa saber antes de vender este animal. */
function saleWarning(animal){
  const {type,pregnantUntil}=animal;
  const last=state.animals.filter(animal=>animal.type===type).length===1;
  if(pregnantUntil)return ` Ela está prenhe, e o bezerro vai junto.${last?" É a sua única vaca.":""}`;
  if(type==="calf")return motherOf(state,animal)?` Sem ele, a mãe só dá leite por mais ${formatTime(CONFIG.breeding.milkAfter)}.`:"";
  if(ducklingsOf(animal))return " Os patinhos vão junto com a mãe.";
  if(animal.hatchAt)return " Ela vai ter patinhos, e a ninhada vai junto.";
  if(!last)return "";
  return {cow:" É a sua única vaca: sem ela, não tem leite.",bull:" É o seu único boi: sem ele, não nascem mais bezerros.",horse:" É o seu único cavalo: sem ele, os vizinhos deixam de pagar a mais nos pedidos.",duck:" É a sua única pata: sem ela, não tem ovos nem patinhos.",drake:" É o seu único pato macho: sem ele, não nascem mais patinhos."}[type]||" É o último da fazenda.";
}
animalSellBtn.addEventListener("click",async()=>{
  const animal=selectedAnimal;
  if(!animal)return;
  const {name}=CONFIG.animals[animal.type],sell=salePrice(animal);
  if(!await ask(`${name}: vender por ${sell} moedas?${saleWarning(animal)}`,"Vender"))return;
  // A fazenda continua andando enquanto a pergunta está aberta.
  if(state.animals.includes(animal))sellAnimal(animal,name,sell);
});
function sellAnimal(animal,name,price){
  const now=Date.now();
  hideAnimalActions();
  renderer.selectedAnimalIndex=null;
  // O que estava pronto fica para a fazenda.
  transferReadyMilk();followGatherers();
  let kept="";
  if(animal.type==="cow"){
    if(animalReady(animal,now))kept=` +${takeMilk(animal,now).total} 🥛`;
  }else if(itemReady(animal))kept=` +${gatherFrom(animal)} ${CONFIG.products[CONFIG.animals[animal.type].makes.product].emoji}`;
  weanMother(state,animal,now);
  removeAnimal(animal);
  state.coins+=price;
  persist();
  notify(`${name}: venda feita! +${price} 🪙${kept}`,2600);
  processFarmQueue();
}
/** Tira o animal sem mudar o lado dos outros nem trocar as tarefas da fila, que contam pela posição. */
function removeAnimal(animal){
  const index=state.animals.indexOf(animal),tasks=[activeFarmAction,...actionQueue].filter(Boolean);
  state.animals.forEach((other,i)=>{if(i>index)other.facing=facesRight(other,i)?"right":"left";});
  state.animals.splice(index,1);
  for(const task of tasks){
    if(task.type==="milk")task.animalIndex=task.animalIndex===index?-1:task.animalIndex-(task.animalIndex>index?1:0);
    else if(task.type==="collect"&&task.key.startsWith("animal:"))task.key=`animal:${state.animals.indexOf(task.item)}`;
  }
  const gone=task=>task.animalIndex===-1||task.key==="animal:-1";
  actionQueue.splice(0,actionQueue.length,...actionQueue.filter(task=>!gone(task)));
  queuedFarmKeys.clear();
  for(const task of [activeFarmAction,...actionQueue])if(task)queuedFarmKeys.add(farmActionKey(task));
}
document.querySelector("#animalCloseBtn").addEventListener("click",()=>{hideAnimalActions();renderer.selectedAnimalIndex=null;renderer.draw();});

/* Itens da loja: comprar guarda o item e já deixa escolher o lugar na fazenda. */
const itemPlaceBar=document.querySelector("#itemPlaceBar"),itemActions=document.querySelector("#itemActions");
let selectedItem=null;
function buyItem(type){
  const item=CONFIG.items[type];
  if(!item||item.rare||item.trader||lockedByLevel("items",type))return;
  if(item.unique&&(state.itemStock[type]>0||state.items.some(own=>own.type===type)))return;
  if(state.coins<item.price){notify(`Faltam ${item.price-state.coins} moedas para comprar: ${item.name}.`);return;}
  state.coins-=item.price;
  state.itemStock[type]=(state.itemStock[type]||0)+1;
  persist();
  useStoredItem(type);
}
function useStoredItem(type){
  if(!(state.itemStock[type]>0))return;
  if(CONFIG.items[type].edge)startFences(type);
  else if(CONFIG.items[type].paving)startPaving(type);
  else startItemPlacement({type,flip:false});
}
/** "2 × 2", os espaços que um item grande ocupa. */
const footprint=type=>{const {size,depth=size}=CONFIG.items[type];return `${depth} × ${size}`;};
/**
 * Por que o item não cabe com o canto de trás neste espaço. `ghost`: { item, flip, guests } do que está
 * sendo posto: o já instalado, o lado e, no galpão, as máquinas que vão com ele.
 */
function itemSpotBlocker(type,col,row,{item:self=null,flip=false,guests=[]}={}){
  // A máquina cabe na vaga do galpão, e só bem no lugar dela.
  const garage=isMachine({type})&&garageAt(state,{col,row}),skip=garage?[garage]:guests;
  for(const cell of itemCells({type,col,row,flip})){
    const blocker=plotCellBlocker(cell.col,cell.row,self,null,isShed({type}),skip);
    if(blocker)return itemSize({type})>1?`${CONFIG.items[type].name}: precisa de ${footprint(type)} espaços livres.`:blocker;
  }
  return null;
}
/** Quem estava bem onde o prédio foi colocado passa para o lado dele. */
function stepOutOf(item){
  const inside=itemCells(item).some(cell=>cell.col===Math.round(state.player.col)&&cell.row===Math.round(state.player.row));
  if(itemSize(item)<2||isShed(item)||!inside||renderer.playerMove)return;
  // Pela frente, para não sumir atrás dele.
  const {left,top}=renderer.gridSize(),{cols,rows}=itemSpan(item);
  for(const [dx,dy] of [[cols,rows-1],[cols-1,rows],[cols,0],[0,rows],[cols,-1],[-1,rows],[-1,0],[0,-1]]){
    const cell={col:item.col+dx,row:item.row+dy};
    if(insideFarm(cell.col,cell.row)&&!renderer.playerCellBlocked(cell.col,cell.row,left,top)){state.player=cell;return;}
  }
}
/** Quantas coisas da fazenda um prédio alto esconderia neste lugar. */
function hiddenBehind(type,col,row){
  if(itemSize({type})<2&&!isTree({type})&&!isBuilding({type}))return 0;
  const front=itemCenter({type,col,row});
  return [...state.plots,...state.items.filter(item=>!isPath(item)).map(itemCenter),...state.animals,state.player,...(state.dairyCooler?[state.dairyCooler]:[])].filter(thing=>{
    const dx=front.col-thing.col,dy=front.row-thing.row;
    return Math.abs(dx-dy)<2&&dx+dy>-1.5&&dx+dy<7;
  }).length;
}
/** Espaço livre mais perto do meio da tela; um prédio prefere um lugar que não esconda nada. */
function freeItemCell(type,guests){
  // A máquina nova já vai para a vaga dela no galpão.
  const garage=isMachine({type})&&state.items.find(isGarage),stall=garage&&stallsOf(garage).filter(({col,row})=>!itemSpotBlocker(type,col,row));
  if(stall?.length)return CONFIG.items[type].machine==="plant"?stall.at(-1):stall[0];
  const {cols,rows}=renderer.gridSize(),middle=renderer.cellAt((renderer.width+renderer.insets.left)/2,renderer.height*.45);
  let best=null,bestDistance=Infinity;
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
    const distance=Math.hypot(col-middle.col,row-middle.row)+hiddenBehind(type,col,row)*100;
    if(distance<bestDistance&&!itemSpotBlocker(type,col,row,{guests})){best={col,row};bestDistance=distance;}
  }
  return best;
}
const placedName=type=>(CONFIG.items[type]||CONFIG.equipment[type]).name;
/**
 * `item` é o item já instalado que está mudando de lugar; sem ele, sai um do estoque.
 * `stay`: a tela fica na parte do terreno que já está à mostra.
 */
function startItemPlacement({type,flip,item=null,stay=false}){
  // O galpão leva as máquinas que estão nele; o novo recebe as que já estão na fazenda.
  const away=machine=>machine&&(machine===renderer.drive?.item||queuedFarmKeys.has(driveKey(machine)));
  const guests=!isGarage({type})?[]:item?parkedIn(state,item):guestsFor(state.items.filter(own=>isMachine(own)&&!away(own)));
  if(item&&guests.some(away)){notify("Espere a máquina terminar o trabalho para mudar o galpão de lugar.");return;}
  finishPlotMode();
  finishGroup();
  closeSeedPicker();
  hideAnimalActions();
  hideItemActions();
  hideCoolerBar();
  finishFences();
  setMobileView("farm");
  itemPlaceBar.hidden=false;
  document.querySelector("#itemFlipBtn").hidden=type==="cooler"; // redondo: girar não muda nada
  hint.hidden=true;
  document.querySelector("#itemPlaceLabel").textContent=`${placedName(type)}: toque no lugar`;
  renderer.resize();
  const limit=itemPlaceBar.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-6;
  if(!stay)renderer.frameLand(limit);
  const cell=item?{col:item.col,row:item.row}:freeItemCell(type,guests);
  if(!cell){
    endItemPlacement();
    notify(itemSize({type})>1?`${CONFIG.items[type].name}: faltam ${footprint(type)} espaços livres. Ficou na Loja.`:"Não há espaço livre. O item ficou guardado na Loja.");
    return;
  }
  renderer.itemGhost={...item,type,flip,item,guests,...cell};
  renderer.faceExit();
  // Em um terreno grande, o item pode estar fora da parte que aparece.
  renderer.revealItem(renderer.itemGhost,limit);
  renderer.draw();
}
function endItemPlacement(){
  renderer.itemGhost=null;
  itemPlaceBar.hidden=true;
  hint.hidden=false;
}
function cancelItemPlacement(){
  const ghost=renderer.itemGhost;
  if(!ghost)return;
  endItemPlacement();
  if(renderer.canvas.offsetParent)renderer.resetCamera();
  if(!ghost.item)notify(`${CONFIG.items[ghost.type].name}: guardado na Loja.`);
}
function confirmItemPlacement(){
  const ghost=renderer.itemGhost;
  if(!ghost)return;
  const {type,col,row,flip}=ghost;
  // Um animal ou um canteiro pode ter chegado ali enquanto o lugar era escolhido.
  const blocker=itemSpotBlocker(type,col,row,ghost);
  if(blocker){notify(blocker);return;}
  ghost.guests.forEach((machine,at)=>{if(machine)Object.assign(machine,stallsOf(ghost)[at],{flip});});
  if(type==="cooler")Object.assign(ghost.item,{col,row});
  else if(ghost.item)Object.assign(ghost.item,{col,row,flip});
  else{
    const item={type,col,row,flip};
    if(CONFIG.items[type].feed)item.feed=0;
    if(isGreenhouse(item))item.beds=[];
    if(CONFIG.items[type].makes)item.since=Date.now()+(CONFIG.items[type].tree?.growth||0)*1000;
    if(isCoop(item)){item.hens=0;state.spareHens-=addHens(item,state.spareHens);}
    if(isFactory(item))item.jobs=[];
    if(isBuilding(item))item.stage=0;
    if(isStall(item))cleanStall(item);
    if(isGatherer(item)){item.tier=state.storedTiers?.[type];cleanGatherer(item);}
    state.items.push(item);
    if(isGatherer(item))followGatherers();
    state.itemStock[type]--;
  }
  // A câmera continua mostrando o terreno inteiro, com o item novo à vista.
  endItemPlacement();
  sound.play(isTree({type})?"plantar":"colocar");
  stepOutOf({type,col,row,flip});
  // O personagem passa pelo resfriador, mas não fica parado dentro dele.
  if(type==="cooler"&&!renderer.playerMove&&Math.round(state.player.col)===col&&Math.round(state.player.row)===row)state.player=cellBeside(ghost.item)||state.player;
  persist();
  if(isBuilding({type})&&!ghost.item){
    notify(`Lugar da obra marcado! Veja o que falta para o ${nextStage(state.items.at(-1)).name.toLowerCase()}. 🧱`,2600);
    showItemActions(state.items.at(-1));
    return;
  }
  if(isTree({type})&&!ghost.item){
    const {tree,makes}=CONFIG.items[type],{plural}=CONFIG.products[makes.product];
    notify(`Muda plantada! Em ${formatTime(tree.growth)} ela fica adulta e começa a dar ${plural}. 🌱`,3400);
    if(state.itemStock[type]>0)startItemPlacement({type,flip,stay:true});
    return;
  }
  if(isStall({type})&&!ghost.item){
    notify("Banca no lugar! Escolha o que pôr à venda. 🧺",2600);
    showItemActions(state.items.at(-1));
    return;
  }
  if(isGarage({type})&&!ghost.item){
    const {length}=ghost.guests.filter(Boolean);
    notify(length?`Galpão no lugar, com ${length===1?"a máquina guardada":"as máquinas guardadas"}! 🚜`:"Galpão no lugar! Quando você comprar uma máquina, ela já vai para a vaga. 🚜",3400);
    return;
  }
  const emptyCoop=type==="coop"&&!ghost.item&&!hensIn(state.items.at(-1));
  notify(emptyCoop?"Galinheiro no lugar! Toque nele para comprar galinhas. 🐔":`${placedName(type)} no lugar!`,emptyCoop?3200:undefined);
  // Com mais do mesmo guardado, segue colocando.
  if(!ghost.item&&state.itemStock[type]>0)startItemPlacement({type,flip,stay:true});
}
function describeItem(item){
  const {name,text,capacity,makes,decor,machine}=CONFIG.items[item.type];
  if(machine){
    const amount=machinePlots(item).length;
    if(machine==="plant")return `${name} · ${amount?amount===1?"1 canteiro vazio":`${amount} canteiros vazios`:"nenhum canteiro vazio"}`;
    return `${name} · ${amount?amount===1?"1 pé pronto":`${amount} pés prontos`:"nada pronto para colher"}`;
  }
  if(isGarage(item)){
    const parked=parkedIn(state,item).filter(Boolean).map(({type})=>CONFIG.items[type].name.toLowerCase());
    return `${name} · ${parked.length?`com a ${parked.join(" e a ")}`:"vazio"}`;
  }
  if(CONFIG.items[item.type].feed)return `${name} · ração ${item.feed} de ${capacity}`;
  if(isCoop(item)){
    const hens=hensIn(item),home=`${name} · 🐔 ${hens}/${CONFIG.items.coop.hens}`;
    if(!hens)return `${name} vazio`;
    if(isScared(item))return `${home} · assustadas, voltam em ${formatTime((item.scare.until-Date.now())/1000)}`;
    if(itemReady(item)>=makes.max)return `${home} · cheio 🥚`;
    return `${home} · 🥚 em ${formatTime(eggSeconds(item)-(layingTime(item)/1000)%eggSeconds(item))}`;
  }
  if(isTree(item)&&growthLeft(item)){
    // São dias: uma chuva apressa um pouco, mas não vale para o tempo todo que falta.
    return `${name} · adulta em ${formatTime(growthLeft(item))}${isWatering()?" · a chuva ajuda 🌧️":""}`;
  }
  if(makes){
    const ready=itemReady(item),product=CONFIG.products[makes.product];
    if(ready>=makes.max)return `${name} · cheio, recolha ${product.emoji}`;
    return `${name} · próximo ${product.emoji} em ${formatTime(makes.seconds-((Date.now()-item.since)/1000)%makes.seconds)}`;
  }
  if(isGatherer(item)){
    const {gathers}=CONFIG.items[item.type],{emoji}=CONFIG.products[CONFIG.animals[gathers].makes.product],next=nextGathered(state,item);
    return `${name} · ${item.kept} de ${roomOf(item)} ${emoji}${gathererFull(item)?" · recolha":next===null?` · falta ${CONFIG.animals[gathers].one}`:` · próximo em ${formatTime(next)}`}`;
  }
  return decor?name:`${name} · ${text}`;
}
/** O que está na tarjetinha do item, menos os botões. */
function showItemLabel(item){
  const {name,feed,capacity,gathers}=CONFIG.items[item.type];
  const fill=gathers?{count:item.kept||0,room:roomOf(item)}:feed?{count:item.feed||0,room:capacity}:null;
  fillItemCard(itemActions,{key:item.type,name,text:describeItem(item),fill});
}
/** A tarjetinha é alta: sobe a fazenda se ela for ficar por cima do que foi tocado. */
function revealAbove(item,card){renderer.revealItem(item,card.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-8);}
function showItemActions(item){
  if(isMachine(item)&&queuedFarmKeys.has(driveKey(item))){notify(`${CONFIG.items[item.type].name}: já está a caminho.`);return;}
  if(isCoop(item)&&hensIn(item))sound.animal("hen");
  if(itemReady(item))collectItem(item);
  closeSeedPicker();
  selectedItem=renderer.selectedItem=item;
  if(!isBuilt(item)){openBuilding(item);return;}
  if(isFactory(item)){openFactory(item);return;}
  if(isGreenhouse(item)){openGreenhouse(item);return;}
  if(isStall(item)){openStall(item);return;}
  showItemLabel(item);
  document.querySelector("#itemFillBtn").hidden=item.type!=="trough";
  const storeBtn=document.querySelector("#itemStoreBtn");
  storeBtn.hidden=isBuilding(item);
  storeBtn.textContent=isTree(item)?"Remover":"Guardar"; // uma árvore plantada não volta a ser muda
  showHenButton(item);
  showWorkButton(item);
  showSiloButtons(item);
  showRoomButton(itemRoomBtn,isGatherer(item)?item:null);
  itemActions.hidden=false;
  hint.hidden=true;
  revealAbove(item,itemActions);
  renderer.draw();
}
const itemHenBtn=document.querySelector("#itemHenBtn");
function showHenButton(item){
  itemHenBtn.hidden=!isCoop(item)||!freePerches(item);
  setCoinText(itemHenBtn,`Comprar galinha · 🪙 ${CONFIG.animals.hen.price}`);
  itemHenBtn.setAttribute("aria-label",`Comprar uma galinha por ${CONFIG.animals.hen.price} moedas`);
}
itemHenBtn.addEventListener("click",()=>{
  if(!selectedItem)return;
  buyHen(selectedItem);
  showItemLabel(selectedItem);
  showHenButton(selectedItem);
});
/* Silo: cada toque guarda um punhado de trigo ou de milho como ração. */
const siloButtons=document.querySelectorAll("[data-silo-feed]");
function showSiloButtons(item){
  siloButtons.forEach(button=>{
    button.hidden=!isSilo(item);
    if(button.hidden)return;
    const crop=button.dataset.siloFeed,amount=siloRoom(state,item,crop),{emoji,plural}=CONFIG.crops[crop];
    button.disabled=!amount;
    button.textContent=`${emoji} +${amount||CONFIG.items.silo.step}`;
    button.setAttribute("aria-label",`Guardar ${amount} ${plural} como ração. Você tem ${state.inventory[crop]||0}`);
  });
}
/** Os animais comem com a barra aberta. */
function followSilo(){
  if(itemActions.hidden||!selectedItem||!isSilo(selectedItem))return;
  showItemLabel(selectedItem);
  showSiloButtons(selectedItem);
}
siloButtons.forEach(button=>button.addEventListener("click",()=>{
  if(!selectedItem||!fillSilo(state,selectedItem,button.dataset.siloFeed))return;
  sound.play("recolher");
  persist();
  followSilo();
}));
/** Com a barra aberta, a contagem da máquina de coleta anda. */
function followGathererLabel(){
  if(itemActions.hidden||!selectedItem||!isGatherer(selectedItem))return;
  showItemLabel(selectedItem);
  showRoomButton(itemRoomBtn,selectedItem);
}
/* Espaço do resfriador e das máquinas de coleta, por níveis (src/systems/storage.js). */
const itemRoomBtn=document.querySelector("#itemRoomBtn");
const coolerBar=document.querySelector("#coolerBar"),coolerRoomBtn=document.querySelector("#coolerRoomBtn");
function showRoomButton(button,store){
  button.hidden=!store||!nextRoom(store);
  if(button.hidden)return;
  const key=store===state.dairyCooler?"cooler":store.type,ready=storageReady(state,key);
  fillRoomButton(button,{next:nextRoom(store),ready,done:tasksDone(state,key),total:CONFIG.storageTasks[key].length});
}
function showCoolerBar(){
  closeSeedPicker();
  coolerBar.hidden=false;
  hint.hidden=true;
  followCoolerBar();
  revealAbove(state.dairyCooler,coolerBar);
}
function followCoolerBar(){
  const cooler=state.dairyCooler;
  if(coolerBar.hidden)return;
  if(!cooler){hideCoolerBar();return;}
  const milk=Math.floor(cooler.milk),room=roomOf(cooler);
  fillItemCard(coolerBar,{key:"cooler",name:CONFIG.equipment.cooler.name,text:`${milk} de ${room} 🥛${milk>=room?" · cheio, recolha":""}`,fill:{count:milk,room}});
  showRoomButton(coolerRoomBtn,cooler);
}
function hideCoolerBar(){
  if(coolerBar.hidden)return;
  coolerBar.hidden=true;
  hint.hidden=false;
}
/** Aumenta o espaço com as missões cumpridas. `key`: "cooler" ou o tipo da máquina de coleta. */
function growStorage(key){
  const size=growRoom(state,key);
  if(!size)return;
  sound.play("nivel");
  persist();
  followCoolerBar();
  followGathererLabel();
  notify(`${key==="cooler"?CONFIG.equipment.cooler.name:CONFIG.items[key].name}: agora cabem ${size}! 🎉`,2600);
}
/** Mostra as missões da máquina. */
function openStorage(key){
  hideCoolerBar();
  setMobileView("orders");
  goalsPanel.update(state);
  goalsPanel.showStore(key);
}
/** Com as missões cumpridas, o botão da máquina já aumenta; antes disso, mostra o que falta. */
function useRoomButton(key){if(storageReady(state,key))growStorage(key);else openStorage(key);}
itemRoomBtn.addEventListener("click",()=>{if(selectedItem&&isGatherer(selectedItem))useRoomButton(selectedItem.type);});
coolerRoomBtn.addEventListener("click",()=>{if(state.dairyCooler)useRoomButton("cooler");});
// O resfriador fica fora de state.items, mas muda de lugar como os outros itens.
document.querySelector("#coolerMoveBtn").addEventListener("click",()=>{if(state.dairyCooler){renderer.selectCooler(false);startItemPlacement({type:"cooler",flip:false,item:state.dairyCooler});}});
document.querySelector("#coolerCloseBtn").addEventListener("click",hideCoolerBar);
document.addEventListener("pointerdown",event=>{if(!event.target.closest?.("dialog,#coolerBar"))hideCoolerBar();});
/* Plantadeira e colheitadeira: o personagem dirige por todos os canteiros. O caminho e o desenho
   estão em src/game/machines.js. */
const itemWorkBtn=document.querySelector("#itemWorkBtn");
const driveKey=item=>`drive:${item.type}`;
/** Canteiros que a máquina tem para cuidar agora. */
function machinePlots(item){
  const plant=CONFIG.items[item.type].machine==="plant";
  return state.plots.filter(plot=>(plant?!plot.crop:plotReady(plot))&&!queuedFarmKeys.has(`${plot.col}:${plot.row}`));
}
function showWorkButton(item){
  itemWorkBtn.hidden=!isMachine(item);
  if(itemWorkBtn.hidden)return;
  itemWorkBtn.textContent=CONFIG.items[item.type].machine==="plant"?"Plantar":"Colher";
  itemWorkBtn.disabled=!machinePlots(item).length;
}
/** As plantas ficam prontas com a barra aberta. */
function followMachine(){
  if(itemActions.hidden||!selectedItem||!isMachine(selectedItem))return;
  showItemLabel(selectedItem);
  showWorkButton(selectedItem);
}
itemWorkBtn.addEventListener("click",()=>{
  const item=selectedItem;
  if(!item||!machinePlots(item).length)return;
  if(CONFIG.items[item.type].machine==="harvest"){hideItemActions();queueDrive(item);return;}
  openSeedPicker(null);
  sowingMachine=item;
  setSowStep("where");
});
/* Plantadeira: o terreno todo com uma semente, ou partes marcadas com o dedo, cada uma com a sua. */
function setSowStep(step){
  sowStep=step;
  renderer.sowPlan=step==="parts"?new SowPlan():null;
  seedPicker.setStep(step);
  updateSeedPicker();
  if(step!=="where")seedPicker.reveal(selected);
  renderer.draw();
}
function plotSowable(plot){return !!plot&&!plot.crop&&state.plots.includes(plot)&&!queuedFarmKeys.has(`${plot.col}:${plot.row}`);}
function chooseSowSeed(key){
  armedSeed=selected=state.selectedSeed=key;
  updateSeedPicker();
}
/** `seed` vazia desmarca o canteiro. */
function markSow(plot,seed,stroke){
  const {sowPlan}=renderer;
  if(!sowPlan||!plotSowable(plot)||sowPlan.seeds.get(plot)===seed)return;
  if(seed&&!sowTally(state,new Map(sowPlan.seeds).set(plot,seed).values()).enough){warnNoSeed(seed);return;}
  sowPlan.mark(plot,seed,stroke);
  updateSeedPicker();renderer.draw();
}
/** Um toque marca ou, no que já tem esta semente, desmarca. */
function tapSowPlot(plot){
  if(!plot)return;
  if(!plotSowable(plot)){warnSupply("Este canteiro já está ocupado. Marque os vazios.");return;}
  const marked=renderer.sowPlan.seeds.get(plot);
  if(!armedSeed&&!marked){warnSupply("Escolha primeiro uma semente.");return;}
  markSow(plot,marked&&(!armedSeed||marked===armedSeed)?null:armedSeed);
}
seedPickerElement.querySelector("[data-sow=all]").addEventListener("click",()=>setSowStep("all"));
seedPickerElement.querySelector("[data-sow=parts]").addEventListener("click",()=>setSowStep("parts"));
seedPickerElement.querySelector("[data-sow=undo]").addEventListener("click",()=>{renderer.sowPlan?.undo();updateSeedPicker();renderer.draw();});
/** O custo já está à vista ao lado do botão: aqui ela não pergunta de novo. */
seedPickerElement.querySelector("[data-sow=go]").addEventListener("click",()=>{
  const item=sowingMachine,seeds=renderer.sowPlan?.seeds;
  if(!seeds?.size)return;
  closeSeedPicker();
  if(state.items.includes(item))queueDrive(item,{seeds});
});
/** A plantadeira usa as sementes guardadas e, se faltarem, pergunta antes de comprar. */
async function sowWithMachine(item,seed){
  const {name,price}=CONFIG.crops[seed],stock=state.seeds[seed]||0;
  const amount=Math.min(machinePlots(item).length,seedSupply(seed)),missing=amount-stock;
  selected=state.selectedSeed=seed;
  closeSeedPicker();
  if(amount<1)return;
  if(missing>0){
    const cost=`${missing*price} moedas`,where=amount===1?"1 canteiro":`${amount} canteiros`;
    const seeds=stock?`Você tem ${stock===1?"1 semente":`${stock} sementes`}. Comprar mais ${missing} custa ${cost}.`:`As sementes custam ${cost}.`;
    if(!await ask(`${name}: plantar em ${where}? ${seeds}`,"Plantar"))return;
  }
  // A pergunta não para o jogo: a máquina pode ter saído do lugar enquanto isso.
  if(state.items.includes(item))queueDrive(item,{seed,amount});
}
function queueDrive(item,work={}){
  const cell=cellBeside(item);
  if(!cell){notify(`Não foi possível chegar até ${CONFIG.items[item.type].name}.`);return;}
  queueFarmAction({type:"drive",key:driveKey(item),item,...work,...cell});
}
/** Semente do canteiro: a da parte em que ele está ou a do terreno todo. Na colheita, nenhuma. */
const seedFor=({seed,seeds},plot)=>seeds?seeds.get(plot):seed;
function startDrive(action){
  const {item,seed,seeds}=action,plan=plots=>planRoute(state,item,plots,renderer.gridSize());
  let route=plan(machinePlots(item).filter(plot=>!seeds||seeds.has(plot)));
  if(seed||seeds){
    // Sem semente para todos, ela não passeia pelos canteiros que vão ficar vazios.
    const plots=affordablePlots(state,route.jobs.slice(0,action.amount).map(({plot})=>plot),plot=>seedFor(action,plot));
    if(plots.length<route.jobs.length)route={...plan(plots),missed:[]};
  }
  Object.assign(action,{done:0,xp:0,crops:{},sown:{},missed:route.missed.length});
  if(!route.jobs.length){finishFarmAction();return;}
  sound.motor(true);
  renderer.startDrive(item,route,{onWork:plots=>workPlots(action,plots),onDone(){sound.motor(false);finishFarmAction();}});
}
function workPlots(action,plots){
  const before=action.done;
  for(const plot of plots){
    // Um corvo, um amigo ou a própria pessoa pode ter mudado o canteiro no caminho.
    if(!state.plots.includes(plot))continue;
    const seed=seedFor(action,plot);
    if(seed){
      if(plot.crop||seedSupply(seed)<1)continue;
      sowPlot(plot,seed);
      action.sown[seed]=(action.sown[seed]||0)+1;
      action.done++;
    }else if(plotReady(plot)){
      const crop=plot.crop,key=harvestKey(plot),amount=reapPlot(plot);
      action.crops[key]=(action.crops[key]||0)+amount;
      action.xp+=CONFIG.crops[crop].xp;
      action.done++;
    }
  }
  if(action.done===before)return;
  sound.play(action.seed||action.seeds?"plantar":"colher",{volume:.7});
  persist();
}
function tellDrive({sown,done,xp,crops,missed}){
  const lines=[],planted=Object.entries(sown);
  if(planted.length)lines.push(`${planted.map(([seed,amount],index)=>`${index?CONFIG.crops[seed].name.toLowerCase():CONFIG.crops[seed].name} em ${index?amount:plotCount(amount)}`).join(", ")}! ${planted.map(([seed])=>CONFIG.crops[seed].emoji).join("")}`);
  else if(done)lines.push(`Colheita no Armazém: ${harvestList(crops)} +${xp} XP.`);
  if(missed)lines.push(`${missed===1?"1 canteiro ficou":`${missed} canteiros ficaram`} sem caminho. Ponha uma porteira na cerca ou abra espaço para a máquina.`);
  notify(lines.join(" ")||"Não sobrou nada para fazer nos canteiros.",missed?6000:3600);
}
function hideItemActions(){
  if(itemActions.hidden&&!factoryPanel.open&&!greenhousePanel.open&&!buildPanel.open&&!stallPanel.open)return;
  selectedItem=renderer.selectedItem=null;
  reformModel=null;
  itemActions.hidden=true;
  factoryPanel.hide();
  greenhousePanel.hide();
  buildPanel.hide();
  stallPanel.hide();
  hint.hidden=false;
  renderer.draw();
}
function collectItem(item){
  const cell=cellBeside(item);
  if(!cell){notify(`Não foi possível chegar até ${CONFIG.items[item.type].name}.`);return;}
  queueFarmAction({type:"collect",key:`item:${item.col}:${item.row}`,item,...cell});
}
document.addEventListener("pointerdown",event=>{if(!event.target.closest?.("dialog")&&!itemActions.contains(event.target)&&!factoryPanelElement.contains(event.target)&&!greenhousePanelElement.contains(event.target)&&!buildPanelElement.contains(event.target)&&!stallPanelElement.contains(event.target))hideItemActions();if(!event.target.closest?.("dialog,#traderPanel,#traderBtn"))closeTrader();});
document.querySelector("#itemPlaceBtn").addEventListener("click",confirmItemPlacement);
document.querySelector("#itemPlaceCancelBtn").addEventListener("click",cancelItemPlacement);
document.querySelector("#itemFlipBtn").addEventListener("click",()=>{
  const ghost=renderer.itemGhost;
  if(!ghost)return;
  if(garageOf(state,ghost)){notify("No galpão, a máquina fica virada para a saída.");return;}
  const flip=!ghost.flip;
  // O que não é quadrado ocupa outros espaços depois de girar: vai para o lugar livre mais perto.
  if(CONFIG.items[ghost.type].depth){
    const {cols,rows,left,top}=renderer.gridSize(),spots=[];
    for(let row=-top;row<rows-top;row++)for(let col=-left;col<cols-left;col++)spots.push({col,row,away:Math.hypot(col-ghost.col,row-ghost.row)});
    const spot=spots.sort((a,b)=>a.away-b.away).find(({col,row})=>!itemSpotBlocker(ghost.type,col,row,{...ghost,flip}));
    if(!spot){notify(`Para girar, faltam ${CONFIG.items[ghost.type].size} × ${CONFIG.items[ghost.type].depth} espaços livres.`);return;}
    ghost.col=spot.col;ghost.row=spot.row;
  }
  ghost.flip=flip;
  renderer.draw();
});
function moveSelectedItem(){
  const item=selectedItem;
  if(item)startItemPlacement({type:item.type,flip:!!item.flip,item});
}
document.querySelector("#itemMoveBtn").addEventListener("click",moveSelectedItem);
document.querySelector("#itemFillBtn").addEventListener("click",()=>{
  if(!selectedItem)return;
  const {feed,capacity}=CONFIG.items.trough;
  const used=Object.entries(fillTrough(state,selectedItem)).map(([key,amount])=>`${amount} ${CONFIG.crops[key].emoji}`);
  if(used.length){persist();notify(`Cocho abastecido com ${used.join(" e ")}.`);}
  else notify(capacity-selectedItem.feed<Math.min(...Object.values(feed))?"O cocho já está cheio.":"Colha trigo 🌾 ou milho 🌽 para encher o cocho.");
  showItemLabel(selectedItem);
});
async function removeTree(tree){
  if(!await ask(`Remover: ${CONFIG.items[tree.type].name}? A árvore sai da fazenda e não volta para a Loja.`,"Remover"))return;
  // A pergunta não para o jogo: a lista pode ter mudado enquanto isso.
  if(!state.items.includes(tree))return;
  state.items.splice(state.items.indexOf(tree),1);
  hideItemActions();
  persist();
  notify("Árvore removida. O espaço voltou a ser gramado.");
}
function storeSelectedItem(){
  const item=selectedItem;
  if(!item||isBuilding(item))return;
  if(isTree(item)){removeTree(item);return;}
  if(isStall(item)&&!stallEmpty(item)){notify("Tire os produtos da banca antes de guardar.");return;}
  if(itemReady(item)){notify("Recolha o que está pronto antes de guardar.");return;}
  if(isFactory(item)&&isWorking(item)){notify("A fábrica ainda está trabalhando.");return;}
  if(item.feed>0){notify("Ainda tem ração no cocho. Espere as vacas comerem.");return;}
  state.items.splice(state.items.indexOf(item),1);
  state.itemStock[item.type]=(state.itemStock[item.type]||0)+1;
  if(item.tier)state.storedTiers={...state.storedTiers,[item.type]:item.tier};
  // As galinhas esperam pelo próximo galinheiro.
  state.spareHens+=hensIn(item);
  hideItemActions();
  persist();
  notify(`${CONFIG.items[item.type].name}: guardado na Loja.`);
}
document.querySelector("#itemStoreBtn").addEventListener("click",storeSelectedItem);
document.querySelector("#itemActionsCloseBtn").addEventListener("click",hideItemActions);

/* Fábrica: tocar nela recolhe o que ficou pronto e abre as receitas. */
const factoryPanelElement=document.querySelector("#factoryPanel");
const factoryPanel=createFactoryPanel(factoryPanelElement,{
  onMake(key,wanted){
    if(!selectedItem)return;
    const amount=startJobs(state,selectedItem,key,wanted);
    if(!amount)return;
    persist();
    factoryPanel.update(state,selectedItem);
  },
  onCollect(){if(selectedItem)collectItem(selectedItem);},
  onReform(){
    const works=reforming(selectedItem);
    if(works){openReform(works.model);return;}
    chooseCategory("build");
    setMobileView("shop");
  },
  onMove:moveSelectedItem,
  onStore:storeSelectedItem,
  onClose:hideItemActions
});
function openFactory(item){
  itemActions.hidden=true;
  hint.hidden=true;
  factoryPanel.show(item);
  factoryPanel.update(state,item);
  renderer.revealItem(item,factoryPanelElement.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-8);
  renderer.draw();
}
function collectFactory(item){
  const {made,xp}=takeJobs(state,item);
  const parts=Object.entries(made).map(([key,amount])=>`${amount} ${amount===1?CONFIG.products[key].name.toLowerCase():CONFIG.products[key].plural}`);
  if(!parts.length)return;
  for(const [key,amount] of Object.entries(made))did("make",key,amount);
  sound.play("recolher");
  notify(`+${parts.join(", ")} no Armazém! +${xp} XP`);
}

/* Estufa: tocar nela colhe o que ficou pronto e mostra os canteiros. As regras estão em src/game/greenhouse.js. */
const greenhousePanelElement=document.querySelector("#greenhousePanel");
const greenhousePanel=createGreenhousePanel(greenhousePanelElement,{
  async onSow(crop,wanted){
    const item=selectedItem;
    if(!item||!isGreenhouse(item))return;
    const {name,price}=CONFIG.crops[crop],amount=Math.min(wanted,canSow(state,item,crop)),missing=amount-(state.seeds[crop]||0);
    if(amount<1)return;
    if(amount>1&&missing>0&&!await ask(`${name}: plantar em ${plotCount(amount)}? ${missing===1?"A semente que falta custa":`As ${missing} sementes que faltam custam`} ${missing*price} moedas.`,"Plantar"))return;
    // A pergunta não para o jogo: as moedas podem ter mudado.
    const sown=state.items.includes(item)?sowBeds(state,item,crop,amount):0;
    if(!sown)return;
    did("plant",crop,sown);
    sound.play("plantar");
    persist();
  },
  onHarvest(){if(selectedItem)collectItem(selectedItem);},
  onMove:moveSelectedItem,
  onClose:hideItemActions
});
function openGreenhouse(item){
  itemActions.hidden=true;
  hint.hidden=true;
  greenhousePanel.show(state,item);
  greenhousePanel.update(state,item);
  renderer.revealItem(item,greenhousePanelElement.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-8);
  renderer.draw();
}
function reapGreenhouse(item){
  const {crops,xp}=reapBeds(state,item),parts=Object.entries(crops);
  if(!parts.length)return;
  for(const [crop,amount] of parts)did("harvest",crop,amount);
  sound.play("colher");
  notify(`Colheita da estufa: ${parts.map(([crop,amount])=>`${amount} ${CONFIG.crops[crop].emoji}`).join(" ")} +${xp} XP`,2600);
}
/* Banca de feira: tocar nela recebe pelo que já saiu e mostra o que dá para pôr à venda. */
const stallPanelElement=document.querySelector("#stallPanel");
const stallPanel=createStallPanel(stallPanelElement,{
  onStock(key,wanted){
    if(!selectedItem||!stockStall(state,selectedItem,key,wanted))return;
    sound.play("colocar",{volume:.6});
    persist();
  },
  onClear(slot){
    if(!selectedItem)return;
    const taken=clearLot(state,selectedItem,slot);
    if(!taken)return;
    const coins=countSales(taken.sales),{key,back}=taken;
    if(back)sound.play("recolher");
    persist();
    notify([back?`${GOODS[key].name}: ${back} de volta ao Armazém.`:"",coins?`Vendas da banca: +${coins} 🪙`:""].filter(Boolean).join(" "),2600);
  },
  onCollect(){if(selectedItem)collectItem(selectedItem);},
  onMove:moveSelectedItem,
  onStore:storeSelectedItem,
  onClose:hideItemActions
});
function openStall(item){
  itemActions.hidden=true;
  hint.hidden=true;
  stallPanel.show(item);
  stallPanel.update(state,item);
  renderer.revealItem(item,stallPanelElement.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-8);
  renderer.draw();
}
/** Conta as vendas para as missões e medalhas. Devolve o total em moedas. */
function countSales(sales){
  for(const {key,coins} of sales)did("sell",key,coins);
  return sales.reduce((sum,{coins})=>sum+coins,0);
}
function collectStall(item){
  const sales=takeSales(state,item),coins=countSales(sales);
  if(!coins)return;
  const amount=sales.reduce((sum,sale)=>sum+sale.amount,0);
  notify(`${amount===1?"1 produto vendido":`${amount} produtos vendidos`} na banca! +${coins} 🪙`,2600);
}
/** Conta, uma vez ao abrir o jogo, o que a banca vendeu enquanto ele estava fechado. */
let stallNews=state.items.some(item=>isStall(item)&&itemReady(item));
function tellStall(){
  if(!stallNews||!personIsFree())return;
  stallNews=false;
  const stall=state.items.find(item=>isStall(item)&&itemReady(item));
  if(stall)notify(`A banca vendeu ${itemReady(stall)===1?"1 produto":`${itemReady(stall)} produtos`} enquanto você estava fora. Toque nela para receber ${stallCoins(stall)} 🪙`,5000);
}
/** Uma vez só, para quem já tinha vacas antes da regra do bezerro. */
function tellMilkRule(){
  if(!state.milkNews||!personIsFree())return;
  delete state.milkNews;
  notify(`Novidade: agora a vaca dá leite quando tem bezerro. As suas continuam dando por mais ${formatTime(CONFIG.breeding.oldCowsMilk)}. Depois, coloque um boi ao lado delas. 🐂`,9000);
}
/* Vendedor viajante: chega na beira do terreno, vende o que não há na Loja e vai embora.
   As regras estão em src/systems/trader.js. */
const traderPanelElement=document.querySelector("#traderPanel"),traderBtn=document.querySelector("#traderBtn");
let traderClock=false; // o site já disse que dia é hoje, ou não respondeu
let lastBought=null; // enfeite comprado por último: escolhe o lugar depois da despedida
let traderArrived=false; // falta contar que ele chegou
const traderPanel=createTraderPanel(traderPanelElement,{
  onBuy(key,wanted){
    const bought=buyFromTrader(state,key,wanted),crop=CONFIG.crops[key];
    if(!bought)return;
    if(state.trader.sold){
      closeTrader();
      persist();
      if(!crop)lastBought=key;
      renderer.showTrader();
      const {when,from,to}=nextTrader(state);
      notify(`Obrigado, você levou tudo! Volto ${when}, das ${from}h às ${to}h. Tchau! 👋`,6000);
      return;
    }
    if(crop){
      persist();
      notify(`${bought===1?"1 semente":`${bought} sementes`} de ${crop.name.toLowerCase()}! Plante como as outras. 🌱`,2600);
      return;
    }
    closeTrader();
    persist();
    useStoredItem(key);
  },
  onClose:closeTrader
});
function openTrader(){
  if(!traderHere(state)||state.trader.sold||lakeTrip)return;
  finishPlotMode();finishGroup();cancelItemPlacement();finishFences();closeSeedPicker();hideAnimalActions();hideItemActions();hideFenceActions();hideWitherBar();
  state.trader.met=true;
  renderer.traderNews=traderArrived=false;
  hint.hidden=true;
  traderPanel.show();
  traderPanel.update(state);
  renderer.showTrader(traderPanelElement.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-8);
  saveGame(state);
}
function closeTrader(){
  if(!traderPanel.open)return;
  traderPanel.hide();
  hint.hidden=false;
}
/** moving: mostra a carroça chegando ou indo embora. */
function showVisitor(moving){
  const here=traderHere(state),{sold,met}=state.trader,left=moving&&!here&&!sold&&renderer.trader.here;
  renderer.trader.set(here,moving);
  if(here&&sold)renderer.trader.wave();
  renderer.traderNews=here&&(sold||!met);
  traderBtn.hidden=!here||sold;
  if(!here){traderArrived=false;closeTrader();}
  if(!here&&lastBought){
    const key=lastBought;
    lastBought=null;
    // Se a pessoa já foi fazer outra coisa, ele espera na Loja.
    if(!isBusy()&&personIsFree()&&document.body.classList.contains("mobile-view-farm"))useStoredItem(key);
  }
  if(left&&personIsFree()){
    const {when,from,to}=nextTrader(state);
    notify(`O vendedor viajante foi embora. Ele volta ${when}, das ${from}h às ${to}h. 🧳`,5000);
  }
}
function followVisitor(){
  // Espera os primeiros passos, para não chegar junto com tudo o que é novo.
  if(traderClock&&opened&&!guide.active&&followTrader(state)){traderArrived=true;saveGame(state);}
  showVisitor(opened);
  if(traderPanel.open)traderPanel.update(state);
  if(!traderArrived||!personIsFree()||!document.body.classList.contains("mobile-view-farm"))return;
  traderArrived=false;
  notify(`O vendedor viajante chegou e fica ${formatTime(Math.max(1,(state.trader.until-Date.now())/1000))}! Toque na carroça dele. 🧳`,5000);
}
traderBtn.addEventListener("click",()=>traderPanel.open?closeTrader():openTrader());
document.querySelector("#testTraderBtn").addEventListener("click",()=>{
  welcomeTrader(state,today().day,Date.now()+2*60*60*1000);
  traderArrived=true;
  setMobileView("farm");
  persist();
});
document.querySelector("#testStallBtn").addEventListener("click",()=>{
  const stall=state.items.find(item=>isStall(item)&&stallWaiting(item));
  if(!stall){notify("Ponha algum produto à venda na banca primeiro.");return;}
  for(const lot of stall.lots)if(lot)lot.since-=60*60*1000;
  persist();
  setMobileView("farm");
});

/* Obras: tocar na construção mostra o que falta entregar; o personagem leva o material até lá. */
const buildPanelElement=document.querySelector("#buildPanel");
const buildKey=item=>`build:${item.type}`;
/** Modelo da reforma que a janela mostra; null: a obra da construção escolhida. */
let reformModel=null;
const buildPanel=createBuildPanel(buildPanelElement,{
  onDeliver(){
    const item=selectedItem;
    if(!item||!(reformModel?canReform(state,item,reformModel):canDeliver(state,item)))return;
    const cell=cellBeside(item);
    if(!cell){notify(`Não foi possível chegar até ${CONFIG.items[item.type].name}.`);return;}
    queueFarmAction({type:"build",key:buildKey(item),item,model:reformModel,...cell});
    updateBuildPanel();
  },
  onMove:moveSelectedItem,
  onClose:hideItemActions
});
function updateBuildPanel(){
  if(!buildPanel.open)return;
  // A última etapa terminou com a janela aberta.
  if(!selectedItem||(reformModel?ownsModel(selectedItem,reformModel):isBuilt(selectedItem))){hideItemActions();return;}
  buildPanel.update(state,selectedItem,queuedFarmKeys.has(buildKey(selectedItem)),reformModel);
}
function openBuilding(item){
  itemActions.hidden=true;
  factoryPanel.hide();
  hint.hidden=true;
  buildPanel.show();
  updateBuildPanel();
  renderer.revealItem(item,buildPanelElement.getBoundingClientRect().top-renderer.canvas.getBoundingClientRect().top-8);
  renderer.draw();
}
function buildStage(item){
  if(!state.items.includes(item))return;
  const {name,seconds}=nextStage(item)||{};
  if(startStage(state,item)){sound.play("martelo");notify(`${name} em obras! Pronto em ${formatTime(seconds)}. 🔨`,2600);}
  else if(name)notify("Falta material para esta etapa.");
}
/** A reforma aparece na fazenda, com a casa à vista. */
function openReform(model){
  const house=state.items.find(item=>item.type==="house"&&isBuilt(item));
  if(!house)return;
  setMobileView("farm");
  hideItemActions();
  selectedItem=renderer.selectedItem=house;
  reformModel=model;
  openBuilding(house);
}
function buildHouse(house,model){
  if(!state.items.includes(house))return;
  const {name,seconds}=CONFIG.houses[model];
  if(startReform(state,house,model)){sound.play("martelo");notify(`${name} em obras! Pronto em ${formatTime(seconds)}. A cozinha continua funcionando. 🔨`,3400);}
  else notify("Falta material para a reforma.");
}
/** Volta, de graça, para um modelo que a pessoa já fez. */
function useHouse(model){
  const house=state.items.find(item=>item.type==="house");
  if(!house||!useModel(house,model))return;
  sound.play("colocar");
  persist();
  notify(`${CONFIG.houses[model].name} na fazenda! 🏡`);
}
function followReforms(){
  const finished=finishReforms(state);
  if(!finished.length)return;
  const {model,xp}=finished.at(-1);
  sound.play("pronto");
  persist();
  updateBuildPanel();
  notify(`${CONFIG.houses[model].name}: reforma terminada! 🎉 +${xp} XP`,5000);
}
/** Fecha as etapas que terminaram, também as que acabaram com o jogo fechado. */
function followBuildings(){
  followReforms();
  const finished=finishStages(state);
  paceAnimals(state);
  if(!finished.length)return;
  const {item,stage,xp}=finished.at(-1),{name,text}=CONFIG.items[item.type];
  sound.play("pronto");
  persist();
  notify(isBuilt(item)?`${name}: obra terminada! 🎉 ${text} +${xp} XP`:`${name}: ${stage.toLowerCase()} no lugar! Já pode fazer a próxima etapa. +${xp} XP`,isBuilt(item)?5000:3600);
}

let pendingLandSide=null;
const landConfirm=document.querySelector("#landConfirm");
const landConfirmTitle=document.querySelector("#landConfirmTitle");
const landConfirmPrice=document.querySelector("#landConfirmPrice");
const landConfirmBuy=document.querySelector("#landConfirmBuy");
function showLandPurchase(side){
  if(!["right","bottom"].includes(side))return;
  pendingLandSide=side;
  const cost=landPrice(state);
  landConfirmTitle.textContent=`Deseja comprar terreno ${side==="right"?"à direita":"na parte de baixo"}?`;
  setCoinText(landConfirmPrice,`🪙 ${cost.toLocaleString("pt-BR")} moedas`);
  landConfirmBuy.disabled=state.coins<cost;
  landConfirmBuy.textContent=state.coins<cost?"Moedas insuficientes":"Sim, comprar";
  landConfirm.hidden=false;
}
/** A Loja mostra a pergunta na própria fazenda, com o terreno à vista. */
function chooseLand(side){
  setMobileView("farm");
  showLandPurchase(side);
}
landConfirmBuy.addEventListener("click",()=>{
  const side=pendingLandSide;pendingLandSide=null;landConfirm.hidden=true;
  if(side)buyLand(side);
});
document.querySelector("#landConfirmCancel").addEventListener("click",()=>{pendingLandSide=null;landConfirm.hidden=true;});
const renderer=new FarmRenderer(
  document.querySelector("#farmCanvas"),
  showPlotActions,
  name=>notify(name==="house"?"Casa selecionada. Toque nela novamente e arraste para mudar de lugar.":"Celeiro selecionado. Toque nele novamente e arraste para mudar de lugar."),
  (name,position)=>{saveGame(state);notify(name==="house"?"Casa reposicionada!":"Celeiro reposicionado!");},
  name=>notify(name==="house"?"Movendo a casa… solte no novo local.":"Movendo o celeiro… solte no novo local."),
  placeFence,
  finishFenceMove,
  showFenceActions,
  null,
  ()=>{fenceActions.hidden=true;hint.textContent="Arrastando cerca… solte no novo local para confirmar.";hint.classList.add("fence-active");},
  (phase,animal)=>{const {name,one}=CONFIG.animals[animal.type];if(phase==="start"){hint.textContent=`${name.toUpperCase()}: arraste para mudar de lugar.`;hint.classList.add("fence-active");}else if(phase==="blocked"){hint.textContent=`Escolha um espaço livre para ${one}.`;hint.classList.remove("fence-active");notify(`Esse espaço está ocupado. ${name} de volta ao lugar.`);}else{saveGame(state);hint.textContent=`${name} no lugar novo!`;hint.classList.remove("fence-active");notify(`${name} no lugar novo!`);}},
  placePlot,
  movePlot,
  tree=>{saveGame(state);notify(tree.type==="palm"?"Coqueiro reposicionado!":"Árvore reposicionada!");},
  ()=>{renderer.selectedPond=true;pondActions.hidden=false;pondActions.dataset.mode="selected";},
  ()=>{saveGame(state);renderer.selectedPond=false;pondActions.hidden=true;notify("Lagoa reposicionada!");},
  showAnimalActions,
  queueCoolerCollection,
  moveCooler,
  showLandPurchase,
  ()=>{saveGame(state);notify("Placa reposicionada!");},
);


const characterPicker=createCharacterPicker(CONFIG.characters,pickCharacter);
function showCharacter(){
  characterPicker.update(state.character);
  document.querySelector("#moreSkins").innerHTML=skinSwatches(state);
  // Uma cópia: trocar de roupa é sempre um visual novo para o desenho.
  renderer.setCharacter(state.character||"man",{...lookOf(state)});
}
/* Roupas da Loja e cor de pele. */
function buyPiece(key){
  if(owns(state,key)||lockedByLevel("clothes",key))return;
  const {name,price}=CONFIG.clothes[key];
  if(!buyClothes(state,key)){notify(`Faltam ${price-state.coins} moedas para comprar: ${name}.`);return;}
  persist();
  showCharacter();
  notify(`${name}: comprado e já no corpo! 👋`);
}
function wearClothes(key){
  if(!wear(state,key))return;
  persist();
  showCharacter();
}
function pickSkin(key){
  if(!setSkin(state,key))return;
  persist();
  showCharacter();
}
document.querySelector("#moreSkins").addEventListener("click",event=>{
  const swatch=event.target.closest("button[data-value]");
  if(!swatch)return;
  pickSkin(swatch.dataset.value);
  document.querySelector(`#moreSkins [data-value="${swatch.dataset.value}"]`).focus({preventScroll:true});
});
function pickCharacter(key){
  if(key===state.character)return;
  state.character=key;
  saveGame(state);
  showCharacter();
  notify(`${CONFIG.characters[key].name} na fazenda! 👋`);
}
showCharacter();

/* Pedidos dos vizinhos e níveis. */
const ordersPanel=createOrdersPanel(state,{
  deliver(slot){
    const order=deliverOrder(state,slot);
    if(!order)return;
    did("order");
    if(slot==="daily")did("special");
    guide.did("sell");
    persist();
    notify(`${CONFIG.neighbors[order.who].name} agradece! +${order.coins} 🪙 +${order.xp} XP`);
  },
  dismiss(slot){
    if(!dismissOrder(state,slot))return;
    persist();
    notify("Pedido dispensado. Logo chega outro.");
  }
});
document.querySelector("#levelStat").addEventListener("click",()=>{
  setMobileView("orders");
  document.querySelector("#ordersPanel").scrollIntoView({block:"nearest"});
});

/* Missões do dia e medalhas. */
const goalsPanel=createGoalsPanel({
  onOpen(tab){setMobileView("orders");goalsPanel.show(tab);},
  onGrow:growStorage,
  onMission(slot){
    const prize=takeMission(state,slot);
    if(!prize)return;
    sound.play("presente");
    persist();
    notify(`${slot==="bonus"?"As três do dia! ":"Prêmio recebido! "}+${prize.coins} 🪙 +${prize.xp} XP`);
  },
  onMedal(ids){
    const prizes=ids.map(id=>({id,...takeMedal(state,id)})).filter(({tier})=>tier);
    if(!prizes.length)return;
    const total=name=>prizes.reduce((sum,prize)=>sum+prize[name],0),[{id,tier}]=prizes;
    sound.play("presente");
    persist();
    notify(`${prizes.length===1?`${CONFIG.medals[id].name}: medalha de ${TIERS[tier-1]}!`:`${prizes.length} medalhas recebidas!`} +${total("coins")} 🪙 +${total("xp")} XP`,2600);
  },
  onNews(){sound.play("pronto");}
});
let latePrize=null; // o que as missões de ontem pagaram sozinhas e ainda não foi contado à pessoa
/** Chegada das missões de um dia novo e medalhas que dependem de como a fazenda está. */
function followGoals(){
  const late=refreshMissions(state);
  if(late)latePrize=late;
  measureMedals(state);
}
/** Livre para ver um aviso que não tem pressa. */
const personIsFree=()=>opened&&!guide.active&&!lakeTrip&&document.querySelector("#levelUp").hidden&&!document.querySelector(WINDOW_OPEN);
/** Avisos das missões e medalhas. */
function tellGoals(){
  if(!personIsFree())return;
  if(latePrize){
    notify(`Prêmio das missões de ontem: +${latePrize.coins} 🪙 +${latePrize.xp} XP`,4200);
    latePrize=null;
  }
  // Com a tela das missões aberta, tudo já está à vista.
  if(!document.body.classList.contains("mobile-view-orders"))goalsPanel.tellNews(state);
}
document.querySelector("#testMissionsBtn").addEventListener("click",()=>{
  state.missions.list.forEach(mission=>{mission.count=mission.goal;});
  for(const key of growingStores(state))state.storageTasks[key].counts=state.storageTasks[key].counts.map(()=>1e6);
  persist();
  notify("Missões de hoje cumpridas! Receba no botão 🎯.",2600);
});
document.querySelector("#testNewMissionsBtn").addEventListener("click",()=>{
  // As de agora passam a ser as de ontem: o que estava cumprido é pago.
  Object.assign(state.missions,{day:0,checked:true});
  persist();
  goalsPanel.hideNews();
  setMobileView("orders");
  goalsPanel.show("missions");
});
document.querySelector("#testMedalsBtn").addEventListener("click",()=>{
  for(const id of MEDALS){
    const next=CONFIG.medals[id].goals.find(goal=>goal>medalCount(state,id));
    if(next)state.medals.counts[id]=next;
  }
  persist();
  goalsPanel.hideNews();
  setMobileView("orders");
  goalsPanel.show("medals");
});

/* Presente diário. A janela se abre sozinha só quando a pessoa chega, nunca no meio do jogo. */
const GIFT_WAIT=6000; // com sinal ruim, o presente não fica preso esperando a conta
const giftPanel=createGiftPanel({
  async onTake(){
    // Outro aparelho da mesma conta pode já ter aberto o de hoje.
    const free=await Promise.race([cloud.refresh(),new Promise(resolve=>setTimeout(resolve,GIFT_WAIT,true))]);
    if(!free){giftPanel.close();return null;}
    const reward=takeGift(state);
    if(reward){sound.play("presente");persist();cloud.changed();}
    return reward;
  },
  onPlace:useStoredItem
});
document.querySelector("#testBuildGoodsBtn").addEventListener("click",()=>{
  // Completa o que falta para a obra inteira de cada construção.
  const wanted={};
  let coins=0;
  const works=[...Object.values(CONFIG.items).flatMap(({stages})=>stages||[]),...Object.values(CONFIG.houses).filter(({needs})=>needs)];
  for(const stage of works){
    coins+=stage.coins;
    for(const [key,amount] of Object.entries(stage.needs))wanted[key]=(wanted[key]||0)+amount;
  }
  for(const [key,amount] of Object.entries(wanted))state.inventory[key]=Math.max(state.inventory[key]||0,amount);
  state.coins=Math.max(state.coins,coins);
  persist();
  notify("Material das obras no Armazém! 📦");
});
document.querySelector("#testBuildBtn").addEventListener("click",()=>{
  const working=state.items.filter(item=>isUnderWork(item)||reforming(item));
  if(!working.length){notify("Nenhuma etapa em obras agora.");return;}
  working.forEach(item=>{(item.reform||item).readyAt=Date.now();});
  followBuildings();
});
document.querySelector("#testCalfBtn").addEventListener("click",()=>{
  const waiting=state.animals.filter(animal=>animal.pregnantUntil||animal.growsAt);
  if(!waiting.length){notify("Nenhuma vaca prenhe nem bezerro na fazenda.");return;}
  // Uma fase por toque: quem está para nascer nasce, e quem já nasceu cresce.
  waiting.forEach(animal=>{
    // A mãe acompanha: descansa e dá leite contando de quando o bezerro cresceu.
    const mother=motherOf(state,animal);
    if(mother){weanMother(state,animal);mother.restUntil=Date.now();}
    animal[animal.growsAt?"growsAt":"pregnantUntil"]=Date.now();
  });
  followAnimals();
});
document.querySelector("#testDuckBtn").addEventListener("click",()=>{
  followDucks();
  const waiting=state.animals.filter(animal=>animal.hatchAt||ducklingsOf(animal));
  if(!waiting.length){notify(state.animals.some(({type})=>type==="drake")?"Nenhuma ninhada agora.":"Falta um pato macho ou uma pata na fazenda.");return;}
  // Uma fase por toque: quem está para nascer nasce, e os patinhos crescem.
  waiting.forEach(animal=>{animal[animal.hatchAt?"hatchAt":"fledgeAt"]=Date.now();});
  followDucks();
});
document.querySelector("#testDryBtn").addEventListener("click",()=>{
  transferReadyMilk();
  const cows=state.animals.filter(animal=>animal.type==="cow"&&!isDry(animal));
  if(!cows.length){notify("Nenhuma vaca está dando leite agora.");return;}
  cows.forEach(cow=>{cow.milkUntil=Date.now();});
  followAnimals();
});
/** Faz de conta que as plantas ficaram prontas há `seconds`. */
function ageCrops(plots,seconds){
  if(!plots.length){notify("Não há plantas para isso agora.");return;}
  for(const plot of plots)plot.plantedAt=Date.now()-(plotSeconds(plot)+seconds)*1000;
  followWithering();
  persist();
  setMobileView("farm");
}
document.querySelector("#testGoldenBtn").addEventListener("click",()=>{
  const plots=state.plots.filter(plot=>plot.crop&&!plotWithered(plot));
  if(!plots.length){notify("Não há plantas para isso agora.");return;}
  plots.forEach(plot=>{plot.golden=true;});
  persist();
  setMobileView("farm");
});
document.querySelector("#testRipeBtn").addEventListener("click",()=>{
  const beds=state.items.filter(isGreenhouse).flatMap(item=>item.beds);
  beds.forEach(bed=>{bed.readyAt=Math.min(bed.readyAt,Date.now());});
  const plots=state.plots.filter(plot=>plot.crop&&!plotWithered(plot)&&!plotReady(plot));
  if(plots.length||!beds.length)ageCrops(plots,0);
  else{persist();setMobileView("farm");}
});
document.querySelector("#testWiltBtn").addEventListener("click",()=>ageCrops(state.plots.filter(plotReady),CONFIG.withering.after-CONFIG.withering.warnBefore));
document.querySelector("#testWitherBtn").addEventListener("click",()=>ageCrops(state.plots.filter(plotReady),CONFIG.withering.after));
document.querySelector("#testTreeBtn").addEventListener("click",()=>{
  const trees=state.items.filter(isTree);
  if(!trees.length){notify("Plante uma muda primeiro. Elas estão na Loja, em Árvores.");return;}
  // Quem está crescendo fica adulta; quem já é adulta se enche de frutas.
  trees.forEach(tree=>{const {seconds,max}=CONFIG.items[tree.type].makes;tree.since=Date.now()-(growthLeft(tree)?0:seconds*max*1000);});
  persist();
  notify("O tempo passou para as árvores! 🌳");
});
document.querySelector("#testFindsBtn").addEventListener("click",()=>{
  if(!growFinds(state)){notify("Já há muitos cogumelos. Recolha alguns primeiro. 🍄");return;}
  persist();
  setMobileView("farm");
  notify("Nasceram cogumelos na beira da mata! 🍄");
});
document.querySelector("#testGiftBtn").addEventListener("click",()=>{
  Object.assign(state.dailyGift,{day:0,before:0,checked:true});
  persist();
  giftPanel.open();
});
let giftOffer=false;
/** Janela que espera uma resposta, ou a abertura do jogo. */
const WINDOW_OPEN="dialog[open],.character-choice:not([hidden]),.opening:not([hidden])";
/** No meio de alguma coisa que uma janela atrapalharia. */
const isBusy=()=>lakeTrip||activeFarmAction||seedPicker.open||state.plotMode||state.fenceMode||renderer.itemGhost||renderer.plotGroup||renderer.area||selectedItem||selectedAnimal;
function offerGift(){
  if(!giftOffer||guide.active||document.querySelector(WINDOW_OPEN))return;
  giftOffer=false;
  if(!isBusy()&&document.body.classList.contains("mobile-view-farm")&&giftStatus(state)==="ready")giftPanel.open();
}
/** Depois que a conta respondeu, para não oferecer o que já foi aberto em outro aparelho. */
async function arrive(){await cloud.settled();giftOffer=traderClock=true;}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(arrive);});

renderer.sweepTask=plot=>plotReady(plot)?"harvest":!plot.crop&&armedSeed?"plant":null;
renderer.onPlotSweep=(plot,task)=>{
  if(task==="select")pickPlot(plot);
  else if(task==="sow")markSow(plot,armedSeed,renderer.gesture||seedDrag);
  else if(task==="plant")plantSeed(plot);
  else if(plotReady(plot))queueFarmAction({type:"harvest",col:plot.col,row:plot.row});
};
renderer.plotCellFree=(col,row)=>!plotCellBlocker(col,row);
renderer.groupCellFree=(col,row)=>!plotCellBlocker(col,row,null,renderer.plotGroup.plots);
renderer.onGroupMove=showGroupBar;
/* Selecionar: marcar uma área, como um curral, e levar tudo o que está nela de uma vez.
   As contas estão em src/game/area.js e os botões, em src/ui/areaBar.js. */
const areaMode=createAreaMode({
  renderer,getState:()=>state,
  prepare(){
    if(lakeTrip)stopFishing();
    finishPlotMode();finishGroup();cancelItemPlacement();finishFences();closeSeedPicker();hideAnimalActions();hideItemActions();closeTrader();hideFenceActions();hideWitherBar();
    renderer.selectedPlotIndex=renderer.armedPlotIndex=renderer.selectedAnimalIndex=null;renderer.selectedCooler=false;
    setMobileView("farm");
    hint.hidden=true;
  },
  onEnd(){hint.hidden=false;},
  onPlace(area){
    const {things,move}=area,tasks=[activeFarmAction,...actionQueue].filter(Boolean);
    // As tarefas da fila vão junto: as dos canteiros contam pelo espaço.
    const spots=new Set([...things].filter(thing=>state.plots.includes(thing)).map(({col,row})=>`${col}:${row}`));
    for(const task of tasks)if(isPlotAction(task)?spots.has(farmActionKey(task)):things.has(task.item)||task.type==="cooler"&&things.has(state.dairyCooler)){task.col+=move.col;task.row+=move.row;}
    const replaced=moveArea(state,area,renderer.gridSize());
    queuedFarmKeys.clear();
    for(const task of tasks)queuedFarmKeys.add(farmActionKey(task));
    replaced.forEach(restock);
    for(const thing of things)if(state.animals.includes(thing))renderer.strolls.settle(thing);
    makeRoomForPlayer(things);
    showQueuedPlots();
    sound.play("colocar");
    persist();
    notify(replaced.length?`Tudo no lugar novo! ${replaced.length===1?"A cerca que estava ali voltou":`${replaced.length} cercas que estavam ali voltaram`} para a Loja.`:"Tudo no lugar novo!",replaced.length?3400:undefined);
  }
});
/** Quem estava bem onde alguma coisa foi posta passa para o lado dela. */
function makeRoomForPlayer(things){
  if(renderer.playerMove)return;
  const {left,top}=renderer.gridSize(),here={col:Math.round(state.player.col),row:Math.round(state.player.row)};
  const covered=[...things].some(thing=>!("side" in thing)&&cellsOf(state,thing).some(({col,row})=>col===here.col&&row===here.row));
  const free=covered&&renderer.playerCellBlocked(here.col,here.row,left,top)?renderer.nearestFreeCell(here):null;
  if(free)state.player={...state.player,...free};
}
document.querySelectorAll("[data-start-area]").forEach(button=>button.addEventListener("click",areaMode.start));
renderer.canSow=plotSowable;
renderer.itemCellFree=(col,row)=>!itemSpotBlocker(renderer.itemGhost.type,col,row,renderer.itemGhost);
renderer.itemCellEmpty=(col,row)=>{
  const {type,item,guests}=renderer.itemGhost;
  return !plotCellBlocker(col,row,item,null,false,isMachine({type})?state.items.filter(isGarage):guests);
};
renderer.isTending=animal=>[activeFarmAction,...actionQueue].some(task=>task&&(task.item===animal||task.type==="milk"&&state.animals[task.animalIndex]===animal));
renderer.onItemTap=item=>{
  // No caminho dá para andar, como no gramado.
  if(isPath(item))renderer.movePlayerTo(item.col,item.row);
  showItemActions(item);
};
/* Carinho no cachorro e no gato: o personagem vai até ele e passa a mão na cabeça dele. */
renderer.onDogTap=()=>{sound.animal("dog");notify("Au au! 🐶");queueFarmAction({type:"pet",pet:"dog"});};
renderer.onCatTap=()=>{sound.animal("cat");notify("Miau! 🐱");queueFarmAction({type:"pet",pet:"cat"});};
renderer.isCallingPet=kind=>activeFarmAction?.type==="pet"&&activeFarmAction.pet===kind;
/** De onde fazer o carinho: daqui mesmo, se ele está perto, ou de um espaço ao lado dele. */
function besidePet(kind){
  const {[kind]:pet,player}=state,{left,top}=renderer.gridSize(),here={col:Math.round(player.col),row:Math.round(player.row)};
  if(!renderer.onPier()&&Math.hypot(pet.col-player.col,pet.row-player.row)<1.6)return here;
  // Na casinha ou no cantinho, é pela frente.
  const {door}=renderer[kind];
  if(door&&insideFarm(door.col,door.row)&&!renderer.playerCellBlocked(door.col,door.row,left,top))return door;
  return cellBeside(pet)||{col:Math.round(pet.col),row:Math.round(pet.row)};
}
/* Cogumelos depois da chuva: o personagem vai até a beirada do terreno mais perto e recolhe. */
renderer.onFindTap=spot=>{
  const {cols,rows,left,top}=renderer.gridSize(),{col,row}=FIND_SPOTS[spot],inside=(value,size)=>Math.max(0,Math.min(size-1,Math.round(value)));
  queueFarmAction({type:"find",key:`find:${spot}`,spot,col:inside(col,cols)-left,row:inside(row,rows)-top});
};
/* Perigos: corvos, ratinho e lobo. As regras estão em src/systems/dangers.js. */
renderer.isNight=isNight; // com a fazenda escura, corvos e passarinhos dormem
renderer.isNaturalNight=isNaturalNight; // e o lobo ataca mais, mas só na noite de verdade
renderer.onThreatTap=()=>{
  // Da cabine, a buzina resolve.
  if(renderer.drive&&renderer.dangers.threats.length){sound.play("buzina");renderer.dangers.shoo();return;}
  const [threat]=renderer.dangers.threats;
  if(!threat)return;
  const place=threat.plot||cellBeside(threat.coop);
  if(!place){notify("Não há caminho livre até lá.");return;}
  queueFarmAction({type:"shoo",col:place.col,row:place.row});
};
const cropName=key=>CONFIG.crops[key].name.toLowerCase();
const DANGER_NEWS={
  crow:{
    coming:({crop})=>`Corvos na plantação de ${cropName(crop)}! Toque neles para espantar. 🐦`,
    eaten:({crop})=>`Os corvos comeram um pé de ${cropName(crop)}. Um espantalho por perto protege. 🐦`,
    scared:{player:"Xô, corvos! Plantação salva. 👏",scarecrow:"O espantalho pôs os corvos para correr! 👏"}
  },
  mouse:{
    coming:({crop})=>`Um ratinho na plantação de ${cropName(crop)}! Toque nele para espantar. 🐭`,
    eaten:({crop})=>`O ratinho comeu um pé de ${cropName(crop)}. Com um gato na fazenda, ele não fica. 🐭`,
    scared:{player:"Xô, ratinho! Plantação salva. 👏",cat:"O gato pôs o ratinho para correr! 🐱"}
  },
  wolf:{
    coming:()=>"Um lobo está rondando o galinheiro! Toque nele para espantar. 🐺",
    scared:{player:"Xô, lobo! As galinhas estão a salvo. 👏",dog:"O cachorro pôs o lobo para correr! 🐶"}
  }
};
renderer.onDanger=(name,data)=>{
  if(name==="hens"){
    sound.animal("hen");
    persist();
    const minutes=Math.round(CONFIG.dangers.wolf.scareSeconds/60);
    notify(`${data.taken?"O lobo levou uma galinha! As outras":"O lobo assustou as galinhas, e elas"} ficam ${minutes} min sem botar. Um cachorro protege. 🐺`,4200);
    return;
  }
  const news=DANGER_NEWS[data.kind];
  if(name==="coming")sound.animal(data.kind);
  if(name==="scared"){if(data.by==="player"){did("shoo");persist();}if(data.by==="dog"||data.by==="cat")sound.animal(data.by);notify(news.scared[data.by],2600);return;}
  // Quem já está protegido recebe só a boa notícia.
  if(name==="coming"){if(!data.guarded&&!(data.kind==="mouse"&&state.cat)&&!(data.kind==="wolf"&&state.dog))notify(news.coming(data),3400);return;}
  persist();
  notify(news.eaten(data),4200);
};
renderer.onItemCollect=collectItem;
renderer.onAnimalCollect=index=>{sound.animal(state.animals[index]?.type);collectFromAnimal(index);};

/* Pesca: tocar no lago leva o personagem até a ponta do píer e abre a pescaria. As regras estão
   em src/systems/fishing.js. */
let lakeTrip=false;       // a caminho do lago ou pescando
const fishingPanelElement=document.querySelector("#fishingPanel");
const fishingConditions=()=>({night:isNaturalNight(),rain:isWatering()});
const fishingPanel=createFishingPanel(fishingPanelElement,{
  onPress:()=>renderer.fishing?.press(),
  onRelease:()=>renderer.fishing?.release(),
  onClose:()=>stopFishing()
});
const fishAlbum=createFishAlbum({getState:()=>state});
fishAlbum.update(state);
/** Parte da tela que sobra para o lago: acima do painel ou, com o celular deitado, ao lado dele. */
function lakeWindow(){
  const canvas=renderer.canvas.getBoundingClientRect(),panel=fishingPanelElement.getBoundingClientRect(),{top,left}=renderer.insets;
  const beside=document.documentElement.classList.contains("wide");
  return {left:left+6,top:top+8,right:beside&&panel.width?panel.left-canvas.left-8:renderer.width-6,bottom:beside||!panel.height?renderer.height-8:panel.top-canvas.top-8};
}
function goFishing(){
  if(lakeTrip)return;
  if(renderer.dangers.visit){notify("Primeiro cuide do bicho que está na fazenda!");return;}
  finishPlotMode();finishGroup();cancelItemPlacement();finishFences();closeSeedPicker();hideAnimalActions();hideItemActions();closeTrader();hideFenceActions();
  lakeTrip=true;
  const spot=renderer.pierTip();
  hint.hidden=true;
  // O painel já aparece no caminho: a câmera sabe onde parar e nada muda de lugar na chegada.
  fishingPanel.show();
  showFishing(new FishingSession({cast:CAST,conditions:fishingConditions,canCast:()=>false,pick:()=>null}));
  renderer.glide(()=>renderer.frameLake(lakeWindow));
  queueFarmAction({type:"fish",...spot});
  // Sem caminho, ou com outra tarefa antes: a fila cuida do resto.
  if(!activeFarmAction&&!queuedFarmKeys.has("fish"))stopFishing();
}
function showFishing(session){
  const {night,rain}=fishingConditions();
  fishingPanel.update(state,session,{night,raining:rain});
}
function startFishing(){
  if(!lakeTrip){finishFarmAction();return;}
  const session=renderer.fishing=new FishingSession({
    cast:CAST,conditions:fishingConditions,
    canCast:()=>state.lake.fish>0,
    pick:()=>chooseFish(state,fishingConditions()),
    onCatch(key,kilos){
      const result=keepFish(state,key,kilos);
      did("fish",key);
      queueMicrotask(persist);
      return result;
    },
    onPhase(phase){
      if(renderer.fishing!==session)return;
      if(phase==="bite")navigator.vibrate?.(70);
      const heard={wait:"agua",bite:"fisgada",caught:"pronto"}[phase];
      if(heard)sound.play(heard);
      showFishing(session);
    }
  });
  renderer.onFishingFrame=fishingPanel.frame;
  showFishing(session);
}
function stopFishing(){
  if(!lakeTrip)return;
  lakeTrip=false;
  renderer.fishing=null;
  fishingPanel.hide();
  hint.hidden=false;
  renderer.leaveLake();
  if(activeFarmAction?.type==="fish"&&!renderer.playerMove)finishFarmAction();
  // Sem outra tarefa esperando, volta para o terreno, onde dá para ver o personagem.
  if(!activeFarmAction&&!renderer.playerMove&&renderer.onPier()){
    const {left,top}=renderer.gridSize(),row=Math.round(state.player.row);
    const col=[0,1,2,3].map(step=>step-left).find(col=>!renderer.playerCellBlocked(col,row,left,top));
    if(col!==undefined)renderer.movePlayerTo(col,row);
  }
}
renderer.onLakeTap=goFishing;
renderer.onTraderTap=openTrader;
document.querySelector("#fishBtn").addEventListener("click",()=>lakeTrip?stopFishing():goFishing());
document.querySelector("#fillLakeBtn").addEventListener("click",()=>{
  Object.assign(state.lake,{fish:CONFIG.fishing.capacity,since:Date.now()});
  persist();
  notify("Lago cheio de peixes! 🎣");
});
renderer.onPlotStrokeEnd=finishPlotStroke;
renderer.measureBar=()=>{
  const canvas=renderer.canvas.getBoundingClientRect();
  const bar=[plotBar,fenceBar,itemPlaceBar,groupBar,areaMode.bar].find(bar=>!bar.hidden)?.getBoundingClientRect();
  return bar?.height&&bar.top>canvas.top+canvas.height/2?bar.top-canvas.top:Infinity;
};
renderer.onGroundTap=()=>{if(seedPicker.open)closeSeedPicker();};

// Moedas e navegação ficam por cima da fazenda. Tudo é medido em relação ao
// próprio desenho: durante a abertura, a altura informada pela janela pode vir errada.
renderer.measureInsets=canvas=>{
  const stats=document.querySelector(".stats").getBoundingClientRect(),nav=document.querySelector(".mobile-nav").getBoundingClientRect();
  const wide=document.documentElement.classList.contains("wide");
  return {
    top:stats.height?stats.bottom-canvas.top:0,
    bottom:wide?8:nav.height?canvas.bottom-nav.top:0,
    // Deitado, o menu fica recolhido em um botão no canto e só passa por cima enquanto está aberto.
    left:0
  };
};

// Virar o aparelho muda a forma da tela: enquadra os canteiros de novo.
let wideScreen=null;
function fitScreen(){
  applyShape();
  renderer.resize();
  const wide=document.documentElement.classList.contains("wide");
  if(wide!==wideScreen&&wideScreen!==null&&renderer.canvas.offsetParent)renderer.resetCamera();
  wideScreen=wide;
}
fitScreen();
window.addEventListener("resize",fitScreen);
window.addEventListener("pageshow",fitScreen);
onScreenShape(fitScreen);

// Só aparece para quem saiu da tela cheia, para voltar com um toque.
const fullscreenBtn=document.querySelector("#fullscreenBtn");
fullscreenBtn.addEventListener("click",enterFullscreen);
onFullscreenChange(()=>{fullscreenBtn.hidden=!canFullscreen||isFullscreen();});

// No celular a dica aparece, dá o recado e sai da frente.
let hintTimer;
function showHint(){hint.classList.remove("faded");clearTimeout(hintTimer);hintTimer=setTimeout(()=>hint.classList.add("faded"),6000);}
new MutationObserver(showHint).observe(hint,{childList:true});
if(state.xp>0||state.level>1)hint.classList.add("faded");else showHint();

window.addEventListener("farm:player-moved",event=>{if(event.detail!==renderer)return;if(activeFarmAction)animateFarmAction(activeFarmAction);else processFarmQueue();saveGame(state);});
 window.addEventListener("farm:planting-finished",({detail})=>{if(detail===renderer)finishFarmAction();});

const pondActions=document.querySelector("#pondActions");
document.querySelector("#pondRemoveBtn").addEventListener("click",()=>{
  if(!state.pond)return;
  state.pond=null;renderer.selectedPond=false;pondActions.hidden=false;pondActions.dataset.mode="add";
  saveGame(state);renderer.setState(state);notify("Lagoa removida do cenário.");
});
document.querySelector("#pondAddBtn").addEventListener("click",()=>{
  if(state.pond)return;
  state.pond=structuredClone(initial.pond);renderer.selectedPond=false;pondActions.hidden=true;
  saveGame(state);renderer.setState(state);notify("Lagoa adicionada novamente!");
});
document.querySelector("#pondCloseBtn").addEventListener("click",()=>{pondActions.hidden=true;renderer.selectedPond=false;renderer.setState(state);});

document.querySelector("#fenceMoveBtn").addEventListener("click",moveSelectedFence);
document.querySelector("#fenceStoreBtn").addEventListener("click",storeSelectedFence);
document.querySelector("#fenceCancelBtn").addEventListener("click",hideFenceActions);
const mobileNavItems=document.querySelectorAll(".mobile-nav-item");
function setMobileView(view){
  closeMenu();
  document.body.classList.remove("mobile-view-farm","mobile-view-shop","mobile-view-warehouse","mobile-view-orders","mobile-view-help");
  document.body.classList.add(`mobile-view-${view}`);
  if(view!=="farm"){
    if(seedPicker.open)closeSeedPicker();
    finishPlotMode();
    finishGroup();
    cancelItemPlacement();
    hideAnimalActions();
    hideItemActions();
    closeTrader();
    hideWitherBar();
    stopFishing();
    finishFences();
  }
  mobileNavItems.forEach(button=>{
    const active=button.dataset.view===view;
    button.classList.toggle("active",active);
    if(active) button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
  moreMenu.close();
  if(view==="orders"){goalsPanel.hideNews();goalsPanel.show("orders");}
  if(view==="warehouse")resetWarehouse();
  // Atualiza a loja sempre que ela for aberta, refletindo o estoque e a cultura ativa.
  if(view!=="farm") renderUI(state,uiHandlers);
  window.scrollTo({top:0,behavior:"smooth"});
  scrollPanelsToTop();
}
/** Cada tela rola em um lugar: a página, .app (celular girado pelo jogo) ou a janela (computador). */
function scrollPanelsToTop(){
  document.querySelectorAll(".app,.panel-card").forEach(element=>element.scrollTo({top:0}));
}
/** Outra aba da Loja começa do primeiro item. */
function shopCategoryChanged(){
  window.scrollTo({top:0});
  scrollPanelsToTop();
}
mobileNavItems.forEach(button=>button.addEventListener("click",()=>setMobileView(button.dataset.view)));

// Celular deitado: na fazenda, o menu fica recolhido e abre no botão ☰. Fecha ao escolher ou ao tocar fora.
const mobileNav=document.querySelector("#mobileNav"),menuToggle=document.querySelector("#menuToggle");
const menuOpen=()=>document.documentElement.classList.contains("menu-open");
function closeMenu(){document.documentElement.classList.remove("menu-open");}
menuToggle.addEventListener("click",()=>{
  document.documentElement.classList.add("menu-open");
  mobileNavItems[0].focus({preventScroll:true});
});
document.addEventListener("pointerdown",event=>{if(menuOpen()&&!mobileNav.contains(event.target))closeMenu();},true);
onScreenShape(closeMenu);

// No computador cada parte é uma janela por cima da fazenda: fecha no ✕, clicando fora dela ou com Esc.
const sidePanel=document.querySelector(".side-panel");
sidePanel.addEventListener("click",event=>{
  if(event.target===sidePanel||event.target.closest(".panel-close"))setMobileView("farm");
});
/** Esc fecha uma coisa de cada vez, a que está mais na frente. */
function closeFront(){
  if(menuOpen()){closeMenu();menuToggle.focus({preventScroll:true});}
  else if(visitView.open)document.querySelector("#visitBack").click();
  else if(!document.body.classList.contains("mobile-view-farm"))setMobileView("farm");
  else if(!landConfirm.hidden)document.querySelector("#landConfirmCancel").click();
  else if(lakeTrip)stopFishing();
  else if(renderer.itemGhost)cancelItemPlacement();
  else if(state.fenceMode)finishFences();
  else if(state.plotMode)finishPlotMode();
  else if(areaMode.open)areaMode.back();
  else if(renderer.plotGroup)renderer.plotGroup.move?carryGroup(false):finishGroup();
  else if(seedPicker.open)closeSeedPicker();
  else if(!witherBar.hidden)hideWitherBar();
  else if(plotActions.hidden&&fenceActions.hidden&&!selectedAnimal&&!selectedItem)leaveFullscreen();
  else{
    if(!plotActions.hidden)document.querySelector("#plotCloseBtn").click();
    if(!fenceActions.hidden)hideFenceActions();
    hideAnimalActions();
    hideItemActions();
  }
}
// Na captura, para chegar antes das janelas que já tratam o Esc sozinhas (conta, presente e clima).
document.addEventListener("keydown",event=>{
  if(event.key==="Escape"&&!document.querySelector(WINDOW_OPEN))closeFront();
},true);

/* Primeiros passos: plantar, colher e vender, para quem está começando. */
const guide=createGuide({
  getState:()=>state,renderer,
  armedSeed:()=>armedSeed,
  queued:plot=>queuedFarmKeys.has(`${plot.col}:${plot.row}`),
  paused:()=>!state.character||visitView.open||lakeTrip||!!renderer.drive||state.plotMode||state.fenceMode||!!renderer.itemGhost||!!renderer.plotGroup||!!renderer.sowPlan||!!renderer.area||!landConfirm.hidden||!!document.querySelector(WINDOW_OPEN),
  save:()=>saveGame(state),
  gift:()=>giftStatus(state)==="ready",
  onEnd(openGift){
    giftOffer=false;
    setMobileView("farm");
    if(openGift)giftPanel.open();
  }
});
document.querySelector("#guideAgainBtn").addEventListener("click",()=>{
  setMobileView("farm");
  guide.restart();
});

/* Abertura com JOGAR, tela cheia e instalação. */
const opening=createOpening({
  account:()=>({phase:cloud.view.phase,started:!!state.character}),
  openLogin:()=>accountPanel.openLogin()
});

/* Clima: o da cidade de quem joga, com permissão, ou o do jogo. */
let opened=false; // já passou da abertura
opening.entered.then(()=>{opened=true;});
const weatherBtn=document.querySelector("#weatherBtn"),weatherNote=document.querySelector("#weatherNote");
let lastWeather=null;
let findNews=false; // cogumelos que nasceram e ainda não foram anunciados
// A chuva que caiu com o jogo fechado espera um instante pelas notícias da cidade.
let weatherSettled=false;
const localWeather=createLocalWeather(real=>{
  if(weatherSettled)waterPlots(state);
  setRealWeather(real);
});
const weatherPanel=createWeatherPanel(localWeather,{current:weatherNow,isForced,onChange:followWeather});
function weatherNow(){
  const night=isNight(),clouds=cloudiness();
  if(isStormy())return {icon:"⛈️",text:night?"Noite de tempestade":"Tempestade"};
  if(isRaining())return {icon:"🌧️",text:night?"Noite de chuva":"Chovendo"};
  if(clouds>.85)return {icon:"☁️",text:night?"Noite nublada":"Nublado"};
  if(night)return {icon:"🌙",text:"Noite na fazenda"};
  return clouds>.15?{icon:"⛅",text:"Parcialmente nublado"}:{icon:"☀️",text:"Dia bonito"};
}
/** Conta a chuva nas plantas e avisa quando anoitece, amanhece ou começa a chover. */
function followWeather(){
  localWeather.refresh();
  if(weatherSettled){waterPlots(state);refreshLake(state);}
  const night=isNight(),rain=isRaining(),{icon,text}=weatherNow(),label=`Clima: ${text}`;
  if(weatherBtn.getAttribute("aria-label")!==label){
    weatherBtn.textContent=icon;
    weatherBtn.setAttribute("aria-label",label);
  }
  weatherNote.textContent=isForced()?`${text}, escolhido por você`:localWeather.known?"Igual ao da sua cidade":localWeather.on?"Sem notícias da sua cidade agora":"Dia, noite, sol ou chuva";
  weatherPanel.update();
  // Nos primeiros passos a chuva passa sem trazer cogumelos: já há muito para aprender.
  const grown=weatherSettled&&!visitView.open?followFinds(state,!!state.character&&!guide.active):0;
  if(grown){renderer.draw();findNews=true;}
  // O aviso espera a pessoa chegar à fazenda.
  if(findNews&&opened&&!document.querySelector(WINDOW_OPEN)){findNews=false;notify("A chuva deixou cogumelos na beira da mata! 🍄",3200);}
  if(!weatherSettled||(lastWeather?.night===night&&lastWeather.rain===rain))return;
  const before=lastWeather;
  lastWeather={night,rain};
  // Ao abrir o jogo só a chuva é novidade: ela muda o tempo das plantas.
  if(rain&&!before?.rain&&(before||isWatering()))notify(isWatering()?isStormy()?"Tempestade na fazenda! As plantas crescem mais rápido. ⛈️":"Está chovendo! As plantas crescem mais rápido. 🌧️":"Chuva só para ver: as plantas não crescem mais rápido. 🌧️");
  else if(before?.rain&&!rain)notify(state.finds.at>Date.now()-2000?"A chuva passou e deixou cogumelos na beira da mata! 🍄":night?"A chuva passou. 🌙":"A chuva passou. Olhe o arco-íris! 🌈",3200);
  else if(before&&night!==before.night)notify(night?(state.items.some(item=>item.type==="lamp")?"Anoiteceu. Os lampiões acenderam! 🌙":"Anoiteceu na fazenda. 🌙"):"Bom dia! O sol nasceu na fazenda. ☀️");
}
Promise.resolve(localWeather.refresh()).finally(()=>{
  weatherSettled=true;
  followWeather();
  // A novidade é explicada uma vez, depois que a pessoa já tem a fazenda dela.
  opening.entered.then(()=>{if(state.character&&!guide.active&&!localWeather.asked&&!localWeather.on&&!document.querySelector(WINDOW_OPEN))weatherPanel.open();});
});
weatherBtn.addEventListener("click",weatherPanel.open);
document.querySelector("#weatherSettingBtn").addEventListener("click",weatherPanel.open);
const WEATHER_CHOICES={auto:null,on:true,off:false,storm:"storm"};
document.querySelectorAll("[data-weather]").forEach(group=>{
  const kind=group.dataset.weather;
  const show=()=>group.querySelectorAll("button").forEach(button=>button.setAttribute("aria-pressed",String(WEATHER_CHOICES[button.dataset.choice]===forcedWeather(kind))));
  group.addEventListener("click",event=>{
    const button=event.target instanceof Element?event.target.closest("button[data-choice]"):null;
    if(!button)return;
    forceWeather(kind,WEATHER_CHOICES[button.dataset.choice]);
    show();
    followWeather();
  });
  show();
});

/** Quem pode chamar de longe: os bichos da fazenda, só com ela na tela. */
function voices(){
  if(visitView.open||lakeTrip||!document.body.classList.contains("mobile-view-farm"))return [];
  return [...state.animals.map(animal=>animal.type),...["dog","cat"].filter(pet=>state[pet]),...state.items.filter(item=>isCoop(item)&&hensIn(item)).map(()=>"hen")];
}
let lastStrike=null;
/** O trovão chega um pouco depois do clarão, mais fraco quando o raio cai longe. */
function followThunder(){
  const strike=lightning();
  if(!strike||strike.id===lastStrike)return;
  lastStrike=strike.id;
  if(strike.age>2)return;
  const far=strike.id%3;
  setTimeout(()=>sound.play("trovao",{volume:1-far*.25}),400+far*700);
}
function tick(){followWeather();followThunder();sound.ambient({rain:isRaining(),night:isNight(),animals:voices()});transferReadyMilk();followGatherers();refreshOrders(state);followGoals();ordersPanel.update(state);goalsPanel.update(state);giftPanel.update(state);if(!visitView.open){followBuildings();followAnimals();followDucks();followWithering();offerGift();tellMilkRule();tellStall();tellGoals();followVisitor();renderer.setState(state);}if(factoryPanel.open)factoryPanel.update(state,selectedItem);updateBuildPanel();if(stallPanel.open)stallPanel.update(state,selectedItem);if(greenhousePanel.open)greenhousePanel.update(state,selectedItem);followMachine();followSilo();followGathererLabel();followCoolerBar();if(renderer.fishing&&renderer.fishing.phase!=="reel")showFishing(renderer.fishing);}
function persistAndDraw(){saveGame(state);tick();}
sound.follow(state); // o ponto de partida, sem som
followWeather();renderUI(state,uiHandlers);renderer.setState(state);settleFactories();settleCooler();settleAnimals();settlePlayer();showVisitor(false);setInterval(persistAndDraw,1000);
document.querySelector("#resetBtn").addEventListener("click",resetFarm);
async function resetFarm(){
  if(!await ask(`Tem certeza de que deseja recomeçar? Todo o progresso salvo ${cloud.view.phase==="in"?"neste aparelho e na sua conta ":""}será perdido, mas suas árvores e coqueiros permanecerão na fazenda.`,"Recomeçar"))return;
  finishPlotMode();
  cancelItemPlacement();
  hideAnimalActions();
  hideItemActions();
  stopFishing();
  if(renderer.drive){
    renderer.stopDrive();
    sound.motor(false);
    activeFarmAction=null;actionQueue.length=0;queuedFarmKeys.clear();
  }
  // Reiniciar afeta somente o progresso individual; o cenário oficial permanece igual.
  localStorage.removeItem("mini-fazenda-save-v1");
  const {step}=state.guide;
  state=structuredClone(initial);
  retimeAnimals(state);
  prepareStorage(state);
  prepareWardrobe(state);
  state.trees=structuredClone(SHARED_SCENERY.trees);
  state.pond=structuredClone(SHARED_SCENERY.pond);
  state.buildings=structuredClone(SHARED_SCENERY.buildings);
  prepareLevels(state);
  prepareCoops(state);
  renderer.dangers.reset();
  prepareOrders(state);
  prepareLake(state);
  prepareFinds(state);
  prepareTrader(state);
  showVisitor(false);
  prepareGift(state);
  prepareMissions(state);
  prepareMedals(state);
  goalsPanel.hideNews();
  // Quem já passou pelos primeiros passos não precisa deles de novo.
  if(step==="done")state.guide={step};
  prepareGuide(state);
  prepareWithering(state);
  hideWitherBar();
  guide.follow();
  ordersPanel.restart(state);
  selected=null;
  closeSeedPicker();
  persist();
  showCharacter();
  notify("Sua fazenda recomeçou. Árvores e coqueiros preservados!");
  setMobileView("farm");
  requestAnimationFrame(()=>renderer.resetCamera());
}

/*
 * Amigos: visitar a fazenda deles, espantar os bichos e colher para o dono. A visita nunca mexe
 * no `state` do dono: o que foi colhido lá chega aqui, no jogo dele, por onHarvests.
 */
const friendsPanel=createFriendsPanel({
  notify,
  openLogin:()=>accountPanel.openLogin(),
  visit:visitFriend,
  // Um amigo ajudou enquanto a pessoa estava fora: os bichos demoram mais para voltar.
  onHelped(){
    state.dangerWait=Math.max(Number(state.dangerWait)||0,CONFIG.visits.calmSeconds);
    saveGame(state);
  },
  /** Leva para o Armazém o que os amigos colheram. Devolve as que ainda estavam no pé. */
  onHarvests(harvests){
    const growing=new Map(state.plots.filter(plot=>plot.crop).map(plot=>[plot.id,plot]));
    const picked=harvests.filter(({plant})=>growing.has(plant)).map(({name,plant})=>{
      const plot=growing.get(plant),key=harvestKey(plot);
      return {name,key,amount:reapPlot(plot)};
    });
    if(picked.length)persist();
    return picked;
  }
});
function visitFriend(friend,visit){
  visitView.show({
    ...visit,scenery:{trees:state.trees,pond:state.pond},character:state.character||"man",farmer:renderer,
    help:token=>cloud.friends("POST","help",{id:friend.id,token}),
    harvest:plants=>cloud.friends("POST","harvest",{id:friend.id,plants}),
    onPick(){sound.play("colher");},
    onReward({coins,xp,helped}){
      state.coins+=coins;
      addXp(state,xp);
      if(helped)did("friend");
      persist();
      cloud.changed();
    }
  });
}
const visitView=createVisitView({
  notify,
  onClose(){
    renderer.resize();
    renderer.setState(state);
    friendsPanel.refresh();
  }
});

// Conta opcional, para abrir a mesma fazenda em outros aparelhos.
const accountPanel=createAccountPanel({getState:()=>state,notify});
const cloud=createCloud({getState:()=>state,startingCoins:CONFIG.startingCoins,onChange:view=>{accountPanel.update(view);friendsPanel.update(view);}});
friendsPanel.start(cloud);
accountPanel.start(cloud,opening.entered).finally(arrive);
opening.ready();
window.gameReady=true; // index.html confere se o jogo abriu
