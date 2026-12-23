/**
 * Som do jogo: a música, o ambiente (chuva, dia e noite) e os sons das ações.
 *
 * Os navegadores só deixam tocar depois do primeiro toque na tela: até lá nada é baixado.
 * Os arquivos ficam em assets/sons, e a origem de cada um em assets/sons/CREDITOS.txt.
 * As escolhas de quem joga ficam neste aparelho, fora do progresso da fazenda.
 */
const KEY = "mini-fazenda-som-v1";
const FILES = "./assets/sons/";
const EFFECTS = ["plantar", "colher", "moedas", "pagar", "pronto", "colocar", "martelo", "recolher", "toque", "agua", "fisgada",
  "nivel", "presente", "vaca", "ovelha", "cabra", "porco", "pato", "cavalo", "cachorro", "gato", "galinha", "corvo", "ratinho", "lobo", "buzina", "trovao"];
const MUSIC_VOLUME = .75;
const MUSIC_REST = [20, 40];      // segundos só com o ambiente entre uma música e outra
const LOOPS = { chuva: 1, noite: .7, dia: .7 };
const LOOP_EDGE = .1;             // os arquivos que repetem têm esta folga em cada ponta
const CALLS = [25, 60];           // segundos entre um bicho da fazenda e outro, sem ninguém tocar neles
const SAME = .06;                 // o mesmo som não recomeça antes disto, em segundos

/** Voz de cada animal: arquivo e tom. O boi é mais grave que a vaca, e o bezerro, mais agudo. */
const VOICES = {
  cow: ["vaca", 1], bull: ["vaca", .8], calf: ["vaca", 1.35], sheep: ["ovelha", 1], goat: ["cabra", 1], pig: ["porco", 1], duck: ["pato", 1], drake: ["pato", .85], horse: ["cavalo", 1],
  dog: ["cachorro", 1], cat: ["gato", 1], hen: ["galinha", 1], crow: ["corvo", 1], mouse: ["ratinho", 1], wolf: ["lobo", 1]
};
const between = ([from, to]) => from + Math.random() * (to - from);

