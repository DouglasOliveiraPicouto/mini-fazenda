// Cenário da fazenda: céu, morros, campo, terreno, árvores e lagoa.
//
// Tudo é desenhado em "unidades de cenário": a origem (0,0) é a ponta de trás
// do terreno e uma célula mede 76×38. Assim a composição é a mesma em qualquer
// tela, e a câmera só precisa mover e ampliar o conjunto.

const TAU = Math.PI * 2;

/** Altura da linha do horizonte acima da ponta de trás do terreno. */
export const HORIZON = 120;

// Números pseudoaleatórios fixos: o campo nasce igual em todos os aparelhos.
function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ellipse(c, x, y, rx, ry, color, angle = 0) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, TAU);
  c.fill();
}

function groundShadow(c, x, y, rx, ry, strength = 0.3) {
  c.save();
  c.translate(x, y);
  c.scale(1, ry / rx);
  const shadow = c.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
  shadow.addColorStop(0, `rgba(31,62,30,${strength})`);
  shadow.addColorStop(0.6, `rgba(31,62,30,${strength * 0.55})`);
  shadow.addColorStop(1, "rgba(31,62,30,0)");
  c.fillStyle = shadow;
  c.beginPath();
  c.arc(0, 0, rx, 0, TAU);
  c.fill();
  c.restore();
}

// ---------------------------------------------------------------- Céu

export function drawSky(c, view) {
  const sky = c.createLinearGradient(0, -HORIZON - 330, 0, -HORIZON + 10);
  sky.addColorStop(0, "#58b4e6");
  sky.addColorStop(0.5, "#93d3f0");
  sky.addColorStop(0.82, "#cfeef3");
  sky.addColorStop(1, "#fdf3d3");
  c.fillStyle = sky;
  c.fillRect(view.left, view.top, view.right - view.left, view.bottom - view.top);
}

export function drawSun(c, x, y) {
  const glow = c.createRadialGradient(x, y, 8, x, y, 120);
  glow.addColorStop(0, "rgba(255,246,196,.95)");
  glow.addColorStop(0.2, "rgba(255,240,176,.5)");
  glow.addColorStop(0.55, "rgba(255,240,186,.16)");
  glow.addColorStop(1, "rgba(255,240,190,0)");
  ellipse(c, x, y, 120, 120, glow);
  const disk = c.createRadialGradient(x - 5, y - 6, 2, x, y, 21);
  disk.addColorStop(0, "#fffdf0");
  disk.addColorStop(0.7, "#ffeea6");
  disk.addColorStop(1, "#ffdc78");
  ellipse(c, x, y, 20, 20, disk);
}

export function drawCloud(c, x, y, size = 1) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  const puffs = () => {
    c.beginPath();
    c.roundRect(-50, -13, 104, 20, 10);
    for (const [dx, dy, r] of [[-28, -13, 16], [-5, -24, 22], [22, -16, 17]]) {
      c.moveTo(dx + r, dy);
      c.arc(dx, dy, r, 0, TAU);
    }
    c.fill();
  };
  const body = c.createLinearGradient(0, -46, 0, 8);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.6, "#fbfeff");
  body.addColorStop(1, "#d3e9f4");
  c.fillStyle = body;
  puffs();
  c.restore();
}

// ---------------------------------------------------------------- Morros

function ridge(c, view, color, height) {
  const step = 14;
  const start = Math.floor(view.left / step) * step;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(start, -HORIZON + 40);
  for (let x = start; x <= view.right + step; x += step) c.lineTo(x, -HORIZON - height(x));
  c.lineTo(view.right + step, -HORIZON + 40);
  c.closePath();
  c.fill();
}

const farHills = x => 52 + 17 * Math.sin(x / 118 + 0.6) + 9 * Math.sin(x / 47 + 2);
const middleHills = x => 27 + 13 * Math.sin(x / 142 + 3.6) + 5 * Math.sin(x / 61);
const nearHills = x => 9 + 8 * Math.sin(x / 173 + 1.1) + 3 * Math.sin(x / 71 + 2);

