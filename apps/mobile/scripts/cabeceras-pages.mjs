// Tras exportar la web: escribe <carpeta>/_headers (formato de Cloudflare Pages)
// a partir de las cabeceras de vercel.json, para no mantener dos copias.
// Cloudflare Pages sirve index.html en cualquier ruta que no sea un fichero
// (no hay 404.html), igual que la regla «rewrites» de Vercel.
// Uso: node scripts/cabeceras-pages.mjs <carpeta>
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const raiz = process.argv[2] ?? "dist";
const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));

/** «/(.*)» de Vercel equivale a «/*» en Cloudflare; el resto son rutas literales. */
function ruta(source) {
  if (source === "/(.*)") return "/*";
  if (/[()*:]/.test(source)) throw new Error(`Ruta de vercel.json sin traducir: ${source}`);
  return source;
}

const bloques = config.headers.map(
  (h) => `${ruta(h.source)}\n${h.headers.map((c) => `  ${c.key}: ${c.value}`).join("\n")}`,
);
if (existsSync(join(raiz, "404.html"))) {
  throw new Error("Hay un 404.html: Cloudflare Pages dejaría de servir index.html en las rutas de la app.");
}
writeFileSync(join(raiz, "_headers"), bloques.join("\n\n") + "\n");
console.log(`_headers escrito en ${raiz} (${bloques.length} reglas)`);
