// Clima na fazenda: escurecer, luz dos lampiões, lua e estrelas, terra molhada e chuva.
//
// A noite é uma camada só, multiplicada por cima da fazenda pronta. O terreno recebe um luar,
// para se ver bem o que há nele, e a mata em volta fica escura. Onde há um lampião a camada
// fica clara, então as cores de verdade reaparecem na luz dele. Os riscos da chuva
// são um elemento da página movido pelo CSS: não custam nenhum redesenho da fazenda.
import { cloudiness, darkness, rainLevel } from "../systems/weather.js";
import * as scenery from "./scenery.js";

const TAU = Math.PI * 2;
const LIGHT_DETAIL = 1 / 4;       // a luz é difusa: um quarto da definição basta
const EASE_SECONDS = 2.5;         // a troca em Mais, Clima, também é suave
const WET_SECONDS = 8, DRY_SECONDS = 40;
/** Cor que multiplica a fazenda: de dia, no entardecer, à noite e na chuva. */
const DAY = [255, 255, 255], DUSK = [255, 196, 158], NIGHT = [122, 142, 204], RAIN = [198, 208, 220];
/** Somada à cor da noite dentro do terreno, em camadas que se apagam aos poucos na borda. */
const MOONLIGHT = [48, 48, 36], MOON_LAYERS = 12;
const RIPPLES = 34, RIPPLE_MS = 900, FIREFLIES = 14;

const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
const css = color => `rgb(${color.map(Math.round).join()})`;
/** Número fixo de 0 a 1 para cada gota, vaga-lume ou estrela. */
const noise = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/** Mancha de luz redonda, pronta para ampliar. */
function glow(stops) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const g = canvas.getContext("2d"), light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, color]) => light.addColorStop(at, color));
  g.fillStyle = light;
  g.fillRect(0, 0, 128, 128);
  return canvas;
}

export class Sky {
  /** rainElement: elemento da página com os riscos da chuva. */
  constructor(rainElement) {
    this.rainElement = rainElement;
    this.still = !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    this.night = darkness();
    this.rain = rainLevel();
    this.clouds = cloudiness();
    this.wet = this.rain ? 1 : 0;
    this.updatedAt = null;
    this.lightMap = document.createElement("canvas");
    this.moonMap = document.createElement("canvas");
    this.paintGlows();
  }

  /** As manchas de luz prontas. De novo, se o navegador perdeu os desenhos guardados. */
  paintGlows() {
    this.stars = null;
    // Somada à cor da noite, dá o branco quente do lampião.
    this.pool = glow([[0, "rgba(134,102,40,1)"], [0.35, "rgba(134,96,26,.72)"], [0.7, "rgba(134,84,14,.24)"], [1, "rgba(134,84,0,0)"]]);
    this.halo = glow([[0, "rgba(255,226,140,.95)"], [0.12, "rgba(255,206,110,.6)"], [0.4, "rgba(255,180,80,.17)"], [1, "rgba(255,170,70,0)"]]);
    this.spark = glow([[0, "rgba(250,255,190,1)"], [0.2, "rgba(214,246,110,.7)"], [1, "rgba(170,230,80,0)"]]);
  }

  /** Acompanha o relógio. Chamado uma vez por desenho. */
  update(now = performance.now()) {
    const seconds = this.updatedAt === null ? 0 : Math.min(1, (now - this.updatedAt) / 1000);
    this.updatedAt = now;
    const toward = (from, to, time) => from + Math.max(-seconds / time, Math.min(seconds / time, to - from));
    this.night = toward(this.night, darkness(), EASE_SECONDS);
    this.rain = toward(this.rain, rainLevel(), EASE_SECONDS);
    this.clouds = toward(this.clouds, cloudiness(), EASE_SECONDS);
    this.wet = toward(this.wet, this.rain > 0.3 ? 1 : 0, this.rain > 0.3 ? WET_SECONDS : DRY_SECONDS);
    const { rainElement: element, rain } = this;
    if (!element) return;
    if (element.hidden !== !rain) element.hidden = !rain;
    if (rain) element.style.opacity = rain.toFixed(2);
  }

  /** Quanto o céu está fechado, de 0 a 1: um dia nublado é mais claro que um de chuva. */
  get grey() { return Math.max(this.rain, this.clouds * 0.7); }

  /** Cor da luz do momento. */
  ambient() {
    const { night } = this, grey = Math.max(this.rain, this.clouds * 0.45);
    const light = night < 0.5 ? mix(DAY, DUSK, night * 2) : mix(DUSK, NIGHT, night * 2 - 1);
    // De noite a chuva escurece menos, para a fazenda continuar fácil de ver.
    return light.map((value, i) => value * (1 - (1 - RAIN[i] / 255) * grey * (1 - night * 0.65)));
  }

  /** Anéis das gotas no chão. `view` e o desenho estão em unidades de cenário. */
  drawRipples(c, view, now = performance.now()) {
    if (this.rain < 0.05) return;
    const top = Math.max(view.top, -scenery.HORIZON + 40), height = view.bottom - top, width = view.right - view.left;
    if (height <= 0) return;
    c.save();
    c.strokeStyle = "#effaff";
    c.lineWidth = 1;
    for (let i = 0; i < RIPPLES * this.rain; i++) {
      const time = this.still ? i / RIPPLES : now / RIPPLE_MS + noise(i);
      const turn = Math.floor(time), age = time - turn;
      const x = view.left + noise(i * 3.7 + turn * 1.3) * width, y = top + noise(i * 5.1 + turn * 2.9) * height;
      c.globalAlpha = 0.6 * (1 - age);
      c.beginPath();
      c.ellipse(x, y, 1.5 + age * 7, 0.7 + age * 3.3, 0, 0, TAU);
      c.stroke();
    }
    c.restore();
  }