function verticalGradient(c, top, bottom, ...colors) {
  const gradient = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

/** Percorre só os itens repetidos que aparecem na tela. */
function repeat(view, spacing, margin, draw) {
  const first = Math.floor((view.left - margin) / spacing);
  const last = Math.ceil((view.right + margin) / spacing);
  for (let i = first; i <= last; i++) draw(i * spacing, seeded(i * 7919 + spacing * 31));
}

function drawHills(c, view) {
  ridge(c, view, verticalGradient(c, -HORIZON - 80, -HORIZON, "#8fc3cf", "#b9dccb"), farHills);
  ridge(c, view, verticalGradient(c, -HORIZON - 46, -HORIZON + 10, "#9fce8c", "#b5d98c"), middleHills);

  // Bosques distantes acompanhando a encosta do meio.
  repeat(view, 23, 20, (x, random) => {
    if (random() < 0.42) return;
    const px = x + random() * 16, py = -HORIZON - middleHills(px) + 3 + random() * 8;
    const r = 4.5 + random() * 3.5;
    ellipse(c, px, py - r * 0.6, r, r, "#76ad70");
    ellipse(c, px + r, py - r * 0.35, r * 0.75, r * 0.75, "#6ca467");
    ellipse(c, px - r * 0.25, py - r * 0.95, r * 0.5, r * 0.45, "rgba(214,238,166,.5)");
  });

  ridge(c, view, verticalGradient(c, -HORIZON - 20, -HORIZON + 30, "#a9d675", "#9ed069"), nearHills);
}

// ---------------------------------------------------------------- Campo

const FLOWER_COLORS = ["#fff8e6", "#ffd95e", "#ff9fae", "#c9a5ec"];

function drawFlower(c, x, y, size, color) {
  c.strokeStyle = "#5c9a45";
  c.lineWidth = 0.9 * size;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - 5 * size);
  c.stroke();
  c.fillStyle = color;
  c.beginPath();
  for (let petal = 0; petal < 5; petal++) {
    const a = petal * TAU / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * 1.9 * size, py = y - 6 * size + Math.sin(a) * 1.6 * size;
    c.moveTo(px + 1.5 * size, py);
    c.arc(px, py, 1.5 * size, 0, TAU);
  }
  c.fill();
  ellipse(c, x, y - 6 * size, 1.15 * size, 1.05 * size, color === "#ffd95e" ? "#c98432" : "#f2b53c");
}

function drawTuft(c, x, y, size, color) {
  c.strokeStyle = color;
  c.lineWidth = 1.3 * size;
  c.beginPath();
  for (const [dx, dy] of [[-4, -5], [-0.5, -7.5], [3.6, -5.5]]) {
    c.moveTo(x + dx * 0.25, y);
    c.quadraticCurveTo(x + dx * 0.3, y + dy * 0.6, x + dx * size, y + dy * size);
  }
  c.stroke();
}

function drawMeadow(c, view) {
  c.fillStyle = verticalGradient(c, -HORIZON + 8, 420, "#9ed069", "#8bc65b", "#74b34d");
  c.fillRect(view.left, -HORIZON + 14, view.right - view.left, Math.max(0, view.bottom + HORIZON));

  const cell = 92;
  const firstRow = Math.max(0, Math.floor((view.top + HORIZON) / cell) - 1);
  const lastRow = Math.ceil((view.bottom + HORIZON) / cell);
  const cells = draw => {
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = Math.floor(view.left / cell) - 1; col <= Math.ceil(view.right / cell); col++) {
        draw(col * cell, -HORIZON + 26 + row * cell, seeded(col * 73856093 ^ row * 19349663));
      }
    }
  };

  // Manchas largas de luz e sombra quebram o verde chapado.
  cells((x, y, random) => {
    const px = x + random() * cell, py = y + 14 + random() * cell;
    const rx = 58 + random() * 50, light = random() > 0.45;
    c.save();
    c.translate(px, py);
    c.scale(1, 0.34);
    const patch = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    patch.addColorStop(0, light ? "rgba(214,239,134,.36)" : "rgba(63,131,58,.22)");
    patch.addColorStop(1, light ? "rgba(214,239,134,0)" : "rgba(63,131,58,0)");
    ellipse(c, 0, 0, rx, rx, patch);
    c.restore();
  });

  c.lineCap = "round";
  cells((x, y, random) => {
    for (let i = 0; i < 4; i++) {
      drawTuft(c, x + random() * cell, y + random() * cell, 0.65 + random() * 0.45,
        random() > 0.5 ? "rgba(70,139,58,.6)" : "rgba(205,234,128,.8)");
    }
    if (random() > 0.6) {
      // Flores nascem em pequenos grupos da mesma cor.
      const color = FLOWER_COLORS[Math.floor(random() * FLOWER_COLORS.length)];
      const px = x + random() * cell, py = y + random() * cell;
      for (let i = 0; i < 4; i++) {
        drawFlower(c, px + (random() - 0.5) * 30, py + (random() - 0.5) * 15, 0.65 + random() * 0.3, color);
      }
    }
  });
}

