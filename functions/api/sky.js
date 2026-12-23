// O que os aeroportos do Brasil e vizinhos estão vendo no céu agora. O serviço de origem não
// aceita pedidos de páginas, então o site busca a lista inteira e guarda por alguns minutos.
// Quem escolhe o aeroporto mais próximo é o aparelho: a posição da pessoa não passa por aqui.
// Dados: METAR, NOAA Aviation Weather Center (https://aviationweather.gov), domínio público.
const SOURCE = "https://aviationweather.gov/api/data/metar?bbox=-34,-74,6,-34&format=json";
const FRESH_SECONDS = 600;
/** Parte do céu coberta, em %: o METAR conta em oitavos. */
const COVER = { FEW: 20, SCT: 45, BKN: 75, OVC: 100, OVX: 100 };

export function readStation({ lat, lon, obsTime, temp, wxString = "", clouds = [] }) {
  const weather = wxString || "";
  // VC é chuva nos arredores, RE é a que já passou.
  const falling = weather.split(" ").filter(part => !/^(VC|RE)/.test(part) && /(RA|DZ|SN|GR|PL)/.test(part));
  return {
    lat, lon, at: obsTime, temp,
    cover: Math.max(0, ...(clouds || []).map(layer => COVER[layer.cover] || 0)),
    fog: /\bFG\b/.test(weather),
    storm: falling.some(part => part.includes("TS")),
    rain: !falling.length ? 0 : falling.every(part => part.startsWith("-") || /DZ/.test(part)) ? 0.55 : 1
  };
}

export async function onRequestGet({ request, waitUntil }) {
  const cache = caches.default, key = new Request(new URL("/api/sky", request.url));
  const kept = await cache.match(key);
  if (kept) return kept;
  try {
    const response = await fetch(SOURCE, { headers: { "User-Agent": "weather-client/1.0" }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`metar: ${response.status}`);
    const stations = (await response.json()).filter(item => Number.isFinite(item.lat) && Number.isFinite(item.lon) && item.obsTime).map(readStation);
    const reply = Response.json({ stations }, { headers: { "Cache-Control": `public, max-age=${FRESH_SECONDS}` } });
    waitUntil(cache.put(key, reply.clone()));
    return reply;
  } catch (error) {
    console.error("Céu dos aeroportos:", error.message);
    return Response.json({ stations: [] }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
