// De onde vem o tempo da cidade. Cada consulta devolve { hours, temperature }, com `hours` em
// pares [hora do relógio, { rain, clouds, storm }]: de 0 a 1 e, em `storm`, se troveja. Nenhuma guarda nada.
const TIMEOUT_MS = 6000;
const HOUR = 3600;
/** Até esta distância o aeroporto vê o mesmo céu, em km, e por quanto tempo isso vale. */
const NEAR_KM = 40, OBSERVED_SECONDS = 90 * 60;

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
  return { rain, clouds: code >= 45 ? 1 : cloudsFrom(cover), storm: code >= 95 };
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
    return [hourOf(Date.parse(time) / 1000), { rain, clouds: rain || symbol === "fog" ? 1 : cloudsFrom(data.instant.details.cloud_area_fraction), storm: /thunder/.test(symbol) }];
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
  return near ? { sky: { rain: near.rain, clouds: near.rain || near.fog ? 1 : cloudsFrom(near.cover), storm: !!near.storm }, at: near.at, temperature: near.temp } : null;
}

/**
 * Junta tudo. Quem olha para o céu vale mais que a previsão, até a próxima consulta.
 * Devolve { hours, temperature, source, at }; `source`: "airport" ou "forecast". Dá erro se ninguém responder.
 */
export async function askWeather(place, refreshSeconds) {
  const now = Date.now() / 1000;
  const [forecast, seen] = await Promise.all([
    openMeteo(place, now).catch(error => {
      console.warn("Open-Meteo não respondeu; tentando a MET Norway.", error);
      return metNorway(place).catch(() => null);
    }),
    airport(place, now).catch(() => null)
  ]);
  if (!forecast && !seen) throw new Error("clima: nenhum serviço respondeu");
  const hours = new Map(forecast?.hours);
  if (seen) for (const second of [now, now + refreshSeconds]) hours.set(hourOf(second), seen.sky);
  return {
    hours: [...hours], temperature: seen?.temperature ?? forecast?.temperature,
    source: seen ? "airport" : "forecast", at: Math.round((seen?.at ?? now) * 1000)
  };
}