// ---------------------------------------------------------------- Terreno

const LAND_DEPTH = 9;

/** Losango do terreno, com `grow` unidades de folga para fora e `drop` a mais na frente. */
function landCorners(cols, rows, grow = 0, drop = 0) {
  const at = (col, row) => [(col - row) * 38, (col + row) * 19];
  const [bottomX, bottomY] = at(cols, rows), [rightX, rightY] = at(cols, 0), [leftX, leftY] = at(0, rows);
  return [[0, -grow], [rightX + grow * 2, rightY + drop / 2], [bottomX, bottomY + grow + drop], [leftX - grow * 2, leftY + drop / 2]];
}

function roundedPolygon(c, points, radius) {
  const last = points[points.length - 1];
  c.beginPath();
  c.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2);
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length];
    c.arcTo(point[0], point[1], (point[0] + next[0]) / 2, (point[1] + next[1]) / 2, radius);
  });
  c.closePath();
}

function drawLand(c, cols, rows) {
  const [, , front] = landCorners(cols, rows);

  // Caminho de terra que chega pela frente da fazenda.
  const lane = () => {
    c.beginPath();
    c.moveTo(front[0], front[1] + 4);
    c.bezierCurveTo(front[0] + 6, front[1] + 60, front[0] - 70, front[1] + 90, front[0] - 60, front[1] + 170);
    c.bezierCurveTo(front[0] - 50, front[1] + 260, front[0] + 60, front[1] + 320, front[0] + 40, front[1] + 1400);
    c.stroke();
  };
  c.lineCap = "round";
  c.strokeStyle = "rgba(74,126,50,.4)";
  c.lineWidth = 42;
  lane();
  roundedPolygon(c, landCorners(cols, rows, 18, LAND_DEPTH), 26);
  c.fillStyle = "rgba(74,126,50,.4)";
  c.fill();

  c.strokeStyle = "#e2c48c";
  c.lineWidth = 35;
  lane();
  roundedPolygon(c, landCorners(cols, rows, 15, LAND_DEPTH), 24);
  c.fillStyle = "#e2c48c";
  c.fill();
  c.strokeStyle = "#ecd5a4";
  c.lineWidth = 17;
  lane();

  // Pedrinhas soltas no caminho, sempre nos mesmos lugares.
  const random = seeded(cols * 97 + rows);
  const ring = landCorners(cols, rows, 9, LAND_DEPTH);
  ring.forEach((from, side) => {
    const to = ring[(side + 1) % 4];
    const count = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / 24);
    for (let i = 0; i < count; i++) {
      const t = (i + random()) / count;
      ellipse(c, from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + (random() - 0.5) * 6,
        1.2 + random() * 1.5, 0.8 + random() * 0.8, random() > 0.5 ? "#c9a670" : "#f5e6c2");
    }
  });

  // O terreno é um degrau de grama lisa com a terra aparecendo na frente.
  const slab = landCorners(cols, rows, 1.5), [back, right, bottom, left] = slab;
  const wall = (from, to, top, base) => {
    c.beginPath();
    c.moveTo(from[0], from[1]);
    c.lineTo(to[0], to[1]);
    c.lineTo(to[0], to[1] + LAND_DEPTH);
    c.lineTo(from[0], from[1] + LAND_DEPTH);
    c.closePath();
    c.fillStyle = base;
    c.fill();
    c.strokeStyle = top;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(from[0], from[1] + 1);
    c.lineTo(to[0], to[1] + 1);
    c.stroke();
  };
  wall(left, bottom, "#5f9f3e", "#a8733f");
  wall(right, bottom, "#528f38", "#8b5c33");
  c.beginPath();
  slab.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y));
  c.closePath();
  c.fillStyle = "#8bcb5e";
  c.fill();
  // Filete de luz nas bordas de trás.
  c.strokeStyle = "#b9e57e";
  c.lineWidth = 2;
  c.lineJoin = "round";
  c.beginPath();
  c.moveTo(left[0], left[1]);
  c.lineTo(back[0], back[1]);
  c.lineTo(right[0], right[1]);
  c.stroke();

  // Flores dos dois lados da entrada.
  drawBush(c, front[0] - 52, front[1] + 22, 0, 0.95);
  drawBush(c, front[0] + 50, front[1] + 22, 2, 0.95);
}

