// Entrada sem senha: um código de 6 números por e-mail abre uma sessão guardada em cookie.
const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const COOKIE = "__Host-fazenda", COOKIE_DAYS = 400; // o máximo que os navegadores aceitam
const CODE_TIME = 10 * MINUTE, CODE_ATTEMPTS = 5;

const hex = bytes => [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
const sha256 = async text => hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
const cookie = (value, seconds) => `${COOKIE}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
const newCookie = token => cookie(token, COOKIE_DAYS * 86400);
export const CLEAR_COOKIE = cookie("", 0);

export function cleanEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(email) ? email : null;
}

function newCode() {
  // Descarta a sobra do sorteio para todos os códigos terem a mesma chance.
  const limit = 4_294_000_000;
  let number;
  do { [number] = crypto.getRandomValues(new Uint32Array(1)); } while (number >= limit);
  return String(number % 1_000_000).padStart(6, "0");
}

/** Cria o código, ou devolve null se já foram pedidos códigos demais. */
export async function createCode(db, email, ip, now = Date.now()) {
  const [, sent] = await db.batch([
    db.prepare("DELETE FROM sends WHERE at < ?").bind(now - DAY),
    // 400 por dia no total: abaixo do limite do Gmail comum.
    db.prepare(`INSERT INTO sends (email, ip, at) SELECT ?1, ?2, ?3
      WHERE NOT EXISTS (SELECT 1 FROM sends WHERE email = ?1 AND at > ?3 - ${MINUTE})
        AND (SELECT COUNT(*) FROM sends WHERE email = ?1 AND at > ?3 - ${HOUR}) < 5
        AND (SELECT COUNT(*) FROM sends WHERE ip = ?2 AND at > ?3 - ${HOUR}) < 20
        AND (SELECT COUNT(*) FROM sends) < 400`).bind(email, ip, now)
  ]);
  if (!sent.meta.changes) return null;
  const code = newCode();
  await db.prepare("INSERT OR REPLACE INTO codes (email, hash, expires_at, attempts) VALUES (?, ?, ?, 0)")
    .bind(email, await sha256(`${email}:${code}`), now + CODE_TIME).run();
  return { code, sendId: sent.meta.last_row_id };
}

/** O e-mail não saiu: a pessoa pode tentar de novo sem esperar. */
export const forgetSend = (db, sendId) => db.prepare("DELETE FROM sends WHERE id = ?").bind(sendId).run();

/** Confere o código e abre a sessão. Devolve o cookie, ou null se o código não vale. */
export async function redeemCode(db, email, code, now = Date.now()) {
  const row = await db.prepare(`UPDATE codes SET attempts = attempts + 1
    WHERE email = ? AND attempts < ${CODE_ATTEMPTS} AND expires_at > ? RETURNING hash`).bind(email, now).first();
  if (!row || row.hash !== await sha256(`${email}:${code}`)) return null;
  // Cada código vale uma vez, mesmo se dois pedidos chegarem juntos.
  const used = await db.prepare("DELETE FROM codes WHERE email = ? AND hash = ?").bind(email, row.hash).run();
  if (!used.meta.changes) return null;
  await db.prepare("INSERT OR IGNORE INTO users (email, created_at) VALUES (?, ?)").bind(email, now).run();
  const token = hex(crypto.getRandomValues(new Uint8Array(32)));
  await db.prepare("INSERT INTO sessions (hash, user_id, renewed_at) SELECT ?, id, ? FROM users WHERE email = ?")
    .bind(await sha256(token), now, email).run();
  return newCookie(token);
}

/** { hash, userId, email, renew }, ou null. `renew` é o cookie a reenviar, de mês em mês. */
export async function findSession(openDb, request, now = Date.now()) {
  const token = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|; )${COOKIE}=([0-9a-f]{64})(?:;|$)`))?.[1];
  if (!token) return null;
  const db = await openDb(), hash = await sha256(token);
  const row = await db.prepare(`SELECT users.id, users.email, sessions.renewed_at FROM sessions
    JOIN users ON users.id = sessions.user_id WHERE hash = ? AND renewed_at > ?`).bind(hash, now - COOKIE_DAYS * DAY).first();
  if (!row) return null;
  const old = row.renewed_at < now - 30 * DAY;
  if (old) await db.prepare("UPDATE sessions SET renewed_at = ? WHERE hash = ?").bind(now, hash).run();
  return { hash, userId: row.id, email: row.email, renew: old ? newCookie(token) : null };
}
