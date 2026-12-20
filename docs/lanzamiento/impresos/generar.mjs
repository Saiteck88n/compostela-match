// Genera los impresos de Yagora en PDF (cartel A4, tarjetas y pegatinas).
// Uso (desde la raíz del repo): node docs/lanzamiento/impresos/generar.mjs
// Necesita el Chromium de Playwright (npx playwright install chromium).
// El QR (qr-yagora.svg) apunta a https://yagora.app, sin parámetros de seguimiento.
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, "../../..");
const fuente = (ruta) => pathToFileURL(join(raiz, "node_modules/@expo-google-fonts", ruta)).href;
const qr = readFileSync(join(aqui, "qr-yagora.svg"), "utf8");
const icono = pathToFileURL(join(aqui, "icono.png")).href;

// Colores y letras de la app (tema «pintada»).
const negro = "#1C1B19";
const oro = "#F2C230";
const fondo = "#EDE9E1";

const base = `
@font-face { font-family: Anton; src: url(${fuente("anton/400Regular/Anton_400Regular.ttf")}); }
@font-face { font-family: Inter; font-weight: 400; src: url(${fuente("inter/400Regular/Inter_400Regular.ttf")}); }
@font-face { font-family: Inter; font-weight: 700; src: url(${fuente("inter/700Bold/Inter_700Bold.ttf")}); }
@font-face { font-family: Inter; font-weight: 800; src: url(${fuente("inter/800ExtraBold/Inter_800ExtraBold.ttf")}); }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { font-family: Inter, sans-serif; color: ${negro}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.titulo { font-family: Anton, sans-serif; text-transform: uppercase; line-height: 0.95; letter-spacing: 0.5px; }
.qr svg { width: 100%; height: 100%; display: block; }
.marca { display: flex; align-items: center; gap: 3mm; }
.marca img { border-radius: 22%; }
.marca span { font-family: Anton, sans-serif; letter-spacing: 1px; }
`;

const cartel = `
<style>
@page { size: A4; margin: 0; }
${base}
.hoja { width: 210mm; height: 297mm; background: ${fondo}; padding: 16mm 16mm 12mm; display: flex; flex-direction: column; }
.marca img { width: 16mm; height: 16mm; } .marca span { font-size: 13mm; }
.titulo { font-size: 25mm; margin-top: 12mm; }
.en { font-size: 9mm; font-weight: 700; margin-top: 4mm; color: #5a564d; }
.texto { font-size: 5.2mm; line-height: 1.45; margin-top: 8mm; max-width: 165mm; }
.texto b { font-weight: 800; }
.abajo { margin-top: auto; display: flex; align-items: flex-end; gap: 10mm; }
.qr { width: 78mm; height: 78mm; background: #fff; padding: 5mm; border-radius: 6mm; border: 1.2mm solid ${negro}; }
.cta { flex: 1; }
.cta .flecha { background: ${oro}; font-family: Anton, sans-serif; font-size: 11mm; text-transform: uppercase; padding: 4mm 6mm; display: inline-block; border-radius: 3mm; }
.cta .url { font-family: Anton, sans-serif; font-size: 15mm; margin-top: 4mm; }
.pie { font-size: 3.6mm; color: #5a564d; margin-top: 8mm; line-height: 1.4; }
</style>
<div class="hoja">
  <div class="marca"><img src="${icono}" alt=""><span>YAGORA</span></div>
  <div class="titulo">¿Buscas con quién caminar el Camino?</div>
  <div class="en">Looking for someone to walk the Camino with?</div>
  <p class="texto">
    En Yagora encuentras peregrinos que <b>salen tu misma semana</b>, por tu ruta y <b>a tu ritmo</b>, a pie o en bici.
    Si los dos queréis caminar juntos, conectáis y habláis. También hay grupos.<br><br>
    Find pilgrims who <b>start the same week</b>, on your route and <b>at your pace</b>. Available in 9 languages.
  </p>
  <div class="abajo">
    <div class="qr">${qr}</div>
    <div class="cta">
      <div class="flecha">Escanea · Scan →</div>
      <div class="url">yagora.app</div>
      <p class="pie">Gratis y sin anuncios · Free, no ads<br>Solo mayores de 18 · Adults only (18+)<br>Nadie ve tu email ni tu ubicación.</p>
    </div>
  </div>
</div>`;

