// As imagens da fazenda (folhas de quadros), com pouca memória.
//
// Um arquivo de 200 KB ocupa até 20 MB depois de aberto. Todas abertas ao mesmo tempo passavam de
// 500 MB, e o iPhone fechava o jogo. Por isso:
//   - cada imagem só é aberta quando algo na fazenda precisa dela, uma de cada vez;
//   - a fazenda da pessoa e a do amigo visitado usam a mesma;
//   - de cada quadro fica guardado só o miolo, sem a sobra transparente em volta;
//   - no celular ela fica com 3/4 da largura, que ainda cobre os pontos da tela no zoom normal;
//   - quem some da tela (o lobo, a vaca que parou de andar) devolve a memória depois de um tempo.
//
// Quem desenha continua usando as medidas do arquivo: `draw` converte para as da cópia guardada.
const SMALL_SCREEN = !!globalThis.matchMedia?.("(pointer: coarse)").matches;
const PHONE_SIZE = 0.75;          // todos os quadros do jogo têm lado múltiplo de 4
const GRAIN = 4;                  // os miolos são medidos de 4 em 4 pontos
const SMALL = 1_000_000;          // pontos: abaixo disto não vale a pena diminuir
const IDLE_SECONDS = 45;          // tempo de fazenda na tela sem ser usada
const RETRY_MS = 15000;           // sem internet: espera antes de tentar de novo

const sheets = new Map();         // endereço -> Sheet
let clock = 0, sweptAt = null;    // segundos com a fazenda sendo desenhada
let queue = Promise.resolve();    // abrir várias ao mesmo tempo faria um pico de memória

/**
 * Onde há desenho em cada quadro, medido em uma cópia de 1/4. Os quadros têm muita sobra
 * transparente em volta, e guardar só o miolo ocupa menos da metade.
 * Devolve [{ x, y, w, h } ou null se o quadro é vazio], em pontos do arquivo.
 */
function measure(picture, cell) {
  const { width, height } = picture, cols = Math.floor(width / cell), rows = Math.floor(height / cell), side = cell / GRAIN;
  const canvas = document.createElement("canvas");
  canvas.width = width / GRAIN; canvas.height = height / GRAIN;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.imageSmoothingQuality = "high";
  c.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const { data } = c.getImageData(0, 0, canvas.width, canvas.height), boxes = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    let left = side, right = -1, top = side, bottom = -1;
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      if (!data[((row * side + y) * canvas.width + col * side + x) * 4 + 3]) continue;
      if (x < left) left = x; if (x > right) right = x;
      if (y < top) top = y; if (y > bottom) bottom = y;
    }
    if (right < 0) { boxes.push(null); continue; }
    // Um ponto de folga: na cópia pequena, a pontinha do desenho pode ter sumido.
    left = Math.max(0, left - 1); top = Math.max(0, top - 1); right = Math.min(side - 1, right + 1); bottom = Math.min(side - 1, bottom + 1);
    boxes.push({ x: left * GRAIN, y: top * GRAIN, w: (right - left + 1) * GRAIN, h: (bottom - top + 1) * GRAIN });
  }
  canvas.width = canvas.height = 0;
  return boxes;
}

/** Dá a cada miolo um lugar { px, py } na cópia, em prateleiras. Devolve o tamanho dela. */
function arrange(boxes) {
  const list = boxes.filter(Boolean).sort((a, b) => b.h - a.h);
  const widest = Math.max(...list.map(box => box.w + GRAIN), Math.ceil(Math.sqrt(list.reduce((sum, box) => sum + (box.w + GRAIN) * (box.h + GRAIN), 0))));
  let x = 0, y = 0, shelf = 0, width = 0;
  for (const box of list) {
    if (x && x + box.w > widest) { x = 0; y += shelf; shelf = 0; }
    box.px = x; box.py = y;
    x += box.w + GRAIN; shelf = Math.max(shelf, box.h + GRAIN); width = Math.max(width, x);
  }
  return { width, height: y + shelf };
}

