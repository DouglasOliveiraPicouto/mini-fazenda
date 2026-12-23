// Conta opcional: guarda a fazenda na internet para abrir em outros aparelhos.
//
// O jogo continua salvando no aparelho a cada segundo; aqui vai uma cópia para a conta. A cópia
// tem um número de versão, que só sobe se partiu da última. Assim, um aparelho atrasado nunca
// apaga o que foi jogado em outro: ele recebe a fazenda nova ou, se também foi usado sem
// internet, a pessoa escolhe com qual continuar.
import { noteServerTime } from "./clock.js";
import { isNewGame, replaceGame } from "./save.js";

const KEY = "mini-fazenda-conta-v1";
const SAVE_EVERY = 20_000, IDLE = 60_000;
const KEEPALIVE_LIMIT = 60_000; // o navegador só termina envios pequenos depois de fechar a página

/** Número da versão do jogo em uso, tirado do nome do cache (service-worker.js); 0 se não houver. */
async function readGameVersion() {
  try {
    const versions = (await caches.keys()).map(key => Number(key.match(/^mini-fazenda-shell-v(\d+)$/)?.[1])).filter(Boolean);
    return versions.length ? Math.min(...versions) : 0;
  } catch { return 0; }
}

async function call(method, path, body, keepalive = false) {
  try {
    const response = await fetch(`./api/${path}`, {
      method, keepalive, cache: "no-store",
      ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    });
    noteServerTime(response);
    // Sem o serviço de contas, o site responde com a própria página do jogo.
    if (!response.headers.get("Content-Type")?.includes("json")) return { status: 503, error: "off" };
    return { status: response.status, ...await response.json() };
  } catch { noteServerTime(null); return { status: 0, error: "offline" }; }
}

/**
 * getState: devolve a fazenda em jogo. onChange(view): algo mudou para mostrar na tela.
 * view.phase: "off" (sem serviço), "out" (sem conta) ou "in"
 * view.methods: formas de entrar disponíveis, { code, google }
 * view.sync, com conta: "saving", "saved", "offline", "expired", "conflict" ou "update"
 */
