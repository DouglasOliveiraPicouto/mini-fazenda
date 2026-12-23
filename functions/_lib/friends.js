// Amigos: quem pode visitar a fazenda de quem, a ajuda com os corvos e a colheita para o dono.
//
// Ninguém vê o e-mail nem o nome da conta de outra pessoa: só o nome que ela escolheu para a
// fazenda. A visita exige um pedido aceito, e o visitante nunca grava nada na fazenda do amigo:
// o que ele colhe fica anotado em `harvests`, e é o jogo do dono que leva para o Armazém.
import { CONFIG } from "../../src/config.js";
import { plotReady } from "../../src/systems/economy.js";
import { witherLeft } from "../../src/systems/wither.js";

const HOUR = 3_600_000, DAY = 24 * HOUR;
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sem I, L, O, 0 e 1, que se confundem
const CODE_SIZE = 8, MAX_FRIENDS = 30, MAX_REQUESTS = 20, TRIES_PER_HOUR = 20;
/** Quantas ajudas rendem agrado por dia. Uma por amigo. */
const HELPS_PER_DAY = 5;
const MAX_PLANTS = 200, MAX_HARVESTS = 1000; // por pedido

/** O dia vira à meia-noite de Brasília. */
const today = now => Math.floor((now - 3 * HOUR) / DAY);

function random(size) {
  let text = "";
  while (text.length < size) {
    // Descarta a sobra do sorteio para todas as letras terem a mesma chance.
    for (const byte of crypto.getRandomValues(new Uint8Array(size))) {
      if (byte < 256 - 256 % LETTERS.length && text.length < size) text += LETTERS[byte % LETTERS.length];
    }
  }
  return text;
}

/** O nome da fazenda, ou null se não serve. Recusa o que parece e-mail ou telefone. */
export function cleanName(value) {
  const name = String(value ?? "").normalize("NFC").replace(/[\p{C}\s]+/gu, " ").trim();
  const size = [...name].length;
  return size >= 2 && size <= 20 && /[\p{L}\p{N}]/u.test(name) && !name.includes("@") && name.replace(/\D/g, "").length < 7 ? name : null;
}
export const cleanCode = value => String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

const profileOf = (db, userId) => db.prepare("SELECT name, code FROM profiles WHERE user_id = ?").bind(userId).first();

/** Guarda o nome e, na primeira vez, cria o código. `fresh`: troca o código. */
export async function saveProfile(db, userId, { name, fresh = false }) {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await db.prepare(`INSERT INTO profiles (user_id, name, code) VALUES (?1, ?2, ?3)
        ON CONFLICT (user_id) DO UPDATE SET name = excluded.name, code = CASE WHEN ?4 THEN excluded.code ELSE code END`)
        .bind(userId, name, random(CODE_SIZE), fresh ? 1 : 0).run();
      return;
    } catch (error) { if (attempt === 4 || !/UNIQUE/i.test(error.message)) throw error; }
  }
}
export async function changeCode(db, userId) {
  const profile = await profileOf(db, userId);
  if (profile) await saveProfile(db, userId, { name: profile.name, fresh: true });
  return !!profile;
}

