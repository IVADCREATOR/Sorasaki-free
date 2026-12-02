import { downloadMediaMessage, normalizeMessageContent } from "baileys";
import { cfg } from "../lib/config.js";
import { chamarApi, chaveApi, chaveValida, salvarChave, avisoSemChave, ErroApi, SITE, LINK_CHAVE } from "../lib/api-site.js";
import { enviarFigurinhaComSom } from "../lib/figsom.js";

const LOG = { info() {}, warn() {}, error() {}, debug() {}, trace() {}, child() { return LOG; } };
const RODAPE = `🌐 _via ${SITE.replace("https://", "")}_`;
const tempo = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "");

async function semChave(c) {
  if (chaveValida(chaveApi())) return false;
  await c.reply(avisoSemChave(cfg().prefixo, c.isDono));
  return true;
}
function erroDaApi(c, e) {
  if (!(e instanceof ErroApi)) { console.log(`⚠️ API do site: ${e?.message || e}`); return c.reply("❌ Não deu certo agora. Tente de novo."); }
  if (["sem_chave", "chave_invalida", "conta_bloqueada", "sem_whatsapp"].includes(e.codigo)) return c.reply(`${avisoSemChave(cfg().prefixo, c.isDono)}\n\n_${e.message}_`);
  if (e.codigo === "limite") return c.reply(`⏳ ${e.message}\n\nQuer mais? Cada conta do site tem a própria chave: ${LINK_CHAVE}`);
  return c.reply(`❌ ${e.message}`);
}

function videoDaMensagem(c) {
  const propria = normalizeMessageContent(c.msg.message);
  if (propria?.videoMessage) return { message: propria, key: c.msg.key };
  const citada = c.citadoMsg ? normalizeMessageContent(c.citadoMsg) : null;
  if (citada?.videoMessage) return { message: citada, key: { ...c.msg.key, id: c.msg.message?.extendedTextMessage?.contextInfo?.stanzaId || c.msg.key.id } };
  return null;
}

export default [
  {
    nomes: ["play", "musica", "música", "ytmp3", "audio"], categoria: "midia", desc: "nome ou link",
    run: async (c) => {
      const p = cfg().prefixo;
      if (await semChave(c)) return;
      if (!c.texto) return c.reply(`🎵 Mande o nome da música ou um link (YouTube, TikTok, Instagram, SoundCloud...).\nEx: *${p}play Matuê 333*`);
      c.react("⏳");
      try {
        const r = await chamarApi("play", { json: { q: c.texto } });
        const titulo = decodeURIComponent(r.headers.get("x-sora-titulo") || "Áudio");
        const autor = decodeURIComponent(r.headers.get("x-sora-autor") || "");
        const dur = Number(r.headers.get("x-sora-duracao") || 0);
        await c.sock.sendMessage(c.jid, { audio: r.arquivo, mimetype: "audio/mpeg", fileName: `${titulo.slice(0, 60)}.mp3` }, { quoted: c.msg });
        await c.reply(`🎵 *${titulo}*${autor ? `\n👤 ${autor}` : ""}${dur ? `\n⏱️ ${tempo(dur)}` : ""}\n\n${RODAPE}`);
        c.react("✅");
      } catch (e) { c.react("❌"); return erroDaApi(c, e); }
    },
  },
  {
    nomes: ["figsom", "figaudio", "stickeraudio", "figurinhasom"], categoria: "midia", desc: "vídeo ou link",
    run: async (c) => {
      const p = cfg().prefixo;
      if (await semChave(c)) return;
      const link = /^https?:\/\//i.test(c.args[0] || "") ? c.args[0] : null;
      const midia = link ? null : videoDaMensagem(c);
      if (!link && !midia) return c.reply(`🎬 *Figurinha com som*\n\n• Responda um *vídeo* com *${p}${c.cmd}*\n• Ou mande um link: *${p}${c.cmd} https://vm.tiktok.com/...*\n\nFunciona com TikTok, YouTube, Instagram, X, Facebook e Kwai.`);
      c.react("⏳");
      try {
        const k = cfg();
        const meta = { pacote: k.nomeBot || "Sorasaki", autor: "hinahost.tech" };
        let r;
        if (link) r = await chamarApi("figsom", { json: { url: link, ...meta } });
        else {
          const tam = Number(midia.message.videoMessage?.fileLength || 0);
          if (tam > 25 * 1024 * 1024) { c.react("❌"); return c.reply("📦 Esse vídeo passou de 25 MB. Mande um menor ou use o link."); }
          const video = await downloadMediaMessage(midia, "buffer", {}, { reuploadRequest: c.sock.updateMediaMessage, logger: LOG });
          r = await chamarApi("figsom", { corpo: video, tipo: "video/mp4", query: meta });
        }
        const webp = Buffer.from(r.webp, "base64");
        const ogg = r.ogg ? Buffer.from(r.ogg, "base64") : null;
        await enviarFigurinhaComSom(c.sock, c.jid, webp, ogg, c.msg);
        c.react("✅");
        if (!ogg) await c.reply("🔇 O vídeo não tem som, então saiu figurinha comum.");
      } catch (e) { c.react("❌"); return erroDaApi(c, e); }
    },
  },
  {
    nomes: ["apikey", "chaveapi", "setapikey"], categoria: "dono", semAluguel: true, livre: true, desc: "chave do site",
    run: async (c) => {
      const p = cfg().prefixo;
      if (!c.isDono) return c.reply(`🔑 *Chave da API da Sorasaki (grátis)*\n\nEste bot não gera chaves. Quem gera é o site ou a Sorasaki Hina oficial.\n\n• Site: ${LINK_CHAVE}\n• WhatsApp: mande *#chaveapi* no privado da Sorasaki Hina oficial: https://wa.me/5511941763807?text=%23chaveapi\n\nQuer a Sorasaki no seu número? Pegue o código no GitHub: https://github.com/IVADCREATOR/sorasaki-free`);
      const nova = (c.args[0] || "").trim();
      if (!nova) {
        const atual = chaveApi();
        if (!chaveValida(atual)) return c.reply(avisoSemChave(p, true));
        try {
          const s = await chamarApi("status");
          const uso = s.uso?.limite ? `${s.uso.usados} de ${s.uso.limite}` : `${s.uso?.usados || 0}`;
          return c.reply(`🔑 Chave: *${atual.slice(0, 9)}…${atual.slice(-4)}*\n📊 Usos hoje: *${uso}*\n🎵 YouTube: ${s.servicos?.youtube ? "ok" : "indisponível"} · TikTok: ok · Instagram: ${s.servicos?.instagram ? "ok" : "indisponível"}\n\n${RODAPE}`);
        } catch (e) { return erroDaApi(c, e); }
      }
      if (c.isGroup) return c.reply("🔒 Mande a chave no meu privado, não no grupo.");
      if (!chaveValida(nova)) return c.reply(`⚠️ Essa chave não parece certa. Ela começa com *sora_*.\nPegue a sua em ${LINK_CHAVE}`);
      salvarChave(nova);
      try {
        const s = await chamarApi("status");
        return c.reply(`✅ Chave salva e funcionando!\n📊 Usos hoje: ${s.uso?.usados || 0}${s.uso?.limite ? ` de ${s.uso.limite}` : ""}\n\nAgora *${p}play* e *${p}figsom* funcionam.\n_Apague a mensagem com a chave daqui da conversa._`);
      } catch (e) {
        salvarChave(null);
        return erroDaApi(c, e);
      }
    },
  },
];
