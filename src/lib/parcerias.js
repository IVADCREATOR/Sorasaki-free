import { soNumero } from "./config.js";

export const RENOVACOES = ["dia", "semana", "mes", "nunca"];
export const ROTULO = { nunca: "não renova", dia: "todo dia", semana: "toda semana", mes: "todo mês" };

function partes(agora = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(agora);
  const [a, m, d] = f.split("-").map(Number);
  return { a, m, d };
}

export function cicloAtual(renovacao, agora = new Date()) {
  if (renovacao === "nunca") return "fixo";
  const { a, m, d } = partes(agora);
  const dois = (n) => String(n).padStart(2, "0");
  if (renovacao === "mes") return `${a}-${dois(m)}`;
  if (renovacao === "semana") {
    const base = new Date(Date.UTC(a, m - 1, d));
    base.setUTCDate(base.getUTCDate() - ((base.getUTCDay() + 6) % 7));
    return `S${base.getUTCFullYear()}-${dois(base.getUTCMonth() + 1)}-${dois(base.getUTCDate())}`;
  }
  return `${a}-${dois(m)}-${dois(d)}`;
}

export function preparar(g) {
  if (!g.parceiros || typeof g.parceiros !== "object") g.parceiros = {};
  if (!RENOVACOES.includes(g.parceriaRenova)) g.parceriaRenova = "dia";
  return g;
}

export function chaveDe(g, ids) {
  preparar(g);
  const lista = (ids || []).map(soNumero).filter(Boolean);
  return Object.keys(g.parceiros).find((k) => lista.includes(k) || (g.parceiros[k].ids || []).some((i) => lista.includes(i))) || null;
}

export function parceiroDe(g, ids) {
  const k = chaveDe(g, ids);
  if (!k) return null;
  const p = g.parceiros[k];
  if (p.ate && Date.now() > p.ate) { delete g.parceiros[k]; return null; }
  const ciclo = cicloAtual(g.parceriaRenova);
  if (p.ciclo !== ciclo) { p.ciclo = ciclo; p.usados = 0; }
  return { k, p };
}

export function adicionar(g, quem, ids, limite, dias = 0) {
  preparar(g);
  const velho = chaveDe(g, ids);
  const k = soNumero(quem);
  const total = velho ? g.parceiros[velho].total || 0 : 0;
  if (velho && velho !== k) delete g.parceiros[velho];
  g.parceiros[k] = {
    jid: quem,
    ids: [...new Set([k, ...(ids || []).map(soNumero)].filter(Boolean))],
    limite: Math.max(1, Math.min(999, Math.round(Number(limite) || 1))),
    usados: 0,
    ciclo: cicloAtual(g.parceriaRenova),
    desde: Date.now(),
    ate: dias > 0 ? Date.now() + Math.min(3650, dias) * 86400_000 : null,
    total,
  };
  return g.parceiros[k];
}

export function avaliarLink(g, ids) {
  const achado = parceiroDe(g, ids);
  if (!achado) return { acao: "naoparceiro" };
  const { p } = achado;
  if (p.usados >= p.limite) {
    const avisar = p.avisouSemCota !== p.ciclo;
    if (avisar) p.avisouSemCota = p.ciclo;
    return { acao: "semcota", limite: p.limite, avisar };
  }
  p.usados += 1;
  p.total = (p.total || 0) + 1;
  return { acao: "liberar", usados: p.usados, restam: p.limite - p.usados, limite: p.limite };
}

export function listar(g) {
  preparar(g);
  const saida = [];
  for (const k of Object.keys(g.parceiros)) {
    const achado = parceiroDe(g, [k]);
    if (achado) saida.push({ numero: k, ...achado.p, restam: Math.max(0, achado.p.limite - achado.p.usados) });
  }
  return saida.sort((a, b) => b.restam - a.restam);
}

export function zerar(g) {
  preparar(g);
  const ciclo = cicloAtual(g.parceriaRenova);
  let n = 0;
  for (const p of Object.values(g.parceiros)) { p.usados = 0; p.ciclo = ciclo; delete p.avisouSemCota; n += 1; }
  return n;
}
