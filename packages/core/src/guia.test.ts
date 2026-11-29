import { describe, expect, it } from "vitest";
import { RUTAS, etapasDeRuta } from "./data";
import {
  CATEGORIAS_LLEVAR,
  CONSEJOS,
  QUE_LLEVAR,
  QUE_VISITAR,
  enlaceLugar,
  lugaresDeEtapa,
  lugaresDeRuta,
  queLlevar,
} from "./guia";

describe("guía del peregrino", () => {
  it("cada elemento tiene fuente y un id único", () => {
    for (const lista of [QUE_LLEVAR, QUE_VISITAR, CONSEJOS]) {
      const ids = lista.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const x of lista) expect(x.fuente).toMatch(/^https:\/\//);
    }
  });

  it("las categorías de la mochila son las conocidas", () => {
    for (const e of QUE_LLEVAR) expect(CATEGORIAS_LLEVAR).toContain(e.categoria);
  });

  it("a pie no se pide material de bici", () => {
    expect(queLlevar("pie").some((e) => e.categoria === "bici")).toBe(false);
    expect(queLlevar("bici").some((e) => e.categoria === "bici")).toBe(true);
  });

  it("los lugares son de rutas existentes y con coordenadas en la península", () => {
    const rutas = new Set(RUTAS.map((r) => r.id));
    for (const l of QUE_VISITAR) {
      expect(rutas.has(l.ruta)).toBe(true);
      expect(l.lat).toBeGreaterThan(36);
      expect(l.lat).toBeLessThan(44);
      expect(l.lon).toBeGreaterThan(-10);
      expect(l.lon).toBeLessThan(0);
      expect(l.descripcion.length).toBeLessThanOrEqual(140);
    }
  });

  it("casi todos los lugares se sitúan en una etapa de su ruta", () => {
    const sinEtapa = RUTAS.flatMap((r) => lugaresDeRuta(r.id)).filter((x) => x.etapa === null);
    expect(sinEtapa.length).toBeLessThanOrEqual(4);
  });

  it("encuentra lo que ver en una etapa, por su final o por su tramo", () => {
    const etapas = etapasDeRuta("frances");
    const total = etapas.reduce((n, e) => n + lugaresDeEtapa("frances", e).length, 0);
    expect(total).toBeGreaterThan(5);
  });

  it("enlaza el lugar en Google Maps por coordenadas", () => {
    expect(enlaceLugar({ lat: 42.88, lon: -8.54 })).toBe("https://www.google.com/maps/search/?api=1&query=42.88,-8.54");
  });
});
