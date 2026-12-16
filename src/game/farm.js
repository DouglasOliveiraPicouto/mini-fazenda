import { CONFIG } from "../config.js";
import { isoToScreen } from "./tiles.js";

export class FarmRenderer {
  constructor(canvas, onPlotClick) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onPlotClick = onPlotClick;
    this.state = null;
    this.renderedExpansions = null;
    this.camera = { x: 0, y: 0 };
    this.pointer = null;
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    canvas.addEventListener("pointerdown", e => this.pointerDown(e));
    canvas.addEventListener("pointermove", e => this.pointerMove(e));
    canvas.addEventListener("pointerup", e => this.pointerUp(e));
    canvas.addEventListener("pointercancel", () => { this.pointer = null; });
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
    // Mantém escala fixa; o jogador explora a propriedade arrastando o mapa.
    // A escala e a posição são calculadas pela altura real da faixa verde,
    // funcionando tanto no painel inicial quanto no modo expandido.
    const mapWidth = (cols + rows - 2) * tileW / 2 + tileW + 20;
    const groundHeight = ((cols + rows - 2) / 2 + 1) * tileH;
    const greenTop = this.height * 0.46;
    const greenHeight = this.height - greenTop;
    this.scale = Math.min(
      (this.width - 24) / mapWidth,
      (greenHeight - 20) / (groundHeight + 20),
      1
    );
    this.tileW = tileW * this.scale;
    this.tileH = tileH * this.scale;

    // Centraliza o terreno dentro da área verde disponível, sem depender
    // de um deslocamento percentual fixo que varia entre as visualizações.
    const scaledGroundHeight = ((cols + rows - 2) / 2 + 1) * this.tileH;
    this.origin = {
      x: this.width / 2 - (tileW / 4) * this.scale,
      y: greenTop + (greenHeight - scaledGroundHeight) / 2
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

  clampCamera() {
    const { cols, rows, left, top } = this.gridSize();
    const first = isoToScreen(0, 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const right = isoToScreen(cols - 1, 0, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const bottom = isoToScreen(cols - 1, rows - 1, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const last = isoToScreen(0, rows - 1, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const entrance = isoToScreen(left, top, this.origin.x, this.origin.y, this.tileW, this.tileH);
    const s = this.scale;
    const margin = 18;
    const bounds = {
      minX: Math.min(last.x - this.tileW / 2, entrance.x - 139 * s),
      maxX: Math.max(right.x + this.tileW / 2, entrance.x + 139 * s),
      minY: Math.min(first.y - 100 * s, first.y - 23 * s),
      maxY: bottom.y + this.tileH + 3 * s
    };

    const clampAxis = (value, min, max, size) => {
      const lower = margin - min;
      const upper = size - margin - max;
      if (lower > upper) return (size - min - max) / 2;
      return Math.max(lower, Math.min(upper, value));
    };
    this.camera.x = clampAxis(this.camera.x, bounds.minX, bounds.maxX, this.width);
    this.camera.y = clampAxis(this.camera.y, bounds.minY, bounds.maxY, this.height);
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
    c.translate(this.camera.x, this.camera.y);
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

  pointerDown(e) {
    this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
    this.canvas.setPointerCapture(e.pointerId);
  }

  pointerMove(e) {
    if (!this.pointer || this.pointer.id !== e.pointerId) return;
    const dx = e.clientX - this.pointer.lastX;
    const dy = e.clientY - this.pointer.lastY;
    if (Math.hypot(e.clientX - this.pointer.x, e.clientY - this.pointer.y) > 5) this.pointer.moved = true;
    if (this.pointer.moved) {
      this.camera.x += dx;
      this.camera.y += dy;
      this.pointer.lastX = e.clientX;
      this.pointer.lastY = e.clientY;
      this.resize();
    }
  }

  pointerUp(e) {
    if (!this.pointer || this.pointer.id !== e.pointerId) return;
    const pointer = this.pointer;
    this.pointer = null;
    if (!pointer.moved) {
      const r = this.canvas.getBoundingClientRect();
      this.pick(e.clientX - r.left, e.clientY - r.top);
    }
  }

  pick(x, y) {
    x -= this.camera.x;
    y -= this.camera.y;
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
