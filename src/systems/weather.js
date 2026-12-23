// Dia, noite, nuvens e chuva. O sol segue a hora de verdade. A chuva é a da cidade de quem
// joga, quando a pessoa permite (src/systems/localWeather.js), ou inventada a partir do relógio.
// Este arquivo não desenha nada; o visual fica em src/game/sky.js.
import { CONFIG } from "../config.js";
import { isTree } from "../game/trees.js";
import { plotSeconds } from "./economy.js";
import { rainGolden } from "./golden.js";

const { rainGrowth, showers, stormChance } = CONFIG.weather;
const HOUR = 3600;
const RAIN_FADE = 5; // segundos para a chuva inventada engrossar e para ir parando
const RAD = Math.PI / 180;

// Escolhas de quem joga, em Mais, Clima: mudam só o que se vê, nunca as plantas nem os ataques.
// Ficam guardadas neste aparelho, fora do progresso; null segue o tempo de verdade.
const KEY = "mini-fazenda-tempo-escolhido-v1";
const forced = { night: null, rain: null }; // a chuva também pode ser "storm"
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  for (const kind of Object.keys(forced)) if (typeof saved?.[kind] === "boolean" || (kind === "rain" && saved?.rain === "storm")) forced[kind] = saved[kind];
} catch { /* guardado ilegível: segue o tempo de verdade */ }
let forcedRainEnd = 0; // quando a chuva escolhida parou: o arco-íris vale para ela também
/** kind: "night" ou "rain". value: true, false ou null; na chuva, também "storm". */
export function forceWeather(kind, value) {
  if (kind === "rain" && forced.rain && !value) forcedRainEnd = Date.now();
  forced[kind] = value;
  try { localStorage.setItem(KEY, JSON.stringify(forced)); } catch { /* vale só até fechar */ }
}
export const forcedWeather = kind => forced[kind];
/** O tempo na tela foi escolhido por quem joga? */
export const isForced = () => forced.night !== null || forced.rain !== null;

let place = null;       // { lat, lon } aproximados
let hours = new Map();  // hora do relógio -> { rain, clouds }, de 0 a 1, storm e seen
/** real: { place, hours } de localWeather.js, ou null para voltar ao tempo inventado. */
export function setRealWeather(real) {
  place = real?.place || null;
  hours = real?.hours || new Map();
}

const clamp = value => Math.max(0, Math.min(1, value));

