// Clima da cidade de quem joga, só quando a pessoa pede. A posição é arredondada para cerca
// de 10 km antes de sair do aparelho e vai apenas para o serviço de clima. Ela fica guardada
// neste aparelho, separada do progresso da fazenda.
// Os serviços consultados ficam em src/systems/weatherSources.js.
import { askWeather } from "./weatherSources.js";

const KEY = "mini-fazenda-clima-v1";
const FORMAT = 2; // muda quando o que está guardado precisa ser buscado de novo
const REFRESH_MS = 30 * 60 * 1000;
const RETRY_MS = 2 * 60 * 1000;
const KEEP_HOURS = 72;
const HOUR = 3600;

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === "object") return saved.format === FORMAT ? saved : { ...saved, format: FORMAT, fetchedAt: 0 };
  } catch { /* guardado ilegível: começa de novo */ }
  return { format: FORMAT };
}

/** onChange(real): recebe { place, hours } quando há notícia, ou null ao desligar. */
export function createLocalWeather(onChange) {
  // { asked, place: {lat, lon}, hours: [[hora, {rain, clouds}]], fetchedAt, temperature, source, at }
  let saved = read(), triedAt = 0, loading = null;
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* sem espaço: vale só agora */ } };
  const announce = () => onChange(saved.place ? { place: saved.place, hours: new Map(saved.hours || []) } : null);

  async function download() {
    const { place } = saved;
    triedAt = Date.now();
    try {
      const { hours, ...news } = await askWeather(place, REFRESH_MS / 1000);
      // A pessoa pode ter desligado ou mudado de cidade durante a espera.
      if (saved.place !== place) return false;
      // Nem todo serviço conta o passado: o que já se sabia dos últimos dias continua valendo.
      const oldest = Math.floor(Date.now() / 1000 / HOUR) - KEEP_HOURS;
      const known = new Map([...(saved.hours || []).filter(([hour]) => hour >= oldest), ...hours]);
      Object.assign(saved, news, { hours: [...known], fetchedAt: Date.now() });
      store();
      announce();
      return true;
    } catch (error) {
      console.warn("Não foi possível consultar o clima; valem a última previsão e o tempo do jogo.", error);
      return false;
    }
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
    get temperature() { return saved.fetchedAt > Date.now() - 2 * REFRESH_MS && Number.isFinite(saved.temperature) ? Math.round(saved.temperature) : null; },
    /** Posição aproximada guardada, ou null. */
    get place() { return saved.place || null; },
    /** De onde veio e de quando é a última notícia: { source, at }. */
    get news() { return saved.fetchedAt ? { source: saved.source, at: saved.at } : null; },
    markAsked() { saved.asked = true; store(); },
    /** Pede a posição ao aparelho. Devolve "ok", "denied", "unavailable" ou "offline". */
    async turnOn() {
      let coords;
      try { ({ coords } = await locate()); }
      catch (error) { return error?.code === 1 ? "denied" : "unavailable"; }
      const round = value => Math.round(value * 10) / 10;
      saved = { format: FORMAT, asked: true, place: { lat: round(coords.latitude), lon: round(coords.longitude) } };
      store();
      announce();
      return await download() ? "ok" : "offline";
    },
    turnOff() { saved = { format: FORMAT, asked: true }; store(); announce(); }
  };
}
