import { CONFIG } from "../config.js";
import { isoToScreen } from "./tiles.js";

export class FarmRenderer {
  constructor(canvas, onPlotClick, onBuildingTap, onBuildingMove, onBuildingMoveStart, onFencePlace, onFenceMove, onFenceTap, onFenceTarget, onFenceDragStart, onAnimalMove, onPlotPlace, onPlotMove, onTreeMove) {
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
    this.selectedTreeIndex = null;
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
    this.fencePreview = null;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener("pointerdown", e => this.pointerDown(e));
    canvas.addEventListener("pointermove", e => this.pointerMove(e));
    canvas.addEventListener("pointerup", e => this.pointerUp(e));
    canvas.addEventListener("pointercancel", e => this.pointerUp(e));
    canvas.addEventListener("wheel", e => {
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
    // Na área inicial, só permite arrastar quando o zoom criou espaço para explorar.
    return expanded || this.camera.zoom > 1.02;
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

  pointerDown(e) {
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    const rect = this.canvas.getBoundingClientRect();
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top, startX: e.clientX, startY: e.clientY, moved: false };
    this.pointers.set(e.pointerId, point);
    if (this.pointers.size === 1) {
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
      } else if (this.treeAt(point.x,point.y)!==-1) {
        const treeIndex=this.treeAt(point.x,point.y);
        this.selectedTreeIndex=treeIndex;
        const tree=this.state.trees[treeIndex];
        const p=this.tileGround(tree.col+this.gridSize().left,tree.row+this.gridSize().top);
        const worldX=(point.x-this.camera.x)/this.camera.zoom;
        const worldY=(point.y-this.camera.y)/this.camera.zoom;
        this.gesture={type:"tree-drag",treeIndex,pointerId:e.pointerId,offsetX:p.x-worldX,offsetY:p.y-worldY};
      } else {
      this.selectedTreeIndex=null;
      const plotIndex=this.plotAt(point.x,point.y);
      if(plotIndex!==-1){
        this.selectedPlotIndex=plotIndex;
        this.gesture={type:"plot-press-pending",plotIndex,pointerId:e.pointerId};
        this.gesture.holdTimer=setTimeout(()=>{
          if(this.pointers.has(e.pointerId) && this.gesture?.type==="plot-press-pending"){
            this.gesture.type="plot-drag";
            const plot=this.state.plots?.[plotIndex];
            if(plot){this.gesture.fromCol=plot.col;this.gesture.fromRow=plot.row;}
            this.draw();
          }
        },420);
        this.draw();
      } else {
      this.selectedPlotIndex=null;
      const animalIndex = this.animalAt(point.x, point.y);
      if (animalIndex !== -1) {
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
          this.gesture = { type: "building-pending", building, pointerId: e.pointerId, startX: point.x, startY: point.y };
          this.gesture.holdTimer = setTimeout(() => {
            if (this.pointers.has(e.pointerId) && this.gesture?.type === "building-pending") {
              this.gesture.type = "building";
              const buildingPoint = this.buildingScreenPosition(building);
              const pointerWorldX = (this.gesture.startX - this.camera.x) / this.camera.zoom;
              const pointerWorldY = (this.gesture.startY - this.camera.y) / this.camera.zoom;
              this.gesture.offsetX = buildingPoint.x - pointerWorldX;
              this.gesture.offsetY = buildingPoint.y - pointerWorldY;
              this.pointers.get(e.pointerId).moved = true;
              this.onBuildingMoveStart?.(building);
              this.draw();
            }
          }, 420);
        } else {
          this.gesture = { type: "pan", lastX: point.x, lastY: point.y, pointerId: e.pointerId };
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
    if (distanceFromStart > 10) p.moved = true;
    this.pointers.set(e.pointerId, { ...p, x, y });
    if(this.gesture?.type==="tree-drag" && this.pointers.size===1){
      const worldX=(x-this.camera.x)/this.camera.zoom+this.gesture.offsetX;
      const worldY=(y-this.camera.y)/this.camera.zoom+this.gesture.offsetY;
      const grid=this.screenToGrid(worldX,worldY);
      const {left,top}=this.gridSize();
      const tree=this.state.trees?.[this.gesture.treeIndex];
      if(tree){tree.col=grid.col-left;tree.row=grid.row-top;}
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
    if (this.gesture?.type === "building-pending" && distanceFromStart > 12) {
      clearTimeout(this.gesture.holdTimer);
      this.gesture = { type: "pan", lastX: p.x, lastY: p.y, pointerId: e.pointerId };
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
    if (this.pointers.size === 1 && this.gesture?.type === "building") {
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
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 1) {
      const remaining = [...this.pointers.entries()][0];
      this.gesture = { type: "pan", lastX: remaining[1].x, lastY: remaining[1].y, pointerId: remaining[0] };
      remaining[1].moved = true;
      this.pointers.set(remaining[0], remaining[1]);
    } else if (this.pointers.size === 0) {
      this.gesture = null;
      if(finishedGesture?.type==="tree-drag"){
        const tree=this.state.trees?.[finishedGesture.treeIndex];
        if(tree && p.moved) this.onTreeMove?.(tree);
      } else if (finishedGesture?.type === "animal-drag") {
        const animal = this.state.animals?.[finishedGesture.animalIndex];
        if (animal && p.moved && this.animalMovePreview) {
          animal.col = this.animalMovePreview.col;
          animal.row = this.animalMovePreview.row;
          this.onAnimalMove?.("finish", animal);
        }
        this.animalMovePreview = null;
      } else if (finishedGesture?.type === "animal-select-pending" && !p.moved) {
        this.selectedAnimalIndex = finishedGesture.animalIndex;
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
      } else if(finishedGesture?.type==="plot-press-pending" && !p.moved){
        const plot=this.state.plots?.[finishedGesture.plotIndex];if(plot)this.onPlotClick(plot.col,plot.row);
      } else if(finishedGesture?.type==="plot-drag"){
        const plot=this.state.plots?.[finishedGesture.plotIndex];
        if(plot && p.moved && this.plotMovePreview){const from={col:plot.col,row:plot.row};plot.col=this.plotMovePreview.col;plot.row=this.plotMovePreview.row;this.onPlotMove?.(plot,from);}
        this.plotMovePreview=null;
      } else if (finishedGesture?.type === "fence") {
        const fence = this.state.fences[finishedGesture.fenceIndex];
        if (fence && p.moved) this.onFenceMove?.(fence);
      } else if (finishedGesture?.type === "fence-select-pending" && !p.moved) {
        this.onFenceTap?.(finishedGesture.fenceIndex);
      } else if (finishedGesture?.type === "building") {
        this.onBuildingMove?.(finishedGesture.building, this.state.buildings[finishedGesture.building]);
      } else if (finishedGesture?.type === "building-pending" && !p.moved) {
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
    return best && bestD < 1.15 ? best : null;
  }

  plotAt(screenX,screenY){
    if(!this.state?.plots)return -1;
    const x=(screenX-this.camera.x)/this.camera.zoom,y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    for(let i=this.state.plots.length-1;i>=0;i--){const plot=this.state.plots[i];const p=isoToScreen(plot.col+left,plot.row+top,this.origin.x,this.origin.y,this.tileW,this.tileH);const soilY=p.y+this.tileH*0.49;const dx=(x-p.x)/(this.tileW*0.44),dy=(y-soilY)/(this.tileH*0.42);if(dx*dx+dy*dy<=1)return i;}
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

  buildingScreenPosition(name) {
    const position = this.state.buildings[name];
    return isoToScreen(position.col, position.row, this.origin.x, this.origin.y, this.tileW, this.tileH);
  }

  buildingAt(screenX, screenY) {
    const x = (screenX - this.camera.x) / this.camera.zoom;
    const y = (screenY - this.camera.y) / this.camera.zoom;
    for (const name of ["house", "barn"]) {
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
    // Nuvens em coordenadas do mundo, não presas à tela.
    this.drawCloud(c, this.width * 0.18, this.height * 0.16, 0.8);
    this.drawCloud(c, this.width * 0.82, this.height * 0.12, 0.55);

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
        c.fillStyle = (col + row) % 2 ? "#83bd68" : "#8bc875";
        c.fill();
        c.strokeStyle = "#a7d58b";
        c.lineWidth = 1;
        c.stroke();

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
      addLayer(p.y,()=>this.drawCow(c,p.x,p.y,index===this.selectedAnimalIndex),"cow");
    });
    if(this.gesture?.type==="animal-drag" && this.animalMovePreview){
      const p=this.tileGround(this.animalMovePreview.col+left,this.animalMovePreview.row+top);
      addLayer(p.y,()=>this.drawCow(c,p.x,p.y,true,true),"cow-preview");
    }

    // Árvores decorativas posicionadas manualmente pelo jogador.
    (this.state.trees||[]).forEach((tree,index)=>{
      if(this.gesture?.type==="tree-drag" && this.gesture.treeIndex===index) return;
      const p=this.tileGround(tree.col+left,tree.row+top);
      const size=tree.size==="small"?0.76:1.15;
      addLayer(p.y,()=>{
        if(index===this.selectedTreeIndex){
          c.save();c.fillStyle="rgba(255,246,190,0.34)";
          c.beginPath();c.ellipse(p.x,p.y+2*this.scale,22*this.scale*size,7*this.scale*size,0,0,Math.PI*2);c.fill();c.restore();
        }
        this.drawTree(c,p.x,p.y,size,Number.isInteger(tree.variant)?tree.variant:0,tree.type||"tree");
      },"tree");
    });
    if(this.gesture?.type==="tree-drag" && this.gesture.treeIndex!==undefined){
      const tree=this.state.trees?.[this.gesture.treeIndex];
      if(tree){
        const p=this.tileGround(tree.col+left,tree.row+top);
        addLayer(p.y,()=>this.drawTree(c,p.x,p.y,tree.size==="small"?0.76:1.15,Number.isInteger(tree.variant)?tree.variant:0,tree.type||"tree"),"tree-preview");
      }
    }

    // Pequenos detalhes floridos na entrada da propriedade.
    const front=isoToScreen(Math.max(0,cols-1),Math.max(0,rows-1),this.origin.x,this.origin.y,this.tileW,this.tileH);
    [{emoji:"🌼",x:front.x-this.tileW*0.45,y:front.y+this.tileH*1.25},
     {emoji:"🌷",x:front.x+this.tileW*0.45,y:front.y+this.tileH*1.25}].forEach(item=>addLayer(item.y,()=>{
      c.font=`${18*this.scale}px serif`;
      c.textAlign="center";
      c.fillText(item.emoji,item.x,item.y);
    },"decoration"));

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
        const soilY=p.y+this.tileH*0.49;
        // O destaque usa exatamente o centro e as dimensões da elipse do canteiro.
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

    // Realces de interação são desenhados por último, sem interferir
    // na ordem física dos elementos da fazenda.
    if(this.gesture?.type==="building"){
      const selected=this.buildingScreenPosition(this.gesture.building);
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
    const w = this.tileW * 0.38;
    const h = this.tileH * 0.30;
    // Canteiro de terra arada, com borda suave e sulcos discretos.
    const soilY = p.y + this.tileH * 0.49;
    c.fillStyle = "#765033";
    c.beginPath();
    c.ellipse(p.x, soilY + 2 * this.scale, w + 2 * this.scale, h + 1 * this.scale, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#986a43";
    c.beginPath();
    c.ellipse(p.x, soilY, w, h, 0, 0, Math.PI * 2);
    c.fill();
    c.save();
    c.beginPath();
    c.ellipse(p.x, soilY, w - 1, h - 1, 0, 0, Math.PI * 2);
    c.clip();
    c.strokeStyle = "#bd8a5c";
    c.lineWidth = Math.max(0.7, 1.1 * this.scale);
    for (let furrow = -2; furrow <= 2; furrow++) {
      const offset = furrow * h * 0.34;
      c.beginPath();
      c.moveTo(p.x - w * 0.78, soilY + offset - h * 0.12);
      c.quadraticCurveTo(p.x, soilY + offset + h * 0.12, p.x + w * 0.78, soilY + offset - h * 0.12);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = "#c18b5b";
    c.lineWidth = Math.max(1, 1.5 * this.scale);
    c.beginPath();
    c.ellipse(p.x, soilY, w, h, 0, 0, Math.PI * 2);
    c.stroke();
    if (!plot.crop) return;

    const crop = CONFIG.crops[plot.crop];
    const progress = Math.min(1, (Date.now() - plot.plantedAt) / (crop.seconds * 1000));
    const stage = progress >= 1 ? 3 : progress >= 0.55 ? 2 : progress >= 0.2 ? 1 : 0;
    c.font = `${Math.round(13 + stage * 3) * this.scale}px serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(stage === 0 ? "🌱" : stage === 1 ? "🌿" : crop.emoji, p.x, p.y + this.tileH * 0.34);
    if (progress >= 1) {
      c.font = `${Math.max(8, Math.round(9 * this.scale))}px Nunito`;
      c.fillStyle = "#fff";
      c.fillText("PRONTO", p.x, p.y + this.tileH * 0.75);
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

  drawCloud(c, x, y, s) {
    c.fillStyle = "#ffffff99";
    c.beginPath();
    c.arc(x, y, 13 * s, 0, Math.PI * 2);
    c.arc(x + 13 * s, y - 5 * s, 17 * s, 0, Math.PI * 2);
    c.arc(x + 29 * s, y, 12 * s, 0, Math.PI * 2);
    c.fill();
  }

  treeAt(screenX,screenY) {
    const x=(screenX-this.camera.x)/this.camera.zoom;
    const y=(screenY-this.camera.y)/this.camera.zoom;
    const {left,top}=this.gridSize();
    const trees=this.state?.trees||[];
    for(let index=trees.length-1;index>=0;index--){
      const tree=trees[index];
      const p=this.tileGround(tree.col+left,tree.row+top);
      const size=tree.size==="small"?0.76:1.15;
      const palm=tree.type==="palm";
      const halfWidth=(palm?43:34)*this.scale*size;
      const height=(palm?132:100)*this.scale*size;
      if(x>=p.x-halfWidth && x<=p.x+halfWidth && y>=p.y-height && y<=p.y+7*this.scale*size) return index;
    }
    return -1;
  }

  drawTree(c,x,y,size=1,variant=0,type="tree") {
    if(type==="palm") return this.drawPalmTree(c,x,y,size,variant);
    const s=this.scale*size;
    const crownY=y-56*s;
    const palette=[
      {light:"#a5d875",mid:"#5d9d43",dark:"#315f32",shade:"#244b2b"},
      {light:"#b4dc7b",mid:"#659e45",dark:"#3b7037",shade:"#294f2c"},
      {light:"#94c96a",mid:"#548e3d",dark:"#2f6535",shade:"#23492b"}
    ][Math.abs(variant)%3];
    c.save();

    // Sombra de contato suave, para assentar a árvore no terreno.
    const shadow=c.createRadialGradient(x,y+2*s,1*s,x,y+2*s,25*s);
    shadow.addColorStop(0,"rgba(43,65,32,0.30)");
    shadow.addColorStop(1,"rgba(43,65,32,0)");
    c.fillStyle=shadow;
    c.beginPath();
    c.ellipse(x,y+2*s,25*s,8*s,0,0,Math.PI*2);
    c.fill();

    // Tronco com base mais larga, leve curvatura e textura de casca.
    const bark=c.createLinearGradient(x-6*s,y,x+6*s,y-54*s);
    bark.addColorStop(0,"#69452e");
    bark.addColorStop(0.38,"#986744");
    bark.addColorStop(0.72,"#805334");
    bark.addColorStop(1,"#5c3d2b");
    c.fillStyle=bark;
    c.beginPath();
    c.moveTo(x-6*s,y+1*s);
    c.quadraticCurveTo(x-3*s,y-18*s,x-4*s,y-38*s);
    c.quadraticCurveTo(x-5*s,y-49*s,x-2*s,y-57*s);
    c.lineTo(x+3*s,y-57*s);
    c.quadraticCurveTo(x+6*s,y-42*s,x+4*s,y-28*s);
    c.quadraticCurveTo(x+4*s,y-12*s,x+7*s,y+1*s);
    c.closePath();
    c.fill();

    // Galhos que aparecem discretamente entre os volumes da copa.
    c.strokeStyle="#70492f";
    c.lineCap="round";
    c.lineWidth=3.2*s;
    c.beginPath();
    c.moveTo(x,y-35*s);c.quadraticCurveTo(x-10*s,y-49*s,x-17*s,y-61*s);
    c.moveTo(x+1*s,y-39*s);c.quadraticCurveTo(x+11*s,y-51*s,x+17*s,y-60*s);
    c.moveTo(x,y-43*s);c.quadraticCurveTo(x+1*s,y-59*s,x+2*s,y-69*s);
    c.stroke();

    // Pequenas marcas verticais de casca, sem exagerar no contraste.
    c.strokeStyle="rgba(224,181,125,0.34)";
    c.lineWidth=0.9*s;
    c.beginPath();
    c.moveTo(x-2.5*s,y-9*s);c.quadraticCurveTo(x-1*s,y-24*s,x-2*s,y-39*s);
    c.moveTo(x+2.2*s,y-6*s);c.quadraticCurveTo(x+1*s,y-20*s,x+2.5*s,y-31*s);
    c.stroke();

    // Copa orgânica em camadas, com volumes sobrepostos em vez de um único círculo.
    const blobs=variant===1?[
      [-15,-73,15,18],[-1,-84,18,21],[15,-73,16,19],[-9,-57,19,18],[11,-55,19,18],[0,-68,22,22]
    ]:variant===2?[
      [-17,-69,17,19],[0,-86,18,21],[17,-70,18,20],[-11,-53,19,17],[12,-54,20,18],[0,-67,22,23]
    ]:[
      [-16,-72,17,19],[0,-87,19,22],[17,-72,17,20],[-10,-55,19,18],[12,-55,19,18],[1,-68,23,23]
    ];
    blobs.forEach(([dx,dy,rx,ry],i)=>{
      const bx=x+dx*s,by=y+dy*s;
      const g=c.createRadialGradient(bx-5*s,by-7*s,1*s,bx,by,Math.max(rx,ry)*1.25*s);
      g.addColorStop(0,i%2===0?palette.light:"#8fc963");
      g.addColorStop(0.58,palette.mid);
      g.addColorStop(1,palette.dark);
      c.fillStyle=g;
      c.beginPath();
      c.ellipse(bx,by,rx*s,ry*s,(i%2?0.12:-0.10),0,Math.PI*2);
      c.fill();
    });

    // Recortes de sombra entre folhas dão profundidade à copa.
    c.fillStyle=palette.shade;
    [[-18,-61,5,8],[15,-62,6,8],[-4,-48,7,5],[8,-78,5,6]].forEach(([dx,dy,rx,ry])=>{
      c.beginPath();c.ellipse(x+dx*s,y+dy*s,rx*s,ry*s,0,0,Math.PI*2);c.fill();
    });

    // Folhagem iluminada e pequenos grupos de folhas na frente.
    const highlights=[[-12,-78,7,9],[-1,-91,8,7],[12,-76,7,8],[-7,-61,8,6],[9,-59,7,6]];
    highlights.forEach(([dx,dy,rx,ry],i)=>{
      c.fillStyle=i%2===0?"rgba(198,232,143,0.48)":"rgba(164,211,111,0.42)";
      c.beginPath();
      c.ellipse(x+dx*s,y+dy*s,rx*s,ry*s,-0.35,0,Math.PI*2);
      c.fill();
    });

    // Alguns detalhes curtos sugerem folhas individuais sem poluir o desenho.
    c.strokeStyle="rgba(225,241,180,0.42)";
    c.lineWidth=0.85*s;
    c.lineCap="round";
    c.beginPath();
    c.moveTo(x-17*s,y-76*s);c.lineTo(x-13*s,y-80*s);
    c.moveTo(x-4*s,y-91*s);c.lineTo(x-1*s,y-94*s);
    c.moveTo(x+10*s,y-78*s);c.lineTo(x+14*s,y-81*s);
    c.moveTo(x+3*s,y-57*s);c.lineTo(x+7*s,y-60*s);
    c.stroke();

    c.restore();
  }


  drawPalmTree(c,x,y,size=1,variant=0) {
    const s=this.scale*size;
    const lean=(variant%3-1)*2.5*s;
    c.save();

    // Sombra macia de contato.
    const shadow=c.createRadialGradient(x,y+2*s,1*s,x,y+2*s,25*s);
    shadow.addColorStop(0,"rgba(43,65,32,0.28)");
    shadow.addColorStop(1,"rgba(43,65,32,0)");
    c.fillStyle=shadow;
    c.beginPath();c.ellipse(x,y+2*s,25*s,7*s,0,0,Math.PI*2);c.fill();

    // Tronco esguio e curvado, típico de coqueiro de praia.
    const trunk=c.createLinearGradient(x-5*s,y,x+lean+5*s,y-108*s);
    trunk.addColorStop(0,"#765037");
    trunk.addColorStop(0.28,"#b98551");
    trunk.addColorStop(0.58,"#d0a16a");
    trunk.addColorStop(0.82,"#98623d");
    trunk.addColorStop(1,"#69452f");
    c.fillStyle=trunk;
    c.beginPath();
    c.moveTo(x-5*s,y+1*s);
    c.bezierCurveTo(x-1*s,y-32*s,x+lean-8*s,y-73*s,x+lean-3*s,y-106*s);
    c.quadraticCurveTo(x+lean+1*s,y-111*s,x+lean+5*s,y-105*s);
    c.bezierCurveTo(x+lean+1*s,y-70*s,x+4*s,y-30*s,x+6*s,y+1*s);
    c.closePath();c.fill();

    // Anéis transversais discretos e irregulares.
    for(let i=0;i<10;i++){
      const t=(i+1)/11;
      const yy=y-8*s-t*91*s;
      const xx=x+lean*t;
      const w=(4.8-1.1*t)*s;
      c.strokeStyle=i%2?"rgba(91,57,35,0.38)":"rgba(238,197,139,0.42)";
      c.lineWidth=0.9*s;
      c.beginPath();
      c.moveTo(xx-w,yy);
      c.quadraticCurveTo(xx,yy+1.3*s,xx+w,yy-0.4*s);
      c.stroke();
    }

    const crownX=x+lean;
    const crownY=y-106*s;

    // Folhas longas em arco, abertas como uma copa de coqueiro de praia.
    // Cada folha tem nervura central e folíolos finos que caem nas laterais.
    const fronds=[
      {a:-3.02,len:62,drop:25,dark:"#286b3d",light:"#75b94e"},
      {a:-2.62,len:70,drop:28,dark:"#347c42",light:"#91c957"},
      {a:-2.20,len:66,drop:25,dark:"#2d713d",light:"#80bd4f"},
      {a:-1.78,len:60,drop:20,dark:"#397f43",light:"#a0cf60"},
      {a:-1.34,len:66,drop:24,dark:"#2c703b",light:"#83bf50"},
      {a:-0.92,len:72,drop:29,dark:"#347a40",light:"#98c957"},
      {a:-0.51,len:68,drop:27,dark:"#286a39",light:"#79b84b"},
      {a:-0.12,len:59,drop:23,dark:"#397d40",light:"#9bc95a"}
    ];
    fronds.forEach((f,index)=>{
      const dx=Math.cos(f.a)*f.len*s;
      const dy=Math.sin(f.a)*f.len*s+f.drop*s;
      const ex=crownX+dx,ey=crownY+dy;
      const cx=crownX+dx*0.48;
      const cy=crownY+dy*0.34-10*s;
      c.lineCap="round";

      // Nervura central mais larga na base e fina na ponta.
      c.strokeStyle=f.dark;
      c.lineWidth=(3.1-index%3*0.25)*s;
      c.beginPath();c.moveTo(crownX,crownY);c.quadraticCurveTo(cx,cy,ex,ey);c.stroke();
      c.strokeStyle=f.light;
      c.lineWidth=1.15*s;
      c.beginPath();c.moveTo(crownX,crownY);c.quadraticCurveTo(cx,cy,ex,ey);c.stroke();

      // Folíolos em pares, compridos e inclinados para baixo.
      for(let j=1;j<=10;j++){
        const t=j/12;
        const bx=crownX+dx*t;
        const by=crownY+dy*t-10*s*Math.sin(t*Math.PI)*0.34;
        const taper=Math.sin(Math.PI*t);
        const length=(5+13*taper)*s;
        const side=j%2===0?1:-1;
        const nx=-Math.sin(f.a)*side;
        const ny=Math.cos(f.a)*side;
        const bend=(4+7*taper)*s;
        const tipX=bx+nx*length+Math.cos(f.a)*bend*0.38;
        const tipY=by+ny*length+bend;
        const midX=bx+nx*length*0.52+Math.cos(f.a)*bend*0.18;
        const midY=by+ny*length*0.52+bend*0.52;
        c.strokeStyle=j%3===0?f.light:f.dark;
        c.lineWidth=(1.45+0.35*taper)*s;
        c.beginPath();c.moveTo(bx,by);c.quadraticCurveTo(midX,midY,tipX,tipY);c.stroke();
      }
    });

    // Broto central e pequeno cacho de cocos dourados.
    const crown=c.createRadialGradient(crownX-2*s,crownY-3*s,1*s,crownX,crownY,9*s);
    crown.addColorStop(0,"#a9d56a");crown.addColorStop(0.6,"#477f3b");crown.addColorStop(1,"#285d35");
    c.fillStyle=crown;
    c.beginPath();c.ellipse(crownX,crownY,7*s,6*s,0,0,Math.PI*2);c.fill();

    const coconut=c.createRadialGradient(crownX-3*s,crownY+1*s,1*s,crownX,crownY+4*s,8*s);
    coconut.addColorStop(0,"#e0b86c");coconut.addColorStop(0.65,"#a9783f");coconut.addColorStop(1,"#68452d");
    c.fillStyle=coconut;
    [[-4,1],[3,0],[0,6]].forEach(([dx,dy])=>{
      c.beginPath();c.ellipse(crownX+dx*s,crownY+dy*s,3.8*s,4.7*s,0.25,0,Math.PI*2);c.fill();
    });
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

  pick(x, y) {
    const tile = this.findTile(x, y);
    if (!tile) return;
    if (this.state.fenceMode && this.state.fenceInventory > 0) {
      this.fencePreview = { ...tile, side: this.state.fenceDirection || 0 };
      this.draw();
    } else if(this.state.plotMode) {
      this.plotPreview={col:tile.col,row:tile.row};
      this.onPlotPlace?.(tile.col,tile.row);
    } else this.onPlotClick(tile.col, tile.row);
  }
}
