// Conta e fazenda na nuvem. O jogo continua funcionando sem isto: a conta é opcional.
import { connect } from "cloudflare:sockets";
import { openDb } from "../_lib/db.js";
import { sendMail } from "../_lib/mail.js";
import { CLEAR_GOOGLE, finishGoogle, startGoogle } from "../_lib/google.js";
import { CLEAR_COOKIE, cleanEmail, createCode, findSession, forgetSend, openSession, redeemCode } from "../_lib/auth.js";
import { acceptFriend, askFriend, changeCode, cleanName, forgetFriends, harvestFriend, helpFriend, listFriends, removeFriend, saveProfile, seeNews, visitFriend } from "../_lib/friends.js";

const MAX_STATE = 900_000; // o D1 aceita até 2 MB por linha, e ela guarda duas fazendas
const reply = (data, status = 200, setCookie = null) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...(setCookie && { "Set-Cookie": setCookie }) }
});
const fail = (error, status = 400, more = {}) => reply({ error, ...more }, status);

const readFarm = (db, userId) => db.prepare("SELECT * FROM farms WHERE user_id = ?").bind(userId).first();
function describe(row) {
  if (!row) return { farm: null, spare: null };
  const { state, version, game, device, saved_at: savedAt } = row;
  const spare = row.spare && JSON.parse(row.spare);
  return {
    farm: { state: JSON.parse(state), version, game, device, savedAt },
    spare: spare && { level: spare.level, coins: spare.coins, savedAt: row.spare_saved_at }
  };
}

const text = value => typeof value === "string" ? value.slice(0, 64) : null;
const whole = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
/** A fazenda é guardada como veio, sem lista de campos, para aceitar o que o jogo ganhar depois. */
function packState(state) {
  if (!state || typeof state !== "object" || !Number.isFinite(state.coins) || !Number.isFinite(state.level)) return null;
  const packed = JSON.stringify(state);
  return packed.length <= MAX_STATE ? packed : null;
}

/** Formas de entrar já configuradas. */
const methods = env => ({
  code: !!(env.GMAIL_USER && env.GMAIL_SENHA || env.CODIGO_NO_TERMINAL),
  google: !!(env.GOOGLE_ID && env.GOOGLE_SEGREDO)
});
function redirect(location, cookies) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  cookies.forEach(cookie => headers.append("Set-Cookie", cookie));
  return new Response(null, { status: 302, headers });
}

/** Responde com a lista de amigos já atualizada, ou com o erro. */
const friendsReply = async ({ db, session }, error = null) => error ? fail(error) : reply(await listFriends(db, session.userId));