/** Abre o arquivo. Devolve a cópia, as medidas do arquivo, a escala da cópia e, se há quadros, os miolos. */
async function open(url, { cell, full }) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${response.status}`);
  const picture = await createImageBitmap(await response.blob()), { width, height } = picture;
  const side = cell === true ? height : cell, scale = full || !SMALL_SCREEN || width * height < SMALL ? 1 : PHONE_SIZE;
  const boxes = side ? measure(picture, side) : null;
  if (!boxes && scale === 1) return { picture, width, height, scale, side: 0, boxes };
  const size = boxes ? arrange(boxes) : { width, height }, canvas = document.createElement("canvas");
  canvas.width = Math.round(size.width * scale); canvas.height = Math.round(size.height * scale);
  const c = canvas.getContext("2d"), cols = side && Math.floor(width / side);
  c.imageSmoothingQuality = "high";
  if (boxes) boxes.forEach((box, i) => {
    if (box) c.drawImage(picture, i % cols * side + box.x, Math.floor(i / cols) * side + box.y, box.w, box.h, box.px * scale, box.py * scale, box.w * scale, box.h * scale);
  });
  else c.drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  return { picture: canvas, width, height, scale, side, boxes };
}

class Sheet {
  constructor(url, options) {
    this.url = url; this.options = options;
    this.picture = null; this.loading = false; this.failed = false;
    this.width = this.height = 0;
    this.usedAt = 0; this.retryAt = 0;
    this.listeners = [];
  }

  /** Já dá para desenhar? Não pede a imagem; use `want` para isso. */
  get ready() { return !!this.picture; }

  /** Pede a imagem, se ainda não veio. Devolve true quando já dá para desenhar. */
  want() {
    this.usedAt = clock;
    if (this.picture) return true;
    if (this.loading || Date.now() < this.retryAt) return false;
    this.loading = true;
    queue = queue.then(() => this.load());
    return false;
  }

  async load() {
    try {
      Object.assign(this, await open(this.url, this.options));
      this.failed = false;
    } catch (error) {
      this.failed = true;
      this.retryAt = Date.now() + RETRY_MS;
      console.warn(`Não foi possível carregar a imagem: ${this.url}`, error);
    }
    this.loading = false;
    this.usedAt = clock;
    // Um defeito em quem espera não pode prender as outras imagens da fila.
    for (const listener of this.listeners) try { listener(this); } catch (error) { console.error(error); }
  }

  /** Como drawImage, com as medidas do arquivo: (x, y, w, h) para a imagem inteira ou (sx, sy, sw, sh, x, y, w, h). */
  draw(c, ...at) { if (this.want()) this.drawFrom(this.picture, c, ...at); }

  /** O mesmo, tirando de outra cópia com a mesma arrumação, como a das galinhas caipiras. */
  drawFrom(picture, c, ...at) {
    const { width, height, scale, side, boxes } = this;
    const [sx, sy, sw, sh, dx, dy, dw, dh] = at.length < 8 ? [0, 0, width, height, ...at] : at;
    if (!boxes) { c.drawImage(picture, sx * scale, sy * scale, sw * scale, sh * scale, dx, dy, dw, dh); return; }
    // Quase sempre é um quadro só; as silhuetas para o toque pegam a folha inteira.
    const cols = Math.floor(width / side), kx = dw / sw, ky = dh / sh;
    for (let row = Math.floor(sy / side); row * side < sy + sh; row++) for (let col = Math.floor(sx / side); col * side < sx + sw; col++) {
      const box = boxes[row * cols + col];
      if (box) c.drawImage(picture, box.px * scale, box.py * scale, box.w * scale, box.h * scale,
        dx + (col * side + box.x - sx) * kx, dy + (row * side + box.y - sy) * ky, box.w * kx, box.h * ky);
    }
  }

  release() {
    if (!this.picture) return;
    // Zerar o tamanho devolve a memória na hora; sem isso o Safari demora.
    if (this.picture.close) this.picture.close(); else this.picture.width = this.picture.height = 0;
    this.picture = null;
  }
}

/**
 * A imagem deste endereço. onChange(sheet): ela chegou ou falhou, a cada vez que é aberta, ou já estava aberta.
 * cell: lado de cada quadro, ou true quando é a altura do arquivo; guarda só o miolo deles, e `draw` só
 * aceita quadros inteiros. full: sem diminuir no celular, para desenhos cortados em fatias.
 */
export function sheetOf(url, onChange, options = {}) {
  let sheet = sheets.get(url);
  if (!sheet) sheets.set(url, sheet = new Sheet(url, options));
  if (onChange) {
    sheet.listeners.push(onChange);
    // Já aberta pela fazenda da pessoa, ela não vai "chegar" de novo para a da visita. O aviso
    // espera a vez para quem pediu terminar de se montar.
    if (sheet.ready) queueMicrotask(() => { if (sheet.ready) onChange(sheet); });
  }
  return sheet;
}

/** Chamado a cada desenho da fazenda: fecha as imagens que ninguém usa há um tempo. */
export function sweepSheets(now = performance.now()) {
  // Com a fazenda escondida o tempo não passa: ao voltar, tudo ainda está pronto.
  clock += sweptAt === null ? 0 : Math.min(1, Math.max(0, now - sweptAt) / 1000);
  sweptAt = now;
  for (const sheet of sheets.values()) if (sheet.picture && clock - sheet.usedAt > IDLE_SECONDS) sheet.release();
}

/** O navegador perdeu o que estava na memória de vídeo: abre todas de novo quando forem usadas. */
export function dropSheets() { for (const sheet of sheets.values()) sheet.release(); }
