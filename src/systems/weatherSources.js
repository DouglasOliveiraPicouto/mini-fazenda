// De onde vem o tempo da cidade. Cada consulta devolve { hours, temperature }, com `hours` em
// pares [hora do relógio, { rain, clouds, storm, seen }]: de 0 a 1 e, em `storm`, se troveja. `seen` diz
// que a chuva daquela hora foi conferida: sem isso é só previsão. Nenhuma guarda nada.
import { measureRain } from "./rainSatellite.js";

const TIMEOUT_MS = 6000;
const HOUR = 3600;
/** Até esta distância o aeroporto vê o mesmo céu, em km, e por quanto tempo isso vale. */
const NEAR_KM = 40, OBSERVED_SECONDS = 90 * 60;
/** A chuva muda em poucos quilômetros: mais longe que isto, o satélite sabe melhor que o aeroporto. */
const RAIN_KM = 12;

const hourOf = seconds => Math.floor(seconds / HOUR);
/** Com um quinto do céu coberto já se veem nuvens; com pouco mais da metade o dia é cinza. */
const cloudsFrom = cover => Math.max(0, Math.min(1, (cover - 15) / 45));

async function getJson(url) {
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: abort.signal, credentials: "omit", referrerPolicy: "no-referrer" });
    if (!response.ok) throw new Error(`clima: ${response.status}`);
    return await response.json();
  } finally { clearTimeout(timer); }
}

/** Códigos de tempo da OMM: a partir de 51 é garoa, chuva, neve, pancada ou trovoada. */
const LIGHT_RAIN = [51, 53, 56, 61, 66, 71, 80, 85];
function fromCode(code, cover) {
  const rain = code < 51 ? 0 : LIGHT_RAIN.includes(code) ? 0.55 : 1;
  // 45 e 48 são nevoeiro.
  return { rain, clouds: code === 45 || code === 48 ? 1 : cloudsFrom(cover), storm: code >= 95 };
}

/** Open-Meteo: três dias para trás e três para a frente. */
async function openMeteo({ lat, lon }, now) {
  const query = new URLSearchParams({
    latitude: lat, longitude: lon, current: "weather_code,cloud_cover,temperature_2m",
    hourly: "weather_code,cloud_cover", past_days: 3, forecast_days: 3, timeformat: "unixtime"
  });
  const { current, hourly } = await getJson(`https://api.open-meteo.com/v1/forecast?${query}`);
  const hours = hourly.time.map((time, i) => [hourOf(time), fromCode(hourly.weather_code[i], hourly.cloud_cover[i])]);
  // O valor de agora vale mais que a previsão desta hora.
  const slot = hours.find(([hour]) => hour === hourOf(now));
  if (slot) slot[1] = fromCode(current.weather_code, current.cloud_cover);
  return { hours, temperature: current.temperature_2m };
}

/** MET Norway, a reserva: só de agora em diante. */
async function metNorway({ lat, lon }) {
  const { properties } = await getJson(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${lat}&lon=${lon}`);
  // Mais longe que uns dois dias a previsão deixa de ser de hora em hora.
  const hours = properties.timeseries.filter(({ data }) => data.next_1_hours).map(({ time, data }) => {
    const symbol = data.next_1_hours.summary.symbol_code;
    const rain = !/rain|sleet|snow/.test(symbol) ? 0 : /light/.test(symbol) ? 0.55 : 1;
    return [hourOf(Date.parse(time) / 1000), { rain, clouds: symbol === "fog" ? 1 : cloudsFrom(data.instant.details.cloud_area_fraction), storm: /thunder/.test(symbol) }];
  });
  if (!hours.length) throw new Error("clima: previsão vazia");
  return { hours, temperature: properties.timeseries[0].data.instant.details.air_temperature };
}

export function distanceKm(a, b) {
  const rad = Math.PI / 180, x = (a.lon - b.lon) * rad * Math.cos((a.lat + b.lat) / 2 * rad), y = (a.lat - b.lat) * rad;
  return Math.hypot(x, y) * 6371;
}

/** O céu visto agora no aeroporto mais próximo, ou null se não há um perto. */
async function airport(place, now) {
  const { stations } = await getJson("./api/sky");
  const near = stations.filter(({ at }) => at > now - OBSERVED_SECONDS)
    .map(station => ({ ...station, km: distanceKm(place, station) }))
    .filter(({ km }) => km <= NEAR_KM)
    .sort((a, b) => a.km - b.km || b.at - a.at)[0];
  return near ? { sky: { rain: near.rain, clouds: near.fog ? 1 : cloudsFrom(near.cover), storm: !!near.storm }, km: near.km, at: near.at, temperature: near.temp } : null;
}

/**
 * Junta tudo. O que foi visto ou medido agora vale mais que a previsão, até a próxima consulta:
 * o céu do aeroporto e a chuva do satélite. A chuva da previsão só vale se ninguém puder conferir.
 * Devolve { hours, temperature, source, at }; `source`: "airport", "satellite" ou "forecast". Dá erro se ninguém responder.
 */
export async function askWeather(place, refreshSeconds) {
  const now = Date.now() / 1000;
  const [forecast, seen, measured] = await Promise.all([
    openMeteo(place, now).catch(error => {
      console.warn("Open-Meteo não respondeu; tentando a MET Norway.", error);
      return metNorway(place).catch(() => null);
    }),
    airport(place, now).catch(() => null),
    measureRain(place, now).catch(error => { console.warn("Sem a chuva do satélite.", error); return null; })
  ]);
  if (!forecast && !seen && !measured) throw new Error("clima: nenhum serviço respondeu");
  const hours = new Map(forecast?.hours);
  const satellite = measured && !(seen?.km <= RAIN_KM) ? measured : null;
  for (const hour of new Set([hourOf(now), hourOf(now + refreshSeconds)])) {
    const expected = hours.get(hour), sky = seen?.sky || expected || { rain: 0, clouds: 0, storm: false };
    // O satélite mede a chuva, mas não o trovão: esse continua vindo de quem viu ou previu.
    hours.set(hour, { ...sky, ...(satellite && { rain: satellite.rain, storm: !!satellite.rain && !!(sky.storm || expected?.storm) }), seen: true });
  }
  return {
    hours: [...hours], temperature: seen?.temperature ?? forecast?.temperature,
    source: seen ? "airport" : satellite ? "satellite" : "forecast", at: Math.round((seen?.at ?? satellite?.at ?? now) * 1000)
  };
}
