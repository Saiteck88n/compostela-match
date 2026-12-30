// Genera el logo de Yagora (símbolo «dos caminos que se unen») y todos los
// iconos de la app y de la web. Uso, desde e2e/ (que tiene Playwright):
//   node ../docs/marca/generar.mjs
import { chromium } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const AZUL = "#1F4A73", ORO = "#F0B92B"; // los mismos que LOGO en packages/core/src/tokens.ts

// Trazo con aire de pintada: dos caminos (izquierda y derecha) que se unen y
// siguen juntos; el de la derecha termina en la flecha amarilla del Camino.
const trazos = (color, grosor = 96) => `
<g fill="none" stroke="${color}" stroke-width="${grosor}" stroke-linecap="round" stroke-linejoin="round">
  <path d="M318 300 Q 410 390 512 502"/>
  <path d="M512 502 Q 506 620 512 740"/>
  <path d="M512 502 Q 600 400 690 302"/>
  <path d="M552 298 L700 292 L708 440"/>
</g>`;

const svg = ({ fondo = null, radio = 0, color = ORO, escala = 1, grosor = 96 } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
${fondo ? `<rect width="1024" height="1024" rx="${radio}" fill="${fondo}"/>` : ""}
<g transform="translate(512 512) scale(${escala}) translate(-512 -516)">${trazos(color, grosor)}</g>
</svg>`;

const variantes = {
  "docs/marca/yagora-icono.svg": svg({ fondo: AZUL, radio: 230 }),
  "docs/marca/yagora-simbolo.svg": svg(),
  "docs/marca/yagora-simbolo-azul.svg": svg({ color: AZUL }),
  "apps/web/src/app/icon.svg": svg({ fondo: AZUL, radio: 230, escala: 1.15, grosor: 110 }),
};
for (const [f, c] of Object.entries(variantes)) writeFileSync(join(raiz, f), c);

const pngs = [
  ["apps/mobile/assets/icon.png", 1024, { fondo: AZUL }],
  ["apps/mobile/assets/splash-icon.png", 1024, { fondo: AZUL, radio: 230 }],
  ["apps/mobile/assets/android-icon-foreground.png", 512, { escala: 0.62 }],
  ["apps/mobile/assets/android-icon-background.png", 512, { fondo: AZUL, color: AZUL }],
  ["apps/mobile/assets/android-icon-monochrome.png", 512, { color: "#FFFFFF", escala: 0.62 }],
  ["apps/mobile/assets/favicon.png", 48, { fondo: AZUL, radio: 230, escala: 1.15, grosor: 120 }],
  ["apps/mobile/public/icono-180.png", 180, { fondo: AZUL }],
  ["apps/mobile/public/icono-192.png", 192, { fondo: AZUL }],
  ["apps/mobile/public/icono-512.png", 512, { fondo: AZUL }],
  ["apps/web/src/app/apple-icon.png", 180, { fondo: AZUL }],
  ["docs/marca/yagora-icono-1024.png", 1024, { fondo: AZUL, radio: 230 }],
  // Foto de perfil de Instagram: sin esquinas (la recorta en círculo) y con aire alrededor.
  ["docs/marca/yagora-instagram-1080.png", 1080, { fondo: AZUL, escala: 0.9 }],
];
const ico = [16, 32, 48];

const b = await chromium.launch({ channel: process.env.CANAL }); // CANAL=msedge usa el Edge instalado
const p = await b.newPage();
async function render(tam, opciones) {
  await p.setViewportSize({ width: tam, height: tam });
  await p.setContent(`<html><body style="margin:0;background:transparent">${svg(opciones).replace("<svg ", `<svg width="${tam}" height="${tam}" `)}</body></html>`);
  return p.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: tam, height: tam } });
}
for (const [f, tam, o] of pngs) { mkdirSync(dirname(join(raiz, f)), { recursive: true }); writeFileSync(join(raiz, f), await render(tam, o)); }

// favicon.ico con PNG dentro (16, 32 y 48 px)
const imgs = [];
for (const t of ico) imgs.push(await render(t, { fondo: AZUL, radio: 230, escala: 1.15, grosor: t < 32 ? 140 : 120 }));
function empaquetarIco(imagenes, tams) {
  const cab = Buffer.alloc(6 + 16 * imagenes.length);
  cab.writeUInt16LE(0, 0); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(imagenes.length, 4);
  let off = cab.length;
  imagenes.forEach((d, i) => {
    const e = 6 + 16 * i, t = tams[i] >= 256 ? 0 : tams[i]; // 0 = 256 px
    cab.writeUInt8(t, e); cab.writeUInt8(t, e + 1); cab.writeUInt16LE(1, e + 4); cab.writeUInt16LE(32, e + 6);
    cab.writeUInt32LE(d.length, e + 8); cab.writeUInt32LE(off, e + 12); off += d.length;
  });
  return Buffer.concat([cab, ...imagenes]);
}
const favicon = empaquetarIco(imgs, ico);
writeFileSync(join(raiz, "apps/web/src/app/favicon.ico"), favicon);
writeFileSync(join(raiz, "apps/mobile/public/favicon.ico"), favicon);

// Icono para Windows (carpeta del proyecto, accesos directos): 16 a 256 px.
const tamWin = [16, 32, 48, 256];
const win = [];
for (const t of tamWin) win.push(await render(t, { fondo: AZUL, radio: 230, escala: t < 48 ? 1.15 : 1, grosor: t < 32 ? 140 : t < 48 ? 120 : 96 }));
writeFileSync(join(raiz, "docs/marca/yagora.ico"), empaquetarIco(win, tamWin));
await b.close();
console.log("Logo e iconos generados");
