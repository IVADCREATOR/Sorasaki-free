import { proto, prepareWAMessageMedia, generateMessageIDV2 } from "baileys";

const AUDIO = Symbol("audioDaFigurinha");
const CAMPO134 = Symbol("figurinhaComSom");
let preparado = false;

function prepararProto() {
  if (preparado) return;
  preparado = true;
  const SM = proto.Message.StickerMessage;
  const origSticker = SM.encode;
  SM.encode = function (m, w) {
    const out = origSticker.call(this, m, w);
    if (m && m[AUDIO]) out.uint32((26 << 3) | 2).bytes(m[AUDIO]);
    return out;
  };
  const M = proto.Message;
  const origMsg = M.encode;
  M.encode = function (m, w) {
    const out = origMsg.call(this, m, w);
    if (m && m[CAMPO134]) out.uint32((134 << 3) | 2).bytes(m[CAMPO134]);
    return out;
  };
}

export function montarFigurinhaComSom(stickerMessage, audioMessage) {
  prepararProto();
  const audio = proto.Message.AudioMessage.encode(audioMessage).finish();
  const comAudio = { ...stickerMessage, contextInfo: undefined, [AUDIO]: audio };
  const embrulho = proto.Message.FutureProofMessage.encode({ message: { stickerMessage: comAudio } }).finish();
  return { stickerMessage: comAudio, [CAMPO134]: embrulho };
}

export async function enviarFigurinhaComSom(sock, jid, webp, ogg, quoted) {
  if (!ogg) return sock.sendMessage(jid, { sticker: webp }, quoted ? { quoted } : {});
  try {
    const opcoes = { upload: sock.waUploadToServer };
    const { stickerMessage } = await prepareWAMessageMedia({ sticker: webp }, opcoes);
    const { audioMessage } = await prepareWAMessageMedia({ audio: ogg, mimetype: "audio/ogg; codecs=opus", ptt: true }, opcoes);
    const mensagem = montarFigurinhaComSom(stickerMessage, { ...audioMessage, ptt: true });
    await sock.relayMessage(jid, mensagem, { messageId: generateMessageIDV2(sock.user?.id) });
    return { comSom: true };
  } catch (e) {
    console.log(`⚠️ figurinha com som: ${e?.message || e} (mandando figurinha + áudio)`);
    const fig = await sock.sendMessage(jid, { sticker: webp }, quoted ? { quoted } : {});
    await sock.sendMessage(jid, { audio: ogg, mimetype: "audio/ogg; codecs=opus", ptt: true }, fig?.key ? { quoted: fig } : {});
    return { comSom: false };
  }
}
