// Monta las imágenes de la ficha de Google Play a partir de las capturas en
// crudo: capturas con título (1080 × 1920) y portada (1024 × 500).
// Desde e2e/ (ver LEEME.md):
//   node ../docs/lanzamiento/google-play/componer.mjs <carpeta de crudos> es|en
import { mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const [crudos, idioma = "es"] = process.argv.slice(2);
const en = idioma === "en";
const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, "..", "..", "..");
const salida = join(aqui, idioma);
mkdirSync(salida, { recursive: true });

const NEGRO = "#1C1B19", ORO = "#F2C230", FONDO = "#EDE9E1";
const dato = (ruta, tipo) => `data:${tipo};base64,${readFileSync(ruta).toString("base64")}`;
const letra = (familia, peso, f) =>
  `@font-face{font-family:${familia};font-weight:${peso};src:url(${dato(join(raiz, "node_modules/@expo-google-fonts", f), "font/ttf")})}`;
const base = `<style>
${letra("Anton", 400, "anton/400Regular/Anton_400Regular.ttf")}
${letra("Inter", 500, "inter/500Medium/Inter_500Medium.ttf")}
*{box-sizing:border-box;margin:0} body{height:100vh;overflow:hidden;font-family:Inter}
</style>`;
const simbolo = (color, estilo) => `<svg viewBox="250 230 530 580" style="${estilo}"><g fill="none" stroke="${color}" stroke-width="96" stroke-linecap="round" stroke-linejoin="round"><path d="M318 300Q410 390 512 502"/><path d="M512 502Q506 620 512 740"/><path d="M512 502Q600 400 690 302"/><path d="M552 298L700 292L708 440"/></g></svg>`;

const TITULOS = en
  ? { "1-personas": "Find people walking your way", "2-chat": "Chat and plan to meet", "3-hoy": "Your stage, at a glance", "4-grupos": "Or join a group", "5-etapas": "Every stage of your route", "6-credencial": "Stamp every stage you walk" }
  : { "1-personas": "Encuentra gente que va a tu paso", "2-chat": "Hablad y quedad por el camino", "3-hoy": "Tu etapa de hoy, de un vistazo", "4-grupos": "O apúntate a un grupo", "5-etapas": "Todas las etapas de tu ruta", "6-credencial": "Sella cada etapa que caminas" };
const TEMAS = [
  { fondo: NEGRO, texto: FONDO }, { fondo: ORO, texto: NEGRO }, { fondo: FONDO, texto: NEGRO },
];
const aviso = en ? "Real app screens with made-up sample data" : "Pantallas reales de la app con datos de ejemplo";

const b = await chromium.launch({ channel: "chrome" });
const p = await b.newPage();
async function guardar(nombre, ancho, alto, html) {
  await p.setViewportSize({ width: ancho, height: alto });
  await p.setContent(base + html);
  await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())); });
  // Nada de texto puede salirse de la imagen.
  const fuera = await p.evaluate(() => [...document.querySelectorAll("[data-texto]")].filter((e) => { const r = e.getBoundingClientRect(); return r.left < 40 || r.right > innerWidth - 40 || r.top < 30 || r.bottom > innerHeight - 20 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.textContent));
  if (fuera.length) throw new Error(`${nombre}: se sale «${fuera.join("», «")}»`);
  await p.screenshot({ path: join(salida, `${nombre}.png`) });
  console.log(idioma, nombre);
}

let n = 0;
for (const [archivo, titulo] of Object.entries(TITULOS)) {
  const { fondo, texto } = TEMAS[n++ % TEMAS.length];
  await guardar(archivo, 1080, 1920, `
<body style="background:${fondo};color:${texto};display:flex;flex-direction:column;align-items:center">
  <div style="height:330px;width:940px;display:flex;align-items:center;justify-content:center">
    <h1 data-texto style="font:400 92px/1.16 Anton;text-align:center;text-wrap:balance">${titulo}</h1>
  </div>
  <img src="${dato(join(crudos, `${archivo}.png`), "image/png")}" style="width:812px;border-radius:52px;border:12px solid ${fondo === NEGRO ? "#45433E" : NEGRO}">
  <p data-texto style="margin:auto 0;font:500 26px/1.2 Inter;opacity:.85">${aviso}</p>
</body>`);
}

// Portada. Lo importante va centrado: Google puede recortar los bordes.
await guardar("portada", 1024, 500, `
<body style="background:${NEGRO};color:${FONDO}">
  ${simbolo("#2B2925", "position:absolute;right:-70px;top:-60px;height:640px")}
  <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;gap:56px">
    ${simbolo(ORO, "height:228px;flex:none")}
    <div>
      <div data-texto style="font:400 116px/1.15 Anton;letter-spacing:.01em;width:max-content">YAGORA</div>
      <div data-texto style="font:500 35px/1.3 Inter;margin-top:12px;width:500px">${en ? "Find company for the Camino&nbsp;de&nbsp;Santiago" : "Encuentra con quién hacer el&nbsp;Camino&nbsp;de&nbsp;Santiago"}</div>
    </div>
  </div>
</body>`);
await b.close();