/** Tudo o que a parte "Amigos" mostra. */
export async function listFriends(db, userId, now = Date.now()) {
  const day = today(now);
  const [profile, links, helps, news, visits, harvests] = await db.batch([
    db.prepare("SELECT name, code FROM profiles WHERE user_id = ?").bind(userId),
    db.prepare(`SELECT links.id, links.accepted, links.from_id = ?1 AS mine, links.at, profiles.name,
        CASE WHEN links.accepted THEN json_extract(farms.state, '$.level') END AS level,
        EXISTS (SELECT 1 FROM helps WHERE helper_id = ?1 AND owner_id = profiles.user_id AND day = ?2) AS helped,
        EXISTS (SELECT 1 FROM helps WHERE helper_id = profiles.user_id AND owner_id = ?1 AND day = ?2)
          OR EXISTS (SELECT 1 FROM harvests WHERE owner_id = ?1 AND helper_id = profiles.user_id AND day = ?2) AS helped_me,
        EXISTS (SELECT 1 FROM visits WHERE visitor_id = profiles.user_id AND owner_id = ?1 AND day = ?2) AS visited_me
      FROM links JOIN profiles ON profiles.user_id = CASE WHEN links.from_id = ?1 THEN links.to_id ELSE links.from_id END
      LEFT JOIN farms ON farms.user_id = profiles.user_id
      WHERE links.from_id = ?1 OR links.to_id = ?1 ORDER BY profiles.name COLLATE NOCASE`).bind(userId, day),
    db.prepare("SELECT COUNT(*) AS total FROM helps WHERE helper_id = ? AND day = ?").bind(userId, day),
    db.prepare(`SELECT profiles.name, helps.at FROM helps JOIN profiles ON profiles.user_id = helps.helper_id
      WHERE owner_id = ? AND seen = 0 ORDER BY helps.at`).bind(userId),
    db.prepare(`SELECT profiles.name, visits.at FROM visits JOIN profiles ON profiles.user_id = visits.visitor_id
      WHERE owner_id = ? AND seen = 0 ORDER BY visits.at`).bind(userId),
    db.prepare(`SELECT profiles.name, harvests.plant FROM harvests JOIN profiles ON profiles.user_id = harvests.helper_id
      WHERE owner_id = ? AND done = 0 ORDER BY harvests.at LIMIT ${MAX_HARVESTS}`).bind(userId)
  ]);
  const rows = links.results;
  return {
    me: profile.results[0] || null,
    friends: rows.filter(row => row.accepted).map(({ id, name, level, helped, helped_me, visited_me }) =>
      ({ id, name, level: Number(level) || null, helped: !!helped, helpedMe: !!helped_me, visitedMe: !!visited_me })),
    requests: rows.filter(row => !row.accepted && !row.mine).map(({ id, name }) => ({ id, name })),
    // Antes de aceitar, quem pediu não fica sabendo nem o nome da fazenda.
    sent: rows.filter(row => !row.accepted && row.mine).map(({ id, at }) => ({ id, at })),
    helpsLeft: Math.max(0, HELPS_PER_DAY - helps.results[0].total),
    // O que o dono ainda não soube: quem espantou os bichos, quem visitou e o que foi colhido para ele.
    news: news.results,
    visits: visits.results,
    harvests: harvests.results
  };
}

/** Pede para ser amigo de quem tem este código. Devolve null se deu certo, ou o erro. */
export async function askFriend(db, userId, value, now = Date.now()) {
  if (!await profileOf(db, userId)) return "profile";
  const [, tried] = await db.batch([
    db.prepare("DELETE FROM tries WHERE at < ?").bind(now - HOUR),
    // Adivinhar códigos não compensa: são poucas tentativas por hora.
    db.prepare(`INSERT INTO tries (user_id, at) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM tries WHERE user_id = ?1) < ${TRIES_PER_HOUR}`).bind(userId, now)
  ]);
  if (!tried.meta.changes) return "wait";
  const code = cleanCode(value);
  const other = code.length === CODE_SIZE && await db.prepare("SELECT user_id FROM profiles WHERE code = ?").bind(code).first();
  if (!other) return "friend-code";
  if (other.user_id === userId) return "self";
  const link = await db.prepare("SELECT id, accepted, from_id FROM links WHERE (from_id = ?1 AND to_id = ?2) OR (from_id = ?2 AND to_id = ?1)")
    .bind(userId, other.user_id).first();
  if (link?.accepted) return "already";
  if (link) return link.from_id === userId ? null : acceptFriend(db, userId, link.id);
  const made = await db.prepare(`INSERT OR IGNORE INTO links (id, from_id, to_id, accepted, at) SELECT ?1, ?2, ?3, 0, ?4
    WHERE (SELECT COUNT(*) FROM links WHERE from_id = ?2 OR (to_id = ?2 AND accepted)) < ${MAX_FRIENDS}
      AND (SELECT COUNT(*) FROM links WHERE to_id = ?3 AND NOT accepted) < ${MAX_REQUESTS}`)
    .bind(crypto.randomUUID(), userId, other.user_id, now).run();
  return made.meta.changes ? null : "full";
}

/** Só quem recebeu o pedido pode aceitar. */
export async function acceptFriend(db, userId, id) {
  const done = await db.prepare(`UPDATE links SET accepted = 1 WHERE id = ?1 AND to_id = ?2
    AND (SELECT COUNT(*) FROM links WHERE accepted AND (from_id = ?2 OR to_id = ?2)) < ${MAX_FRIENDS}`).bind(id, userId).run();
  if (done.meta.changes) return null;
  return await db.prepare("SELECT 1 FROM links WHERE id = ? AND to_id = ?").bind(id, userId).first() ? "full" : "gone";
}

