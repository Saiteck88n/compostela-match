// Resumen legible de los informes de OWASP ZAP. Falla con algo de riesgo alto.
// Uso: node resumen-zap.mjs <informe.json>...
import { existsSync, readFileSync } from "node:fs";

let grave = false;
for (const fichero of process.argv.slice(2)) {
  console.log(`\n===== ${fichero}`);
  if (!existsSync(fichero)) {
    console.log("No hay informe: el análisis no ha terminado.");
    grave = true;
    continue;
  }
  // Solo lo nuestro: el navegador también pasa por páginas ajenas (captcha…).
  const avisos = JSON.parse(readFileSync(fichero, "utf8"))
    .site.filter((s) => s["@name"].startsWith("http://127.0.0.1:"))
    .flatMap((s) => s.alerts);
  avisos.sort((a, b) => b.riskcode - a.riskcode);
  for (const a of avisos) {
    console.log(`\n[${a.riskdesc}] ${a.alert} (regla ${a.pluginid}, ${a.count} veces)`);
    for (const i of a.instances.slice(0, 4))
      console.log(`   ${i.method} ${i.uri} ${i.param ? `«${i.param}»` : ""} ${i.attack ?? ""} ${i.evidence ?? ""}`.slice(0, 300));
    if (Number(a.riskcode) >= 3) grave = true;
  }
  if (avisos.length === 0) console.log("Sin avisos.");
}
process.exitCode = grave ? 1 : 0;