/** Tudo o que não se mexe atrás dos objetos: morros, campo e terreno. */
export function drawLandscape(c, view, cols, rows) {
  drawHills(c, view);
  drawMeadow(c, view);
  drawLand(c, cols, rows);
}

// ---------------------------------------------------------------- Vegetação

const LEAVES = [
  { dark: "#3c8440", mid: "#58a548", light: "#8fd05d", shine: "#c3ec83" },
  { dark: "#43893a", mid: "#69b043", light: "#a1d859", shine: "#d3f08a" },
  { dark: "#2f7a49", mid: "#489a51", light: "#7cc466", shine: "#b2e48a" }
];
const BUSH_FLOWERS = ["#ffd95e", "#fff8e6", "#ff9fae"];
const pick = (list, variant) => list[Math.abs(variant) % list.length];

export function drawBush(c, x, y, variant = 0, size = 1) {
  const leaf = pick(LEAVES, variant);
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  groundShadow(c, 0, 1, 18, 5);
  for (const [dx, dy, r] of [[-8, -5, 7], [8, -5, 6.5], [0, -8, 8.5]]) ellipse(c, dx, dy, r, r * 0.9, leaf.dark);
  for (const [dx, dy, r] of [[-8.5, -6.5, 5.6], [7.6, -6.4, 5.2], [-0.6, -10, 6.8]]) ellipse(c, dx, dy, r, r * 0.85, leaf.mid);
  for (const [dx, dy, r] of [[-9.6, -8.4, 3], [6.4, -8.2, 2.8], [-2.2, -12.2, 3.8]]) ellipse(c, dx, dy, r, r * 0.75, leaf.light);
  const flower = pick(BUSH_FLOWERS, variant);
  for (const [dx, dy] of [[-10, -3.5], [-3, -6], [4, -11], [10, -5]]) {
    ellipse(c, dx, dy, 1.9, 1.8, flower);
    ellipse(c, dx, dy, 0.7, 0.7, "#e09a35");
  }
  c.restore();
}

