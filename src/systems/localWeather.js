// Clima da cidade de quem joga, só quando a pessoa pede: ela escolhe a cidade pelo nome ou usa a
// localização, que é arredondada para cerca de 10 km antes de sair do aparelho. A posição vai
// apenas para o serviço de clima e fica guardada neste aparelho, separada do progresso da fazenda.
// Os serviços consultados ficam em src/systems/weatherSources.js.
import { askWeather } from "./weatherSources.js";

const KEY = "mini-fazenda-clima-v1";
const FORMAT = 3; // muda quando o que está guardado precisa ser buscado de novo
const REFRESH_MS = 15 * 60 * 1000;
const RETRY_MS = 2 * 60 * 1000;
const KEEP_HOURS = 72;
const HOUR = 3600;
// A chuva apressa as plantas: uma troca de cidade por dia, para ninguém sair atrás dela, com um
// tempinho para corrigir uma escolha errada.
const FIX_MS = 10 * 60 * 1000;

function read() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && typeof saved === "object") return saved.format === FORMAT ? saved : { ...saved, format: FORMAT, fetchedAt: 0 };
  } catch { /* guardado ilegível: começa de novo */ }
  return { format: FORMAT };
}

/** onChange(real): recebe { place, hours } quando há notícia, ou null ao desligar. */
export function createLocalWeather(onChange) {
  // { asked, place: {lat, lon, name?}, chosenAt, hours: [[hora, {rain, clouds, storm, seen}]], fetchedAt, temperature, source, at }
  let saved = read(), triedAt = 0, loading = null;
  let left = null; // a cidade que a pessoa acabou de desligar: dá para voltar a ela até fechar o jogo
  const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* sem espaço: vale só agora */ } };
  const announce = () => onChange(saved.place ? { place: saved.place, hours: new Map(saved.hours || []) } : null);

  async function download() {
    const { place } = saved;
    triedAt = Date.now();
    try {
      const { hours, ...news } = await askWeather(place, REFRESH_MS / 1000);
      // A pessoa pode ter desligado ou mudado de cidade durante a espera.
      if (saved.place !== place) return false;
      // Nem todo serviço conta o passado: o que já se sabia dos últimos dias continua valendo, e
      // uma hora conferida vale mais que o cálculo feito depois.
      const oldest = Math.floor(Date.now() / 1000 / HOUR) - KEEP_HOURS;
      const known = new Map((saved.hours || []).filter(([hour]) => hour >= oldest));
      for (const [hour, sky] of hours) if (sky.seen || !known.get(hour)?.seen) known.set(hour, sky);
      Object.assign(saved, news, { hours: [...known], fetchedAt: Date.now() });
      store();
      announce();
      return true;
    } catch (error) {
      console.warn("Não foi possível consultar o clima; vale o que já se sabia.", error);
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

  /** Já trocou de cidade hoje, e passou o tempo de corrigir? */
  function isLocked(now = Date.now()) {
    const since = now - saved.chosenAt;
    return since > FIX_MS && new Date(now).toDateString() === new Date(saved.chosenAt).toDateString();
  }

  /** Passa a seguir `place`. Corrigir a escolha não recomeça a contagem. Devolve "ok" ou "offline". */
  async function follow(place, chosenAt) {
    saved = { format: FORMAT, asked: true, place, chosenAt };
    left = null;
    store();
    announce();
    return await download() ? "ok" : "offline";
  }
  function choose(place) {
    const now = Date.now(), since = now - saved.chosenAt;
    return follow(place, since >= 0 && since <= FIX_MS ? saved.chosenAt : now);
  }

  announce();
  return {
    refresh,
    get on() { return !!saved.place; },
    get asked() { return !!saved.asked; },
    /** Há notícia para agora? */
    get known() { return !!saved.place && (saved.hours || []).some(([hour]) => hour === Math.floor(Date.now() / 1000 / HOUR)); },
    get temperature() { return saved.fetchedAt > Date.now() - 4 * REFRESH_MS && Number.isFinite(saved.temperature) ? Math.round(saved.temperature) : null; },
    /** A troca de cidade de hoje já foi usada? */
    get locked() { return isLocked(); },
    /** Dá para voltar à cidade que acabou de ser desligada? */
    get canResume() { return !saved.place && !!left; },
    /** Posição aproximada guardada, ou null. Tem `name` quando a cidade foi escolhida pelo nome. */
    get place() { return saved.place || null; },
    /** De onde veio e de quando é a última notícia: { source, at }. */
    get news() { return saved.fetchedAt ? { source: saved.source, at: saved.at } : null; },
    markAsked() { saved.asked = true; store(); },
    /** Pede a posição ao aparelho. Devolve "ok", "denied", "unavailable", "offline" ou "locked". */
    async turnOn() {
      if (isLocked()) return "locked";
      let coords;
      try { ({ coords } = await locate()); }
      catch (error) { return error?.code === 1 ? "denied" : "unavailable"; }
      const round = value => Math.round(value * 10) / 10;
      return choose({ lat: round(coords.latitude), lon: round(coords.longitude) });
    },
    /** Usa uma cidade de findCities (src/systems/cities.js). Devolve "ok", "offline" ou "locked". */
    async chooseCity({ name, state, lat, lon }) {
      return isLocked() ? "locked" : choose({ lat, lon, name: `${name}, ${state}` });
    },
    /** Volta à cidade que acabou de ser desligada. Não conta como troca. */
    resume() { return follow(left, saved.chosenAt); },
    turnOff() {
      left = saved.place;
      saved = { format: FORMAT, asked: true, chosenAt: saved.chosenAt };
      store();
      announce();
    }
  };
}
