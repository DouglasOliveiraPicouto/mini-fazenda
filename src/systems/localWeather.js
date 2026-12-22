// Clima da cidade de quem joga, só quando a pessoa pede. A posição é arredondada para cerca
// de 10 km antes de sair do aparelho e vai apenas para o serviço de clima. Ela fica guardada
// neste aparelho, separada do progresso da fazenda.
// Dados: Open-Meteo (https://open-meteo.com), CC BY 4.0, grátis para uso não comercial.
const KEY = "mini-fazenda-clima-v1";
const REFRESH_MS = 30 * 60 * 1000;
const RETRY_MS = 2 * 60 * 1000;
const TIMEOUT_MS = 6000;
const HOUR = 3600;

/** Código de tempo da OMM: garoa, chuva, neve, pancadas e trovoada. */
const isWet = code => code >= 51;
const LIGHT_RAIN = [51, 53, 56, 61, 66, 71, 80, 85];
function describe(code, cover) {
  const rain = isWet(code) ? (LIGHT_RAIN.includes(code) ? 0.55 : 1) : 0;
  // 45 e 48 são nevoeiro. Até um terço do céu com nuvens ainda parece um dia limpo.
  const clouds = code >= 45 ? 1 : Math.max(0, Math.min(1, (cover - 30) / 60));
  return { rain, clouds };
}

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === "object") return saved;
  } catch { /* guardado ilegível: começa de novo */ }
  return {};
}

/** onChange(real): recebe { place, hours } quando há notícia, ou null ao desligar. */
export function createLocalWeather(onChange) {
  // { asked, place: {lat, lon}, hours: [[hora, {rain, clouds}]], fetchedAt, temperature }
  let saved = read(), triedAt = 0, loading = null;
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* sem espaço: vale só agora */ } };
  const announce = () => onChange(saved.place ? { place: saved.place, hours: new Map(saved.hours || []) } : null);

  async function download() {
    const { place } = saved;
    triedAt = Date.now();
    const query = new URLSearchParams({
      latitude: place.lat, longitude: place.lon, current: "weather_code,cloud_cover,temperature_2m",
      hourly: "weather_code,cloud_cover", past_days: 3, forecast_days: 3, timeformat: "unixtime"
    });
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, { signal: abort.signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!response.ok) throw new Error(`clima: ${response.status}`);
      const { current, hourly } = await response.json();
      const hours = hourly.time.map((time, i) => [Math.floor(time / HOUR), describe(hourly.weather_code[i], hourly.cloud_cover[i])]);
      // O que se observa agora vale mais que a previsão desta hora.
      const now = hours.find(([hour]) => hour === Math.floor(Date.now() / 1000 / HOUR));
      if (now) now[1] = describe(current.weather_code, current.cloud_cover);
      // A pessoa pode ter desligado ou mudado de cidade durante a espera.
      if (saved.place !== place) return false;
      Object.assign(saved, { hours, fetchedAt: Date.now(), temperature: Math.round(current.temperature_2m) });
      store();
      announce();
      return true;
    } catch (error) {
      console.warn("Não foi possível consultar o clima; valem a última previsão e o tempo do jogo.", error);
      return false;
    } finally { clearTimeout(timer); }
  }

  /** Busca notícias se as guardadas estiverem velhas. */
  function refresh() {
    if (!saved.place || loading || Date.now() - (saved.fetchedAt || 0) < REFRESH_MS || Date.now() - triedAt < RETRY_MS) return loading;
    loading = download().finally(() => { loading = null; });
    return loading;
  }

  const locate = () => new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject({ code: 2 });
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, maximumAge: 60 * 60 * 1000, timeout: 20000 });
  });

  announce();
  return {
    refresh,
    get on() { return !!saved.place; },
    get asked() { return !!saved.asked; },
    /** Há notícia para agora? Sem ela, vale o tempo do jogo. */
    get known() { return !!saved.place && (saved.hours || []).some(([hour]) => hour === Math.floor(Date.now() / 1000 / HOUR)); },
    get temperature() { return saved.fetchedAt > Date.now() - 2 * REFRESH_MS ? saved.temperature : null; },
    markAsked() { saved.asked = true; store(); },
    /** Pede a posição ao aparelho. Devolve "ok", "denied", "unavailable" ou "offline". */
    async turnOn() {
      let coords;
      try { ({ coords } = await locate()); }
      catch (error) { return error?.code === 1 ? "denied" : "unavailable"; }
      const round = value => Math.round(value * 10) / 10;
      saved = { asked: true, place: { lat: round(coords.latitude), lon: round(coords.longitude) } };
      store();
      announce();
      return await download() ? "ok" : "offline";
    },
    turnOff() { saved = { asked: true }; store(); announce(); }
  };
}
