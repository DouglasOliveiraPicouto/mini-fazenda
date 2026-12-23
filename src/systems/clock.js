// Que dia é hoje, para o que só pode acontecer uma vez por dia.
//
// A hora do aparelho pode estar errada ou ter sido mudada. Toda resposta do site traz a hora
// certa, e o jogo já conversa com ele ao abrir e ao voltar (src/systems/cloud.js). Sem
// internet, resta a do aparelho, e quem usa precisa saber que ela não foi conferida.
let known = null; // { at, seen }: hora do site e o momento em que ela chegou

/** response: resposta do site, ou null se ele não respondeu. */
export function noteServerTime(response) {
  const at = Date.parse(response?.headers.get("Date"));
  known = Number.isFinite(at) ? { at, seen: performance.now() } : null;
}

/** at: a hora certa, em ms. day: número do dia, virando à meia-noite do fuso do aparelho. verified: veio da hora do site. */
export function today() {
  const now = known ? known.at + performance.now() - known.seen : Date.now();
  return { at: now, day: Math.floor((now - new Date(now).getTimezoneOffset() * 60_000) / 86_400_000), verified: !!known };
}
