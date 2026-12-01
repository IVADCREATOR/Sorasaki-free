import { t } from "../lib/textos.js";
import { soNumero } from "../lib/config.js";
import { RENOVACOES, ROTULO, preparar, chaveDe, adicionar, listar, zerar } from "../lib/parcerias.js";

const ADM = { grupo: true, admin: true, categoria: "admin" };

const dataCurta = (ms) => new Date(ms).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

function alvoParceria(c) {
  let quem = (c.mencoes || [])[0] || c.citado || null;
  if (!quem) {
    const n = (c.args || []).map(soNumero).find((x) => x.length >= 10 && x.length <= 15);
    if (n) quem = `${n}@s.whatsapp.net`;
  }
  if (!quem) return null;
  return { quem, ids: c.idsDe(quem) };
}

function alvoComIds(c) {
  const quem = c.alvo();
  if (!quem) return null;
  return { quem, ids: c.idsDe(quem) };
}

export default [
  {
    nomes: ["modoparceria", "parceria"], ...ADM, desc: "1/0",
    run: async (c) => {
      preparar(c.g);
      const v = c.args[0];
      if (v !== "1" && v !== "0") {
        return c.reply(`🤝 *Parcerias*: ${c.g.parceria ? "ligadas 💜" : "desligadas 🤍"}\n♻️ Cota renova: *${ROTULO[c.g.parceriaRenova]}*\n👥 Parceiros: *${listar(c.g).length}*\n\nUse *${c.prefixo}${c.cmd} 1* para ligar ou *${c.prefixo}${c.cmd} 0* para desligar.\n_Ligado: link de grupo só passa de parceiro, com cota._`);
      }
      const ligar = v === "1";
      if (Boolean(c.g.parceria) === ligar) return c.reply(ligar ? "🤝 As parcerias *já estão ligadas*. Nada mudou." : "🤍 As parcerias *já estão desligadas*. Nada mudou.");
      c.g.parceria = ligar;
      c.salvarGrupo();
      return c.reply(ligar ? `💜 Modo parceria *ativado*! Agora link de grupo só passa de parceiro.${c.isBotAdmin ? "" : "\n⚠️ Me dê ADM para eu conseguir apagar os links."}` : "🤍 Modo parceria *desativado*.");
    },
  },
  {
    nomes: ["addparceria", "addparceiro"], ...ADM, desc: "@membro cota dias",
    run: async (c) => {
      const a = alvoParceria(c);
      if (!a) return c.reply(`Marque (ou responda) quem vai virar parceiro:\n*${c.prefixo}addparceria @fulano 3*\n\nO número é a cota de links. Para dar prazo: *${c.prefixo}addparceria @fulano 3 30* (30 dias).`);
      const numeros = c.args.filter((x) => /^\d{1,4}$/.test(x)).map(Number);
      const limite = numeros[0];
      if (!limite || limite < 1) return c.reply(`Diga a cota de links: *${c.prefixo}addparceria @fulano 3*`);
      const p = adicionar(c.g, a.quem, a.ids, limite, numeros[1] || 0);
      c.salvarGrupo();
      const prazo = p.ate ? `\n📅 Vale até *${dataCurta(p.ate)}*.` : "";
      const aviso = c.g.parceria ? "" : `\n\n⚠️ As parcerias estão desligadas. Ligue com *${c.prefixo}modoparceria 1*.`;
      return c.reply(`🤝 @${soNumero(a.quem)} agora é *parceiro* do grupo.\n🔗 Cota: *${p.limite}* link(s), renova ${ROTULO[c.g.parceriaRenova]}.${prazo}${aviso}`, [a.quem]);
    },
  },
  {
    nomes: ["delparceria", "rmparceria", "delparceiro"], ...ADM, desc: "@membro",
    run: async (c) => {
      const a = alvoParceria(c);
      if (!a) return c.reply(`Marque (ou responda) quem sai da parceria: *${c.prefixo}delparceria @fulano*`);
      const k = chaveDe(c.g, a.ids);
      if (!k) return c.reply(t("naoParceiro"));
      delete c.g.parceiros[k];
      c.salvarGrupo();
      return c.reply(`🚪 @${soNumero(a.quem)} não é mais parceiro. Os links de grupo dele voltam a ser barrados.`, [a.quem]);
    },
  },
  {
    nomes: ["parcerias", "parceiros", "listaparcerias"], grupo: true, categoria: "admin",
    run: async (c) => {
      const lista = listar(c.g);
      c.salvarGrupo();
      const estado = c.g.parceria ? "ligadas 💜" : "desligadas 🤍";
      if (!lista.length) return c.reply(`🤝 *Parcerias do grupo*\nEstado: ${estado}\n\nNenhum parceiro cadastrado ainda.\nAdicione com *${c.prefixo}addparceria @fulano 3*.`);
      const linhas = lista.map((p, i) => `${i + 1}. ${p.restam === 0 ? "🔴" : p.restam <= 1 ? "🟡" : "🟢"} @${p.numero} — *${p.restam}/${p.limite}* restantes${p.ate ? ` · até ${dataCurta(p.ate)}` : ""}`);
      return c.reply(`🤝 *PARCERIAS DO GRUPO*\nEstado: ${estado} · renova ${ROTULO[c.g.parceriaRenova]}\n\n${linhas.join("\n")}\n\n_Total: ${lista.length} parceiro(s)._`, lista.map((p) => p.jid || `${p.numero}@s.whatsapp.net`));
    },
  },
  {
    nomes: ["parceriarenovar", "renovarparceria"], ...ADM, desc: "dia/semana/mes/nunca",
    run: async (c) => {
      preparar(c.g);
      const modo = String(c.args[0] || "").toLowerCase().replace("mês", "mes");
      if (!RENOVACOES.includes(modo)) return c.reply(`♻️ Agora a cota renova *${ROTULO[c.g.parceriaRenova]}*.\n\nEscolha: *${c.prefixo}${c.cmd} dia | semana | mes | nunca*`);
      c.g.parceriaRenova = modo;
      zerar(c.g);
      c.salvarGrupo();
      return c.reply(`♻️ Pronto: a cota dos parceiros passa a renovar *${ROTULO[modo]}*.`);
    },
  },
  {
    nomes: ["zerarparcerias", "zerarcotas"], ...ADM,
    run: async (c) => {
      const n = zerar(c.g);
      c.salvarGrupo();
      return c.reply(n ? `♻️ Cota zerada para *${n}* parceiro(s). Todos começam do zero agora.` : "Não há parceiros para zerar.");
    },
  },

  {
    nomes: ["listanegra", "addlistanegra"], ...ADM, desc: "@membro ou número",
    run: async (c) => {
      const a = alvoComIds(c);
      if (!a) return c.reply(`${c.prefixo}listanegra @membro`);
      if (a.ids.some((i) => c.g.listanegra.includes(i))) return c.reply(t("listaNegraJa"));
      c.g.listanegra.push(...a.ids);
      c.salvarGrupo();
      await c.reply(t("listaNegraAdd", { user: soNumero(a.quem) }), [a.quem]);
      const dentro = (c.meta?.participants || []).some((p) => [p.id, p.jid, p.lid, p.phoneNumber].filter(Boolean).map(soNumero).some((i) => a.ids.includes(i)));
      if (dentro && c.isBotAdmin) {
        await c.sock.groupParticipantsUpdate(c.jid, [a.quem], "remove").catch(() => {});
        await c.reply(t("listaNegraRemovido", { user: soNumero(a.quem) }), [a.quem]);
      }
    },
  },
  {
    nomes: ["rmlistanegra", "dellistanegra"], ...ADM, desc: "@membro ou número",
    run: async (c) => {
      const a = alvoComIds(c);
      if (!a) return c.reply(t("marqueAlguem"));
      if (!a.ids.some((i) => c.g.listanegra.includes(i))) return c.reply(t("listaNegraNao"));
      c.g.listanegra = c.g.listanegra.filter((i) => !a.ids.includes(i));
      c.salvarGrupo();
      return c.reply(t("listaNegraRm", { user: soNumero(a.quem) }), [a.quem]);
    },
  },
  {
    nomes: ["verlistanegra", "listanegras"], ...ADM,
    run: async (c) => {
      const lista = c.g.listanegra.filter((n) => n.length >= 10 && n.length <= 13);
      if (!c.g.listanegra.length) return c.reply("🛡️ Lista vazia.");
      const mostrar = lista.length ? lista : c.g.listanegra;
      return c.reply(`╭━━━ 🛡️ LISTA NEGRA ━━━\n${mostrar.map((n) => `┃ ${n}`).join("\n")}\n╰━━━━━━━━━━━━━━━`);
    },
  },
];