function drawLeafyTree(c, variant) {
  const leaf = pick(LEAVES, variant);
  groundShadow(c, 5, 1, 38, 10, 0.34);

  const trunk = c.createLinearGradient(-8, 0, 9, 0);
  trunk.addColorStop(0, "#a8713f");
  trunk.addColorStop(0.45, "#8e5a32");
  trunk.addColorStop(1, "#66401f");
  c.fillStyle = trunk;
  c.beginPath();
  c.moveTo(-11, 2);
  c.quadraticCurveTo(-5, -5, -5, -24);
  c.lineTo(-13, -46);
  c.lineTo(-8, -48);
  c.lineTo(0, -34);
  c.lineTo(9, -48);
  c.lineTo(14, -45);
  c.lineTo(6, -24);
  c.quadraticCurveTo(6, -5, 12, 2);
  c.quadraticCurveTo(0, 5, -11, 2);
  c.fill();

  // Copa em três camadas cheias: sombra embaixo, cor no meio, luz no alto.
  const layer = (color, blobs) => {
    c.fillStyle = color;
    c.beginPath();
    for (const [x, y, r] of blobs) {
      c.moveTo(x + r, y);
      c.arc(x, y, r, 0, TAU);
    }
    c.fill();
  };
  layer(leaf.dark, [[-25, -56, 17], [25, -55, 17], [0, -50, 18], [-19, -76, 19], [20, -76, 19], [1, -86, 21], [0, -68, 24]]);
  layer(leaf.mid, [[-27, -60, 13], [22, -60, 13.5], [-3, -56, 14], [-20, -79, 16], [16, -80, 16], [-2, -90, 17], [-3, -72, 19]]);
  layer(leaf.light, [[-22, -84, 11], [-6, -94, 13], [9, -86, 10], [-10, -82, 11], [-28, -65, 7.5], [-20, -63, 6], [13, -66, 7.5], [20, -64, 6]]);
  // Pinceladas de sol nas folhas do alto.
  c.strokeStyle = leaf.shine;
  c.lineWidth = 2.6;
  c.lineCap = "round";
  c.beginPath();
  for (const [x, y] of [[-26, -89], [-17, -84], [-13, -100], [-4, -95], [5, -91], [-30, -68], [12, -69]]) {
    c.moveTo(x - 2.5, y + 1);
    c.quadraticCurveTo(x, y - 1.8, x + 3, y);
  }
  c.stroke();
}

/** Folha arqueada; `serrated` recorta a borda como em um coqueiro. */
function drawFrond(c, { x, y, tipX, tipY, lift, width, color, light, serrated }) {
  const controlX = x + (tipX - x) * 0.5, controlY = Math.min(y, tipY) - lift;
  const point = t => [
    (1 - t) ** 2 * x + 2 * (1 - t) * t * controlX + t * t * tipX,
    (1 - t) ** 2 * y + 2 * (1 - t) * t * controlY + t * t * tipY
  ];
  const steps = 9, over = [], under = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, [px, py] = point(t);
    const half = width * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)) ** 0.7;
    over.push([px, py - half * 0.45]);
    under.push([px, py + half]);
  }
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x, y);
  over.forEach(([px, py]) => c.lineTo(px, py));
  c.lineTo(tipX, tipY + width * 0.4);
  for (let i = steps; i > 0; i--) {
    c.lineTo(under[i][0], under[i][1]);
    if (serrated) {
      const [mx, my] = point((i - 0.5) / steps);
      c.lineTo(mx, my + width * 0.25);
    }
  }
  c.closePath();
  c.fill();
  c.strokeStyle = light;
  c.lineWidth = 2;
  c.lineCap = "round";
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(controlX, controlY, tipX, tipY);
  c.stroke();
}

function drawPalm(c, variant) {
  const lean = [-9, 8, 13][Math.abs(variant) % 3];
  groundShadow(c, 4, 1, 32, 8, 0.32);

  const trunk = c.createLinearGradient(-7, 0, 9, 0);
  trunk.addColorStop(0, "#d3a262");
  trunk.addColorStop(0.5, "#b27f47");
  trunk.addColorStop(1, "#83572f");
  c.fillStyle = trunk;
  c.beginPath();
  c.moveTo(-9, 2);
  c.bezierCurveTo(-4, -30, lean - 11, -70, lean - 4, -108);
  c.lineTo(lean + 5, -108);
  c.bezierCurveTo(lean - 1, -70, 6, -30, 9, 2);
  c.quadraticCurveTo(0, 5, -9, 2);
  c.fill();
  c.strokeStyle = "rgba(92,58,28,.42)";
  c.lineWidth = 1.5;
  for (let i = 1; i < 10; i++) {
    const t = i / 10, cy = -108 * t;
    const cx = 3 * (1 - t) * t * t * (lean - 6) + t ** 3 * lean;
    c.beginPath();
    c.moveTo(cx - 6 + t * 2, cy);
    c.quadraticCurveTo(cx, cy + 3.5, cx + 6 - t * 2, cy);
    c.stroke();
  }

  const fronds = [
    [-56, -20, 20, 0], [58, -18, 20, 0], [-34, -44, 14, 0], [36, -44, 14, 0],
    [-62, 14, 34, 1], [64, 14, 34, 1], [-34, 32, 38, 2], [36, 32, 38, 2]
  ];
  const tones = [["#2f7a42", "#4f9a4c"], ["#43924a", "#83c65d"], ["#57a84c", "#a5dc68"]];
  for (const [dx, dy, lift, tone] of fronds) {
    drawFrond(c, { x: lean, y: -109, tipX: lean + dx, tipY: -109 + dy, lift, width: 11,
      color: tones[tone][0], light: tones[tone][1], serrated: true });
  }
  for (const [dx, dy] of [[-6, -101], [6, -102], [0, -97]]) {
    ellipse(c, lean + dx, dy, 5, 5.4, "#7b4d28");
    ellipse(c, lean + dx - 1.4, dy - 1.6, 1.8, 1.8, "#b98350");
  }
}

