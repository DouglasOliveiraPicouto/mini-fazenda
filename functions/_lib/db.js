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
    device TEXT, saved_at INTEGER NOT NULL, spare TEXT, spare_game INTEGER, spare_saved_at INTEGER)`
];
let ready;

export async function openDb(env) {
  ready ||= env.DB.batch(TABLES.map(sql => env.DB.prepare(sql)));
  try { await ready; } catch (error) { ready = null; throw error; }
  return env.DB;
}
