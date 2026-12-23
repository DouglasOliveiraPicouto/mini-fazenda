// A chuva medida agora pelo satélite GOES-19, para saber se chove mesmo na cidade. A cada 10
// minutos a NOAA publica um mapa das Américas com quantos milímetros por hora caem em cada
// quadrado de 2 km. O arquivo tem quase 2 MB, então só se baixam os pedaços que interessam.
// Dados: Enterprise Rain Rate, NOAA (https://registry.opendata.aws/noaa-enterprise-rainrate/), domínio público.
const BUCKET = "https://noaa-enterprise-rainrate-pds.s3.amazonaws.com/";
const FOLDER = "G19/ABI-L2-FLDK-RRQPE-AWIPS/";
const TIMEOUT_MS = 6000;
/** Uma imagem mais velha que isto não diz mais se está chovendo. A varredura leva quase 10 minutos. */
const FRESH_SECONDS = 45 * 60, SCAN_SECONDS = 570;
/** Quadrados para cada lado: 5 km, a folga de uma posição arredondada. */
const REACH = 2;
/** Em mm por hora: a partir de quanto é chuva, e chuva forte. */
const RAIN = 0.3, HEAVY = 2.5;

// Formato do mapa: 5424 quadrados de lado, em blocos de 200, com valores de 2 bytes em décimos de mm.
const SIZE = 5424, BLOCK = 200, STEP = 5.6e-5, EDGE = 0.151844;

/** Quadrado do mapa onde fica um lugar, ou null se o satélite não o vê. */
export function squareOf({ lat, lon }) {
  const rad = Math.PI / 180, high = 42164160, wide = 6378137, tall = 6356752.31414, ratio = (tall / wide) ** 2;
  const angle = Math.atan(ratio * Math.tan(lat * rad)), turn = (lon + 75) * rad;
  const radius = tall / Math.sqrt(1 - (1 - ratio) * Math.cos(angle) ** 2);
  const x = high - radius * Math.cos(angle) * Math.cos(turn), y = radius * Math.cos(angle) * Math.sin(turn), z = radius * Math.sin(angle);
  if (high * (high - x) < y * y + z * z / ratio) return null;
  return {
    row: Math.round((EDGE - Math.atan(z / x)) / STEP),
    col: Math.round((Math.asin(y / Math.hypot(x, y, z)) + EDGE) / STEP)
  };
}

async function get(path, signal, from, to) {
  const headers = to ? { Range: `bytes=${from}-${to - 1}` } : {};
  const response = await fetch(BUCKET + path, { signal, headers, credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok || (to && response.status !== 206)) throw new Error(`satélite: ${response.status}`);
  return response;
}
const getBytes = async (...ask) => new DataView(await (await get(...ask)).arrayBuffer());

/** O mapa mais novo: { path, at }, com `at` em segundos. */
async function latest(now, signal) {
  // Os nomes estão em ordem de hora: basta pedir a partir da hora passada.
  const [, year, month, day, hour] = new Date((now - 3600) * 1000).toISOString().match(/(\d+)-(\d+)-(\d+)T(\d+)/);
  const query = new URLSearchParams({ "list-type": 2, prefix: FOLDER, "start-after": `${FOLDER}${year}/${month}/${day}/${hour}/` });
  const list = await (await get(`?${query}`, signal)).text();
  const path = [...list.matchAll(/<Key>([^<]+\.nc)<\/Key>/g)].pop()?.[1];
  const start = path?.match(/_s(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)/);
  if (!start) throw new Error("satélite: nenhum mapa novo");
  return { path, at: Date.UTC(start[1], start[2] - 1, start[3], start[4], start[5]) / 1000 + SCAN_SECONDS };
}

// O arquivo é um HDF5. O índice dos blocos é uma árvore: cada nó guarda chaves em ordem (tamanho
// do bloco, filtros, linha, coluna e um zero) seguidas do endereço do nó de baixo ou do bloco.
const KEY = 32, ENTRY = KEY + 8, NODE = 24 + 64 * ENTRY + KEY;
const address = (view, at) => Number(view.getBigUint64(at, true));

/** Endereço da raiz do índice: está na descrição da tabela de blocos 200 × 200 de 2 bytes. */
function findIndex(head) {
  for (let i = 0; i < head.byteLength - 23; i++) {
    if (head.getUint8(i) === 3 && head.getUint8(i + 1) === 2 && head.getUint8(i + 2) === 3
      && head.getUint32(i + 11, true) === BLOCK && head.getUint32(i + 15, true) === BLOCK && head.getUint32(i + 19, true) === 2) return address(head, i + 3);
  }
  throw new Error("satélite: formato desconhecido");
}

/** Onde está no arquivo o bloco que começa em (row, col): { from, to }. */
async function findBlock(path, signal, root, row, col, readNode) {
  for (let at = root; ;) {
    const node = await readNode(at);
    if (node.getUint32(0) !== 0x54524545) throw new Error("satélite: índice ilegível"); // "TREE"
    const level = node.getUint8(5), count = node.getUint16(6, true);
    let found = -1;
    for (let i = 0; i < count; i++) {
      const key = 24 + i * ENTRY, r = address(node, key + 8), c = address(node, key + 16);
      if (r < row || (r === row && c <= col)) found = key;
    }
    if (found < 0) throw new Error("satélite: bloco ausente");
    at = address(node, found + KEY);
    if (!level) return { from: at, to: at + node.getUint32(found, true) };
  }
}

/** Abre um bloco: comprimido, com os primeiros bytes de todos os valores antes dos segundos. */
async function openBlock(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"));
  const plain = new Uint8Array(await new Response(stream).arrayBuffer()), count = BLOCK * BLOCK;
  return i => (plain[i] | plain[count + i] << 8) << 16 >> 16;
}

/** Chuva em `place`: { rain, at }, com `rain` de 0 a 1, ou null se o satélite não vê o lugar. */
export async function measureRain(place, now = Date.now() / 1000) {
  const square = squareOf(place);
  if (!square) return null;
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), TIMEOUT_MS), { signal } = abort;
  try {
    const { path, at } = await latest(now, signal);
    if (at < now - FRESH_SECONDS) return null;
    const root = findIndex(await getBytes(path, signal, 0, 20000));
    const nodes = new Map(), blocks = new Map();
    const readNode = from => nodes.get(from) || nodes.set(from, getBytes(path, signal, from, from + NODE)).get(from);
    const lines = [], first = value => Math.max(0, value - REACH), last = value => Math.min(SIZE - 1, value + REACH);
    for (let row = first(square.row); row <= last(square.row); row++) for (let col = first(square.col); col <= last(square.col); col++) lines.push([row, col]);
    for (const [row, col] of lines) {
      const top = row - row % BLOCK, left = col - col % BLOCK, name = `${top},${left}`;
      if (!blocks.has(name)) blocks.set(name, findBlock(path, signal, root, top, left, readNode).then(({ from, to }) => getBytes(path, signal, from, to)).then(openBlock));
    }
    let most = -1;
    for (const [row, col] of lines) {
      const value = await blocks.get(`${row - row % BLOCK},${col - col % BLOCK}`);
      most = Math.max(most, value(row % BLOCK * BLOCK + col % BLOCK) / 10);
    }
    // Negativo é onde não houve medida.
    return most < 0 ? null : { rain: most < RAIN ? 0 : most < HEAVY ? 0.55 : 1, at };
  } finally { clearTimeout(timer); }
}