function drawBanana(c) {
  groundShadow(c, 3, 1, 34, 8, 0.32);
  const stem = c.createLinearGradient(-9, 0, 9, 0);
  stem.addColorStop(0, "#c5d67a");
  stem.addColorStop(0.5, "#9dbb58");
  stem.addColorStop(1, "#6f9440");
  c.fillStyle = stem;
  c.beginPath();
  c.moveTo(-10, 2);
  c.quadraticCurveTo(-6, -30, -5, -62);
  c.lineTo(5, -62);
  c.quadraticCurveTo(6, -30, 10, 2);
  c.quadraticCurveTo(0, 5, -10, 2);
  c.fill();
  c.strokeStyle = "rgba(86,118,45,.5)";
  c.lineWidth = 1.4;
  c.beginPath();
  c.moveTo(-3, 0);
  c.quadraticCurveTo(-1, -28, -2, -56);
  c.moveTo(4, 0);
  c.quadraticCurveTo(3, -24, 2, -44);
  c.stroke();

  const leaf = (dx, dy, lift, color, light) =>
    drawFrond(c, { x: 0, y: -61, tipX: dx, tipY: -61 + dy, lift, width: 13, color, light });
  leaf(-30, -42, 6, "#3f8f42", "#73b955");
  leaf(32, -40, 6, "#3f8f42", "#73b955");
  leaf(-58, -8, 26, "#4fa147", "#94d060");
  leaf(60, -6, 26, "#4fa147", "#94d060");

  // Cacho pendurado na frente do tronco.
  c.strokeStyle = "#7d9a45";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(2, -60);
  c.quadraticCurveTo(15, -60, 14, -46);
  c.stroke();
  c.lineCap = "round";
  for (let row = 0; row < 3; row++) {
    for (let i = -1; i <= 1; i++) {
      const bx = 14 + i * 4.6, by = -47 + row * 6.5;
      c.strokeStyle = i === 1 ? "#e5b32f" : "#ffd84d";
      c.lineWidth = 4.2;
      c.beginPath();
      c.moveTo(bx, by);
      c.quadraticCurveTo(bx + i * 3, by + 3, bx + i * 2.6, by + 7);
      c.stroke();
    }
  }
  ellipse(c, 14, -24, 3, 4.4, "#8d3f5d");

  leaf(-44, 22, 34, "#5fb14b", "#b0e06d");
  leaf(-14, 20, 16, "#6bbb50", "#bce878");
}

export function drawTree(c, x, y, size, variant, type) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  if (type === "palm") drawPalm(c, variant);
  else if (type === "banana") drawBanana(c);
  else drawLeafyTree(c, variant);
  c.restore();
}

// ---------------------------------------------------------------- Lagoa

const POND_SHAPE = [
  [-66, -4], [-54, -21], [-26, -26], [2, -31], [34, -27], [62, -15],
  [68, 5], [48, 22], [16, 25], [-14, 30], [-48, 22]
];

function pondPath(c, grow) {
  const points = POND_SHAPE.map(([x, y]) => {
    const length = Math.hypot(x, y * 2);
    return [x + x / length * grow, y + y * 2 / length * grow * 0.55];
  });
  const middle = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath();
  c.moveTo(...middle(points[points.length - 1], points[0]));
  points.forEach((point, i) => c.quadraticCurveTo(...point, ...middle(point, points[(i + 1) % points.length])));
  c.closePath();
}