const routes = {
  "GET farm": async ({ env, session, db }) => session
    ? reply({ email: session.email, methods: methods(env), ...describe(await readFarm(db, session.userId)) }, 200, session.renew)
    : reply({ email: null, methods: methods(env) }),

  async "GET google"({ env, request }) {
    if (!methods(env).google) return redirect("/?conta=google-erro", []);
    const { url, cookie } = await startGoogle(env, request);
    return redirect(url, [cookie]);
  },

  /** Volta do Google. O jogo lê `conta` no endereço para avisar se deu certo. */
  async "GET google/callback"({ env, request, getDb }) {
    if (new URL(request.url).searchParams.get("error") === "access_denied") return redirect("/", [CLEAR_GOOGLE]);
    try {
      const email = methods(env).google && await finishGoogle(env, request);
      if (email) return redirect("/?conta=entrou", [CLEAR_GOOGLE, await openSession(await getDb(), email)]);
    } catch (error) { console.error("Entrada com Google:", error.message); }
    return redirect("/?conta=google-erro", [CLEAR_GOOGLE]);
  },

  async "POST code"({ env, request, body, getDb }) {
    if (!methods(env).code) return fail("off", 503);
    const email = cleanEmail(body.email);
    if (!email) return fail("email");
    const db = await getDb();
    const created = await createCode(db, email, request.headers.get("CF-Connecting-IP") || "local");
    if (!created) return fail("wait", 429);
    // Só no computador de quem programa (.dev.vars): mostra o código em vez de enviar.
    if (env.CODIGO_NO_TERMINAL) { console.log(`codigo ${email} ${created.code}`); return reply({ email }); }
    try {
      await sendMail(connect, {
        user: env.GMAIL_USER.trim(), password: env.GMAIL_SENHA, to: email,
        subject: `${created.code} é o seu código da Mini Fazenda`,
        text: `Seu código para entrar na Mini Fazenda é ${created.code}.\n\nEle vale por 10 minutos. Se você não pediu, pode ignorar este e-mail.\n`
      });
    } catch (error) {
      console.error("E-mail não enviado:", error.message);
      await forgetSend(db, created.sendId);
      return fail("mail", 502);
    }
    return reply({ email });
  },

  async "POST login"({ body, getDb }) {
    const email = cleanEmail(body.email), code = String(body.code ?? "").replace(/\D/g, "");
    const cookie = email && code.length === 6 && await redeemCode(await getDb(), email, code);
    return cookie ? reply({ email }, 200, cookie) : fail("code");
  },

  /** Grava a fazenda, desde que ninguém tenha gravado outra depois da versão `base`. */
  async "PUT farm"({ session, db, body }) {
    const state = packState(body.state), base = whole(body.base), game = whole(body.game), now = Date.now();
    if (!state) return fail("state");
    const device = text(body.device);
    const saved = await (base === 0
      ? db.prepare(`INSERT INTO farms (user_id, version, state, game, device, saved_at) VALUES (?, 1, ?, ?, ?, ?)
          ON CONFLICT (user_id) DO NOTHING RETURNING version`).bind(session.userId, state, game, device, now)
      // Uma versão antiga do jogo não grava por cima da fazenda de uma mais nova (0: versão desconhecida).
      : db.prepare(`UPDATE farms SET version = version + 1, state = ?1, game = MAX(game, ?2), device = ?3, saved_at = ?4
          WHERE user_id = ?5 AND version = ?6 AND (?2 = 0 OR game <= ?2) RETURNING version`).bind(state, game, device, now, session.userId, base)
    ).first();
    if (saved) return reply({ version: saved.version, savedAt: now });
    return fail("conflict", 409, describe(await readFarm(db, session.userId)));
  },

  /** Duas fazendas diferentes: fica a que a pessoa escolheu, e a outra é guardada. */
  async "POST choose"({ session, db, body }) {
    const state = packState(body.state), base = whole(body.base), game = whole(body.game), now = Date.now();
    if (!state) return fail("state");
    const done = await (body.keep === "device"
      ? db.prepare(`UPDATE farms SET spare = state, spare_game = game, spare_saved_at = saved_at,
          version = version + 1, state = ?, game = ?, device = ?, saved_at = ?
          WHERE user_id = ? AND version = ? RETURNING version`).bind(state, game, text(body.device), now, session.userId, base)
      : db.prepare(`UPDATE farms SET spare = ?, spare_game = ?, spare_saved_at = ?
          WHERE user_id = ? AND version = ? RETURNING version`).bind(state, game, now, session.userId, base)
    ).first();
    const result = describe(await readFarm(db, session.userId));
    return done ? reply(result) : fail("conflict", 409, result);
  },

  /** Troca a fazenda em uso pela guardada. */
  async "POST swap"({ session, db, body }) {
    const done = await db.prepare(`UPDATE farms SET state = spare, game = spare_game, saved_at = spare_saved_at,
        spare = state, spare_game = game, spare_saved_at = saved_at, device = NULL, version = version + 1
      WHERE user_id = ? AND version = ? AND spare IS NOT NULL RETURNING version`).bind(session.userId, whole(body.base)).first();
    const result = describe(await readFarm(db, session.userId));
    return done ? reply(result) : fail("conflict", 409, result);
  },

  async "POST logout"({ session, db }) {
    await db.prepare("DELETE FROM sessions WHERE hash = ?").bind(session.hash).run();
    return reply({}, 200, CLEAR_COOKIE);
  },

  "GET friends": context => friendsReply(context),
  async "PUT friends/profile"(context) {
    const name = cleanName(context.body.name);
    if (!name) return fail("name");
    await saveProfile(context.db, context.session.userId, { name });
    return friendsReply(context);
  },
  "POST friends/code": async context => friendsReply(context, await changeCode(context.db, context.session.userId) ? null : "profile"),
  "POST friends": async context => friendsReply(context, await askFriend(context.db, context.session.userId, context.body.code)),
  "POST friends/accept": async context => friendsReply(context, await acceptFriend(context.db, context.session.userId, text(context.body.id))),
  async "DELETE friends"(context) {
    await removeFriend(context.db, context.session.userId, text(context.body.id));
    return friendsReply(context);
  },
  async "POST friends/visit"({ session, db, body }) {
    const visit = await visitFriend(db, session.userId, text(body.id));
    return typeof visit === "string" ? fail(visit) : reply(visit);
  },
  async "POST friends/help"({ session, db, body }) {
    const token = text(body.token);
    if (!token) return fail("token");
    const help = await helpFriend(db, session.userId, text(body.id), token);
    return typeof help === "string" ? fail(help) : reply(help);
  },
  async "POST friends/harvest"({ session, db, body }) {
    const harvest = await harvestFriend(db, session.userId, text(body.id), body.plants);
    return typeof harvest === "string" ? fail(harvest) : reply(harvest);
  },
  async "POST friends/seen"({ session, db, body }) {
    await seeNews(db, session.userId, whole(body.at), body.plants);
    return reply({});
  },

  async "DELETE account"({ session, db }) {
    await db.batch([
      ...forgetFriends(db, session.userId),
      db.prepare("DELETE FROM farms WHERE user_id = ?").bind(session.userId),
      db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(session.userId),
      db.prepare("DELETE FROM codes WHERE key = ?").bind(session.key),
      db.prepare("DELETE FROM sends WHERE key = ?").bind(session.key),
      db.prepare("DELETE FROM users WHERE id = ?").bind(session.userId)
    ]);
    return reply({}, 200, CLEAR_COOKIE);
  }
};
const OPEN = new Set(["GET farm", "GET google", "GET google/callback", "POST code", "POST login"]);

export async function onRequest({ request, env, params }) {
  const name = `${request.method} ${[params.path].flat().join("/")}`;
  if (!Object.hasOwn(routes, name)) return fail("route", 404);
  // Sem banco ou sem nenhuma forma de entrar configurada, o jogo esconde a parte da conta.
  if (!env.DB || !Object.values(methods(env)).some(Boolean)) return fail("off", 503);
  try {
    let body = {};
    if (request.method !== "GET") {
      // Outro site não consegue agir em nome de quem está com a conta aberta.
      if (request.headers.get("Origin") !== new URL(request.url).origin) return fail("origin", 403);
      const raw = await request.text();
      if (raw.length > MAX_STATE + 2000) return fail("state", 413);
      try { body = JSON.parse(raw || "{}"); } catch { return fail("json"); }
      if (!body || typeof body !== "object") return fail("json");
    }
    const getDb = () => openDb(env);
    const session = OPEN.has(name) && name !== "GET farm" ? null : await findSession(getDb, request);
    if (!session && !OPEN.has(name)) return fail("session", 401);
    return await routes[name]({ request, env, body, session, getDb, db: session && await getDb() });
  } catch (error) {
    console.error(name, error);
    return fail("server", 500);
  }
}
