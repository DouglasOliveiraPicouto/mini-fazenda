import { CONFIG } from "../config.js";
import { isoToScreen } from "./tiles.js";

export class FarmRenderer {
  constructor(canvas, onPlotClick, onBuildingTap, onBuildingMove, onBuildingMoveStart, onFencePlace, onFenceMove, onFenceTap, onFenceTarget, onFenceDragStart, onAnimalMove, onPlotPlace, onPlotMove, onTreeMove, onPondTap, onPondMove, onAnimalTap, onCoolerTap, onCoolerMove, onLandSignTap, onLandSignMove) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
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
    this.renderedExpansions = null;
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.pointers = new Map();
    this.gesture = null;
    this.lastDiagnosticMoveAt = 0;
    this.fencePreview = null;
    this.playerMove = null;
    this.playerAction = null;
    this.playerActionFrame = null;
    this.playerHeading = 0;
    this.playerActionProgress = 0;
    this.greetingStarted = null;
    this.farmer3D = null;
    this.farmer3DLoading = import("./farmer3d.js")
      .then(async ({ Farmer3D }) => {
        this.farmer3D = await Farmer3D.load();
        this.farmerFootLine = Farmer3D.footLine;
        this.greet();
        this.startAmbientAnimation();
      })
      .catch(error => console.warn("Modelo 3D do fazendeiro indisponível; usando aparência anterior.", error));
    this.farmerSprite = new Image();
    this.farmerSprite.onload = () => this.draw();
    this.farmerSprite.src = "./assets/fazendeiro-sprites.webp";
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener("pointerdown", e => this.pointerDown(e));
    canvas.addEventListener("pointermove", e => this.pointerMove(e));
    canvas.addEventListener("pointerup", e => this.pointerUp(e));
    canvas.addEventListener("pointercancel", e => this.pointerUp(e));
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
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    // O canvas fica com tamanho zero quando a navegação mobile abre
    // Plantio/Armazém. Não recalcula a câmera enquanto estiver oculto.
    if (rect.width < 1 || rect.height < 1) return;

    const previousView = this.width > 0 && this.height > 0 && this.scale > 0 && this.origin
      ? {
          width: this.width,
          height: this.height,
          scale: this.scale,
          origin: { ...this.origin },
          camera: { ...this.camera }
        }
      : null;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = rect.width;
    this.height = rect.height;

    const { tileW, tileH } = CONFIG.grid;
    const { cols, rows } = CONFIG.grid;
    // A fazenda começa posicionada abaixo do horizonte, mas a câmera
    // transforma o cenário inteiro, sem prender o mundo à faixa verde.
    const mapWidth = (cols + rows - 2) * tileW / 2 + tileW + 20;
    const groundHeight = ((cols + rows - 2) / 2 + 1) * tileH;
    const buildingRoofHeight = 100;
    const greenTop = this.height * 0.46;
    const greenHeight = this.height - greenTop;
    // Reserva espaço para o terreno e também para o telhado das construções.
    this.scale = Math.min(
      (this.width - 24) / mapWidth,
      (greenHeight - 20) / (groundHeight + buildingRoofHeight + 20),
      1
    );
    this.tileW = tileW * this.scale;
    this.tileH = tileH * this.scale;

    // Mantém a linha do horizonte como parte do mundo e posiciona
    // construções e terreno logo abaixo dela na visão inicial.
    const scaledRoofHeight = buildingRoofHeight * this.scale;
    const scaledGroundHeight = ((cols + rows - 2) / 2 + 1) * this.tileH;
    const contentHeight = scaledGroundHeight + scaledRoofHeight;
    this.origin = {
      x: this.width / 2 - (tileW / 4) * this.scale,
      y: this.height * 0.46 + scaledRoofHeight +
        Math.max(0, (greenHeight - contentHeight) / 2)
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

    this.clampCamera();
    this.draw();
  }

