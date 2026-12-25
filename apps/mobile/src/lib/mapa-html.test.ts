/// <reference types="node" />
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { puntosDeRuta, RUTAS } from "@compostela/core";
import { describe, expect, it } from "vitest";
import { LEAFLET_CSS, LEAFLET_JS, LEAFLET_VERSION } from "./leaflet-incrustado";
import { htmlMapa, origenTeselas } from "./mapa-html";
import { ATRIBUCION_TESELAS, TESELAS } from "./teselas";

const require = createRequire(import.meta.url);
const leer = (f: string) => readFileSync(require.resolve(`leaflet/${f}`), "utf8");
const base = { destacada: null, recuentos: [], teselas: TESELAS, atribucion: ATRIBUCION_TESELAS };

describe("Leaflet incrustado", () => {
  it("es el de la versión instalada (si falla: node scripts/incrustar-leaflet.mjs)", () => {
    expect(LEAFLET_VERSION).toBe(JSON.parse(leer("package.json")).version);
    expect(leer("dist/leaflet.js").startsWith(LEAFLET_JS)).toBe(true);
    expect(LEAFLET_CSS).toBe(leer("dist/leaflet.css"));
  });
  it("no puede cerrar el script de la página", () => {
    expect(LEAFLET_JS).not.toMatch(/<\/script/i);
  });
});

describe("página del mapa", () => {
  it("lleva todas las etapas de cada ruta con mapa", () => {
    for (const r of RUTAS) {
      const puntos = puntosDeRuta(r.id);
      if (puntos.length < 2) continue;
      const html = htmlMapa({ ...base, puntos });
      for (const p of puntos) expect(html).toContain(JSON.stringify([p.lat, p.lon]));
    }
  });
  it("un nombre raro no rompe la página ni mete código", () => {
    const puntos = [
      { orden: 0, nombre: "</script><script>alert(1)</script>", lat: 42, lon: -8 },
      { orden: 1, nombre: "<img src=x onerror=alert(1)>", lat: 43, lon: -8 },
    ];
    const html = htmlMapa({ ...base, puntos });
    expect(html.match(/<\/script>/g)).toHaveLength(2);
    // Ni tal cual ni como \u003cimg: en la etiqueta llega ya como texto.
    expect(html).not.toMatch(/(<|\\u003c)img src=x/);
    expect(html).toContain("&lt;img src=x");
  });
  it("con 50 o más peregrinos no da la cifra exacta", () => {
    const puntos = puntosDeRuta("frances");
    const html = htmlMapa({ ...base, puntos, recuentos: [[2, 137]] });
    expect(html).toContain("50+");
    expect(html).not.toContain("137 ");
  });
  it("solo deja cargar imágenes del servidor del fondo", () => {
    expect(origenTeselas(TESELAS)).toBe("https://tile.openstreetmap.org");
    expect(origenTeselas("https://{s}.ejemplo.com/{z}/{x}/{y}.png?k=1")).toBe("https://*.ejemplo.com");
    expect(() => origenTeselas("http://ejemplo.com/{z}")).toThrow();
  });
});
