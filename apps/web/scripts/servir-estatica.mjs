// Sirve la exportación estática (out/) como Cloudflare: /en/caminos → en/caminos.html.
// Solo para probar en local: node scripts/servir-estatica.mjs [puerto]
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("../out/", import.meta.url));
const tipos = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml", ".ico": "image/x-icon", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png" };
createServer((req, res) => {
  const ruta = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
  const candidatos = [join(raiz, ruta), join(raiz, ruta + ".html"), join(raiz, ruta, "index.html")];
  const f = candidatos.find((c) => c.startsWith(raiz) && existsSync(c) && statSync(c).isFile());
  if (!f) {
    res.writeHead(404, { "content-type": tipos[".html"] });
    return res.end(readFileSync(join(raiz, "404.html")));
  }
  res.writeHead(200, { "content-type": tipos[extname(f)] ?? "application/octet-stream" });
  res.end(readFileSync(f));
}).listen(Number(process.argv[2] ?? 4173));
