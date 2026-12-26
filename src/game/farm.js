import { cellsOf, holds, shownMoved, thingsIn, travel } from "./area.js";
import { CONFIG } from "../config.js";
import { isoToScreen } from "./tiles.js";
import * as scenery from "./scenery.js";
import { herdSign } from "./herd.js";
import { animalCellFree, animalReady, BUCKET_RADIUS, AnimalSprites, bubbleOffset } from "./animals.js";
import { shelterCells, Strolls } from "./stroll.js";
import { Dog } from "./dog.js";
import { Paths } from "./paths.js";
import { Cat, CritterSprites, HenFlock, hopSpaces } from "./critters.js";
import { Dangers, distance } from "../systems/dangers.js";
import { Wildlife, farScale, toScene } from "../systems/wildlife.js";
import { isDuck } from "./brood.js";
import { edgeBetween, FenceSprites, flutterLift, hopLift, isLow, jumpEdges, leapLift, nearFence, neighborStyle, separated, styled, styleOf, walls } from "./fences.js";
import { TRADER_SPOT, TraderSprites } from "./trader.js";
import { edgeKey, gateItem, insideKennel, isGate, itemCenter, itemLight, itemReady, itemSize, itemSpan, itemCells, ItemSprites, petSpots, siteSign } from "./items.js";
import { landPrice, plotReady } from "../systems/economy.js";
import { PlantSprites, plantLook } from "./plants.js";
import { Drive, isMachine, machineLight } from "./machines.js";
import { isPath } from "./plaza.js";
import { isShed, underShed } from "./shed.js";
import { garageAt, garageOf, inStall, isGarage, parkedIn, stallCenter, stallsOf } from "./garage.js";
import { growthLeft, isTree } from "./trees.js";
import { Sky } from "./sky.js";
import { dropSheets, sweepSheets } from "./sheet.js";
import { FIND_SPOTS } from "../systems/finds.js";
import { roomOf } from "../systems/storage.js";
import { AfterRain, puddleCells } from "./afterRain.js";
import { CAST, inLake, LAKE, LAKE_SPOT, Lake, PIER, pierLift } from "./lake.js";

const COOLER = { type: "cooler" };
const MIN_ZOOM = 0.65;
const SPRITE_PIXELS = 4_000_000; // pontos guardados em peças prontas do cenário (drawSprite)
const MAX_PIXELS = 3_200_000; // pontos do desenho: um pouco mais que uma tela Full HD
// Abaixo de uns 38 quadros por segundo, em 30 quadros seguidos, o desenho perde um pouco de definição.
const SLOW_MS = 26, SLOW_FRAMES = 30, MIN_DETAIL = 0.7;
const POSE_MS = 55;
const CALL_MS = 15000; // tempo que um animal tocado espera antes de voltar a passear
// O que o dedo leva pelo terreno. Os de HELD continuam no dedo durante uma pinça; preparar a terra, não.
const HELD = new Set(["animal-drag", "plot-drag", "fence-armed-drag", "cooler-drag", "item-placement", "fence-placement", "group-drag", "area-drag"]);
const CARRIED = new Set([...HELD, "plot-placement", "plot-pick", "area-box"]);
// Perto da beirada, a tela anda sozinha: largura da faixa e velocidade, em pontos por segundo.
const EDGE = 72, EDGE_SLOW = 160, EDGE_FAST = 900;
/** Hora do quadro atual. Um movimento que começa com performance.now() perde o primeiro quadro parado. */
const frameTime = () => document.timeline?.currentTime ?? performance.now();
/** Tempo para andar de um espaço ao outro, em milissegundos. */
const stepTime = (from, to) => Math.max(240, Math.hypot(to.col - from.col, to.row - from.row) * 360);
const SHED_FRONT = 0.1; // quanto a frente do telheiro fica à frente do fundo dele, na fila do desenho
const JUMP_COST = 60; // passos que o personagem anda a mais para não pular uma cerca
/** Quanto maior, mais à frente na tela. O caminho de pedra é chão: fica atrás de tudo. */
const itemDepth = item => { if (isPath(item)) return -Infinity; const { col, row } = itemCenter(item); return col + row; };