/** onChange(prefs): a pessoa ligou ou desligou algo. */
export function createSound({ onChange = () => {} } = {}) {
  const Context = window.AudioContext || window.webkitAudioContext;
  const prefs = { on: true, music: true, effects: true };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    for (const key of Object.keys(prefs)) if (typeof saved?.[key] === "boolean") prefs[key] = saved[key];
  } catch { /* guardado ilegível: fica tudo ligado */ }

  let context = null, buses = null, lastEffect = -1, before = null, nextCall = 0;
  let song = null, songTimer = 0, songWanted = false;
  let engine = null, driving = false;
  let scene = { rain: false, night: false };
  const buffers = new Map();      // nome -> promessa do som pronto para tocar
  const ready = new Map();        // nome -> som pronto
  const played = new Map();       // nome -> quando tocou
  const loops = new Map();        // nome -> { source, gain }, tocando ou a caminho

  const wantsMusic = () => prefs.on && prefs.music, wantsEffects = () => prefs.on && prefs.effects;

  /* ---------- carregar ---------- */
  function load(name) {
    if (!buffers.has(name)) {
      const job = fetch(`${FILES}${name}.mp3`).then(response => {
        if (!response.ok) throw new Error(`${name}: ${response.status}`);
        return response.arrayBuffer();
      }).then(data => {
        // A música é longa: em 32 kHz, ocupa menos memória do aparelho.
        const decoder = name === "musica" ? new OfflineAudioContext(2, 1, 32000) : context;
        return decoder.decodeAudioData(data);
      }).then(buffer => { ready.set(name, buffer); return buffer; });
      job.catch(error => { buffers.delete(name); console.warn("Som não carregado:", error); });
      buffers.set(name, job);
    }
    return buffers.get(name);
  }

  /* ---------- ligar e pausar ---------- */
  function start() {
    context = new Context();
    // No iPhone, respeita a chave de silêncio e não interrompe a música de outro aplicativo.
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch { /* fica como o aparelho decidir */ }
    const master = context.createDynamicsCompressor();
    master.connect(context.destination);
    buses = {};
    for (const [name, on] of [["music", wantsMusic()], ["effects", wantsEffects()]]) {
      buses[name] = context.createGain();
      buses[name].gain.value = on ? 1 : 0;
      buses[name].connect(master);
    }
  }
  /** Deixa o som como as escolhas e a tela pedem. `touched`: veio de um toque, que é o que libera o som. */
  function apply(touched = false) {
    const wanted = Context && prefs.on && (prefs.music || prefs.effects) && !document.hidden;
    if (!wanted) { if (context?.state === "running") context.suspend().catch(() => {}); return; }
    if (!context) { if (!touched) return; start(); }
    // No iPhone, uma ligação deixa o som em "interrupted" até o próximo toque.
    if (context.state !== "running") context.resume().catch(() => {});
    const now = context.currentTime;
    buses.music.gain.setTargetAtTime(wantsMusic() ? 1 : 0, now, .15);
    buses.effects.gain.setTargetAtTime(wantsEffects() ? 1 : 0, now, .1);
    if (wantsEffects()) EFFECTS.forEach(name => load(name).catch(() => {}));
    followMusic();
    followLoops();
  }
  const touch = () => { if (!context || context.state !== "running") apply(true); };
  for (const name of ["pointerup", "touchend", "click", "keydown"]) addEventListener(name, touch, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => apply());
  addEventListener("pageshow", () => apply());

  /* ---------- música ---------- */
  function followMusic() {
    if (wantsMusic() === songWanted) return;
    songWanted = wantsMusic();
    clearTimeout(songTimer);
    if (songWanted) { playSong(); return; }
    const old = song; song = null;
    if (old) { old.onended = null; old.stop(context.currentTime + .8); }
  }
  async function playSong() {
    let buffer;
    // Sem internet na primeira vez: tenta de novo mais tarde.
    try { buffer = await load("musica"); } catch { if (songWanted) songTimer = setTimeout(playSong, 30000); return; }
    if (!songWanted || song) return;
    const gain = context.createGain();
    gain.gain.value = MUSIC_VOLUME;
    song = context.createBufferSource();
    song.buffer = buffer;
    song.connect(gain).connect(buses.music);
    song.onended = () => { song = null; if (songWanted) songTimer = setTimeout(playSong, between(MUSIC_REST) * 1000); };
    song.start(context.currentTime + .3);
  }

  /* ---------- ambiente ---------- */
  function followLoops() {
    if (!context || !wantsEffects()) return;
    // Na chuva os passarinhos se calam; os grilos também.
    const wanted = scene.rain ? "chuva" : scene.night ? "noite" : "dia";
    for (const [name, loop] of loops) if (name !== wanted) {
      loops.delete(name);
      if (!loop.source) continue;
      loop.gain.gain.setTargetAtTime(0, context.currentTime, 1);
      loop.source.stop(context.currentTime + 6);
    }
    if (loops.has(wanted)) return;
    const loop = {};
    loops.set(wanted, loop);
    load(wanted).then(buffer => {
      if (loops.get(wanted) !== loop) return;
      loop.gain = context.createGain();
      loop.gain.gain.value = 0;
      loop.gain.gain.setTargetAtTime(LOOPS[wanted], context.currentTime, 1.2);
      loop.source = context.createBufferSource();
      Object.assign(loop.source, { buffer, loop: true, loopStart: LOOP_EDGE, loopEnd: buffer.duration - LOOP_EDGE });
      loop.source.connect(loop.gain).connect(buses.effects);
      loop.source.start(0, LOOP_EDGE);
    }).catch(() => { if (loops.get(wanted) === loop) loops.delete(wanted); });
  }

  /* ---------- sons ---------- */
  function play(name, { volume = 1, pitch = 1 } = {}) {
    if (!context || context.state !== "running" || !wantsEffects()) return;
    const now = context.currentTime;
    if (name !== "toque") lastEffect = now;
    const buffer = ready.get(name);
    if (!buffer || now - (played.get(name) ?? -1) < SAME) return;
    played.set(name, now);
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer;
    // Um pouco diferente a cada vez, para uma colheita grande não soar como máquina.
    source.playbackRate.value = pitch * (name === "nivel" || name === "presente" ? 1 : .95 + Math.random() * .1);
    gain.gain.value = volume;
    source.connect(gain).connect(buses.effects);
    source.start();
  }
  /** Motor da plantadeira e da colheitadeira, enquanto trabalham. */
  function motor(on) {
    if (engine) {
      engine.gain.gain.setTargetAtTime(0, context.currentTime, .15);
      engine.source.stop(context.currentTime + 1);
      engine = null;
    }
    driving = on;
    if (!on || !context || !wantsEffects()) return;
    load("motor").then(buffer => {
      if (!driving || engine) return;
      const gain = context.createGain(), source = context.createBufferSource();
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(.5, context.currentTime, .2);
      Object.assign(source, { buffer, loop: true, loopStart: LOOP_EDGE, loopEnd: buffer.duration - LOOP_EDGE });
      source.connect(gain).connect(buses.effects);
      source.start(0, LOOP_EDGE);
      engine = { source, gain };
    }).catch(() => {});
  }
  function animal(type, volume = 1) {
    const [name, pitch] = VOICES[type] || [];
    if (name) play(name, { volume, pitch });
  }
  document.addEventListener("click", event => { if (event.target instanceof Element && event.target.closest("button,summary")) play("toque"); });

  function choose(changes) {
    Object.assign(prefs, changes);
    try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* vale só até fechar */ }
    apply(true);
    onChange(prefs);
  }

  return {
    available: !!Context,
    prefs,
    play,
    animal,
    motor,
    /** Liga ou desliga tudo. Com música e sons desligados um a um, ligar traz os dois. */
    toggle() {
      const on = !(prefs.on && (prefs.music || prefs.effects));
      choose(on && !prefs.music && !prefs.effects ? { on, music: true, effects: true } : { on });
    },
    /** kind: "music" ou "effects". Ligar um com tudo desligado traz só ele. */
    set(kind, value) {
      const other = kind === "music" ? "effects" : "music";
      choose({ on: true, [kind]: value, [other]: prefs.on && prefs[other] });
    },
    /** Moedas que entram, moedas que saem e nível novo, a cada mudança da fazenda. */
    follow({ coins, level }) {
      const old = before;
      before = { coins, level };
      if (!old || level < old.level) return;
      if (level > old.level) play("nivel");
      else if (coins > old.coins) play("moedas");
      // Quem compra quase sempre já ouve outra coisa: a semente, o animal, o item no lugar.
      else if (coins < old.coins && context && context.currentTime - lastEffect > .1) play("pagar");
    },
    /** A cada segundo: rain, night, e animals, os tipos que moram na fazenda (vazio: ninguém chama). */
    ambient({ rain, night, animals }) {
      if (rain !== scene.rain || night !== scene.night) scene = { rain, night };
      followLoops();
      const now = Date.now();
      if (!nextCall) nextCall = now + between(CALLS) * 1000;
      if (now < nextCall) return;
      nextCall = now + between(CALLS) * (night ? 2 : 1) * 1000;
      if (animals.length) animal(animals[Math.floor(Math.random() * animals.length)], .35);
    }
  };
}
