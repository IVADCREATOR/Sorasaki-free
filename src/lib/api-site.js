import { cfg, definir } from "./config.js";

export const SITE = "https://www.hinahost.tech";
export const LINK_CHAVE = `${SITE}/conta`;
export const HINA_ZAP = "https://wa.me/5511941763807?text=%23chaveapi";

export const chaveApi = () => String(process.env.SORASAKI_API_KEY || cfg().apiKey || "").trim();
export const salvarChave = (k) => definir("apiKey", String(k || "").trim() || null);
export const chaveValida = (k) => /^sora_[A-Za-z0-9_-]{20,80}$/.test(String(k || "").trim());

export function avisoSemChave(p, eDono) {
  return [
    "🔑 *Este bot está sem a chave da API da Sorasaki.*",
    "",
    "Play e figurinhas com som funcionam pelo site *hinahost.tech*, de graça.",
    "",
    "*Como pegar a chave:*",
    `• Pelo site: ${LINK_CHAVE}`,
    `• Pelo WhatsApp: mande *#chaveapi* no privado da Sorasaki Hina oficial: ${HINA_ZAP}`,
    "",
    eDono ? `Depois mande aqui no meu privado: *${p}apikey SUA_CHAVE*` : "Avise o dono do bot para colocar a chave.",
  ].join("\n");
}

export class ErroApi extends Error {
  constructor(status, codigo, message) { super(message); this.status = status; this.codigo = codigo; }
}

export async function chamarApi(acao, { json = null, corpo = null, tipo = null, query = {}, ms = 240000 } = {}) {
  const chave = chaveApi();
  if (!chaveValida(chave)) throw new ErroApi(401, "sem_chave", "sem chave");
  const qs = new URLSearchParams({ acao, ...Object.fromEntries(Object.entries(query).filter(([, v]) => v != null && v !== "")) });
  const headers = { Authorization: `Bearer ${chave}`, "User-Agent": "sorasaki-free" };
  let body;
  if (json) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  else if (corpo) { headers["Content-Type"] = tipo || "application/octet-stream"; body = corpo; }
  let r;
  try {
    r = await fetch(`${SITE}/api/v1?${qs}`, { method: json || corpo ? "POST" : "GET", headers, body, signal: AbortSignal.timeout(ms) });
  } catch (e) {
    throw new ErroApi(0, "rede", e?.name === "TimeoutError" ? "O site demorou demais para responder. Tente de novo." : "Não consegui falar com o site agora. Tente de novo em instantes.");
  }
  const tipoResp = String(r.headers.get("content-type") || "");
  if (r.ok && !tipoResp.includes("application/json")) return { arquivo: Buffer.from(await r.arrayBuffer()), headers: r.headers };
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.ok === false) throw new ErroApi(r.status, d.erro || "falhou", d.message || "O site recusou o pedido.");
  return d;
}
