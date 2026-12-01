const RUIDO = [
  "Closing session",
  "Closing open session",
  "Closing stale open session",
  "Removing old closed session",
  "Session already closed",
  "Session already open",
  "Opening session",
  "Migrating session",
  "Decrypted message with closed session",
  "Failed to decrypt message with any known session",
  "Session error",
  "V1 session storage migration",
  "Bad MAC",
];

const ehRuido = (args) => {
  const primeiro = args[0];
  const texto = typeof primeiro === "string" ? primeiro : primeiro instanceof Error ? primeiro.message : "";
  return RUIDO.some((r) => texto.startsWith(r));
};

const depurar = /^(1|true|sim)$/i.test(String(process.env.SORASAKI_DEBUG || ""));

for (const nivel of depurar ? [] : ["log", "info", "warn", "error", "debug"]) {
  const original = console[nivel].bind(console);
  console[nivel] = (...args) => {
    if (ehRuido(args)) return;
    original(...args);
  };
}
