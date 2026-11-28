// Servidor estático mínimo para las pruebas E2E: sirve la exportación web de
// la app y devuelve index.html en cualquier ruta (es una SPA).
// Uso: node servir.mjs <carpeta> <puerto>
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";

const raiz = resolve(process.argv[2] ?? ".web");
const puerto = Number(process.argv[3] ?? 8090);

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ttf": "font/ttf",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
};

createServer((req, res) => {
  const ruta = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
  // Evita salir de la carpeta (../).
  let fichero = normalize(join(raiz, ruta));
  if (!fichero.startsWith(raiz) || !existsSync(fichero) || statSync(fichero).isDirectory()) {
    fichero = join(raiz, "index.html");
  }
  res.writeHead(200, { "Content-Type": TIPOS[extname(fichero)] ?? "application/octet-stream" });
  createReadStream(fichero).pipe(res);
}).listen(puerto, "127.0.0.1", () => {
  console.log(`Sirviendo ${raiz} en http://127.0.0.1:${puerto}`);
});
