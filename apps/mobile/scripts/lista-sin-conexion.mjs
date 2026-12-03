// Tras exportar la web: escribe <carpeta>/sin-conexion.json con todos los
// ficheros de la app (código y fuentes) para que el modo sin conexión los
// guarde todos, también los de pantallas que aún no se han abierto.
// Uso: node scripts/lista-sin-conexion.mjs <carpeta>
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const raiz = process.argv[2] ?? "dist";
const ficheros = [];

function recorrer(dir) {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) recorrer(ruta);
    else ficheros.push("/" + relative(raiz, ruta).split(sep).join("/"));
  }
}

for (const carpeta of ["_expo/static", "assets"]) {
  try {
    recorrer(join(raiz, carpeta));
  } catch {
    // La carpeta no existe en esta exportación.
  }
}

writeFileSync(join(raiz, "sin-conexion.json"), JSON.stringify(ficheros.sort()));
console.log(`sin-conexion.json: ${ficheros.length} ficheros`);