  /**
   * Escurece tudo o que já foi desenhado, menos onde há luz.
   * lights: [{ x, y, radius, power, bulbs: [{ x, y, radius }] }], em pontos da tela.
   * land(t): os quatro cantos [x, y] do luar no terreno, de t = 0 (borda de fora) a 1 (luz cheia).
   */
  drawLight(c, width, height, lights, land) {
    const { night } = this;
    if (!night && !this.grey) return;
    c.save();
    c.globalCompositeOperation = "multiply";
    if (!night) {
      c.fillStyle = css(this.ambient());
      c.fillRect(0, 0, width, height);
    } else {
      const map = this.lightMap, w = Math.ceil(width * LIGHT_DETAIL), h = Math.ceil(height * LIGHT_DETAIL);
      if (map.width !== w || map.height !== h) { map.width = w; map.height = h; }
      const g = map.getContext("2d");
      g.setTransform(w / width, 0, 0, h / height, 0, 0);
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
      g.fillStyle = css(this.ambient());
      g.fillRect(0, 0, width, height);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = night;
      g.drawImage(this.moonlight(width, height, w, h, land), 0, 0, width, height);
      for (const { x, y, radius, power = 1 } of lights) {
        g.globalAlpha = night * power;
        // O chão está deitado: a luz se espalha mais para os lados.
        g.drawImage(this.pool, x - radius, y - radius * 0.66, radius * 2, radius * 1.32);
      }
      c.drawImage(map, 0, 0, width, height);
    }
    c.restore();
    if (!night) return;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const { bulbs } of lights) {
      for (const { x, y, radius } of bulbs) {
        c.globalAlpha = night;
        c.drawImage(this.halo, x - radius, y - radius, radius * 2, radius * 2);
      }
    }
    c.restore();
  }

  /** O luar do terreno com força total. Fica à parte para acender aos poucos, sem degraus. */
  moonlight(width, height, w, h, land) {
    const map = this.moonMap;
    if (map.width !== w || map.height !== h) { map.width = w; map.height = h; }
    const g = map.getContext("2d");
    g.setTransform(w / width, 0, 0, h / height, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.fillStyle = "#000";
    g.fillRect(0, 0, width, height);
    g.globalCompositeOperation = "lighter";
    g.fillStyle = css(MOONLIGHT.map(value => value / MOON_LAYERS));
    for (let i = 0; i < MOON_LAYERS; i++) {
      g.beginPath();
      for (const [x, y] of land(i / (MOON_LAYERS - 1))) g.lineTo(x, y);
      g.fill();
    }
    return map;
  }

  /**
   * Lua e estrelas, por cima da camada da noite mas atrás dos morros e das árvores.
   * cut(g): desenha em `g` o que esconde o céu. key: muda quando a câmera muda.
   */
  drawStars(c, view, key, pixel, cut) {
    const strength = this.night * (1 - Math.max(this.rain, this.clouds * 0.9));
    const bottom = Math.min(view.bottom, -scenery.HORIZON - 10);
    if (strength < 0.02 || bottom <= view.top) return;
    const width = view.right - view.left, height = bottom - view.top, unit = pixel * view.unit;
    if (this.stars?.key !== key) {
      const canvas = this.stars?.canvas || document.createElement("canvas");
      canvas.width = Math.ceil(width * unit);
      canvas.height = Math.ceil(height * unit);
      const g = canvas.getContext("2d");
      g.scale(unit, unit);
      g.translate(-view.left, -view.top);
      scenery.drawNightSky(g, view);
      g.globalCompositeOperation = "destination-out";
      cut(g);
      this.stars = { key, canvas };
    }
    c.save();
    c.globalAlpha = strength;
    c.drawImage(this.stars.canvas, view.left, view.top, this.stars.canvas.width / unit, this.stars.canvas.height / unit);
    c.restore();
  }

  /** Vaga-lumes passeando pelo campo nas noites secas. Desenho em unidades de cenário. */
  drawFireflies(c, now = performance.now()) {
    const strength = Math.max(0, this.night * 2 - 1) * (1 - this.rain);
    if (strength < 0.02) return;
    const time = this.still ? 0 : now / 1000;
    c.save();
    c.globalCompositeOperation = "lighter";
    for (let i = 0; i < FIREFLIES; i++) {
      const blink = this.still ? 0.8 : Math.sin(time * (0.7 + noise(i) * 0.5) + i * 2.4);
      if (blink <= 0) continue;
      const x = -290 + noise(i * 2.3) * 600 + Math.sin(time * 0.31 + i * 1.7) * 26;
      const y = -40 + noise(i * 4.9) * 330 + Math.sin(time * 0.43 + i * 2.9) * 13;
      c.globalAlpha = strength * blink;
      c.drawImage(this.spark, x - 5, y - 5, 10, 10);
    }
    c.restore();
  }
}
