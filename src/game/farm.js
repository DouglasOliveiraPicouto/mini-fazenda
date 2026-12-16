import { CONFIG } from "../config.js";
import { isoToScreen } from "./tiles.js";

export class FarmRenderer {
  constructor(canvas, onPlotClick) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onPlotClick = onPlotClick;
    this.state = null;
    this.renderedExpansions = null;
    this.camera = { x: 0, y: 0, zoom: 1 };
    this.pointers = new Map();
    this.gesture = null;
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
    controls?.querySelector('[data-zoom="in"]')?.addEventListener("click", () => this.zoomAt(this.width / 2, this.height * 0.73, 1.2));
    controls?.querySelector('[data-zoom="out"]')?.addEventListener("click", () => this.zoomAt(this.width / 2, this.height * 0.73, 1 / 1.2));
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
    // Mantém escala e posição fixas para a fazenda permanecer estável na tela.
    // A escala e a posição são calculadas pela altura real da faixa verde,
    // funcionando tanto no painel inicial quanto no modo expandido.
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

    // Centraliza o conjunto completo: telhados, terreno e borda inferior.
    const scaledGroundHeight = ((cols + rows - 2) / 2 + 1) * this.tileH;
    const scaledRoofHeight = buildingRoofHeight * this.scale;
    const contentHeight = scaledGroundHeight + scaledRoofHeight;
    this.origin = {
      x: this.width / 2 - (tileW / 4) * this.scale,
      y: greenTop + (greenHeight - contentHeight) / 2 + scaledRoofHeight
    };
    this.clampCamera();
    this.draw();
  }

  setState(state) {
    this.state = state;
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
    // O céu ocupa a faixa superior do canvas; a câmera só pode mostrar
    // o mundo dentro da área verde, nunca deslocá-lo para o céu.
    const greenTop = this.height * 0.46;
    const greenBottom = this.height - 8;
    const axis = (offset, min, max, viewStart, viewEnd) => {
      const low = viewStart - min * this.camera.zoom;
      const high = viewEnd - max * this.camera.zoom;
      if (low > high) {
        // O mundo é maior que a janela: permite percorrê-lo, mas mantém
        // a janela sempre coberta pelo terreno (sem revelar áreas vazias).
        return Math.max(high, Math.min(low, offset));
      }
      // O mundo é menor que a janela: mantém o mapa centralizado.
      return Math.max(low, Math.min(high, offset));
    };
    this.camera.x = axis(this.camera.x, bounds.minX, bounds.maxX, sideMargin, this.width - sideMargin);
    const greenStart = greenTop + 8;
    const yLow = greenStart - bounds.minY * this.camera.zoom;
    const yHigh = greenBottom - bounds.maxY * this.camera.zoom;
    if (yLow > yHigh) {
      // Quando a fazenda é maior que a faixa visível, nunca deixa o telhado
      // atravessar o limite do céu. Ainda permite deslocamento para baixo.
      const verticalPanRoom = (greenBottom - greenStart) * 0.35;
      this.camera.y = Math.max(yLow, Math.min(yLow + verticalPanRoom, this.camera.y));
    } else {
      this.camera.y = Math.max(yLow, Math.min(yHigh, this.camera.y));
    }
  }

  zoomAt(x, y, factor) {
    const oldZoom = this.camera.zoom;
    const newZoom = Math.max(0.65, Math.min(2.6, oldZoom * factor));
    if (Math.abs(newZoom - oldZoom) < 0.001) return;
    // Na fazenda inicial, o zoom acontece pelo centro sem deslocar o cenário.
    if (!this.canPan()) {
      x = this.width / 2;
      y = this.height * 0.73;
    }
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

  pointerDown(e) {
    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);
    const rect = this.canvas.getBoundingClientRect();
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top, startX: e.clientX, startY: e.clientY, moved: false };
    this.pointers.set(e.pointerId, point);
    if (this.pointers.size === 1) {
      this.gesture = { type: "pan", lastX: point.x, lastY: point.y, pointerId: e.pointerId };
    } else if (this.pointers.size === 2) {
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
    if (Math.hypot(e.clientX - p.startX, e.clientY - p.startY) > 5) p.moved = true;
    this.pointers.set(e.pointerId, { ...p, x, y });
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
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 1) {
      const remaining = [...this.pointers.entries()][0];
      this.gesture = { type: "pan", lastX: remaining[1].x, lastY: remaining[1].y, pointerId: remaining[0] };
      remaining[1].moved = true;
      this.pointers.set(remaining[0], remaining[1]);
    } else if (this.pointers.size === 0) {
      this.gesture = null;
      if (!p.moved) this.pick(p.x, p.y);
    }
    this.clampCamera();
    this.draw();
  }

  tileGround(col, row) {
    const p = isoToScreen(col, row, this.origin.x, this.origin.y, this.tileW, this.tileH);
    return { x: p.x, y: p.y + this.tileH / 2 };
  }

  draw() {
    if (!this.ctx || !this.state) return;
    const c = this.ctx;
    c.clearRect(0, 0, this.width, this.height);
    this.drawCloud(c, this.width * 0.18, this.height * 0.16, 0.8);
    this.drawCloud(c, this.width * 0.82, this.height * 0.12, 0.55);

    const { cols, rows, left, top } = this.gridSize();
    c.save();
    // A área jogável começa exatamente onde termina o céu. O recorte impede
    // que terreno, construções ou cercas sejam desenhados sobre a faixa azul.
    const greenTop = this.height * 0.46;
    c.beginPath();
    c.rect(0, greenTop, this.width, this.height - greenTop);
    c.clip();
    c.translate(this.camera.x, this.camera.y);
    c.scale(this.camera.zoom, this.camera.zoom);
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

        const plot = this.state.plots.find(v => v.col + left === col && v.row + top === row);
        if (plot) this.drawPlot(c, p, plot);
      }
    }

    // Casa e celeiro ficam fora da cerca, com espaço visível entre as construções.
    const entrance = isoToScreen(left, top, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const buildingY = entrance.y - 9 * this.scale;
    this.drawHouse(c, entrance.x - 105 * this.scale, buildingY);
    this.drawBarn(c, entrance.x + 105 * this.scale, buildingY);
    // A cerca delimita somente a área de cultivo, sem atravessar as construções.
    this.drawFence(c);
    this.drawDecoration(c);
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

  drawFence(c) {
    const { cols, rows } = this.gridSize();
    const s = this.scale;
    const top = isoToScreen(0, 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const rightBase = isoToScreen(cols - 1, 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const bottomBase = isoToScreen(cols - 1, rows - 1, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const leftBase = isoToScreen(0, rows - 1, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const corners = [
      { x: top.x, y: top.y },
      { x: rightBase.x + this.tileW / 2, y: rightBase.y + this.tileH / 2 },
      { x: bottomBase.x, y: bottomBase.y + this.tileH },
      { x: leftBase.x - this.tileW / 2, y: leftBase.y + this.tileH / 2 }
    ];

    c.save();
    c.lineCap = "round";
    c.lineJoin = "round";
    for (let side = 0; side < corners.length; side++) {
      const a = corners[side];
      const b = corners[(side + 1) % corners.length];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const length = Math.hypot(dx, dy);
      const posts = Math.max(2, Math.ceil(length / (this.tileW * 0.48)));
      // Sombra curta para destacar a madeira do gramado.
      c.strokeStyle = "#4d392855";
      c.lineWidth = 5 * s;
      c.beginPath();
      c.moveTo(a.x, a.y + 2 * s);
      c.lineTo(b.x, b.y + 2 * s);
      c.stroke();

      // Duas travessas de madeira em cada lado da cerca.
      for (const lift of [8, 18]) {
        c.strokeStyle = lift === 8 ? "#9a683d" : "#b7834e";
        c.lineWidth = 4 * s;
        c.beginPath();
        c.moveTo(a.x, a.y - lift * s);
        c.lineTo(b.x, b.y - lift * s);
        c.stroke();
        c.strokeStyle = "#d5a36b";
        c.lineWidth = 1 * s;
        c.beginPath();
        c.moveTo(a.x, a.y - (lift + 1) * s);
        c.lineTo(b.x, b.y - (lift + 1) * s);
        c.stroke();
      }

      // Mourões distribuídos regularmente, inclusive nos cantos.
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const x = a.x + dx * t;
        const y = a.y + dy * t;
        c.fillStyle = "#68452e";
        c.fillRect(x - 2.8 * s, y - 22 * s, 5.6 * s, 24 * s);
        c.fillStyle = "#bd8954";
        c.fillRect(x - 2.2 * s, y - 22 * s, 2.2 * s, 22 * s);
        c.fillStyle = "#d7aa70";
        c.fillRect(x - 3 * s, y - 23 * s, 6 * s, 3 * s);
      }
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

  drawDecoration(c) {
    const s = this.scale;
    c.font = `${18 * s}px serif`;
    c.textAlign = "center";
    c.fillText("🌳", this.width * 0.12, this.height * 0.64);
    c.fillText("🌳", this.width * 0.88, this.height * 0.68);
    c.fillText("🌼", this.width * 0.34, this.height * 0.83);
    c.fillText("🌷", this.width * 0.72, this.height * 0.79);
  }

  pick(x, y) {
    x = (x - this.camera.x) / this.camera.zoom;
    y = (y - this.camera.y) / this.camera.zoom;
    const { cols, rows, left, top } = this.gridSize();
    let best = null;
    let bestD = Infinity;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const p = isoToScreen(col, row, this.origin.x, this.origin.y, this.tileW, this.tileH);
        const d = ((x - p.x) / (this.tileW * 0.62)) ** 2 +
          ((y - (p.y + this.tileH * 0.5)) / (this.tileH * 0.9)) ** 2;
        if (d < bestD) {
          bestD = d;
          best = { col, row };
        }
      }
    }
    if (best && bestD < 1.15) this.onPlotClick(best.col-left, best.row-top);
  }
}
