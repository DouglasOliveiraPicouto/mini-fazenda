// Banco D1. As tabelas são criadas sozinhas no primeiro acesso.
const TABLES = [
  // key: a conta do e-mail, como em accountKey (auth.js).
  "CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL UNIQUE, email TEXT NOT NULL, created_at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS codes (key TEXT PRIMARY KEY, hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS sends (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT NOT NULL, ip TEXT NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS sends_at ON sends (at)",
  "CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, renewed_at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)",
  // state: fazenda em uso, como o jogo a salva. spare: a que ficou de fora quando a pessoa escolheu entre duas.
  // device: quem gravou por último; game: versão do jogo que gravou.
  `CREATE TABLE IF NOT EXISTS farms (user_id INTEGER PRIMARY KEY, version INTEGER NOT NULL, state TEXT NOT NULL, game INTEGER NOT NULL,
    device TEXT, saved_at INTEGER NOT NULL, spare TEXT, spare_game INTEGER, spare_saved_at INTEGER)`,
  // Amigos (friends.js). profiles: como a fazenda aparece para eles. links: pedidos e amizades, uma linha por par.
  "CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY, name TEXT NOT NULL, code TEXT NOT NULL UNIQUE)",
  "CREATE TABLE IF NOT EXISTS links (id TEXT PRIMARY KEY, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL, accepted INTEGER NOT NULL, at INTEGER NOT NULL)",
  "CREATE UNIQUE INDEX IF NOT EXISTS links_pair ON links (min(from_id, to_id), max(from_id, to_id))",
  "CREATE INDEX IF NOT EXISTS links_from ON links (from_id)",
  "CREATE INDEX IF NOT EXISTS links_to ON links (to_id)",
  // helps: quem espantou os corvos de quem em cada dia. tries: códigos digitados na última hora.
  `CREATE TABLE IF NOT EXISTS helps (helper_id INTEGER NOT NULL, owner_id INTEGER NOT NULL, day INTEGER NOT NULL, at INTEGER NOT NULL,
    token TEXT NOT NULL, rewarded INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (helper_id, owner_id, day))`,
  "CREATE INDEX IF NOT EXISTS helps_owner ON helps (owner_id, seen)",
  // visits: quem passou pela fazenda de quem em cada dia.
  `CREATE TABLE IF NOT EXISTS visits (visitor_id INTEGER NOT NULL, owner_id INTEGER NOT NULL, day INTEGER NOT NULL, at INTEGER NOT NULL,
    seen INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (visitor_id, owner_id, day))`,
  "CREATE INDEX IF NOT EXISTS visits_owner ON visits (owner_id, seen)",
  // harvests: plantas colhidas por um amigo. plant: o `id` do plantio. done: já está no Armazém do dono.
  `CREATE TABLE IF NOT EXISTS harvests (owner_id INTEGER NOT NULL, plant TEXT NOT NULL, helper_id INTEGER NOT NULL, day INTEGER NOT NULL,
    at INTEGER NOT NULL, rewarded INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (owner_id, plant))`,
  "CREATE INDEX IF NOT EXISTS harvests_helper ON harvests (helper_id, day)",
  "CREATE TABLE IF NOT EXISTS tries (user_id INTEGER NOT NULL, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS tries_user ON tries (user_id)"
];
let ready;

export async function openDb(env) {
  ready ||= env.DB.batch(TABLES.map(sql => env.DB.prepare(sql)));
  try { await ready; } catch (error) { ready = null; throw error; }
  return env.DB;
}