/** Altura do sol sobre o horizonte, em graus. */
function sunHeight(now) {
  // Sem localização, o fuso do aparelho diz onde o sol está, com a latitude do meio do Brasil.
  const lat = place ? place.lat : -15, lon = place ? place.lon : -new Date(now).getTimezoneOffset() / 4;
  const day = now / 86400000 - 10957.5;
  const anomaly = (357.528 + 0.9856003 * day) * RAD;
  const path = (280.46 + 0.9856474 * day + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = 23.439 * RAD;
  const declination = Math.asin(Math.sin(tilt) * Math.sin(path));
  const ascension = Math.atan2(Math.cos(tilt) * Math.sin(path), Math.cos(path));
  const hourAngle = (280.46062 + 360.98564737 * day + lon) * RAD - ascension;
  return Math.asin(Math.sin(lat * RAD) * Math.sin(declination) + Math.cos(lat * RAD) * Math.cos(declination) * Math.cos(hourAngle)) / RAD;
}

/** De 0 (dia claro) a 1 (noite fechada), passando pelo entardecer e pelo amanhecer. */
export function darkness(now = Date.now()) {
  if (forced.night !== null) return forced.night ? 1 : 0;
  return naturalDarkness(now);
}
const naturalDarkness = now => clamp((3 - sunHeight(now)) / 10);
export const isNight = (now = Date.now()) => darkness(now) >= 0.5;
/** É noite pelo sol de verdade? É a que vale para os ataques. */
export const isNaturalNight = (now = Date.now()) => naturalDarkness(now) >= 0.5;

// Sorteio fixo: o mesmo período dá sempre o mesmo resultado, de 0 a 1.
function draw(period, salt) {
  let t = Math.imul((period | 0) ^ salt, 0x9e3779b1);
  t = Math.imul(t ^ (t >>> 15), 0x85ebca6b);
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}

/** Pancada inventada de um período, em segundos do relógio, ou null se ele fica seco. */
function shower({ every, chance, seconds }, period) {
  if (draw(period, 0x51ed27) >= chance) return null;
  const start = period * every + draw(period, 0x2f6b1d) * (every - seconds);
  return { start, end: start + seconds };
}
/** Quem segue uma cidade só vê a chuva dela: o jogo não inventa nenhuma, nem sem notícias. */
const inventedShowers = () => place ? null : showers;
/** O tempo da cidade naquela hora, só se a chuva foi conferida: a previsão sozinha não faz chover na tela. */
const seenHour = hour => { const real = hours.get(hour); return real?.seen ? real : null; };

/** Força da chuva da cidade ou do jogo, de 0 a 1, sem contar a escolhida por quem joga. */
function naturalRain(now) {
  const second = now / 1000, real = seenHour(Math.floor(second / HOUR));
  if (real?.rain) return real.rain;
  const rule = inventedShowers(), rain = rule && shower(rule, Math.floor(second / rule.every));
  return rain ? clamp(Math.min(second - rain.start, rain.end - second) / RAIN_FADE) : 0;
}
/** Força da chuva na tela, de 0 a 1. */
export const rainLevel = (now = Date.now()) => forced.rain === null ? naturalRain(now) : forced.rain ? 1 : 0;
export const isRaining = (now = Date.now()) => rainLevel(now) > 0;
/** Esta chuva faz as plantas crescerem? A escolhida por quem joga é só para ver. */
export const isWatering = (now = Date.now()) => naturalRain(now) > 0;

/** Está trovejando? Só com chuva. */
export function isStormy(now = Date.now()) {
  if (forced.rain !== null) return forced.rain === "storm";
  if (!naturalRain(now)) return false;
  const second = now / 1000, real = seenHour(Math.floor(second / HOUR));
  if (real?.rain) return !!real.storm;
  return draw(Math.floor(second / showers.every), 0x3c6ef3) < stormChance;
}
/**
 * O raio mais recente da tempestade, ou null: { id, age }, com `age` em segundos.
 * Sai do relógio, para o clarão na tela e o trovão serem do mesmo raio.
 */
const STRIKE_EVERY = 12;
export function lightning(now = Date.now()) {
  if (!isStormy(now)) return null;
  const second = now / 1000, id = Math.floor(second / STRIKE_EVERY);
  const age = second - (id + draw(id, 0x6b43a9) * 0.8) * STRIKE_EVERY;
  return age < 0 || draw(id, 0x19f2c7) > 0.8 ? null : { id, age };
}

let seenRainAt = 0; // última chuva vista com o jogo aberto, mais exata que a hora cheia
/**
 * Quando parou a última chuva de verdade, da cidade ou do jogo, nas últimas `back` horas; 0 se não houve.
 * read(hora): de onde se lê o tempo da cidade. As horas com o jogo fechado não foram conferidas, mas contam.
 */
export function lastRainEnd(now = Date.now(), back = 24, read = hour => hours.get(hour)) {
  if (naturalRain(now)) return seenRainAt = now;
  const current = Math.floor(now / 1000 / HOUR);
  let end = seenRainAt <= now ? seenRainAt : 0;
  for (let hour = current; hour >= current - back; hour--) {
    if ((hour + 1) * HOUR * 1000 <= end) break;
    const start = hour * HOUR;
    if (read(hour)?.rain) { if (hour < current) return Math.max(end, (start + HOUR) * 1000); continue; }
    const rule = inventedShowers();
    if (!rule) continue;
    for (let period = Math.floor((start + HOUR - 1) / rule.every); (period + 1) * rule.every > start; period--) {
      const rain = shower(rule, period), stop = rain && Math.min(rain.end, start + HOUR) * 1000;
      if (rain && rain.start < start + HOUR && rain.end > start && stop <= now) { end = Math.max(end, stop); break; }
    }
    if (end > start * 1000) break;
  }
  return end > now - back * HOUR * 1000 ? end : 0;
}
/** Segundos desde que parou a chuva da tela; Infinity se faz mais de uma hora, 0 se está chovendo. */
export function sinceRain(now = Date.now()) {
  if (rainLevel(now) > 0) return 0;
  const end = Math.max(forcedRainEnd, forced.rain === null ? lastRainEnd(now, 1, seenHour) : 0);
  return end ? Math.max(0, now - end) / 1000 : Infinity;
}

/** Quanto o céu está encoberto, de 0 a 1. */
export function cloudiness(now = Date.now()) {
  if (forced.rain !== null) return forced.rain ? 1 : 0;
  const hour = Math.floor(now / 1000 / HOUR);
  return seenHour(hour)?.rain ? 1 : hours.get(hour)?.clouds || 0;
}

/** Quantos segundos choveu, na cidade ou no jogo, entre dois momentos. Com o jogo fechado ninguém confere: vale o que o serviço calculou. */
export function rainBetween(from, to) {
  let total = 0;
  for (let start = from / 1000, end; start < to / 1000; start = end) {
    const hour = Math.floor(start / HOUR);
    end = Math.min(to / 1000, (hour + 1) * HOUR);
    if (hours.get(hour)?.rain) { total += end - start; continue; }
    const rule = inventedShowers();
    if (!rule) continue;
    for (let period = Math.floor(start / rule.every); period * rule.every < end; period++) {
      const rain = shower(rule, period);
      if (rain) total += Math.max(0, Math.min(end, rain.end) - Math.max(start, rain.start));
    }
  }
  return total;
}

/**
 * Rega os canteiros com a chuva que caiu desde a última vez, também com o jogo fechado.
 * Adiantar `plantedAt` basta: fase da planta, tempo que falta e colheita saem dele.
 */
export function waterPlots(state, now = Date.now()) {
  const last = state.wateredAt;
  state.wateredAt = now;
  // Fazenda de antes da chuva, ou relógio do aparelho atrasado: começa a contar daqui.
  if (!Number.isFinite(last) || last >= now) return;
  for (const plot of state.plots) {
    if (!plot.crop) continue;
    const from = Math.max(last, plot.plantedAt), ripe = plot.plantedAt + plotSeconds(plot) * 1000;
    if (from >= now || ripe <= from) continue;
    if (!plot.rained && rainBetween(from, Math.min(now, ripe)) > 0) rainGolden(state, plot);
    const gain = to => rainBetween(from, to) * (rainGrowth - 1) * 1000;
    let to = now;
    if (now + gain(now) > ripe) {
      // Ficou pronta no meio do caminho. A chuva de depois não conta: ela só apressaria a murcha.
      let early = from;
      for (to = Math.min(now, ripe); to - early > 500;) {
        const middle = (early + to) / 2;
        if (middle + gain(middle) < ripe) early = middle; else to = middle;
      }
      plot.plantedAt -= Math.max(0, Math.round(ripe - to));
    } else plot.plantedAt -= Math.round(gain(now));
  }
  // As árvores aproveitam a chuva até ficarem adultas.
  for (const item of state.items) {
    if (isTree(item) && item.since > last) item.since -= Math.round(rainBetween(last, Math.min(now, item.since)) * (rainGrowth - 1) * 1000);
  }
}