export function drawPond(c) {
  pondPath(c, 19);
  c.fillStyle = "rgba(58,117,49,.45)";
  c.fill();
  pondPath(c, 14);
  c.fillStyle = "#e6cb93";
  c.fill();
  pondPath(c, 6);
  c.fillStyle = "#c9a368";
  c.fill();

  // O barranco escuro atrás e a água um pouco abaixo dão profundidade.
  pondPath(c, 1);
  c.fillStyle = "#2f7f95";
  c.fill();
  c.save();
  pondPath(c, 1);
  c.clip();
  c.translate(0, 4);
  pondPath(c, 1);
  c.fillStyle = verticalGradient(c, -30, 30, "#5cc3d6", "#46b1cd", "#2f94b8");
  c.fill();
  const shine = c.createRadialGradient(-20, -10, 2, -20, -10, 46);
  shine.addColorStop(0, "rgba(215,250,248,.6)");
  shine.addColorStop(1, "rgba(215,250,248,0)");
  c.fillStyle = shine;
  c.fillRect(-90, -45, 180, 90);
  c.restore();

  for (const [x, y, r] of [[-37, 13, 7], [-25, 18, 5], [39, 9, 6.5]]) {
    c.fillStyle = "rgba(20,84,103,.3)";
    c.beginPath();
    c.ellipse(x + 1, y + 1.8, r, r * 0.55, 0, 0, TAU);
    c.fill();
    c.fillStyle = "#63b355";
    c.beginPath();
    c.moveTo(x, y);
    c.ellipse(x, y, r, r * 0.55, 0, 0.3, TAU - 0.35);
    c.closePath();
    c.fill();
  }
  ellipse(c, -37, 11, 3.4, 2.2, "#ff9fc0");
  ellipse(c, -37, 9.8, 2, 1.8, "#ffd3e0");

  for (const [x, y, r, tone] of [[-76, 5, 6.5, 0], [-69, 13, 4.5, 1], [-20, 37, 5.5, 1], [-10, 39, 4, 0], [72, 11, 6.5, 0],
    [63, 21, 5, 1], [47, -29, 5, 0], [-46, -28, 4.5, 1]]) {
    ellipse(c, x + 1, y + 2, r * 1.1, r * 0.6, "rgba(60,62,36,.25)");
    ellipse(c, x, y, r, r * 0.72, tone ? "#a3a394" : "#b7b6a7");
    ellipse(c, x - r * 0.25, y - r * 0.25, r * 0.55, r * 0.32, "#dcdccf");
  }

  // Taboas na margem de trás.
  c.lineCap = "round";
  for (const [x, y, height, bend] of [[-62, -17, 27, -4], [-56, -20, 34, 0], [-50, -21, 25, 4], [56, -21, 30, -1], [63, -16, 24, 4]]) {
    c.strokeStyle = "#4f9647";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x, y - height * 0.6, x + bend, y - height);
    c.stroke();
    c.strokeStyle = "#8a5730";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(x + bend, y - height + 1);
    c.lineTo(x + bend, y - height + 8);
    c.stroke();
  }
  drawBush(c, -80, -7, 0, 0.75);
  drawBush(c, 80, 0, 1, 0.7);
}

/** Reflexos que deslizam devagar sobre a água. */
export function drawPondRipples(c, time) {
  c.lineCap = "round";
  c.lineWidth = 1.8;
  [[-30, -9], [16, -13], [22, 4], [-8, 14]].forEach(([x, y], i) => {
    const phase = time / 1700 + i * 1.6;
    c.strokeStyle = `rgba(240,255,253,${(0.42 + 0.26 * Math.sin(phase)).toFixed(3)})`;
    const px = x + Math.sin(phase * 0.6) * 4, half = 8 + Math.sin(phase) * 2.5;
    c.beginPath();
    c.moveTo(px - half, y);
    c.quadraticCurveTo(px, y - 2.6, px + half, y);
    c.stroke();
  });
}
