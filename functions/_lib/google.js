// "Entrar com Google": a pessoa vai à página do Google e volta com um código, que o serviço
// troca pelo e-mail dela. Precisa de GOOGLE_ID e GOOGLE_SEGREDO, criados no Google Cloud.
import { cleanEmail } from "./auth.js";

const COOKIE = "__Host-google";
export const CLEAR_GOOGLE = `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
/** Precisa estar igual em "URIs de redirecionamento autorizados", no Google Cloud. */
const returnUrl = request => `${new URL(request.url).origin}/api/google/callback`;

/** Endereço do Google e cookie que liga a volta a este navegador. */
export async function startGoogle(env, request) {
  const state = random(), verifier = random();
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: env.GOOGLE_ID.trim(), redirect_uri: returnUrl(request), response_type: "code", scope: "openid email",
    state, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account"
  });
  return { url: url.href, cookie: `${COOKIE}=${state}.${verifier}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax` };
}

/** O e-mail de quem voltou do Google, ou null. */
export async function finishGoogle(env, request, now = Date.now()) {
  const params = new URL(request.url).searchParams;
  const [, state, verifier] = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|; )${COOKIE}=([\\w-]{43})\\.([\\w-]{43})(?:;|$)`)) || [];
  if (!state || params.get("state") !== state || !params.get("code")) return null;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code", code: params.get("code"), code_verifier: verifier, redirect_uri: returnUrl(request),
      client_id: env.GOOGLE_ID.trim(), client_secret: env.GOOGLE_SEGREDO.trim()
    })
  });
  if (!response.ok) throw new Error(`Google: ${response.status} ${(await response.text()).slice(0, 200)}`);
  // O token vem direto do Google, por HTTPS e com o nosso segredo: não precisa conferir a assinatura.
  const payload = (await response.json()).id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(payload), char => char.charCodeAt(0))));
  if (claims.aud !== env.GOOGLE_ID.trim() || claims.exp * 1000 < now || claims.email_verified !== true) return null;
  // O Google só garante de quem é o e-mail quando ele mesmo cuida dele: Gmail ou domínio de empresa (hd).
  // Os outros entram pelo código, que prova que a caixa de entrada é da pessoa.
  const email = cleanEmail(claims.email);
  return email && (email.endsWith("@gmail.com") || claims.hd) ? email : null;
}