export class FarmRenderer {
  constructor(canvas, onPlotClick, onBuildingTap, onBuildingMove, onBuildingMoveStart, onFencePlace, onFenceMove, onFenceTap, onFenceTarget, onFenceDragStart, onAnimalMove, onPlotPlace, onPlotMove, onTreeMove, onPondTap, onPondMove, onAnimalTap, onCoolerTap, onCoolerMove, onLandSignTap, onLandSignMove) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.detail = 1; // diminui em computadores lentos (watchSpeed)
    this.onPlotClick = onPlotClick;
    this.onBuildingTap = onBuildingTap;
    this.onBuildingMove = onBuildingMove;
    this.onBuildingMoveStart = onBuildingMoveStart;
    this.onFencePlace = onFencePlace;
    this.onFenceMove = onFenceMove;
    this.onFenceTap = onFenceTap;
    this.onFenceTarget = onFenceTarget;
    this.onFenceDragStart = onFenceDragStart;
    this.onAnimalMove = onAnimalMove;
    this.onPlotPlace = onPlotPlace;
    this.onPlotMove = onPlotMove;
    this.onTreeMove = onTreeMove;
    this.onPondTap = onPondTap;
    this.onPondMove = onPondMove;
    this.onAnimalTap = onAnimalTap;
    this.onCoolerTap = onCoolerTap;
    this.onCoolerMove = onCoolerMove;
    this.onLandSignTap = onLandSignTap;
    this.onLandSignMove = onLandSignMove;
    this.selectedCooler = false;
    this.coolerMovePreview = null;
    this.selectedPond = false;
    this.selectedTreeIndex = null;
    this.selectedBuilding = null;
    this.plotPreview = null;
    this.selectedPlotIndex = null;
    this.plotMovePreview = null;
    this.selectedAnimalIndex = null;
    this.animalMovePreview = null;
    this.armedFenceIndex = null;
    this.selectedFenceIndex = null;
    this.state = null;
    // Fazenda de um amigo (src/ui/visitView.js): dá para olhar, andar e espantar, e nada mais.
    this.visiting = false;
    this.renderedExpansions = null;
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.landscape = null;
    this.sprites = new Map();
    this.spritePixels = 0;
    this.plantFades = new WeakMap();
    this.coinImage = new Image();
    this.coinImage.src = new URL("../../assets/moeda.svg", import.meta.url).href;
    // Faixas da tela cobertas por botões, para a fazenda nunca se esconder nelas.
    this.insets = { top: 0, bottom: 0, left: 0 };
    this.measureInsets = null;
    // Altura, na tela, da barra que cobre o pé da fazenda enquanto algo muda de lugar.
    this.measureBar = null;
    this.cameraReady = false;
    // Enquanto o jogador não mexe na câmera, ela acompanha o tamanho da tela.
    this.framed = false;
    // Canteiro liberado para mudar de lugar no próximo arrasto.
    this.armedPlotIndex = null;
    // Vários canteiros escolhidos: { plots: Set, move }. `move` é quantos espaços o grupo
    // está sendo levado, { col, row }, ou null enquanto a pessoa ainda escolhe.
    this.plotGroup = null;
    this.groupCellFree = null;
    this.onGroupMove = null;
    this.sowPlan = null;
    this.canSow = null;
    // Selecionar: a área marcada e tudo o que está nela (src/game/area.js), ou null.
    this.area = null;
    this.onAreaChange = null;
    this.onAreaCarry = null;
    // Canteiros na fila do fazendeiro: "coluna:linha" -> semente ou null (colheita).
    this.queuedPlots = new Map();
    // Menor que 1 deixa o fazendeiro mais rápido quando há fila.
    this.pace = 1;
    // Passar o dedo: qual tarefa o canteiro aceita e o que fazer em cada um.
    this.sweepTask = null;
    this.onPlotSweep = null;
    this.onGroundTap = null;
    // Preparar a terra: quais células aceitam canteiro e o fim de cada passada do dedo.
    this.plotCellFree = null;
    this.onPlotStrokeEnd = null;
    // Itens da loja: o que está sendo posicionado ({type, flip, col, row, item?}), o
    // selecionado, e quais espaços o aceitam.
    this.itemGhost = null;
    this.selectedItem = null;
    this.itemCellFree = null;
    this.itemCellEmpty = null;
    this.onItemTap = null;
    this.onItemCollect = null;
    this.onAnimalCollect = null;
    this.armedAnimalIndex = null; // animal que muda para onde a pessoa arrastar ou tocar
    this.pointers = new Map();
    this.gesture = null;
    this.pinch = null;
    this.lastDiagnosticMoveAt = 0;
    this.fencePreview = null;
    this.playerMove = null;
    this.playerAction = null;
    this.playerActionFrame = null;
    this.playerHeading = 0;
    this.playerActionProgress = 0;
    this.greetingStarted = null;
    this.farmer3D = null;
    this.animals = new AnimalSprites(() => { this.draw(); this.startAmbientAnimation(); });
    // Onde estão as vacas, os bois e os bezerros, que passeiam e se abrigam da chuva.
    this.strolls = new Strolls({ still: this.animals.still, grid: () => this.gridSize(), onReady: () => this.draw() });
    // Devolve se o animal está na fila do personagem e deve esperar por ele.
    this.isTending = null;
    this.dog = new Dog(() => { this.draw(); this.startAmbientAnimation(); });
    this.onDogTap = null;
    // Devolve se o personagem está indo fazer carinho neste ("dog" ou "cat"), que então espera.
    this.isCallingPet = null;
    // Bichos pequenos e os perigos (corvos, ratinho e lobo).
    this.critters = new CritterSprites(() => this.draw());
    this.cat = new Cat();
    this.hens = new HenFlock();
    // Os caminhos do lobo, do ratinho e de quem corre atrás deles.
    this.paths = this.dog.paths = this.cat.paths = new Paths({
      state: () => this.state, grid: () => this.gridSize(),
      blocked: (col, row) => this.critterBlocked(col, row),
      rough: (col, row) => this.state.plots.some(plot => Math.abs(plot.col - col) < .5 && Math.abs(plot.row - row) < .5)
    });
    this.wildlife = new Wildlife({ still: this.critters.still });
    this.dangers = new Dangers({
      wildlife: this.wildlife,
      paths: this.paths,
      grid: () => this.gridSize(),
      blocked: (col, row) => this.dogSpotCost(col, row) > 0,
      onEvent: (name, data) => this.onDanger?.(name, data)
    });
    this.onDanger = null;
    this.onThreatTap = null;
    this.onCatTap = null;
    // Devolve se é noite no jogo (src/systems/weather.js).
    this.isNight = null;
    this.isNaturalNight = null;
    this.items = new ItemSprites(() => this.draw());
    this.fences = new FenceSprites(() => this.draw());
    this.plants = new PlantSprites(() => this.draw());
    this.sky = new Sky(canvas.parentElement?.querySelector(".rain"));
    this.lake = new Lake(() => this.draw());
    // O vendedor viajante (src/systems/trader.js). `traderNews`: ele ainda não foi visto nesta visita.
    this.trader = new TraderSprites(() => this.draw());
    this.traderNews = false;
    this.onTraderTap = null;
    this.afterRain = new AfterRain(() => this.draw());
    this.onFindTap = null;
    // Pescaria em andamento (src/systems/fishing.js): enquanto dura, a tela inteira puxa a linha.
    this.fishing = null;
    this.onLakeTap = null;
    this.onFishingFrame = null;
    // Câmera no lago: devolve a parte livre da tela, {left, top, right, bottom}.
    this.lakeView = null;
    this.character = null;
    this.farmerSprite = new Image();
    this.farmerSprite.onload = () => this.draw();
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener("pointerdown", e => this.pointerDown(e));
    canvas.addEventListener("pointermove", e => this.pointerMove(e));
    canvas.addEventListener("pointerup", e => this.pointerUp(e));
    canvas.addEventListener("pointercancel", e => this.pointerUp(e));
    // Sem isto, o toque que abre uma janela ou a escolha de sementes ainda gera
    // um clique no mesmo lugar e aperta o botão que acabou de aparecer.
    canvas.addEventListener("touchend", e => e.preventDefault(), { passive: false });
    canvas.addEventListener("wheel", e => {
      this.reportDiagnostic("wheel",{deltaX:e.deltaX,deltaY:e.deltaY});
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      this.zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.001));
    }, { passive: false });
    const controls = canvas.parentElement?.querySelector(".zoom-controls");
    controls?.querySelector('[data-zoom="in"]')?.addEventListener("click", () => this.zoomAt(this.width / 2, this.height / 2, 1.2));
    controls?.querySelector('[data-zoom="out"]')?.addEventListener("click", () => this.zoomAt(this.width / 2, this.height / 2, 1 / 1.2));
    controls?.querySelector('[data-zoom="reset"]')?.addEventListener("click", () => this.resetCamera());
    this.controls = controls;
  }

  resize() {
    if (!this.fitCanvas() || !this.state) return;
    // Mudar o tamanho apaga o canvas: sem desenhar já, a fazenda piscaria.
    cancelAnimationFrame(this.paintRequest);
    this.paintRequest = null;
    this.paint();
  }

  /** Ajusta o canvas e a câmera ao espaço da tela. Devolve true se o canvas foi apagado. */
  fitCanvas() {
    const rect = this.canvas.getBoundingClientRect();
    // O canvas fica com tamanho zero quando a navegação mobile abre
    // Plantio/Armazém. Não recalcula a câmera enquanto estiver oculto.
    if (rect.width < 1 || rect.height < 1) return false;

    const previousView = this.width > 0 && this.height > 0 && this.scale > 0 && this.origin
      ? {
          width: this.width,
          height: this.height,
          scale: this.scale,
          origin: { ...this.origin },
          camera: { ...this.camera }
        }
      : null;
    // Telas muito grandes ou muito nítidas têm um limite de pontos: acima dele só pesa.
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (rect.width * rect.height))) * this.detail;
    const width = Math.round(rect.width * dpr), height = Math.round(rect.height * dpr);
    const changed = this.canvas.width !== width || this.canvas.height !== height;
    if (changed) { this.canvas.width = width; this.canvas.height = height; }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;
    if (this.measureInsets) {
      const { top, bottom, left } = this.measureInsets(rect);
      const within = (value, limit) => Math.max(0, Math.min(limit, value || 0));
      // Uma medida absurda não pode empurrar a fazenda para fora da tela.
      this.insets = { top: within(top, this.height * 0.4), bottom: within(bottom, this.height * 0.4), left: within(left, this.width * 0.4) };
    }

    const { tileW, tileH } = CONFIG.grid;
    const { cols, rows } = CONFIG.grid;
    // O horizonte fica logo atrás do terreno, em distância fixa. Aqui só se
    // escolhe o tamanho e a altura: sobra céu em cima e espaço para a dica embaixo.
    const mapWidth = (cols + rows - 2) * tileW / 2 + tileW + 20;
    const contentHeight = scenery.HORIZON + (cols + rows) * tileH / 2;
    const hintSpace = this.insets.bottom + 58;
    // Em uma tela baixa (celular deitado com as barras do navegador) o cenário
    // não encolhe junto: ele passa das bordas e a câmera mostra os canteiros.
    this.scale = Math.max(0.6, Math.min(
      (this.width - 24) / mapWidth,
      (this.height * 0.77 - hintSpace) / contentHeight,
      1
    ));
    this.tileW = tileW * this.scale;
    this.tileH = tileH * this.scale;
    const horizonY = Math.min(this.height * 0.4, this.height - hintSpace - contentHeight * this.scale);
    this.origin = {
      x: this.width / 2 - (tileW / 4) * this.scale,
      y: horizonY + scenery.HORIZON * this.scale
    };

    // Ao mudar o tamanho do canvas, mantém a mesma região do terreno
    // no centro da tela e preserva o nível de zoom.
    if (previousView) {
      const zoom = previousView.camera.zoom;
      const worldX = (previousView.width / 2 - previousView.camera.x) / zoom;
      const worldY = (previousView.height / 2 - previousView.camera.y) / zoom;
      const localX = (worldX - previousView.origin.x) / previousView.scale;
      const localY = (worldY - previousView.origin.y) / previousView.scale;
      this.camera.x = this.width / 2 - (this.origin.x + localX * this.scale) * zoom;
      this.camera.y = this.height / 2 - (this.origin.y + localY * this.scale) * zoom;
    }

    if (this.lakeView) this.frameLake(this.lakeView);
    // O iPhone muda o tamanho da tela em etapas ao virar ou esconder as barras.
    else if (this.framed) this.resetCamera();
    else { this.clampCamera(); this.draw(); }
    return changed;
  }

  setState(state) {
    this.state = state;
    if (!state.fenceMode) this.fencePreview = null;
    const expansions = Math.max(0, Number(state.landExpansions) || 0);
    if (this.renderedExpansions !== expansions) {
      this.renderedExpansions = expansions;
      this.resize();
    } else this.draw();
    if (!this.cameraReady && this.width > 0) {
      this.cameraReady = true;
      this.resetCamera();
    }
  }

  gridSize() {
    const sides=this.state?.landExpansionsBySide||{left:0,right:Number(this.state?.landExpansions)||0,top:0,bottom:0};
    const left=Math.max(0,Number(sides.left)||0),right=Math.max(0,Number(sides.right)||0);
    const top=Math.max(0,Number(sides.top)||0),bottom=Math.max(0,Number(sides.bottom)||0);
    return {cols:CONFIG.grid.cols+(left+right)*2,rows:CONFIG.grid.rows+(top+bottom)*2,left:left*2,top:top*2};
  }

  canPan() {
    const { cols, rows } = this.gridSize();
    const expanded = cols > CONFIG.grid.cols || rows > CONFIG.grid.rows;
    // A câmera pode ser arrastada em qualquer nível de zoom, inclusive
    // na fazenda inicial e sem precisar ampliar a imagem.
    return true;
  }

  /** `pickerSpace`: folga para subir os canteiros da frente acima da escolha de sementes ou da janela da fábrica. */
  clampCamera(pickerSpace = this.selectedItem && itemSize(this.selectedItem) > 1 ? 420 : 170) {
    if (this.lakeView) return;
    const { cols, rows, left, top } = this.gridSize();
    const a = isoToScreen(0, 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const b = isoToScreen(cols - 1, 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const d = isoToScreen(cols - 1, rows - 1, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const e = isoToScreen(0, rows - 1, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const entrance = isoToScreen(left, top, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const s = this.scale;
    const bounds = {
      minX: Math.min(e.x - this.tileW / 2, entrance.x - 400 * s),
      maxX: Math.max(b.x + this.tileW / 2, entrance.x + 275 * s),
      minY: Math.min(entrance.y - 200 * s, a.y - 23 * s),
      maxY: d.y + this.tileH + 3 * s
    };
    const sideMargin = 18;
    // A câmera considera a tela inteira. Céu, horizonte e fazenda são
    // desenhados no mesmo espaço e podem ser explorados em conjunto.
    const axis = (offset, min, max, viewStart, viewEnd, extra = 0) => {
      const low = viewStart - min * this.camera.zoom;
      const high = viewEnd - max * this.camera.zoom;
      return Math.max(Math.min(low, high - extra), Math.min(Math.max(low, high), offset));
    };
    this.camera.x = axis(this.camera.x, bounds.minX, bounds.maxX, sideMargin, this.width - sideMargin);
    this.camera.y = axis(this.camera.y, bounds.minY, bounds.maxY, this.insets.top + 8, this.height - this.insets.bottom - 8, pickerSpace);
    // Com a imagem muito ampliada, sobra só céu ou só campo na tela. O terreno
    // precisa sempre aparecer: nenhuma ponta dele passa muito do meio.
    const { zoom } = this.camera;
    const keep = (offset, min, max, size) => Math.min(size * 0.65 - min * zoom, Math.max(size * 0.35 - max * zoom, offset));
    this.camera.x = keep(this.camera.x, e.x - this.tileW / 2, b.x + this.tileW / 2, this.width);
    this.camera.y = keep(this.camera.y, a.y, d.y + this.tileH, this.height);
    // Do horizonte para cima, no máximo um quarto da tela.
    this.camera.y = Math.min(this.camera.y, this.height * 0.25 - (entrance.y - scenery.HORIZON * s) * zoom);
  }

  zoomAt(x, y, factor) {
    const oldZoom = this.camera.zoom;
    const newZoom = Math.max(MIN_ZOOM, Math.min(3, oldZoom * factor));
    if (Math.abs(newZoom - oldZoom) < 0.001) return;
    // Mantém o ponto escolhido estável durante o zoom, mesmo na área inicial.
    const worldX = (x - this.camera.x) / oldZoom;
    const worldY = (y - this.camera.y) / oldZoom;
    this.framed = false;
    this.camera.zoom = newZoom;
    this.camera.x = x - worldX * newZoom;
    this.camera.y = y - worldY * newZoom;
    this.clampCamera();
    this.carry();
    this.draw();
  }

  /** Largura de uma célula na tela: 88 pontos no celular, maior no computador para a fazenda não sumir no campo. */
  comfortCell() {
    return 88 * Math.max(1, Math.min(2.25, this.width / 1000, this.height / 640));
  }

  /** Enquadra os canteiros em um tamanho confortável para o dedo. */
  resetCamera() {
    const { left, top } = this.gridSize();
    const spots = (this.state?.plots || []).map(plot => this.tileGround(plot.col + left, plot.row + top));
    if (!spots.length) {
      this.camera = { x: 0, y: 0, zoom: 1 };
    } else {
      const xs = spots.map(spot => spot.x), ys = spots.map(spot => spot.y);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
      // Célula com 88 pontos de largura; se os canteiros estiverem espalhados, até 64.
      const fit = (this.width - this.insets.left) * 0.94 / (maxX - minX + this.tileW);
      const visible = this.height - this.insets.top - this.insets.bottom;
      const fitHeight = visible * 0.6 / (maxY - minY + this.tileH);
      const zoom = Math.max(1, 64 / this.tileW, Math.min(88 / this.tileW, fit), Math.min(this.comfortCell() / this.tileW, fit, fitHeight));
      this.camera = {
        zoom,
        x: (this.insets.left + this.width) / 2 - (minX + maxX) / 2 * zoom,
        y: this.insets.top + visible * 0.62 - (minY + maxY) / 2 * zoom
      };
    }
    this.framed = true;
    this.clampCamera();
    this.draw();
  }

  /**
   * Mostra o píer e a água onde a boia cai na parte livre da tela. `free()` devolve essa parte e
   * continua valendo se a tela mudar de forma, até leaveLake.
   */
  frameLake(free) {
    this.lakeView = free;
    this.framed = false;
    const { left, top, right, bottom } = free(), { x, y } = this.lakeCenter(), s = this.scale;
    // Do lampião e da vara, em cima, até um pouco de água embaixo.
    const area = { left: x + (CAST.x - 44) * s, right: x + 78 * s, top: y - 78 * s, bottom: y + 48 * s };
    const zoom = Math.max(MIN_ZOOM, Math.min(3, (right - left) / (area.right - area.left), (bottom - top) / (area.bottom - area.top)));
    this.camera = { zoom, x: (left + right) / 2 - (area.left + area.right) / 2 * zoom, y: (top + bottom) / 2 - (area.top + area.bottom) / 2 * zoom };
    this.draw();
  }

  /** Leva a câmera até o lago inteiro, para mostrar a ponte que acabou de chegar. */
  showLake() {
    this.glide(() => {
      const { x, y } = this.lakeCenter(), s = this.scale, left = this.insets.left, top = this.insets.top;
      const zoom = Math.max(MIN_ZOOM, Math.min(3, (this.width - left) / (LAKE.width * s), (this.height - top) / (LAKE.height * s)));
      this.framed = false;
      this.camera = { zoom, x: (left + this.width) / 2 - (x + (LAKE.left + LAKE.width / 2) * s) * zoom, y: top + (this.height - top) * 0.45 - (y + (LAKE.top + LAKE.height / 2) * s) * zoom };
      this.clampCamera();
      this.draw();
    });
  }

  leaveLake() {
    if (!this.lakeView) return;
    this.lakeView = null;
    this.glide(() => this.resetCamera());
  }

  /** Leva a câmera aos poucos até onde `place` a coloca. */
  glide(place, duration = 650) {
    const from = { ...this.camera };
    place();
    if (this.lake.still) return;
    const to = { ...this.camera }, { framed, lakeView } = this, started = performance.now(), run = this.gliding = {};
    const step = now => {
      // Outro movimento, um dedo na tela ou uma mudança de forma vale mais.
      if (this.gliding !== run || this.lakeView !== lakeView || this.framed !== framed) return;
      const t = Math.max(0, Math.min(1, (now - started) / duration)), ease = t * t * (3 - 2 * t), zoom = from.zoom * (to.zoom / from.zoom) ** ease;
      // O ponto do meio da tela anda em linha reta, e o zoom muda em volta dele.
      const middle = camera => ({ x: (this.width / 2 - camera.x) / camera.zoom, y: (this.height / 2 - camera.y) / camera.zoom });
      const a = middle(from), b = middle(to);
      this.camera = t === 1 ? { ...to } : { zoom, x: this.width / 2 - (a.x + (b.x - a.x) * ease) * zoom, y: this.height / 2 - (a.y + (b.y - a.y) * ease) * zoom };
      this.draw();
      if (t < 1) requestAnimationFrame(step);
    };
    this.camera = { ...from };
    requestAnimationFrame(step);
  }

  /** Centro do lago, antes da câmera. */
  lakeCenter() {
    const { pond } = this.state, { left, top } = this.gridSize();
    return this.tileGround(pond.col + (pond.fixed ? 0 : left), pond.row + (pond.fixed ? 0 : top));
  }
  lakeAt(screenX, screenY) {
    if (!this.state?.pond || !this.onLakeTap) return false;
    const { x, y } = this.lakeCenter();
    return inLake(((screenX - this.camera.x) / this.camera.zoom - x) / this.scale, ((screenY - this.camera.y) / this.camera.zoom - y) / this.scale);
  }

  /** O vendedor viajante, a carroça ou o balão deles. */
  traderAt(screenX, screenY) {
    if (this.visiting || !this.onTraderTap) return false;
    const { x, y } = this.tileGround(TRADER_SPOT.col, TRADER_SPOT.row);
    return this.trader.hit(((screenX - this.camera.x) / this.camera.zoom - x) / this.scale, ((screenY - this.camera.y) / this.camera.zoom - y) / this.scale, this.traderNews);
  }
  /** Leva a câmera até o vendedor, no meio da parte livre acima de `limit` (posição na tela). */
  showTrader(limit = this.height) {
    this.glide(() => {
      const { x, y } = this.tileGround(TRADER_SPOT.col, TRADER_SPOT.row), s = this.scale, { left, top } = this.insets;
      const room = Math.max(60, limit - top), zoom = Math.max(MIN_ZOOM, Math.min(1.6 / s, room / (125 * s), (this.width - left) / (190 * s)));
      this.framed = false;
      this.camera = { zoom, x: (left + this.width) / 2 - x * zoom, y: top + room * 0.5 - (y - 32 * s) * zoom };
      this.clampCamera();
      this.draw();
    });
  }

  /** Mostra o terreno inteiro acima de `limit` (posição na tela), para preparar a terra. */
  frameLand(limit) {
    const { cols, rows } = this.gridSize();
    const half = (cols + rows) / 2, room = limit - this.insets.top - 12;
    const fit = Math.min((this.width - this.insets.left) * 0.97 / (half * this.tileW), room / (half * this.tileH));
    // Um terreno muito grande não encolhe a ponto de errar o espaço com o dedo.
    const zoom = Math.max(48 / this.tileW, Math.min(this.comfortCell() / this.tileW, fit));
    const middle = isoToScreen((cols - 1) / 2, (rows - 1) / 2, this.origin.x, this.origin.y, this.tileW, this.tileH);
    this.framed = false;
    this.camera = {
      zoom,
      x: (this.insets.left + this.width) / 2 - middle.x * zoom,
      y: this.insets.top + 6 + room / 2 - (middle.y + this.tileH / 2) * zoom
    };
    this.clampCamera();
    this.draw();
  }

  /** Sobe a câmera até o canteiro ficar acima de `limit` (posição na tela). */
  revealPlot(plot, limit) {
    const { left, top } = this.gridSize();
    const bottomOf = ({ col, row }) => (this.tileGround(col + left, row + top).y + this.tileH / 2) * this.camera.zoom + this.camera.y;
    const target = bottomOf(plot), front = Math.max(...this.state.plots.map(bottomOf));
    // Mostra também os canteiros da frente, sem empurrar o escolhido para cima da tela.
    const room = target - this.insets.top - 2 * this.tileH * this.camera.zoom;
    const lift = Math.max(target - limit, Math.min(front - limit, room));
    if (lift <= 0) return;
    this.framed = false;
    this.camera.y -= lift;
    this.clampCamera();
    this.draw();
  }

  /** Traz o item inteiro para a tela, acima de `limit` e abaixo das moedas. */
  revealItem(item, limit) {
    const { left, top } = this.gridSize(), { zoom } = this.camera, span = itemSpan(item), size = (span.cols + span.rows) / 2, center = itemCenter(item);
    const ground = this.tileGround(center.col + left, center.row + top), half = this.tileW * 0.55 * size * zoom;
    const x = ground.x * zoom + this.camera.x, bottom = (ground.y + this.tileH * size / 2) * zoom + this.camera.y;
    const shift = Math.max(this.insets.left + half - x, 0) || Math.min(this.width - half - x, 0);
    const above = bottom - this.tileH * size * zoom - this.insets.top - 40;
    const lift = Math.max(bottom - limit, 0) || Math.min(above, 0);
    if (!shift && !lift) return;
    this.framed = false;
    this.camera.x += shift;
    this.camera.y -= lift;
    this.clampCamera();
    this.draw();
  }

  /** Aplica a tarefa a todos os canteiros entre dois pontos da tela. */
  sweep(from, to, task) {
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const plot = this.state.plots[this.plotAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)];
      if (plot) this.onPlotSweep?.(plot, task);
    }
  }

  armFenceMove(index) {
    this.armedFenceIndex = index;
    this.selectedFenceIndex = index;
    this.fenceMovePreview = null;
    this.draw();
  }

  selectFence(index) {
    this.selectedFenceIndex = index;
    this.armedFenceIndex = null;
    this.draw();
  }

  reportDiagnostic(type, extra = {}) {
    window.dispatchEvent(new CustomEvent("farm:diagnostic", {detail:{type,pointerCount:this.pointers.size,gesture:this.gesture?.type||null,camera:{...this.camera},...extra}}));
  }

  selectCooler(selected=true) { this.selectedCooler=selected; this.coolerMovePreview=null; this.draw(); }

  pointerDown(e) {
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    const rect = this.canvas.getBoundingClientRect();
    const at = { x: e.clientX, y: e.clientY };
    const point = { x: at.x - rect.left, y: at.y - rect.top, startX: at.x, startY: at.y, moved: false };
    const coolerHit=!this.visiting&&this.coolerAt(point.x,point.y);
    // Deslizar ou dar zoom não solta o que já estava escolhido para mudar de lugar.
    if(!this.pointers.size)this.chosen={armedPlotIndex:this.armedPlotIndex,armedFenceIndex:this.armedFenceIndex,selectedFenceIndex:this.selectedFenceIndex,selectedAnimalIndex:this.selectedAnimalIndex,selectedCooler:this.selectedCooler};
    if(!coolerHit && this.selectedCooler){this.selectedCooler=false;this.draw();}
    this.pointers.set(e.pointerId, point);
    this.reportDiagnostic("pointerdown",{pointerId:e.pointerId,pointerType:e.pointerType,buttons:e.buttons,x:point.x,y:point.y});
    this.gliding = null;
    const armedAnimal = this.armedAnimalIndex;
    this.armedAnimalIndex = null;
    if (this.fishing) { this.gesture = { type: "fishing", pointerId: e.pointerId }; this.fishing.press(); return; }
    if (this.visiting && this.pointers.size === 1) {
      const touched = this.plotAt(point.x, point.y), plotIndex = touched === -1 ? this.plantAt(point.x, point.y) : touched;
      const task = plotIndex === -1 ? null : this.sweepTask?.(this.state.plots[plotIndex]);
      const type = this.threatAt(point.x, point.y) ? "threat-tap"
        : this.dogAt(point.x, point.y, this.itemAt(point.x, point.y)) ? "dog-tap"
        : this.petAt("cat", point.x, point.y, this.itemAt(point.x, point.y)) ? "cat-tap" : task ? "plot-select-pending" : "pan";
      this.gesture = { type, plotIndex, task, lastX: point.x, lastY: point.y, pointerId: e.pointerId };
    } else if (this.pointers.size === 1 && this.state?.animals?.[armedAnimal]) {
      this.selectedAnimalIndex = armedAnimal;
      this.gesture = { type: "animal-press-pending", animalIndex: armedAnimal, pointerId: e.pointerId, armed: true };
    } else if (this.pointers.size === 1) {
      // Preparando a terra, uma placa no caminho do dedo não abre a compra de terreno.
      const landSide=this.state?.plotMode||this.itemGhost||this.plotGroup||this.sowPlan||this.area?null:this.landSignAt(point.x,point.y);
      if(landSide){const worldX=(point.x-this.camera.x)/this.camera.zoom,worldY=(point.y-this.camera.y)/this.camera.zoom;const sign=this.landSignPositions()[landSide];this.gesture={type:"land-sign",side:landSide,pointerId:e.pointerId,offsetX:sign.x-worldX,offsetY:sign.y-worldY};return;}
      if (this.armedFenceIndex !== null && this.armedFenceIndex !== undefined) {
        this.gesture = { type: "fence-armed-drag", fenceIndex: this.armedFenceIndex, pointerId: e.pointerId };
        this.armedFenceIndex = null;
        this.updateFenceMovePreview(point.x, point.y);
      } else if (this.state?.fenceMode) {
        this.gesture = { type: "fence-placement", pointerId: e.pointerId };
        this.updateFencePreview(point.x, point.y);
      } else if (this.state?.plotMode) {
        // Só prepara ao arrastar ou soltar: o primeiro dedo de uma pinça não conta.
        this.gesture = { type: "plot-placement", pointerId: e.pointerId, sweeping: false };
        this.updatePlotPreview(point.x, point.y);
      } else if (this.itemGhost) {
        this.gesture = { type: "item-placement", pointerId: e.pointerId };
      } else if (this.area?.move) {
        this.gesture = { type: "area-drag", pointerId: e.pointerId };
        this.holdGroup(point);
      } else if (this.area) {
        this.gesture = { type: "area-press", pointerId: e.pointerId, from: this.landCell(point.x, point.y), point: { ...point } };
      } else if (this.plotGroup?.move) {
        this.gesture = { type: "group-drag", pointerId: e.pointerId };
        this.holdGroup(point);
      } else if (this.plotGroup) {
        const touched = this.plotAt(point.x, point.y), plotIndex = touched === -1 ? this.plantAt(point.x, point.y) : touched;
        this.gesture = { type: "plot-select-pending", plotIndex, pointerId: e.pointerId, task: "select" };
      } else if (this.sowPlan) {
        // Partes da plantadeira: arrastar a partir de um canteiro livre marca; de outro lugar, move a fazenda.
        const touched = this.plotAt(point.x, point.y), plotIndex = touched === -1 ? this.plantAt(point.x, point.y) : touched;
        this.gesture = { type: "plot-select-pending", plotIndex, pointerId: e.pointerId, task: this.canSow?.(this.state.plots[plotIndex]) ? "sow" : null };
      } else {
      this.selectedTreeIndex=null;
      // Um bicho atacando recebe o toque antes de tudo: é preciso ser rápido.
      if(this.threatAt(point.x,point.y)){this.gesture={type:"threat-tap",pointerId:e.pointerId};return;}
      const find=this.armedPlotIndex==null?this.findAt(point.x,point.y):null;
      if(find!==null){this.gesture={type:"find-tap",spot:find,pointerId:e.pointerId};return;}
      // O que está pronto aparece por cima dos canteiros, então o toque nele vale primeiro.
      const bubbleIndex=this.armedPlotIndex==null?this.animalBubbleAt(point.x,point.y):-1;
      if(this.armedPlotIndex==null&&bubbleIndex===-1&&this.coolerBubbleAt(point.x,point.y)){this.gesture={type:"cooler-collect",pointerId:e.pointerId};return;}
      const bubbleItem=this.armedPlotIndex==null&&bubbleIndex===-1?this.itemBubbleAt(point.x,point.y):null;
      if(bubbleItem){this.gesture={type:"item-collect",item:bubbleItem,pointerId:e.pointerId};return;}
      let plotIndex=bubbleIndex===-1?this.plotAt(point.x,point.y):-1;
      // Um item ou o resfriador na frente do canteiro recebe o toque dado em cima dele.
      if(plotIndex!==-1&&this.armedPlotIndex==null){
        const plot=this.state.plots[plotIndex],inFront=coolerHit?this.state.dairyCooler:this.itemAt(point.x,point.y);
        // A copa de uma árvore cobre os canteiros de trás: só com frutas, e sem colheita ali, o toque é dela.
        const covers=!isTree(inFront)||(itemReady(inFront)>0&&!plotReady(plot));
        if(inFront&&covers&&itemDepth(inFront)>plot.col+plot.row)plotIndex=-1;
      }
      // O cachorro ou o gato sentado na frente do canteiro também, se não há o que colher nem plantar ali.
      if(plotIndex!==-1&&this.armedPlotIndex==null){
        const plot=this.state.plots[plotIndex];
        if(!this.sweepTask?.(plot)&&["dog","cat"].some(kind=>this.petAt(kind,point.x,point.y,plot,this.itemAt(point.x,point.y))))plotIndex=-1;
      }
      // A parte alta de uma planta, acima do canteiro, também recebe o toque.
      if(plotIndex===-1&&bubbleIndex===-1&&this.armedPlotIndex==null&&!coolerHit&&this.animalAt(point.x,point.y)===-1&&(!this.itemAt(point.x,point.y)||isPath(this.itemAt(point.x,point.y)))&&!this.dogAt(point.x,point.y,null,null)&&!this.petAt("cat",point.x,point.y,null,null))plotIndex=this.plantAt(point.x,point.y);
      if(plotIndex!==-1){
        const plot=this.state.plots[plotIndex];
        this.selectedPlotIndex=plotIndex;
        this.gesture=this.armedPlotIndex===plotIndex
          ? {type:"plot-drag",plotIndex,pointerId:e.pointerId,fromCol:plot.col,fromRow:plot.row}
          : {type:"plot-select-pending",plotIndex,pointerId:e.pointerId,task:this.sweepTask?.(plot)||null};
        this.armedPlotIndex=null;
        this.draw();
        this.gesture.holdTimer=setTimeout(()=>{
          const current=this.state.plots?.[plotIndex];
          if(current && this.gesture?.pointerId===e.pointerId && !point.moved){
            this.gesture.plotHoldTriggered=true;
            this.onPlotClick(current.col,current.row,"hold");
          }
        },650);
      } else {
      this.selectedPlotIndex=null;this.armedPlotIndex=null;
      if(coolerHit){
        const cooler=this.state.dairyCooler;
        if(this.selectedCooler){
          const cp=this.coolerScreenPosition();
          const wx=(point.x-this.camera.x)/this.camera.zoom,wy=(point.y-this.camera.y)/this.camera.zoom;
          this.gesture={type:"cooler-drag",pointerId:e.pointerId,offsetX:cp.x-wx,offsetY:cp.y-wy};
        }else{this.selectedCooler=true;this.gesture={type:"cooler-select-pending",pointerId:e.pointerId};this.draw();}
        return;
      }
      const animalIndex = bubbleIndex !== -1 ? bubbleIndex : this.animalAt(point.x, point.y);
      const item = bubbleIndex === -1 ? this.itemAt(point.x, point.y) : null;
      const animal = this.state.animals?.[animalIndex], standing = animal && (isDuck(animal) && this.duckTouch(animal, animalIndex, point.x, point.y) !== "body" ? this.strolls.yieldPlace(animal, animalIndex) : this.animalPlace(animal, animalIndex));
      if (bubbleIndex === -1 && this.dogAt(point.x, point.y, item, standing)) {
        this.selectedAnimalIndex = null;
        this.gesture = { type: "dog-tap", pointerId: e.pointerId };
        return;
      }
      if (bubbleIndex === -1 && this.petAt("cat", point.x, point.y, item, standing)) {
        this.selectedAnimalIndex = null;
        this.gesture = { type: "cat-tap", pointerId: e.pointerId };
        return;
      }
      // Uma cerca na beira do caminho recebe o toque dado nela.
      if (item && !(isPath(item) && this.fenceAt(point.x, point.y) !== -1) && !(animal && (isTree(item) || standing.col + standing.row > itemDepth(item) || this.belowRoof(item, standing, point.x, point.y)))) {
        this.selectedAnimalIndex = null;
        this.gesture = { type: "item-tap", item, pointerId: e.pointerId };
        return;
      }
      if (animalIndex !== -1) {
        if (bubbleIndex !== -1) {
          // Só recolhe: as opções do animal abrem ao tocar nele.
          this.selectedAnimalIndex = null;
          this.gesture = { type: "animal-milk-tap", animalIndex, pointerId: e.pointerId };
        } else
        if (this.selectedAnimalIndex === animalIndex) {
          // Um toque apenas mantém/seleciona o animal. O arrasto só começa
          // depois que o dedo realmente se desloca, evitando o salto no toque.
          this.gesture = { type: "animal-press-pending", animalIndex, pointerId: e.pointerId };
        } else {
          this.selectedAnimalIndex = animalIndex;
          this.gesture = { type: "animal-select-pending", animalIndex, pointerId: e.pointerId };
          this.draw();
        }
      } else {
      this.selectedAnimalIndex = null;
      const fenceIndex = this.fenceAt(point.x, point.y);
      if (fenceIndex !== -1) {
        if (this.selectedFenceIndex === fenceIndex) {
          this.gesture = { type: "fence-armed-drag", fenceIndex, pointerId: e.pointerId };
          this.updateFenceMovePreview(point.x, point.y);
          this.onFenceDragStart?.();
        } else {
          this.selectedFenceIndex = fenceIndex;
          this.gesture = { type: "fence-select-pending", fenceIndex, pointerId: e.pointerId };
          this.draw();
        }
      } else {
        this.selectedFenceIndex = null;
        const building = this.buildingAt(point.x, point.y);
        if (building) {
          if(this.selectedBuilding===building){
            const buildingPoint=this.buildingScreenPosition(building);
            const pointerWorldX=(point.x-this.camera.x)/this.camera.zoom;
            const pointerWorldY=(point.y-this.camera.y)/this.camera.zoom;
            this.gesture={type:"building-drag",building,pointerId:e.pointerId,
              offsetX:buildingPoint.x-pointerWorldX,offsetY:buildingPoint.y-pointerWorldY};
            this.onBuildingMoveStart?.(building);
          }else{
            this.selectedBuilding=building;
            this.gesture={type:"building-select-pending",building,pointerId:e.pointerId};
            this.draw();
          }
        } else {
          if(this.state?.pond && this.pondAt(point.x,point.y)){
            if(this.selectedPond){
              const pond=this.state.pond;
              const {left,top}=this.gridSize();
              const pondPoint=this.tileGround(pond.col+(pond.fixed?0:left),pond.row+(pond.fixed?0:top));
              const pointerWorldX=(point.x-this.camera.x)/this.camera.zoom;
              const pointerWorldY=(point.y-this.camera.y)/this.camera.zoom;
              this.gesture={type:"pond-drag",pointerId:e.pointerId,
                offsetX:pondPoint.x-pointerWorldX,offsetY:pondPoint.y-pointerWorldY};
            }else{
              this.selectedPond=true;
              this.gesture={type:"pond-select-pending",pointerId:e.pointerId};
              this.draw();
            }
          }else{
          const treeIndex=this.treeAt(point.x,point.y);
          if(treeIndex!==-1){
            if(this.selectedTreeIndex===treeIndex){
              const tree=this.state.trees[treeIndex];
              const {left,top}=this.gridSize();
              const treePoint=this.tileGround(tree.col+(tree.fixed?0:left),tree.row+(tree.fixed?0:top));
              const pointerWorldX=(point.x-this.camera.x)/this.camera.zoom;
              const pointerWorldY=(point.y-this.camera.y)/this.camera.zoom;
              this.gesture={type:"tree-drag",treeIndex,pointerId:e.pointerId,
                offsetX:treePoint.x-pointerWorldX,offsetY:treePoint.y-pointerWorldY};
            }else{
              this.selectedTreeIndex=treeIndex;
              this.gesture={type:"tree-select-pending",treeIndex,pointerId:e.pointerId};
              this.draw();
            }
          }else{
            this.gesture = { type: "pan", lastX: point.x, lastY: point.y, pointerId: e.pointerId };
            if (this.traderAt(point.x, point.y)) this.gesture.trader = true;
            else if (this.lakeAt(point.x, point.y)) this.gesture.lake = true;
          }
          }
        }
      }
      }
      }
      }
    } else if (this.pointers.size === 2) {
      if (this.gesture?.holdTimer) clearTimeout(this.gesture.holdTimer);
      if (!HELD.has(this.gesture?.type) || !this.pointers.get(this.gesture.pointerId)?.moved) {
        if (this.gesture?.type === "plot-placement") { this.plotPreview = null; this.onPlotStrokeEnd?.(); }
        if (this.gesture?.type === "fence-placement") this.fencePreview = null;
        if (this.gesture?.type === "area-box") { this.area.things = this.gesture.before; this.onAreaChange?.(); }
        this.gesture = { type: "pinch" };
        this.keepChosen();
      }
      this.startPinch();
      for (const p of this.pointers.values()) p.moved = true;
    }
  }

  /** Volta a escolher o que estava escolhido antes do toque que virou deslize ou pinça. */
  keepChosen() {
    if (!this.chosen || this.visiting) return;
    Object.assign(this, this.chosen);
    if (this.armedPlotIndex != null) this.selectedPlotIndex = this.armedPlotIndex;
    this.coolerMovePreview = null;
  }

  startPinch() {
    const [a, b] = [...this.pointers.values()];
    this.pinch = {
      distance: Math.hypot(b.x - a.x, b.y - a.y),
      zoom: this.camera.zoom,
      cameraX: this.camera.x,
      cameraY: this.camera.y,
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2
    };
  }

  /** Põe o que está sendo levado sob o dedo, também quando é a tela que anda. */
  carry() {
    const { gesture } = this, point = this.pointers.get(gesture?.pointerId);
    if (!point || !gesture.lifted) return;
    const { x, y } = point;
    if (gesture.type === "animal-drag") this.updateAnimalMovePreview(x, y);
    else if (gesture.type === "plot-drag") this.updatePlotMovePreview(x, y);
    else if (gesture.type === "fence-armed-drag") this.updateFenceMovePreview(x, y);
    else if (gesture.type === "fence-placement") this.updateFencePreview(x, y);
    else if (gesture.type === "item-placement") this.moveItemGhost(x, y, true);
    else if (gesture.type === "group-drag") this.dragGroup(point);
    else if (gesture.type === "area-drag") this.dragArea(point);
    else if (gesture.type === "area-box") this.growArea(point);
    else if (gesture.type === "cooler-drag") {
      const worldX = (x - this.camera.x) / this.camera.zoom + gesture.offsetX, worldY = (y - this.camera.y) / this.camera.zoom + gesture.offsetY;
      // O ponto de apoio fica no meio da célula, meia altura abaixo do canto dela.
      const tile = this.screenToGrid(worldX, worldY - this.tileH / 2);
      this.coolerMovePreview = this.insideLand(Math.round(tile.col), Math.round(tile.row));
    }
  }

  /** Quanto a câmera deve andar, em `seconds`, para mostrar o terreno escondido além da beirada onde está o dedo. */
  edgeStep({ x, y }, seconds) {
    const { cols, rows } = this.gridSize(), { zoom } = this.camera, { left, top } = this.insets;
    const right = this.width, bottom = Math.min(this.height - this.insets.bottom, this.measureBar?.() ?? Infinity);
    const corner = (col, row) => isoToScreen(col, row, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const zone = Math.min(EDGE, (right - left) * 0.18, (bottom - top) * 0.18);
    // hidden: quanto do terreno ainda falta aparecer daquele lado.
    const step = (inside, hidden) => {
      const depth = Math.min(1, 1 - inside / zone);
      return depth > 0 && hidden > 0 ? Math.min(hidden, (EDGE_SLOW + (EDGE_FAST - EDGE_SLOW) * depth) * seconds) : 0;
    };
    return {
      x: step(x - left, left + 12 - (corner(0, rows - 1).x - this.tileW / 2) * zoom - this.camera.x)
        - step(right - x, (corner(cols - 1, 0).x + this.tileW / 2) * zoom + this.camera.x - right + 12),
      y: step(y - top, top + 40 - corner(0, 0).y * zoom - this.camera.y)
        - step(bottom - y, (corner(cols - 1, rows - 1).y + this.tileH) * zoom + this.camera.y - bottom + 40)
    };
  }

  /** Enquanto algo é levado, a tela acompanha o dedo que chega perto da beirada. */
  followEdge() {
    if (this.following) return;
    this.following = true;
    let last = null, since = null;
    const step = now => {
      const { gesture } = this, point = this.pointers.get(gesture?.pointerId);
      if (!point || !CARRIED.has(gesture.type)) { this.following = false; return; }
      requestAnimationFrame(step);
      const seconds = Math.min(50, now - (last ?? now)) / 1000;
      last = now;
      const move = gesture.lifted && point.moved && !this.pinch ? this.edgeStep(point, seconds || 0.001) : { x: 0, y: 0 };
      if (!move.x && !move.y) { since = null; return; }
      // Espera um instante e ganha velocidade aos poucos, para não fugir de quem só passou pela beirada.
      since ??= now;
      const pace = Math.max(0, Math.min(1, (now - since - 150) / 350)), { x, y } = this.camera;
      this.camera.x += move.x * pace;
      this.camera.y += move.y * pace;
      this.clampCamera();
      const shiftX = this.camera.x - x, shiftY = this.camera.y - y;
      if (!shiftX && !shiftY) return;
      this.framed = false;
      if (gesture.type === "plot-placement") {
        this.preparePath({ x: point.x + shiftX, y: point.y + shiftY }, point);
        this.updatePlotPreview(point.x, point.y);
      } else if (gesture.type === "plot-pick") this.sweep({ x: point.x + shiftX, y: point.y + shiftY }, point, gesture.task);
      this.carry();
      this.draw();
    };
    requestAnimationFrame(step);
  }

  pointerMove(e) {
    if (!this.pointers.has(e.pointerId) || this.gesture?.type === "fishing") return;
    const rect = this.canvas.getBoundingClientRect();
    const p = this.pointers.get(e.pointerId);
    const at = { x: e.clientX, y: e.clientY };
    const x = at.x - rect.left;
    const y = at.y - rect.top;
    const distanceFromStart = Math.hypot(at.x - p.startX, at.y - p.startY);
    if (distanceFromStart > (this.gesture?.type==="land-sign"?8:18)) {
      p.moved = true;
      if(this.gesture?.holdTimer) clearTimeout(this.gesture.holdTimer);
    }
    this.pointers.set(e.pointerId, { ...p, x, y });
    const now=Date.now();
    if(now-this.lastDiagnosticMoveAt>120){this.lastDiagnosticMoveAt=now;this.reportDiagnostic("pointermove",{pointerId:e.pointerId,pointerType:e.pointerType,x,y,deltaX:x-p.x,deltaY:y-p.y,distanceFromStart:Math.round(distanceFromStart)});}

    // Arrastar a partir de um canteiro pronto (ou vazio, com semente escolhida)
    // colhe ou planta em todos os canteiros por onde o dedo passa.
    if (this.pointers.size === 1 && distanceFromStart > 10 && ["plot-select-pending", "threat-tap"].includes(this.gesture?.type) && this.gesture.task) {
      clearTimeout(this.gesture.holdTimer);
      this.selectedPlotIndex = null;
      this.gesture = { type: ["select", "sow"].includes(this.gesture.task) ? "plot-pick" : "plot-sweep", task: this.gesture.task, pointerId: e.pointerId };
      this.sweep({ x: p.startX - rect.left, y: p.startY - rect.top }, p, this.gesture.task);
    }
    if (["plot-sweep", "plot-pick"].includes(this.gesture?.type)) this.sweep(p, { x, y }, this.gesture.task);

    // Selecionar: arrastar marca uma área ou, a partir do que já foi escolhido, leva tudo junto.
    if (this.pointers.size === 1 && distanceFromStart > 10 && this.gesture?.type === "area-press") {
      const { from, point } = this.gesture;
      if (this.area.things.size && holds(this.state, this.area, from)) {
        this.gesture = { type: "area-drag", pointerId: e.pointerId };
        this.onAreaCarry?.();
        this.holdGroup(point);
      } else this.gesture = { type: "area-box", pointerId: e.pointerId, from, to: from, before: new Set(this.area.things) };
    }

    // O primeiro toque apenas seleciona. O movimento da câmera continua
    // disponível até que o jogador toque novamente no mesmo objeto.
    // Objetos já selecionados iniciam o arrasto no segundo gesto.
    // Recolher o que está pronto aceita o dedo escorregar um pouco mais antes de virar arrasto.
    const collecting = ["animal-milk-tap", "item-collect", "cooler-collect"].includes(this.gesture?.type);
    if (this.pointers.size === 1 && distanceFromStart > (collecting ? 18 : 10) &&
        !this.state?.fenceMode && !this.state?.plotMode && !this.itemGhost &&
        this.gesture?.type !== "fence-armed-drag" &&
        this.gesture?.type !== "plot-drag" &&
        this.gesture?.type !== "plot-sweep" &&
        this.gesture?.type !== "plot-pick" &&
        this.gesture?.type !== "group-drag" &&
        !this.gesture?.type?.startsWith("area-") &&
        this.gesture?.type !== "animal-select-pending" &&
        this.gesture?.type !== "animal-press-pending" &&
        this.gesture?.type !== "animal-drag" &&
        this.gesture?.type !== "tree-drag" &&
        this.gesture?.type !== "pond-drag" &&
        this.gesture?.type !== "building-drag" &&
        this.gesture?.type !== "cooler-drag" &&
        this.gesture?.type !== "land-sign") {
      if (this.gesture?.holdTimer) clearTimeout(this.gesture.holdTimer);
      if (!this.gesture?.sliding) this.keepChosen();
      this.gesture = { type: "pan", lastX: p.x, lastY: p.y, pointerId: e.pointerId, sliding: true };
    }
    if(this.gesture?.type==="land-sign" && this.pointers.size===1){
      const side=this.gesture.side,worldX=(x-this.camera.x)/this.camera.zoom+this.gesture.offsetX,worldY=(y-this.camera.y)/this.camera.zoom+this.gesture.offsetY;
      const base=this.landSignBasePositions()[side];
      this.state.landSigns=this.state.landSigns||{};
      this.state.landSigns[side]={x:(worldX-base.x)/this.scale,y:(worldY-base.y)/this.scale};
    }
    if(this.gesture?.type==="pond-drag" && this.pointers.size===1){
      const worldX=(x-this.camera.x)/this.camera.zoom+this.gesture.offsetX;
      const worldY=(y-this.camera.y)/this.camera.zoom+this.gesture.offsetY;
      const grid=this.screenToGrid(worldX,worldY);
      const {left,top}=this.gridSize();
      if(this.state.pond){
        this.state.pond.col=grid.col-(this.state.pond.fixed?0:left);
        this.state.pond.row=grid.row-(this.state.pond.fixed?0:top);
      }
    }
    if(this.gesture?.type==="tree-drag" && this.pointers.size===1){
      const worldX=(x-this.camera.x)/this.camera.zoom+this.gesture.offsetX;
      const worldY=(y-this.camera.y)/this.camera.zoom+this.gesture.offsetY;
      const grid=this.screenToGrid(worldX,worldY);
      const {left,top}=this.gridSize();
      const tree=this.state.trees?.[this.gesture.treeIndex];
      if(tree){
        tree.col=grid.col-(tree.fixed?0:left);
        tree.row=grid.row-(tree.fixed?0:top);
      }
    }
    if (this.gesture?.type === "plot-placement") {
      if (!this.gesture.sweeping && distanceFromStart > 10) {
        this.gesture.sweeping = this.gesture.lifted = true;
        this.preparePath({ x: p.startX - rect.left, y: p.startY - rect.top }, p);
      }
      if (this.gesture.sweeping) this.preparePath(p, { x, y });
      this.updatePlotPreview(x, y);
    }
    if (this.gesture?.type === "animal-press-pending" && distanceFromStart > 10) {
      this.gesture.type = "animal-drag";
      this.onAnimalMove?.("start", this.state.animals[this.gesture.animalIndex]);
    }
    if (this.pointers.size === 1 && this.gesture?.type === "fence") {
      const worldX = (x - this.camera.x) / this.camera.zoom + this.gesture.offsetX;
      const worldY = (y - this.camera.y) / this.camera.zoom + this.gesture.offsetY;
      const grid = this.screenToGrid(worldX, worldY);
      const { cols, rows } = this.gridSize();
      const fence = this.state.fences[this.gesture.fenceIndex];
      if (fence) {
        fence.col = Math.max(-2, Math.min(cols + 1, Math.round(grid.col))) - this.gridSize().left;
        fence.row = Math.max(-2, Math.min(rows + 1, Math.round(grid.row))) - this.gridSize().top;
      }
    }
    if (this.pointers.size === 1 && this.gesture?.type === "building-drag") {
      const worldX = (x - this.camera.x) / this.camera.zoom + this.gesture.offsetX;
      const worldY = (y - this.camera.y) / this.camera.zoom + this.gesture.offsetY;
      const a = (worldX - this.origin.x) * 2 / this.tileW;
      const b = (worldY - this.origin.y) * 2 / this.tileH;
      const cols = this.gridSize().cols, rows = this.gridSize().rows;
      const col = Math.max(-2, Math.min(cols + 1, Math.round(((a + b) / 2) * 4) / 4));
      const row = Math.max(-2, Math.min(rows + 1, Math.round(((b - a) / 2) * 4) / 4));
      this.state.buildings[this.gesture.building] = { col, row };
    }
    if (this.pointers.size >= 2 && this.pinch) {
      const pts = [...this.pointers.values()];
      const distance = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const targetZoom = Math.max(MIN_ZOOM, Math.min(3, this.pinch.zoom * distance / Math.max(1, this.pinch.distance)));
      // Calcula cada movimento a partir do início do gesto para evitar deriva
      // do terreno quando os dedos se movem durante o gesto.
      const worldX = (this.pinch.midX - this.pinch.cameraX) / this.pinch.zoom;
      const worldY = (this.pinch.midY - this.pinch.cameraY) / this.pinch.zoom;
      this.framed = false;
      this.camera.zoom = targetZoom;
      this.camera.x = midX - worldX * targetZoom;
      this.camera.y = midY - worldY * targetZoom;
    } else if (this.pointers.size === 1 && this.gesture?.type === "pan" && this.canPan()) {
      const dx = x - this.gesture.lastX;
      const dy = y - this.gesture.lastY;
      this.framed = false;
      this.camera.x += dx;
      this.camera.y += dy;
      this.gesture.lastX = x;
      this.gesture.lastY = y;
    }
    this.clampCamera();
    if (CARRIED.has(this.gesture?.type)) {
      // As cercas aparecem já no primeiro toque; o resto espera o dedo andar um pouco.
      if (this.gesture.pointerId === e.pointerId && (distanceFromStart > 10 || this.gesture.type.startsWith("fence") && !this.gesture.handed)) this.gesture.lifted = true;
      this.carry();
      this.followEdge();
    }
    this.draw();
  }

  pointerUp(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (this.gesture?.holdTimer) clearTimeout(this.gesture.holdTimer);
    const finishedGesture = this.gesture;
    this.reportDiagnostic("pointerup",{pointerId:e.pointerId,pointerType:e.pointerType,moved:p.moved,finishedGesture:finishedGesture?.type||null,x:p.x,y:p.y});
    this.pointers.delete(e.pointerId);
    if (finishedGesture?.type === "fishing") {
      if (!this.pointers.size) { this.gesture = null; this.fishing?.release(); }
      return;
    }
    this.pinch = null;
    if (this.pointers.size && HELD.has(finishedGesture?.type)) {
      // O dedo que ficou assume o objeto, que só sai do lugar quando ele andar: soltar
      // os dois quase juntos, depois de uma pinça, não pode jogar o objeto para o lado.
      if (finishedGesture.pointerId === e.pointerId) {
        const [id, point] = [...this.pointers.entries()][0], rect = this.canvas.getBoundingClientRect();
        Object.assign(finishedGesture, { pointerId: id, lifted: false, handed: true });
        this.pointers.set(id, { ...point, startX: point.x + rect.left, startY: point.y + rect.top });
        if (["group-drag", "area-drag"].includes(finishedGesture.type)) this.holdGroup(point);
      }
      if (this.pointers.size > 1) this.startPinch();
    } else if (this.pointers.size > 1) this.startPinch();
    else if (this.pointers.size === 1) {
      const remaining = [...this.pointers.entries()][0];
      this.gesture = { type: "pan", lastX: remaining[1].x, lastY: remaining[1].y, pointerId: remaining[0] };
      remaining[1].moved = true;
      this.pointers.set(remaining[0], remaining[1]);
    } else if (this.pointers.size === 0) {
      this.gesture = null;
      if(["plot-sweep","plot-pick","group-drag","area-drag"].includes(finishedGesture?.type)){
        // Tudo já foi feito durante o gesto.
      } else if (finishedGesture?.type === "area-box") {
        if (thingsIn(this.state, finishedGesture, this.drive?.item).length) this.area.zones.push({ from: finishedGesture.from, to: finishedGesture.to });
      } else if (this.area) {
        if (!p.moved && finishedGesture?.type === "area-press") this.pickThing(p.x, p.y);
      } else if (finishedGesture?.type === "item-placement") {
        if (!p.moved) this.moveItemGhost(p.x, p.y);
      } else if (finishedGesture?.type === "cooler-collect") {
        if (!p.moved) this.onCoolerTap?.();
      } else if (finishedGesture?.type === "item-collect") {
        if (!p.moved) this.onItemCollect?.(finishedGesture.item);
      } else if (finishedGesture?.type === "dog-tap") {
        if (!p.moved) this.onDogTap?.();
      } else if (finishedGesture?.type === "cat-tap") {
        if (!p.moved) this.onCatTap?.();
      } else if (finishedGesture?.type === "threat-tap") {
        if (!p.moved) this.onThreatTap?.();
      } else if (finishedGesture?.type === "find-tap") {
        if (!p.moved) this.onFindTap?.(finishedGesture.spot);
      } else if (finishedGesture?.type === "item-tap") {
        if (!p.moved) this.onItemTap?.(finishedGesture.item);
      } else if(finishedGesture?.type==="land-sign"&&!p.moved){
        this.onLandSignTap?.(finishedGesture.side);
      } else if(finishedGesture?.type==="pond-drag"){
        if(this.state.pond && p.moved) this.onPondMove?.(this.state.pond);
      } else if(finishedGesture?.type==="pond-select-pending" && !p.moved){
        this.onPondTap?.();
      } else if(finishedGesture?.type==="tree-drag"){
        const tree=this.state.trees?.[finishedGesture.treeIndex];
        if(tree && p.moved) this.onTreeMove?.(tree);
      } else if (finishedGesture?.type === "cooler-drag") {
        // Tocar de novo no resfriador já selecionado recolhe o leite, sem mudar de lugar.
        if(!p.moved){if(this.state.dairyCooler?.installed)this.onCoolerTap?.();}
        else if(this.coolerMovePreview)this.onCoolerMove?.(this.coolerMovePreview);
        this.coolerMovePreview=null;
      } else if (finishedGesture?.type === "cooler-select-pending" && !p.moved) {
        if(this.state.dairyCooler?.installed)this.onCoolerTap?.();
      } else if (finishedGesture?.type === "animal-drag") {
        if (p.moved) this.dropAnimal(finishedGesture.animalIndex);
        this.animalMovePreview = null;
      } else if (finishedGesture?.type === "animal-milk-tap") {
        if (!p.moved) this.onAnimalCollect?.(finishedGesture.animalIndex);
      } else if (finishedGesture?.armed && !p.moved) {
        this.updateAnimalMovePreview(p.x, p.y);
        this.dropAnimal(finishedGesture.animalIndex);
        this.animalMovePreview = null;
      } else if ((finishedGesture?.type === "animal-select-pending" || finishedGesture?.type === "animal-press-pending") && !p.moved) {
        this.selectedAnimalIndex = finishedGesture.animalIndex;
        this.onAnimalTap?.(finishedGesture.animalIndex);
      } else if (finishedGesture?.type === "fence-armed-drag") {
        const fence = this.state.fences[finishedGesture.fenceIndex];
        if (fence && p.moved && this.fenceMovePreview) {
          fence.col = this.fenceMovePreview.col;
          fence.row = this.fenceMovePreview.row;
          fence.side = this.fenceMovePreview.side;
          this.onFenceMove?.(fence);
        }
        this.fenceMovePreview = null;
      } else if (finishedGesture?.type === "fence-placement") {
        const spot = this.fencePreview;
        this.fencePreview = null;
        if (spot) this.onFencePlace?.(spot.col, spot.row, spot.side);
      } else if (finishedGesture?.type === "plot-placement") {
        if (!finishedGesture.sweeping) {
          const cell = this.cellAt(p.x, p.y);
          this.onPlotPlace?.(cell.col, cell.row, "tap");
        }
        this.onPlotStrokeEnd?.();
        this.plotPreview = null;
      } else if((finishedGesture?.type==="plot-select-pending" || finishedGesture?.type==="plot-drag") && !p.moved){
        const plot=this.state.plots?.[finishedGesture.plotIndex];
        if(plot && !finishedGesture.plotHoldTriggered)this.onPlotClick(plot.col,plot.row,"tap");
        this.plotMovePreview=null;
      } else if(finishedGesture?.type==="plot-drag"){
        const plot=this.state.plots?.[finishedGesture.plotIndex];
        if(plot && p.moved && this.plotMovePreview){const from={col:plot.col,row:plot.row};plot.col=this.plotMovePreview.col;plot.row=this.plotMovePreview.row;this.onPlotMove?.(plot,from);}
        this.plotMovePreview=null;
      } else if (finishedGesture?.type === "fence") {
        const fence = this.state.fences[finishedGesture.fenceIndex];
        if (fence && p.moved) this.onFenceMove?.(fence);
      } else if (finishedGesture?.type === "fence-select-pending" && !p.moved) {
        this.onFenceTap?.(finishedGesture.fenceIndex);
      } else if (finishedGesture?.type === "building-drag") {
        this.onBuildingMove?.(finishedGesture.building, this.state.buildings[finishedGesture.building]);
      } else if (finishedGesture?.type === "building-select-pending" && !p.moved) {
        this.onBuildingTap?.(finishedGesture.building);
      } else if (finishedGesture?.trader && !p.moved) {
        this.onTraderTap();
      } else if (finishedGesture?.lake && !p.moved) {
        this.onLakeTap();
      } else if (!p.moved) {
        this.onGroundTap?.();
        this.pick(p.x, p.y);
      }
    }
    this.clampCamera();
    this.draw();
  }

  fencePreviewKey() {
    const p = this.fencePreview;
    return p ? `${p.col}:${p.row}:${p.side}` : "";
  }

  findTile(screenX, screenY) {
    const x = (screenX - this.camera.x) / this.camera.zoom;
    const y = (screenY - this.camera.y) / this.camera.zoom;
    const { cols, rows, left, top } = this.gridSize();
    let best = null, bestD = Infinity;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const p = isoToScreen(col, row, this.origin.x, this.origin.y, this.tileW, this.tileH);
        const d = ((x - p.x) / (this.tileW * 0.62)) ** 2 + ((y - (p.y + this.tileH * 0.5)) / (this.tileH * 0.9)) ** 2;
        if (d < bestD) { bestD = d; best = { col: col - left, row: row - top }; }
      }
    }
    // O terreno visual é maior que a área dos losangos usados como referência.
    // Se o toque cair no gramado entre/fora dos losangos, converte a posição
    // diretamente para a célula mais próxima em vez de cancelar a caminhada.
    if(best && bestD < 1.15) return best;
    const world=this.screenToGrid(x,y);
    const col=Math.max(-left,Math.min(cols-left-1,Math.round(world.col)));
    const row=Math.max(-top,Math.min(rows-top-1,Math.round(world.row)));
    return {col,row};
  }

  plotAt(screenX,screenY){
    if(!this.state?.plots)return -1;
    const x=(screenX-this.camera.x)/this.camera.zoom,y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    for(let i=this.state.plots.length-1;i>=0;i--){
      const plot=this.state.plots[i];
      const p=isoToScreen(plot.col+left,plot.row+top,this.origin.x,this.origin.y,this.tileW,this.tileH);
      const soilY=p.y+this.tileH*0.49-3*this.scale;
      // A célula inteira responde ao toque, sem falhas entre canteiros vizinhos.
      if(Math.abs(x-p.x)/(this.tileW/2)+Math.abs(y-soilY)/(this.tileH/2)<=1)return i;
    }
    return -1;
  }

  /** Canteiro cuja planta está sob o ponto da tela, começando pela mais à frente. */
  plantAt(screenX,screenY){
    const x=(screenX-this.camera.x)/this.camera.zoom,y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    let best=-1,bestDepth=-Infinity;
    (this.state?.plots||[]).forEach((plot,index)=>{
      if(!plot.crop||plot.col+plot.row<=bestDepth)return;
      const soil=this.plotSoil(plot.col+left,plot.row+top);
      if(this.plants.hit((x-soil.x)/this.scale,(y-soil.y)/this.scale,plot)){best=index;bestDepth=plot.col+plot.row;}
    });
    return best;
  }

  updatePlotMovePreview(screenX,screenY){const tile=this.findTile(screenX,screenY);this.plotMovePreview=tile?{col:tile.col,row:tile.row}:null;this.draw();}

  /** Espaço em que o canteiro aparece: o do grupo que está sendo levado acompanha o dedo. */
  shownCell(plot) {
    const { plots, move } = this.plotGroup || {};
    return move && plots.has(plot) ? { col: plot.col + move.col, row: plot.row + move.row } : plot;
  }

  /** Ponto da grade, com frações, sob o ponto da tela. */
  gridPoint({ x, y }) {
    return this.screenToGrid((x - this.camera.x) / this.camera.zoom, (y - this.camera.y) / this.camera.zoom);
  }

  /** Marca onde o dedo pegou o grupo: ele anda junto, sem pular para baixo do dedo. */
  holdGroup(point) {
    const { col, row } = this.gridPoint(point), { move } = this.area || this.plotGroup;
    this.gesture.hold = { col: col - move.col, row: row - move.row };
  }

  /** Leva o grupo com o dedo, sem deixar nenhum canteiro sair do terreno. */
  dragGroup(point) {
    const { hold } = this.gesture, at = this.gridPoint(point), { plots, move } = this.plotGroup, { cols, rows, left, top } = this.gridSize();
    const inside = (key, wanted, before, size) => {
      const places = [...plots].map(plot => plot[key]);
      return Math.max(-before - Math.min(...places), Math.min(size - before - 1 - Math.max(...places), wanted));
    };
    const col = inside("col", Math.round(at.col - hold.col), left, cols), row = inside("row", Math.round(at.row - hold.row), top, rows);
    if (col === move.col && row === move.row) return;
    this.plotGroup.move = { col, row };
    this.onGroupMove?.();
  }

  /** Célula sob o ponto da tela ou, fora do terreno, a mais perto dela. */
  landCell(screenX, screenY) {
    const { left, top } = this.gridSize(), touched = this.cellAt(screenX, screenY), { col, row } = this.insideLand(touched.col + left, touched.row + top);
    return { col: col - left, row: row - top };
  }

  /** Aumenta ou diminui a área que o dedo está marcando. */
  growArea({ x, y }) {
    const { gesture } = this, to = this.landCell(x, y);
    if (gesture.grown && to.col === gesture.to.col && to.row === gesture.to.row) return;
    Object.assign(gesture, { to, grown: true });
    this.area.things = new Set([...gesture.before, ...thingsIn(this.state, gesture, this.drive?.item)]);
    this.onAreaChange?.();
  }

  /** Leva a área escolhida com o dedo, sem deixar nada sair do terreno. */
  dragArea(point) {
    const { hold } = this.gesture, at = this.gridPoint(point), { move } = this.area, reach = travel(this.state, this.area, this.gridSize());
    const inside = key => Math.max(reach[key][0], Math.min(reach[key][1], Math.round(at[key] - hold[key])));
    const col = inside("col"), row = inside("row");
    if (col === move.col && row === move.row) return;
    this.area.move = { col, row };
    this.onAreaChange?.();
  }

  /** Um toque põe na escolha, ou tira dela, só o que está embaixo do dedo. */
  pickThing(x, y) {
    const { state } = this, { things } = this.area, index = this.animalAt(x, y), animal = state.animals[index], item = this.itemAt(x, y);
    const place = animal && this.animalPlace(animal, index), plot = this.plotAt(x, y), fence = this.fenceAt(x, y);
    const front = item && !isPath(item) && !(animal && (isTree(item) || place.col + place.row > itemDepth(item) || this.belowRoof(item, place, x, y)));
    const thing = front ? item : animal || (this.coolerAt(x, y) ? state.dairyCooler : null) || state.plots[plot] || state.fences[fence] || item || state.plots[this.plantAt(x, y)];
    if (!thing || thing === this.drive?.item) return;
    if (!things.delete(thing)) things.add(thing);
    // Sem nada escolhido, os pedaços marcados deixam de valer.
    if (!things.size) this.area.zones = [];
    this.onAreaChange?.();
  }

  /** Está sendo levado junto com a área escolhida? */
  carried(thing) { return !!this.area?.move && this.area.things.has(thing); }

  updatePlotPreview(screenX,screenY) {
    if(!this.state?.plotMode)return;
    const cell=this.cellAt(screenX,screenY);
    this.plotPreview=this.plotCellFree?.(cell.col,cell.row)?cell:null;
    this.draw();
  }

  /** Célula exatamente sob o ponto da tela; pode cair fora do terreno. */
  cellAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom,y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    const {col,row}=this.screenToGrid(x,y-this.tileH*0.49+3*this.scale);
    return {col:Math.round(col)-left,row:Math.round(row)-top};
  }

  /** Prepara todas as células entre dois pontos da tela. */
  preparePath(from,to) {
    const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/8));
    for(let i=0;i<=steps;i++){
      const t=i/steps,{col,row}=this.cellAt(from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t);
      this.onPlotPlace?.(col,row,"sweep");
    }
  }

  /** Contorno dos espaços livres, para ficar claro que o dedo está preparando a terra. */
  drawFreeCells(c, free) {
    const {cols,rows,left,top}=this.gridSize();
    const w=this.tileW*0.42,h=this.tileH*0.42;
    c.save();
    c.beginPath();
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      if(!free?.(col-left,row-top))continue;
      const p=isoToScreen(col,row,this.origin.x,this.origin.y,this.tileW,this.tileH),y=p.y+this.tileH*0.49-3*this.scale;
      c.moveTo(p.x,y-h);c.lineTo(p.x+w,y);c.lineTo(p.x,y+h);c.lineTo(p.x-w,y);c.closePath();
    }
    c.fillStyle="rgba(255,255,255,.16)";c.fill();
    c.strokeStyle="rgba(255,255,255,.75)";c.lineWidth=1.4*this.scale;c.setLineDash([5*this.scale,4*this.scale]);c.stroke();
    c.restore();
  }

  updateFencePreview(screenX, screenY) {
    if (!this.state?.fenceMode) return;
    // A peça vai para a borda mais perto do dedo, sem precisar girar antes.
    this.fencePreview = this.edgeAt(screenX, screenY);
    this.draw();
  }

  updateFenceMovePreview(screenX, screenY) {
    this.fenceMovePreview = this.edgeAt(screenX, screenY);
    this.draw();
  }

  /** Borda de célula mais próxima do ponto da tela. */
  edgeAt(screenX, screenY) {
    const tile = this.findTile(screenX, screenY);
    if (!tile) return null;
    const x = (screenX - this.camera.x) / this.camera.zoom;
    const y = (screenY - this.camera.y) / this.camera.zoom;
    const { left, top } = this.gridSize();
    const center = isoToScreen(tile.col + left, tile.row + top, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const u = (x - center.x) / (this.tileW / 2);
    const v = (y - (center.y + this.tileH / 2)) / (this.tileH / 2);
    const side = u >= 0 ? (v < 0 ? 0 : 1) : (v >= 0 ? 2 : 3);
    return { col: tile.col, row: tile.row, side };
  }

  /** Célula do terreno mais perto de uma posição da grade que pode ter passado da borda. */
  insideLand(col, row) {
    const { cols, rows } = this.gridSize();
    return { col: Math.max(0, Math.min(cols - 1, col)), row: Math.max(0, Math.min(rows - 1, row)) };
  }

  /** `dragged`: com o dedo fora do terreno, o item acompanha pela borda. */
  moveItemGhost(screenX, screenY, dragged = false) {
    const touched = this.cellAt(screenX, screenY), { cols, rows } = itemSpan(this.itemGhost);
    if (dragged) {
      const { left, top } = this.gridSize(), edge = this.insideLand(touched.col + left, touched.row + top);
      Object.assign(touched, { col: edge.col - left, row: edge.row - top });
    }
    // Um item grande vale por qualquer uma das células dele, começando pela que o deixa mais perto de onde está.
    const spots = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) spots.push({ col: touched.col - col, row: touched.row - row });
    const away = ({ col, row }) => Math.hypot(col - this.itemGhost.col, row - this.itemGhost.row);
    const spot = spots.sort((a, b) => away(a) - away(b)).find(({ col, row }) => this.itemCellFree?.(col, row));
    if (spot) Object.assign(this.itemGhost, spot);
    this.faceExit();
    this.draw();
  }

  /** Em uma vaga do galpão, a máquina fica virada para a saída. Devolve se é o caso. */
  faceExit() {
    const garage = this.itemGhost && garageOf(this.state, this.itemGhost);
    if (garage) this.itemGhost.flip = !!garage.flip;
    return !!garage;
  }

  /** Distância do ponto da tela até o centro da célula do item, em unidades da fazenda. */
  itemOffset(item, screenX, screenY) {
    const { left, top } = this.gridSize(), center = itemCenter(item), p = this.tileGround(center.col + left, center.row + top);
    return {
      dx: ((screenX - this.camera.x) / this.camera.zoom - p.x) / this.scale,
      dy: ((screenY - this.camera.y) / this.camera.zoom - p.y) / this.scale
    };
  }

  /** O toque é em quem está embaixo do telheiro, e não no telhado? */
  belowRoof(item, place, screenX, screenY) {
    if (!isShed(item) || !place || !underShed(item, place)) return false;
    const { dx, dy } = this.itemOffset(item, screenX, screenY);
    return !this.items.sheds.hitRoof(dx, dy, item);
  }

  /** Item sob o ponto da tela, começando pelo mais à frente. */
  findItem(test) {
    return (this.state?.items || []).filter(item => item !== this.drive?.item).sort((a, b) => isPath(a) - isPath(b) || itemDepth(b) - itemDepth(a)).find(test) || null;
  }

  itemAt(screenX, screenY) {
    const touches = item => {
      const { dx, dy } = this.itemOffset(item, screenX, screenY);
      return this.items.hit(dx, dy, item);
    };
    const found = this.findItem(touches), garage = found && (isGarage(found) ? found : garageOf(this.state, found));
    if (!garage) return found;
    // No telhado, o toque é do galpão; embaixo dele, da máquina que está ali.
    const { dx, dy } = this.itemOffset(garage, screenX, screenY);
    if (this.items.garages.hit(dx, dy, garage, true)) return garage;
    return parkedIn(this.state, garage).filter(item => item && item !== this.drive?.item).reverse().find(touches) || found;
  }

  itemBubbleAt(screenX, screenY) {
    const radius = Math.max(17, 20 / (this.camera.zoom * this.scale));
    return this.findItem(item => {
      if (!itemReady(item) && !siteSign(this.state, item)) return false;
      const { dx, dy } = this.itemOffset(item, screenX, screenY);
      return this.items.hitBubble(dx, dy, radius, item);
    });
  }

  /** Canteiros que o poço ou o espantalho alcança. */
  drawReach(c, { type, col, row }) {
    const reach = CONFIG.items[type]?.reach;
    if (!reach) return;
    const { cols, rows, left, top } = this.gridSize();
    const from = { col: Math.max(0, col + left - reach), row: Math.max(0, row + top - reach) };
    const to = { col: Math.min(cols, col + left + reach + 1), row: Math.min(rows, row + top + reach + 1) };
    const corner = (a, b) => isoToScreen(a, b, this.origin.x, this.origin.y, this.tileW, this.tileH);
    c.save();
    c.beginPath();
    for (const p of [corner(from.col, from.row), corner(to.col, from.row), corner(to.col, to.row), corner(from.col, to.row)]) c.lineTo(p.x, p.y);
    c.closePath();
    c.fillStyle = "rgba(255,246,168,.26)"; c.fill();
    c.strokeStyle = "#fff6a8"; c.lineWidth = 2 * this.scale; c.stroke();
    c.restore();
  }

  screenToGrid(worldX, worldY) {
    const a = (worldX - this.origin.x) * 2 / this.tileW;
    const b = (worldY - this.origin.y) * 2 / this.tileH;
    return { col: (a + b) / 2, row: (b - a) / 2 };
  }

  fenceScreenSegment(fence) {
    const { left, top } = this.gridSize();
    const p = isoToScreen(fence.col + left, fence.row + top, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const points = [
      [{x:p.x,y:p.y},{x:p.x+this.tileW/2,y:p.y+this.tileH/2}],
      [{x:p.x+this.tileW/2,y:p.y+this.tileH/2},{x:p.x,y:p.y+this.tileH}],
      [{x:p.x,y:p.y+this.tileH},{x:p.x-this.tileW/2,y:p.y+this.tileH/2}],
      [{x:p.x-this.tileW/2,y:p.y+this.tileH/2},{x:p.x,y:p.y}]
    ];
    const [a,b] = points[((fence.side||0)%4+4)%4];
    return {a,b,center:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}};
  }

  fenceAt(screenX, screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom;
    const y=(screenY-this.camera.y)/this.camera.zoom;
    let best=-1,bestDistance=Infinity;
    (this.state?.fences||[]).forEach((fence,index)=>{
      const {a,b}=this.fenceScreenSegment(fence);
      // A cerca é desenhada acima da aresta do losango; a seleção acompanha a parte visível.
      const railA={x:a.x,y:a.y-14*this.scale};
      const railB={x:b.x,y:b.y-14*this.scale};
      const dx=railB.x-railA.x,dy=railB.y-railA.y;
      const t=Math.max(0,Math.min(1,((x-railA.x)*dx+(y-railA.y)*dy)/(dx*dx+dy*dy||1)));
      const distance=Math.hypot(x-(railA.x+t*dx),y-(railA.y+t*dy));
      const postDistance=Math.min(...[0,0.5,1].map(v=>Math.hypot(x-(railA.x+dx*v),y-(railA.y+dy*v))));
      const score=Math.min(distance,postDistance);
      if(score<bestDistance){bestDistance=score;best=index;}
    });
    return bestDistance<Math.max(22*this.scale,18/this.camera.zoom)?best:-1;
  }

  coolerScreenPosition(){
    const cooler=this.state?.dairyCooler;if(!cooler)return {x:0,y:0};
    const {left,top}=this.gridSize();return this.tileGround(cooler.col+left,cooler.row+top);
  }
  coolerMilk(){return Math.floor(Number(this.state?.dairyCooler?.milk)||0);}
  coolerAt(screenX,screenY){
    const cooler=this.state?.dairyCooler;if(!cooler)return false;
    const {dx,dy}=this.itemOffset(cooler,screenX,screenY);
    if(!this.items.hit(dx,dy,COOLER))return false;
    // O que está na frente do resfriador, ou o balde pronto por cima dele, recebe o toque.
    if(this.animalBubbleAt(screenX,screenY)!==-1)return false;
    const depth=cooler.col+cooler.row,index=this.animalAt(screenX,screenY),animal=index===-1?null:this.animalPlace(this.state.animals[index],index),item=this.itemAt(screenX,screenY);
    return !(animal&&animal.col+animal.row>depth)&&!(item&&itemDepth(item)>depth);
  }
  coolerBubbleAt(screenX,screenY){
    if(!this.coolerMilk())return false;
    const {dx,dy}=this.itemOffset(this.state.dairyCooler,screenX,screenY);
    return this.items.hitCoolerBubble(dx,dy,Math.max(17,20/(this.camera.zoom*this.scale)));
  }

  buildingScreenPosition(name) {
    const position = this.state.buildings[name];
    return isoToScreen(position.col, position.row, this.origin.x, this.origin.y, this.tileW, this.tileH);
  }

  buildingAt(screenX, screenY) {
    const x = (screenX - this.camera.x) / this.camera.zoom;
    const y = (screenY - this.camera.y) / this.camera.zoom;
    for (const name of ["house", "barn"]) {
      if (!this.state.buildings?.[name] || this.state.buildings[name].fixed) continue;
      const p = this.buildingScreenPosition(name);
      const halfWidth = (name === "house" ? 42 : 44) * this.scale;
      const topHeight = (name === "house" ? 98 : 94) * this.scale;
      if (Math.abs(x - p.x) <= halfWidth && y >= p.y - topHeight && y <= p.y + 15 * this.scale) return name;
    }
    return null;
  }

  tileGround(col, row) {
    const p = isoToScreen(col, row, this.origin.x, this.origin.y, this.tileW, this.tileH);
    return { x: p.x, y: p.y + this.tileH / 2 };
  }

  landSignBasePositions(){
    const {cols,rows}=this.gridSize();
    const left=isoToScreen(0,rows-1,this.origin.x,this.origin.y,this.tileW,this.tileH);
    const right=isoToScreen(cols-1,0,this.origin.x,this.origin.y,this.tileW,this.tileH);
    const bottom=isoToScreen(cols-1,rows-1,this.origin.x,this.origin.y,this.tileW,this.tileH);
    return {
      // Mantém as placas claramente fora do losango de terreno comprado.
      bottom:{x:(left.x+bottom.x)/2-this.tileW*.62,y:(left.y+bottom.y)/2+this.tileH*.82},
      right:{x:(right.x+bottom.x)/2+this.tileW*.62,y:(right.y+bottom.y)/2+this.tileH*.82}
    };
  }

  landSignPositions(){
    // Posições fixas do cenário compartilhado; não dependem do save individual.
    return this.landSignBasePositions();
  }

  landSignAt(screenX,screenY){
    const x=(screenX-this.camera.x)/this.camera.zoom,y=(screenY-this.camera.y)/this.camera.zoom;
    const positions=this.landSignPositions(),halfW=26*this.scale,halfH=15*this.scale;
    for(const side of ["right","bottom"]){const p=positions[side];if(Math.abs(x-p.x)<=halfW&&Math.abs(y-p.y)<=halfH)return side;}
    return null;
  }

  drawLandSign(c,side,x,y){
    const s=this.scale,boardW=50*s,boardH=25*s;
    c.save();c.translate(x,y);
    c.fillStyle="rgba(42,56,30,.2)";c.beginPath();c.ellipse(0,20*s,boardW*.36,2.5*s,0,0,Math.PI*2);c.fill();
    c.fillStyle="#80512f";c.fillRect(-1.8*s,boardH/2-s,3.6*s,9*s);
    const wood=c.createLinearGradient(-boardW/2,-boardH/2,boardW/2,boardH/2);
    wood.addColorStop(0,"#bd8950");wood.addColorStop(.5,"#9b6338");wood.addColorStop(1,"#744629");
    c.fillStyle=wood;c.strokeStyle="#684126";c.lineWidth=.9*s;
    c.beginPath();c.roundRect(-boardW/2,-boardH/2,boardW,boardH,3*s);c.fill();c.stroke();
    // Texto à esquerda, seta inteira à direita e o preço embaixo.
    c.fillStyle="#fff3d6";c.textAlign="center";c.textBaseline="middle";
    c.font=`900 ${4.8*s}px Nunito, sans-serif`;c.fillText("COMPRAR",-6*s,-7.8*s);
    c.font=`900 ${5.6*s}px Nunito, sans-serif`;c.fillText("TERRENO",-6*s,-2*s);
    c.save();c.translate(17.5*s,-4.8*s);if(side==="bottom")c.rotate(Math.PI/2);
    c.strokeStyle="#ffe08a";c.lineWidth=2.1*s;c.lineCap=c.lineJoin="round";
    c.beginPath();c.moveTo(-4*s,0);c.lineTo(4*s,0);c.moveTo(.8*s,-3.4*s);c.lineTo(4.2*s,0);c.lineTo(.8*s,3.4*s);c.stroke();c.restore();
    const price=landPrice(this.state).toLocaleString("pt-BR");
    c.fillStyle="rgba(62,33,16,.55)";c.beginPath();c.roundRect(-boardW*.42,2.7*s,boardW*.84,7.8*s,3.9*s);c.fill();
    c.font=`900 ${6*s}px Nunito, sans-serif`;
    const coin=6*s,start=-(coin+1.6*s+c.measureText(price).width)/2;
    if(this.coinImage.complete&&this.coinImage.naturalWidth)c.drawImage(this.coinImage,start,6.6*s-coin/2,coin,coin);
    c.textAlign="left";c.fillStyle="#ffe9a8";c.fillText(price,start+coin+1.6*s,6.9*s);
    c.restore();
  }

  /** Pede um desenho. Vários pedidos no mesmo quadro viram um só: cada um custa a tela inteira. */
  draw() {
    this.paintRequest ??= requestAnimationFrame(now => {
      this.paintRequest = null;
      this.watchSpeed(now);
      this.paint();
    });
  }

  /**
   * Em um computador lento, desenha com menos pontos para o personagem não andar aos trancos.
   * Só conta enquanto ele anda ou trabalha, quando todo quadro é desenhado.
   */
  watchSpeed(now) {
    const gap = now - this.paintedAt;
    this.paintedAt = now;
    if (!(this.playerMove || this.playerAction || this.drive) || !(gap < 1000)) { this.pacing = null; return; }
    const pacing = this.pacing ??= { frames: 0, time: 0 };
    pacing.frames++; pacing.time += gap;
    if (pacing.frames < SLOW_FRAMES) return;
    if (pacing.time / pacing.frames > SLOW_MS && this.detail > MIN_DETAIL) {
      this.detail = Math.max(MIN_DETAIL, this.detail * 0.8);
      this.resize();
    }
    this.pacing = null;
  }

  /** Desenha agora. Use draw(), a não ser que a tela tenha acabado de ser apagada. */
  paint() {
    if (!this.ctx || !this.state) return;
    // Com a fazenda já centralizada, o botão de centralizar não tem o que fazer (no celular ele some).
    if (this.shownFramed !== this.framed) { this.shownFramed = this.framed; this.controls?.classList.toggle("framed", this.framed); }
    sweepSheets();
    this.updateCritters();
    this.updatePets();
    this.sky.update();
    this.afterRain.update(this.sky.rain > 0.3);
    shownMoved(this.area, () => this.paintFarm());
  }

  paintFarm() {
    const c = this.ctx, { cols, rows, left, top } = this.gridSize();
    this.drawBackground(c, cols, rows);
    c.save();
    // Uma única câmera transforma toda a paisagem: o céu, as nuvens,
    // a linha do horizonte, o gramado e os objetos se movem juntos.
    c.translate(this.camera.x, this.camera.y);
    c.scale(this.camera.zoom, this.camera.zoom);

    if (this.state.plotMode) this.drawFreeCells(c, this.plotCellFree);
    if (this.itemGhost) this.drawFreeCells(c, this.itemCellEmpty);

    // O caminho de pedra é chão, como os canteiros.
    for (const item of this.state.items || []) {
      if (!isPath(item) || item === this.itemGhost?.item) continue;
      const p = this.tileGround(item.col + left, item.row + top);
      this.items.draw(c, p.x, p.y, this.scale, item, { selected: item === this.selectedItem });
    }

    // Canteiros em ordem de profundidade isométrica.
    this.state.plots
      .map((plot, index) => ({ plot, index }))
      .filter(({ index }) => !(this.gesture?.type === "plot-drag" && this.gesture.plotIndex === index))
      .map(({ plot }) => ({ plot, cell: this.shownCell(plot) }))
      .sort((a, b) => (a.cell.col + a.cell.row) - (b.cell.col + b.cell.row))
      .forEach(({ plot, cell }) => this.drawPlot(c, isoToScreen(cell.col + left, cell.row + top, this.origin.x, this.origin.y, this.tileW, this.tileH), plot));

    this.inScenery(c, view => {
      this.afterRain.drawPuddles(c, this.puddles(), this.sky);
      this.sky.drawRipples(c, view);
    });

    // O lago é chão: fica atrás de tudo o que está de pé.
    if (this.state.pond) this.atLake(c, () => this.lake.draw(c, { bridge: !!this.state.bridge, stock: this.state.lake?.fish ?? null, rain: this.sky.rain, night: this.sky.night, session: this.fishing, swimmers: front => this.strolls.ducks.drawSwimmers(c, this.ducks(), front, this.selectedAnimalIndex) }));

    // Todos os elementos que ocupam o mundo compartilham uma única fila
    // de profundidade. Quanto mais ao sul (maior Y de contato com o chão),
    // mais à frente o elemento deve ser desenhado.
    const renderQueue=[];
    // `at`: o lugar, em espaços, de quem pode estar embaixo de um telheiro.
    const addLayer=(depth,draw,kind,at=null)=>renderQueue.push({depth,draw,kind,at});

    // Construções: a base do edifício é seu ponto de contato com o chão.
    for(const name of ["house","barn"]){
      if(!this.state.buildings?.[name]) continue;
      const p=this.buildingScreenPosition(name);
      const x=p.x,y=p.y;
      addLayer(y+13*this.scale,()=>name==="house"?this.drawHouse(c,x,y):this.drawBarn(c,x,y),name);
    }

    // Cercas entram na mesma fila das construções e dos animais.
    // Assim, uma aresta atrás do animal é desenhada antes dele e uma aresta
    // à frente é desenhada depois, sem tornar o corpo dele transparente.
    (this.state.fences||[]).forEach((fence,index)=>{
      if(this.gesture?.type==="fence-armed-drag" && index===this.gesture.fenceIndex) return;
      this.queueFencePieces(c,fence,index,addLayer);
    });

    // O animal é sempre opaco no desenho normal. Sua profundidade vem do
    // ponto de contato com o terreno, não da altura da cabeça ou do corpo.
    (this.state.animals||[]).forEach((animal,index)=>{
      if(this.gesture?.type==="animal-drag" && this.gesture.animalIndex===index) return;
      if(isDuck(animal)){this.queueDuck(c,animal,index,addLayer);return;}
      const place=this.animalPlace(animal,index),p=this.tileGround(place.col+left,place.row+top);
      addLayer(p.y,()=>{
        this.animals.draw(c,p.x,p.y,this.scale,animal,index,place,{selected:index===this.selectedAnimalIndex});
      },"animal",place);
    });
    if(this.gesture?.type==="animal-drag" && this.animalMovePreview){
      const p=this.tileGround(this.animalMovePreview.col+left,this.animalMovePreview.row+top),index=this.gesture.animalIndex;
      const carried=this.state.animals[index];
      if(isDuck(carried))addLayer(p.y,()=>{c.save();c.translate(p.x,p.y);c.scale(this.scale,this.scale);this.strolls.ducks.drawPreview(c,0,0,carried,index);c.restore();},"animal-preview",this.animalMovePreview);
      else addLayer(p.y,()=>this.animals.draw(c,p.x,p.y,this.scale,this.state.animals[index],index,this.strolls.resting(this.state.animals[index],index),{selected:true,preview:true}),"animal-preview",this.animalMovePreview);
    }

    if(this.state.dairyCooler&&this.state.dairyCooler!==this.itemGhost?.item){
      const p=this.coolerMovePreview?this.tileGround(this.coolerMovePreview.col+left,this.coolerMovePreview.row+top):this.coolerScreenPosition();
      addLayer(p.y,()=>this.items.draw(c,p.x,p.y,this.scale,COOLER,{selected:this.selectedCooler||!!this.coolerMovePreview,preview:!!this.coolerMovePreview}),"milk-cooler");
    }

    // Itens da loja. O que está mudando de lugar aparece só na posição nova.
    const ghost=this.itemGhost;
    if(ghost||this.selectedItem)this.drawReach(c,ghost||this.selectedItem);
    const sheds=[];
    // Com o galpão mudando de lugar, as máquinas dele vão junto.
    const guests=new Map(isGarage(ghost)?(ghost.guests||[]).map((item,at)=>[item,{...stallsOf(ghost)[at],flip:ghost.flip}]):[]);
    for(let item of [...(this.state.items||[]).filter(item=>!isPath(item)&&item!==ghost?.item&&item!==this.drive?.item),...(ghost?[ghost]:[])]){
      const chosen=item===this.selectedItem||item===ghost,guest=guests.get(item);
      if(guest)item={...item,...guest};
      const center=itemCenter(item),p=this.tileGround(center.col+left,center.row+top);
      if(isGarage(item)){
        stallsOf(item).forEach((stall,at)=>{
          const spot=stallCenter(stall),{y}=this.tileGround(spot.col+left,spot.row+top);
          const part=(name,alpha)=>()=>{
            c.save();
            c.globalAlpha*=alpha()*(item===ghost?.85:1);
            this.items.garages.draw(c,p.x,p.y,this.scale,item,at,name);
            if(chosen&&!at&&name==="back")this.items.garages.drawMark(c,p.x,p.y,this.scale,item);
            c.restore();
          };
          addLayer(y,part("back",()=>1),"item");
          // O telhado fica meio transparente enquanto uma máquina é posta embaixo dele.
          addLayer(y+SHED_FRONT,part("front",()=>this.fade(item,isMachine(ghost)?.45:1)),"item");
          sheds.push({covers:place=>inStall(stall,place),y});
        });
        continue;
      }
      // O abrigo acompanha a vaga da plantadeira, não a máquina em movimento.
      if(item.type==="planter"&&!guest&&!garageAt(this.state,item)){
        const roof={type:"shed",flip:item.flip};
        addLayer(p.y-.1,()=>this.items.sheds.draw(c,p.x,p.y,this.scale,roof,"back"),"item");
        addLayer(p.y+.1,()=>this.items.sheds.draw(c,p.x,p.y,this.scale,roof,"front"),"item");
      }
      if(isShed(item)){
        const marks={selected:item===this.selectedItem||item===ghost,preview:item===ghost};
        addLayer(p.y,()=>this.items.draw(c,p.x,p.y,this.scale,item,{...marks,part:"back"}),"item");
        addLayer(p.y+SHED_FRONT,()=>{
          c.save();
          c.globalAlpha*=this.shedAlpha(item,item===ghost);
          this.items.draw(c,p.x,p.y,this.scale,item,{part:"front"});
          c.restore();
        },"item");
        sheds.push({covers:place=>underShed(item,place),y:p.y});
        continue;
      }
      addLayer(p.y,()=>{
        c.save();
        if(isTree(item)&&item!==ghost)c.globalAlpha*=this.treeAlpha(p,item);
        this.items.draw(c,p.x,p.y,this.scale,item,{selected:chosen,preview:item===ghost});
        c.restore();
      },"item",isMachine(item)?center:null);
    }

    // A máquina que está trabalhando anda pela fazenda.
    if(this.drive){
      const {item,place}=this.drive,p=this.tileGround(place.col+left,place.row+top);
      // A vaga continua coberta enquanto a plantadeira trabalha.
      if(item.type==="planter"&&!garageOf(this.state,item)){
        const home=itemCenter(item),at=this.tileGround(home.col+left,home.row+top),roof={type:"shed",flip:item.flip};
        addLayer(at.y-.1,()=>this.items.sheds.draw(c,at.x,at.y,this.scale,roof,"back"),"item");
        addLayer(at.y+.1,()=>this.items.sheds.draw(c,at.x,at.y,this.scale,roof,"front"),"item");
      }
      addLayer(p.y,()=>this.items.draw(c,p.x,p.y,this.scale,item,{drive:this.drive}),"machine",place);
    }

    // Plantas altas escondem o que está atrás delas, então entram na mesma fila.
    this.state.plots.forEach((plot,index)=>{
      if(!plot.crop||(this.gesture?.type==="plot-drag"&&this.gesture.plotIndex===index))return;
      const cell=this.shownCell(plot),col=cell.col+left,row=cell.row+top;
      // A pequena sobra deixa o personagem entre as folhas quando ele está neste canteiro.
      addLayer(this.tileGround(col,row).y+0.01,()=>this.drawPlant(c,this.plotSoil(col,row),plot),"plant");
    });

    // Árvores decorativas posicionadas manualmente pelo jogador.
    (this.state.trees||[]).forEach((tree,index)=>{
      if(this.gesture?.type==="tree-drag" && this.gesture.treeIndex===index) return;
      // Árvores fixas do cenário usam coordenadas absolutas: expansões
      // do terreno não as deslocam para dentro da área de plantio.
      const p=this.tileGround(tree.col+(tree.fixed?0:left),tree.row+(tree.fixed?0:top));
      const size=tree.size==="small"?0.76:1.15;
      addLayer(p.y,()=>{
        if(index===this.selectedTreeIndex){
          c.save();c.fillStyle="rgba(255,246,190,0.34)";
          c.beginPath();c.ellipse(p.x,p.y+2*this.scale,22*this.scale*size,7*this.scale*size,0,0,Math.PI*2);c.fill();c.restore();
        }
        this.drawTree(c,p.x,p.y,size,Number.isInteger(tree.variant)?tree.variant:0,tree.type||"tree");
        // Vegetação baixa acompanha a árvore quando ela é movida.
        this.drawSceneryFlora(c,p.x-19*this.scale*size,p.y+3*this.scale,Number.isInteger(tree.variant)?tree.variant:0,.78);
        this.drawSceneryFlora(c,p.x+20*this.scale*size,p.y+2*this.scale,Number.isInteger(tree.variant)?tree.variant+1:1,.68);
      },"tree");
    });
    if(this.gesture?.type==="tree-drag" && this.gesture.treeIndex!==undefined){
      const tree=this.state.trees?.[this.gesture.treeIndex];
      if(tree){
        const p=this.tileGround(tree.col+(tree.fixed?0:left),tree.row+(tree.fixed?0:top));
        addLayer(p.y,()=>{
          const size=tree.size==="small"?0.76:1.15;
          this.drawTree(c,p.x,p.y,size,Number.isInteger(tree.variant)?tree.variant:0,tree.type||"tree");
          this.drawSceneryFlora(c,p.x-19*this.scale*size,p.y+3*this.scale,Number.isInteger(tree.variant)?tree.variant:0,.78);
          this.drawSceneryFlora(c,p.x+20*this.scale*size,p.y+2*this.scale,Number.isInteger(tree.variant)?tree.variant+1:1,.68);
        },"tree-preview");
      }
    }

    // Fazendeiro controlado por toque: entra na mesma fila de profundidade dos objetos.
    if(this.state.player&&!this.drive){ // dirigindo, ele está na cabine
      const p=this.tileGround(this.state.player.col+left,this.state.player.row+top);
      addLayer(p.y,()=>{
        this.drawFarmer(c,p.x,p.y-pierLift(this.state.player.col+left)*this.scale,this.playerMove?hopLift(this.state,this.state.player):0);
        if(this.fishing&&this.state.pond)this.atLake(c,()=>this.lake.drawTackle(c,this.fishing,this.rodHand));
      },"farmer",this.state.player);
    }

    if(this.state.dog){
      const p=this.petPosition("dog");
      addLayer(p.y,()=>this.dog.draw(c,p.x,p.y,this.scale,this.petLift("dog"),this.kennelOf(this.state.dog)),"dog",this.state.dog);
    }
    if(this.state.cat){
      const p=this.petPosition("cat");
      addLayer(p.y,()=>this.cat.draw(c,this.critters,p.x,p.y,this.scale,this.petLift("cat")),"cat",this.state.cat);
    }
    for(const hen of this.hens.shown||[]){
      const p=this.tileGround(hen.col+left,hen.row+top);
      addLayer(p.y,()=>this.critters.draw(c,"hen",p.x,p.y,this.scale,hen.moving?{...hen,z:hopSpaces(hopLift(this.state,hen))}:hen),"hen",hen);
    }
    for(const {spot,look} of this.finds()){
      const p=this.findPosition(spot);
      addLayer(p.y,()=>this.afterRain.drawMushroom(c,p.x,p.y,this.scale,look,(Date.now()-this.state.finds.at)/1000),"find");
    }
    // Quem passa pela mata fica entre as árvores e, mais ao fundo, parece menor.
    const {guest}=this.wildlife;
    if(guest){
      const p=this.tileGround(guest.col,guest.row),perched=!!guest.tree&&!guest.moving;
      // Chegando ao galho, o pássaro já passa pela frente da copa.
      const depth=guest.tree?Math.max(p.y,this.tileGround(guest.tree.col,guest.tree.row).y+1):p.y;
      addLayer(depth,()=>this.critters.draw(c,guest.kind,p.x,p.y,this.scale*farScale(guest),{...guest,perched}),"wildlife");
    }
    if(!this.visiting&&this.trader.visible){
      const spot=this.trader.spot(),p=this.tileGround(spot.col,spot.row);
      addLayer(p.y,()=>this.trader.draw(c,p.x,p.y,this.scale),"trader");
    }
    for(const actor of this.dangers.actors){
      if(actor.delay>0)continue;
      const p=this.tileGround(actor.col+left,actor.row+top),size=this.scale*farScale(this.dangers.toForest(actor));
      const z=actor.z+(actor.kind==="crow"||actor.mode==="busy"?0:hopSpaces(this.paths.lift(actor,actor.kind==="mouse")));
      addLayer(p.y,()=>actor.carrying?this.critters.drawThief(c,p.x,p.y,size,{...actor,z}):this.critters.draw(c,actor.kind,p.x,p.y,size,{...actor,z,moving:actor.mode!=="busy",phase:actor.index*3}),actor.kind,actor);
    }

    // Quem está embaixo de um telheiro fica entre as duas partes dele, na ordem de sempre entre si.
    if(sheds.length)for(const layer of renderQueue){
      const shed=layer.at&&sheds.find(({covers})=>covers(layer.at));
      if(shed)layer.depth=shed.y+SHED_FRONT*(0.5+Math.max(-0.45,Math.min(0.45,(layer.depth-shed.y)/(this.tileH*4))));
    }

    // Ordem estável para elementos na mesma profundidade.
    renderQueue.sort((a,b)=>a.depth-b.depth);
    renderQueue.forEach(item=>item.draw());
    this.inScenery(c,()=>this.afterRain.drawButterflies(c,this.butterflySpots(),this.sky));

    // A noite e a chuva escurecem tudo até aqui. Avisos, balões e realces vêm depois e
    // continuam claros.
    this.drawWeatherLight(c);
    this.inScenery(c, view => this.afterRain.drawFlash(c, view));
    for (const { spot } of this.finds()) { const p = this.findPosition(spot); this.afterRain.drawTwinkle(c, p.x, p.y, this.scale, spot); }
    if (this.area) this.drawAreaMarks(c); else if (this.plotGroup) this.drawGroupMarks(c); else if (this.sowPlan) this.drawSowMarks(c); else this.drawQueueMarks(c);

    if(this.fishing?.phase==="bite")this.atLake(c,()=>this.lake.drawBite(c,this.fishing.bobber));

    // O que os animais têm pronto fica por cima de tudo, para ser fácil de ver e tocar.
    // Em visita não aparece, porque só o dono recolhe.
    if(!this.visiting)(this.state.animals||[]).forEach((animal,index)=>{
      const sign=herdSign(animal),ready=animalReady(animal);
      if((!ready&&!sign) || (this.gesture?.type==="animal-drag" && this.gesture.animalIndex===index)) return;
      const place=this.carried(animal)?this.animalPlace(animal,index):this.strolls.yieldPlace(animal,index),p=this.tileGround(place.col+left,place.row+top);
      if(sign)this.animals.drawSign(c,p.x,p.y,this.scale,animal,sign);
      if(!ready)return;
      if(animal.type==="cow")this.animals.drawBucket(c,p.x,p.y,this.scale,animal,index,place);
      else this.animals.drawProducts(c,p.x,p.y,this.scale,animal,index,place,this.items.own);
    });

    if(this.coolerMilk()&&!this.coolerMovePreview&&this.state.dairyCooler!==this.itemGhost?.item&&!this.visiting){
      const p=this.coolerScreenPosition(),milk=this.coolerMilk();
      this.items.drawCoolerBubble(c,p.x,p.y,this.scale,milk,milk>=roomOf(this.state.dairyCooler));
    }
    for(const item of this.state.items||[]){
      if(item===ghost?.item||this.visiting)continue;
      const center=itemCenter(item),p=this.tileGround(center.col+left,center.row+top);
      this.items.drawBubble(c,p.x,p.y,this.scale,item,this.state);
    }

    if(this.trader.ready&&this.trader.visible&&this.traderNews){
      const p=this.tileGround(TRADER_SPOT.col,TRADER_SPOT.row);
      this.trader.drawBubble(c,p.x,p.y,this.scale);
    }

    for(const actor of this.shownThreats()){
      const at=this.alertPosition(actor);
      this.critters.drawAlert(c,at.x,at.y,this.scale,actor);
    }

    if(this.gesture?.type==="plot-drag" && this.plotMovePreview){
      const {left,top}=this.gridSize();const p=isoToScreen(this.plotMovePreview.col+left,this.plotMovePreview.row+top,this.origin.x,this.origin.y,this.tileW,this.tileH);
      const plot=this.state.plots?.[this.gesture.plotIndex];if(plot){c.save();c.globalAlpha=0.72;this.drawPlot(c,p,plot);this.drawPlant(c,this.plotSoil(this.plotMovePreview.col+left,this.plotMovePreview.row+top),plot);c.restore();}
    }
    if(this.selectedPlotIndex!==null && this.gesture?.type!=="plot-drag"){
      const plot=this.state.plots?.[this.selectedPlotIndex];
      if(plot){
        const {left,top}=this.gridSize();
        const p=isoToScreen(plot.col+left,plot.row+top,this.origin.x,this.origin.y,this.tileW,this.tileH);
        const soilY=p.y+this.tileH*0.49-3*this.scale;
        // O destaque contorna a superfície elevada do canteiro.
        const w=this.tileW*0.46,h=this.tileH*0.45;
        c.strokeStyle="#fff6a8";
        c.lineWidth=2.5*this.scale;
        c.lineJoin="round";
        c.beginPath();
        c.moveTo(p.x,soilY-h);c.lineTo(p.x+w,soilY);c.lineTo(p.x,soilY+h);c.lineTo(p.x-w,soilY);
        c.closePath();
        c.stroke();
      }
    }
    if (this.state.plotMode && this.plotPreview) {
      const {left,top}=this.gridSize();
      const p=isoToScreen(this.plotPreview.col+left,this.plotPreview.row+top,this.origin.x,this.origin.y,this.tileW,this.tileH);
      const ground=this.tileGround(this.plotPreview.col+left,this.plotPreview.row+top);
      c.save();c.globalAlpha=0.62;
      if(this.state.paving)this.items.draw(c,ground.x,ground.y,this.scale,{type:this.state.paving,...this.plotPreview});
      else this.drawPlot(c,p,{crop:null,plantedAt:null});
      c.restore();
    }

    // Plaquinhas de compra ficam nas bordas externas e acompanham a expansão.
    if(!this.visiting){
      const landSigns=this.landSignPositions();
      this.drawLandSign(c,"right",landSigns.right.x,landSigns.right.y);
      this.drawLandSign(c,"bottom",landSigns.bottom.x,landSigns.bottom.y);
    }

    // Realces de interação são desenhados por último, sem interferir
    // na ordem física dos elementos da fazenda.
    if(this.selectedBuilding){
      const selected=this.buildingScreenPosition(this.selectedBuilding);
      c.strokeStyle="#fff7c2";
      c.lineWidth=2*this.scale;
      c.beginPath();
      c.ellipse(selected.x,selected.y+2*this.scale,43*this.scale,16*this.scale,0,0,Math.PI*2);
      c.stroke();
    }
    if (this.state.fenceMode && this.fencePreview) this.drawFencePreview(c, this.fencePreview);
    if (this.gesture?.type === "fence-armed-drag" && this.fenceMovePreview) this.drawFencePreview(c, this.fenceMovePreview);
    if (this.gesture?.type === "fence") {
      const fence=this.state.fences[this.gesture.fenceIndex];
      if(fence){
        const {a,b}=this.fenceScreenSegment(fence);
        c.strokeStyle="#fff7c2";c.lineWidth=4*this.scale;
        c.beginPath();c.moveTo(a.x,a.y-25*this.scale);c.lineTo(b.x,b.y-25*this.scale);c.stroke();
      }
    }
    c.restore();
  }

  drawPlot(c, p, plot) {
    const w = this.tileW * 0.43;
    const h = this.tileH * 0.41;
    const baseY = p.y + this.tileH * 0.49;
    const depth = 3 * this.scale;
    const soilY = baseY - depth;

    // Canteiro individual quadrado em perspectiva isométrica.
    const topPoints = [
      { x: p.x, y: soilY - h },
      { x: p.x + w, y: soilY },
      { x: p.x, y: soilY + h },
      { x: p.x - w, y: soilY }
    ];
    const path = (offsetY = 0) => {
      c.beginPath();
      c.moveTo(topPoints[0].x, topPoints[0].y + offsetY);
      for (let i = 1; i < topPoints.length; i++) {
        c.lineTo(topPoints[i].x, topPoints[i].y + offsetY);
      }
      c.closePath();
    };

    // Relevo baixo e discreto na borda frontal.
    c.beginPath();
    c.moveTo(p.x + w, soilY);
    c.lineTo(p.x, soilY + h);
    c.lineTo(p.x - w, soilY);
    c.lineTo(p.x - w, soilY + depth);
    c.lineTo(p.x, soilY + h + depth);
    c.lineTo(p.x + w, soilY + depth);
    c.closePath();
    c.fillStyle = "#69452f";
    c.fill();

    // Superfície de terra marrom, quadrada e sem decoração de folhas.
    path();
    const earth = c.createLinearGradient(p.x, soilY - h, p.x, soilY + h);
    earth.addColorStop(0, "#a8754c");
    earth.addColorStop(0.55, "#95623f");
    earth.addColorStop(1, "#875938");
    c.fillStyle = earth;
    c.fill();

    c.save();
    path();
    c.clip();
    // Sulcos arados na direção do canteiro, com um lado na luz e outro na sombra.
    for (let i = 0; i < 5; i++) {
      const t = (i + 0.5) / 5;
      const fromX = p.x - w * t, fromY = soilY - h + h * t;
      for (const [offset, color, width] of [
        [0, "rgba(66, 36, 20, 0.5)", 2.6],
        [-2.1, "rgba(222, 168, 112, 0.5)", 1.3]
      ]) {
        c.beginPath();
        c.moveTo(fromX, fromY + offset * this.scale);
        c.lineTo(fromX + w, fromY + h + offset * this.scale);
        c.strokeStyle = color;
        c.lineWidth = width * this.scale;
        c.stroke();
      }
    }
    c.restore();

    // Terra regada pela chuva fica escura e vai secando depois.
    if (this.sky.wet) {
      path();
      c.fillStyle = `rgba(44, 22, 14, ${(0.42 * this.sky.wet).toFixed(3)})`;
      c.fill();
    }

    path();
    c.strokeStyle = "#bd8b5e";
    c.lineWidth = Math.max(0.8, 1.05 * this.scale);
    c.stroke();

    // Marca na hora o canteiro que já está na fila do fazendeiro.
    const queueKey = `${plot.col}:${plot.row}`;
    if (this.queuedPlots.has(queueKey)) {
      path();
      c.fillStyle = "rgba(255, 246, 168, 0.4)";
      c.fill();
      const seed = this.queuedPlots.get(queueKey);
      if (seed && !plot.crop) this.plants.drawPlanned(c, p.x, soilY, this.scale, seed);
    }
  }

  /**
   * Contorno e sinal de "certo" nos canteiros que já estão na fila. Vêm depois das plantas e
   * da noite, para uma planta alta não esconder a escolha.
   */
  drawQueueMarks(c) {
    if (!this.queuedPlots.size) return;
    this.markPlots(c, this.state.plots.filter(plot => this.queuedPlots.has(`${plot.col}:${plot.row}`)), { line: "rgba(255, 246, 200, 0.75)", width: 1.6 });
  }

  /** Os canteiros escolhidos; sendo levados, verde onde cabem e vermelho onde o espaço está ocupado. */
  drawGroupMarks(c) {
    const { plots, move } = this.plotGroup;
    if (!move) { this.markPlots(c, [...plots], { line: "#fff6a8", width: 2.6, fill: "rgba(255, 246, 168, 0.3)" }); return; }
    const fits = [], blocked = [];
    for (const plot of plots) {
      const { col, row } = this.shownCell(plot);
      (this.groupCellFree?.(col, row) === false ? blocked : fits).push(plot);
    }
    this.markPlots(c, fits, { line: "#c9f58f", width: 2.6, fill: "rgba(160, 230, 90, 0.22)", check: false });
    this.markPlots(c, blocked, { line: "#ff6b57", width: 3, fill: "rgba(235, 60, 40, 0.45)", check: false });
  }

  /** Selecionar: a área sob o dedo e o que foi escolhido; sendo levado, verde onde cabe e vermelho onde não. */
  drawAreaMarks(c) {
    const { left, top } = this.gridSize(), s = this.scale, { things, move, blocked } = this.area, { gesture } = this;
    const corner = (col, row) => isoToScreen(col + left, row + top, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const box = (from, to) => { for (const [i, p] of [corner(from.col, from.row), corner(to.col + 1, from.row), corner(to.col + 1, to.row + 1), corner(from.col, to.row + 1)].entries()) i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y); c.closePath(); };
    const mark = (list, line, fill) => {
      c.beginPath();
      for (const thing of list) if (!("side" in thing)) { const cells = cellsOf(this.state, thing); box(cells[0], cells.at(-1)); }
      c.fillStyle = fill; c.fill();
      c.strokeStyle = line; c.lineWidth = 2.2 * s; c.stroke();
      c.beginPath();
      for (const thing of list) if ("side" in thing) { const { a, b } = this.fenceScreenSegment(thing); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); }
      c.lineWidth = 4.5 * s; c.stroke();
    };
    c.save();
    c.lineCap = c.lineJoin = "round";
    if (gesture?.type === "area-box") {
      const { from, to } = gesture, edge = (pick, key) => pick(from[key], to[key]);
      c.beginPath();
      box({ col: edge(Math.min, "col"), row: edge(Math.min, "row") }, { col: edge(Math.max, "col"), row: edge(Math.max, "row") });
      c.fillStyle = "rgba(255, 255, 255, .24)"; c.fill();
      c.strokeStyle = "#fff"; c.lineWidth = 3 * s; c.setLineDash([9 * s, 7 * s]); c.stroke(); c.setLineDash([]);
    }
    mark([...things].filter(thing => !blocked.has(thing)), move ? "#c9f58f" : "#fff6a8", move ? "rgba(160, 230, 90, .2)" : "rgba(255, 246, 168, .26)");
    mark([...blocked.keys()], "#ff6b57", "rgba(235, 60, 40, .45)");
    c.restore();
  }

  /** As partes que a plantadeira vai plantar, com o desenho da semente de cada canteiro. */
  drawSowMarks(c) {
    const { left, top } = this.gridSize(), s = this.scale, { seeds } = this.sowPlan;
    this.markPlots(c, [...seeds.keys()], { line: "#fff6a8", width: 2.2, fill: "rgba(255, 246, 168, 0.35)", check: false });
    c.save();
    c.font = `${17 * s}px sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#000";
    for (const [plot, seed] of seeds) {
      const { x, y } = this.plotSoil(plot.col + left, plot.row + top);
      c.fillText(CONFIG.crops[seed].emoji, x, y);
    }
    c.restore();
  }

  markPlots(c, plots, { line, width, fill = null, check = true }) {
    const { left, top } = this.gridSize(), s = this.scale, w = this.tileW * 0.43, h = this.tileH * 0.41;
    const marked = plots.map(plot => this.shownCell(plot)).map(cell => this.plotSoil(cell.col + left, cell.row + top));
    c.save();
    c.lineJoin = c.lineCap = "round";
    c.strokeStyle = line;
    c.lineWidth = width * s;
    c.beginPath();
    for (const { x, y } of marked) {
      c.moveTo(x, y - h); c.lineTo(x + w, y); c.lineTo(x, y + h); c.lineTo(x - w, y); c.closePath();
    }
    if (fill) { c.fillStyle = fill; c.fill(); }
    c.stroke();
    // O sinal fica no canto da frente do canteiro, longe do fruto.
    if (check) for (const { x, y } of marked) {
      const cy = y + h * 0.62;
      c.beginPath();
      c.arc(x, cy, 6.2 * s, 0, Math.PI * 2);
      c.fillStyle = "rgba(255, 250, 226, 0.94)";
      c.fill();
      c.strokeStyle = "rgba(74, 96, 48, 0.55)";
      c.lineWidth = 0.9 * s;
      c.stroke();
      c.beginPath();
      c.moveTo(x - 2.9 * s, cy + 0.2 * s); c.lineTo(x - 0.8 * s, cy + 2.3 * s); c.lineTo(x + 3.1 * s, cy - 2.2 * s);
      c.strokeStyle = "#55803a";
      c.lineWidth = 1.8 * s;
      c.stroke();
    }
    c.restore();
  }

  /** Centro da superfície de terra do canteiro, onde a planta se apoia. */
  plotSoil(col, row) {
    const p = this.tileGround(col, row);
    return { x: p.x, y: p.y - this.tileH * 0.01 - 3 * this.scale };
  }

  /** A planta que esconde o personagem fica meio transparente, aos poucos, até ele sair de trás. */
  plantAlpha(soil, plot) {
    let target = 1;
    if (this.state.player && plantLook(plot).stage >= 2) {
      const { left, top } = this.gridSize(), { player } = this.state, s = this.scale;
      const feet = this.tileGround(player.col + left, player.row + top), ahead = soil.y - feet.y;
      if (Math.abs(soil.x - feet.x) < 30 * s && ahead > -6 * s && ahead < 44 * s) target = 0.42;
    }
    return this.fade(plot, target);
  }

  /** A árvore também, quando esconde o personagem ou enquanto a pessoa escolhe um lugar no terreno. */
  treeAlpha(foot, tree) {
    let target = 1;
    if (this.itemGhost || this.plotGroup || this.sowPlan || this.area || this.state.plotMode || this.state.fenceMode) target = 0.45;
    else if (this.state.player && growthLeft(tree) < CONFIG.items[tree.type].tree.growth * 0.75) {
      const { left, top } = this.gridSize(), { player } = this.state, s = this.scale;
      const feet = this.tileGround(player.col + left, player.row + top), ahead = foot.y - feet.y;
      if (Math.abs(foot.x - feet.x) < 48 * s && ahead > 0 && ahead < 112 * s) target = 0.42;
    }
    return this.fade(tree, target);
  }

  /** O telhado também, para mostrar o personagem, o animal tocado ou o lugar onde soltar um deles. */
  shedAlpha(shed, ghost) {
    const chosen = this.state.animals?.[this.selectedAnimalIndex], under = place => !!place && underShed(shed, place);
    const show = this.gesture?.type === "animal-drag" || under(this.state.player) || chosen && under(this.animalPlace(chosen, this.selectedAnimalIndex)) ||
      ghost && (this.state.animals || []).some(under);
    return this.fade(shed, show ? 0.45 : 1);
  }

  fade(thing, target) {
    const now = performance.now(), last = this.plantFades.get(thing);
    // Sem movimento contínuo na tela, muda de uma vez.
    if (!last || this.plants.still) { this.plantFades.set(thing, { alpha: target, now }); return target; }
    const step = Math.min(1, (now - last.now) / 220);
    last.alpha += Math.max(-step, Math.min(step, target - last.alpha));
    last.now = now;
    return last.alpha;
  }

  drawPlant(c, soil, plot) {
    if (!plot.crop) return;
    c.save();
    c.globalAlpha *= this.plantAlpha(soil, plot);
    this.plants.draw(c, soil.x, soil.y, this.scale, plot);
    c.restore();
    // De noite os brilhos vêm depois da camada escura, em drawWeatherLight.
    if (this.plants.shines(plot) && !this.sky.night) this.plants.drawSparkles(c, soil.x, soil.y, this.scale, plot);
  }

  /** Chama `draw` com o canvas em unidades de cenário, na câmera atual. */
  inScenery(c, draw) {
    const s = this.scale;
    c.save();
    c.translate(this.origin.x, this.origin.y);
    c.scale(s, s);
    draw(this.sceneryView());
    c.restore();
  }

  /** Cantos do terreno na tela para o luar. A luz passa da borda, mais no fundo, onde os objetos altos aparecem. */
  moonlitLand(t) {
    const { cols, rows } = this.gridSize(), { x, y, zoom } = this.camera, back = 3.2 * (1 - t) + 0.6 * t, front = 1.8 * (1 - t) - 0.2 * t;
    return [[-back, -back], [cols + front, -back], [cols + front, rows + front], [-back, rows + front]].map(([col, row]) => {
      const p = isoToScreen(col, row, this.origin.x, this.origin.y, this.tileW, this.tileH);
      return [p.x * zoom + x, p.y * zoom + y];
    });
  }

  drawWeatherLight(c) {
    const { sky } = this, { left, top } = this.gridSize(), { x: cameraX, y: cameraY, zoom } = this.camera;
    if (!sky.night && !sky.grey) return;
    const lights = [], unit = this.scale * zoom;
    if (sky.night) for (const item of [...(this.state.items || []).filter(item => item !== this.itemGhost?.item), ...(this.itemGhost ? [this.itemGhost] : [])]) {
      const driving = item === this.drive?.item, light = driving ? machineLight(this.drive) : itemLight(item);
      if (!light) continue;
      const center = driving ? this.drive.place : itemCenter(item), ground = this.tileGround(center.col + left, center.row + top);
      const x = ground.x * zoom + cameraX, y = ground.y * zoom + cameraY;
      lights.push({ x, y, radius: light.radius * unit, power: light.power,
        bulbs: light.bulbs.map(([dx, dy, radius]) => ({ x: x + dx * unit, y: y + dy * unit, radius: radius * unit })) });
    }
    if (sky.night && this.trader.visible) {
      const spot = this.trader.spot(), ground = this.tileGround(spot.col, spot.row), { radius, power, bulbs } = this.trader.light;
      const x = ground.x * zoom + cameraX, y = ground.y * zoom + cameraY;
      lights.push({ x, y, radius: radius * unit, power, bulbs: power ? bulbs.map(([dx, dy, size]) => ({ x: x + dx * unit, y: y + dy * unit, radius: size * unit })) : [] });
    }
    const lake = this.state.pond && this.lakeCenter();
    if (sky.night && lake) {
      const { x, y, radius, power, bulbs } = Lake.light, at = { x: (lake.x + x * this.scale) * zoom + cameraX, y: (lake.y + y * this.scale) * zoom + cameraY };
      lights.push({ ...at, radius: radius * unit, power, bulbs: bulbs.map(([dx, dy, size]) => ({ x: at.x + dx * unit, y: at.y + dy * unit, radius: size * unit })) });
    }
    c.save();
    const pixel = this.canvas.width / this.width;
    c.setTransform(pixel, 0, 0, pixel, 0, 0);
    sky.drawLight(c, this.width, this.height, lights, t => this.moonlitLand(t));
    c.restore();
    if (!sky.night) return;

    this.inScenery(c, view => {
      sky.drawStars(c, view, this.landscape.key, pixel, g => {
        g.drawImage(this.landscape.canvas, view.left, view.top, view.right - view.left, view.bottom - view.top);
        // As árvores perto da fazenda ficam fora da paisagem pronta, mas também tapam o céu.
        for (const tree of this.state.trees || []) {
          const col = tree.col + (tree.fixed ? 0 : left), row = tree.row + (tree.fixed ? 0 : top);
          this.drawTree(g, (col - row) * 38, (col + row) * 19 + 19, (tree.size === "small" ? 0.76 : 1.15) / this.scale, tree.variant || 0, tree.type || "tree");
        }
      });
      sky.drawFireflies(c);
    });
    if (lake) this.atLake(c, () => this.lake.drawNight(c, sky.night, sky.grey, this.fishing, sky.halo));
    for (const plot of this.state.plots) {
      if (!this.plants.shines(plot) || (this.gesture?.type === "plot-drag" && this.state.plots[this.gesture.plotIndex] === plot)) continue;
      const cell = this.shownCell(plot), soil = this.plotSoil(cell.col + left, cell.row + top);
      this.plants.drawSparkles(c, soil.x, soil.y, this.scale, plot);
    }
  }

  drawHouse(c, x, y) {
    const s = this.scale;
    // Base em losango acompanha o mesmo plano do terreno isométrico.
    c.fillStyle = "#456b3b55";
    c.beginPath();
    c.moveTo(x, y - 13 * s);
    c.lineTo(x + 39 * s, y);
    c.lineTo(x, y + 13 * s);
    c.lineTo(x - 39 * s, y);
    c.closePath();
    c.fill();
    c.fillStyle = "#c9ad78";
    c.beginPath();
    c.moveTo(x, y - 10 * s);
    c.lineTo(x + 34 * s, y);
    c.lineTo(x, y + 10 * s);
    c.lineTo(x - 34 * s, y);
    c.closePath();
    c.fill();

    const wallTop = y - 53 * s;
    c.fillStyle = "#b66e4b";
    c.fillRect(x - 25 * s, wallTop, 50 * s, 53 * s);
    c.fillStyle = "#8b4938";
    c.beginPath();
    c.moveTo(x - 32 * s, wallTop + 2 * s);
    c.lineTo(x, y - 91 * s);
    c.lineTo(x + 32 * s, wallTop + 2 * s);
    c.lineTo(x + 24 * s, wallTop + 9 * s);
    c.lineTo(x, y - 76 * s);
    c.lineTo(x - 24 * s, wallTop + 9 * s);
    c.closePath();
    c.fill();

    c.fillStyle = "#f2d5a4";
    c.fillRect(x - 6 * s, y - 27 * s, 13 * s, 27 * s);
    c.fillStyle = "#a7d5e6";
    c.fillRect(x - 19 * s, y - 43 * s, 10 * s, 11 * s);
  }

  drawBarn(c, x, y) {
    const s = this.scale;
    c.fillStyle = "#456b3b55";
    c.beginPath();
    c.moveTo(x, y - 13 * s);
    c.lineTo(x + 39 * s, y);
    c.lineTo(x, y + 13 * s);
    c.lineTo(x - 39 * s, y);
    c.closePath();
    c.fill();
    c.fillStyle = "#c9ad78";
    c.beginPath();
    c.moveTo(x, y - 10 * s);
    c.lineTo(x + 34 * s, y);
    c.lineTo(x, y + 10 * s);
    c.lineTo(x - 34 * s, y);
    c.closePath();
    c.fill();

    const wallTop = y - 49 * s;
    c.fillStyle = "#c86c54";
    c.fillRect(x - 27 * s, wallTop, 54 * s, 49 * s);
    c.fillStyle = "#9d4f43";
    c.beginPath();
    c.moveTo(x - 34 * s, wallTop + 2 * s);
    c.lineTo(x, y - 88 * s);
    c.lineTo(x + 34 * s, wallTop + 2 * s);
    c.closePath();
    c.fill();

    c.fillStyle = "#f5dfb9";
    c.fillRect(x - 13 * s, y - 30 * s, 26 * s, 30 * s);
    c.strokeStyle = "#b66a54";
    c.lineWidth = 2 * s;
    c.beginPath();
    c.moveTo(x, y - 30 * s);
    c.lineTo(x, y);
    c.moveTo(x - 13 * s, y - 15 * s);
    c.lineTo(x + 13 * s, y - 15 * s);
    c.stroke();
  }

  /** Move os bichos. Fora da tela, ou escolhendo o lugar de algo, os perigos esperam. */
  updateCritters() {
    const now=performance.now(),seconds=Math.min(.1,(now-(this.crittersAt??now))/1000);
    this.crittersAt=now;
    if(!seconds||!this.canvas.offsetParent)return;
    const {state,dangers}=this,spotCost=(col,row)=>this.dogSpotCost(col,row);
    this.wildlife.update(seconds,{trees:(state.trees||[]).filter(tree=>tree.fixed),pond:state.pond?.fixed?state.pond:null,view:this.wildlifeView(),widest:this.width/(this.scale*MIN_ZOOM),night:this.isNight?.(),busy:!!dangers.visit});
    if(this.fishing){this.fishing.update(seconds);this.onFishingFrame?.(this.fishing);}
    // Quem está pescando não é surpreendido: uma visita só começa depois.
    if(!state.plotMode&&!state.fenceMode&&!this.itemGhost&&!this.area&&(!this.fishing||dangers.visit)){
      dangers.update(state,seconds,{player:state.player,cat:state.cat,dog:state.dog,night:this.isNaturalNight?.(),dark:this.isNight?.()});
    }
    const wolf=dangers.actors.find(({kind})=>kind==="wolf"),mouse=!dangers.visit?.harmless&&dangers.actors.find(({kind})=>kind==="mouse");
    // O cachorro deixa o lobo chegar perto do galinheiro e então parte para cima.
    const alarmed=wolf&&dangers.onLand(wolf,.6)&&(wolf.mode!=="coming"||distance(wolf,wolf.coop)<4);
    this.dog.chase(state.dog&&alarmed?wolf:null);
    this.cat.chase(state.cat&&mouse&&dangers.onLand(mouse,.3)?mouse:null);
    this.hens.update(state,seconds,{wolf:!!wolf&&wolf.mode!=="leaving"&&dangers.onLand(wolf,1.5),shelter:this.sky.rain>.3||!!this.isNight?.()},spotCost,now,(a,b)=>separated(state,a,b));
    this.updateStrolls(seconds,now);
  }

  /** Cogumelos nascidos depois da chuva. Em visita não aparecem: são do dono. */
  finds() { return this.visiting ? [] : this.state.finds?.spots || []; }
  findPosition(spot) { const {col,row}=FIND_SPOTS[spot];return this.tileGround(col,row); }
  findAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom,y=(screenY-this.camera.y)/this.camera.zoom,reach=Math.max(19*this.scale,20/this.camera.zoom);
    let best=null,near=reach;
    for(const {spot} of this.finds()){
      const p=this.findPosition(spot),far=Math.hypot(x-p.x,y-(p.y-11*this.scale));
      if(far<=near){near=far;best=spot;}
    }
    return best;
  }
  /** Células com poça, conferidas de novo a cada segundo: nada é desenhado embaixo do que está na fazenda. */
  puddles() {
    const now=performance.now();
    if(this.puddleMap&&now-this.puddleMap.at<1000&&this.puddleMap.state===this.state)return this.puddleMap.cells;
    const {cols,rows,left,top}=this.gridSize(),{state}=this,taken=new Set(),mark=(col,row)=>taken.add(`${Math.round(col)+left}:${Math.round(row)+top}`);
    for(const {col,row} of [...state.plots,...(state.dairyCooler?[state.dairyCooler]:[])])mark(col,row);
    for(const item of state.items||[])for(const cell of itemCells(item))mark(cell.col,cell.row);
    this.puddleMap={at:now,state,cells:puddleCells(cols,rows,(col,row)=>taken.has(`${col}:${row}`))};
    return this.puddleMap.cells;
  }
  /** Onde as borboletas passeiam: nas flores da fazenda e em dois cantos do campo. */
  butterflySpots() {
    const {left,top}=this.gridSize(),at=(col,row)=>({x:(col-row)*38,y:(col+row+1)*19}),spots=[at(1.6,-1.7),at(-1.5,.3)];
    for(const item of this.state.items||[])if(["flowers","flowercart"].includes(item.type)&&spots.length<8)spots.push(at(item.col+left,item.row+top));
    for(const plot of this.state.plots)if(plot.crop==="sunflower"&&plotReady(plot)&&spots.length<5)spots.push(at(plot.col+left,plot.row+top));
    return spots;
  }

  /** Bichos atacando que já entraram na fazenda. */
  shownThreats() { return this.dangers.threats.filter(actor=>!(actor.delay>0)&&!actor.guarded&&this.dangers.onLand(actor,1)); }

  /** Centro do aviso. Com o bicho fora da tela, ele fica na beirada, para ninguém ser pego de surpresa. */
  alertPosition(actor) {
    const {left,top}=this.gridSize(),p=this.tileGround(actor.col+left,actor.row+top),{x,y,zoom}=this.camera,margin=26;
    const within=(value,from,to,offset)=>Math.max((from-offset)/zoom,Math.min((to-offset)/zoom,value));
    return {
      x:within(p.x,this.insets.left+margin,this.width-margin,x),
      y:within(p.y-this.critters.alertHeight(actor)*this.scale,this.insets.top+margin,this.height-this.insets.bottom-margin,y)
    };
  }

  /** O toque é em um bicho atacando, ou no aviso dele? */
  threatAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom,y=(screenY-this.camera.y)/this.camera.zoom,{left,top}=this.gridSize();
    return this.shownThreats().some(actor=>{
      const at=this.alertPosition(actor),p=this.tileGround(actor.col+left,actor.row+top);
      return Math.hypot(x-at.x,y-at.y)<=Math.max(20*this.scale,24/this.camera.zoom)||this.critters.hit(actor.kind,(x-p.x)/this.scale,(y-p.y)/this.scale,actor.z);
    });
  }

  petPosition(pet) {
    const {left,top}=this.gridSize();
    return this.tileGround(this.state[pet].col+left,this.state[pet].row+top);
  }

  /** Onde o animal está agora: { col, row, right, ... }, de src/game/stroll.js. */
  animalPlace(animal,index) {
    if(this.carried(animal))return {col:Math.round(animal.col),row:Math.round(animal.row),...this.strolls.resting(animal,index)};
    return this.strolls.of(animal,index);
  }

  /** Os patos, com a posição de cada um em state.animals, menos o que está sendo arrastado. */
  ducks() {
    return (this.state.animals||[]).map((animal,index)=>({animal,index}))
      .filter(({animal,index})=>isDuck(animal)&&!this.carried(animal)&&!(this.gesture?.type==="animal-drag"&&this.gesture.animalIndex===index));
  }
  /** Em que parte do pato é o toque: "body", "nest" ou null. */
  duckTouch(animal,index,screenX,screenY) {
    const {x,y}=this.lakeCenter();
    return this.strolls.ducks.hit({x:((screenX-this.camera.x)/this.camera.zoom-x)/this.scale,y:((screenY-this.camera.y)/this.camera.zoom-y)/this.scale},animal,index);
  }
  /** O ninho e, em terra, o pato e os patinhos entram na fila de profundidade. */
  queueDuck(c,animal,index,addLayer) {
    const {left,top}=this.gridSize(),{ducks}=this.strolls,nest=this.tileGround(Math.round(animal.col)+left,Math.round(animal.row)+top);
    if(this.carried(animal)){addLayer(nest.y,()=>{c.save();c.translate(nest.x,nest.y);c.scale(this.scale,this.scale);ducks.drawPreview(c,0,0,animal,index);c.restore();},"nest",animal);return;}
    addLayer(nest.y-.5,()=>{c.save();c.translate(nest.x,nest.y);c.scale(this.scale,this.scale);ducks.drawNest(c,0,0,animal);c.restore();},"nest",animal);
    for(const walker of ducks.walkers(animal,index,index===this.selectedAnimalIndex)){
      addLayer(this.lakeCenter().y+walker.y*this.scale,()=>this.atLake(c,()=>walker.draw(c,flutterLift(this.state,walker))),"duck",walker);
    }
  }

  /** Os passeios das vacas, dos bois, dos bezerros e dos patos. */
  updateStrolls(seconds,now) {
    const {state}=this,grid=this.gridSize(),{left,top}=grid,arranging=!!(state.plotMode||state.fenceMode||state.paving||this.itemGhost||this.plotGroup||this.sowPlan||this.area);
    // Tocado, o animal espera um pouco: dá tempo de girar, vender ou arrastar.
    const touched=this.gesture?.animalIndex;
    if(this.calledIndex!==this.selectedAnimalIndex||touched!=null){this.calledIndex=this.selectedAnimalIndex;this.calledAt=now;}
    const player=state.player?[state.player,...(this.playerMove?[this.playerMove.to,this.playerMove.path.at(-1)]:[])]:[];
    this.strolls.update(state,grid,seconds,{
      raining:this.sky.rain>.15,home:arranging,night:!!this.isNight?.(),fishing:!!this.fishing,bridge:!!state.bridge,view:this.lakeSight(),
      held:(animal,index)=>index===touched||index===this.armedAnimalIndex||(index===this.selectedAnimalIndex&&now-this.calledAt<CALL_MS)||!!this.isTending?.(animal,index),
      solid:(col,row)=>this.sceneryBlocked(col,row,left,top),
      people:[...player,...(this.drive?[this.drive.place]:[])].map(({col,row})=>({col:Math.round(col),row:Math.round(row)}))
    },now);
  }

  /** A parte da tela à mostra, em unidades de cenário contadas do centro do lago. */
  lakeSight() {
    const {x,y}=this.lakeCenter(),{camera,scale}=this;
    return {left:(-camera.x/camera.zoom-x)/scale,right:((this.width-camera.x)/camera.zoom-x)/scale,top:(-camera.y/camera.zoom-y)/scale,bottom:((this.height-camera.y)/camera.zoom-y)/scale};
  }

  /** O toque é no cachorro? O item ou animal que estiver na frente dele vale primeiro. */
  dogAt(screenX,screenY,...others) { return this.petAt("dog",screenX,screenY,...others); }
  petAt(kind,screenX,screenY,...others) {
    const pet=this.state?.[kind];
    if(!pet||others.some(other=>other&&itemDepth(other)>pet.col+pet.row&&!this.belowRoof(other,pet,screenX,screenY)))return false;
    const p=this.petPosition(kind),dx=((screenX-this.camera.x)/this.camera.zoom-p.x)/this.scale,dy=((screenY-this.camera.y)/this.camera.zoom-p.y)/this.scale;
    return kind==="dog"?this.dog.hit(dx,dy):this.critters.hit(kind,dx,dy+this.cat.lift);
  }

  /** Altura do pulo do cachorro ou do gato por cima de uma cerca, em unidades da fazenda. */
  petLift(kind) {
    const pet=this[kind],animal=this.state[kind];
    return pet.leaping?leapLift(this.state,pet.leg.from,pet.leg.to,animal):pet.quarry?this.paths.lift(animal):0;
  }
  onCooler(col,row) {
    const cooler=this.state.dairyCooler;
    return !!cooler&&Math.abs(cooler.col-col)<.62&&Math.abs(cooler.row-row)<.62;
  }
  /** Há algo que um bicho precisa contornar ali? Vale também para a mata, fora do terreno. */
  critterBlocked(col,row) {
    const {cols,rows,left,top}=this.gridSize(),x=col+left,y=row+top;
    if(this.onCooler(col,row)||this.playerCellBlocked(col,row,left,top))return true;
    // Na frente do terreno não há por onde passar.
    if(x>-.5&&y>-.5)return x>cols-.5||y>rows-.5;
    const spot=toScene({col:x,row:y}),lake=toScene(LAKE_SPOT);
    return inLake(spot.x-lake.x,spot.y-lake.y,1.1);
  }

  /** Os passeios do cachorro e do gato. */
  updatePets() {
    const {state}=this,places={dog:"doghouse",cat:"catbed"};
    for(const kind of ["dog","cat"]){
      this[kind].update(state[kind],state.player,{
        raining:this.sky.rain>.15,called:!!this.isCallingPet?.(kind),homes:petSpots(state,places[kind]),land:this.gridSize(),drive:this.drive,
        shelters:()=>[...shelterCells(state)].map(([key,cost])=>{const [col,row]=key.split(",").map(Number);return {col,row,cost};}),
        spotCost:(col,row)=>this.petSpotCost(kind,col,row),
        route:(from,to)=>{
          const path=this.landRoute(to,from,cell=>this.onCooler(cell.col,cell.row))||[],end=path.at(-1)||{col:Math.round(from.col),row:Math.round(from.row)};
          if(end.col!==to.col||end.row!==to.row)return null;
          // Parado fora do centro do espaço, ele não corta por cima do que está ao lado.
          const aside=Math.hypot(Math.round(from.col)-from.col,Math.round(from.row)-from.row)>.02;
          return path.length&&aside&&!this.paths.clear(from,path[0],true)?[...this.paths.plan(from,path[0],true).points,...path.slice(1)]:path;
        }
      });
    }
  }
  /** A casinha em que o cachorro está ou está entrando, ou null: { x, y, flip, inside }, com o centro dela no chão. */
  kennelOf(dog) {
    if(this.dog.quarry)return null;
    for(const home of petSpots(this.state,"doghouse")){
      const inside=insideKennel(home,dog);
      if(!inside)continue;
      const {left,top}=this.gridSize();
      return {...this.tileGround(home.item.col+left,home.item.row+top),flip:!!home.item.flip,inside};
    }
    return null;
  }
  /** dogSpotCost, sem um sentar em cima do outro. */
  petSpotCost(kind,col,row) {
    const other=kind==="dog"?"cat":"dog",place=this[other].path.length?this[other].goal:this.state[other];
    return this.dogSpotCost(col,row)+(this.state[other]&&Math.hypot(place.col-col,place.row-row)<.7?6:0);
  }
  /** O personagem chegou perto do cachorro ou do gato: passa a mão na cabeça dele. */
  strokePet(kind) {
    const {player}=this.state,spot=this[kind].comeTo(player,(col,row)=>this.petSpotCost(kind,col,row));
    this.stroking=kind;
    this.playPlantingAnimation("petting");
    // Quase de lado, para o braço aparecer.
    this.playerHeading=Math.sign((spot.col-player.col)-(spot.row-player.row))*Math.PI*.42;
  }

  /** Quanto um lugar é ruim para o cachorro ou o gato sentar. */
  dogSpotCost(col,row) {
    const {cols,rows,left,top}=this.gridSize();
    if(col<-left-.4||row<-top-.4||col>cols-left-.6||row>rows-top-.6||this.onCooler(col,row)||this.playerCellBlocked(col,row,left,top))return Infinity;
    if(nearFence(this.state,col,row))return 4;
    return this.state.plots.some(plot=>Math.abs(plot.col-col)<.6&&Math.abs(plot.row-row)<.6)?3:0;
  }

  animalBubbleAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom;
    const y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    const animals=this.state?.animals||[];
    const drawn=BUCKET_RADIUS*this.scale;
    // O dedo quase nunca acerta o meio: vale uma folga em volta, menos sobre um canteiro.
    const radius=this.plotAt(screenX,screenY)===-1?Math.max(drawn,30/this.camera.zoom):Math.max(drawn,22/this.camera.zoom);
    let best=-1,nearest=radius;
    animals.forEach((animal,index)=>{
      if(!animalReady(animal))return;
      const place=this.strolls.yieldPlace(animal,index),p=this.tileGround(place.col+left,place.row+top),offset=bubbleOffset(animal,place);
      const distance=Math.hypot(x-p.x-offset.x*this.scale,y-p.y-offset.y*this.scale);
      if(distance<=nearest){nearest=distance;best=index;}
    });
    // A folga não cobre o corpo dos animais: tocar neles abre as opções.
    if(best!==-1&&nearest>drawn&&this.animalAt(screenX,screenY)!==-1)return -1;
    return best;
  }

  animalAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom;
    const y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    const animals=this.state?.animals||[];
    // Testa a silhueta efetivamente desenhada, começando pelo animal mais à frente.
    const order=animals.map((animal,index)=>({animal,index,place:this.animalPlace(animal,index)}))
      .sort((a,b)=>(b.place.col+b.place.row)-(a.place.col+a.place.row)||b.index-a.index);
    for(const {animal,index,place} of order){
      if(isDuck(animal)){if(this.duckTouch(animal,index,screenX,screenY))return index;continue;}
      const p=this.tileGround(place.col+left,place.row+top);
      if(this.animals.hit((x-p.x)/this.scale,(y-p.y)/this.scale,animal,place)) return index;
    }
    return -1;
  }

  /** Muda o animal para o lugar da prévia, se estiver livre. */
  dropAnimal(index) {
    const animal=this.state.animals?.[index];
    if(!animal||!this.animalMovePreview)return;
    const {col,row}=this.animalMovePreview,free=animalCellFree(this.state,this.gridSize(),col,row,animal);
    if(free){animal.col=col;animal.row=row;this.strolls.settle(animal);}
    this.onAnimalMove?.(free?"finish":"blocked",animal);
  }

  updateAnimalMovePreview(screenX,screenY) {
    const tile=this.findTile(screenX,screenY);this.animalMovePreview=tile?{col:tile.col,row:tile.row}:null;this.draw();
  }



  queueFencePieces(c,fence,index,addLayer) {
    if(isLow(fence)){
      const {a,b}=this.fenceScreenSegment(fence);
      if(index===this.selectedFenceIndex)addLayer(Math.min(a.y,b.y)-this.tileH/4,()=>{
        c.save();c.strokeStyle="rgba(255,243,166,.85)";c.lineWidth=22*this.scale;c.lineCap="round";
        c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();c.restore();
      },"fence-glow");
      for(const {y,draw} of this.fences.strips(c,a,b,this.scale,fence,this.state.player))addLayer(y,draw,"fence");
      return;
    }
    if(isGate(fence)){
      const {center}=this.fenceScreenSegment(fence);
      addLayer(center.y,()=>{
        if(index===this.selectedFenceIndex){
          c.save();c.fillStyle="rgba(255,243,166,.75)";c.beginPath();c.ellipse(center.x,center.y,30*this.scale,15*this.scale,0,0,Math.PI*2);c.fill();c.restore();
        }
        this.items.drawGate(c,center.x,center.y,this.scale,fence,this.state.player);
      },"gate");
      return;
    }
    // Cada poste e cada trecho de madeira recebe sua própria profundidade.
    // Assim, uma cerca que atravessa a profundidade do animal pode ficar
    // parcialmente atrás e parcialmente à frente dela.
    const {a,b}=this.fenceScreenSegment(fence);
    const dx=b.x-a.x,dy=b.y-a.y,s=this.scale;
    const points=[0,0.5,1].map(t=>({x:a.x+dx*t,y:a.y+dy*t}));
    points.forEach((p,postIndex)=>{
      addLayer(p.y,()=>{
        if(index===this.selectedFenceIndex && this.gesture?.type!=="fence-armed-drag"){
          c.save();c.fillStyle="#fff3a6";c.fillRect(p.x-5*s,p.y-25*s,10*s,27*s);c.restore();
        }
        c.fillStyle="#68452e";c.fillRect(p.x-2.8*s,p.y-22*s,5.6*s,24*s);
        c.fillStyle="#bd8954";c.fillRect(p.x-2.2*s,p.y-22*s,2.2*s,22*s);
        c.fillStyle="#d7aa70";c.fillRect(p.x-3*s,p.y-23*s,6*s,3*s);
      },"fence-post");
    });
    for(let section=0;section<2;section++){
      const p1=points[section],p2=points[section+1];
      const depth=(p1.y+p2.y)/2;
      addLayer(depth,()=>{
        c.lineCap="round";
        if(index===this.selectedFenceIndex && this.gesture?.type!=="fence-armed-drag"){
          c.strokeStyle="#fff3a6";c.lineWidth=12*s;
          c.beginPath();c.moveTo(p1.x,p1.y-14*s);c.lineTo(p2.x,p2.y-14*s);c.stroke();
        }
        c.strokeStyle="#4d392855";c.lineWidth=5*s;
        c.beginPath();c.moveTo(p1.x,p1.y+2*s);c.lineTo(p2.x,p2.y+2*s);c.stroke();
        for(const lift of [8,18]){
          c.strokeStyle=lift===8?"#9a683d":"#b7834e";c.lineWidth=4*s;
          c.beginPath();c.moveTo(p1.x,p1.y-lift*s);c.lineTo(p2.x,p2.y-lift*s);c.stroke();
          c.strokeStyle="#d5a36b";c.lineWidth=1*s;
          c.beginPath();c.moveTo(p1.x,p1.y-(lift+1)*s);c.lineTo(p2.x,p2.y-(lift+1)*s);c.stroke();
        }
      },"fence-rail");
    }
  }

  drawFenceItem(c,fence,index) {
    // Esconde a peça na posição antiga enquanto a prévia acompanha o dedo.
    const {a,b}=this.fenceScreenSegment(fence),s=this.scale;
    if(index===this.selectedFenceIndex && this.gesture?.type!=="fence-armed-drag"){
      c.save();c.strokeStyle="#fff3a6";c.lineWidth=12*s;c.lineCap="round";
      c.beginPath();c.moveTo(a.x,a.y-14*s);c.lineTo(b.x,b.y-14*s);c.stroke();c.restore();
    }
    const dx=b.x-a.x,dy=b.y-a.y;
    c.lineCap="round";
    c.strokeStyle="#4d392855";c.lineWidth=5*s;
    c.beginPath();c.moveTo(a.x,a.y+2*s);c.lineTo(b.x,b.y+2*s);c.stroke();
    for(const lift of [8,18]){
      c.strokeStyle=lift===8?"#9a683d":"#b7834e";c.lineWidth=4*s;
      c.beginPath();c.moveTo(a.x,a.y-lift*s);c.lineTo(b.x,b.y-lift*s);c.stroke();
      c.strokeStyle="#d5a36b";c.lineWidth=1*s;
      c.beginPath();c.moveTo(a.x,a.y-(lift+1)*s);c.lineTo(b.x,b.y-(lift+1)*s);c.stroke();
    }
    for(const t of [0,0.5,1]){
      const x=a.x+dx*t,y=a.y+dy*t;
      c.fillStyle="#68452e";c.fillRect(x-2.8*s,y-22*s,5.6*s,24*s);
      c.fillStyle="#bd8954";c.fillRect(x-2.2*s,y-22*s,2.2*s,22*s);
      c.fillStyle="#d7aa70";c.fillRect(x-3*s,y-23*s,6*s,3*s);
    }
  }

  drawFence(c, layer="all") {
    (this.state.fences||[]).forEach((fence,index)=>{
      if(this.gesture?.type==="fence-armed-drag" && index===this.gesture.fenceIndex) return;
      const side=((fence.side||0)%4+4)%4;
      // Arestas superiores do losango (0 e 3) ficam atrás;
      // arestas inferiores (1 e 2) ficam à frente na perspectiva isométrica.
      const isFront=side===1||side===2;
      if(layer==="back" && isFront) return;
      if(layer==="front" && !isFront) return;
      this.drawFenceItem(c,fence,index);
    });
  }

  /** Estilo da porteira nesta borda: o fixo do item, o da cerca que está ali ou o das vizinhas. */
  gateStyleAt(edge, self = null, type = gateItem(self)) {
    if (CONFIG.items[type].gate) return CONFIG.items[type].gate;
    const others = { fences: this.state.fences.filter(fence => fence !== self) };
    const under = others.fences.find(fence => edgeKey(fence) === edgeKey(edge));
    return under ? styleOf(under) : neighborStyle(others, edge) || (self ? styleOf(self) : "wood");
  }

  drawFencePreview(c, fence) {
    const { a, b, center } = this.fenceScreenSegment(fence), s = this.scale;
    const dx = b.x - a.x, dy = b.y - a.y;
    c.save();
    c.globalAlpha = 0.78;
    c.fillStyle = "#fff6a8";
    c.strokeStyle = "#426d2e";
    c.lineWidth = 2 * s;
    c.beginPath();
    c.moveTo(center.x, center.y - this.tileH * 0.34);
    c.lineTo(center.x + this.tileW * 0.34, center.y);
    c.lineTo(center.x, center.y + this.tileH * 0.34);
    c.lineTo(center.x - this.tileW * 0.34, center.y);
    c.closePath();
    c.fill();
    c.stroke();
    const moving = this.gesture?.type === "fence-armed-drag" ? this.state.fences[this.gesture.fenceIndex] : null;
    const gate = moving ? isGate(moving) : !!CONFIG.items[this.state.fenceKind]?.edge;
    // A porteira já aparece com o jeito da cerca onde vai ficar.
    const style = gate ? this.gateStyleAt(fence, moving, moving ? gateItem(moving) : this.state.fenceKind) : moving ? moving.style : this.state.fenceKind;
    const piece = styled({ ...fence, ...(gate && { kind: "gate" }) }, style || "wood");
    if (isLow(piece)) {
      this.fences.draw(c, a, b, s, piece);
      c.restore();
      return;
    }
    if (gate) {
      this.items.drawGate(c, center.x, center.y, s, fence, null);
      c.restore();
      return;
    }
    c.lineCap = "round";
    c.strokeStyle = "#315f2b"; c.lineWidth = 7 * s;
    c.beginPath(); c.moveTo(a.x, a.y - 12 * s); c.lineTo(b.x, b.y - 12 * s); c.stroke();
    c.strokeStyle = "#b8e68d"; c.lineWidth = 4 * s;
    c.beginPath(); c.moveTo(a.x, a.y - 20 * s); c.lineTo(b.x, b.y - 20 * s); c.stroke();
    for (const t of [0, 0.5, 1]) {
      const x = a.x + dx * t, y = a.y + dy * t;
      c.fillStyle = "#315f2b"; c.fillRect(x - 3 * s, y - 25 * s, 6 * s, 25 * s);
      c.fillStyle = "#d8f2b8"; c.fillRect(x - 2 * s, y - 24 * s, 2 * s, 22 * s);
    }
    c.restore();
  }

  /** Área visível da câmera, em unidades de cenário. */
  /** O que a câmera mostra, e onde acaba a barra do alto, para os pássaros passarem à vista. */
  wildlifeView() { const view=this.sceneryView();return {...view,clear:view.top+this.insets.top/view.unit}; }
  sceneryView() {
    const unit=this.scale*this.camera.zoom;
    const x=-(this.camera.x+this.origin.x*this.camera.zoom)/unit;
    const y=-(this.camera.y+this.origin.y*this.camera.zoom)/unit;
    return {unit,left:x,top:y,right:x+this.width/unit,bottom:y+this.height/unit};
  }

  drawBackground(c,cols,rows) {
    const view=this.sceneryView(),time=performance.now();
    c.save();
    c.scale(view.unit,view.unit);
    c.translate(-view.left,-view.top);
    const {night,clouds}=this.sky,rain=this.sky.grey,heavy=Math.max(this.sky.rain,clouds),sun=(1-night)*(1-heavy);
    scenery.drawSky(c,view,night,rain);
    if(sun>0){
      c.globalAlpha=sun;
      // Ao entardecer o sol desce para trás dos morros.
      scenery.drawSun(c,-150,-scenery.HORIZON-90+night*110);
    }
    // De noite as nuvens somem um pouco, para a lua e as estrelas aparecerem.
    c.globalAlpha=1-night*(1-rain)*.75;
    // As nuvens passam devagar e recomeçam do outro lado.
    for(const [start,height,size,speed] of [[-20,92,.62,2.2],[300,120,.85,1.6],[620,96,.55,2.6],[960,190,.95,1.8],[1330,104,.7,2],
      ...(heavy?[[120,70,1.15,3],[430,150,1.3,2.4],[760,84,1.2,2.8],[1100,140,1.35,2.2],[1480,76,1.2,3.1]]:[])]){
      const x=(start+time/1000*speed+800)%1700-800;
      // As nuvens carregadas, maiores, só chegam com o céu fechado.
      if(size>1)c.globalAlpha=heavy;
      scenery.drawCloud(c,x,-scenery.HORIZON-height,size,rain);
    }
    c.restore();

    // Morros, campo e terreno só mudam quando a câmera ou a fazenda mudam.
    const {width,height}=this.canvas;
    const key=[width,height,view.unit,view.left,view.top,cols,rows].join();
    if(this.landscape?.key!==key){
      const canvas=this.landscape?.canvas||document.createElement("canvas");
      canvas.width=width;canvas.height=height;
      const g=canvas.getContext("2d"),pixel=width/this.width;
      g.scale(pixel*view.unit,pixel*view.unit);
      g.translate(-view.left,-view.top);
      scenery.drawLandscape(g,view,cols,rows);
      // A mata usa as mesmas peças prontas das árvores, aqui em unidades de cenário.
      scenery.forest(view,({x,y,size,type,variant})=>{
        if(type==="bush")this.drawSceneryFlora(g,x,y,variant,size/this.scale);
        else this.drawTree(g,x,y,size/this.scale,variant,type);
      });
      this.landscape={key,canvas};
    }
    c.drawImage(this.landscape.canvas,0,0,this.width,this.height);
    c.save();
    c.scale(view.unit,view.unit);
    c.translate(-view.left,-view.top);
    this.afterRain.drawRainbow(c,this.sky);
    this.afterRain.drawBolt(c,view);
    c.restore();
  }

  dropSprites() {
    // Zerar o tamanho devolve a memória na hora; sem isso o Safari demora.
    for(const sprite of this.sprites.values())sprite.width=sprite.height=0;
    this.sprites.clear();
    this.spritePixels=0;
  }

  /**
   * Com pouca memória o iPhone apaga o que estava na memória de vídeo, e o chão e a luz ficam
   * pretos. Refaz tudo o que estava guardado pronto.
   */
  repaintAll() {
    dropSheets();
    this.dropSprites();
    this.landscape=null;
    this.sky.paintGlows();
    this.afterRain.rainbow=null;
    this.plants.forget();
    this.draw();
  }

  /** Desenha uma peça do cenário a partir de uma cópia pronta, para a tela ficar leve. */
  drawSprite(c,name,x,y,size,box,draw) {
    const s=this.scale*size;
    // Nitidez em degraus: ampliar a fazenda não recria as peças a cada quadro.
    const step=1.35;
    const detail=step**Math.ceil(Math.log(Math.abs(c.getTransform().a)*s)/Math.log(step));
    const key=`${name}@${detail.toFixed(3)}`;
    let sprite=this.sprites.get(key);
    if(!sprite){
      if(this.spritePixels>SPRITE_PIXELS)this.dropSprites();
      sprite=document.createElement("canvas");
      sprite.width=Math.ceil(box.width*detail);sprite.height=Math.ceil(box.height*detail);
      const g=sprite.getContext("2d");
      g.scale(detail,detail);g.translate(box.width/2,box.height-box.below);
      draw(g);
      this.sprites.set(key,sprite);
      this.spritePixels+=sprite.width*sprite.height;
    }
    c.drawImage(sprite,x-box.width/2*s,y-(box.height-box.below)*s,box.width*s,box.height*s);
  }

  drawSceneryFlora(c,x,y,variant=0,size=1){
    this.drawSprite(c,`bush${variant%3}`,x,y,size,{width:44,height:30,below:8},g=>scenery.drawBush(g,0,0,variant));
  }

  pondAt(screenX,screenY){
    if(!this.state?.pond || this.state.pond.fixed)return false;
    const x=(screenX-this.camera.x)/this.camera.zoom;
    const y=(screenY-this.camera.y)/this.camera.zoom;
    const pond=this.state.pond;
    const {left,top}=this.gridSize();
    const p=this.tileGround(pond.col+(pond.fixed?0:left),pond.row+(pond.fixed?0:top));
    const dx=(x-p.x)/(72*this.scale),dy=(y-(p.y-5*this.scale))/(34*this.scale);
    return dx*dx+dy*dy<=1.25;
  }

  /** Chama `draw` com o canvas em unidades de cenário, no centro do lago. */
  atLake(c,draw) {
    const {x,y}=this.lakeCenter();
    c.save();
    c.translate(x,y);c.scale(this.scale,this.scale);
    draw();
    c.restore();
  }

  treeAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom;
    const y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    const trees=this.state?.trees||[];
    for(let index=trees.length-1;index>=0;index--){
      const tree=trees[index];
      if(tree.fixed) continue;
      const p=this.tileGround(tree.col+(tree.fixed?0:left),tree.row+(tree.fixed?0:top));
      const size=tree.size==="small"?0.76:1.15;
      const scale=this.scale*size;
      const localX=(x-p.x)/scale;
      const localY=(y-p.y)/scale;
      const palm=tree.type==="palm";
      const canopy=palm
        ? ((localX/88)**2+((localY+45)/83)**2<=1)
        : ((localX/43)**2+((localY+68)/48)**2<=1);
      const trunk=Math.abs(localX)<=9 && localY<=4 && localY>=(palm?-121:-68);
      if(canopy||trunk) return index;
    }
    return -1;
  }

  drawTree(c,x,y,size=1,variant=0,type="tree") {
    this.drawSprite(c,`${type}${variant}`,x,y,size,{width:170,height:190,below:16},g=>scenery.drawTree(g,0,0,1,variant,type));
  }

  /** Há uma construção, uma árvore ou uma lagoa do cenário ali? */
  sceneryBlocked(col,row,left,top) {
    // Construções ocupam mais de uma célula; mantém uma faixa livre ao redor.
    for(const building of Object.values(this.state.buildings||{})){
      if(!building) continue;
      const buildingCol=building.col-left,buildingRow=building.row-top;
      const radiusX=building===this.state.buildings.house?1.15:1.05;
      const radiusY=building===this.state.buildings.house?1.0:0.9;
      if(Math.abs(buildingCol-col)<radiusX&&Math.abs(buildingRow-row)<radiusY)return true;
    }
    // Árvores e coqueiros bloqueiam a base do tronco, não a copa.
    for(const tree of this.state.trees||[]){
      const tx=tree.col-(tree.fixed?left:0),ty=tree.row-(tree.fixed?top:0);
      if(Math.abs(tx-col)<0.78&&Math.abs(ty-row)<0.78)return true;
    }
    if(this.state.pond){
      const pond=this.state.pond,px=pond.col-(pond.fixed?left:0),py=pond.row-(pond.fixed?top:0);
      if(Math.abs(px-col)<1.15&&Math.abs(py-row)<1.05)return true;
    }
    return false;
  }

  playerCellBlocked(col,row,left,top) {
    if(this.sceneryBlocked(col,row,left,top))return true;
    for(const animal of this.strolls.taken(this.state)){
      if(Math.abs(animal.col-col)<0.62&&Math.abs(animal.row-row)<0.62)return true;
    }
    for(const item of this.state.items||[]){
      const center=itemCenter(item),{cols,rows}=itemSpan(item),reach=side=>0.62+(side-1)/2;
      if(!CONFIG.items[item.type].walkable&&Math.abs(center.col-col)<reach(cols)&&Math.abs(center.row-row)<reach(rows))return true;
    }
    // As cercas ocupam só a borda: quem impede de atravessar é findLandPath.
    return false;
  }

  /** Ponta do píer, em espaços da fazenda. Fica fora do terreno. */
  pierTip() {
    const {left,top}=this.gridSize();
    return {col:PIER.tip-left,row:PIER.row-top};
  }
  onPier() { const {left}=this.gridSize(); return this.state.player.col<-left-.5; }
  /** O personagem ou, se ele está no píer, a beirada do terreno mais perto. */
  dryPlayer() {
    const {player}=this.state;
    return player&&this.onPier()?{...player,col:-this.gridSize().left}:player;
  }

  /** Caminho até um espaço da fazenda ou até a ponta do píer, de onde quer que ele esteja. */
  findPlayerPath(destination) {
    const {player}=this.state,tip=this.pierTip(),toPier=destination.col===tip.col&&destination.row===tip.row;
    if(!player||(!toPier&&!this.onPier()))return this.findLandPath(destination);
    if(toPier&&this.onPier())return Math.hypot(player.col-tip.col,player.row-tip.row)<.05?[]:[tip];
    const {rows,left,top}=this.gridSize(),shore={col:PIER.shore-left,row:tip.row};
    const beside=row=>({col:-left-.95,row}),out=row=>row===tip.row?[shore,tip]:[beside(row),shore,tip];
    // Sai pela beirada do terreno mais perto do píer que esteja livre; uma porteira também serve.
    const edges=Array.from({length:rows},(_,row)=>({col:-left,row:row-top})).sort((a,b)=>Math.abs(a.row-tip.row)-Math.abs(b.row-tip.row))
      .filter(({col,row})=>!this.playerCellBlocked(col,row,left,top)&&!(this.state.fences||[]).some(fence=>!isGate(fence)&&!isLow(fence)&&edgeKey(fence)===edgeKey({col,row,side:3})));
    if(toPier){
      const here={col:Math.round(player.col),row:Math.round(player.row)};
      for(const edge of edges){
        if(edge.col===here.col&&edge.row===here.row)return out(edge.row);
        const path=this.findLandPath(edge),last=path[path.length-1];
        if(last&&last.col===edge.col&&last.row===edge.row)return [...path,...out(edge.row)];
      }
      // Tudo cercado e sem porteira: pula a cerca, para o lago nunca ficar fora de alcance.
      return out(here.row);
    }
    const back=edge=>[...out(edge.row).slice(0,-1).reverse(),edge];
    for(const edge of edges){
      const path=this.findLandPath(destination,edge);
      if(path.length||(edge.col===destination.col&&edge.row===destination.row))return [...back(edge),...path];
    }
    const {cols}=this.gridSize(),col=Math.max(-left,Math.min(cols-left-1,destination.col)),row=Math.max(-top,Math.min(rows-top-1,destination.row));
    return this.playerCellBlocked(col,row,left,top)?[]:[shore,{col,row}];
  }

  /** A própria célula ou, se estiver ocupada, a livre mais perto dela. */
  nearestFreeCell(target) {
    const {cols,rows,left,top}=this.gridSize();
    if(!this.playerCellBlocked(target.col,target.row,left,top))return target;
    for(let radius=1;radius<=4;radius++){
      for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
        if(Math.max(Math.abs(dx),Math.abs(dy))!==radius)continue;
        const p={col:target.col+dx,row:target.row+dy};
        if(p.col>=-left&&p.row>=-top&&p.col<cols-left&&p.row<rows-top&&!this.playerCellBlocked(p.col,p.row,left,top))return p;
      }
    }
    return null;
  }

  /** O personagem já está no lugar de onde cuida desta célula, mesmo quando ela está ocupada? */
  playerReached({col,row}) {
    return !this.onPier()&&this.landRoute({col,row})?.length===0;
  }

  findLandPath(destination,start) { return this.landRoute(destination,start)||[]; }

  /**
   * Os espaços até o destino: vazio se já está lá, null se não há caminho. Com o destino ocupado,
   * vai até um livre perto dele, de preferência do mesmo lado da cerca. Com ele fechado por uma
   * cerca sem porteira, vai até o lado de fora dela. avoid(espaço): lugares a mais para evitar.
   */
  landRoute(destination,start=this.state.player||{col:0,row:4},avoid=null) {
    const {cols,rows,left,top}=this.gridSize();
    const to={col:Math.max(-left,Math.min(cols-left-1,Math.round(destination.col))),
      row:Math.max(-top,Math.min(rows-top-1,Math.round(destination.row)))};
    const key=(p)=>`${p.col},${p.row}`;
    const startNode={col:Math.round(start.col),row:Math.round(start.row)};
    const here=p=>p.col===startNode.col&&p.row===startNode.row;
    if(here(to))return [];
    const known=new Map();
    const blocked=p=>{
      const k=key(p);
      if(!known.has(k))known.set(k,this.playerCellBlocked(p.col,p.row,left,top)||!!avoid?.(p));
      return known.get(k);
    };
    const high=walls(this.state),closedEdges=new Set(high.map(edgeKey)),free=!blocked(to),spots=[];
    // Sem lugar no destino serve um a até 4 espaços; atrás de uma cerca, só o vizinho.
    for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
      const p={col:to.col+dx,row:to.row+dy},far=Math.max(Math.abs(dx),Math.abs(dy));
      if(p.col<-left||p.row<-top||p.col>=cols-left||p.row>=rows-top||(far>1&&free)||blocked(p))continue;
      spots.push({p,rank:far+(far&&separated(this.state,to,p,high)?10:0)});
    }
    spots.sort((a,b)=>a.rank-b.rank);
    if(!spots.length)return null;
    const [{p:goal}]=spots;
    if(here(goal))return [];
    const search=(from,goal,climb=false)=>this.searchLand(from,goal,{blocked,walls:closedEdges,climb});
    const straight=search(startNode,goal);
    if(straight.path)return straight.path;
    // A procura já passou por tudo o que ele alcança. Se o destino está livre e a parte dele é a
    // maior, quem está fechado é o personagem: ele sai por cima da cerca, para não ficar preso.
    if(closedEdges.size&&search(goal,null).reached.size>straight.reached.size){
      const out=search(startNode,goal,true).path;
      if(out)return out;
    }
    const next=spots.find(({p})=>straight.reached.has(key(p)));
    return next?(here(next.p)?[]:straight.pathTo(next.p)):null;
  }

  /**
   * Procura o caminho entre dois espaços do terreno; sem `goal`, passa por todos os que alcança.
   * walls: bordas fechadas, que só `climb` deixa atravessar.
   * Devolve { path, reached, pathTo }: path é null se não chegou.
   */
  searchLand(startNode,goal,{blocked,walls,climb}) {
    const {cols,rows,left,top}=this.gridSize(),key=p=>`${p.col},${p.row}`,ahead=p=>goal?Math.hypot(goal.col-p.col,goal.row-p.row):0;
    const directions=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
    const open=[startNode],came=new Map(),g=new Map([[key(startNode),0]]),fScore=new Map([[key(startNode),ahead(startNode)]]);
    const closed=new Set(),jumps=jumpEdges(this.state),walled=(a,b)=>walls.has(edgeBetween(a,b)),fenced=(a,b)=>jumps.has(edgeBetween(a,b))||walled(a,b);
    const pathTo=end=>{const path=[end];for(let k=key(end);came.has(k);){const previous=came.get(k);path.unshift(previous);k=key(previous);}return path.slice(1);};
    while(open.length){
      open.sort((a,b)=>(fScore.get(key(a))??Infinity)-(fScore.get(key(b))??Infinity));
      const current=open.shift(),currentKey=key(current);
      if(goal&&current.col===goal.col&&current.row===goal.row)return {path:pathTo(current),reached:closed,pathTo};
      if(closed.has(currentKey))continue;closed.add(currentKey);
      for(const [dx,dy] of directions){
        const next={col:current.col+dx,row:current.row+dy},nextKey=key(next);
        if(next.col < -left||next.row < -top||next.col>=cols-left||next.row>=rows-top||blocked(next)||closed.has(nextKey))continue;
        // Não permite cortar diagonalmente entre dois obstáculos.
        if(dx&&dy&&(blocked({col:current.col+dx,row:current.row})||blocked({col:current.col,row:current.row+dy})))continue;
        if(!climb&&(!dx||!dy)&&walled(current,next))continue;
        if(dx&&dy&&(jumps.size||walls.size)){
          // Nem passar pela ponta de uma cerca.
          const a={col:current.col+dx,row:current.row},b={col:current.col,row:current.row+dy};
          if(fenced(current,a)||fenced(current,b)||fenced(a,next)||fenced(b,next))continue;
        }
        // Pular uma cerca só vale a pena quando não há outro caminho.
        const tentative=(g.get(currentKey)??Infinity)+(dx&&dy?1.414:1)+(!dx||!dy?(fenced(current,next)?JUMP_COST:0):0);
        if(tentative>=(g.get(nextKey)??Infinity))continue;
        came.set(nextKey,current);g.set(nextKey,tentative);
        fScore.set(nextKey,tentative+ahead(next));
        if(!open.some(node=>key(node)===nextKey))open.push(next);
      }
    }
    return {path:null,reached:closed,pathTo};
  }

  movePlayerTo(col, row) {
    if (!this.state || this.drive) return;
    const rawPath=this.findPlayerPath({col,row});
    if(!rawPath.length){
      // Tocar no próprio fazendeiro faz ele acenar.
      const player=this.state.player;
      if(player&&!this.playerMove&&!this.playerAction&&Math.round(player.col)===col&&Math.round(player.row)===row)this.greet();
      return;
    }

    // Remove pontos intermediários na mesma linha: o personagem só vira
    // quando o caminho realmente faz uma curva, não a cada quadrícula.
    const path=[];
    for(const point of rawPath){
      if(path.length>=2){
        const a=path[path.length-2],b=path[path.length-1];
        const oldDx=Math.sign(b.col-a.col),oldDy=Math.sign(b.row-a.row);
        const newDx=Math.sign(point.col-b.col),newDy=Math.sign(point.row-b.row);
        if(oldDx===newDx&&oldDy===newDy){path[path.length-1]=point;continue;}
      }
      path.push(point);
    }
    if(this.playerAnimationFrame)cancelAnimationFrame(this.playerAnimationFrame);

    // Ângulo do caminho na tela: 0 = de frente, positivo = para a direita.
    const facing=(from,to)=>{
      const dx=to.col-from.col,dy=to.row-from.row;
      return Math.atan2(dx-dy,dx+dy);
    };
    this.greetingStarted=null;
    const started=frameTime();
    this.playerMove={path,index:0,from:{...this.state.player},to:path[0],
      started,duration:stepTime(this.state.player,path[0])*this.pace};
    this.playerHeading=facing(this.state.player,path[0]);

    const animate=now=>{
      if(!this.playerMove||!this.state)return;
      const move=this.playerMove;
      // Passo constante de um espaço ao outro. O tempo que sobra passa para o próximo espaço:
      // parar em cada um faria o personagem andar aos trancos.
      while(now-move.started>=move.duration){
        this.state.player={...move.to};
        if(++move.index>=move.path.length){
          this.playerMove=null;this.playerAnimationFrame=null;this.draw();
          window.dispatchEvent(new CustomEvent("farm:player-moved",{detail:this}));return;
        }
        move.started+=move.duration;
        move.from={...move.to};move.to=move.path[move.index];
        this.playerHeading=facing(move.from,move.to);
        move.duration=stepTime(move.from,move.to)*this.pace;
      }
      const {from,to}=move,progress=Math.max(0,(now-move.started)/move.duration);
      this.state.player={col:from.col+(to.col-from.col)*progress,row:from.row+(to.row-from.row)*progress};
      this.draw();
      this.playerAnimationFrame=requestAnimationFrame(animate);
    };
    this.playerAnimationFrame=requestAnimationFrame(animate);
  }

  /** target: célula do que está sendo cuidado, para o fazendeiro olhar para ela. */
  playPlantingAnimation(action="planting",target=null) {
    if(this.playerActionFrame)cancelAnimationFrame(this.playerActionFrame);
    this.greetingStarted=null;this.playerActionProgress=0;
    if(target){
      const dx=Math.round(target.col)-this.state.player.col,dy=Math.round(target.row)-this.state.player.row;
      if(dx||dy)this.playerHeading=Math.atan2(dx-dy,dx+dy);
    }
    this.playerAction=action;const started=frameTime(),duration=action==="petting"?3300:(action==="harvesting"?1050:action==="milking"?1650:1350)*this.pace;
    const animate=now=>{
      if(this.playerAction!==action)return;
      this.playerActionProgress=Math.min(1,Math.max(0,(now-started)/duration));this.draw();
      if(now-started<duration){this.playerActionFrame=requestAnimationFrame(animate);return;}
      this.playerAction=null;this.playerActionFrame=null;this.draw();
      window.dispatchEvent(new CustomEvent("farm:planting-finished",{detail:this}));
    };
    this.playerActionFrame=requestAnimationFrame(animate);
  }

  /**
   * Leva a máquina pelo caminho de planRoute, com o personagem na cabine.
   * onWork(plots): canteiros alcançados; onDone: ela voltou para a vaga.
   */
  startDrive(item,route,{onWork,onDone}) {
    this.greetingStarted=null;
    // Com o cachorro ou o gato ao lado, o motor liga um pouco antes, e ele tem tempo de sair.
    const center=itemCenter(item),beside=["dog","cat"].some(kind=>this.state[kind]&&!this[kind].home&&distance(this.state[kind],center)<3.5);
    const drive=this.drive=new Drive(item,route,frameTime(),onWork,beside?700:0);
    const animate=now=>{
      if(this.drive!==drive)return;
      drive.update(now);
      if(drive.done)this.drive=null;
      this.draw();
      if(drive.done)onDone();else requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }
  /** Fazenda recomeçada: a máquina some no meio do caminho. */
  stopDrive() { this.drive=null; }

  /** Mostra outro personagem (veja CONFIG.characters). Ele acena assim que aparece. */
  async setCharacter(key,look) {
    this.look=look;
    if(key===this.character){
      await this.farmer3D?.dress(look);
      this.draw();
      return;
    }
    this.character=key;
    const {sprites}=CONFIG.characters[key];
    const stillWanted=()=>this.character===key;
    this.farmerSprite.src=`./assets/${sprites}`;
    try {
      const {Farmer3D}=await import("./farmer3d.js");
      if(this.farmer3D)await this.farmer3D.changeModel(CONFIG.characters[key],look,stillWanted);
      else {
        const farmer3D=await Farmer3D.load(CONFIG.characters[key],look);
        // Outra escolha feita durante o carregamento cuida do próprio modelo.
        if(!stillWanted())return;
        this.farmer3D=farmer3D;
        farmer3D.onLost=()=>this.repaintAll();
        this.farmerFootLine=Farmer3D.footLine;
        // A roupa pode ter mudado durante o carregamento.
        if(this.look!==look)await farmer3D.dress(this.look);
      }
      if(!stillWanted())return;
      this.greet();
      this.startAmbientAnimation();
    } catch(error) {
      if(!stillWanted())return;
      console.warn("Modelo 3D do personagem indisponível; usando a imagem de reserva.",error);
      this.farmer3D=null;
      this.draw();
    }
  }
  /** Foto do personagem com outra roupa, para o provador da Loja, ou null se não houver 3D. */
  async portrait(look,heading,size) {
    return this.farmer3D?this.farmer3D.portrait(look,heading,size):null;
  }
  /** Faz o fazendeiro virar para a tela e acenar. */
  greet() {
    this.playerHeading=0;
    this.greetingStarted=performance.now();
    this.draw();
  }

  /** Mantém a respiração e o aceno em movimento enquanto a fazenda está visível. */
  startAmbientAnimation() {
    if(this.ambientStarted)return;
    this.ambientStarted=true;
    // Com movimento reduzido, a fazenda só se anima enquanto há um perigo acontecendo.
    const still=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let last=0;
    const animate=now=>{
      requestAnimationFrame(animate);
      // Andar e trabalhar já redesenham a fazenda a cada quadro.
      if(this.playerMove||this.playerAction||!this.canvas.offsetParent)return;
      if(still&&!this.dangers.visit&&!this.fishing)return;
      if(now-last<(this.trader.moving||this.dangers.visit||this.afterRain.flashing||this.fishing||this.dog.quarry||this.cat.quarry?0:this.dog.moving||this.cat.moving||this.wildlife.guest?.moving||this.hens.shown?.some(hen=>hen.moving)||this.strolls.moving?32:this.greetingStarted===null?80:32))return;
      last=now;this.draw();
    };
    requestAnimationFrame(animate);
  }

  /** O personagem em 3D. É a parte mais cara: em um computador lento, a pose muda a cada dois quadros. */
  farmerFrame(pose) {
    if(this.detail===1)return this.farmer3D.render(pose);
    const kept=this.farmerCopy??={canvas:document.createElement("canvas"),at:-Infinity},now=performance.now();
    if(now-kept.at<POSE_MS&&kept.model===this.farmer3D.model)return kept.canvas;
    const drawn=this.farmer3D.render(pose),{canvas}=kept;
    canvas.width=drawn.width;canvas.height=drawn.height;
    canvas.getContext("2d").drawImage(drawn,0,0);
    kept.at=now;kept.model=this.farmer3D.model;
    return canvas;
  }

  farmerPose() {
    if(this.playerMove||this.playerAction)this.idleSince=null;
    if(this.playerMove)return {move:"walk"};
    if(this.playerAction==="petting"){
      // O braço sobe quando o bicho senta ao lado, e desce no fim do carinho.
      const petted=this[this.stroking].petted(),reach=Math.max(0,Math.min(1,petted*7,(1-petted)*7));
      const pet={reach:reach*reach*(3-2*reach),stroke:Math.sin(petted*Math.PI*8)};
      // O gato é baixinho: o personagem se abaixa.
      return this.stroking==="cat"?{move:"crouch",progress:pet.reach*.32,pet:{...pet,low:true}}:{move:"idle",pet};
    }
    if(this.playerAction)return {move:"crouch",progress:this.playerActionProgress,milking:this.playerAction==="milking"};
    if(this.greetingStarted!==null){
      const progress=(performance.now()-this.greetingStarted)/2900;
      if(progress<1)return {move:"wave",progress};
      this.greetingStarted=null;
    }
    if(this.fishing){
      // De lado, para a vara e a linha aparecerem inteiras; com o peixe na mão, mostra para quem joga.
      const {phase,tension}=this.fishing;
      this.playerHeading=phase==="caught"?-Math.PI/5:-Math.PI*.42;
      return {move:"idle",rod:phase==="reel"?.35+tension*.65:phase==="caught"?.8:.2};
    }
    // Depois de um instante parado, volta a olhar para quem está jogando.
    this.idleSince??=performance.now();
    if(performance.now()-this.idleSince>1500)this.playerHeading=0;
    return {move:"idle"};
  }

  /** Mão que segura a vara, em unidades de cenário, do centro do lago. */
  placeRodHand(x,y) {
    const lake=this.lakeCenter();
    this.rodHand={x:(x-lake.x)/this.scale,y:(y-lake.y)/this.scale};
  }

  /** lift: altura do pulo sobre uma cerca baixa. A sombra fica no chão. */
  drawFarmer(c,x,y,lift=0) {
    const s=this.scale*0.9;
    c.save();
    c.translate(x,y);
    c.fillStyle="rgba(52,78,40,.22)";
    c.beginPath(); c.ellipse(0,-2,17*s,5*s,0,0,Math.PI*2); c.fill();
    c.translate(0,-lift*this.scale);

    // O modelo 3D tem esqueleto e movimentos próprios; o ponto de contato com o
    // chão e a fila de profundidade são os mesmos dos outros objetos.
    if(this.farmer3D){
      try {
        const box=92*s;
        // Renderiza perto do tamanho final na tela para ficar nítido e leve.
        const pixels=box*Math.abs(c.getTransform().a);
        const size=Math.max(128,Math.min(512,Math.ceil(pixels*(this.detail<1?1.1:1.6)/32)*32));
        const pose=this.farmerPose();
        const modelCanvas=this.farmerFrame({heading:this.playerHeading,size,...pose});
        c.drawImage(modelCanvas,-box/2,-2*s-box*this.farmerFootLine,box,box);
        if(pose.rod!==undefined)this.placeRodHand(x-box/2+this.farmer3D.grip.x*box,y-2*s-box*this.farmerFootLine+this.farmer3D.grip.y*box);
        c.restore();
        return;
      } catch(error) {
        if(!this.farmer3DWarned)console.warn("Falha ao renderizar o fazendeiro 3D; usando sprite de reserva.",error);
        this.farmer3DWarned=true;
      }
    }

    if(this.fishing)this.placeRodHand(x-9*s,y-32*s);
    if(this.farmerSprite?.complete && this.farmerSprite.naturalWidth) {
      // Reserva sem 3D: frente, perfil direito, costas e perfil esquerdo.
      const dir=((Math.round(this.playerHeading/(Math.PI/2))%4)+4)%4;
      const side=this.farmerSprite.naturalHeight,box=92*s;
      c.drawImage(this.farmerSprite,dir*side,0,side,side,-box/2,-2*s-box*0.849,box,box);
    } else {
      c.fillStyle="#d9ad62"; c.beginPath(); c.ellipse(0,-56*s,16*s,5*s,0,0,Math.PI*2); c.fill();
      c.fillStyle="#3478b9"; c.beginPath(); c.roundRect(-9*s,-38*s,18*s,29*s,5*s); c.fill();
      c.fillStyle="#e8b184"; c.beginPath(); c.arc(0,-48*s,10*s,0,Math.PI*2); c.fill();
    }
    c.restore();
  }

  pick(x, y) {
    const tile = this.findTile(x, y);
    if (!tile) return;
    if(this.state.plotMode) {
      this.onPlotPlace?.(tile.col,tile.row,"tap");
    } else {
      const plotIndex=this.plotAt(x,y);
      if(plotIndex!==-1){const plot=this.state.plots[plotIndex];this.onPlotClick(plot.col,plot.row);}
      else this.movePlayerTo(tile.col,tile.row);
    }
  }
}
