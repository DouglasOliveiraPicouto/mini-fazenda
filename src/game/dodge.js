// O cachorro e o gato saem da frente da plantadeira e da colheitadeira.
//
// A máquina já sabe todo o caminho dela (`Drive`, em src/game/machines.js). Aqui se vê se ela vai
// passar por onde o bicho está, ou por onde ele vai andar, e se escolhe para onde ele corre.
const NOTICE = 1.8;           // com quantos segundos de antecedência ele percebe a máquina
const NEAR = 1.7;             // mais perto que isto do meio da máquina, ela encosta nele
const ASIDE = 1.95;           // distância que ele procura
const REACH = 5;              // até quantos espaços ele corre
const CALM = 12;              // segundos sem ela passar que já bastam em um lugar
const STEP = 0.1, TRIES = 12;

const distance = (a, b) => Math.hypot(a.col - b.col, a.row - b.row);

/** Onde está, daqui a `seconds`, quem anda por `path`. Depois do fim, fica parado lá. */
function placeAlong(from, path, speed, seconds) {
  let left = speed * seconds, at = from;
  for (const to of path) {
    const length = distance(at, to);
    if (length > left) return { col: at.col + (to.col - at.col) * left / length, row: at.row + (to.row - at.row) * left / length };
    left -= length; at = to;
  }
  return at;
}

/** O mais perto que a máquina chega dele nos próximos segundos. */
function closest(drive, from, path, speed, seconds) {
  let least = Infinity;
  for (let t = 0; t <= seconds; t += STEP) least = Math.min(least, distance(drive.ahead(t), placeAlong(from, path, speed, t)));
  return least;
}

/** A máquina vai pegar quem está em `from` e anda por `path`? */
export const inTheWay = (drive, from, path, speed) => closest(drive, from, path, speed, NOTICE) < NEAR;

/** Quantos segundos faltam para a máquina passar pelo lugar, até CALM. */
function calmFor(drive, spot) {
  for (let t = 0; t < CALM; t += STEP * 2) if (distance(drive.ahead(t), spot) < ASIDE) return t;
  return CALM;
}

/**
 * O caminho para sair da frente: um lugar perto, em que ela demore a passar, sem cruzar com ela na ida.
 * Sem um assim, o que fica mais longe dela. Null se não há para onde ir.
 */
export function wayAside(drive, from, speed, { paths, spotCost }) {
  const base = { col: Math.round(from.col), row: Math.round(from.row) }, spots = [];
  for (let dx = -REACH; dx <= REACH; dx++) for (let dy = -REACH; dy <= REACH; dy++) {
    const spot = { col: base.col + dx, row: base.row + dy }, far = distance(from, spot), cost = spotCost(spot.col, spot.row);
    if (far > REACH || cost === Infinity) continue;
    const calm = calmFor(drive, spot);
    if (calm > far / speed) spots.push({ spot, score: calm - far * 1.2 - cost * 0.4 });
  }
  // Se ela já está ao lado, basta não chegar mais perto.
  const enough = Math.min(NEAR, distance(drive.place, from) - 0.05);
  let best = null, widest = -Infinity;
  for (const { spot } of spots.sort((a, b) => b.score - a.score).slice(0, TRIES)) {
    const { points, short } = paths.plan(from, spot, true);
    if (short) continue;
    const room = closest(drive, from, points, speed, NOTICE);
    if (room >= enough) return points;
    if (room > widest) { widest = room; best = points; }
  }
  return best;
}