  setState(state) {
    this.state = state;
    if (state.fenceMode) {
      if (!this.fencePreview) {
        const { cols, rows, left, top } = this.gridSize();
        this.fencePreview = { col: Math.floor(cols / 2) - left, row: Math.floor(rows / 2) - top, side: state.fenceDirection || 0 };
      } else this.fencePreview.side = state.fenceDirection || 0;
    } else this.fencePreview = null;
    const expansions = Math.max(0, Number(state.landExpansions) || 0);
    if (this.renderedExpansions !== expansions) {
      this.renderedExpansions = expansions;
      this.resize();
    } else this.draw();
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

  clampCamera() {
    const { cols, rows, left, top } = this.gridSize();
    const a = isoToScreen(0, 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const b = isoToScreen(cols - 1, 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const d = isoToScreen(cols - 1, rows - 1, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const e = isoToScreen(0, rows - 1, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const entrance = isoToScreen(left, top, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const s = this.scale;
    const bounds = {
      minX: Math.min(e.x - this.tileW / 2, entrance.x - 139 * s),
      maxX: Math.max(b.x + this.tileW / 2, entrance.x + 139 * s),
      minY: Math.min(entrance.y - 100 * s, a.y - 23 * s),
      maxY: d.y + this.tileH + 3 * s
    };
    const sideMargin = 18;
    // A câmera considera a tela inteira. Céu, horizonte e fazenda são
    // desenhados no mesmo espaço e podem ser explorados em conjunto.
    const axis = (offset, min, max, viewStart, viewEnd) => {
      const low = viewStart - min * this.camera.zoom;
      const high = viewEnd - max * this.camera.zoom;
      if (low > high) return Math.max(high, Math.min(low, offset));
      return Math.max(low, Math.min(high, offset));
    };
    this.camera.x = axis(this.camera.x, bounds.minX, bounds.maxX, sideMargin, this.width - sideMargin);
    this.camera.y = axis(this.camera.y, bounds.minY, bounds.maxY, 8, this.height - 8);
  }

  zoomAt(x, y, factor) {
    const oldZoom = this.camera.zoom;
    const newZoom = Math.max(0.65, Math.min(2.6, oldZoom * factor));
    if (Math.abs(newZoom - oldZoom) < 0.001) return;
    // Mantém o ponto escolhido estável durante o zoom, mesmo na área inicial.
    const worldX = (x - this.camera.x) / oldZoom;
    const worldY = (y - this.camera.y) / oldZoom;
    this.camera.zoom = newZoom;
    this.camera.x = x - worldX * newZoom;
    this.camera.y = y - worldY * newZoom;
    this.clampCamera();
    this.draw();
  }

  resetCamera() {
    this.camera.zoom = 1;
    this.camera.x = 0;
    this.camera.y = 0;
    this.clampCamera();
    this.draw();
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
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top, startX: e.clientX, startY: e.clientY, moved: false };
    const coolerHit=this.coolerAt(point.x,point.y);
    if(!coolerHit && this.selectedCooler){this.selectedCooler=false;this.draw();}
    this.pointers.set(e.pointerId, point);
    this.reportDiagnostic("pointerdown",{pointerId:e.pointerId,pointerType:e.pointerType,buttons:e.buttons,x:point.x,y:point.y,expanded:this.canvas.closest(".world-panel")?.classList.contains("farm-expanded")||false});
    if (this.pointers.size === 1) {
      const landSide=this.landSignAt(point.x,point.y);
      if(landSide){const worldX=(point.x-this.camera.x)/this.camera.zoom,worldY=(point.y-this.camera.y)/this.camera.zoom;const sign=this.landSignPositions()[landSide];this.gesture={type:"land-sign",side:landSide,pointerId:e.pointerId,offsetX:sign.x-worldX,offsetY:sign.y-worldY};return;}
      if (this.armedFenceIndex !== null && this.armedFenceIndex !== undefined) {
        this.gesture = { type: "fence-armed-drag", fenceIndex: this.armedFenceIndex, pointerId: e.pointerId };
        this.armedFenceIndex = null;
        this.updateFenceMovePreview(point.x, point.y);
      } else if (this.state?.fenceMode && this.state.fenceInventory > 0) {
        this.gesture = { type: "fence-placement", pointerId: e.pointerId };
        this.updateFencePreview(point.x, point.y);
      } else if (this.state?.plotMode) {
        this.gesture = { type: "plot-placement", pointerId: e.pointerId };
        this.updatePlotPreview(point.x, point.y);
      } else {
      this.selectedTreeIndex=null;
      const plotIndex=this.plotAt(point.x,point.y);
      if(plotIndex!==-1){
        if(this.selectedPlotIndex===plotIndex){
          const plot=this.state.plots?.[plotIndex];
          this.gesture={type:"plot-drag",plotIndex,pointerId:e.pointerId,fromCol:plot?.col,fromRow:plot?.row};
        }else{
          this.selectedPlotIndex=plotIndex;
          this.gesture={type:"plot-select-pending",plotIndex,pointerId:e.pointerId};
          this.draw();
        }
        this.gesture.holdTimer=setTimeout(()=>{
          const current=this.state.plots?.[plotIndex];
          if(current && this.gesture?.pointerId===e.pointerId && !point.moved){
            this.gesture.plotHoldTriggered=true;
            this.onPlotClick(current.col,current.row,"hold");
          }
        },650);
      } else {
      this.selectedPlotIndex=null;
      if(coolerHit){
        const cooler=this.state.dairyCooler;
        if(this.selectedCooler){
          const cp=this.coolerScreenPosition();
          const wx=(point.x-this.camera.x)/this.camera.zoom,wy=(point.y-this.camera.y)/this.camera.zoom;
          this.gesture={type:"cooler-drag",pointerId:e.pointerId,offsetX:cp.x-wx,offsetY:cp.y-wy};
        }else{this.selectedCooler=true;this.gesture={type:"cooler-select-pending",pointerId:e.pointerId};this.draw();}
        return;
      }
      const milkBucketIndex = this.milkBucketAt(point.x, point.y);
      const animalIndex = milkBucketIndex !== -1 ? milkBucketIndex : this.animalAt(point.x, point.y);
      if (animalIndex !== -1) {
        if (milkBucketIndex !== -1) {
          this.selectedAnimalIndex = animalIndex;
          this.gesture = { type: "animal-milk-tap", animalIndex, pointerId: e.pointerId };
        } else
        if (this.selectedAnimalIndex === animalIndex) {
          // Um toque apenas mantém/seleciona a vaca. O arrasto só começa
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
          }
          }
        }
      }
      }
      }
      }
    } else if (this.pointers.size === 2) {
      if (this.gesture?.holdTimer) clearTimeout(this.gesture.holdTimer);
      this.gesture = null;
      const pts = [...this.pointers.values()];
      this.gesture = {
        type: "pinch",
        distance: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        zoom: this.camera.zoom,
        cameraX: this.camera.x,
        cameraY: this.camera.y,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2
      };
      for (const p of this.pointers.values()) p.moved = true;
    }
  }

  pointerMove(e) {
    if (!this.pointers.has(e.pointerId)) return;
    const rect = this.canvas.getBoundingClientRect();
    const p = this.pointers.get(e.pointerId);
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const distanceFromStart = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
    if (distanceFromStart > (this.gesture?.type==="land-sign"?8:18)) {
      p.moved = true;
      if(this.gesture?.holdTimer) clearTimeout(this.gesture.holdTimer);
    }
    this.pointers.set(e.pointerId, { ...p, x, y });
    const now=Date.now();
    if(now-this.lastDiagnosticMoveAt>120){this.lastDiagnosticMoveAt=now;this.reportDiagnostic("pointermove",{pointerId:e.pointerId,pointerType:e.pointerType,x,y,deltaX:x-p.x,deltaY:y-p.y,distanceFromStart:Math.round(distanceFromStart)});}

    // O primeiro toque apenas seleciona. O movimento da câmera continua
    // disponível até que o jogador toque novamente no mesmo objeto.
    // Objetos já selecionados iniciam o arrasto no segundo gesto.
    if (this.pointers.size === 1 && distanceFromStart > 10 &&
        !this.state?.fenceMode && !this.state?.plotMode &&
        this.gesture?.type !== "fence-armed-drag" &&
        this.gesture?.type !== "plot-drag" &&
        this.gesture?.type !== "animal-select-pending" &&
        this.gesture?.type !== "animal-press-pending" &&
        this.gesture?.type !== "animal-drag" &&
        this.gesture?.type !== "tree-drag" &&
        this.gesture?.type !== "pond-drag" &&
        this.gesture?.type !== "building-drag" &&
        this.gesture?.type !== "cooler-select-pending" &&
        this.gesture?.type !== "cooler-drag" &&
        this.gesture?.type !== "land-sign") {
      if (this.gesture?.holdTimer) clearTimeout(this.gesture.holdTimer);
      this.gesture = { type: "pan", lastX: p.x, lastY: p.y, pointerId: e.pointerId };
    }
    if(this.gesture?.type==="land-sign" && this.pointers.size===1){
      const side=this.gesture.side,worldX=(x-this.camera.x)/this.camera.zoom+this.gesture.offsetX,worldY=(y-this.camera.y)/this.camera.zoom+this.gesture.offsetY;
      const base=this.landSignBasePositions()[side];
      this.state.landSigns=this.state.landSigns||{};
      this.state.landSigns[side]={x:(worldX-base.x)/this.scale,y:(worldY-base.y)/this.scale};
    }
    if(this.gesture?.type==="cooler-drag" && this.pointers.size===1){
      const wx=(x-this.camera.x)/this.camera.zoom+this.gesture.offsetX,wy=(y-this.camera.y)/this.camera.zoom+this.gesture.offsetY;
      const tile=this.screenToGrid(wx,wy);
      this.coolerMovePreview={col:Math.round(tile.col),row:Math.round(tile.row)};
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
    if (this.gesture?.type === "fence-placement") {
      this.updateFencePreview(x, y);
    }
    if (this.gesture?.type === "plot-placement") this.updatePlotPreview(x, y);
    if(this.gesture?.type==="plot-drag" && distanceFromStart>10)this.updatePlotMovePreview(x,y);
    if (this.gesture?.type === "fence-armed-drag") {
      this.updateFenceMovePreview(x, y);
    }
    if (this.gesture?.type === "animal-press-pending" && distanceFromStart > 10) {
      this.gesture.type = "animal-drag";
      this.onAnimalMove?.("start");
      this.updateAnimalMovePreview(x, y);
    } else if (this.gesture?.type === "animal-drag") {
      this.updateAnimalMovePreview(x, y);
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
    if (this.pointers.size >= 2 && this.gesture?.type === "pinch") {
      const pts = [...this.pointers.values()];
      const distance = Math.max(1, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const targetZoom = Math.max(0.65, Math.min(2.6, this.gesture.zoom * distance / Math.max(1, this.gesture.distance)));
      // Calcula cada movimento a partir do início do gesto para evitar deriva
      // do terreno quando os dedos se movem durante o gesto.
      const worldX = (this.gesture.midX - this.gesture.cameraX) / this.gesture.zoom;
      const worldY = (this.gesture.midY - this.gesture.cameraY) / this.gesture.zoom;
      this.camera.zoom = targetZoom;
      this.camera.x = midX - worldX * targetZoom;
      this.camera.y = midY - worldY * targetZoom;
    } else if (this.pointers.size === 1 && this.gesture?.type === "pan" && this.canPan()) {
      const dx = x - this.gesture.lastX;
      const dy = y - this.gesture.lastY;
      this.camera.x += dx;
      this.camera.y += dy;
      this.gesture.lastX = x;
      this.gesture.lastY = y;
    }
    this.clampCamera();
    this.draw();
  }

  pointerUp(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    if (this.gesture?.holdTimer) clearTimeout(this.gesture.holdTimer);
    const finishedGesture = this.gesture;
    this.reportDiagnostic("pointerup",{pointerId:e.pointerId,pointerType:e.pointerType,moved:p.moved,finishedGesture:finishedGesture?.type||null,x:p.x,y:p.y});
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 1) {
      const remaining = [...this.pointers.entries()][0];
      this.gesture = { type: "pan", lastX: remaining[1].x, lastY: remaining[1].y, pointerId: remaining[0] };
      remaining[1].moved = true;
      this.pointers.set(remaining[0], remaining[1]);
    } else if (this.pointers.size === 0) {
      this.gesture = null;
      if(finishedGesture?.type==="land-sign"&&!p.moved){
        this.onLandSignTap?.(finishedGesture.side);
      } else if(finishedGesture?.type==="pond-drag"){
        if(this.state.pond && p.moved) this.onPondMove?.(this.state.pond);
      } else if(finishedGesture?.type==="pond-select-pending" && !p.moved){
        this.onPondTap?.();
      } else if(finishedGesture?.type==="tree-drag"){
        const tree=this.state.trees?.[finishedGesture.treeIndex];
        if(tree && p.moved) this.onTreeMove?.(tree);
      } else if (finishedGesture?.type === "cooler-drag") {
        if(this.coolerMovePreview)this.onCoolerMove?.(this.coolerMovePreview);
        this.coolerMovePreview=null;
      } else if (finishedGesture?.type === "cooler-select-pending" && !p.moved) {
        if(this.state.dairyCooler?.installed)this.onCoolerTap?.();
      } else if (finishedGesture?.type === "animal-drag") {
        const animal = this.state.animals?.[finishedGesture.animalIndex];
        if (animal && p.moved && this.animalMovePreview) {
          animal.col = this.animalMovePreview.col;
          animal.row = this.animalMovePreview.row;
          this.onAnimalMove?.("finish", animal);
        }
        this.animalMovePreview = null;
      } else if ((finishedGesture?.type === "animal-select-pending" || finishedGesture?.type === "animal-milk-tap") && !p.moved) {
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
        if (this.fencePreview) this.onFencePlace?.(this.fencePreview.col, this.fencePreview.row, this.fencePreview.side);
      } else if (finishedGesture?.type === "plot-placement") {
        if (this.plotPreview) this.onPlotPlace?.(this.plotPreview.col, this.plotPreview.row);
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
      } else if (!p.moved) this.pick(p.x, p.y);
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
      const dx=(x-p.x)/(this.tileW*0.44),dy=(y-soilY)/(this.tileH*0.42);
      if(dx*dx+dy*dy<=1)return i;
    }
    return -1;
  }
  updatePlotMovePreview(screenX,screenY){const tile=this.findTile(screenX,screenY);this.plotMovePreview=tile?{col:tile.col,row:tile.row}:null;this.draw();}

  updatePlotPreview(screenX,screenY) {
    if(!this.state?.plotMode)return;
    const tile=this.findTile(screenX,screenY);
    this.plotPreview=tile?{col:tile.col,row:tile.row}:null;
    this.draw();
  }

  updateFencePreview(screenX, screenY) {
    if (!this.state?.fenceMode || this.state.fenceInventory <= 0) return;
    const tile = this.findTile(screenX, screenY);
    if (tile) this.fencePreview = { ...tile, side: this.state.fenceDirection || 0 };
    this.draw();
  }

  updateFenceMovePreview(screenX, screenY) {
    const tile = this.findTile(screenX, screenY);
    if (!tile) {
      this.fenceMovePreview = null;
      this.draw();
      return;
    }
    const x = (screenX - this.camera.x) / this.camera.zoom;
    const y = (screenY - this.camera.y) / this.camera.zoom;
    const { left, top } = this.gridSize();
    const center = isoToScreen(tile.col + left, tile.row + top, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const u = (x - center.x) / (this.tileW / 2);
    const v = (y - (center.y + this.tileH / 2)) / (this.tileH / 2);
    let side;
    if (u >= 0 && v < 0) side = 0;
    else if (u >= 0 && v >= 0) side = 1;
    else if (u < 0 && v >= 0) side = 2;
    else side = 3;
    this.fenceMovePreview = { col: tile.col, row: tile.row, side };
    this.draw();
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
  coolerAt(screenX,screenY){
    const cooler=this.state?.dairyCooler;if(!cooler)return false;
    const p=this.coolerScreenPosition(),x=(screenX-this.camera.x)/this.camera.zoom,y=(screenY-this.camera.y)/this.camera.zoom;
    return Math.abs(x-p.x)<25*this.scale&&y>p.y-55*this.scale&&y<p.y+10*this.scale;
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
    const positions=this.landSignPositions(),halfW=21*this.scale,halfH=9.5*this.scale;
    for(const side of ["right","bottom"]){const p=positions[side];if(Math.abs(x-p.x)<=halfW&&Math.abs(y-p.y)<=halfH)return side;}
    return null;
  }

  drawLandSign(c,side,x,y){
    const s=this.scale,boardW=40*s,boardH=15*s;
    c.save();c.translate(x,y);
    c.fillStyle="rgba(42,56,30,.2)";c.beginPath();c.ellipse(0,9*s,boardW*.42,2.5*s,0,0,Math.PI*2);c.fill();
    c.fillStyle="#80512f";c.fillRect(-1.7*s,2.5*s,3.4*s,12*s);
    const wood=c.createLinearGradient(-boardW/2,-boardH/2,boardW/2,boardH/2);
    wood.addColorStop(0,"#bd8950");wood.addColorStop(.5,"#9b6338");wood.addColorStop(1,"#744629");
    c.fillStyle=wood;c.strokeStyle="#684126";c.lineWidth=.9*s;
    c.beginPath();c.roundRect(-boardW/2,-boardH/2,boardW,boardH,2.5*s);c.fill();c.stroke();
    c.fillStyle="#fff3d6";c.textAlign="center";c.textBaseline="middle";c.font=`900 ${5*s}px Nunito, sans-serif`;c.fillText("COMPRAR",0,-2.5*s);
    c.font=`900 ${5.8*s}px Nunito, sans-serif`;c.fillText("TERRENO",0,3*s);
    c.fillStyle="#ffe5a8";c.font=`900 ${7*s}px Nunito, sans-serif`;c.fillText(side==="right"?"→":"↓",boardW*.39,-boardH*.36);
    c.restore();
  }

  draw() {
    if (!this.ctx || !this.state) return;
    const c = this.ctx;
    c.clearRect(0, 0, this.width, this.height);
    const { cols, rows, left, top } = this.gridSize();
    c.save();
    // Uma única câmera transforma toda a paisagem: o céu, as nuvens,
    // a linha do horizonte, o gramado e os objetos se movem juntos.
    c.translate(this.camera.x, this.camera.y);
    c.scale(this.camera.zoom, this.camera.zoom);
    const skyGround = c.createLinearGradient(0, 0, 0, this.height);
    skyGround.addColorStop(0, "#cce8ef");
    skyGround.addColorStop(0.459, "#cce8ef");
    skyGround.addColorStop(0.46, "#a8d18a");
    skyGround.addColorStop(1, "#a8d18a");
    c.fillStyle = skyGround;
    c.fillRect(-this.width * 10, -this.height * 10, this.width * 20, this.height * 20);
    // Horizonte rural baixo, com colinas suaves e vegetação distante.
    // A paisagem fica atrás da fazenda e não ocupa a área de plantio.
    this.drawRuralHorizon(c);
    // Sol suave no céu, integrado à mesma câmera de toda a paisagem.
    this.drawSun(c, this.width * 0.84, this.height * 0.16, 0.72);

    // Nuvens discretas em coordenadas do mundo, não presas à tela.
    this.drawCloud(c, this.width * 0.16, this.height * 0.14, 0.72);
    this.drawCloud(c, this.width * 0.78, this.height * 0.12, 0.52);
    this.drawCloud(c, this.width * 0.53, this.height * 0.22, 0.34);

    // Desenha o terreno em ordem de profundidade isométrica.
    for (let sum = 0; sum < cols + rows - 1; sum++) {
      for (let col = 0; col < cols; col++) {
        const row = sum - col;
        if (row < 0 || row >= rows) continue;
        const p = isoToScreen(col, row, this.origin.x, this.origin.y, this.tileW, this.tileH);
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x + this.tileW / 2, p.y + this.tileH / 2);
        c.lineTo(p.x, p.y + this.tileH);
        c.lineTo(p.x - this.tileW / 2, p.y + this.tileH / 2);
        c.closePath();
        // Gramado liso em uma única cor, sem textura ou detalhes por célula.
        c.fillStyle = "#8fc477";
        c.fill();

        const plotIndex=this.state.plots.findIndex(v=>v.col+left===col&&v.row+top===row);
        const plot=plotIndex>=0?this.state.plots[plotIndex]:null;

        if(plot && !(this.gesture?.type==="plot-drag" && this.gesture.plotIndex===plotIndex))this.drawPlot(c,p,plot);
      }
    }

    // Todos os elementos que ocupam o mundo compartilham uma única fila
    // de profundidade. Quanto mais ao sul (maior Y de contato com o chão),
    // mais à frente o elemento deve ser desenhado.
    const renderQueue=[];
    const addLayer=(depth,draw,kind)=>renderQueue.push({depth,draw,kind});

    // Construções: a base do edifício é seu ponto de contato com o chão.
    for(const name of ["house","barn"]){
      if(!this.state.buildings?.[name]) continue;
      const p=this.buildingScreenPosition(name);
      const x=p.x,y=p.y;
      addLayer(y+13*this.scale,()=>name==="house"?this.drawHouse(c,x,y):this.drawBarn(c,x,y),name);
    }

    // Cercas entram na mesma fila das construções e dos animais.
    // Assim, uma aresta atrás da vaca é desenhada antes dela e uma aresta
    // à frente é desenhada depois, sem tornar o corpo da vaca transparente.
    (this.state.fences||[]).forEach((fence,index)=>{
      if(this.gesture?.type==="fence-armed-drag" && index===this.gesture.fenceIndex) return;
      this.queueFencePieces(c,fence,index,addLayer);
    });

    // A vaca é sempre opaca no desenho normal. Sua profundidade vem do
    // ponto de contato com o terreno, não da altura da cabeça ou do corpo.
    (this.state.animals||[]).forEach((animal,index)=>{
      if(animal.type!=="cow") return;
      if(this.gesture?.type==="animal-drag" && this.gesture.animalIndex===index) return;
      const p=this.tileGround(Math.round(animal.col)+left,Math.round(animal.row)+top);
      addLayer(p.y,()=>{
        this.drawCow(c,p.x,p.y,index===this.selectedAnimalIndex);
        if(Number(animal.milkReadyAt)>0 && Date.now()>=Number(animal.milkReadyAt)){
          // Balde metálico cheio de leite: indicador visual para tocar e recolher.
          const s=this.scale,x=p.x+15*s,y=p.y-35*s;
          c.save();c.translate(x,y);
          c.lineWidth=1.7*s;c.lineCap="round";c.lineJoin="round";
          c.strokeStyle="#8b6a42";c.beginPath();c.arc(0,-2*s,9*s,Math.PI*1.08,Math.PI*1.92);c.stroke();
          const body=c.createLinearGradient(-7*s,0,8*s,0);
          body.addColorStop(0,"#77858b");body.addColorStop(.28,"#e6edf0");body.addColorStop(.62,"#9eabb0");body.addColorStop(1,"#59676e");
          c.fillStyle=body;c.strokeStyle="#536168";
          c.beginPath();c.moveTo(-8*s,-5*s);c.lineTo(-6*s,8*s);c.quadraticCurveTo(0,11*s,6*s,8*s);c.lineTo(8*s,-5*s);c.closePath();c.fill();c.stroke();
          c.fillStyle="#fffef5";c.beginPath();c.ellipse(0,-5*s,7.5*s,2.8*s,0,0,Math.PI*2);c.fill();
          c.strokeStyle="#d5e0e4";c.lineWidth=1.2*s;c.beginPath();c.ellipse(0,-5*s,8*s,3*s,0,0,Math.PI*2);c.stroke();
          c.strokeStyle="#c5d0d4";c.lineWidth=1*s;c.beginPath();c.moveTo(-5*s,-1*s);c.lineTo(-4*s,6*s);c.stroke();
          c.restore();
        }
      },"cow");
    });
    if(this.gesture?.type==="animal-drag" && this.animalMovePreview){
      const p=this.tileGround(this.animalMovePreview.col+left,this.animalMovePreview.row+top);
      addLayer(p.y,()=>this.drawCow(c,p.x,p.y,true,true),"cow-preview");
    }

    if(this.state.dairyCooler){
      const p=this.coolerMovePreview?this.tileGround(this.coolerMovePreview.col+left,this.coolerMovePreview.row+top):this.coolerScreenPosition();
      addLayer(p.y,()=>this.drawMilkCooler(c,p.x,p.y,Number(this.state.dairyCooler.milk)||0,this.selectedCooler||!!this.coolerMovePreview), "milk-cooler");
    }

    // Lagoa decorativa no cenário. Usa coordenadas absolutas para não
    // acompanhar as expansões do terreno nem ocupar canteiros de plantio.
    if(this.state.pond && this.gesture?.type!=="pond-drag"){
      const pond=this.state.pond;
      const p=this.tileGround(pond.col+(pond.fixed?0:left),pond.row+(pond.fixed?0:top));
      addLayer(p.y,()=>this.drawPond(c,p.x,p.y,this.selectedPond),"pond");
    }
    if(this.gesture?.type==="pond-drag" && this.state.pond){
      const pond=this.state.pond;
      const p=this.tileGround(pond.col+(pond.fixed?0:left),pond.row+(pond.fixed?0:top));
      addLayer(p.y,()=>this.drawPond(c,p.x,p.y,true,true),"pond-preview");
    }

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
        this.drawSceneryFlora(c,p.x-19*this.scale*size,p.y+1*this.scale,Number.isInteger(tree.variant)?tree.variant:0,.78);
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
          this.drawSceneryFlora(c,p.x-19*this.scale*size,p.y+1*this.scale,Number.isInteger(tree.variant)?tree.variant:0,.78);
          this.drawSceneryFlora(c,p.x+20*this.scale*size,p.y+2*this.scale,Number.isInteger(tree.variant)?tree.variant+1:1,.68);
        },"tree-preview");
      }
    }

    // Fazendeiro controlado por toque: entra na mesma fila de profundidade dos objetos.
    if(this.state.player){
      const p=this.tileGround(this.state.player.col+left,this.state.player.row+top);
      addLayer(p.y,()=>this.drawFarmer(c,p.x,p.y),"farmer");
    }

    // Pequenos canteiros floridos vetoriais na borda frontal, fora do plantio.
    const front=isoToScreen(Math.max(0,cols-1),Math.max(0,rows-1),this.origin.x,this.origin.y,this.tileW,this.tileH);
    addLayer(front.y+this.tileH*1.25,()=>this.drawEntranceFlowers(c,front.x,front.y+this.tileH*1.25),"decoration");

    // Ordem estável para elementos na mesma profundidade.
    renderQueue.sort((a,b)=>a.depth-b.depth);
    renderQueue.forEach(item=>item.draw());

    if(this.gesture?.type==="plot-drag" && this.plotMovePreview){
      const {left,top}=this.gridSize();const p=isoToScreen(this.plotMovePreview.col+left,this.plotMovePreview.row+top,this.origin.x,this.origin.y,this.tileW,this.tileH);
      const plot=this.state.plots?.[this.gesture.plotIndex];if(plot){c.save();c.globalAlpha=0.72;this.drawPlot(c,p,plot);c.restore();}
    }
    if(this.selectedPlotIndex!==null && this.gesture?.type!=="plot-drag"){
      const plot=this.state.plots?.[this.selectedPlotIndex];
      if(plot){
        const {left,top}=this.gridSize();
        const p=isoToScreen(plot.col+left,plot.row+top,this.origin.x,this.origin.y,this.tileW,this.tileH);
        const soilY=p.y+this.tileH*0.49-3*this.scale;
        // O destaque acompanha a superfície elevada do canteiro.
        c.strokeStyle="#fff6a8";
        c.lineWidth=2.5*this.scale;
        c.beginPath();
        c.ellipse(p.x,soilY,this.tileW*0.38,this.tileH*0.30,0,0,Math.PI*2);
        c.stroke();
      }
    }
    if (this.state.plotMode && this.plotPreview) {
      const {left,top}=this.gridSize();
      const p=isoToScreen(this.plotPreview.col+left,this.plotPreview.row+top,this.origin.x,this.origin.y,this.tileW,this.tileH);
      c.save();c.globalAlpha=0.62;this.drawPlot(c,p,{crop:null,plantedAt:null});c.restore();
    }

    // Plaquinhas de compra ficam nas bordas externas e acompanham a expansão.
    const landSigns=this.landSignPositions();
    this.drawLandSign(c,"right",landSigns.right.x,landSigns.right.y);
    this.drawLandSign(c,"bottom",landSigns.bottom.x,landSigns.bottom.y);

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
    // Sulcos retos e discretos na terra.
    for (let i = -3; i <= 3; i++) {
      const y = soilY + i * h * 0.22;
      c.beginPath();
      c.moveTo(p.x - w * 0.82, y);
      c.lineTo(p.x + w * 0.82, y);
      c.strokeStyle = i % 2 === 0
        ? "rgba(76, 45, 29, 0.36)"
        : "rgba(205, 155, 104, 0.24)";
      c.lineWidth = (i % 2 === 0 ? 1.25 : 0.7) * this.scale;
      c.stroke();
    }
    c.restore();

    path();
    c.strokeStyle = "#bd8b5e";
    c.lineWidth = Math.max(0.8, 1.05 * this.scale);
    c.stroke();

    if (!plot.crop) return;
    const crop = CONFIG.crops[plot.crop];
    const progress = Math.min(1, (Date.now() - plot.plantedAt) / (crop.seconds * 1000));
    const stage = progress >= 1 ? 3 : progress >= 0.55 ? 2 : progress >= 0.2 ? 1 : 0;
    c.font = `${Math.round(13 + stage * 3) * this.scale}px serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    // A cor da terra não pode vazar para os desenhos das plantas.
    // Define uma cor verde explícita para os estágios iniciais; emojis
    // coloridos das culturas maduras mantêm sua própria aparência.
    c.fillStyle = stage === 0 ? "#42a83b" : stage === 1 ? "#258b36" : "#ffffff";
    c.fillText(stage === 0 ? "🌱" : stage === 1 ? "🌿" : crop.emoji, p.x, p.y + this.tileH * 0.34 - depth);
    if (progress >= 1) {
      c.font = `${Math.max(8, Math.round(9 * this.scale))}px Nunito`;
      c.fillStyle = "#fff";
      c.fillText("PRONTO", p.x, p.y + this.tileH * 0.75 - depth);
    }
  }

  drawMilkCooler(c,x,y,milk,selected){
    const s=this.scale;c.save();
    if(milk>=50){
      const label="RECOLHER LEITE",font=Math.max(8,Math.round(9*s));
      c.font=`bold ${font}px Nunito`;c.textAlign="center";c.textBaseline="middle";
      const width=Math.max(76*s,c.measureText(label).width+16*s),height=19*s,top=y-66*s;
      c.fillStyle="#fff4c2";c.strokeStyle="#b98a24";c.lineWidth=1.2*s;
      c.beginPath();c.roundRect(x-width/2,top,width,height,7*s);c.fill();c.stroke();
      c.fillStyle="#765316";c.fillText(label,x,top+height/2);
      c.fillStyle="#fff4c2";c.beginPath();c.moveTo(x-4*s,top+height);c.lineTo(x+4*s,top+height);c.lineTo(x,top+height+5*s);c.closePath();c.fill();
    }
    c.fillStyle="rgba(48,76,53,.18)";c.beginPath();c.ellipse(x,y+3*s,24*s,8*s,0,0,Math.PI*2);c.fill();
    c.fillStyle=selected?"#dff2c9":"#cbd5d9";c.strokeStyle="#66777d";c.lineWidth=1.5*s;
    c.beginPath();c.roundRect(x-17*s,y-39*s,34*s,37*s,5*s);c.fill();c.stroke();
    const metal=c.createLinearGradient(x-16*s,0,x+16*s,0);metal.addColorStop(0,"#7e9097");metal.addColorStop(.3,"#f4f7f8");metal.addColorStop(.7,"#aebdc2");metal.addColorStop(1,"#65767d");
    c.fillStyle=metal;c.fillRect(x-14*s,y-35*s,28*s,29*s);
    c.fillStyle="#596d75";c.fillRect(x-19*s,y-42*s,38*s,5*s);
    c.fillStyle="#e9f5fa";c.fillRect(x-9*s,y-30*s,18*s,12*s);
    c.fillStyle="#3f7181";c.font=`${Math.max(7,8*s)}px Nunito`;c.textAlign="center";c.fillText(String(Math.floor(milk)),x,y-22*s);
    c.fillStyle="#52666e";c.fillRect(x-12*s,y-2*s,5*s,5*s);c.fillRect(x+7*s,y-2*s,5*s,5*s);
    if(selected){c.strokeStyle="#f7d65c";c.lineWidth=2*s;c.setLineDash([4*s,3*s]);c.strokeRect(x-22*s,y-47*s,44*s,51*s);}
    c.restore();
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

  drawAnimals(c) {
    const animals=this.state.animals||[];
    animals.forEach((animal,index)=>{
      if(animal.type!=="cow") return;
      if(this.gesture?.type==="animal-drag" && this.gesture.animalIndex===index) return;
      const {left,top}=this.gridSize();
      const p=this.tileGround(Math.round(animal.col)+left,Math.round(animal.row)+top);
      this.drawCow(c,p.x,p.y,index===this.selectedAnimalIndex);
    });
    if(this.gesture?.type==="animal-drag" && this.animalMovePreview){
      const {left,top}=this.gridSize();
      const p=this.tileGround(this.animalMovePreview.col+left,this.animalMovePreview.row+top);
      this.drawCow(c,p.x,p.y,true,true);
    }
  }

  drawCow(c,x,y,selected=false,preview=false) {
    const s=this.scale;
    c.save();
    if(preview) c.globalAlpha=0.78;

    if(selected) {
      c.save();
      c.strokeStyle="rgba(255,240,190,0.24)";
      c.lineWidth=0.75/Math.max(s,0.001);
      c.beginPath();
      c.ellipse(x,y,14*s,9*s,0,0,Math.PI*2);
      c.stroke();
      c.restore();
    }

    // Mantém o ponto de apoio exatamente no centro do quadradinho.
    const cowScale=s*0.72;
    c.translate(x,y-13*cowScale);
    c.scale(cowScale,cowScale);
    c.lineJoin="round";
    c.lineCap="round";

    c.fillStyle="#456b3b55";
    c.beginPath();
    c.ellipse(0,13,13,4.5,0,0,Math.PI*2);
    c.fill();

    // Cauda com volume e ponta escura.
    c.strokeStyle="#e5dfd1";c.lineWidth=2.7;
    c.beginPath();c.moveTo(-11,1);c.quadraticCurveTo(-17,5,-14,10);c.stroke();
    c.strokeStyle="#51443a";c.lineWidth=2;
    c.beginPath();c.moveTo(-14,8);c.lineTo(-14,11);c.stroke();

    // Pernas separadas, com sombra suave e cascos definidos.
    for(const dx of [-9,7]){
      for(const offset of [-1,2]){
        c.fillStyle="#d8d2c5";
        c.beginPath();c.roundRect(dx+offset-1.5,5,3.2,7.5,1.2);c.fill();
        c.fillStyle="#f3f0e7";
        c.beginPath();c.roundRect(dx+offset-1.8,4.5,2.5,7,1);c.fill();
        c.fillStyle="#51443a";
        c.beginPath();c.roundRect(dx+offset-1.8,10.5,3.2,2.8,0.7);c.fill();
      }
    }

    // Corpo menos geométrico, com luz no dorso e sombra na parte inferior.
    const bodyGradient=c.createLinearGradient(-2,-9,3,10);
    bodyGradient.addColorStop(0,"#fffef8");
    bodyGradient.addColorStop(0.48,"#f0eee5");
    bodyGradient.addColorStop(1,"#c9c5b9");
    c.fillStyle=bodyGradient;
    c.strokeStyle="#b7b2a6";c.lineWidth=0.65;
    c.beginPath();
    c.moveTo(-12,-1);
    c.quadraticCurveTo(-12,-8,-5,-9);
    c.quadraticCurveTo(5,-11,11,-5);
    c.quadraticCurveTo(14,0,10,6);
    c.quadraticCurveTo(4,10,-6,8);
    c.quadraticCurveTo(-13,6,-12,-1);
    c.closePath();c.fill();c.stroke();

    // Manchas irregulares, integradas à pelagem em vez de círculos perfeitos.
    c.save();
    c.beginPath();
    c.moveTo(-12,-1);c.quadraticCurveTo(-12,-8,-5,-9);
    c.quadraticCurveTo(5,-11,11,-5);c.quadraticCurveTo(14,0,10,6);
    c.quadraticCurveTo(4,10,-6,8);c.quadraticCurveTo(-13,6,-12,-1);
    c.closePath();c.clip();
    c.fillStyle="#51443a";
    c.beginPath();
    c.moveTo(-12,-8);c.quadraticCurveTo(-7,-11,-4,-7);
    c.quadraticCurveTo(-3,-3,-8,0);c.quadraticCurveTo(-13,1,-14,-3);c.closePath();c.fill();
    c.beginPath();
    c.moveTo(3,1);c.quadraticCurveTo(7,-3,11,0);
    c.quadraticCurveTo(13,4,8,7);c.quadraticCurveTo(3,8,1,5);c.closePath();c.fill();
    c.restore();

    // Pescoço e cabeça com transição suave para o corpo.
    const headGradient=c.createLinearGradient(-5,-19,5,-5);
    headGradient.addColorStop(0,"#fffef8");
    headGradient.addColorStop(0.65,"#eeeae0");
    headGradient.addColorStop(1,"#c9c3b7");
    c.fillStyle=headGradient;c.strokeStyle="#b7b2a6";c.lineWidth=0.65;
    c.beginPath();
    c.moveTo(-4,-8);c.quadraticCurveTo(-6,-14,-3,-18);
    c.quadraticCurveTo(1,-21,5,-17);
    c.quadraticCurveTo(9,-13,6,-7);
    c.quadraticCurveTo(2,-4,-4,-8);c.closePath();c.fill();c.stroke();

    // Orelhas com interior rosado e chifres discretos.
    c.fillStyle="#eee9df";
    c.beginPath();
    c.ellipse(-7,-14,4.2,1.8,-0.35,0,Math.PI*2);
    c.ellipse(8,-14,4.2,1.8,0.35,0,Math.PI*2);c.fill();
    c.fillStyle="#d99f98";
    c.beginPath();
    c.ellipse(-7,-14,2.8,0.9,-0.35,0,Math.PI*2);
    c.ellipse(8,-14,2.8,0.9,0.35,0,Math.PI*2);c.fill();
    c.strokeStyle="#d8c49a";c.lineWidth=1.5;
    c.beginPath();c.moveTo(-3,-18);c.quadraticCurveTo(-5,-21,-6,-19);
    c.moveTo(3,-18);c.quadraticCurveTo(5,-21,6,-19);c.stroke();

    // Focinho com volume, narinas e olhos pequenos.
    const muzzle=c.createLinearGradient(0,-10,0,-3);
    muzzle.addColorStop(0,"#f3c2b8");muzzle.addColorStop(1,"#cf8f87");
    c.fillStyle=muzzle;
    c.beginPath();c.ellipse(1,-7,4.6,3.1,0.08,0,Math.PI*2);c.fill();
    c.fillStyle="#8e5c58";
    c.beginPath();c.ellipse(-0.7,-7.4,0.65,0.85,0,0,Math.PI*2);
    c.ellipse(2.5,-7.4,0.65,0.85,0,0,Math.PI*2);c.fill();
    c.fillStyle="#40362f";
    c.beginPath();c.arc(-1.8,-13,0.8,0,Math.PI*2);c.arc(3.3,-13,0.8,0,Math.PI*2);c.fill();

    c.restore();
  }

  milkBucketAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom;
    const y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    const now=Date.now();
    const animals=this.state?.animals||[];
    for(let index=animals.length-1;index>=0;index--){
      const animal=animals[index];
      if(animal.type!=="cow") continue;
      const readyAt=Number(animal.milkReadyAt)||0;
      if(readyAt<=0||now<readyAt) continue;
      const p=this.tileGround(Math.round(animal.col)+left,Math.round(animal.row)+top);
      const centerX=p.x+15*this.scale;
      const centerY=p.y-35*this.scale;
      const radius=Math.max(14*this.scale,18/this.camera.zoom);
      if(Math.abs(x-centerX)<=radius&&Math.abs(y-centerY)<=radius*1.25)return index;
    }
    return -1;
  }

  animalAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom;
    const y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    const cowScale=this.scale*0.72;
    const animals=this.state?.animals||[];
    // Testa a silhueta efetivamente desenhada, não uma área grande ao redor
    // do quadradinho. O toque fora da vaca não deve selecioná-la.
    for(let index=animals.length-1;index>=0;index--){
      const animal=animals[index];
      if(animal.type!=="cow") continue;
      const p=this.tileGround(Math.round(animal.col)+left,Math.round(animal.row)+top);
      const localX=(x-p.x)/cowScale;
      const localY=(y-(p.y-13*cowScale))/cowScale;
      const inEllipse=(cx,cy,rx,ry)=>((localX-cx)/rx)**2+((localY-cy)/ry)**2<=1;
      const body=inEllipse(0,1,13,10);
      const head=inEllipse(0,-10,7.5,7);
      const ears=inEllipse(-8,-11,4,2.4)||inEllipse(8,-11,4,2.4);
      const legs=localX>=-11.5&&localX<=10.5&&localY>=5&&localY<=13.5;
      const tail=inEllipse(-14,8,2.5,3);
      if(body||head||ears||legs||tail) return index;
    }
    return -1;
  }

  updateAnimalMovePreview(screenX,screenY) {
    const tile=this.findTile(screenX,screenY);this.animalMovePreview=tile?{col:tile.col,row:tile.row}:null;this.draw();
  }



  queueFencePieces(c,fence,index,addLayer) {
    // Cada poste e cada trecho de madeira recebe sua própria profundidade.
    // Assim, uma cerca que atravessa a profundidade da vaca pode ficar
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

  drawRuralHorizon(c) {
    // O horizonte pertence ao mesmo mundo da fazenda:
    // acompanha zoom e deslocamento pela câmera única do cenário.
    c.save();
    const w=this.width,h=this.height,base=h*0.46,s=this.scale;
    const left=0;
    // Estende as colinas muito além das bordas da tela para que,
    // mesmo no menor zoom e durante o deslocamento, todo o fundo
    // continue preenchido por montanhas sem revelar espaços vazios.
    const worldX=px=>left+w*(px*4-1.5);

    // Camada distante: morros altos, suaves e levemente azulados pela distância.
    const drawRidge=(stops,points,groundY)=>{
      const gradient=c.createLinearGradient(0,base-100*s,0,groundY);
      stops.forEach(([position,color])=>gradient.addColorStop(position,color));
      c.fillStyle=gradient;
      // Curvas quadráticas arredondam os cumes e os vales sem apagar o relevo.
      c.beginPath();
      c.moveTo(worldX(-.12),groundY);
      const coords=points.map(([px,py])=>[worldX(px),base+py*s]);
      c.lineTo(coords[0][0],coords[0][1]);
      for(let i=0;i<coords.length-1;i++){
        const [x1,y1]=coords[i], [x2,y2]=coords[i+1];
        const next=coords[i+2];
        if(next){
          const mx=(x2+next[0])/2, my=(y2+next[1])/2;
          c.quadraticCurveTo(x2,y2,mx,my);
        }else{
          c.quadraticCurveTo(x2,y2,worldX(1.12),groundY);
        }
      }
      c.lineTo(worldX(-.12),groundY);
      c.closePath();
      c.fill();
    };

    drawRidge([[0,"#d3dfbb"],[.52,"#bfd3a5"],[1,"#a6c28c"]],
      [[-.12,25],[-.03,-7],[.06,-38],[.13,-22],[.23,-59],[.31,-31],
       [.40,-48],[.49,-13],[.59,-55],[.68,-25],[.78,-49],[.88,-15],[.97,-37],[1.12,24]],base+48*s);

    // Camada intermediária: encostas largas e vales entre os picos.
    drawRidge([[0,"#b2ce91"],[.48,"#98bf79"],[1,"#80aa66"]],
      [[-.12,43],[-.03,17],[.07,-9],[.17,20],[.27,-28],[.37,12],
       [.47,-18],[.57,19],[.67,-32],[.77,13],[.87,-20],[.97,16],[1.12,43]],base+60*s);

    // Primeiro plano dos morros: mais escuro, com ondulações bem visíveis.
    drawRidge([[0,"#9bc477"],[.42,"#80ad64"],[1,"#648e51"]],
      [[-.12,56],[-.03,38],[.07,13],[.17,42],[.27,7],[.37,35],
       [.47,11],[.57,43],[.67,3],[.77,34],[.87,10],[.97,39],[1.12,56]],base+72*s);

    // Faixas de luz e sombra acompanham as encostas e reforçam o relevo.
    c.lineCap="round";
    c.lineJoin="round";
    const highlight=(points,color,width)=>{
      c.strokeStyle=color;
      c.lineWidth=width*s;
      c.beginPath();
      points.forEach(([px,py],index)=>{
        if(index===0)c.moveTo(worldX(px),base+py*s);
        else c.lineTo(worldX(px),base+py*s);
      });
      c.stroke();
    };
    highlight([[-.02,16],[.07,-9],[.17,20],[.27,-28],[.37,12],[.47,-18],[.57,19],[.67,-32],[.77,13],[.87,-20],[.97,16]],
      "rgba(222,239,185,.34)",5);
    highlight([[-.02,44],[.07,20],[.17,46],[.27,15],[.37,42],[.47,19],[.57,48],[.67,11],[.77,42],[.87,17],[.97,45]],
      "rgba(55,91,48,.16)",7);

    // Pequenos bosques distantes espalhados nas encostas, sem invadir o campo.
    const distantTrees=[[-.92,.052,.72],[-.78,.074,.82],[-.58,.047,.58],[-.35,.066,.74],
      [-.12,.048,.62],[.16,.067,.76],[.39,.046,.58],[.61,.071,.78],[.82,.05,.66],[.96,.073,.74]];
    distantTrees.forEach(([px,py,size],i)=>{
      const x=worldX(px),y=base+h*py,sc=s*size;
      c.fillStyle="rgba(66,105,58,.16)";
      c.beginPath();c.ellipse(x,y+2*sc,13*sc,3.8*sc,0,0,Math.PI*2);c.fill();
      c.fillStyle=i%3===0?"#668f58":i%3===1?"#739d60":"#5f8954";
      c.beginPath();
      c.arc(x-5*sc,y-8*sc,8*sc,0,Math.PI*2);
      c.arc(x+3*sc,y-12*sc,10*sc,0,Math.PI*2);
      c.arc(x+10*sc,y-6*sc,7*sc,0,Math.PI*2);
      c.fill();
      c.fillStyle="rgba(190,218,151,.32)";
      c.beginPath();c.arc(x+1*sc,y-14*sc,4*sc,Math.PI,Math.PI*2);c.fill();
    });
    c.restore();
  }

  drawGrassTexture(c,p,col,row) {
    const s=this.scale,w=this.tileW,h=this.tileH;
    c.save();c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+w/2,p.y+h/2);c.lineTo(p.x,p.y+h);c.lineTo(p.x-w/2,p.y+h/2);c.closePath();c.clip();
    const seed=Math.abs((col*37+row*61)%11);
    const tufts=[[-.22,.48,.68],[.18,.63,.55],[seed%2?-.02:.31,.30,.42]];
    tufts.forEach(([ox,oy,size],i)=>{
      const x=p.x+ox*w,y=p.y+oy*h,ss=s*size;
      c.strokeStyle=i===0?"rgba(58,112,54,.25)":"rgba(226,241,184,.38)";c.lineWidth=Math.max(.55,.9*s);c.lineCap="round";
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x-2*ss,y-3*ss,x-3*ss,y-5*ss);c.moveTo(x,y);c.quadraticCurveTo(x+1*ss,y-4*ss,x+3*ss,y-6*ss);c.moveTo(x,y);c.quadraticCurveTo(x+2*ss,y-2*ss,x+5*ss,y-3*ss);c.stroke();
    });
    c.fillStyle="rgba(57,103,48,.12)";
    for(let i=0;i<3;i++){const dx=((seed*13+i*17)%31-15)*s,dy=((seed*7+i*11)%13-6)*s;c.beginPath();c.ellipse(p.x+dx,p.y+h*.52+dy,1.05*s,.55*s,0,0,Math.PI*2);c.fill();}
    c.restore();
  }

  drawEntranceFlowers(c,x,y) {
    const s=this.scale;c.save();
    const clusters=[[-12,0,0],[-4,-2,1],[7,1,2],[14,-1,0]];
    clusters.forEach(([dx,dy,type],i)=>{
      const bx=x+dx*s,by=y+dy*s;
      c.strokeStyle="#527c42";c.lineWidth=1.25*s;c.lineCap="round";c.beginPath();c.moveTo(bx,by+2*s);c.quadraticCurveTo(bx-1*s,by-5*s,bx+(i%2?2:-2)*s,by-8*s);c.stroke();
      c.fillStyle=type===0?"#f4d878":type===1?"#f0e7d2":"#e8a6a0";
      for(let petal=0;petal<5;petal++){const a=petal*Math.PI*2/5;c.beginPath();c.ellipse(bx+Math.cos(a)*2.1*s,by-8*s+Math.sin(a)*2.1*s,1.65*s,1.25*s,a,0,Math.PI*2);c.fill();}
      c.fillStyle="#9b7542";c.beginPath();c.arc(bx,by-8*s,.9*s,0,Math.PI*2);c.fill();
    });c.restore();
  }
  drawSceneryFlora(c,x,y,variant=0,size=1){
    const s=this.scale*size;
    const palettes=[
      {dark:"#477b3e",mid:"#65994b",light:"#8fba62",flower:"#f0d77c"},
      {dark:"#3f7542",mid:"#5f914d",light:"#a0c66c",flower:"#f2e9d5"},
      {dark:"#527c3c",mid:"#79a64d",light:"#b0ca70",flower:"#e9a7a0"}
    ];
    const p=palettes[Math.abs(variant)%palettes.length];
    c.save();
    c.fillStyle="rgba(45,66,35,.18)";c.beginPath();c.ellipse(x,y+2*s,13*s,4*s,0,0,Math.PI*2);c.fill();
    [[-6,-2,5,4],[0,-4,6,5],[6,-1,4.5,3.8],[-1,0,7,3.2]].forEach(([dx,dy,rx,ry],i)=>{
      const g=c.createRadialGradient(x+(dx-2)*s,y+(dy-3)*s,.5*s,x+dx*s,y+dy*s,Math.max(rx,ry)*s);
      g.addColorStop(0,p.light);g.addColorStop(.58,p.mid);g.addColorStop(1,p.dark);
      c.fillStyle=g;c.beginPath();c.ellipse(x+dx*s,y+dy*s,rx*s,ry*s,(i%2?-.18:.12),0,Math.PI*2);c.fill();
    });
    const blades=[[-10,1,-13,-7],[-7,0,-5,-9],[8,1,12,-7],[10,1,7,-8],[-2,1,-1,-10]];
    blades.forEach(([x1,y1,x2,y2],i)=>{
      c.strokeStyle=i%2?"#79a94f":"#9bc96a";c.lineWidth=(1.15-.12*(i%3))*s;c.lineCap="round";
      c.beginPath();c.moveTo(x+x1*s,y+y1*s);c.quadraticCurveTo(x+(x1+x2)*.5*s,y+(y1+y2)*.5*s-1*s,x+x2*s,y+y2*s);c.stroke();
    });
    [[-8,-7],[7,-8]].forEach(([dx,dy],i)=>{
      c.strokeStyle="#587f43";c.lineWidth=.8*s;c.beginPath();c.moveTo(x+dx*s,y+dy*s+5*s);c.lineTo(x+(dx+(i?1:-1))*s,y+dy*s);c.stroke();
      c.fillStyle=i?p.flower:"#f4e7cf";
      for(let petal=0;petal<5;petal++){const a=petal*Math.PI*2/5;c.beginPath();c.arc(x+dx*s+Math.cos(a)*1.7*s,y+dy*s+Math.sin(a)*1.7*s,1.35*s,0,Math.PI*2);c.fill();}
      c.fillStyle="#d5a64d";c.beginPath();c.arc(x+dx*s,y+dy*s,.9*s,0,Math.PI*2);c.fill();
    });
    c.restore();
  }

  drawSun(c,x,y,size=1) {
    const s=this.scale*size;
    c.save();
    // Brilho bem suave, apenas para integrar o sol ao céu.
    const glow=c.createRadialGradient(x,y,5*s,x,y,58*s);
    glow.addColorStop(0,"rgba(255,239,166,.22)");
    glow.addColorStop(.48,"rgba(255,224,137,.08)");
    glow.addColorStop(1,"rgba(255,220,130,0)");
    c.fillStyle=glow;c.beginPath();c.arc(x,y,58*s,0,Math.PI*2);c.fill();

    // Raios quase imperceptíveis.
    c.strokeStyle="rgba(244,184,78,.28)";
    c.lineWidth=1.4*s;c.lineCap="round";
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5;
      const inner=29*s,outer=35*s;
      c.beginPath();
      c.moveTo(x+Math.cos(a)*inner,y+Math.sin(a)*inner);
      c.lineTo(x+Math.cos(a)*outer,y+Math.sin(a)*outer);
      c.stroke();
    }

    const disk=c.createRadialGradient(x-6*s,y-7*s,2*s,x,y,25*s);
    disk.addColorStop(0,"#fff9df");
    disk.addColorStop(.62,"#f9e9ae");
    disk.addColorStop(1,"#eecb7c");
    c.fillStyle=disk;c.beginPath();c.arc(x,y,24*s,0,Math.PI*2);c.fill();
    c.strokeStyle="rgba(255,250,225,.45)";c.lineWidth=1*s;
    c.beginPath();c.arc(x,y,23*s,0,Math.PI*2);c.stroke();
    c.restore();
  }

  drawCloud(c, x, y, s) {
    c.fillStyle = "#ffffff99";
    c.beginPath();
    c.arc(x, y, 13 * s, 0, Math.PI * 2);
    c.arc(x + 13 * s, y - 5 * s, 17 * s, 0, Math.PI * 2);
    c.arc(x + 29 * s, y, 12 * s, 0, Math.PI * 2);
    c.fill();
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

  drawPond(c,x,y,selected=false,preview=false){
    const s=this.scale;
    c.save();
    if(preview)c.globalAlpha=0.78;

    // Sombra de contato e margem externa úmida, com contorno assimétrico.
    const shadow=c.createRadialGradient(x,y+8*s,8*s,x,y+8*s,91*s);
    shadow.addColorStop(0,"rgba(34,57,35,.30)");
    shadow.addColorStop(1,"rgba(34,57,35,0)");
    c.fillStyle=shadow;c.beginPath();c.ellipse(x,y+8*s,91*s,43*s,-.06,0,Math.PI*2);c.fill();

    const shoreline=()=>{
      c.beginPath();
      c.moveTo(x-83*s,y-5*s);
      c.bezierCurveTo(x-81*s,y-28*s,x-59*s,y-42*s,x-35*s,y-38*s);
      c.bezierCurveTo(x-17*s,y-49*s,x+4*s,y-39*s,x+20*s,y-42*s);
      c.bezierCurveTo(x+47*s,y-43*s,x+77*s,y-26*s,x+82*s,y-7*s);
      c.bezierCurveTo(x+91*s,y+12*s,x+68*s,y+34*s,x+43*s,y+36*s);
      c.bezierCurveTo(x+19*s,y+46*s,x-3*s,y+35*s,x-24*s,y+41*s);
      c.bezierCurveTo(x-51*s,y+44*s,x-78*s,y+26*s,x-84*s,y+8*s);
      c.bezierCurveTo(x-88*s,y+1*s,x-87*s,y-1*s,x-83*s,y-5*s);
      c.closePath();
    };
    c.fillStyle="#6e8250";shoreline();c.fill();
    c.strokeStyle="rgba(52,76,43,.58)";c.lineWidth=2.4*s;shoreline();c.stroke();

    // Faixa de areia, barro e cascalho entre a grama e a água.
    c.fillStyle="#a99469";c.beginPath();
    c.moveTo(x-76*s,y-5*s);
    c.bezierCurveTo(x-72*s,y-27*s,x-49*s,y-35*s,x-30*s,y-32*s);
    c.bezierCurveTo(x-8*s,y-42*s,x+11*s,y-33*s,x+25*s,y-35*s);
    c.bezierCurveTo(x+54*s,y-36*s,x+72*s,y-19*s,x+75*s,y-5*s);
    c.bezierCurveTo(x+82*s,y+12*s,x+59*s,y+28*s,x+39*s,y+29*s);
    c.bezierCurveTo(x+15*s,y+38*s,x-5*s,y+29*s,x-25*s,y+34*s);
    c.bezierCurveTo(x-48*s,y+36*s,x-71*s,y+20*s,x-77*s,y+6*s);
    c.closePath();c.fill();

    // Lâmina d'água funda, com borda irregular e profundidade gradual.
    c.beginPath();
    c.moveTo(x-68*s,y-5*s);
    c.bezierCurveTo(x-64*s,y-23*s,x-43*s,y-29*s,x-27*s,y-26*s);
    c.bezierCurveTo(x-8*s,y-35*s,x+10*s,y-27*s,x+25*s,y-30*s);
    c.bezierCurveTo(x+49*s,y-30*s,x+65*s,y-16*s,x+67*s,y-4*s);
    c.bezierCurveTo(x+73*s,y+10*s,x+53*s,y+22*s,x+34*s,y+23*s);
    c.bezierCurveTo(x+13*s,y+31*s,x-5*s,y+23*s,x-24*s,y+28*s);
    c.bezierCurveTo(x-44*s,y+29*s,x-64*s,y+16*s,x-69*s,y+5*s);
    c.closePath();
    const water=c.createLinearGradient(x-35*s,y-31*s,x+32*s,y+30*s);
    water.addColorStop(0,"#a6d8c5");
    water.addColorStop(.22,"#70c2bb");
    water.addColorStop(.58,"#3c9eaa");
    water.addColorStop(1,"#246b7b");
    c.fillStyle=water;c.fill();

    // Sombra submersa suave e transparência junto às margens.
    c.save();
    c.beginPath();
    c.moveTo(x-68*s,y-5*s);c.bezierCurveTo(x-64*s,y-23*s,x-43*s,y-29*s,x-27*s,y-26*s);
    c.bezierCurveTo(x-8*s,y-35*s,x+10*s,y-27*s,x+25*s,y-30*s);
    c.bezierCurveTo(x+49*s,y-30*s,x+65*s,y-16*s,x+67*s,y-4*s);
    c.bezierCurveTo(x+73*s,y+10*s,x+53*s,y+22*s,x+34*s,y+23*s);
    c.bezierCurveTo(x+13*s,y+31*s,x-5*s,y+23*s,x-24*s,y+28*s);
    c.bezierCurveTo(x-44*s,y+29*s,x-64*s,y+16*s,x-69*s,y+5*s);c.closePath();c.clip();
    const depth=c.createRadialGradient(x-13*s,y-12*s,2*s,x+9*s,y+5*s,68*s);
    depth.addColorStop(0,"rgba(190,239,218,.24)");
    depth.addColorStop(.55,"rgba(27,106,126,.04)");
    depth.addColorStop(1,"rgba(12,55,73,.36)");
    c.fillStyle=depth;c.fillRect(x-85*s,y-48*s,170*s,100*s);

    // Reflexos compridos e quebrados, como luz do céu na água.
    c.lineCap="round";
    c.strokeStyle="rgba(225,250,235,.60)";c.lineWidth=2.1*s;
    c.beginPath();c.moveTo(x-42*s,y-14*s);c.quadraticCurveTo(x-27*s,y-19*s,x-12*s,y-15*s);
    c.moveTo(x+2*s,y-20*s);c.quadraticCurveTo(x+13*s,y-23*s,x+24*s,y-19*s);
    c.moveTo(x+24*s,y+4*s);c.quadraticCurveTo(x+37*s,y+1*s,x+46*s,y+4*s);c.stroke();
    c.strokeStyle="rgba(211,246,232,.32)";c.lineWidth=1*s;
    c.beginPath();c.moveTo(x-22*s,y+11*s);c.quadraticCurveTo(x-8*s,y+8*s,x+4*s,y+11*s);
    c.moveTo(x-2*s,y-4*s);c.quadraticCurveTo(x+7*s,y-6*s,x+14*s,y-4*s);c.stroke();
    c.restore();

    // Pedras de tamanhos e tons variados, encaixadas na margem.
    const stones=[
      [-73,-5,5,3.2,"#d4c5a1"],[-61,17,4,2.7,"#887f68"],[-48,29,5,3,"#c7b795"],
      [-38,-32,3.8,2.5,"#e0d2b4"],[-12,-38,4.5,2.8,"#91856c"],
      [19,-36,3.5,2.5,"#d7c9a9"],[49,-29,5,3,"#a69a7e"],
      [72,-7,4.5,3,"#d9c9a7"],[62,20,5,3.2,"#817b68"],[32,32,4,2.5,"#d9c9a7"],
      [-9,36,3.5,2.5,"#95886f"]
    ];
    stones.forEach(([dx,dy,rx,ry,color],i)=>{
      c.fillStyle="rgba(42,54,40,.18)";c.beginPath();c.ellipse(x+dx*s+1*s,y+dy*s+2*s,rx*s,ry*s,.12,0,Math.PI*2);c.fill();
      c.fillStyle=color;c.beginPath();c.ellipse(x+dx*s,y+dy*s,rx*s,ry*s,(i%3-1)*.18,0,Math.PI*2);c.fill();
      c.strokeStyle="rgba(255,246,220,.34)";c.lineWidth=.8*s;c.beginPath();
      c.arc(x+dx*s,y+dy*s,rx*s*.72,Math.PI*1.08,Math.PI*1.78);c.stroke();
    });

    // Mais capim, moitinhas e flores distribuídos ao redor da margem.
    // Os conjuntos ficam na grama, deixando a superfície da água livre.
    [
      [-84,-8,0,.68],[-70,-34,1,.62],[-58,29,2,.76],[-39,-39,0,.58],
      [-18,-43,1,.64],[17,-42,2,.60],[39,34,0,.72],[58,-31,1,.66],
      [76,10,2,.78],[86,25,0,.58],[-43,39,1,.60],[28,-36,2,.56]
    ].forEach(([dx,dy,v,size])=>{
      this.drawSceneryFlora(c,x+dx*s,y+dy*s,v,size);
    });

    // Folhas de vitória-régia discretas na superfície.
    [[-30,4,5],[39,12,4]].forEach(([dx,dy,r],i)=>{
      c.fillStyle=i?"#5f9b68":"#78ad70";
      c.beginPath();c.arc(x+dx*s,y+dy*s,r*s,.25,Math.PI*1.86);c.lineTo(x+dx*s,y+dy*s);c.closePath();c.fill();
      c.strokeStyle="rgba(207,237,176,.58)";c.lineWidth=.8*s;
      c.beginPath();c.moveTo(x+dx*s,y+dy*s);c.lineTo(x+(dx+r*.7)*s,y+(dy-r*.6)*s);c.stroke();
    });

    if(selected){
      c.strokeStyle="#fff4ad";c.lineWidth=2.5*s;c.setLineDash([5*s,4*s]);
      c.beginPath();c.ellipse(x,y,87*s,43*s,-.06,0,Math.PI*2);c.stroke();c.setLineDash([]);
    }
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
    if(type==="palm") return this.drawPalmTree(c,x,y,size,variant);
    if(type==="banana") return this.drawBananaTree(c,x,y,size,variant);
    const s=this.scale*size;
    const palettes=[
      {light:"#c5e98a",mid:"#70ad4c",deep:"#477d38",dark:"#2e5c30"},
      {light:"#d0e994",mid:"#78b34f",deep:"#4d843b",dark:"#315f32"},
      {light:"#b9df7e",mid:"#669f45",deep:"#3f7535",dark:"#29552d"}
    ];
    const p=palettes[Math.abs(variant)%palettes.length];
    c.save();

    // Sombra suave de contato.
    const shadow=c.createRadialGradient(x,y+2*s,1*s,x,y+2*s,29*s);
    shadow.addColorStop(0,"rgba(35,57,29,.30)");
    shadow.addColorStop(1,"rgba(35,57,29,0)");
    c.fillStyle=shadow;c.beginPath();c.ellipse(x,y+2*s,29*s,8*s,0,0,Math.PI*2);c.fill();

    // Tronco com volume, leve inclinação e textura discreta.
    const trunk=c.createLinearGradient(x-7*s,y,x+7*s,y-64*s);
    trunk.addColorStop(0,"#62412c");trunk.addColorStop(.3,"#a9784c");
    trunk.addColorStop(.62,"#8e603b");trunk.addColorStop(1,"#593b2a");
    c.fillStyle=trunk;c.beginPath();
    c.moveTo(x-7*s,y+1*s);
    c.quadraticCurveTo(x-3*s,y-23*s,x-4*s,y-47*s);
    c.quadraticCurveTo(x-4*s,y-59*s,x-1*s,y-64*s);
    c.lineTo(x+4*s,y-64*s);
    c.quadraticCurveTo(x+7*s,y-42*s,x+5*s,y-24*s);
    c.quadraticCurveTo(x+5*s,y-10*s,x+7*s,y+1*s);
    c.closePath();c.fill();
    c.strokeStyle="rgba(238,195,143,.34)";c.lineWidth=1*s;
    c.beginPath();c.moveTo(x-2*s,y-10*s);c.quadraticCurveTo(x-1*s,y-34*s,x-2*s,y-52*s);
    c.moveTo(x+3*s,y-8*s);c.quadraticCurveTo(x+1*s,y-27*s,x+3*s,y-43*s);c.stroke();

    // Ramos curtos aparecendo por baixo da copa.
    c.strokeStyle="#69472f";c.lineCap="round";c.lineWidth=3*s;
    c.beginPath();
    c.moveTo(x,y-43*s);c.quadraticCurveTo(x-14*s,y-55*s,x-23*s,y-62*s);
    c.moveTo(x+1*s,y-45*s);c.quadraticCurveTo(x+13*s,y-57*s,x+23*s,y-62*s);
    c.moveTo(x,y-49*s);c.quadraticCurveTo(x+1*s,y-63*s,x+2*s,y-70*s);
    c.stroke();

    // Copa em camadas: volumes traseiros, laterais e folhas da frente.
    const clusters=[
      [-23,-67,17,19],[-13,-82,18,21],[5,-88,20,23],[23,-73,18,21],
      [-21,-51,20,18],[0,-64,25,25],[22,-53,20,18],[5,-43,17,15]
    ];
    clusters.forEach(([dx,dy,rx,ry],i)=>{
      const bx=x+dx*s,by=y+dy*s;
      const g=c.createRadialGradient(bx-7*s,by-8*s,1*s,bx,by,Math.max(rx,ry)*1.35*s);
      g.addColorStop(0,i%3===0?p.light:"#a5d675");
      g.addColorStop(.48,p.mid);g.addColorStop(.82,p.deep);g.addColorStop(1,p.dark);
      c.fillStyle=g;c.beginPath();
      c.ellipse(bx,by,rx*s,ry*s,(i%2?-.16:.12),0,Math.PI*2);c.fill();
    });

    // Recortes de sombra entre as massas de folhas.
    c.fillStyle="rgba(35,79,39,.48)";
    [[-17,-61,7,9],[13,-69,7,9],[-3,-48,8,6],[20,-52,5,7]].forEach(([dx,dy,rx,ry])=>{
      c.beginPath();c.ellipse(x+dx*s,y+dy*s,rx*s,ry*s,0,0,Math.PI*2);c.fill();
    });

    // Folhas iluminadas individuais para dar acabamento natural.
    const leaves=[[-27,-75,-8,-83],[-15,-89,-7,-95],[1,-99,7,-104],[18,-85,27,-91],
      [28,-67,35,-71],[-27,-55,-35,-51],[-8,-55,-2,-47],[13,-49,20,-44]];
    c.lineCap="round";
    leaves.forEach(([x1,y1,x2,y2],i)=>{
      c.strokeStyle=i%2?"rgba(210,238,157,.72)":"rgba(180,220,126,.68)";
      c.lineWidth=1.8*s;c.beginPath();c.moveTo(x+x1*s,y+y1*s);c.quadraticCurveTo(x+(x1+x2)*.5*s,y+(y1+y2)*.5*s-2*s,x+x2*s,y+y2*s);c.stroke();
    });
    c.restore();
  }

  drawBananaTree(c,x,y,size=1,variant=0) {
    const s=this.scale*size;
    c.save();
    const shadow=c.createRadialGradient(x,y+2*s,1*s,x,y+2*s,30*s);
    shadow.addColorStop(0,"rgba(35,57,29,.28)");
    shadow.addColorStop(1,"rgba(35,57,29,0)");
    c.fillStyle=shadow;c.beginPath();c.ellipse(x,y+2*s,30*s,8*s,0,0,Math.PI*2);c.fill();

    // Tronco baixo e robusto da bananeira.
    const trunk=c.createLinearGradient(x-10*s,y,x+10*s,y-67*s);
    trunk.addColorStop(0,"#668b3c");trunk.addColorStop(.45,"#a8bd62");trunk.addColorStop(1,"#d0d58a");
    c.fillStyle=trunk;c.beginPath();
    c.moveTo(x-10*s,y);c.quadraticCurveTo(x-5*s,y-34*s,x-8*s,y-61*s);
    c.quadraticCurveTo(x,y-72*s,x+8*s,y-61*s);
    c.quadraticCurveTo(x+5*s,y-30*s,x+10*s,y);c.closePath();c.fill();
    c.strokeStyle="rgba(71,105,43,.42)";c.lineWidth=1.5*s;
    for(let i=0;i<4;i++){const yy=y-(13+i*12)*s;c.beginPath();c.moveTo(x-7*s,yy);c.quadraticCurveTo(x,yy+2*s,x+7*s,yy);c.stroke();}

    // Folhas largas que se abrem para os lados e caem suavemente nas pontas.
    const leaves=[
      {dx:-91,dy:-24,bend:-28,color:"#397d35",light:"#83bd50"},
      {dx:-82,dy:-43,bend:-36,color:"#4c963e",light:"#a4d36a"},
      {dx:-55,dy:-30,bend:-34,color:"#347b38",light:"#91c85a"},
      {dx:-22,dy:-18,bend:-30,color:"#438c3c",light:"#b1d875"},
      {dx:24,dy:-18,bend:-30,color:"#347b36",light:"#91c75a"},
      {dx:61,dy:-29,bend:-35,color:"#286d34",light:"#83bd50"},
      {dx:88,dy:-20,bend:-26,color:"#4b9840",light:"#b2d978"}
    ];
    leaves.forEach((leaf,i)=>{
      const baseX=x+(i-3)*1.5*s,baseY=y-62*s;
      const tipX=x+leaf.dx*s,tipY=y+leaf.dy*s;
      const midX=x+leaf.dx*.52*s,midY=y-91*s+leaf.bend*s*.35;
      c.fillStyle=leaf.color;c.beginPath();c.moveTo(baseX,baseY);
      c.quadraticCurveTo(midX-12*s,midY-8*s,tipX,tipY);
      c.quadraticCurveTo(midX+15*s,midY+17*s,baseX+4*s,baseY+5*s);
      c.closePath();c.fill();
      c.strokeStyle=leaf.light;c.lineWidth=1.8*s;c.lineCap="round";
      c.beginPath();c.moveTo(baseX,baseY);c.quadraticCurveTo(midX,midY,tipX,tipY);c.stroke();
      // Nervuras laterais discretas acompanham a curvatura da folha.
      if(i%2===0){
        c.strokeStyle="rgba(225,242,166,.34)";c.lineWidth=.8*s;
        c.beginPath();c.moveTo(baseX+2*s,baseY+2*s);
        c.quadraticCurveTo(midX+5*s,midY+8*s,tipX-5*s,tipY+3*s);c.stroke();
      }
    });


    // Pequeno cacho de bananas visível sob as folhas.
    c.fillStyle="#e6c94f";
    for(let i=0;i<4;i++){
      const bx=x+(i-1.5)*5*s,by=y-66*s+Math.abs(i-1.5)*2*s;
      c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(bx+8*s,by+9*s,bx+2*s,by+17*s);
      c.quadraticCurveTo(bx-5*s,by+14*s,bx,by);c.fill();
    }
    c.restore();
  }

  drawPalmTree(c,x,y,size=1,variant=0) {
    const s=this.scale*size;
    const lean=(variant%3-1)*3*s;
    c.save();

    // Sombra de contato no gramado.
    const shadow=c.createRadialGradient(x,y+2*s,1*s,x,y+2*s,29*s);
    shadow.addColorStop(0,"rgba(36,57,29,.28)");
    shadow.addColorStop(1,"rgba(36,57,29,0)");
    c.fillStyle=shadow;c.beginPath();c.ellipse(x,y+2*s,29*s,8*s,0,0,Math.PI*2);c.fill();

    // Tronco alto e curvado, com tons quentes de madeira.
    const trunk=c.createLinearGradient(x-6*s,y,x+lean+6*s,y-116*s);
    trunk.addColorStop(0,"#69442d");trunk.addColorStop(.24,"#a87548");
    trunk.addColorStop(.52,"#d1a16a");trunk.addColorStop(.78,"#a16b42");
    trunk.addColorStop(1,"#68442e");
    c.fillStyle=trunk;c.beginPath();
    c.moveTo(x-6*s,y+1*s);
    c.bezierCurveTo(x-1*s,y-34*s,x+lean-9*s,y-76*s,x+lean-4*s,y-113*s);
    c.quadraticCurveTo(x+lean+1*s,y-119*s,x+lean+6*s,y-112*s);
    c.bezierCurveTo(x+lean+2*s,y-75*s,x+5*s,y-33*s,x+7*s,y+1*s);
    c.closePath();c.fill();

    // Anéis naturais do caule.
    for(let i=0;i<12;i++){
      const t=(i+1)/13,yy=y-7*s-t*101*s,xx=x+lean*t,w=(5-1.3*t)*s;
      c.strokeStyle=i%2?"rgba(91,57,35,.38)":"rgba(244,207,153,.48)";
      c.lineWidth=.9*s;c.beginPath();c.moveTo(xx-w,yy);
      c.quadraticCurveTo(xx,yy+1.2*s,xx+w,yy-.4*s);c.stroke();
    }

    const cx=x+lean,cy=y-113*s;
    // Folhas grandes e arqueadas, com lâmina larga e ponta afilada.
    const fronds=[
      {dx:-75,dy:20,bend:-18,color:"#28703e",lit:"#83c75a"},
      {dx:-67,dy:-24,bend:-20,color:"#347d43",lit:"#9bd263"},
      {dx:-48,dy:-55,bend:-17,color:"#286d3c",lit:"#7fbd50"},
      {dx:-20,dy:-68,bend:-10,color:"#397f43",lit:"#a5d36a"},
      {dx:18,dy:-68,bend:10,color:"#2f7540",lit:"#9ccc5c"},
      {dx:49,dy:-52,bend:18,color:"#286d3b",lit:"#85c456"},
      {dx:70,dy:-18,bend:21,color:"#347b40",lit:"#a0d064"},
      {dx:78,dy:18,bend:20,color:"#286b3b",lit:"#83bf52"}
    ];
    fronds.forEach((f,index)=>{
      const ex=cx+f.dx*s,ey=cy+f.dy*s;
      const mx=cx+f.dx*.48*s,my=cy+f.dy*.30*s+f.bend*s;
      // Silhueta larga da folha, afinando até a ponta.
      c.fillStyle=f.color;c.beginPath();
      c.moveTo(cx,cy);
      c.quadraticCurveTo(mx-8*s,my-8*s,ex,ey);
      c.quadraticCurveTo(mx+8*s,my+15*s,cx,cy);
      c.closePath();c.fill();
      // Nervura central clara.
      c.strokeStyle=f.lit;c.lineWidth=1.7*s;c.lineCap="round";
      c.beginPath();c.moveTo(cx,cy);c.quadraticCurveTo(mx,my,ex,ey);c.stroke();

      // Folíolos em pares: longos, curvos e pendentes como folhas de coqueiro.
      for(let j=1;j<=13;j++){
        const t=j/14,bx=cx+f.dx*t*s,by=cy+(f.dy*t+f.bend*Math.sin(t*Math.PI))*s;
        const fall=(7+11*Math.sin(t*Math.PI))*s;
        const side=j%2?1:-1;
        const spread=(7+5*Math.sin(t*Math.PI))*s;
        const px=bx+side*spread+f.dx*.09*s;
        const py=by+fall;
        c.strokeStyle=j%3===0?f.lit:f.color;
        c.lineWidth=(1.8-.45*t)*s;
        c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(bx+side*spread*.55,by+fall*.45,px,py);c.stroke();
      }
    });

    // Coroa verde e cocos junto à base das folhas.
    const crown=c.createRadialGradient(cx-3*s,cy-4*s,1*s,cx,cy,10*s);
    crown.addColorStop(0,"#b7df75");crown.addColorStop(.55,"#4e8b42");crown.addColorStop(1,"#285d35");
    c.fillStyle=crown;c.beginPath();c.ellipse(cx,cy,8*s,7*s,0,0,Math.PI*2);c.fill();
    const coconut=c.createRadialGradient(cx-3*s,cy+1*s,1*s,cx,cy+5*s,8*s);
    coconut.addColorStop(0,"#edc982");coconut.addColorStop(.62,"#a97840");coconut.addColorStop(1,"#65422c");
    c.fillStyle=coconut;
    [[-4,2],[3,1],[0,7]].forEach(([dx,dy])=>{c.beginPath();c.ellipse(cx+dx*s,cy+dy*s,4*s,4.8*s,.2,0,Math.PI*2);c.fill();});
    c.restore();
  }

  drawDecoration(c) {
    const s = this.scale;
    const { cols, rows } = this.gridSize();
    const leftEdge = isoToScreen(0, Math.max(0, rows - 1), this.origin.x, this.origin.y, this.tileW, this.tileH);
    const rightEdge = isoToScreen(Math.max(0, cols - 1), 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const front = isoToScreen(Math.max(0, cols - 1), Math.max(0, rows - 1), this.origin.x, this.origin.y, this.tileW, this.tileH);
    c.font = `${18 * s}px serif`;
    c.textAlign = "center";
    c.fillText("🌳", leftEdge.x - this.tileW * 0.55, leftEdge.y + this.tileH * 0.55);
    c.fillText("🌳", rightEdge.x + this.tileW * 0.55, rightEdge.y + this.tileH * 0.55);
    // Flores posicionadas além da ponta frontal do terreno, fora da cerca.
    c.fillText("🌼", front.x - this.tileW * 0.45, front.y + this.tileH * 1.25);
    c.fillText("🌷", front.x + this.tileW * 0.45, front.y + this.tileH * 1.25);
  }

  playerCellBlocked(col,row,left,top) {
    const same=(a,b)=>Math.abs(a-col)<0.72&&Math.abs(b-row)<0.72;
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
    for(const animal of this.state.animals||[]){
      if(Math.abs(animal.col-col)<0.62&&Math.abs(animal.row-row)<0.62)return true;
    }
    // Cercas instaladas impedem atravessar diretamente a célula ocupada.
    for(const fence of this.state.fences||[]){
      if(Math.abs(fence.col-col)<0.58&&Math.abs(fence.row-row)<0.58)return true;
    }
    return false;
  }

  findPlayerPath(destination) {
    const {cols,rows,left,top}=this.gridSize();
    const start=this.state.player||{col:0,row:4};
    const to={col:Math.max(-left,Math.min(cols-left-1,Math.round(destination.col))),
      row:Math.max(-top,Math.min(rows-top-1,Math.round(destination.row)))};
    const key=(p)=>`${p.col},${p.row}`;
    const startNode={col:Math.round(start.col),row:Math.round(start.row)};
    if(startNode.col===to.col&&startNode.row===to.row)return [];
    const blocked=(p)=>this.playerCellBlocked(p.col,p.row,left,top);
    const nearestFree=(target)=>{
      if(!blocked(target))return target;
      for(let radius=1;radius<=4;radius++){
        for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
          if(Math.max(Math.abs(dx),Math.abs(dy))!==radius)continue;
          const p={col:target.col+dx,row:target.row+dy};
          if(p.col>=-left&&p.row>=-top&&p.col<cols-left&&p.row<rows-top&&!blocked(p))return p;
        }
      }
      return null;
    };
    const goal=nearestFree(to);
    if(!goal)return [];
    const directions=[[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];
    const open=[startNode],came=new Map(),g=new Map([[key(startNode),0]]),fScore=new Map([[key(startNode),Math.hypot(goal.col-startNode.col,goal.row-startNode.row)]]);
    const closed=new Set();
    while(open.length){
      open.sort((a,b)=>(fScore.get(key(a))??Infinity)-(fScore.get(key(b))??Infinity));
      const current=open.shift(),currentKey=key(current);
      if(current.col===goal.col&&current.row===goal.row){
        const path=[current];let cursor=currentKey;
        while(came.has(cursor)){const previous=came.get(cursor);path.unshift(previous);cursor=key(previous);}
        return path.slice(1);
      }
      if(closed.has(currentKey))continue;closed.add(currentKey);
      for(const [dx,dy] of directions){
        const next={col:current.col+dx,row:current.row+dy},nextKey=key(next);
        if(next.col < -left||next.row < -top||next.col>=cols-left||next.row>=rows-top||blocked(next)||closed.has(nextKey))continue;
        // Não permite cortar diagonalmente entre dois obstáculos.
        if(dx&&dy&&(blocked({col:current.col+dx,row:current.row})||blocked({col:current.col,row:current.row+dy})))continue;
        const tentative=(g.get(currentKey)??Infinity)+(dx&&dy?1.414:1);
        if(tentative>=(g.get(nextKey)??Infinity))continue;
        came.set(nextKey,current);g.set(nextKey,tentative);
        fScore.set(nextKey,tentative+Math.hypot(goal.col-next.col,goal.row-next.row));
        if(!open.some(node=>key(node)===nextKey))open.push(next);
      }
    }
    return [];
  }

  movePlayerTo(col, row) {
    if (!this.state) return;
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
    const started=performance.now();
    this.playerMove={path,index:0,from:{...this.state.player},to:path[0],
      started,duration:420};
    this.playerHeading=facing(this.state.player,path[0]);

    const animate=now=>{
      if(!this.playerMove||!this.state)return;
      const move=this.playerMove,from=move.from,to=move.to;
      const progress=Math.min(1,(now-move.started)/move.duration);
      const eased=progress*progress*(3-2*progress);
      this.state.player={col:from.col+(to.col-from.col)*eased,row:from.row+(to.row-from.row)*eased};
      this.draw();
      if(progress<1){this.playerAnimationFrame=requestAnimationFrame(animate);return;}
      this.state.player={...to};
      move.index++;
      if(move.index>=move.path.length){
        this.playerMove=null;this.playerAnimationFrame=null;this.draw();
        window.dispatchEvent(new Event("farm:player-moved"));return;
      }
      move.from={...to};move.to=move.path[move.index];move.started=now;
      this.playerHeading=facing(move.from,move.to);
      move.duration=Math.max(240,Math.hypot(move.to.col-move.from.col,move.to.row-move.from.row)*360);
      this.playerAnimationFrame=requestAnimationFrame(animate);
    };
    this.playerAnimationFrame=requestAnimationFrame(animate);
  }

  playPlantingAnimation(action="planting") {
    if(this.playerActionFrame)cancelAnimationFrame(this.playerActionFrame);
    this.greetingStarted=null;this.playerActionProgress=0;
    this.playerAction=action;const started=performance.now(),duration=action==="harvesting"?1050:action==="milking"?1650:1350;
    const animate=now=>{
      if(this.playerAction!==action)return;
      this.playerActionProgress=Math.min(1,Math.max(0,(now-started)/duration));this.draw();
      if(now-started<duration){this.playerActionFrame=requestAnimationFrame(animate);return;}
      this.playerAction=null;this.playerActionFrame=null;this.draw();
      window.dispatchEvent(new Event("farm:planting-finished"));
    };
    this.playerActionFrame=requestAnimationFrame(animate);
  }

  /** Faz o fazendeiro virar para a tela e acenar. */
  greet() {
    this.playerHeading=0;
    this.greetingStarted=performance.now();
    this.draw();
  }

  /** Mantém a respiração e o aceno em movimento enquanto a fazenda está visível. */
  startAmbientAnimation() {
    if(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)return;
    let last=0;
    const animate=now=>{
      requestAnimationFrame(animate);
      // Andar e trabalhar já redesenham a fazenda a cada quadro.
      if(this.playerMove||this.playerAction||!this.canvas.offsetParent)return;
      if(now-last<(this.greetingStarted===null?80:32))return;
      last=now;this.draw();
    };
    requestAnimationFrame(animate);
  }

  farmerPose() {
    if(this.playerMove||this.playerAction)this.idleSince=null;
    if(this.playerMove)return {move:"walk"};
    if(this.playerAction)return {move:"crouch",progress:this.playerActionProgress,milking:this.playerAction==="milking"};
    if(this.greetingStarted!==null){
      const progress=(performance.now()-this.greetingStarted)/2900;
      if(progress<1)return {move:"wave",progress};
      this.greetingStarted=null;
    }
    // Depois de um instante parado, volta a olhar para quem está jogando.
    this.idleSince??=performance.now();
    if(performance.now()-this.idleSince>1500)this.playerHeading=0;
    return {move:"idle"};
  }

  drawFarmer(c,x,y) {
    const s=this.scale*0.9;
    c.save();
    c.translate(x,y);
    c.fillStyle="rgba(52,78,40,.22)";
    c.beginPath(); c.ellipse(0,-2,17*s,5*s,0,0,Math.PI*2); c.fill();

    // O modelo 3D tem esqueleto e movimentos próprios; o ponto de contato com o
    // chão e a fila de profundidade são os mesmos dos outros objetos.
    if(this.farmer3D){
      try {
        const box=92*s;
        // Renderiza perto do tamanho final na tela para ficar nítido e leve.
        const pixels=box*Math.abs(c.getTransform().a);
        const size=Math.max(128,Math.min(512,Math.ceil(pixels*1.6/32)*32));
        const pose=this.farmerPose();
        const modelCanvas=this.farmer3D.render({heading:this.playerHeading,size,...pose});
        c.drawImage(modelCanvas,-box/2,-2*s-box*this.farmerFootLine,box,box);
        c.restore();
        return;
      } catch(error) {
        if(!this.farmer3DWarned)console.warn("Falha ao renderizar o fazendeiro 3D; usando sprite de reserva.",error);
        this.farmer3DWarned=true;
      }
    }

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
    if (this.state.fenceMode && this.state.fenceInventory > 0) {
      this.fencePreview = { ...tile, side: this.state.fenceDirection || 0 };
      this.draw();
    } else if(this.state.plotMode) {
      this.plotPreview={col:tile.col,row:tile.row};
      this.onPlotPlace?.(tile.col,tile.row);
    } else {
      const plotIndex=this.plotAt(x,y);
      if(plotIndex!==-1){const plot=this.state.plots[plotIndex];this.onPlotClick(plot.col,plot.row);}
      else this.movePlayerTo(tile.col,tile.row);
    }
  }
}
