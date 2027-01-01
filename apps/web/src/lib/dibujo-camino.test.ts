import { etapasDeRuta, perfilAlturas } from "@compostela/core";
import { describe, expect, it } from "vitest";
import { alturaEn, kmEn } from "./dibujo-camino";
import { datosCamino } from "./portada";

describe("el Camino dibujado de la portada", () => {
  const datos = datosCamino();

  it("usa las 33 etapas, con todas las alturas medidas", () => {
    expect(datos.pueblos).toHaveLength(34);
    expect(perfilAlturas(etapasDeRuta("frances"))?.trozos).toHaveLength(1);
    expect(datos.alturas.at(-1)![0]).toBeCloseTo(datos.pueblos.at(-1)!, 0);
  });

  it("interpola la altura y no se sale por los extremos", () => {
    const a: [number, number][] = [[0, 100], [10, 200]];
    expect([-5, 0, 5, 10, 99].map((k) => alturaEn(a, k))).toEqual([100, 100, 150, 200, 200]);
  });

  it("empieza en la salida y termina en la llegada", () => {
    expect(kmEn(datos, 0)).toBe(0);
    expect(kmEn(datos, 1)).toBe(datos.pueblos.at(-1));
  });
});
