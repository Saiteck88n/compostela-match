// Sube la app a un MobSF local y resume lo que encuentra.
// Uso: CLAVE=... node mobsf.mjs <app.apk>
import { readFileSync } from "node:fs";

const MOBSF = "http://127.0.0.1:8000/api/v1/";
async function pedir(ruta, cuerpo) {
  const r = await fetch(MOBSF + ruta, { method: "POST", headers: { Authorization: process.env.CLAVE }, body: cuerpo, signal: AbortSignal.timeout(25 * 60_000) });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${ruta}: ${r.status} ${texto.slice(0, 300)}`);
  return JSON.parse(texto);
}
const subida = new FormData();
subida.append("file", new Blob([readFileSync(process.argv[2])], { type: "application/octet-stream" }), "yagora.apk");
const { hash } = await pedir("upload", subida);
await pedir("scan", new URLSearchParams({ hash }));
const nota = await pedir("scorecard", new URLSearchParams({ hash }));
console.log(`Nota de seguridad: ${nota.security_score}/100. Rastreadores: ${nota.trackers}`);
for (const nivel of ["high", "warning", "info", "secure"]) {
  console.log(`\n===== ${nivel} (${nota[nivel]?.length ?? 0})`);
  for (const a of nota[nivel] ?? []) console.log(`- [${a.section}] ${a.title}\n    ${String(a.description).replace(/\s+/g, " ").slice(0, 400)}`);
}
const informe = await pedir("report_json", new URLSearchParams({ hash }));
console.log("\n===== Posibles secretos dentro de la app (recortados)");
for (const s of informe.secrets ?? []) console.log(`- ${String(s).slice(0, 60)}`);
console.log("\n===== Dónde aparece cada aviso del código");
for (const [regla, a] of Object.entries(informe.code_analysis?.findings ?? {}))
  if (a.metadata.severity !== "info") console.log(`- ${a.metadata.severity} ${regla}: ${Object.keys(a.files).slice(0, 6).join(", ")}`);
