import readline from "node:readline";
import { cfg, definir, soNumero } from "./config.js";

const PADRAO = "5511999999999";
let rodando = false;
let feito = false;

function perguntar(texto) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(texto, (r) => { rl.close(); resolve(String(r || "").trim()); });
  });
}

export function precisaConfigurar() {
  if (process.argv.includes("--configurar")) return true;
  const c = cfg();
  if (c.configurado) return false;
  const donos = (c.dono || []).map(soNumero).filter(Boolean);
  return donos.length === 0 || donos.includes(PADRAO);
}

export async function primeiraConfig(sock) {
  if (rodando || feito || !process.stdin.isTTY || !precisaConfigurar()) return;
  rodando = true;
  const c = cfg();
  const numeroBot = soNumero(sock.user?.id);

  console.log("\n⚙️  Vamos configurar a Sorasaki (só desta vez). Aperte Enter para usar o que está entre [ ].\n");

  let dono = "";
  while (!dono) {
    let r = soNumero(await perguntar(`👑 Número do dono com DDD (pode ser outro número ou o próprio bot) [${numeroBot}]: `)) || numeroBot;
    if (r.length === 10 || r.length === 11) r = `55${r}`;
    if (r.length >= 12 && r.length <= 15) dono = r;
    else console.log("   ⚠️ Número inválido. Exemplo: 5511999999999");
  }

  const nomeAtual = c.nomeDono || "Dono";
  const nomeDono = (await perguntar(`🙋 Nome do dono [${nomeAtual}]: `)).slice(0, 40) || nomeAtual;

  const prefixoAtual = c.prefixo || "#";
  let prefixo = "";
  while (!prefixo) {
    const r = (await perguntar(`🔣 Prefixo dos comandos (ex: # ! . /) [${prefixoAtual}]: `)) || prefixoAtual;
    if (r.length <= 3 && !/\s/.test(r)) prefixo = r;
    else console.log("   ⚠️ Use até 3 símbolos, sem espaço. Exemplo: #");
  }

  definir("dono", [dono]);
  definir("nomeDono", nomeDono);
  definir("prefixo", prefixo);
  definir("configurado", true);

  console.log(`\n✅ Pronto! Dono: ${dono} · Nome: ${nomeDono} · Prefixo: ${prefixo}`);
  console.log(`   Mande ${prefixo}menu no WhatsApp para testar. Para mudar depois: npm run configurar\n`);
  rodando = false;
  feito = true;
}