// Tarjetas de 85 × 55 mm: 10 por A4 (2 × 5), con líneas de corte finas.
const tarjeta = `
<div class="tarjeta">
  <div class="izq">
    <div class="marca"><img src="${icono}" alt=""><span>YAGORA</span></div>
    <div class="titulo">Camina<br>conmigo</div>
    <div class="sub">Encuentra con quién hacer el Camino de Santiago, tu semana y a tu ritmo.</div>
    <div class="en">Find someone to walk the Camino with.</div>
  </div>
  <div class="der"><div class="qr">${qr}</div><div class="url">yagora.app</div></div>
</div>`;
const tarjetas = `
<style>
@page { size: A4; margin: 0; }
${base}
.hoja { width: 210mm; height: 297mm; padding: 11mm 20mm; display: grid; grid-template-columns: 85mm 85mm; grid-auto-rows: 55mm; }
.tarjeta { outline: 0.1mm dashed #bbb; background: ${fondo}; display: flex; padding: 5mm; gap: 3mm; }
.izq { flex: 1; display: flex; flex-direction: column; }
.marca img { width: 6mm; height: 6mm; } .marca span { font-size: 5mm; } .marca { gap: 1.5mm; }
.titulo { font-size: 9.5mm; margin-top: 3mm; }
.sub { font-size: 2.6mm; line-height: 1.35; margin-top: 2.5mm; }
.en { font-size: 2.3mm; color: #5a564d; margin-top: auto; }
.der { width: 27mm; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 1.5mm; }
.qr { width: 27mm; height: 27mm; background: #fff; padding: 1.8mm; border-radius: 1.5mm; }
.url { font-family: Anton, sans-serif; font-size: 3.6mm; background: ${oro}; padding: 0.8mm 2mm; border-radius: 1mm; }
</style>
<div class="hoja">${tarjeta.repeat(10)}</div>`;

// Pegatinas redondas de 60 mm: 12 por A4 (3 × 4).
const pegatina = `
<div class="pegatina">
  <div class="arriba">¿Caminamos?</div>
  <div class="qr">${qr}</div>
  <div class="url">yagora.app</div>
</div>`;
const pegatinas = `
<style>
@page { size: A4; margin: 0; }
${base}
.hoja { width: 210mm; height: 297mm; padding: 16mm 9mm; display: grid; grid-template-columns: repeat(3, 64mm); grid-auto-rows: 66mm; justify-content: center; }
.pegatina { width: 60mm; height: 60mm; border-radius: 50%; background: ${oro}; margin: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.5mm; outline: 0.1mm dashed #bbb; outline-offset: 1mm; }
.arriba { font-family: Anton, sans-serif; font-size: 6mm; text-transform: uppercase; }
.qr { width: 30mm; height: 30mm; background: #fff; padding: 2mm; border-radius: 2mm; }
.url { font-family: Anton, sans-serif; font-size: 5mm; }
</style>
<div class="hoja">${pegatina.repeat(12)}</div>`;

const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 794, height: 1123 } });
for (const [nombre, html] of [
  ["cartel-a4", cartel],
  ["tarjetas-85x55", tarjetas],
  ["pegatinas-60mm", pegatinas],
]) {
  // Desde un fichero local para que carguen las fuentes y el icono (file://).
  const temporal = join(aqui, `.${nombre}.html`);
  writeFileSync(temporal, `<!doctype html><html lang="es"><head><meta charset="utf-8"></head><body>${html}</body></html>`);
  await pagina.goto(pathToFileURL(temporal).href, { waitUntil: "networkidle" });
  await pagina.evaluate(() => document.fonts.ready);
  await pagina.pdf({ path: join(aqui, `${nombre}.pdf`), format: "A4", printBackground: true, preferCSSPageSize: true });
  await pagina.screenshot({ path: join(aqui, `${nombre}.png`), fullPage: true });
  rmSync(temporal);
  console.log(`${nombre}.pdf`);
}
await navegador.close();