/** Recusa ou cancela um pedido, ou desfaz a amizade. Qualquer um dos dois pode. */
export const removeFriend = (db, userId, id) =>
  db.prepare("DELETE FROM links WHERE id = ?1 AND (from_id = ?2 OR to_id = ?2)").bind(id, userId).run();

/** O outro lado de uma amizade aceita, ou null. */
const friendOf = (db, userId, id) => db.prepare(`SELECT profiles.user_id, profiles.name FROM links
  JOIN profiles ON profiles.user_id = CASE WHEN links.from_id = ?2 THEN links.to_id ELSE links.from_id END
  WHERE links.id = ?1 AND links.accepted AND (links.from_id = ?2 OR links.to_id = ?2)`).bind(id, userId).first();

/**
 * O que um amigo vê da fazenda: só o que está desenhado nela, e o nível. Moedas, armazém,
 * sementes e pedidos não saem daqui. Algo novo e visível em `state` precisa entrar nesta
 * lista (e em src/systems/visit.js) para aparecer na visita.
 */
const VISIBLE = ["level", "landExpansions", "landExpansionsBySide", "plots", "withering", "fences", "animals", "items", "dog", "cat", "bridge"];
export function visibleFarm(state) {
  const farm = Object.fromEntries(VISIBLE.filter(key => state[key] !== undefined).map(key => [key, state[key]]));
  const cooler = state.dairyCooler;
  if (cooler && typeof cooler === "object") farm.dairyCooler = { col: cooler.col, row: cooler.row, installed: !!cooler.installed };
  return farm;
}

/** { name, farm, helped } da fazenda de um amigo, ou o erro em texto. O dono fica sabendo da visita. */
export async function visitFriend(db, userId, id, now = Date.now()) {
  const friend = await friendOf(db, userId, id);
  if (!friend) return "gone";
  const day = today(now);
  const [farm, helped, harvests] = await db.batch([
    db.prepare("SELECT state FROM farms WHERE user_id = ?").bind(friend.user_id),
    db.prepare("SELECT 1 FROM helps WHERE helper_id = ? AND owner_id = ? AND day = ?").bind(userId, friend.user_id, day),
    db.prepare("SELECT plant FROM harvests WHERE owner_id = ?").bind(friend.user_id),
    // Os registros só ficam até o dono receber o aviso, no máximo 30 dias.
    db.prepare("DELETE FROM helps WHERE (seen = 1 AND day < ?1) OR day < ?1 - 30").bind(day),
    db.prepare("DELETE FROM visits WHERE (seen = 1 AND day < ?1) OR day < ?1 - 30").bind(day),
    db.prepare("DELETE FROM harvests WHERE (done = 1 AND day < ?1) OR day < ?1 - 30").bind(day),
    db.prepare(`INSERT OR IGNORE INTO visits (visitor_id, owner_id, day, at)
      SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM farms WHERE user_id = ?2)`).bind(userId, friend.user_id, day, now)
  ]);
  if (!farm.results.length) return "empty";
  const state = JSON.parse(farm.results[0].state), taken = new Set(harvests.results.map(({ plant }) => plant));
  // O que outro amigo já colheu aparece vazio, mesmo que o dono ainda não tenha aberto o jogo.
  if (taken.size && Array.isArray(state.plots)) {
    state.plots = state.plots.map(plot => plot && taken.has(plot.id) ? { col: plot.col, row: plot.row, crop: null, plantedAt: null } : plot);
  }
  return { name: friend.name, farm: visibleFarm(state), helped: !!helped.results.length };
}

/**
 * Anota plantas colhidas para o dono. Só valem as que estão prontas na última cópia da fazenda
 * dele, e cada uma só uma vez, seja quem for que colheu. Devolve { picked, rewarded }: quantas
 * ficaram com quem pediu e quantas ainda cabiam no agrado do dia. Repetir o pedido, com sinal
 * ruim, devolve a mesma resposta.
 */
