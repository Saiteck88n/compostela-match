// Copia Leaflet (código y estilos) a un fichero TypeScript para poder pintar el
// mapa dentro de un WebView en la app nativa sin descargar código de internet.
// Hay que ejecutarlo al actualizar Leaflet; una prueba avisa si se olvida:
//   node apps/mobile/scripts/incrustar-leaflet.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const leer = (f) => readFileSync(require.resolve(`leaflet/dist/${f}`), "utf8");
const js = leer("leaflet.js").replace(/\n?\/\/# sourceMappingURL=.*\s*$/, "");
const { version } = JSON.parse(readFileSync(require.resolve("leaflet/package.json"), "utf8"));

writeFileSync(
  new URL("../src/lib/leaflet-incrustado.ts", import.meta.url),
  `// Generado por scripts/incrustar-leaflet.mjs. No editar a mano.
// Leaflet, (c) Volodymyr Agafonkin y CloudMade, licencia BSD-2-Clause.
export const LEAFLET_VERSION = ${JSON.stringify(version)};
export const LEAFLET_JS = ${JSON.stringify(js)};
export const LEAFLET_CSS = ${JSON.stringify(leer("leaflet.css"))};
`,
);
