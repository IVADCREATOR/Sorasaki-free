import { ler, grupo, salvarGrupo } from "./banco.js";
import { grupoAtivo } from "./aluguel.js";

const agoraBr = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { dia: `${p.year}-${p.month}-${p.day}`, minutos: Number(p.hour) * 60 + Number(p.minute) };
};

export function lerHorario(txt) {
  const m = String(txt || "").trim().toLowerCase().match(/^(\d{1,2})(?:\s*[:h.]\s*(\d{2}))?\s*h?$/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2] || 0);
  if (h > 23 || min > 59) return null;
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}
const emMinutos = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; };

const TAREFAS = [
  { chave: "fecharAs", feito: "fechouEm", modo: "announcement", texto: (h) => `🔒 Grupo fechado automaticamente (horário programado: *${h}*).` },
  { chave: "abrirAs", feito: "abriuEm", modo: "not_announcement", texto: (h) => `🔓 Grupo aberto automaticamente (horário programado: *${h}*).` },
];

async function verificar(sock) {
  const { dia, minutos } = agoraBr();
  for (const jid of Object.keys(ler("grupos", {}))) {
    const g = grupo(jid);
    for (const tf of TAREFAS) {
      const hora = g[tf.chave];
      if (!hora || g[tf.feito] === dia) continue;
      const alvo = emMinutos(hora);
      if (minutos < alvo || minutos > alvo + 10) continue;
      g[tf.feito] = dia;
      salvarGrupo();
      if (!grupoAtivo(jid)) continue;
      try {
        await sock.groupSettingUpdate(jid, tf.modo);
        await sock.sendMessage(jid, { text: tf.texto(hora) });
      } catch (e) {
        console.log(`⚠️ Horário automático em ${jid}: ${e?.message || e}`);
      }
    }
  }
}

let vigia = null;
export function iniciarHorarios(sock) {
  clearInterval(vigia);
  vigia = setInterval(() => verificar(sock).catch(() => {}), 30_000);
  verificar(sock).catch(() => {});
}