export async function harvestFriend(db, userId, id, plants, now = Date.now()) {
  if (!Array.isArray(plants) || !plants.length || plants.length > MAX_PLANTS) return "plants";
  const friend = await friendOf(db, userId, id);
  if (!friend) return "gone";
  const farm = await db.prepare("SELECT state FROM farms WHERE user_id = ?").bind(friend.user_id).first();
  if (!farm) return "empty";
  const { plots, withering } = JSON.parse(farm.state), wanted = new Set(plants.filter(plant => typeof plant === "string"));
  const ready = (Array.isArray(plots) ? plots : [])
    .filter(plot => plot && wanted.has(plot.id) && Object.hasOwn(CONFIG.crops, plot.crop) && plotReady(plot) && (withering !== true || witherLeft(plot, now) > 0))
    .map(plot => plot.id);
  const [, mine] = await db.batch([
    db.prepare(`INSERT OR IGNORE INTO harvests (owner_id, plant, helper_id, day, at, rewarded)
      SELECT ?1, value, ?2, ?3, ?4,
        (SELECT COUNT(*) FROM harvests WHERE helper_id = ?2 AND day = ?3 AND rewarded) + ROW_NUMBER() OVER (ORDER BY key) <= ?5
      FROM json_each(?6) WHERE value NOT IN (SELECT plant FROM harvests WHERE owner_id = ?1)`)
      .bind(friend.user_id, userId, today(now), now, CONFIG.visits.harvest.perDay, JSON.stringify([...new Set(ready)])),
    db.prepare(`SELECT COUNT(*) AS picked, TOTAL(rewarded) AS rewarded FROM harvests
      WHERE owner_id = ?1 AND helper_id = ?2 AND plant IN (SELECT value FROM json_each(?3))`)
      .bind(friend.user_id, userId, JSON.stringify([...wanted]))
  ]);
  return mine.results[0];
}

/**
 * Conta a ajuda com os corvos: uma por amigo por dia. `rewarded` diz se ainda cabia no limite
 * do dia. `token` identifica a visita: repetir o pedido com sinal ruim devolve a mesma resposta.
 */
export async function helpFriend(db, userId, id, token, now = Date.now()) {
  const friend = await friendOf(db, userId, id);
  if (!friend) return "gone";
  const day = today(now);
  const [, row, count] = await db.batch([
    db.prepare(`INSERT OR IGNORE INTO helps (helper_id, owner_id, day, at, token, rewarded)
      SELECT ?1, ?2, ?3, ?4, ?5, (SELECT COUNT(*) FROM helps WHERE helper_id = ?1 AND day = ?3) < ${HELPS_PER_DAY}`)
      .bind(userId, friend.user_id, day, now, token),
    db.prepare("SELECT token, rewarded FROM helps WHERE helper_id = ? AND owner_id = ? AND day = ?").bind(userId, friend.user_id, day),
    db.prepare("SELECT COUNT(*) AS total FROM helps WHERE helper_id = ? AND day = ?").bind(userId, day)
  ]);
  const [help] = row.results;
  if (help.token !== token) return "helped";
  return { rewarded: !!help.rewarded, helpsLeft: Math.max(0, HELPS_PER_DAY - count.results[0].total) };
}

/** Os avisos até `at` já foram mostrados, e as plantas de `plants` já saíram da fazenda guardada do dono. */
export const seeNews = (db, userId, at, plants) => db.batch([
  db.prepare("UPDATE helps SET seen = 1 WHERE owner_id = ? AND at <= ?").bind(userId, at),
  db.prepare("UPDATE visits SET seen = 1 WHERE owner_id = ? AND at <= ?").bind(userId, at),
  db.prepare("UPDATE harvests SET done = 1 WHERE owner_id = ? AND plant IN (SELECT value FROM json_each(?))")
    .bind(userId, JSON.stringify(Array.isArray(plants) ? plants : []))
]);

/** O que sai do banco junto com a conta. */
export const forgetFriends = (db, userId) => [
  db.prepare("DELETE FROM profiles WHERE user_id = ?").bind(userId),
  db.prepare("DELETE FROM links WHERE from_id = ?1 OR to_id = ?1").bind(userId),
  db.prepare("DELETE FROM helps WHERE helper_id = ?1 OR owner_id = ?1").bind(userId),
  db.prepare("DELETE FROM visits WHERE visitor_id = ?1 OR owner_id = ?1").bind(userId),
  db.prepare("DELETE FROM harvests WHERE helper_id = ?1 OR owner_id = ?1").bind(userId),
  db.prepare("DELETE FROM tries WHERE user_id = ?").bind(userId)
];