export function createCloud({ getState, startingCoins, onChange }) {
  // meta: { email, version, dirty, device }. dirty: a pessoa mexeu no jogo desde a última cópia.
  let meta = null, busy = null, touches = 0, lastTouch = Date.now(), gameVersion = 0, replaced = false;
  const view = { phase: "off", email: null, sync: "saved", savedAt: null, spare: null, rival: null, methods: {} };
  try { meta = JSON.parse(localStorage.getItem(KEY)); } catch { /* começa sem conta */ }
  if (meta?.email) Object.assign(view, { phase: "in", email: meta.email, sync: "saving" });
  else meta = null;

  function setMeta(next) {
    meta = next;
    try {
      if (meta) localStorage.setItem(KEY, JSON.stringify(meta));
      else localStorage.removeItem(KEY);
    } catch { /* vale só até fechar */ }
  }
  function show(changes) { Object.assign(view, changes); onChange(view); }
  const payload = more => ({ state: getState(), base: meta.version, device: meta.device, game: gameVersion, ...more });

  /** Uma conversa com a conta de cada vez. */
  function once(task) {
    busy ||= task().finally(() => { busy = null; });
    return busy;
  }
  async function alone(task) {
    while (busy) await busy;
    return once(task);
  }

  function adopt(farm) {
    if (gameVersion && farm.game > gameVersion) {
      show({ sync: "update" });
      navigator.serviceWorker?.getRegistration().then(registration => registration?.update()).catch(() => {});
      return;
    }
    setMeta({ ...meta, version: farm.version, dirty: false });
    replaced = true;
    replaceGame(farm.state);
  }
  function signedOutElsewhere() { show({ sync: "expired" }); }

  /** Decide entre a fazenda do aparelho e a da conta. */
  async function settle(farm, spare, wasDirty) {
    if (!farm) { setMeta({ ...meta, version: 0, dirty: true }); return push(); }
    // A última gravação foi deste aparelho e só a resposta se perdeu (página fechada, sinal ruim).
    if (farm.device === meta.device && farm.version > meta.version) setMeta({ ...meta, version: farm.version });
    if (farm.version === meta.version) {
      show({ sync: "saved", savedAt: farm.savedAt, spare });
      return meta.dirty ? push() : undefined;
    }
    if (!wasDirty || isNewGame(getState(), startingCoins)) return adopt(farm);
    show({ sync: "conflict", rival: farm, spare });
  }

  async function push({ closing = false, retry = true } = {}) {
    const before = touches, body = payload();
    if (!closing) show({ sync: "saving" });
    const result = await call("PUT", "farm", body, closing && JSON.stringify(body).length < KEEPALIVE_LIMIT);
    if (result.status === 200) {
      setMeta({ ...meta, version: result.version, dirty: touches !== before });
      show({ sync: "saved", savedAt: result.savedAt });
    } else if (result.status === 409) {
      if (gameVersion && result.farm?.game > gameVersion) return adopt(result.farm);
      if (retry && result.farm?.device === meta.device) {
        setMeta({ ...meta, version: result.farm.version });
        return push({ closing, retry: false });
      }
      return settle(result.farm, result.spare, true);
    } else if (result.status === 401) signedOutElsewhere();
    else show({ sync: "offline" });
  }

  /** Pergunta à conta se há uma fazenda mais nova, jogada em outro aparelho. */
  async function check() {
    const wasDirty = !!meta?.dirty;
    const result = await call("GET", "farm");
    if (result.status !== 200) {
      show(meta ? { sync: "offline" } : { phase: "off" });
      return;
    }
    view.methods = result.methods;
    if (!result.email) {
      if (meta) signedOutElsewhere(); else show({ phase: "out" });
      return;
    }
    if (meta?.email !== result.email) return enter(result);
    show({ phase: "in", email: result.email });
    return settle(result.farm, result.spare, wasDirty);
  }

  /** Primeira vez desta conta neste aparelho. */
  function enter({ email, farm, spare }) {
    const dirty = !isNewGame(getState(), startingCoins);
    setMeta({ email, version: 0, dirty, device: crypto.randomUUID() });
    show({ phase: "in", email, sync: "saving", spare: null, rival: null });
    return settle(farm, spare, dirty);
  }

  const paused = () => ["conflict", "expired", "update"].includes(view.sync);
  const save = options => { if (meta?.dirty && !paused() && !busy) once(() => push(options)); };

  // Só o que a pessoa faz conta como mudança. O que anda sozinho com o tempo (leite, plantas)
  // é igual nos dois aparelhos, e um computador esquecido ligado não disputa com o celular.
  function touched(event) {
    if (event.target instanceof Element && event.target.closest("[data-account]")) return;
    const idle = Date.now() - lastTouch > IDLE;
    lastTouch = Date.now();
    if (!meta) return;
    if (idle && !paused()) once(check);
    touches++;
    if (!meta.dirty) setMeta({ ...meta, dirty: true });
  }

  return {
    view,
    async start() {
      gameVersion = await readGameVersion();
      document.addEventListener("pointerdown", touched, true);
      document.addEventListener("keydown", touched, true);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) save({ closing: true });
        else if (view.sync !== "conflict") once(check);
      });
      window.addEventListener("pagehide", () => save({ closing: true }));
      window.addEventListener("online", () => { if (view.sync !== "conflict") once(check); });
      setInterval(() => { if (!document.hidden) save(); }, SAVE_EVERY);
      await once(check);
    },
    /** Pedidos da parte Amigos (src/ui/friendsPanel.js). */
    friends: (method, path = "", body) => call(method, `friends${path && `/${path}`}`, body),
    /** Espera terminar a conversa em andamento com a conta. */
    async settled() { while (busy) await busy; },
    /**
     * Confere a conta antes de algo que só pode acontecer uma vez, como o presente do dia.
     * Devolve false se esta fazenda está dando lugar a outra ou espera a escolha da pessoa.
     */
    async refresh() {
      if (paused()) return true; // cada fazenda leva o próprio controle, então nada sai em dobro
      await alone(check);
      return !replaced && !["conflict", "update"].includes(view.sync);
    },
    /** Ninguém mexe neste aparelho há um tempo: ele não deve disputar com o que está em uso. */
    idle: () => Date.now() - lastTouch > IDLE,
    /**
     * Muda a fazenda por conta de algo que veio da conta, como a colheita de um amigo. Antes,
     * confere se esta é a fazenda mais nova; se não der para saber, devolve null sem mudar nada.
     * Devolve { result, saved }: o que `work` devolveu e se a conta já guardou a mudança.
     */
    async apply(work) {
      if (!meta || paused()) return null;
      await alone(check);
      if (replaced || view.sync !== "saved") return null;
      const result = work();
      touches++;
      setMeta({ ...meta, dirty: true });
      await alone(() => push());
      return { result, saved: !replaced && view.sync === "saved" };
    },
    /** Algo mudou fora de um toque comum: envia já, sem esperar os 20 segundos. */
    changed() {
      if (!meta) return;
      touches++;
      setMeta({ ...meta, dirty: true });
      save();
    },
    requestCode: email => call("POST", "code", { email }),
    async login(email, code) {
      const result = await call("POST", "login", { email, code });
      if (result.status === 200) await alone(check);
      return result;
    },
    /** keep: "device" ou "account". A outra fazenda fica guardada na conta. */
    choose: keep => alone(async () => {
      const before = touches;
      const result = await call("POST", "choose", payload({ keep, base: view.rival.version }));
      if (result.status === 409) { show({ rival: result.farm, spare: result.spare }); return result; }
      if (result.status !== 200) return result;
      if (keep === "account") { adopt(result.farm); return result; }
      setMeta({ ...meta, version: result.farm.version, dirty: touches !== before });
      show({ sync: "saved", savedAt: result.farm.savedAt, spare: result.spare, rival: null });
      return result;
    }),
    /** Passa para a fazenda guardada. */
    swap: () => alone(async () => {
      if (meta.dirty) await push();
      if (view.sync !== "saved") return { status: 0, error: "offline" };
      const result = await call("POST", "swap", { base: meta.version });
      if (result.status === 200) adopt(result.farm);
      return result;
    }),
    /** Sai da conta. A fazenda sai deste aparelho, por isso antes ela precisa estar guardada. */
    logout: () => alone(async () => {
      if (meta.dirty) await push();
      if (view.sync !== "saved") return { status: 0, error: "offline" };
      const result = await call("POST", "logout", {});
      if (result.status === 200) { setMeta(null); replaceGame(null); }
      return result;
    }),
    /** Apaga a conta e as fazendas guardadas nela; a deste aparelho continua aqui. */
    remove: () => alone(async () => {
      const result = await call("DELETE", "account", {});
      if (result.status === 200) {
        setMeta(null);
        show({ phase: "out", email: null, spare: null, rival: null });
      }
      return result;
    })
  };
}
