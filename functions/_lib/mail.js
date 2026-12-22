// Envia e-mail pelo Gmail do jogo (GMAIL_USER e GMAIL_SENHA, uma "senha de app").
// `connect` é o de cloudflare:sockets; vem de fora para poder ser testado.
const base64 = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const lines = text => text.replace(/.{1,76}/g, "$&\r\n");

export async function sendMail(connect, { user, password, to, subject, text }) {
  const socket = connect({ hostname: "smtp.gmail.com", port: 465 }, { secureTransport: "on", allowHalfOpen: false });
  const reader = socket.readable.getReader(), writer = socket.writable.getWriter();
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  let buffer = "", timer;

  /** Lê uma resposta inteira, que pode ter várias linhas ("250-..." até "250 ..."). */
  async function expect(code) {
    for (;;) {
      const end = buffer.match(/^\d{3}(?: .*)?\r\n/m);
      if (end) {
        const reply = buffer.slice(0, end.index + end[0].length);
        buffer = buffer.slice(reply.length);
        if (!end[0].startsWith(code)) throw new Error(`SMTP: ${end[0].trim()}`);
        return;
      }
      const { value, done } = await reader.read();
      if (done) throw new Error("SMTP: conexão encerrada");
      buffer += decoder.decode(value, { stream: true });
    }
  }
  async function send(line, code) {
    await writer.write(encoder.encode(`${line}\r\n`));
    await expect(code);
  }

  async function talk() {
    await expect("220");
    await send("EHLO mini-fazenda.pages.dev", "250");
    // O Google mostra a senha de app em grupos de quatro letras; os espaços não fazem parte dela.
    await send(`AUTH PLAIN ${base64(`\0${user}\0${password.replace(/\s/g, "")}`)}`, "235");
    await send(`MAIL FROM:<${user}>`, "250");
    await send(`RCPT TO:<${to}>`, "250");
    await send("DATA", "354");
    await send([
      `From: Mini Fazenda <${user}>`,
      `To: <${to}>`,
      `Subject: =?UTF-8?B?${base64(subject)}?=`,
      `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
      `Message-ID: <${crypto.randomUUID()}@mini-fazenda.pages.dev>`,
      "Auto-Submitted: auto-generated",
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      `${lines(base64(text))}.`
    ].join("\r\n"), "250");
  }

  const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("SMTP: demorou demais")), 15000); });
  try { await Promise.race([talk(), timeout]); }
  finally { clearTimeout(timer); socket.close().catch(() => {}); }
}
